"""
SmartCart AI Shopping Agent - Multi-Agent System
================================================
Powered by: Groq LLaMA 3.3-70B (reasoning) + LLaMA 3.1-8B (intent)
           + Sarvam AI (voice STT + multilingual translation)

Architecture:
  User message / Voice
      ↓
  [Intent Extractor]  ← fast LLaMA 3.1-8B, JSON mode
      ↓
  [Agent Router]  → routes to 9 specialized agents
      ↓
  [Data Layer]    ← pandas DataFrame (amazon_dataset.csv)
      ↓
  [Response Generator]  ← LLaMA 3.3-70B with product context + reviews
      ↓
  Structured response {message, products, agent_used}

Agents:
  1. product_search   – Generic keyword + multi-filter search
  2. price_search     – Budget / cheapest / under-price search
  3. rating_search    – Highest rated / quality-focused
  4. deal_finder      – Best value score (high rating / low price ratio)
  5. trending         – Most popular (review_count × rating)
  6. review_qa        – Q&A grounded in ai_review_summary text
  7. comparison       – Side-by-side product comparison
  8. recommendation   – Use-case / gift / need-based suggestions
  9. category_expert  – Category statistics + top picks
 10. general_qa       – Store FAQs, delivery, policies
"""

import os
import json
import re
import logging
import math
from typing import Dict, List, Any, Optional, Tuple

import pandas as pd
import numpy as np
from groq import Groq

logger = logging.getLogger(__name__)

GROQ_API_KEY  = os.getenv("GROQ_API_KEY", "")
INTENT_MODEL  = "llama-3.1-8b-instant"
RESPOND_MODEL = "llama-3.3-70b-versatile"

# ── In-Memory Session Store ────────────────────────────────────────────────────
# {session_id: {messages, last_products_data, context}}
_sessions: Dict[str, Dict] = {}

MAX_SESSION_MSGS = 12   # 6 full exchanges


def _session(sid: str) -> Dict:
    if sid not in _sessions:
        _sessions[sid] = {
            "messages": [],
            "last_products_data": [],
            "context": {"category": None, "last_agent": None},
        }
    return _sessions[sid]


def _add_turn(sid: str, user: str, assistant: str, products: List[Dict]):
    s = _session(sid)
    s["messages"].append({"role": "user", "content": user})
    s["messages"].append({"role": "assistant", "content": assistant[:600]})
    if products:
        s["last_products_data"] = products[:8]
    if len(s["messages"]) > MAX_SESSION_MSGS:
        s["messages"] = s["messages"][-MAX_SESSION_MSGS:]


def clear_session(sid: str):
    _sessions.pop(sid, None)


def _history_str(sid: str) -> str:
    s = _session(sid)
    msgs = s["messages"][-8:]
    if not msgs:
        return "(new conversation)"
    lines = []
    for m in msgs:
        role = "User" if m["role"] == "user" else "Assistant"
        lines.append(f"{role}: {m['content'][:180]}")
    return "\n".join(lines)


def _context_products_hint(sid: str) -> str:
    s = _session(sid)
    prods = s.get("last_products_data", [])
    if not prods:
        return ""
    names = [f"'{p['title'][:50]}' (₹{p['price_inr']:,.0f})" for p in prods[:4]]
    return "PREVIOUSLY SHOWN: " + ", ".join(names)


