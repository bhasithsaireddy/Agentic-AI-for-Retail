"""
SmartCart AI — Telegram Bot
============================
Brings the full SmartCart AI shopping experience to Telegram.

Commands:
  /start       — Welcome + quick-start guide
  /search      — Search products  (e.g. /search laptop under 50000)
  /deals       — Best deals & discounts right now
  /trending    — Most popular products
  /categories  — Browse all categories via inline buttons
  /newchat     — Reset the conversation context
  /help        — Full help guide

Features:
  • Natural-language AI chat powered by Groq LLaMA
  • Rich product cards (price, rating, discount, category)
  • Inline keyboard quick-actions after every response
  • Voice message support in 10+ Indian languages via Sarvam AI
  • Per-user persistent session (context remembered across messages)

Running modes:
  • Webhook  — used automatically when deployed on Azure (called by FastAPI)
  • Polling  — for local development: `python telegram_bot.py`
"""

import os
import io
import uuid
import asyncio
import logging
from typing import Optional, Dict

import pandas as pd
from telegram import (
    Update,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    BotCommand,
)
from telegram.ext import (
    Application,
    CommandHandler,
    MessageHandler,
    CallbackQueryHandler,
    filters,
    ContextTypes,
)
from telegram.constants import ParseMode, ChatAction

import amazon_agent
import sarvam_service

logger = logging.getLogger(__name__)

# ── Module-level state (set at startup by amazon_api.py) ──────────────────────
_df: Optional[pd.DataFrame] = None
_df_stats_fn = None
_application: Optional[Application] = None

# telegram user_id  →  SmartCart session string
_user_sessions: Dict[int, str] = {}


def init(df: pd.DataFrame, df_stats_fn) -> None:
    """
    Called once at FastAPI startup after the product DataFrame is ready.
    Must be called before the bot can handle any messages.
    """
    global _df, _df_stats_fn
    _df = df
    _df_stats_fn = df_stats_fn
    logger.info(f"SmartCart Telegram Bot initialised — {len(df)} products loaded")


# ── Session helpers ────────────────────────────────────────────────────────────
def _get_session_id(user_id: int) -> str:
    if user_id not in _user_sessions:
        _user_sessions[user_id] = f"tg_{uuid.uuid4().hex[:12]}"
    return _user_sessions[user_id]


def _reset_session(user_id: int) -> None:
    old_sid = _user_sessions.get(user_id)
    if old_sid:
        amazon_agent.clear_session(old_sid)
    _user_sessions[user_id] = f"tg_{uuid.uuid4().hex[:12]}"


# ── Agent wrapper ──────────────────────────────────────────────────────────────
async def _ask_agent(user_id: int, message: str) -> dict:
    if _df is None or _df.empty:
        return {
            "message": "⚠️ Product data is still loading. Please try again in a moment.",
            "products": [],
        }
    sid = _get_session_id(user_id)
    stats = _df_stats_fn() if _df_stats_fn else {}
    loop = asyncio.get_event_loop()
    result = await loop.run_in_executor(
        None, lambda: amazon_agent.chat(_df, sid, message, stats)
    )
    return result


# ── Formatting helpers ─────────────────────────────────────────────────────────
FRONTEND_URL = "https://nice-ground-051c25100.4.azurestaticapps.net"


def _product_card(p: dict, idx: int) -> str:
    title    = (p.get("title") or "Product")[:55].strip()
    price    = float(p.get("price_inr") or 0)
    orig     = float(p.get("original_price") or price)
    disc     = int(p.get("discount_pct") or 0)
    rating   = float(p.get("rating") or 0)
    reviews  = int(p.get("review_count") or 0)
    category = p.get("category", "")
    asin     = p.get("asin", "")

    price_line = f"💰 *₹{price:,.0f}*"
    if disc and orig > price:
        price_line += f"  ~~₹{orig:,.0f}~~  `(-{disc}%)`"

    filled   = int(round(rating))
    stars    = "⭐" * min(5, max(0, filled))
    review_s = f"  ({reviews:,} reviews)" if reviews else ""
    rating_s = f"{stars} {rating}/5{review_s}" if rating else ""

    link_line = f"[🔗 View Product]({FRONTEND_URL}/products/{asin})" if asin else ""

    return (
        f"{'─' * 30}\n"
        f"*{idx}. {title}*\n"
        f"{price_line}\n"
        f"{rating_s}\n"
        f"🏷️ {category}\n"
        + (f"{link_line}" if link_line else "")
    )


def _product_section(products: list) -> str:
    if not products:
        return ""
    lines = ["\n\n*🛍️ Matching Products:*"]
    for i, p in enumerate(products[:5], 1):
        lines.append(_product_card(p, i))
    lines.append("─" * 30)
    return "\n".join(lines)


