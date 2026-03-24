import os
from dotenv import load_dotenv
load_dotenv()  # Load .env before any module reads os.getenv()

from fastapi import FastAPI, Query, HTTPException, UploadFile, File, Form, Depends, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pandas as pd
import math
import random
import logging
import json
from typing import Optional, List
import amazon_agent
import sarvam_service
import database as db
import auth as auth_utils

# Telegram bot — loaded only when TELEGRAM_BOT_TOKEN is configured
try:
    import telegram_bot as _tg_bot
    _TELEGRAM_ENABLED = True
except ImportError:
    _tg_bot = None
    _TELEGRAM_ENABLED = False

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="SmartCart AI API", version="1.0.0")

_origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

df: pd.DataFrame = None

CATEGORY_IMAGES = {
    "Electronics": "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=600&q=80",
    "Laptops": "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=600&q=80",
    "Mobiles": "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600&q=80",
    "Clothing Men": "https://images.unsplash.com/photo-1516257984-b1b4d707412e?w=600&q=80",
    "Clothing Women": "https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=600&q=80",
    "Beauty": "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=600&q=80",
    "Toys & Games": "https://images.unsplash.com/photo-1558060370-d644479cb6f7?w=600&q=80",
    "Sports & Fitness": "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&q=80",
    "Automotive": "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=600&q=80",
    "Pet Supplies": "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=600&q=80",
    "Home & Kitchen": "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=600&q=80",
    "Health": "https://images.unsplash.com/photo-1505751172876-fa1923c5c528?w=600&q=80",
    "Books": "https://images.unsplash.com/photo-1512820790803-83ca734da794?w=600&q=80",
}

CATEGORY_ICONS = {
    "Electronics": "💻",
    "Laptops": "🖥️",
    "Mobiles": "📱",
    "Clothing Men": "👔",
    "Clothing Women": "👗",
    "Beauty": "💄",
    "Toys & Games": "🧸",
    "Sports & Fitness": "🏋️",
    "Automotive": "🚗",
    "Pet Supplies": "🐾",
    "Home & Kitchen": "🏠",
    "Health": "💊",
    "Books": "📚",
}


def safe_float(val, default=0.0):
    try:
        return float(val)
    except (TypeError, ValueError):
        return default


def product_to_dict(row):
    """Clean product row for JSON response."""
    price = safe_float(row.get("price_inr"), 0)
    rating = safe_float(row.get("rating"), 0)
    review_count = safe_float(row.get("review_count"), 0)

    # Generate a mock original price (10-40% higher)
    discount_pct = random.randint(10, 40)
    original_price = round(price * (1 + discount_pct / 100), 2)

    return {
        "asin": str(row.get("asin", "")),
        "title": str(row.get("title", "")),
        "category": str(row.get("category", "")),
        "price_inr": price,
        "original_price": original_price,
        "discount_pct": discount_pct,
        "rating": rating,
        "review_count": int(review_count),
        "image_url": str(row.get("image_url", "")),
        "delivery_info": str(row.get("delivery_info", "")),
        "sponsored": str(row.get("sponsored", "False")) == "True",
        "product_url": str(row.get("product_url", "")),
        "ai_review_summary": str(row.get("ai_review_summary", "")),
    }


