# 🛒 AgenticRetailAI
### *An Intelligent E-Commerce Platform Powered by 20 Specialized AI Agents*

---

## 📌 Introduction / Overview

Traditional e-commerce search engines rely on simple keyword matching, which often returns irrelevant results and fails to understand user intent. Shoppers struggle to find the right products based on nuanced needs like *"best value laptop under $500 with fast delivery"*.

**AgenticRetailAI** solves this by leveraging a multi-agent AI architecture. Each query is analyzed using natural language processing and intelligently routed to a specialized agent — resulting in smarter, context-aware product recommendations from a dataset of **1 million products**.

This project demonstrates how modern AI techniques can transform the e-commerce experience for both customers and sellers.

---

## 🎯 Objectives

- Build a conversational AI shopping assistant capable of understanding complex natural language queries
- Design and implement **20 specialized AI agents**, each optimized for a specific shopping intent
- Develop a full-stack application with a React frontend and a FastAPI backend
- Manage and query a large-scale PostgreSQL database of **1,000,000 product records** efficiently
- Integrate Groq AI (LLaMA 3.1) for real-time intent extraction and agent orchestration

---

## ✨ Features

- **Natural Language Chat Interface** — Users type queries in plain English; the system understands and responds intelligently
- **20 Specialized AI Agents** — Dedicated agents for price, discounts, quality, deals, recommendations, shipping, location, and more
- **Smart Agent Routing** — Groq AI automatically identifies user intent and dispatches the correct agent
- **Advanced Product Search** — Multi-filter search across price, discount, location, return rate, and popularity
- **Seller Dashboard** — Analytics and statistics view for sellers
- **Telegram Bot Integration** — Access the assistant via Telegram for conversational shopping
- **Price & Tax Calculator** — Full cost breakdown: base price → discount → tax → shipping → total
- **Cloud Deployment Ready** — CI/CD configured for Azure Static Web Apps and Azure App Service

---

## 🛠️ Technologies Used

| Layer | Technology |
|---|---|
| **Frontend** | React 18, JavaScript (ES6+), CSS3 |
| **Backend** | Python 3.13, FastAPI, Uvicorn |
| **AI / NLP** | Groq AI — LLaMA 3.1 (8B Instant) |
| **Database** | PostgreSQL (Neon Cloud), SQLAlchemy ORM |
| **Authentication** | Firebase Authentication |
| **Deployment** | Microsoft Azure (Static Web Apps + App Service) |
| **Bot Integration** | Python Telegram Bot v21 |
| **Voice / Speech** | Sarvam AI API |
| **Environment** | Python-dotenv, Pydantic v2 |

---

## 📦 Dataset

| Property | Details |
|---|---|
| **Source** | Custom-generated synthetic dataset (`diversified_ecommerce_dataset.csv`) |
| **Size** | 1,000,000 product records |
| **Type** | Structured tabular data (CSV → PostgreSQL) |
| **Categories** | Electronics, Apparel, Footwear, Books, Home Appliances |
| **Fields (13)** | `product_id`, `product_name`, `category`, `price`, `discount`, `tax_rate`, `stock_level`, `supplier_id`, `location`, `shipping_cost`, `shipping_method`, `return_rate`, `popularity_index` |

---

## 🏗️ System Architecture / Workflow

```
┌─────────────────────────────────────────────────────────────┐
│                        USER INTERFACE                        │
│            React Frontend  /  Telegram Bot                   │
└──────────────────────────┬──────────────────────────────────┘
                           │  HTTP POST /api/chat
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    FastAPI Backend (main.py)                  │
│             Request validation · CORS · Routing              │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│               AI Orchestrator (ai_orchestrator.py)           │
│   Groq AI (LLaMA 3.1) analyzes query → extracts intent      │
│   Identifies: agent type + filters (price, category, etc.)  │
└──────────────────────────┬──────────────────────────────────┘
                           │
              ┌────────────┴────────────┐
              ▼                         ▼
   ┌─────────────────┐       ┌──────────────────────┐
   │  Specialized    │       │   Specialized Agent   │
   │  Agent #1       │  ...  │   #20 (Deal Finder)   │
   │ (Price Intel.)  │       │                       │
   └────────┬────────┘       └──────────┬────────────┘
            └──────────┬────────────────┘
                       ▼
┌─────────────────────────────────────────────────────────────┐
│                  PostgreSQL Database                          │
│         SQLAlchemy ORM · Indexed Queries · 1M Records        │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
                  JSON Response → UI Display
```

