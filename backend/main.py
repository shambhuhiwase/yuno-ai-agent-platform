"""
Yuno AI Agent Orchestration Platform — Backend
FastAPI application with WebSocket support for real-time logs.
"""
import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from config import get_settings
from database import engine, Base, SessionLocal
from routers import agents, workflows, executions, channels

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
settings = get_settings()


# ── WebSocket connection manager ──────────────────────────────────────────────

class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"WS client connected. Total: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        dead = []
        for ws in self.active_connections:
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


ws_manager = ConnectionManager()


# ── App lifecycle ─────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create DB tables
    Base.metadata.create_all(bind=engine)
    logger.info("Database tables ready.")

    # Inject dependencies into telegram bot
    from agent_runtime.telegram_bot import telegram_bot
    telegram_bot.set_dependencies(SessionLocal, ws_manager)

    # Start Telegram bot (non-blocking)
    telegram_task = asyncio.create_task(telegram_bot.start())

    yield

    # Shutdown
    await telegram_bot.stop()
    telegram_task.cancel()


# ── FastAPI app ───────────────────────────────────────────────────────────────

app = FastAPI(
    title="Yuno AI Agent Platform",
    version="1.0.0",
    description="Multi-agent orchestration platform with LangGraph + Telegram",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Expose ws_manager on app state so routers can access it
app.state.ws_manager = ws_manager

# Include routers
app.include_router(agents.router,     prefix="/api/agents",     tags=["Agents"])
app.include_router(workflows.router,  prefix="/api/workflows",  tags=["Workflows"])
app.include_router(executions.router, prefix="/api/executions", tags=["Executions"])
app.include_router(channels.router,   prefix="/api/channels",   tags=["Channels"])


@app.get("/api/health")
def health():
    return {"status": "ok", "version": "1.0.0"}


# ── WebSocket endpoint ────────────────────────────────────────────────────────

@app.websocket("/ws/logs")
async def websocket_logs(websocket: WebSocket):
    """Real-time log stream for all agent executions."""
    await ws_manager.connect(websocket)
    try:
        while True:
            # Keep alive — client sends pings
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
        logger.info("WS client disconnected.")