# ── Keyboards ──────────────────────────────────────────────────────────────────
def _quick_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup([
        [
            InlineKeyboardButton("🔥 Deals",     callback_data="q_deals"),
            InlineKeyboardButton("📈 Trending",   callback_data="q_trending"),
            InlineKeyboardButton("⭐ Top Rated",  callback_data="q_toprated"),
        ],
        [
            InlineKeyboardButton("💰 Under ₹1K", callback_data="q_u1000"),
            InlineKeyboardButton("💰 Under ₹5K", callback_data="q_u5000"),
            InlineKeyboardButton("🗂️ Categories", callback_data="q_categories"),
        ],
        [
            InlineKeyboardButton("🔄 New Chat",  callback_data="q_newchat"),
        ],
    ])


def _categories_keyboard() -> InlineKeyboardMarkup:
    cats = [
        ("💻 Electronics",     "cat_Electronics"),
        ("📱 Mobiles",          "cat_Mobiles"),
        ("🖥️ Laptops",          "cat_Laptops"),
        ("👔 Men's Clothing",   "cat_Clothing Men"),
        ("👗 Women's Clothing", "cat_Clothing Women"),
        ("💄 Beauty",           "cat_Beauty"),
        ("🧸 Toys & Games",     "cat_Toys & Games"),
        ("🏋️ Sports & Fitness", "cat_Sports & Fitness"),
        ("🏠 Home & Kitchen",   "cat_Home & Kitchen"),
        ("📚 Books",            "cat_Books"),
        ("💊 Health",           "cat_Health"),
        ("🚗 Automotive",       "cat_Automotive"),
        ("🐾 Pet Supplies",     "cat_Pet Supplies"),
    ]
    rows = []
    for i in range(0, len(cats), 2):
        row = [InlineKeyboardButton(cats[i][0], callback_data=cats[i][1])]
        if i + 1 < len(cats):
            row.append(InlineKeyboardButton(cats[i + 1][0], callback_data=cats[i + 1][1]))
        rows.append(row)
    return InlineKeyboardMarkup(rows)


# ── Core response dispatcher ───────────────────────────────────────────────────
async def _send_agent_response(reply_to, user_id: int, message: str) -> None:
    """
    Call the AI agent and send the formatted response back to Telegram.
    reply_to: the telegram Message object to reply to.
    """
    try:
        result   = await _ask_agent(user_id, message)
        ai_text  = result.get("message") or "Sorry, I couldn't process that."
        products = result.get("products") or []

        # Telegram hard limit is 4096 chars — leave room for product section
        if len(ai_text) > 2800:
            ai_text = ai_text[:2790] + "…"

        response = f"🤖 {ai_text}"
        if products:
            response += _product_section(products)

        try:
            await reply_to.reply_text(
                response,
                parse_mode=ParseMode.MARKDOWN,
                reply_markup=_quick_keyboard(),
            )
        except Exception:
            # Markdown parse failure — strip formatting and retry
            safe = (
                response
                .replace("*", "").replace("_", "")
                .replace("`", "").replace("~", "")
                .replace("──────────────────────────────", "──────────────")
            )
            await reply_to.reply_text(safe, reply_markup=_quick_keyboard())

    except Exception as exc:
        logger.exception(f"Agent error for user {user_id}: {exc}")
        await reply_to.reply_text(
            "⚠️ Something went wrong. Please try again.",
            reply_markup=_quick_keyboard(),
        )


# ── Command handlers ───────────────────────────────────────────────────────────
async def cmd_start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    name = update.effective_user.first_name or "there"
    text = (
        f"👋 *Welcome to SmartCart AI, {name}!*\n\n"
        "I'm your AI-powered personal shopping assistant. I can help you:\n"
        "• 🔍 Find products by name, type, or description\n"
        "• 💰 Filter by budget (e.g. *under ₹5000*)\n"
        "• ⭐ Compare products and read review summaries\n"
        "• 🎁 Get gift recommendations\n"
        "• 🔥 Discover today's best deals\n\n"
        "*Quick commands:*\n"
        "• `/search wireless earbuds under 2000`\n"
        "• `/deals` — Best value right now\n"
        "• `/trending` — What's hot\n"
        "• `/categories` — Browse by category\n"
        "• `/help` — Full guide\n\n"
        "Or just _type anything_ — I understand natural language! 🛍️"
    )
    await update.message.reply_text(text, parse_mode=ParseMode.MARKDOWN, reply_markup=_quick_keyboard())