# ── Intent Extraction Prompt ───────────────────────────────────────────────────
_INTENT_PROMPT = """You are a JSON-only intent parser for SmartCart AI, an Indian e-commerce shopping assistant.

AVAILABLE CATEGORIES (use EXACT names only):
Electronics, Clothing Men, Clothing Women, Beauty, Toys & Games,
Sports & Fitness, Automotive, Pet Supplies, Home & Kitchen,
Mobiles, Laptops, Health, Books

AGENTS:
- product_search   : General keyword/category search
- price_search     : Budget / cheapest / "under X" queries
- rating_search    : Best-rated / quality / "top rated" queries
- deal_finder      : Best value / deals / "worth buying" queries
- trending         : Popular / trending / bestseller queries
- review_qa        : "Is it good for X?" / "What do reviews say?" / "pros cons"
- comparison       : "Compare A vs B" / "which is better"
- recommendation   : "Best for students" / "gift for mom" / "suggest me"
- category_expert  : "Tell me about electronics" / "category stats"
- general_qa       : Store hours, delivery policy, return policy, general FAQs
- action_handler   : User wants to DO something — add to cart, buy now, go somewhere

OUTPUT ONLY valid JSON (no extra text):
{
  "agent": "<agent_name>",
  "intent": "<10-word user intent summary>",
  "filters": {
    "keywords": ["<kw1>", "<kw2>"],
    "category": "<exact category or null>",
    "max_price": <number or null>,
    "min_price": <number or null>,
    "min_rating": <number or null>,
    "sort_by": "price_asc|price_desc|rating|reviews|discount",
    "limit": <6-10>
  },
  "compare_keywords": ["<term1>", "<term2>"],
  "review_question": "<question to answer from reviews, or null>",
  "product_target": "<product name/brand to look up, or null>",
  "use_context": <true if user refers to previous results e.g. "that one", "the first", "it">,
  "action": {
    "type": "add_to_cart|buy_now|go_to_cart|go_to_checkout|go_to_wishlist|none",
    "use_current_product": <true if user says "this", "this product", "it", referring to current page product>,
    "product_keyword": "<specific product name user mentioned, or null>"
  }
}

ACTION DETECTION (set agent = "action_handler"):
- "add to cart" / "add this" / "add it to cart"  → action.type = add_to_cart
- "buy now" / "buy this" / "purchase this"        → action.type = buy_now
- "go to cart" / "view cart" / "open cart"        → action.type = go_to_cart
- "checkout" / "proceed to checkout"              → action.type = go_to_checkout
- "go to wishlist" / "view wishlist"              → action.type = go_to_wishlist
- "add [product name] to cart" → action.type = add_to_cart, product_keyword = product name

When action is detected:
- If user says "this", "it", "the product", "this one" → use_current_product = true
- If user names a specific product → product_keyword = that name, use_current_product = false

PRICE PARSING (Indian context):
- "10k" / "10,000" → 10000
- "1 lakh" / "1L" → 100000
- "50k" → 50000
- "under X" / "below X" / "within X" → max_price: X
- "above X" / "over X" / "more than X" → min_price: X
- "between X and Y" → min_price: X, max_price: Y
- "budget" / "cheap" / "affordable" → sort_by: price_asc, max_price: 3000 (if no price given)
- "premium" / "luxury" / "high-end" → sort_by: price_desc, min_price: 10000
- "mid-range" → min_price: 2000, max_price: 15000

CATEGORY DETECTION:
- phone/mobile/smartphone                     → Mobiles
- laptop/notebook/computer/PC/MacBook         → Laptops
- TV/camera/headphone/earphone/speaker/tablet → Electronics
- men shirt/t-shirt/jeans/jacket/kurta        → Clothing Men
- women dress/saree/kurti/leggings/women top  → Clothing Women
- cream/serum/makeup/lipstick/shampoo/skincare/perfume → Beauty
- toy/game/puzzle/kids/baby                   → Toys & Games
- gym/fitness/yoga/cricket/football/dumbbell  → Sports & Fitness
- car/bike/motorcycle/vehicle/tyre            → Automotive
- dog/cat/fish/pet/collar/leash               → Pet Supplies
- kitchen/cookware/vessel/blender/microwave   → Home & Kitchen
- protein/medicine/supplement/vitamin/health  → Health
- book/novel/textbook/fiction/cookbook        → Books

AGENT SELECTION RULES:
- price-sensitive queries → price_search
- "best rated" / "quality" / "reliable" / "durable" → rating_search
- "deals" / "discount" / "offers" / "value for money" → deal_finder
- "trending" / "popular" / "bestseller" / "top selling" → trending
- "is this good" / "reviews say" / "pros/cons" / "should I buy" → review_qa
- "compare" / "vs" / "difference between" / "which is better" → comparison
- "recommend" / "suggest" / "best for" / "gift" / "what should I buy" → recommendation
- "tell me about [category]" / "category overview" → category_expert
- "add to cart" / "buy now" / "go to cart" / "checkout" → action_handler

EXAMPLES:
"cheap laptops" → {agent:"price_search", filters:{category:"Laptops", sort_by:"price_asc", limit:8}}
"best mobiles under 20000" → {agent:"price_search", filters:{category:"Mobiles", max_price:20000, sort_by:"rating", limit:8}}
"add this to cart" → {agent:"action_handler", action:{type:"add_to_cart", use_current_product:true}}
"add Samsung Galaxy to cart" → {agent:"action_handler", action:{type:"add_to_cart", use_current_product:false, product_keyword:"Samsung Galaxy"}}
"buy now" → {agent:"action_handler", action:{type:"buy_now", use_current_product:true}}
"take me to checkout" → {agent:"action_handler", action:{type:"go_to_checkout"}}
"is this good for gaming?" → {agent:"review_qa", use_context:true, review_question:"Is it good for gaming?"}
"compare these two" → {agent:"comparison", use_context:true}
"best laptop for college students" → {agent:"recommendation", filters:{category:"Laptops"}}
"""


