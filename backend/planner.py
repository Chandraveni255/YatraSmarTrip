
import asyncio
import json
import math
import os
import re
import uuid
from datetime import date, timedelta

import httpx


FALLBACK_IMG = (
    "https://images.unsplash.com/photo-1524492412937-b28074a5d7da"
    "?crop=entropy&cs=srgb&fm=jpg&q=70&w=900"
)

FOOD_IMG = (
    "https://images.unsplash.com/photo-1559561724-732dbca7be1e"
    "?crop=entropy&cs=srgb&fm=jpg&q=70&w=900"
)

UA = {
    "User-Agent": (
        "YatraSmartTripPlanner/1.0 "
        "(https://yatrasmart.app; support@yatrasmart.app) httpx/0.28"
    )
}


SYSTEM = """You are an expert local travel planner who has personally lived in and guided trips across India and the world.

You build realistic, human-feeling itineraries: logical geographic clustering, sensible timings, real places that actually exist,
honest entry fees in Indian Rupees (INR) for Indian adult tourists, real famous restaurants, and genuine cultural insight.

If the destination is in India, prioritise the MOST FAMOUS tourist attractions of that place first.

Always respond with ONLY valid minified JSON, no markdown, no commentary."""


SCHEMA = """{
 "destination":"City, State/Region, Country","is_india":true,
 "center":{"lat":0.0,"lng":0.0},
 "summary":"2-3 warm sentences about the trip",
 "best_area_to_stay":"area name and why","stay_per_night_inr":0,
 "days":[{"day":1,"theme":"short theme","attractions":[{"name":"exact place name","wiki_title":"English Wikipedia article title if exists","description":"1-2 sentences","category":"Fort|Temple|Museum|Nature|Market|Palace|Beach|Monument|Experience","lat":0.0,"lng":0.0,"entry_fee_inr":0,"timings":"9:00 AM - 5:00 PM","closed_on":["Friday"],"duration_hrs":1.5,"best_time":"Morning"}],
   "restaurants":[{"name":"real restaurant","meal":"Breakfast|Lunch|Dinner","cuisine":"...","must_try":"dish","avg_cost_for_one_inr":0,"lat":0.0,"lng":0.0}],
   "local_transport_inr":0}],
 "culture":{"history":"short paragraph","heritage_sites":["..."],"traditions":["..."],"festivals":["..."],"cuisine":["..."],"crafts":["..."],"etiquette":["..."],"language_tips":["phrase - meaning"]},
 "tips":["..."]
}"""


# ---------- AI integration ----------

async def ask_llm(prompt: str):
    api_key = os.environ.get("ANTHROPIC_API_KEY")

    if not api_key:
        raise RuntimeError(
            "ANTHROPIC_API_KEY is missing from the backend .env file."
        )

    headers = {
        "x-api-key": api_key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
    }

    payload = {
        "model": os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-6"),
        "max_tokens": 12000,
        "system": SYSTEM,
        "messages": [
            {"role": "user", "content": prompt}
        ],
    }

    async with httpx.AsyncClient(timeout=180) as client:
        response = await client.post(
            "https://api.anthropic.com/v1/messages",
            headers=headers,
            json=payload,
        )

        # Show the actual Anthropic error instead of hiding it
        # behind a generic HTTP status message.
        if response.is_error:
            raise RuntimeError(
                f"Anthropic API error ({response.status_code}): "
                f"{response.text[:1500]}"
            )

        result = response.json()

    response_text = "".join(
        block["text"]
        for block in result.get("content", [])
        if block.get("type") == "text"
    )

    if not response_text.strip():
        raise ValueError("Anthropic returned an empty response.")

    return _parse_json(response_text)


