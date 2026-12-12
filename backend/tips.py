
import io
import uuid
from datetime import date, datetime, timezone
from typing import List, Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Response,
    UploadFile,
)
from PIL import Image
from starlette.concurrency import run_in_threadpool

try:
    from backend import storage
    from backend.clerk_auth import require_user
except ModuleNotFoundError:
    import storage
    from clerk_auth import require_user


MIME = {
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",
}

MAX_BYTES = 6 * 1024 * 1024
MAX_PHOTOS = 4


def city_of(name: str) -> str:
    return (name or "").split(",")[0].strip()


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def read_valid_photo(f: UploadFile):
    ext = (f.filename or "").rsplit(".", 1)[-1].lower()

    if ext not in MIME:
        raise HTTPException(
            400,
            "Photos must be JPG, PNG or WEBP",
        )

    data = await f.read()

    if len(data) > MAX_BYTES:
        raise HTTPException(
            400,
            "Each photo must be under 6 MB",
        )

    try:
        with Image.open(io.BytesIO(data)) as im:
            im.verify()
    except Exception:
        raise HTTPException(
            400,
            f"{f.filename} is not a valid image",
        )

    return ext, data


async def validate_photos(photos: List[UploadFile]):
    if len(photos) > MAX_PHOTOS:
        raise HTTPException(
            400,
            f"Up to {MAX_PHOTOS} photos per tip",
        )

    return [
        await read_valid_photo(photo)
        for photo in photos
    ]


async def upload_photos(db, user_id: str, checked):
    paths = []

    for ext, data in checked:
        path = (
            f"yatrasmart/tips/{user_id}/"
            f"{uuid.uuid4()}.{ext}"
        )

        try:
            result = await run_in_threadpool(
                storage.put_object,
                path,
                data,
                MIME[ext],
            )
        except Exception:
            raise HTTPException(
                502,
                "Photo upload failed, please try again",
            )

        paths.append(result["path"])

        await db.files.insert_one({
            "id": str(uuid.uuid4()),
            "storage_path": result["path"],
            "content_type": MIME[ext],
            "user_id": user_id,
            "is_deleted": False,
            "created_at": now_iso(),
        })

    return paths


async def has_visited(db, uid: str, place: str) -> bool:
    today = date.today().isoformat()

    trips = await db.trips.find(
        {
            "user_id": uid,
            "status": "ready",
            "end_date": {"$lt": today},
        },
        {
            "destination_name": 1,
            "destination": 1,
            "_id": 0,
        },
    ).to_list(200)

    return any(
        city_of(
            trip.get("destination_name") or trip["destination"]
        ).lower() == place.lower()
        for trip in trips
    )


def present_tip(tip: dict, user_id: str) -> dict:
    likes = tip.pop("likes", [])

    return {
        **tip,
        "like_count": len(likes),
        "liked": user_id in likes,
        "mine": tip["user_id"] == user_id,
    }


async def fetch_photo(path: str):
    try:
        return await run_in_threadpool(
            storage.get_object,
            path,
        )
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            502,
            "Photo unavailable",
        )


def make_tips_router(db):
    router = APIRouter(prefix="/api")

    @router.post("/tips")
    async def create_tip(
        place: str = Form(..., min_length=2, max_length=80),
        text: str = Form(..., min_length=3, max_length=1500),
        attraction: Optional[str] = Form(None),
        photos: List[UploadFile] = File(default=[]),
        user: dict = Depends(require_user),
    ):
        uid = user["user_id"]

        checked = await validate_photos(photos)
        paths = await upload_photos(db, uid, checked)

        prof = await db.profiles.find_one(
            {"user_id": uid},
            {"_id": 0},
        ) or {}

        place = city_of(place)

        tip = {
            "id": str(uuid.uuid4()),
            "user_id": uid,
            "author": prof.get("name") or "Traveller",
            "avatar": prof.get("avatar") or "",
            "place": place,
            "place_lc": place.lower(),
            "text": text.strip(),
            "attraction": (attraction or "").strip()[:120],
            "photos": paths,
            "verified": await has_visited(db, uid, place),
            "likes": [],
            "created_at": now_iso(),
        }

        await db.tips.insert_one(dict(tip))

        tip.pop("place_lc")

        return tip

    @router.get("/tips")
    async def list_tips(
        place: str,
        user: dict = Depends(require_user),
    ):
        tips = await db.tips.find(
            {
                "place_lc": city_of(place).lower(),
                "is_deleted": {"$ne": True},
            },
            {
                "_id": 0,
                "place_lc": 0,
            },
        ).sort(
            "created_at",
            -1,
        ).to_list(200)

        return [
            present_tip(tip, user["user_id"])
            for tip in tips
        ]

    @router.post("/tips/{tip_id}/like")
    async def like_tip(
        tip_id: str,
        user: dict = Depends(require_user),
    ):
        tip = await db.tips.find_one(
            {
                "id": tip_id,
                "is_deleted": {"$ne": True},
            },
            {
                "_id": 0,
                "likes": 1,
            },
        )

        if not tip:
            raise HTTPException(404, "Tip not found")

        operation = (
            "$pull"
            if user["user_id"] in tip.get("likes", [])
            else "$addToSet"
        )

        await db.tips.update_one(
            {"id": tip_id},
            {
                operation: {
                    "likes": user["user_id"],
                }
            },
        )

        updated = await db.tips.find_one(
            {"id": tip_id},
            {"_id": 0, "likes": 1},
        )

        likes = updated.get("likes", [])

        return {
            "liked": user["user_id"] in likes,
            "like_count": len(likes),
        }

    @router.delete("/tips/{tip_id}")
    async def delete_tip(
        tip_id: str,
        user: dict = Depends(require_user),
    ):
        tip = await db.tips.find_one(
            {
                "id": tip_id,
                "user_id": user["user_id"],
            },
            {
                "_id": 0,
                "photos": 1,
            },
        )

        if not tip:
            raise HTTPException(404, "Tip not found")

        await db.tips.update_one(
            {"id": tip_id},
            {
                "$set": {
                    "is_deleted": True,
                }
            },
        )

        await db.files.update_many(
            {
                "user_id": user["user_id"],
                "storage_path": {
                    "$in": tip.get("photos", []),
                },
            },
            {
                "$set": {
                    "is_deleted": True,
                }
            },
        )

        return {"ok": True}

    @router.get("/tip-photos/{path:path}")
    async def tip_photo(path: str):
        rec = await db.files.find_one(
            {
                "storage_path": path,
                "is_deleted": False,
            },
            {"_id": 0},
        )

        if not rec:
            raise HTTPException(404, "Photo not found")

        content, content_type = await fetch_photo(path)

        return Response(
            content=content,
            media_type=content_type or rec["content_type"],
            headers={
                "Cache-Control": "public, max-age=86400",
            },
        )

    return router