@app.on_event("startup")
async def load_data():
    global df
    for _sql in [
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS firebase_uid VARCHAR(128)",
        "ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL",
    ]:
        try:
            db.execute(_sql)
        except Exception:
            pass
    try:
        db.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_firebase_uid ON users(firebase_uid)")
    except Exception:
        pass
    try:
        rows = db.query_all(
            "SELECT asin, title, category, price_inr, original_price, discount_pct, "
            "rating, review_count, image_url, delivery_info, sponsored, product_url, "
            "ai_review_summary FROM products ORDER BY asin"
        )
        if rows:
            df = pd.DataFrame(rows)
            df["price_inr"]    = pd.to_numeric(df["price_inr"],    errors="coerce")
            df["rating"]       = pd.to_numeric(df["rating"],       errors="coerce").fillna(0)
            df["review_count"] = pd.to_numeric(df["review_count"], errors="coerce").fillna(0)
            df["discount_pct"] = pd.to_numeric(df["discount_pct"], errors="coerce").fillna(15)
            df["original_price"] = pd.to_numeric(df["original_price"], errors="coerce")
            df = df[df["price_inr"].notna() & (df["price_inr"] > 0)].fillna({
                "ai_review_summary": "",
                "delivery_info": "",
                "image_url": "",
                "product_url": "",
            }).reset_index(drop=True)
            print(f"Loaded {len(df)} products from NeonDB")
        else:
            raise ValueError("DB returned 0 rows")
    except Exception as e:
        print(f"NeonDB load failed ({e}), falling back to CSV")
        try:
            df = pd.read_csv("amazon_dataset.csv")
            df = df.dropna(subset=["title"])
            df["price_inr"] = pd.to_numeric(df["price_inr"], errors="coerce")
            df["rating"]    = pd.to_numeric(df["rating"],    errors="coerce").fillna(0)
            df["review_count"] = pd.to_numeric(df["review_count"], errors="coerce").fillna(0)
            df = df.fillna({"ai_review_summary": "", "delivery_info": "", "image_url": "", "product_url": ""})
            df = df[df["price_inr"].notna() & (df["price_inr"] > 0)].reset_index(drop=True)
            random.seed(42)
            df["discount_pct"]   = [random.randint(10, 40) for _ in range(len(df))]
            df["original_price"] = df.apply(lambda r: round(r["price_inr"] * (1 + r["discount_pct"] / 100), 2), axis=1)
            print(f"Loaded {len(df)} products from CSV fallback")
        except Exception as e2:
            print(f"CSV fallback failed: {e2}")
            df = pd.DataFrame()

    # Telegram bot — initialise after data is ready
    if _TELEGRAM_ENABLED and os.getenv("TELEGRAM_BOT_TOKEN"):
        backend_url = os.getenv("BACKEND_URL", "").strip()
        _tg_bot.init(df, _df_stats)
        if backend_url:
            await _tg_bot.setup_webhook(backend_url)
        else:
            logger.warning("BACKEND_URL not set — Telegram webhook NOT registered (set it in Azure app settings)")


@app.get("/")
async def root():
    return {"message": "SmartCart AI API is running", "total_products": len(df) if df is not None else 0}


@app.get("/api/health")
async def health():
    return {"status": "ok", "products_loaded": len(df) if df is not None else 0}


@app.get("/api/categories")
async def get_categories():
    """Get all categories with counts, avg price, avg rating."""
    if df is None or df.empty:
        return []
    result = []
    for cat, group in df.groupby("category"):
        result.append(
            {
                "name": cat,
                "count": int(len(group)),
                "avg_price": round(float(group["price_inr"].mean()), 2),
                "avg_rating": round(float(group["rating"].mean()), 2),
                "image": CATEGORY_IMAGES.get(cat, ""),
                "icon": CATEGORY_ICONS.get(cat, "🛍️"),
            }
        )
    return sorted(result, key=lambda x: x["count"], reverse=True)


@app.get("/api/products")
async def get_products(
    category: Optional[str] = Query(None),
    min_price: Optional[float] = Query(None),
    max_price: Optional[float] = Query(None),
    min_rating: Optional[float] = Query(None),
    search: Optional[str] = Query(None),
    sort_by: str = Query("popularity"),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=60),
):
    """Get products with filters, sorting and pagination."""
    if df is None or df.empty:
        return {"products": [], "total": 0, "page": 1, "per_page": per_page, "total_pages": 0}

    filtered = df.copy()

    if category and category != "All":
        filtered = filtered[filtered["category"] == category]

    if min_price is not None:
        filtered = filtered[filtered["price_inr"] >= min_price]

    if max_price is not None:
        filtered = filtered[filtered["price_inr"] <= max_price]

    if min_rating is not None:
        filtered = filtered[filtered["rating"] >= min_rating]

    if search:
        mask = filtered["title"].str.contains(search, case=False, na=False)
        cat_mask = filtered["category"].str.contains(search, case=False, na=False)
        filtered = filtered[mask | cat_mask]

    # Sort
    if sort_by == "price_asc":
        filtered = filtered.sort_values("price_inr", ascending=True)
    elif sort_by == "price_desc":
        filtered = filtered.sort_values("price_inr", ascending=False)
    elif sort_by == "rating":
        filtered = filtered.sort_values("rating", ascending=False)
    elif sort_by == "reviews":
        filtered = filtered.sort_values("review_count", ascending=False)
    else:
        # Popularity: combined score
        filtered = filtered.sort_values(["rating", "review_count"], ascending=[False, False])

    total = len(filtered)
    total_pages = max(1, math.ceil(total / per_page))
    page = min(page, total_pages)
    start = (page - 1) * per_page
    end = start + per_page

    products = [product_to_dict(row) for _, row in filtered.iloc[start:end].iterrows()]

    return {
        "products": products,
        "total": total,
        "page": page,
        "per_page": per_page,
        "total_pages": total_pages,
    }