def extract_intent(user_msg: str, sid: str) -> Dict:
    """Parse user message → structured intent JSON using fast Groq model."""
    history = _history_str(sid)
    ctx_hint = _context_products_hint(sid)
    user_content = f"CONVERSATION HISTORY:\n{history}\n\n{ctx_hint}\n\nCURRENT QUERY: {user_msg}"
    try:
        client = Groq(api_key=GROQ_API_KEY)
        resp = client.chat.completions.create(
            messages=[
                {"role": "system", "content": _INTENT_PROMPT},
                {"role": "user",   "content": user_content},
            ],
            model=INTENT_MODEL,
            temperature=0.05,
            max_tokens=700,
            response_format={"type": "json_object"},
        )
        result = json.loads(resp.choices[0].message.content)
        logger.info(f"[ Intent ] agent={result.get('agent')} | {result.get('intent')}")
        return result
    except Exception as e:
        logger.error(f"Intent extraction failed: {e}")
        return {
            "agent": "product_search",
            "intent": "general search",
            "filters": {"keywords": user_msg.split()[:4], "limit": 8},
            "use_context": False,
        }


# ── Shared Data Helpers ────────────────────────────────────────────────────────

def _base_filter(df: pd.DataFrame, f: Dict) -> pd.DataFrame:
    """Apply category + price + rating filters."""
    r = df.copy()
    if f.get("category"):
        r = r[r["category"].str.contains(f["category"], case=False, na=False)]
    if f.get("min_price"):
        r = r[r["price_inr"] >= float(f["min_price"])]
    if f.get("max_price"):
        r = r[r["price_inr"] <= float(f["max_price"])]
    if f.get("min_rating"):
        r = r[r["rating"] >= float(f["min_rating"])]
    return r


# Category-name synonyms to skip when keyword-filtering an already-categorised set
_CATEGORY_SYNONYMS: Dict[str, List[str]] = {
    "Laptops":         ["laptop", "laptops", "notebook", "notebooks", "computer", "computers"],
    "Mobiles":         ["mobile", "mobiles", "phone", "phones", "smartphone", "smartphones"],
    "Electronics":     ["electronic", "electronics", "gadget", "gadgets"],
    "Beauty":          ["beauty", "cosmetic", "cosmetics"],
    "Books":           ["book", "books", "novel", "novels"],
    "Health":          ["health", "healthcare"],
    "Automotive":      ["automotive", "vehicle", "vehicles", "car", "cars", "bike", "bikes"],
    "Pet Supplies":    ["pet", "pets"],
    "Home & Kitchen":  ["kitchen", "home"],
    "Sports & Fitness":["sports", "sport", "fitness"],
    "Clothing Men":    ["clothing", "clothes", "apparel", "men"],
    "Clothing Women":  ["clothing", "clothes", "apparel", "women"],
    "Toys & Games":    ["toy", "toys", "game", "games"],
}


def _strip_category_keywords(kws: List[str], category: Optional[str]) -> List[str]:
    """Remove keywords that merely repeat the category name (causing accessory pollution)."""
    if not category:
        return kws
    blocked = set()
    for cat_key, synonyms in _CATEGORY_SYNONYMS.items():
        if cat_key.lower() in category.lower() or category.lower() in cat_key.lower():
            blocked.update(synonyms)
    return [k for k in kws if k.lower() not in blocked]


def _kw_filter(df: pd.DataFrame, kws: List[str]) -> pd.DataFrame:
    """Filter by keywords across title (OR logic)."""
    if not kws:
        return df
    clean = [k.strip() for k in kws if len(k.strip()) > 1]
    if not clean:
        return df
    pattern = "|".join(re.escape(k) for k in clean)
    return df[df["title"].str.contains(pattern, case=False, na=False)]


def _smart_kw_filter(df: pd.DataFrame, kws: List[str], category: Optional[str],
                     min_results: int = 3) -> pd.DataFrame:
    """
    Keyword filter that:
    1. Strips category-redundant terms (e.g. 'laptop' when category='Laptops').
    2. Falls back to unfiltered df if the result count drops below min_results.
    """
    refined = _strip_category_keywords(kws, category)
    if not refined:
        return df
    filtered = _kw_filter(df, refined)
    if len(filtered) >= min_results:
        return filtered
    # Too restrictive — return the unfiltered set
    return df