def _parse_json(text: str):
    text = text.strip()

    # Remove optional Markdown code fences.
    text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\s*```$", "", text)

    # Extract the first valid JSON object.
    decoder = json.JSONDecoder()

    for index, character in enumerate(text):
        if character == "{":
            try:
                result, _ = decoder.raw_decode(text[index:])
                return result
            except json.JSONDecodeError:
                continue

    raise ValueError("AI did not return valid JSON.")


# ---------- Location helpers ----------

def has_coords(a):
    return (
        isinstance(a.get("lat"), (int, float))
        and isinstance(a.get("lng"), (int, float))
    )


def validate_plan(plan, num_days):
    days = [
        d for d in plan.get("days", [])
        if any(
            has_coords(a)
            for a in d.get("attractions", [])
        )
        and d.get("restaurants")
    ]

    if (
        len(days) < num_days
        or not has_coords(plan.get("center") or {})
        or not (plan.get("culture") or {}).get("history")
    ):
        raise ValueError("Incomplete plan from AI")

    days = days[:num_days]

    for i, day in enumerate(days, 1):
        day["day"] = i

    plan["days"] = days
    plan.setdefault("culture", {})

    return plan


def haversine(a, b):
    r = 6371

    la1, lo1, la2, lo2 = map(
        math.radians,
        [
            a["lat"],
            a["lng"],
            b["lat"],
            b["lng"],
        ],
    )

    h = (
        math.sin((la2 - la1) / 2) ** 2
        + math.cos(la1)
        * math.cos(la2)
        * math.sin((lo2 - lo1) / 2) ** 2
    )

    return 2 * r * math.asin(math.sqrt(h))


def road_km(a, b):
    return round(haversine(a, b) * 1.35, 1)


def nearest_order(points, start):
    remaining = list(points)
    ordered = []
    current = start

    while remaining:
        nxt = min(
            remaining,
            key=lambda point: haversine(current, point),
        )

        ordered.append(nxt)
        remaining.remove(nxt)
        current = nxt

    return ordered


# ---------- Attraction images ----------

async def _wiki_image(client, query):
    try:
        response = await client.get(
            "https://en.wikipedia.org/w/api.php",
            params={
                "action": "query",
                "generator": "search",
                "gsrsearch": query,
                "gsrlimit": 1,
                "prop": "pageimages",
                "piprop": "thumbnail",
                "pithumbsize": 900,
                "format": "json",
            },
            headers=UA,
            timeout=10,
        )

        response.raise_for_status()

        pages = (
            response.json()
            .get("query", {})
            .get("pages", {})
        )

        for page in pages.values():
            if page.get("thumbnail"):
                return page["thumbnail"]["source"]

        response = await client.get(
            "https://commons.wikimedia.org/w/api.php",
            params={
                "action": "query",
                "generator": "search",
                "gsrsearch": query,
                "gsrnamespace": 6,
                "gsrlimit": 1,
                "prop": "imageinfo",
                "iiprop": "url",
                "iiurlwidth": 900,
                "format": "json",
            },
            headers=UA,
            timeout=10,
        )

        response.raise_for_status()

        pages = (
            response.json()
            .get("query", {})
            .get("pages", {})
        )

        for page in pages.values():
            if page.get("imageinfo"):
                return page["imageinfo"][0].get("thumburl")

    except Exception:
        pass

    return None


async def attach_images(attractions, destination):
    async with httpx.AsyncClient() as client:
        images = await asyncio.gather(
            *[
                _wiki_image(
                    client,
                    attraction.get("wiki_title")
                    or f"{attraction['name']} {destination}",
                )
                for attraction in attractions
            ]
        )

        for attraction, img in zip(attractions, images):
            attraction["image"] = (
                img
                or attraction.get("image")
                or FALLBACK_IMG
            )


# ---------- Attraction preparation ----------

def _prepare_attractions(day, weekday):
    attractions = [
        a for a in day.get("attractions", [])
        if has_coords(a)
    ]

    for attraction in attractions:
        attraction.setdefault("id", str(uuid.uuid4()))

        attraction["entry_fee_inr"] = int(
            attraction.get("entry_fee_inr") or 0
        )

        override = attraction.get("override")

        attraction["is_closed"] = (
            override == "closed"
            if override
            else weekday in (attraction.get("closed_on") or [])
        )

    return attractions


def _order_stops(day, attractions, fees, budget_per_day, center):
    if fees <= budget_per_day:
        day["priority"] = "distance"
        return nearest_order(attractions, center)

    day["priority"] = "cost"

    return sorted(
        attractions,
        key=lambda attraction: attraction["entry_fee_inr"],
    )


def _estimate_legs(day, ordered, center):
    day.pop("road_exact", None)
    day.pop("route_polyline", None)

    previous = center

    for attraction in ordered:
        attraction.pop("road_exact", None)

        attraction["distance_km"] = road_km(
            previous,
            attraction,
        )

        attraction["travel_min"] = max(
            5,
            round(attraction["distance_km"] / 22 * 60),
        )

        previous = attraction


def _nearest_stop(ordered, point):
    return min(
        ordered,
        key=lambda stop: haversine(stop, point),
    )


def _prepare_restaurants(day, ordered):
    for restaurant in day.get("restaurants", []):
        restaurant.setdefault("id", str(uuid.uuid4()))

        restaurant["avg_cost_for_one_inr"] = int(
            restaurant.get("avg_cost_for_one_inr") or 0
        )

        restaurant["image"] = FOOD_IMG

        if has_coords(restaurant) and ordered:
            nearest = _nearest_stop(ordered, restaurant)

            restaurant["distance_km"] = road_km(
                nearest,
                restaurant,
            )

    return sum(
        restaurant["avg_cost_for_one_inr"]
        for restaurant in day.get("restaurants", [])
    )


# ---------- Daily planning ----------

def process_day(day, start_date: date, budget_per_day: float, center):
    current_date = start_date + timedelta(
        days=day["day"] - 1
    )

    day["date"] = current_date.isoformat()

    attractions = _prepare_attractions(
        day,
        current_date.strftime("%A"),
    )

    fees = sum(
        attraction["entry_fee_inr"]
        for attraction in attractions
    )

    ordered = _order_stops(
        day,
        attractions,
        fees,
        budget_per_day,
        center,
    )

    _estimate_legs(day, ordered, center)

    day["attractions"] = ordered

    food = _prepare_restaurants(day, ordered)

    transport = int(
        day.get("local_transport_inr") or 0
    )

    day["local_transport_inr"] = transport

    day["total_distance_km"] = round(
        sum(
            attraction["distance_km"]
            for attraction in ordered
        ),
        1,
    )

    day["cost"] = {
        "attractions": fees,
        "food": food,
        "transport": transport,
        "total": fees + food + transport,
    }

    day["budget_per_day"] = round(budget_per_day)

    day["closed_count"] = sum(
        1 for attraction in ordered
        if attraction["is_closed"]
    )

    return day


# ---------- Budget calculations ----------

def compute_totals(trip):
    plan = trip["plan"]

    nights = max(trip["num_days"] - 1, 0)

    stay = (
        int(plan.get("stay_per_night_inr") or 0)
        * nights
    )

    days_total = sum(
        day["cost"]["total"]
        for day in plan["days"]
    )

    total = days_total + stay

    plan["totals"] = {
        "attractions": sum(
            day["cost"]["attractions"]
            for day in plan["days"]
        ),
        "food": sum(
            day["cost"]["food"]
            for day in plan["days"]
        ),
        "transport": sum(
            day["cost"]["transport"]
            for day in plan["days"]
        ),
        "stay": stay,
        "total": total,
        "budget": trip["budget"],
        "remaining": trip["budget"] - total,
        "within_budget": total <= trip["budget"],
        "distance_km": round(
            sum(
                day["total_distance_km"]
                for day in plan["days"]
            ),
            1,
        ),
    }


def day_budget(trip):
    plan = trip["plan"]

    stay = (
        int(plan.get("stay_per_night_inr") or 0)
        * max(trip["num_days"] - 1, 0)
    )

    return max(
        trip["budget"] - stay,
        0,
    ) / trip["num_days"]


async def finalize(trip):
    plan = trip["plan"]

    start = date.fromisoformat(trip["start_date"])
    budget_per_day = day_budget(trip)

    all_attractions = []

    for day in plan["days"]:
        process_day(
            day,
            start,
            budget_per_day,
            plan["center"],
        )

        all_attractions += [
            attraction
            for attraction in day["attractions"]
            if not attraction.get("image")
        ]

    await attach_images(
        all_attractions,
        plan["destination"],
    )

    compute_totals(trip)

    return trip


# ---------- AI prompts ----------

def build_prompt(trip):
    return f"""Plan a {trip['num_days']}-day trip to "{trip['destination']}" from {trip['start_date']} to {trip['end_date']}.

Total budget for ONE traveller: INR {trip['budget']} (including stay, food, entry fees, local transport).

Travel style: {trip.get('style') or 'balanced'}.

Interests: {', '.join(trip.get('interests') or []) or 'famous sights, culture, food'}.

Give 3-4 attractions per day (most famous first if in India), and 2-3 restaurants per day (breakfast/lunch/dinner).

Use accurate real lat/lng coordinates. Keep the plan within budget where possible; choose stay_per_night_inr matching the budget.

"closed_on" lists weekdays the place is closed (empty if open daily).

Return JSON exactly in this schema:

{SCHEMA}"""


def reroute_prompt(trip, day, attraction, preference, note):
    existing = [
        a["name"]
        for d in trip["plan"]["days"]
        for a in d["attractions"]
    ]

    weekday = date.fromisoformat(
        day["date"]
    ).strftime("%A")

    target = (
        f'Replace "{attraction["name"]}" (closed or unwanted)'
        if attraction
        else "Re-plan all attractions for this day"
    )

    return f"""Trip to {trip['plan']['destination']}.

Day {day['day']} is a {weekday} ({day['date']}).

{target}.

User preference: {preference}.

Extra note from user: {note or 'none'}.

Do NOT repeat any of these places: {existing}.

Suggested places must be OPEN on {weekday}.

Remaining daily attraction budget about INR {round(day_budget(trip))}.

Return JSON:

{{"attractions":[{{"name":"","wiki_title":"","description":"","category":"","lat":0.0,"lng":0.0,"entry_fee_inr":0,"timings":"","closed_on":[],"duration_hrs":1.5,"best_time":""}}],"reason":"1 sentence why"}}

Return {'exactly 1 attraction' if attraction else '3-4 attractions'}."""