@app.get("/api/products/{asin}")
async def get_product(asin: str):
    """Get single product by ASIN."""
    if df is None or df.empty:
        raise HTTPException(status_code=404, detail="Product not found")

    matches = df[df["asin"] == asin]
    if matches.empty:
        raise HTTPException(status_code=404, detail="Product not found")

    row = matches.iloc[0]
    product = product_to_dict(row)

    # Get related products from same category
    cat = row["category"]
    related_df = df[(df["category"] == cat) & (df["asin"] != asin)]
    related_sample = related_df.sort_values("rating", ascending=False).head(8)
    product["related_products"] = [product_to_dict(r) for _, r in related_sample.iterrows()]

    return product


@app.get("/api/featured")
async def get_featured(limit: int = 12):
    """Get top-rated featured products (one per category)."""
    if df is None or df.empty:
        return []
    top = df.sort_values(["rating", "review_count"], ascending=[False, False])
    # Take top products ensuring category diversity
    result = []
    seen_cats = set()
    for _, row in top.iterrows():
        cat = row["category"]
        if cat not in seen_cats:
            seen_cats.add(cat)
            result.append(product_to_dict(row))
        if len(result) >= limit:
            break
    return result


@app.get("/api/bestsellers")
async def get_bestsellers(category: Optional[str] = Query(None), limit: int = 10):
    """Get bestsellers - highest review count."""
    if df is None or df.empty:
        return []
    filtered = df.copy()
    if category:
        filtered = filtered[filtered["category"] == category]
    top = filtered.sort_values("review_count", ascending=False).head(limit)
    return [product_to_dict(r) for _, r in top.iterrows()]


@app.get("/api/deals")
async def get_deals(limit: int = 16):
    """Get deals - mix of sponsored/popular products."""
    if df is None or df.empty:
        return []
    high_review = df.sort_values("review_count", ascending=False).head(50)
    sample_size = min(limit, len(high_review))
    sampled = high_review.sample(sample_size, random_state=42)
    return [product_to_dict(r) for _, r in sampled.iterrows()]


@app.get("/api/search")
async def search_products(
    q: str = Query(..., min_length=1),
    limit: int = Query(10, ge=1, le=30),
):
    """Quick search for autocomplete."""
    if df is None or df.empty:
        return []
    mask = df["title"].str.contains(q, case=False, na=False)
    results = df[mask].head(limit)
    return [
        {
            "asin": str(r["asin"]),
            "title": str(r["title"])[:80],
            "category": str(r["category"]),
            "price_inr": float(r["price_inr"]) if pd.notna(r["price_inr"]) else 0,
            "image_url": str(r["image_url"]),
            "rating": float(r["rating"]) if pd.notna(r["rating"]) else 0,
        }
        for _, r in results.iterrows()
    ]


@app.get("/api/trending")
async def get_trending(limit: int = 10):
    """Get trending products based on rating x reviews score."""
    if df is None or df.empty:
        return []
    scored = df.copy()
    scored["trend_score"] = scored["rating"] * (scored["review_count"].clip(upper=1000))
    top = scored.sort_values("trend_score", ascending=False).head(limit)
    return [product_to_dict(r) for _, r in top.iterrows()]


@app.get("/api/new-arrivals")
async def get_new_arrivals(limit: int = 12):
    """Simulate new arrivals - last rows of dataset."""
    if df is None or df.empty:
        return []
    new = df.tail(limit * 2).sample(min(limit, len(df)), random_state=99)
    return [product_to_dict(r) for _, r in new.iterrows()]


@app.get("/api/stats")
async def get_stats():
    """Overall store statistics."""
    if df is None or df.empty:
        return {}
    return {
        "total_products": int(len(df)),
        "total_categories": int(df["category"].nunique()),
        "avg_price": round(float(df["price_inr"].mean()), 2),
        "avg_rating": round(float(df["rating"].mean()), 2),
        "min_price": float(df["price_inr"].min()),
        "max_price": float(df["price_inr"].max()),
        "total_reviews": int(df["review_count"].sum()),
    }


class AgentChatRequest(BaseModel):
    message: str
    session_id: str
    page_context: Optional[dict] = None


class FirebaseAuthRequest(BaseModel):
    id_token: str


