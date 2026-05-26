# 🤖 Yuno AI Agent Orchestration Platform

A production-grade platform for creating, configuring, and orchestrating multi-agent AI workflows — with a visual workflow builder, real-time execution monitoring, and Telegram channel integration.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER INTERFACES                          │
│  ┌────────────────────┐         ┌────────────────────────────┐  │
│  │   Web UI (React)   │         │    Telegram Messenger      │  │
│  │  - Workflow Builder│         │    (python-telegram-bot)   │  │
│  │  - Agent Manager   │         └──────────────┬─────────────┘  │
│  │  - Live Monitor    │                        │                │
│  │  - Chat Interface  │                        │                │
│  └────────┬───────────┘                        │                │
└───────────┼────────────────────────────────────┼────────────────┘
            │  REST + WebSocket                  │ Telegram API
            ▼                                    ▼
┌─────────────────────────────────────────────────────────────────┐
│                    FastAPI Backend                               │
│                                                                 │
│  ┌───────────┐  ┌────────────┐  ┌────────────┐  ┌──────────┐  │
│  │  /agents  │  │ /workflows │  │/executions │  │/channels │  │
│  └───────────┘  └────────────┘  └─────┬──────┘  └──────────┘  │
│                                        │                        │
│                          WebSocket /ws/logs (real-time stream)  │
│                                        │                        │
│                               ┌────────▼──────────┐            │
│                               │  LangGraph Engine  │            │
│                               │                    │            │
│                               │  ┌─────────────┐  │            │
│                               │  │ Agent Node 1│◄─┤            │
│                               │  │  + Tools    │  │            │
│                               │  └──────┬──────┘  │            │
│                               │         │          │            │
│                               │  ┌──────▼──────┐  │            │
│                               │  │ Agent Node 2│  │            │
│                               │  │  + Tools    │  │            │
│                               │  └─────────────┘  │            │
│                               └────────────────────┘            │
│                                                                 │
│         ┌────────────────────────────────────┐                 │
│         │           SQLite Database           │                 │
│         │  agents | workflows | executions    │                 │
│         │  messages (full chat history)       │                 │
│         └────────────────────────────────────┘                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Tech Stack & Justification

| Layer | Choice | Why |
|---|---|---|
| **AI Framework** | LangGraph | Best-in-class for dynamic multi-agent graphs. Supports cycles (tool → agent → tool), conditional branching, and shared state across agents. CrewAI is more opinionated; AutoGen adds unnecessary complexity for custom UIs. |
| **Backend** | FastAPI (Python) | Native async support aligns perfectly with LangGraph's async execution. Auto-generates OpenAPI docs. WebSocket support is first-class. |
| **Frontend** | React + Vite | Fastest DX for SPAs. ReactFlow gives us a production-ready drag-and-drop graph canvas out of the box. |
| **Database** | SQLite | Zero-dependency persistence. Runs locally without Docker or external services. Schema is simple enough that PostgreSQL would be over-engineering for the scope. |
| **Messaging** | Telegram | Simplest API, no business account required, real-time polling works locally without a public webhook URL. |
| **Styling** | Tailwind CSS | Utility-first means no context switching; dark theme works naturally. |

---

## Features

- **Agent CRUD** — name, role, system prompt, model, tools, memory, temperature, guardrails, channel toggles
- **Visual Workflow Builder** — drag-and-drop with ReactFlow; connect agents into pipelines
- **2 Built-in Templates** — "Research & Summarize" and "Customer Support Pipeline"
- **LangGraph Runtime** — agents actually execute; tool calls are real (web search, calculator, etc.)
- **5 Agent Tools** — `web_search`, `calculator`, `get_current_time`, `summarize_text`, `format_as_json`
- **Telegram Integration** — real bot, polling-based, routes messages to configured workflow
- **Real-time Logs** — WebSocket stream shows every agent message, tool call, and result live
- **Chat Interface** — web-based chat that runs workflows and shows responses
- **Message History** — all conversations persisted to SQLite, queryable via API
- **Token/Cost Tracking** — tracked per execution (approximate for GPT-4o-mini)

---

## Quick Start