**Step-by-Step Flow:**
1. User types a query (e.g., *"cheap laptops with fast delivery"*)
2. FastAPI receives the request and forwards it to the AI Orchestrator
3. Groq AI (LLaMA 3.1) extracts intent and relevant filters
4. The orchestrator routes the query to the most suitable agent (e.g., Price Intelligence + Shipping Optimizer)
5. The selected agent runs an optimized SQL query on the PostgreSQL database
6. Results are ranked using custom scoring algorithms and returned as JSON
7. The React frontend renders product cards with full details

---

## ⚙️ Installation & Setup

### Prerequisites
- Python 3.13+
- Node.js 18+
- PostgreSQL (or a Neon cloud database)
- A Groq API key (free at [console.groq.com](https://console.groq.com))

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/AgenticRetailAI.git
cd AgenticRetailAI
```

### 2. Backend Setup
```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env and fill in your API keys and database credentials

# Start the backend server
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

> Backend runs at: `http://localhost:8000`  
> API Docs (Swagger): `http://localhost:8000/docs`

### 3. Frontend Setup
```bash
cd frontend

# Install dependencies
npm install

# Start the development server
npm start
```

> Frontend runs at: `http://localhost:3000`

### 4. Environment Variables (`.env`)
```env
GROQ_API_KEY=your_groq_api_key
NEON_HOST=your-neon-host.neon.tech
NEON_USER=neondb_owner
NEON_PASS=your_neon_password
NEON_DB=neondb
FIREBASE_PROJECT_ID=your_firebase_project_id
```

---

## 🚀 Usage Instructions

1. Open `http://localhost:3000` in your browser
2. Register or log in using your credentials
3. Type a natural language query in the chat interface:
   - *"Show me budget phones under $300"*
   - *"Electronics with highest discount"*
   - *"Quality shoes with low return rate from New York"*
   - *"Best value laptops with express delivery"*
4. The AI will automatically select the best agent and return ranked results
5. Browse product cards, add items to cart, and proceed to checkout

**Seller Dashboard:** Navigate to `/seller` to view inventory stats and analytics.

---

## 🔮 Future Scope

- **Voice Search** — Expand Sarvam AI integration for full voice-to-text shopping
- **Personalized Recommendations** — Add user history and collaborative filtering for truly personalized results
- **Multi-language Support** — Extend NLP capabilities to support regional languages
- **Mobile App** — Build a React Native version for iOS and Android
- **Real-Time Inventory Sync** — Live inventory updates from supplier APIs
- **Agent Memory** — Allow agents to remember user preferences across sessions

---

## 🏁 Conclusion

AgenticRetailAI demonstrates a production-grade, AI-first approach to e-commerce. By combining a multi-agent architecture with large language model reasoning, the system goes beyond simple search to understand what users *actually need*. The project showcases practical skills in full-stack development, AI integration, database optimization, and cloud deployment — bridging academic learning with real-world engineering.

---

## 👨‍💻 Authors

| Name | Details |
|---|---|
| **Vishnu** | B.Tech / MCA — Computer Science |
| **Institution** | *[Your College Name]* |
| **Date** | January 2026 |

---

## 📄 License

This project is developed for **academic and educational purposes only**.  
It is not intended for commercial use.  
All third-party libraries and APIs used are subject to their respective licenses.

```
Academic Use License — © 2026 Vishnu. All rights reserved.
Unauthorized commercial use is strictly prohibited.
```

---

> *Built with ❤️ using Python, React, Groq AI, and PostgreSQL*