# Soft minimum price floor per category (applied when user sets NO explicit min_price).
# Prevents accessories (keyboard guards, cleaning sets) from polluting main-product search.
_CATEGORY_PRICE_FLOOR: Dict[str, float] = {
    "Laptops":         8000,
    "Mobiles":         2500,
    "Electronics":     300,
    "Beauty":          50,
    "Books":           100,
    "Health":          100,
    "Automotive":      200,
    "Sports & Fitness":200,
    "Clothing Men":    150,
    "Clothing Women":  150,
    "Toys & Games":    150,
    "Home & Kitchen":  200,
    "Pet Supplies":    100,
}


def _apply_price_floor(df: pd.DataFrame, category: Optional[str], explicit_min: bool) -> pd.DataFrame:
    """Apply soft price floor when user has NOT set an explicit min_price."""
    if explicit_min or not category:
        return df
    for cat_key, floor in _CATEGORY_PRICE_FLOOR.items():
        if cat_key.lower() in category.lower():
            floored = df[df["price_inr"] >= floor]
            # Only apply if it keeps a meaningful subset
            if len(floored) >= 3:
                return floored
            break
    return df


def _to_list(df: pd.DataFrame, limit: int = 8) -> List[Dict]:
    if df.empty:
        return []
    rows = []
    for _, row in df.head(limit).iterrows():
        ai_rev = str(row.get("ai_review_summary", "") or "")
        rows.append({
            "asin":             str(row.get("asin", "")),
            "title":            str(row.get("title", "")),
            "category":         str(row.get("category", "")),
            "price_inr":        float(row.get("price_inr", 0)),
            "rating":           float(row.get("rating", 0)),
            "review_count":     int(row.get("review_count", 0)),
            "image_url":        str(row.get("image_url", "")),
            "delivery_info":    str(row.get("delivery_info", "")),
            "ai_review_summary": ai_rev if ai_rev != "nan" else "",
            "sponsored":        bool(row.get("sponsored", False)),
        })
    return rows


def _score_relevance(df: pd.DataFrame) -> pd.DataFrame:
    """Add a relevance score: rating × log(1+reviews)."""
    df = df.copy()
    df["_score"] = df["rating"] * np.log1p(df["review_count"])
    return df.sort_values("_score", ascending=False)


# ── 9 Specialized Agent Functions ─────────────────────────────────────────────

def agent_product_search(df: pd.DataFrame, filters: Dict, keywords: List[str]) -> List[Dict]:
    """1. General search: keyword + filters, sorted by relevance score."""
    r = _base_filter(df, filters)
    if keywords:
        r = _smart_kw_filter(r, keywords, filters.get("category"))
    sort = filters.get("sort_by", "relevance")
    if sort == "price_asc":
        r = r.sort_values("price_inr")
    elif sort == "price_desc":
        r = r.sort_values("price_inr", ascending=False)
    elif sort == "rating":
        r = r.sort_values("rating", ascending=False)
    elif sort == "reviews":
        r = r.sort_values("review_count", ascending=False)
    else:
        r = _score_relevance(r)
    return _to_list(r, filters.get("limit", 8))


def agent_price_search(df: pd.DataFrame, filters: Dict, keywords: List[str]) -> List[Dict]:
    """2. Cheapest/budget search — price ascending, only rated items."""
    r = _base_filter(df, filters)
    if keywords:
        r = _smart_kw_filter(r, keywords, filters.get("category"))
    # Apply soft price floor to exclude accessories when user didn't set an explicit min
    r = _apply_price_floor(r, filters.get("category"), bool(filters.get("min_price")))
    rated = r[r["rating"] >= 3.5]
    if not rated.empty:
        r = rated
    r = r.sort_values("price_inr")
    return _to_list(r, filters.get("limit", 8))


def agent_rating_search(df: pd.DataFrame, filters: Dict, keywords: List[str]) -> List[Dict]:
    """3. Highest rated — weighted by social proof (reviews)."""
    r = _base_filter(df, filters)
    if keywords:
        r = _smart_kw_filter(r, keywords, filters.get("category"))
    r = r[r["rating"] > 0].copy()
    r["_score"] = r["rating"] * 0.6 + np.log1p(r["review_count"]) * 0.4
    r = r.sort_values("_score", ascending=False)
    return _to_list(r, filters.get("limit", 8))