async def cmd_help(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    text = (
        "*🤖 SmartCart AI — Help*\n\n"
        "*Commands:*\n"
        "• `/search <query>` — Search products\n"
        "• `/deals` — Best deals & discounts\n"
        "• `/trending` — Most popular products\n"
        "• `/categories` — Browse all categories\n"
        "• `/newchat` — Reset conversation\n\n"
        "*Natural Language Examples:*\n"
        '• "Best phone under 15000"\n'
        '• "Laptop for college students"\n'
        '• "Compare boAt vs Sony headphones"\n'
        '• "Gift for wife under 3000"\n'
        '• "What are the pros of the Samsung TV?"\n\n'
        "*🎙️ Voice Messages:*\n"
        "Send a voice note in *Hindi, Tamil, Telugu, Bengali, Kannada, Malayalam*, "
        "Marathi, Gujarati, Punjabi, Odia or English — I understand all of them!\n\n"
        "*💡 Tip:* Use the quick buttons below any response to explore faster."
    )
    await update.message.reply_text(text, parse_mode=ParseMode.MARKDOWN, reply_markup=_quick_keyboard())


async def cmd_search(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = " ".join(context.args).strip() if context.args else ""
    if not query:
        await update.message.reply_text(
            "Please provide a search query.\n*Example:* `/search gaming laptop under 80000`",
            parse_mode=ParseMode.MARKDOWN,
        )
        return
    await update.message.reply_chat_action(ChatAction.TYPING)
    await _send_agent_response(update.message, update.effective_user.id, query)


async def cmd_deals(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_chat_action(ChatAction.TYPING)
    await _send_agent_response(
        update.message, update.effective_user.id,
        "show me the best deals and biggest discounts available right now"
    )


async def cmd_trending(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_chat_action(ChatAction.TYPING)
    await _send_agent_response(
        update.message, update.effective_user.id,
        "what are the most popular and trending products right now"
    )


async def cmd_categories(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_text(
        "🗂️ *Browse by Category* — tap one to explore:",
        parse_mode=ParseMode.MARKDOWN,
        reply_markup=_categories_keyboard(),
    )


async def cmd_newchat(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    _reset_session(update.effective_user.id)
    await update.message.reply_text(
        "✅ *Fresh start!* Conversation context cleared.\nWhat are you looking for today? 🛍️",
        parse_mode=ParseMode.MARKDOWN,
        reply_markup=_quick_keyboard(),
    )


# ── Inline keyboard callback handler ──────────────────────────────────────────
_QUICK_MAP = {
    "q_deals":      "show best deals and biggest discounts right now",
    "q_trending":   "most popular and trending products right now",
    "q_toprated":   "highest rated products available",
    "q_u1000":      "best products under 1000 rupees",
    "q_u5000":      "best products under 5000 rupees",
}


async def callback_handler(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    await query.answer()   # acknowledge the button press

    data    = query.data
    user_id = update.effective_user.id

    if data == "q_newchat":
        _reset_session(user_id)
        await query.message.reply_text(
            "✅ *Fresh start!* What are you looking for today? 🛍️",
            parse_mode=ParseMode.MARKDOWN,
            reply_markup=_quick_keyboard(),
        )
        return

    if data == "q_categories":
        await query.message.reply_text(
            "🗂️ *Browse by Category* — tap one to explore:",
            parse_mode=ParseMode.MARKDOWN,
            reply_markup=_categories_keyboard(),
        )
        return

    if data in _QUICK_MAP:
        await query.message.reply_chat_action(ChatAction.TYPING)
        await _send_agent_response(query.message, user_id, _QUICK_MAP[data])
        return

    if data.startswith("cat_"):
        category = data[4:]
        await query.message.reply_chat_action(ChatAction.TYPING)
        await _send_agent_response(
            query.message, user_id,
            f"show me the best products in the {category} category"
        )


# ── Voice message handler ──────────────────────────────────────────────────────
async def voice_handler(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    voice     = update.message.voice
    user_id   = update.effective_user.id

    thinking  = await update.message.reply_text(
        "🎙️ _Transcribing your voice message…_",
        parse_mode=ParseMode.MARKDOWN,
    )

    try:
        # Download OGG audio from Telegram
        tg_file   = await context.bot.get_file(voice.file_id)
        buf       = io.BytesIO()
        await tg_file.download_to_memory(buf)
        audio_bytes = buf.getvalue()

        # Full Sarvam pipeline: STT + optional translation → English text
        loop   = asyncio.get_event_loop()
        result = await loop.run_in_executor(
            None,
            lambda: sarvam_service.process_voice_input(audio_bytes, "voice.ogg"),
        )

        original    = result.get("original_text", "")
        english     = result.get("english_text", "").strip()
        lang_name   = result.get("language_name", "")
        translated  = result.get("was_translated", False)

        if not english:
            await thinking.edit_text(
                "❌ Could not transcribe the audio. Please speak clearly or type your question."
            )
            return

        # Show what was heard before the AI reply
        heard_line = f'🎙️ *Heard ({lang_name}):* "{original}"'
        if translated:
            heard_line += f'\n🔄 *Translated:* "{english}"'
        await thinking.edit_text(heard_line, parse_mode=ParseMode.MARKDOWN)

        await update.message.reply_chat_action(ChatAction.TYPING)
        await _send_agent_response(update.message, user_id, english)

    except Exception as exc:
        logger.exception(f"Voice handler error for user {user_id}: {exc}")
        await thinking.edit_text(
            "❌ Voice processing failed. Please type your message instead."
        )


# ── Plain-text handler ─────────────────────────────────────────────────────────
async def text_handler(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    message = update.message.text.strip()
    if not message:
        return
    await update.message.reply_chat_action(ChatAction.TYPING)
    await _send_agent_response(update.message, update.effective_user.id, message)


# ── Application builder ────────────────────────────────────────────────────────
def _build_application() -> Application:
    token = os.getenv("TELEGRAM_BOT_TOKEN", "")
    if not token:
        raise ValueError("TELEGRAM_BOT_TOKEN environment variable is not set.")

    app = Application.builder().token(token).build()

    app.add_handler(CommandHandler("start",      cmd_start))
    app.add_handler(CommandHandler("help",       cmd_help))
    app.add_handler(CommandHandler("search",     cmd_search))
    app.add_handler(CommandHandler("deals",      cmd_deals))
    app.add_handler(CommandHandler("trending",   cmd_trending))
    app.add_handler(CommandHandler("categories", cmd_categories))
    app.add_handler(CommandHandler("newchat",    cmd_newchat))
    app.add_handler(CallbackQueryHandler(callback_handler))
    app.add_handler(MessageHandler(filters.VOICE, voice_handler))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, text_handler))

    return app


def _get_app() -> Application:
    global _application
    if _application is None:
        _application = _build_application()
    return _application


# ── Webhook integration (called by amazon_api.py) ─────────────────────────────
async def setup_webhook(backend_url: str) -> bool:
    """
    Register the webhook URL with Telegram and set bot commands.
    Called once at FastAPI startup when TELEGRAM_BOT_TOKEN is present.

    backend_url: public HTTPS URL of the backend, e.g.
      https://agentic-backend-e5hkh3d7bacug8bs.southindia-01.azurewebsites.net
    """
    try:
        app         = _get_app()
        webhook_url = f"{backend_url.rstrip('/')}/api/telegram/webhook"

        await app.initialize()
        await app.bot.set_webhook(url=webhook_url, drop_pending_updates=True)
        await app.bot.set_my_commands([
            BotCommand("start",      "Welcome & quick start"),
            BotCommand("search",     "Search products  e.g. /search laptop"),
            BotCommand("deals",      "Best deals & discounts today"),
            BotCommand("trending",   "Most popular products"),
            BotCommand("categories", "Browse all categories"),
            BotCommand("newchat",    "Reset conversation context"),
            BotCommand("help",       "Help guide & examples"),
        ])
        logger.info(f"✅ Telegram webhook registered: {webhook_url}")
        return True
    except Exception as exc:
        logger.error(f"Failed to register Telegram webhook: {exc}")
        return False


async def handle_update(data: dict) -> None:
    """
    Process a single Telegram update delivered via the FastAPI webhook endpoint.
    data: the raw JSON dict from Telegram.
    """
    app = _get_app()
    if not app.running:
        await app.initialize()
        await app.start()
    update = Update.de_json(data, app.bot)
    await app.process_update(update)


# ── Polling mode (local development) ──────────────────────────────────────────
def run_polling() -> None:
    """
    Run the bot using long-polling instead of a webhook.
    Useful for local testing — no public HTTPS URL needed.

    Usage:
        cd backend
        python telegram_bot.py
    """
    import pandas as pd
    from dotenv import load_dotenv
    load_dotenv()

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    # Load products from CSV for local testing
    csv_path = os.path.join(os.path.dirname(__file__), "amazon_dataset.csv")
    if os.path.exists(csv_path):
        local_df = pd.read_csv(csv_path)
        if "price_inr" not in local_df.columns and "discounted_price" in local_df.columns:
            local_df["price_inr"] = pd.to_numeric(
                local_df["discounted_price"].astype(str).str.replace(",", "").str.replace("₹", ""),
                errors="coerce",
            ).fillna(0)
        init(
            local_df,
            lambda: {
                "total_products": len(local_df),
                "categories": int(local_df["category"].nunique()) if "category" in local_df.columns else 0,
            },
        )
        logger.info(f"Loaded {len(local_df)} products from CSV")
    else:
        logger.warning("amazon_dataset.csv not found — bot will work without product data")

    logger.info("Starting SmartCart AI Telegram Bot in polling mode…")
    _get_app().run_polling(drop_pending_updates=True)


if __name__ == "__main__":
    run_polling()
