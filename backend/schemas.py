from pydantic import BaseModel, Field
from typing import Optional, List, Any, Dict
from datetime import datetime


# ── Agent ────────────────────────────────────────────────────────────────────

class AgentCreate(BaseModel):
    name: str
    role: str = "assistant"
    system_prompt: str = "You are a helpful assistant."
    model: str = "gpt-4o-mini"
    tools: List[str] = []
    temperature: float = Field(default=0.7, ge=0.0, le=2.0)
    max_iterations: int = Field(default=10, ge=1, le=50)
    memory_enabled: bool = True
    telegram_enabled: bool = False
    slack_enabled: bool = False
    guardrails: Dict[str, Any] = {}
    skills: List[str] = []


class AgentUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    system_prompt: Optional[str] = None
    model: Optional[str] = None
    tools: Optional[List[str]] = None
    temperature: Optional[float] = None
    max_iterations: Optional[int] = None
    memory_enabled: Optional[bool] = None
    telegram_enabled: Optional[bool] = None
    slack_enabled: Optional[bool] = None
    guardrails: Optional[Dict[str, Any]] = None
    skills: Optional[List[str]] = None


class AgentOut(BaseModel):
    id: str
    name: str
    role: str
    system_prompt: str
    model: str
    tools: List[str]
    temperature: float
    max_iterations: int
    memory_enabled: bool
    telegram_enabled: bool
    slack_enabled: bool
    guardrails: Dict[str, Any]
    skills: List[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Workflow ──────────────────────────────────────────────────────────────────

class WorkflowCreate(BaseModel):
    name: str
    description: str = ""
    nodes: List[Dict[str, Any]] = []
    edges: List[Dict[str, Any]] = []
    is_template: bool = False
    template_name: str = ""


class WorkflowUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    nodes: Optional[List[Dict[str, Any]]] = None
    edges: Optional[List[Dict[str, Any]]] = None
    is_template: Optional[bool] = None


class WorkflowOut(BaseModel):
    id: str
    name: str
    description: str
    nodes: List[Dict[str, Any]]
    edges: List[Dict[str, Any]]
    is_template: bool
    template_name: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Execution ─────────────────────────────────────────────────────────────────

class ExecutionCreate(BaseModel):
    workflow_id: str
    input_message: str
    source_channel: str = "web"


class ExecutionOut(BaseModel):
    id: str
    workflow_id: str
    status: str
    input_message: str
    output_message: str
    logs: List[Dict[str, Any]]
    token_count: int
    cost_usd: float
    source_channel: str
    started_at: Optional[datetime]
    completed_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True


# ── Message ───────────────────────────────────────────────────────────────────

class MessageOut(BaseModel):
    id: str
    execution_id: Optional[str]
    agent_id: Optional[str]
    role: str
    content: str
    tool_name: Optional[str]
    channel: str
    created_at: datetime

    class Config:
        from_attributes = True


# ── WebSocket log entry ───────────────────────────────────────────────────────

class LogEntry(BaseModel):
    execution_id: str
    agent_name: str
    message: str
    type: str   # info | tool_call | agent_message | error | complete
    timestamp: str
    token_count: Optional[int] = None
    cost_usd: Optional[float] = None