def agent_deal_finder(df: pd.DataFrame, filters: Dict, keywords: List[str]) -> List[Dict]:
    """4. Best value — high rating, high reviews, lower price (deal score)."""
    r = _base_filter(df, filters)
    if keywords:
        r = _smart_kw_filter(r, keywords, filters.get("category"))
    r = r[r["rating"] >= 3.5].copy()
    # deal_score = (rating × log(1+reviews)) / log(1+price)
    log_price = np.log1p(r["price_inr"].clip(lower=1))
    r["_deal"] = (r["rating"] * np.log1p(r["review_count"])) / log_price
    r = r.sort_values("_deal", ascending=False)
    return _to_list(r, filters.get("limit", 8))


def agent_trending(df: pd.DataFrame, filters: Dict, keywords: List[str]) -> List[Dict]:
    """5. Trending — most reviewed AND highly rated (popularity × quality)."""
    r = _base_filter(df, filters)
    if keywords:
        r = _smart_kw_filter(r, keywords, filters.get("category"))
    r = r[r["review_count"] > 10].copy()
    r["_trend"] = r["review_count"] * r["rating"]
    r = r.sort_values("_trend", ascending=False)
    return _to_list(r, filters.get("limit", 8))


def agent_review_qa(
    df: pd.DataFrame,
    question: Optional[str],
    product_target: Optional[str],
    context_products: List[Dict],
) -> Tuple[List[Dict], str]:
    """6. Review Q&A — gather product + review summaries for LLM to answer."""
    products: List[Dict] = []

    # Try specific product lookup first
    if product_target:
        m = df[df["title"].str.contains(re.escape(product_target), case=False, na=False)]
        if not m.empty:
            products = _to_list(m.sort_values("rating", ascending=False), 3)

    # Fall back to session context products
    if not products:
        products = context_products[:3]

    # Build Q&A grounding context
    qa_ctx = ""
    for p in products:
        rev = p.get("ai_review_summary", "")
        if rev:
            qa_ctx += (
                f"\nProduct: {p['title'][:80]}\n"
                f"Price: ₹{p['price_inr']:,.0f} | Rating: {p['rating']}/5 | "
                f"Reviews: {p['review_count']:,}\n"
                f"Review Summary: {rev}\n"
            )

    return products, qa_ctx


def agent_comparison(
    df: pd.DataFrame,
    compare_keywords: List[str],
    context_products: List[Dict],
) -> Tuple[List[Dict], str]:
    """7. Comparison — gather 2–3 products and their review data."""
    products: List[Dict] = []

    if compare_keywords:
        for kw in compare_keywords[:3]:
            m = df[df["title"].str.contains(re.escape(kw), case=False, na=False)]
            if not m.empty:
                best = m.sort_values(["rating", "review_count"], ascending=False).head(1)
                products.extend(_to_list(best, 1))

    # pad from context if fewer than 2
    if len(products) < 2:
        seen = {p["asin"] for p in products}
        for cp in context_products:
            if cp["asin"] not in seen and len(products) < 3:
                products.append(cp)
                seen.add(cp["asin"])

    # Build comparison table string for the LLM
    comp_ctx = "COMPARISON DATA:\n"
    for i, p in enumerate(products, 1):
        rev = p.get("ai_review_summary", "")
        comp_ctx += (
            f"Option {i}: {p['title'][:80]}\n"
            f"  Price: ₹{p['price_inr']:,.0f} | Rating: {p['rating']}/5 | "
            f"Reviews: {p['review_count']:,}\n"
            f"  Delivery: {p.get('delivery_info', 'N/A')}\n"
        )
        if rev:
            comp_ctx += f"  Reviews say: {rev[:200]}\n"
        comp_ctx += "\n"

    return products, comp_ctx


def agent_recommendation(df: pd.DataFrame, filters: Dict, keywords: List[str]) -> List[Dict]:
    """8. Smart recommendations — high rating × reviews × value score."""
    r = _base_filter(df, filters)
    if keywords:
        r = _smart_kw_filter(r, keywords, filters.get("category"))
    r = r[r["rating"] >= 4.0].copy()
    log_price = np.log1p(r["price_inr"].clip(lower=1))
    r["_reco"] = r["rating"] * 0.45 + np.log1p(r["review_count"]) * 0.35 + (1 / log_price) * 0.2
    r = r.sort_values("_reco", ascending=False)
    return _to_list(r, filters.get("limit", 6))


