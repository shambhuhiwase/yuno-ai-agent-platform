from fastapi import APIRouter
from agent_runtime.tools import TOOL_DESCRIPTIONS
from config import get_settings

router = APIRouter()
settings = get_settings()


@router.get("/status")
def channel_status():
    """Return the status of external channel integrations."""
    return {
        "telegram": {
            "enabled": bool(settings.telegram_bot_token),
            "status": "connected" if settings.telegram_bot_token else "no_token",
        },
        "slack": {
            "enabled": False,
            "status": "not_configured",
        },
        "openai": {
            "enabled": bool(settings.openai_api_key),
            "status": "configured" if settings.openai_api_key else "no_key",
        },
    }


@router.get("/tools")
def list_tools():
    """Return all available agent tools."""
    return [
        {"name": name, "description": desc}
        for name, desc in TOOL_DESCRIPTIONS.items()
    ]