class PlaceOrderRequest(BaseModel):
    items: list
    address: dict
    payment_method: str
    subtotal: float
    discount: float = 0
    delivery_charge: float = 0
    tax: float = 0
    grand_total: float


def get_current_user(authorization: Optional[str] = Header(None)) -> Optional[dict]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ", 1)[1]
    decoded = auth_utils.verify_firebase_token(token)
    if not decoded:
        return None
    firebase_uid = decoded["uid"]
    user_row = db.query_one(
        "SELECT id, email, username, avatar_emoji FROM users WHERE firebase_uid = $1",
        [firebase_uid]
    )
    if not user_row:
        return None
    return {"sub": str(user_row["id"]), "email": user_row["email"], "username": user_row["username"]}


def require_user(authorization: Optional[str] = Header(None)) -> dict:
    user = get_current_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    return user


def _df_stats() -> dict:
    if df is None or df.empty:
        return {"total_products": 0, "categories": 0}
    return {
        "total_products": int(len(df)),
        "categories": int(df["category"].nunique()),
        "min_price": float(df["price_inr"].min()),
        "max_price": float(df["price_inr"].max()),
        "avg_rating": round(float(df["rating"].mean()), 2),
    }


@app.post("/api/agent/chat")
async def agent_chat_endpoint(req: AgentChatRequest):
    """
    Main SmartCart AI chat endpoint.
    Accepts {message, session_id}, returns {message, products, agent_used, intent}.
    """
    if df is None or df.empty:
        raise HTTPException(status_code=503, detail="Product data not loaded")
    if not req.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")
    try:
        result = amazon_agent.chat(df, req.session_id, req.message.strip(), _df_stats(), req.page_context)
        return result
    except Exception as e:
        logger.error(f"Agent chat error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/agent/voice")