def agent_category_expert(
    df: pd.DataFrame, category: str
) -> Tuple[List[Dict], Dict]:
    """9. Category expert — stats + top picks in the category."""
    cat_df = (
        df[df["category"].str.contains(category, case=False, na=False)]
        if category else df
    )
    stats: Dict = {}
    if not cat_df.empty:
        stats = {
            "total_products":  int(len(cat_df)),
            "avg_price":       round(float(cat_df["price_inr"].mean()), 0),
            "min_price":       round(float(cat_df["price_inr"].min()), 0),
            "max_price":       round(float(cat_df["price_inr"].max()), 0),
            "avg_rating":      round(float(cat_df[cat_df["rating"] > 0]["rating"].mean()), 2),
            "total_reviews":   int(cat_df["review_count"].sum()),
            "rated_4_plus":    int((cat_df["rating"] >= 4.0).sum()),
            "rated_4_5_plus":  int((cat_df["rating"] >= 4.5).sum()),
        }
    top = (
        cat_df[cat_df["rating"] >= 4.0]
        .sort_values(["rating", "review_count"], ascending=False)
    )
    return _to_list(top, 6), stats


# ── Response Generation ────────────────────────────────────────────────────────

_RESPONSE_SYSTEM = """You are SmartCart AI — India's most trusted, friendly AI shopping assistant.
Respond conversationally, helpfully, and accurately. You power the SmartCart AI e-commerce platform.

LANGUAGE: Indian casual English (like a knowledgeable friend helping you shop).
CURRENCY: Always use ₹ symbol.
LENGTH: 100–200 words. Dense info, no filler.

FORMAT RULES:
- Mention 2–3 specific products with exact price and rating.
- For review Q&A: give a DIRECT answer ("Yes, reviews say...", "According to customers...").
- For comparison: say clearly which wins and why.
- For recommendations: explain WHY it suits the need.
- For trending/deals: mention the standout value proposition.
- Use • for short lists (max 4 items). No markdown headers or **bold**.
- End with ONE helpful follow-up question or suggestion.
- NEVER invent specs/features not in the data.
- If no products found: acknowledge briefly, suggest rephrasing or alternative category.
"""


def generate_response(
    user_msg: str,
    agent_name: str,
    intent: Dict,
    products: List[Dict],
    extra_ctx: str,
    history: str,
    df_stats: Dict,
) -> str:
    """Generate conversational response using Groq's large model."""

    # Build product context block
    prod_block = ""
    if products:
        prod_block = f"PRODUCTS RETRIEVED ({len(products)} total):\n"
        for i, p in enumerate(products[:6], 1):
            rev = p.get("ai_review_summary", "")
            prod_block += (
                f"{i}. {p['title'][:80]}\n"
                f"   ₹{p['price_inr']:,.0f} | ⭐ {p['rating']}/5 | "
                f"{p['review_count']:,} reviews | Delivery: {p.get('delivery_info','available')}\n"
            )
            if rev:
                prod_block += f"   Reviews: {rev[:180]}\n"
    else:
        prod_block = "NO PRODUCTS FOUND for this query."

    if extra_ctx:
        prod_block += f"\n{extra_ctx}"

    user_prompt = (
        f"STORE: {df_stats.get('total_products',2030)} products, "
        f"{df_stats.get('categories',13)} categories\n\n"
        f"AGENT USED: {agent_name}\n"
        f"INTENT: {intent.get('intent','')}\n\n"
        f"{prod_block}\n\n"
        f"CONVERSATION HISTORY:\n{history}\n\n"
        f"USER SAID: {user_msg}"
    )

    try:
        client = Groq(api_key=GROQ_API_KEY)
        resp = client.chat.completions.create(
            messages=[
                {"role": "system", "content": _RESPONSE_SYSTEM},
                {"role": "user",   "content": user_prompt},
            ],
            model=RESPOND_MODEL,
            temperature=0.6,
            max_tokens=450,
        )
        return resp.choices[0].message.content.strip()
    except Exception as e:
        logger.error(f"Response generation failed: {e}")
        if products:
            tops = ", ".join(
                f"{p['title'][:35]} (₹{p['price_inr']:,.0f})" for p in products[:3]
            )
            return f"Found {len(products)} products! Top picks: {tops}. Click any card for full details."
        return (
            "I'm having a moment of trouble. Try rephrasing your query "
            "or browse our categories directly!"
        )


