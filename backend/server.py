import asyncio
import logging
import os
import uuid
from contextlib import suppress
from datetime import date, datetime, timezone
from pathlib import Path
from typing import List, Optional

import httpx
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, HTTPException
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, IndexModel
from pymongo.errors import DuplicateKeyError
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

try:
    from backend.clerk_auth import clerk_router, require_user
    from backend import planner, storage
    from backend.tips import make_tips_router
except ModuleNotFoundError:
    from clerk_auth import clerk_router, require_user
    import planner
    import storage
    from tips import make_tips_router

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]
logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')

ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"

INDEXES: dict[str, list[IndexModel]] = {
    "trips": [IndexModel([("id", ASCENDING)], name="id", unique=True),
              IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created")],
    "profiles": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
    "connections": [IndexModel([("from_id", ASCENDING)], name="from"), IndexModel([("to_id", ASCENDING)], name="to"),
                    IndexModel([("pair", ASCENDING)], name="pair", unique=True, sparse=True)],
    "messages": [IndexModel([("pair", ASCENDING), ("created_at", ASCENDING)], name="pair_time")],
    "tips": [IndexModel([("id", ASCENDING)], name="id", unique=True),
             IndexModel([("place_lc", ASCENDING), ("created_at", DESCENDING)], name="place_time")],
    "files": [IndexModel([("storage_path", ASCENDING)], name="storage_path")],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI()
api = APIRouter(prefix="/api")


def now():
    return datetime.now(timezone.utc).isoformat()


# ---------- Models ----------
class TripIn(BaseModel):
    destination: str = Field(min_length=2, max_length=120)
    budget: int = Field(ge=500, le=10_000_000)
    start_date: date
    end_date: date
    style: Optional[str] = "balanced"
    interests: List[str] = []


class RerouteIn(BaseModel):
    day: int
    attraction_id: Optional[str] = None
    preference: str = "nearby"
    note: Optional[str] = ""
    action: str = "replace"  # replace | remove | toggle_closed


class ProfileIn(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    home_city: Optional[str] = None
    bio: Optional[str] = None
    avatar: Optional[str] = None


class ConnectIn(BaseModel):
    to_user_id: str
    message: Optional[str] = ""


class MessageIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


# ---------- Trips ----------
async def generate_trip(trip_id: str):
    trip = await db.trips.find_one({"id": trip_id}, {"_id": 0})
    try:
        try:
            trip["plan"] = planner.validate_plan(await planner.ask_llm(planner.build_prompt(trip)), trip["num_days"])
        except ValueError:
            trip["plan"] = planner.validate_plan(await planner.ask_llm(planner.build_prompt(trip)), trip["num_days"])
        await planner.finalize(trip)
        await db.trips.update_one({"id": trip_id}, {"$set": {
            "plan": trip["plan"], "status": "ready", "destination_name": trip["plan"].get("destination", trip["destination"])}})
    except Exception as e:
        logger.exception("trip generation failed")
        await db.trips.update_one({"id": trip_id}, {"$set": {"status": "failed", "error": str(e)[:300]}})


@api.post("/trips")
async def create_trip(body: TripIn, user: dict = Depends(require_user)):
    days = (body.end_date - body.start_date).days + 1
    if days < 1 or days > 14:
        raise HTTPException(400, "Trip must be between 1 and 14 days")
    if body.start_date < date.fromordinal(date.today().toordinal() - 1):
        raise HTTPException(400, "Start date cannot be in the past")
    trip = {"id": str(uuid.uuid4()), "user_id": user["user_id"], "destination": body.destination.strip(),
            "budget": body.budget, "start_date": body.start_date.isoformat(), "end_date": body.end_date.isoformat(),
            "num_days": days, "style": body.style, "interests": body.interests, "status": "generating",
            "created_at": now()}
    await db.trips.insert_one(dict(trip))
    asyncio.create_task(generate_trip(trip["id"]))
    return trip


@api.get("/trips")
async def list_trips(user: dict = Depends(require_user)):
    return await db.trips.find({"user_id": user["user_id"]}, {"_id": 0, "plan.days": 0, "plan.culture": 0}).sort(
        "created_at", -1).to_list(100)


async def get_own_trip(trip_id, user):
    trip = await db.trips.find_one({"id": trip_id, "user_id": user["user_id"]}, {"_id": 0})
    if not trip:
        raise HTTPException(404, "Trip not found")
    return trip


@api.get("/trips/{trip_id}")
async def get_trip(trip_id: str, user: dict = Depends(require_user)):
    return await get_own_trip(trip_id, user)


@api.delete("/trips/{trip_id}")
async def delete_trip(trip_id: str, user: dict = Depends(require_user)):
    res = await db.trips.delete_one({"id": trip_id, "user_id": user["user_id"]})
    if not res.deleted_count:
        raise HTTPException(404, "Trip not found")
    return {"ok": True}


def find_day_and_attraction(trip, body):
    day = next((d for d in trip["plan"]["days"] if d["day"] == body.day), None)
    if not day:
        raise HTTPException(404, "Day not found")
    if not body.attraction_id:
        return day, None
    att = next((a for a in day["attractions"] if a["id"] == body.attraction_id), None)
    if not att:
        raise HTTPException(404, "Attraction not found")
    return day, att


def usable_alternatives(trip, day, suggestions):
    weekday = date.fromisoformat(day["date"]).strftime("%A")
    existing = {a["name"].strip().lower() for d in trip["plan"]["days"] for a in d["attractions"]}
    return [a for a in suggestions if planner.has_coords(a) and a.get("name")
            and a["name"].strip().lower() not in existing and weekday not in (a.get("closed_on") or [])]


async def ai_replace(trip, day, att, body):
    try:
        res = await planner.ask_llm(planner.reroute_prompt(trip, day, att, body.preference, body.note))
    except Exception:
        raise HTTPException(502, "Could not re-plan right now, please try again")
    new = usable_alternatives(trip, day, res.get("attractions", []))
    if not new:
        raise HTTPException(502, "No alternative found, try a different preference")
    await planner.attach_images(new, trip["plan"]["destination"])
    for a in new:
        a["rerouted"] = True
    if att:
        idx = day["attractions"].index(att)
        day["attractions"][idx:idx + 1] = new[:1]
    else:
        day["attractions"] = new
    return res.get("reason", "")


@api.post("/trips/{trip_id}/reroute")
async def reroute(trip_id: str, body: RerouteIn, user: dict = Depends(require_user)):
    trip = await get_own_trip(trip_id, user)
    if trip.get("status") != "ready":
        raise HTTPException(400, "Trip is not ready yet")
    day, att = find_day_and_attraction(trip, body)
    reason = ""
    if body.action == "toggle_closed" and att:
        att["override"] = "open" if att["is_closed"] else "closed"
    elif body.action == "remove" and att:
        day["attractions"] = [a for a in day["attractions"] if a["id"] != att["id"]]
    else:
        reason = await ai_replace(trip, day, att, body)
    planner.process_day(day, date.fromisoformat(trip["start_date"]), planner.day_budget(trip), trip["plan"]["center"])
    planner.compute_totals(trip)
    await db.trips.update_one({"id": trip_id}, {"$set": {"plan": trip["plan"]}})
    return {"trip": trip, "reason": reason}


class Leg(BaseModel):
    km: float = Field(ge=0, le=5000)
    min: float = Field(ge=0, le=10000)


class RoadIn(BaseModel):
    day: int
    ids: List[str]
    legs: List[Leg]
    polyline: Optional[str] = Field(None, max_length=200_000)


@api.put("/trips/{trip_id}/road")
async def save_road(trip_id: str, body: RoadIn, user: dict = Depends(require_user)):
    trip = await get_own_trip(trip_id, user)
    day = next((d for d in trip.get("plan", {}).get("days", []) if d["day"] == body.day), None)
    if not day or len(body.legs) != len(day["attractions"]) or body.ids != [a["id"] for a in day["attractions"]]:
        raise HTTPException(409, "Route is out of date for this day")
    for a, leg in zip(day["attractions"], body.legs):
        a["distance_km"] = round(leg.km, 1)
        a["travel_min"] = max(1, round(leg.min))
        a["road_exact"] = True
    day["total_distance_km"] = round(sum(a["distance_km"] for a in day["attractions"]), 1)
    day["road_exact"] = True
    day["route_polyline"] = body.polyline
    planner.compute_totals(trip)
    await db.trips.update_one({"id": trip_id}, {"$set": {"plan": trip["plan"]}})
    return trip


# ---------- Weather (Open-Meteo, no key) ----------
@api.get("/weather")
async def weather(lat: float, lng: float, start: date, end: date):
    today = date.today()
    last = date.fromordinal(today.toordinal() + 15)
    s, e = max(start, today), min(end, last)
    out = {"days": [], "note": None, "current": None}
    async with httpx.AsyncClient(timeout=12) as c:
        params = {"latitude": lat, "longitude": lng, "timezone": "auto",
                  "current": "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m"}
        if s <= e:
            params.update({"daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max",
                           "start_date": s.isoformat(), "end_date": e.isoformat()})
        try:
            r = (await c.get("https://api.open-meteo.com/v1/forecast", params=params)).json()
        except Exception:
            raise HTTPException(502, "Weather service unavailable")
    if r.get("error"):
        raise HTTPException(502, "Weather service unavailable")
    out["current"] = r.get("current")
    dl = r.get("daily") or {}
    for i, t in enumerate(dl.get("time", [])):
        out["days"].append({"date": t, "code": dl["weather_code"][i], "max": dl["temperature_2m_max"][i],
                            "min": dl["temperature_2m_min"][i], "rain": dl["precipitation_probability_max"][i],
                            "uv": dl["uv_index_max"][i]})
    if end > last:
        out["note"] = "Live forecast covers the next 16 days; later dates will appear closer to your trip."
    return out


# ---------- Profiles & Connect ----------
SAMPLES = [
    {"user_id": "sample_ananya", "name": "Ananya Iyer", "home_city": "Chennai", "bio": "Temple trails and filter coffee hunter.",
     "avatar": "https://images.unsplash.com/photo-1597591519561-e19d3e167417?w=300&q=70", "places": ["Jaipur", "Hampi", "Madurai", "Varanasi"]},
    {"user_id": "sample_rohan", "name": "Rohan Mehta", "home_city": "Mumbai", "bio": "Weekend biker, fort explorer, street-food fan.",
     "avatar": "https://images.unsplash.com/photo-1541438633571-9578b70ae5bf?w=300&q=70", "places": ["Goa", "Udaipur", "Leh", "Jaipur"]},
    {"user_id": "sample_meera", "name": "Meera Nair", "home_city": "Kochi", "bio": "Backwaters, spice markets and slow travel.",
     "avatar": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&q=70", "places": ["Munnar", "Alleppey", "Mysore", "Agra"]},
    {"user_id": "sample_arjun", "name": "Arjun Singh", "home_city": "Delhi", "bio": "Heritage photographer chasing golden hour at monuments.",
     "avatar": "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=300&q=70", "places": ["Agra", "Khajuraho", "Delhi", "Amritsar"]},
]


SAMPLE_TIPS = [
    ("sample_ananya", "Jaipur", "Hawa Mahal", "Go at 7am — the morning sun lights up the pink facade and there are almost no crowds. The cafe opposite has the best view."),
    ("sample_rohan", "Jaipur", "Amber Fort", "Skip the elephant ride; walk up the ramp instead. Buy the composite ticket — it covers Amber, Nahargarh and Albert Hall."),
    ("sample_arjun", "Agra", "Taj Mahal", "Sunrise entry from the East Gate has the shortest queue. Fridays it's closed for prayers."),
    ("sample_ananya", "Hampi", "Virupaksha Temple", "Arrive for the morning puja around 6:30am and you'll get to see Lakshmi the temple elephant."),
    ("sample_rohan", "Goa", "", "Rent a scooter for ₹350/day in the north — far cheaper than taxis. Carry your licence."),
]


async def seed_samples():
    for s in SAMPLES:
        await db.profiles.update_one({"user_id": s["user_id"]}, {"$set": {**s, "sample": True}}, upsert=True)
    for i, (uid, place, att, text) in enumerate(SAMPLE_TIPS):
        p = next(s for s in SAMPLES if s["user_id"] == uid)
        await db.tips.update_one({"id": f"sample_tip_{i}"}, {"$setOnInsert": {
            "id": f"sample_tip_{i}", "user_id": uid, "author": p["name"], "avatar": p["avatar"], "place": place,
            "place_lc": place.lower(), "text": text, "attraction": att, "photos": [], "verified": False, "sample": True, "likes": [],
            "created_at": "2026-10-01T09:00:00+00:00"}}, upsert=True)
    await db.tips.update_many({"id": {"$regex": "^sample_tip_"}}, {"$set": {"verified": False, "sample": True}})


async def my_profile(user):
    p = await db.profiles.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not p:
        p = {"user_id": user["user_id"], "name": "Traveller", "home_city": "", "bio": "", "avatar": "", "env": ENV, "created_at": now()}
        await db.profiles.insert_one(dict(p))
    return p


async def places_of(uid, visited=True):
    today = date.today().isoformat()
    q = {"user_id": uid, "status": "ready", "end_date": {"$lt": today} if visited else {"$gte": today}}
    trips = await db.trips.find(q, {"destination_name": 1, "destination": 1, "_id": 0}).to_list(100)
    return list(dict.fromkeys((t.get("destination_name") or t["destination"]).split(",")[0].strip() for t in trips))


@api.get("/me")
async def get_me(user: dict = Depends(require_user)):
    p = await my_profile(user)
    p["places"] = await places_of(user["user_id"])
    p["planning"] = await places_of(user["user_id"], visited=False)
    return p


@api.put("/me")
async def update_me(body: ProfileIn, user: dict = Depends(require_user)):
    await my_profile(user)
    data = {k: v for k, v in body.model_dump().items() if v is not None}
    await db.profiles.update_one({"user_id": user["user_id"]}, {"$set": {**data, "env": ENV}})
    return await get_me(user)


def pair_key(a, b):
    return "|".join(sorted([a, b]))


async def connection_between(a, b):
    return await db.connections.find_one({"$or": [{"from_id": a, "to_id": b}, {"from_id": b, "to_id": a}]}, {"_id": 0})


@api.get("/travelers")
async def travelers(place: Optional[str] = None, user: dict = Depends(require_user)):
    me = user["user_id"]
    profiles = await db.profiles.find({"user_id": {"$ne": me}, "$or": [{"sample": True}, {"env": {"$in": [ENV, None]}}]},
                                      {"_id": 0, "email": 0}).to_list(500)
    conns = await db.connections.find({"$or": [{"from_id": me}, {"to_id": me}]}, {"_id": 0}).to_list(1000)
    out = []
    for p in profiles:
        if not p.get("sample"):
            p["places"] = await places_of(p["user_id"])
            p["planning"] = await places_of(p["user_id"], visited=False)
        if place and not any(place.lower() in x.lower() for x in p.get("places", []) + p.get("planning", [])):
            continue
        c = next((c for c in conns if p["user_id"] in (c["from_id"], c["to_id"])), None)
        p["connection"] = None if not c else {"id": c["id"], "status": c["status"], "outgoing": c["from_id"] == me}
        out.append(p)
    return out


@api.post("/connections")
async def connect(body: ConnectIn, user: dict = Depends(require_user)):
    me = user["user_id"]
    if body.to_user_id == me:
        raise HTTPException(400, "Cannot connect with yourself")
    target = await db.profiles.find_one({"user_id": body.to_user_id}, {"_id": 0})
    if not target:
        raise HTTPException(404, "Traveller not found")
    if await connection_between(me, body.to_user_id):
        raise HTTPException(409, "Connection already exists")
    await my_profile(user)
    c = {"id": str(uuid.uuid4()), "from_id": me, "to_id": body.to_user_id, "pair": pair_key(me, body.to_user_id),
         "message": body.message or "", "status": "accepted" if target.get("sample") else "pending", "created_at": now()}
    try:
        await db.connections.insert_one(dict(c))
    except DuplicateKeyError:
        raise HTTPException(409, "Connection already exists")
    return c


@api.get("/connections")
async def my_connections(user: dict = Depends(require_user)):
    me = user["user_id"]
    conns = await db.connections.find({"$or": [{"from_id": me}, {"to_id": me}]}, {"_id": 0}).to_list(1000)
    ids = [c["to_id"] if c["from_id"] == me else c["from_id"] for c in conns]
    profs = {p["user_id"]: p for p in await db.profiles.find({"user_id": {"$in": ids}}, {"_id": 0, "email": 0}).to_list(1000)}
    for c in conns:
        other = c["to_id"] if c["from_id"] == me else c["from_id"]
        c["other"] = profs.get(other, {"user_id": other, "name": "Traveller"})
        c["outgoing"] = c["from_id"] == me
    return conns


@api.post("/connections/{cid}/accept")
async def accept(cid: str, user: dict = Depends(require_user)):
    res = await db.connections.update_one({"id": cid, "to_id": user["user_id"], "status": "pending"}, {"$set": {"status": "accepted"}})
    if not res.modified_count:
        raise HTTPException(404, "Request not found")
    return {"ok": True}


@api.delete("/connections/{cid}")
async def decline(cid: str, user: dict = Depends(require_user)):
    me = user["user_id"]
    res = await db.connections.delete_one({"id": cid, "$or": [{"from_id": me}, {"to_id": me}]})
    if not res.deleted_count:
        raise HTTPException(404, "Not found")
    return {"ok": True}


async def require_connected(me, other):
    c = await connection_between(me, other)
    if not c or c["status"] != "accepted":
        raise HTTPException(403, "You need to be connected to message")


@api.get("/messages/{other_id}")
async def get_messages(other_id: str, user: dict = Depends(require_user)):
    await require_connected(user["user_id"], other_id)
    return await db.messages.find({"pair": pair_key(user["user_id"], other_id)}, {"_id": 0}).sort("created_at", 1).to_list(500)


@api.post("/messages/{other_id}")
async def send_message(other_id: str, body: MessageIn, user: dict = Depends(require_user)):
    await require_connected(user["user_id"], other_id)
    m = {"id": str(uuid.uuid4()), "pair": pair_key(user["user_id"], other_id), "from_id": user["user_id"],
         "to_id": other_id, "text": body.text, "created_at": now()}
    await db.messages.insert_one(dict(m))
    return m


@api.get("/")
async def root():
    return {"message": "YatraSmart API"}


app.include_router(api)
app.include_router(make_tips_router(db))
app.include_router(clerk_router)
app.add_middleware(CORSMiddleware, allow_credentials=True,
                   allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','), allow_methods=["*"], allow_headers=["*"])


@app.on_event("startup")
async def startup():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    await seed_samples()
    await db.trips.update_many({"status": "generating"}, {"$set": {"status": "failed", "error": "interrupted"}})
    try:
        await asyncio.to_thread(storage.init_storage)
    except Exception as e:
        logger.error("Storage init failed: %s", e)


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
