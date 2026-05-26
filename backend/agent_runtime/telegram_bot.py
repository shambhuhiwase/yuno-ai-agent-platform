"""
Telegram bot integration.
When a user messages the bot, the message is routed to the first Telegram-enabled
agent and its workflow is executed. The response is sent back to the user.
"""
from __future__ import annotations

import asyncio
import logging
from datetime import datetime

from telegram import Update
from telegram.ext import (
    Application, MessageHandler, CommandHandler,
    filters, ContextTypes
)

from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


class TelegramBot:
    def __init__(self):
        self.app: Application | None = None
        self._running = False
        # Injected at startup by main.py
        self.db_session_factory = None
        self.ws_manager = None

    def set_dependencies(self, db_session_factory, ws_manager):
        self.db_session_factory = db_session_factory
        self.ws_manager = ws_manager

    async def start(self):
        if not settings.telegram_bot_token:
            logger.warning("TELEGRAM_BOT_TOKEN not set — Telegram bot disabled.")
            return

        self.app = (
            Application.builder()
            .token(settings.telegram_bot_token)
            .build()
        )
        self.app.add_handler(CommandHandler("start", self._handle_start))
        self.app.add_handler(CommandHandler("help", self._handle_help))
        self.app.add_handler(
            MessageHandler(filters.TEXT & ~filters.COMMAND, self._handle_message)
        )

        logger.info("Starting Telegram bot (polling)…")
        self._running = True
        await self.app.initialize()
        await self.app.start()
        await self.app.updater.start_polling(drop_pending_updates=True)
        logger.info("Telegram bot is live.")

    async def stop(self):
        if self.app and self._running:
            await self.app.updater.stop()
            await self.app.stop()
            await self.app.shutdown()
            self._running = False

    # ── Handlers ─────────────────────────────────────────────────────────────

    async def _handle_start(self, update: Update, ctx: ContextTypes.DEFAULT_TYPE):
        await update.message.reply_text(
            "👋 Welcome to the Yuno AI Agent Platform!\n\n"
            "I'm your gateway to the configured multi-agent system.\n"
            "Just send me a message and I'll route it to the right agent.\n\n"
            "Type /help for more info."
        )

    async def _handle_help(self, update: Update, ctx: ContextTypes.DEFAULT_TYPE):
        await update.message.reply_text(
            "🤖 *Yuno AI Agent Bot*\n\n"
            "Send any message → it gets routed to an AI agent.\n"
            "The agent can search the web, calculate, summarize, and more.\n\n"
            "Commands:\n"
            "/start — Welcome message\n"
            "/help — This message",
            parse_mode="Markdown",
        )

    async def _handle_message(self, update: Update, ctx: ContextTypes.DEFAULT_TYPE):
        user_text = update.message.text
        chat_id = update.effective_chat.id
        username = update.effective_user.username or "user"

        await update.message.reply_text("⏳ Processing your request…")

        try:
            result = await self._execute_for_telegram(user_text, username)
            response_text = result.get("output", "I couldn't generate a response.")
            if len(response_text) > 4096:
                response_text = response_text[:4090] + "…"
            await update.message.reply_text(response_text)
        except Exception as e:
            logger.error(f"Telegram handler error: {e}")
            await update.message.reply_text(
                f"❌ Something went wrong: {str(e)[:200]}"
            )

    async def _execute_for_telegram(self, message: str, username: str) -> dict:
        """
        Find the first Telegram-enabled workflow and run it.
        Falls back to the first available workflow if none are Telegram-specific.
        """
        # Lazy import to avoid circular dependency
        from models import Workflow, Agent, Execution, Message
        from agent_runtime.engine import run_workflow
        from uuid import uuid4
        import json

        if not self.db_session_factory:
            return {"output": "Bot not fully initialised yet."}

        db = self.db_session_factory()
        try:
            # Find a workflow that has at least one Telegram-enabled agent
            workflows = db.query(Workflow).all()
            target_workflow = None
            for wf in workflows:
                node_agent_ids = [
                    n.get("data", {}).get("agentId")
                    for n in wf.nodes
                    if n.get("type") == "agent"
                ]
                agents = db.query(Agent).filter(Agent.id.in_(node_agent_ids)).all()
                if any(a.telegram_enabled for a in agents):
                    target_workflow = wf
                    break

            if not target_workflow and workflows:
                target_workflow = workflows[0]

            if not target_workflow:
                return {"output": "No workflows configured yet. Set one up in the dashboard!"}

            # Build agents dict
            node_agent_ids = [
                n.get("data", {}).get("agentId")
                for n in target_workflow.nodes
                if n.get("type") == "agent"
            ]
            agents = db.query(Agent).filter(Agent.id.in_(node_agent_ids)).all()
            agents_by_id = {a.id: {
                "id": a.id, "name": a.name, "role": a.role,
                "system_prompt": a.system_prompt, "model": a.model,
                "tools": a.tools or [], "temperature": a.temperature,
                "max_iterations": a.max_iterations,
                "memory_enabled": a.memory_enabled,
            } for a in agents}

            execution_id = str(uuid4())

            # Save execution record
            exec_record = Execution(
                id=execution_id,
                workflow_id=target_workflow.id,
                status="running",
                input_message=message,
                source_channel="telegram",
                started_at=datetime.utcnow(),
            )
            db.add(exec_record)
            db.commit()

            # Run the workflow
            result = await run_workflow(
                workflow={"nodes": target_workflow.nodes, "edges": target_workflow.edges},
                agents_by_id=agents_by_id,
                input_message=message,
                execution_id=execution_id,
                ws_manager=self.ws_manager,
            )

            # Update execution
            exec_record.status = "completed"
            exec_record.output_message = result["output"]
            exec_record.completed_at = datetime.utcnow()

            # Save message records
            db.add(Message(
                execution_id=execution_id, role="user",
                content=message, channel="telegram"
            ))
            db.add(Message(
                execution_id=execution_id, role="assistant",
                content=result["output"], channel="telegram"
            ))
            db.commit()

            return result
        finally:
            db.close()


telegram_bot = TelegramBot()