# ── Master Chat Entry Point ────────────────────────────────────────────────────

def chat(df: pd.DataFrame, sid: str, user_msg: str, df_stats: Dict, page_context: Dict = None) -> Dict:
    """
    Main entry point called by the FastAPI endpoint.

    page_context = {page_type, asin, title, category, price_inr, rating, ...}

    Returns:
        {
            "message":    str,
            "products":   List[Dict],
            "agent_used": str,
            "intent":     str,
            "action":     Dict | None,  # {type, product} for cart/nav actions
        }
    """
    page_context = page_context or {}
    session      = _session(sid)
    history      = _history_str(sid)

    # ── Step 1: Inject page context into session product context ───────────────
    # If user is on a product page, make that product available as context
    current_product: Optional[Dict] = None
    if page_context.get("page_type") == "product" and page_context.get("asin"):
        current_product = {
            "asin":             page_context.get("asin", ""),
            "title":            page_context.get("title", ""),
            "category":         page_context.get("category", ""),
            "price_inr":        float(page_context.get("price_inr", 0)),
            "original_price":   float(page_context.get("original_price", 0)),
            "discount_pct":     int(page_context.get("discount_pct", 0)),
            "rating":           float(page_context.get("rating", 0)),
            "review_count":     int(page_context.get("review_count", 0)),
            "image_url":        page_context.get("image_url", ""),
            "delivery_info":    page_context.get("delivery_info", ""),
            "ai_review_summary": page_context.get("ai_review_summary", ""),
            "sponsored":        False,
        }
        # Look up full product info from df if available
        if df is not None and not df.empty:
            matches = df[df["asin"] == current_product["asin"]]
            if not matches.empty:
                current_product.update(_to_list(matches, 1)[0])

    # ── Step 2: Extract Intent ─────────────────────────────────────────────────

    # Build context hint including current page awareness
    page_hint = ""
    if page_context.get("page_type") == "product" and page_context.get("title"):
        page_hint = (
            f"\n[User is currently viewing: '{page_context.get('title','')[:60]}' "
            f"(₹{page_context.get('price_inr', 0):,.0f}, ⭐{page_context.get('rating',0)}/5)]"
        )
    elif page_context.get("page_type"):
        page_hint = f"\n[User is on the {page_context.get('page_type','').replace('-', ' ')} page]"

    intent       = extract_intent(user_msg + page_hint, sid)
    agent_name   = intent.get("agent", "product_search")
    filters      = intent.get("filters", {})
    keywords     = filters.get("keywords", [])
    use_ctx      = intent.get("use_context", False)
    action_info  = intent.get("action", {}) or {}
    ctx_prods    = session.get("last_products_data", []) if use_ctx else []

    # Resolve current_product into ctx if action references it
    if current_product and action_info.get("use_current_product"):
        ctx_prods = [current_product]

    # Persist category context across turns
    if filters.get("category"):
        session["context"]["category"] = filters["category"]
    elif use_ctx and session["context"].get("category"):
        filters.setdefault("category", session["context"]["category"])

    # ── Step 3: Execute Agent ──────────────────────────────────────────────────
    products: List[Dict] = []
    extra_ctx = ""
    action_result: Optional[Dict] = None

    try:
        if agent_name == "action_handler":
            action_type = action_info.get("type", "none")
            product_kw  = action_info.get("product_keyword")
            use_curr    = action_info.get("use_current_product", False)

            # Resolve product for add_to_cart / buy_now
            target_product: Optional[Dict] = None
            if use_curr and current_product:
                target_product = current_product
            elif use_curr and ctx_prods:
                target_product = ctx_prods[0]
            elif product_kw:
                matches = _kw_filter(df, [product_kw])
                if not matches.empty:
                    scored = _score_relevance(matches)
                    target_product = _to_list(scored, 1)[0] if not scored.empty else None
            elif ctx_prods:
                target_product = ctx_prods[0]

            if target_product:
                products = [target_product]

            action_result = {
                "type":    action_type,
                "product": target_product,
            }

        elif agent_name == "price_search":
            products = agent_price_search(df, filters, keywords)

        elif agent_name == "rating_search":
            products = agent_rating_search(df, filters, keywords)

        elif agent_name == "deal_finder":
            products = agent_deal_finder(df, filters, keywords)

        elif agent_name == "trending":
            products = agent_trending(df, filters, keywords)

        elif agent_name == "review_qa":
            q_target = intent.get("product_target")
            # if user asks about "this product" and we have page context
            if (use_ctx or action_info.get("use_current_product")) and current_product:
                q_prods = [current_product]
            else:
                q_prods = ctx_prods
            products, extra_ctx = agent_review_qa(
                df,
                intent.get("review_question") or user_msg,
                q_target,
                q_prods,
            )

        elif agent_name == "comparison":
            products, extra_ctx = agent_comparison(
                df, intent.get("compare_keywords", []), ctx_prods
            )

        elif agent_name == "recommendation":
            products = agent_recommendation(df, filters, keywords)

        elif agent_name == "category_expert":
            cat = filters.get("category") or session["context"].get("category", "")
            products, stats = agent_category_expert(df, cat)
            extra_ctx = (
                f"CATEGORY STATS — {cat or 'All'}:\n"
                + "\n".join(f"  {k}: {v}" for k, v in stats.items())
            )

        elif agent_name == "general_qa":
            products = _to_list(
                df[df["rating"] >= 4.5].sort_values("review_count", ascending=False),
                4,
            )
            extra_ctx = (
                "STORE POLICIES: Free delivery on orders above ₹499. "
                "30-day returns accepted. COD available on most products. "
                f"Total {df_stats.get('total_products',2030)} products, "
                f"{df_stats.get('categories',13)} categories."
            )

        else:  # product_search (default)
            products = agent_product_search(df, filters, keywords)

    except Exception as e:
        logger.error(f"Agent '{agent_name}' failed: {e}")

    # ── Step 4: Fallback Widening ──────────────────────────────────────────────
    if not products and agent_name not in ("action_handler", "general_qa"):
        if keywords:
            fallback = _kw_filter(df, keywords[:2])
            if not fallback.empty:
                products = _to_list(_score_relevance(fallback), 6)

    if not products and filters.get("category") and agent_name not in ("action_handler",):
        cat_df = df[df["category"].str.contains(filters["category"], case=False, na=False)]
        if not cat_df.empty:
            products = _to_list(_score_relevance(cat_df), 6)

    # ── Step 5: Inject page product context for review_qa on product page ──────
    if not extra_ctx and current_product and agent_name == "review_qa":
        rev = current_product.get("ai_review_summary", "")
        if rev:
            extra_ctx = (
                f"CURRENTLY VIEWED PRODUCT:\n"
                f"{current_product['title'][:80]}\n"
                f"₹{current_product['price_inr']:,.0f} | ⭐{current_product['rating']}/5 | "
                f"{current_product['review_count']:,} reviews\n"
                f"Review Summary: {rev}\n"
            )
            if not products:
                products = [current_product]

    # ── Step 6: Generate Response ──────────────────────────────────────────────
    # Add page context info to extra_ctx for LLM
    if page_context.get("page_type") == "product" and current_product:
        page_info = (
            f"\nCURRENT PAGE: Product detail page for '{current_product.get('title','')[:60]}' "
            f"(₹{current_product.get('price_inr',0):,.0f}, ⭐{current_product.get('rating',0)}/5)"
        )
        extra_ctx = (extra_ctx or "") + page_info

    message = generate_response(
        user_msg, agent_name, intent, products, extra_ctx, history, df_stats
    )

    # For action responses, generate a more direct message
    if agent_name == "action_handler" and action_result:
        atype = action_result.get("type", "none")
        prod  = action_result.get("product")
        if atype == "add_to_cart" and prod:
            message = (
                f"✅ Adding **{prod['title'][:50]}** (₹{prod['price_inr']:,.0f}) to your cart! "
                f"Great choice — rated ⭐{prod['rating']}/5 by {prod['review_count']:,} customers."
            )
        elif atype == "buy_now" and prod:
            message = (
                f"🚀 Taking you to checkout with **{prod['title'][:50]}**! "
                f"Price: ₹{prod['price_inr']:,.0f} • ⭐{prod['rating']}/5"
            )
        elif atype == "go_to_cart":
            message = "🛒 Opening your cart right now!"
        elif atype == "go_to_checkout":
            message = "💳 Taking you to checkout!"
        elif atype == "go_to_wishlist":
            message = "❤️ Opening your wishlist!"

    # ── Step 7: Save Turn ─────────────────────────────────────────────────────
    _add_turn(sid, user_msg, message, products)
    session["context"]["last_agent"] = agent_name

    return {
        "message":    message,
        "products":   products,
        "agent_used": agent_name,
        "intent":     intent.get("intent", ""),
        "action":     action_result,
    }