async def agent_voice_endpoint(
    audio: UploadFile = File(...),
    session_id: str = Form(...),
):
    """
    Voice chat endpoint.
    Accepts audio file (webm/wav/mp3) + session_id.
    Pipeline: Sarvam STT → optional translation → SmartCart AI agent.
    Returns same as /api/agent/chat plus transcript.
    """
    if df is None or df.empty:
        raise HTTPException(status_code=503, detail="Product data not loaded")
    try:
        audio_bytes = await audio.read()
        filename = audio.filename or "recording.webm"

        # Step 1: Speech → Text (+ language detection + translation)
        voice_result = sarvam_service.process_voice_input(audio_bytes, filename)
        english_text = voice_result["english_text"]
        original_text = voice_result["original_text"]

        if not english_text.strip():
            raise HTTPException(status_code=422, detail="No speech detected. Please speak clearly.")

        # Step 2: Run through agent
        agent_result = amazon_agent.chat(df, session_id, english_text, _df_stats())

        # Step 3: Translate AI response back to the user's language
        language_code = voice_result["language_code"]
        if voice_result["was_translated"] and agent_result.get("message"):
            agent_result["message"] = sarvam_service.translate_from_english(
                agent_result["message"], language_code
            )

        return {
            **agent_result,
            "transcript":       original_text,
            "english_text":     english_text,
            "language_code":    language_code,
            "language_name":    voice_result["language_name"],
            "was_translated":   voice_result["was_translated"],
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Voice endpoint error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/agent/suggestions")
async def agent_suggestions():
    """Return quick-start suggestion prompts for the chat widget."""
    return [
        {"label": "Best laptops under ₹50,000",   "query": "Best laptops under 50000"},
        {"label": "Top rated mobiles",              "query": "Top rated mobiles"},
        {"label": "Trending beauty products",       "query": "Trending beauty products"},
        {"label": "Budget electronics deals",       "query": "Best deals in electronics"},
        {"label": "Best fitness products",          "query": "Recommend fitness products for home workout"},
        {"label": "Gift ideas under ₹2,000",        "query": "Gift ideas under 2000"},
        {"label": "Compare gaming laptops",         "query": "Compare gaming laptops"},
        {"label": "What's popular in Books?",       "query": "Trending books"},
    ]


@app.delete("/api/agent/session/{session_id}")
async def clear_agent_session(session_id: str):
    """Clear conversation session memory."""
    amazon_agent.clear_session(session_id)
    return {"status": "cleared", "session_id": session_id}


@app.post("/api/auth/firebase")
async def firebase_auth(req: FirebaseAuthRequest):
    decoded = auth_utils.verify_firebase_token(req.id_token)
    if not decoded:
        raise HTTPException(status_code=401, detail="Invalid Firebase token")

    firebase_uid = decoded["uid"]
    email = decoded.get("email", "")
    name = decoded.get("name") or (email.split("@")[0] if email else firebase_uid[:12])

    existing = db.query_one(
        "SELECT id, email, username, avatar_emoji FROM users WHERE firebase_uid = $1",
        [firebase_uid]
    )
    if existing:
        return {"user": existing}

    by_email = db.query_one("SELECT id FROM users WHERE email = $1", [email]) if email else None
    if by_email:
        user = db.execute_returning(
            "UPDATE users SET firebase_uid = $1 WHERE id = $2 RETURNING id, email, username, avatar_emoji",
            [firebase_uid, by_email["id"]]
        )
    else:
        avatars = ["🧑", "👨", "👩", "🧑‍💻", "👨‍💼", "👩‍💼", "🧑‍🎓", "😎", "🤓", "🥳"]
        user = db.execute_returning(
            "INSERT INTO users (firebase_uid, email, username, avatar_emoji) "
            "VALUES ($1, $2, $3, $4) RETURNING id, email, username, avatar_emoji",
            [firebase_uid, email, name, random.choice(avatars)]
        )
    if not user:
        raise HTTPException(status_code=500, detail="Failed to create user")
    return {"user": user}


# ═══════════════════════════════════════════════════════════════════════════════
# ORDER ENDPOINTS
# ═══════════════════════════════════════════════════════════════════════════════

@app.post("/api/orders")
async def place_order(req: PlaceOrderRequest, user: Optional[dict] = Depends(get_current_user)):
    """Place a new order. Works for both authenticated and guest users."""
    import time as _time
    order_id = "BX" + str(int(_time.time() * 1000))[-8:].upper()
    user_id = user["sub"] if user else None

    order = db.execute_returning(
        "INSERT INTO orders "
        "(order_id, user_id, items, address, payment_method, subtotal, discount, delivery_charge, tax, grand_total) "
        "VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id, order_id, created_at, status",
        [
            order_id,
            user_id,
            json.dumps(req.items),
            json.dumps(req.address),
            req.payment_method,
            req.subtotal,
            req.discount,
            req.delivery_charge,
            req.tax,
            req.grand_total,
        ]
    )
    if not order:
        raise HTTPException(status_code=500, detail="Failed to place order")

    return {
        "order_id":   order["order_id"],
        "status":     order["status"],
        "created_at": str(order["created_at"]),
        "message":    "Order placed successfully!"
    }


@app.get("/api/orders")
async def get_orders(user: dict = Depends(require_user)):
    """Get all orders for the authenticated user."""
    orders = db.query_all(
        "SELECT order_id, items, address, payment_method, grand_total, status, created_at "
        "FROM orders WHERE user_id = $1 ORDER BY created_at DESC",
        [user["sub"]]
    )
    result = []
    for o in orders:
        try:
            o["items"]   = json.loads(o["items"]) if isinstance(o["items"], str) else o["items"]
            o["address"] = json.loads(o["address"]) if isinstance(o["address"], str) else o["address"]
        except Exception:
            pass
        o["created_at"] = str(o.get("created_at", ""))
        result.append(o)
    return result


@app.get("/api/orders/{order_id}")
async def get_order(order_id: str, user: Optional[dict] = Depends(get_current_user)):
    """Get single order by ID."""
    row = db.query_one("SELECT * FROM orders WHERE order_id = $1", [order_id])
    if not row:
        raise HTTPException(status_code=404, detail="Order not found")
    try:
        row["items"]   = json.loads(row["items"]) if isinstance(row["items"], str) else row["items"]
        row["address"] = json.loads(row["address"]) if isinstance(row["address"], str) else row["address"]
    except Exception:
        pass
    row["created_at"] = str(row.get("created_at", ""))
    return row


# ═══════════════════════════════════════════════════════════════════════════════
# TELEGRAM BOT WEBHOOK
# ═══════════════════════════════════════════════════════════════════════════════

@app.post("/api/telegram/webhook")
async def telegram_webhook(request: Request):
    """
    Receives Telegram update objects sent by Telegram's servers.
    Telegram calls this URL for every message/button-press sent to the bot.
    The endpoint must respond with 200 OK quickly; heavy work runs in the background.
    """
    if not _TELEGRAM_ENABLED:
        raise HTTPException(status_code=503, detail="Telegram bot not available")
    data = await request.json()
    await _tg_bot.handle_update(data)
    return {"ok": True}