### Prerequisites
- Docker & Docker Compose, **or** Python 3.11+ and Node 20+
- An OpenAI API key
- (Optional) A Telegram bot token from [@BotFather](https://t.me/BotFather)

### 1. Clone & configure

```bash
git clone <repo-url>
cd yuno-ai-platform
cp .env.example .env
# Edit .env — add your OPENAI_API_KEY and optionally TELEGRAM_BOT_TOKEN
```

### 2. Run (Docker — recommended)

```bash
docker compose up --build
```

- Frontend → http://localhost:3000
- Backend API → http://localhost:8000
- API docs → http://localhost:8000/docs

### 3. Run (local dev — no Docker)

**Backend:**
```bash
cd backend
python -m venv venv && source venv/bin/activate  # or venv\Scripts\activate on Windows
pip install -r requirements.txt
cp ../.env.example .env  # then fill in values
uvicorn main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

---

## Telegram Setup

1. Message [@BotFather](https://t.me/BotFather) → `/newbot` → get your token
2. Add it to `.env`: `TELEGRAM_BOT_TOKEN=your_token_here`
3. Restart the backend
4. In the web UI: create an agent with **Telegram enabled** → add it to a workflow
5. Message your bot on Telegram — it will run the workflow and reply

---

## How to Add a New Workflow Template

Templates are defined in `backend/routers/workflows.py` in the `TEMPLATES` list.

```python
{
    "name": "My Template",
    "description": "What this pipeline does.",
    "is_template": True,
    "template_name": "my_template",
    "nodes": [
        {
            "id": "node_step1",
            "type": "agent",
            "position": {"x": 100, "y": 200},
            "data": {"label": "Step 1 Agent", "agentId": None, "role": "processor"}
        },
    ],
    "edges": [],
}
```

No code restart needed if you expose it via the API — the frontend fetches templates dynamically.

---

## How to Add a New Messaging Channel

1. Create `backend/agent_runtime/<channel>_bot.py` following the pattern in `telegram_bot.py`
2. Add a channel toggle to the `Agent` model in `models.py`
3. Register the bot in `main.py` lifespan
4. Add status to `backend/routers/channels.py`
5. Add toggle to the agent form in `frontend/src/pages/Agents.jsx`

---

## How to Add a New Tool

In `backend/agent_runtime/tools.py`:

```python
@tool
def my_new_tool(input: str) -> str:
    """Description of what this tool does — shown to the LLM."""
    # implement here
    return result

# Register it
TOOL_REGISTRY["my_new_tool"] = my_new_tool
TOOL_DESCRIPTIONS["my_new_tool"] = "Human-readable description"
```

The tool becomes immediately available in the agent configuration UI.

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/agents/` | List all agents |
| POST | `/api/agents/` | Create agent |
| PUT | `/api/agents/{id}` | Update agent |
| DELETE | `/api/agents/{id}` | Delete agent |
| GET | `/api/workflows/` | List workflows |
| GET | `/api/workflows/templates` | List built-in templates |
| POST | `/api/workflows/` | Create workflow |
| PUT | `/api/workflows/{id}` | Update workflow (save canvas) |
| POST | `/api/executions/` | **Run a workflow** |
| GET | `/api/executions/` | List executions |
| GET | `/api/executions/{id}/messages` | Chat history for execution |
| GET | `/api/channels/status` | Integration status |
| GET | `/api/channels/tools` | Available tools |
| WS | `/ws/logs` | Real-time log stream |

Full interactive docs at http://localhost:8000/docs

---

## Project Structure

```
yuno-ai-platform/
├── docker-compose.yml
├── .env.example
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── main.py              # FastAPI app, WebSocket manager, lifespan
│   ├── config.py            # Pydantic settings from .env
│   ├── database.py          # SQLAlchemy engine + session
│   ├── models.py            # Agent, Workflow, Execution, Message models
│   ├── schemas.py           # Pydantic request/response schemas
│   ├── routers/
│   │   ├── agents.py        # CRUD for agents
│   │   ├── workflows.py     # CRUD + templates
│   │   ├── executions.py    # Trigger + read executions
│   │   └── channels.py      # Integration status + tool list
│   └── agent_runtime/
│       ├── engine.py        # LangGraph multi-agent graph builder
│       ├── tools.py         # Tool definitions (web_search, calculator, etc.)
│       └── telegram_bot.py  # Telegram polling bot
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── App.jsx           # Router + sidebar layout
        ├── api.js            # Axios API helpers
        ├── index.css         # Tailwind + global styles
        └── pages/
            ├── Dashboard.jsx # Stats, channel status, recent runs
            ├── Agents.jsx    # Agent CRUD with modal
            ├── Workflows.jsx # Visual workflow builder (ReactFlow)
            ├── Monitor.jsx   # Real-time WebSocket log stream
            └── Chat.jsx      # Interactive chat triggering workflows
```

---

## Demo Walkthrough

1. **Create agents** — go to Agents → New Agent. Create a "Researcher" (with `web_search` tool) and a "Summarizer" (no tools).
2. **Build a workflow** — go to Workflows → Add Agent (Researcher) → Add Agent (Summarizer) → connect them → Save.
3. **Chat** — go to Chat → select the workflow → ask "What are the latest developments in payments AI?"
4. **Watch it run** — open Monitor in another tab to see the agents thinking in real time.
5. **Telegram** — if configured, message your bot the same question — it routes through the same workflow.

---

## Design Decisions & Tradeoffs

**Why SQLite over PostgreSQL?**
The spec says "run fully local with a single setup command." SQLite requires zero configuration and Docker volume persistence means data survives restarts. Migrating to PostgreSQL later is one config line change in `DATABASE_URL`.

**Why polling over webhooks for Telegram?**
Webhooks require a public HTTPS URL, which defeats the "fully local" requirement. Polling works perfectly locally and is only marginally less efficient at low message volumes.

**Why a sequential graph vs. a supervisor pattern?**
The workflow builder lets users define the graph topology explicitly — this gives more control and transparency than a supervisor that hides routing decisions. The engine respects the ReactFlow edge definitions directly.

**Why not streaming LLM responses?**
The current architecture streams logs (via WebSocket) but not LLM tokens. Adding token streaming would require SSE or chunked WebSocket messages, which adds complexity without changing the core multi-agent behavior being evaluated.

---

*Built for the Yuno AI Engineer Challenge · May 2026*
