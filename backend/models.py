from sqlalchemy import (
    Column, String, Text, Boolean, Integer, Float,
    DateTime, ForeignKey, JSON
)
from sqlalchemy.orm import relationship
from datetime import datetime
from uuid import uuid4
from database import Base


def gen_id():
    return str(uuid4())


class Agent(Base):
    __tablename__ = "agents"

    id = Column(String, primary_key=True, default=gen_id)
    name = Column(String, nullable=False)
    role = Column(String, nullable=False, default="assistant")
    system_prompt = Column(Text, nullable=False, default="You are a helpful assistant.")
    model = Column(String, default="gpt-4o-mini")
    tools = Column(JSON, default=list)          # ["web_search", "calculator", ...]
    temperature = Column(Float, default=0.7)
    max_iterations = Column(Integer, default=10)
    memory_enabled = Column(Boolean, default=True)
    telegram_enabled = Column(Boolean, default=False)
    slack_enabled = Column(Boolean, default=False)
    guardrails = Column(JSON, default=dict)     # {"max_tokens": 2000, "topics_blocked": []}
    skills = Column(JSON, default=list)         # custom skill descriptions
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    messages = relationship("Message", back_populates="agent", cascade="all, delete")


class Workflow(Base):
    __tablename__ = "workflows"

    id = Column(String, primary_key=True, default=gen_id)
    name = Column(String, nullable=False)
    description = Column(Text, default="")
    nodes = Column(JSON, default=list)          # ReactFlow nodes
    edges = Column(JSON, default=list)          # ReactFlow edges
    is_template = Column(Boolean, default=False)
    template_name = Column(String, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    executions = relationship("Execution", back_populates="workflow", cascade="all, delete")


class Execution(Base):
    __tablename__ = "executions"

    id = Column(String, primary_key=True, default=gen_id)
    workflow_id = Column(String, ForeignKey("workflows.id"), nullable=False)
    status = Column(String, default="pending")  # pending | running | completed | failed
    input_message = Column(Text, default="")
    output_message = Column(Text, default="")
    logs = Column(JSON, default=list)           # [{agent, message, timestamp, type}]
    token_count = Column(Integer, default=0)
    cost_usd = Column(Float, default=0.0)
    source_channel = Column(String, default="web")  # web | telegram | slack
    started_at = Column(DateTime)
    completed_at = Column(DateTime)
    created_at = Column(DateTime, default=datetime.utcnow)

    workflow = relationship("Workflow", back_populates="executions")
    messages = relationship("Message", back_populates="execution", cascade="all, delete")


class Message(Base):
    __tablename__ = "messages"

    id = Column(String, primary_key=True, default=gen_id)
    execution_id = Column(String, ForeignKey("executions.id"))
    agent_id = Column(String, ForeignKey("agents.id"), nullable=True)
    role = Column(String, nullable=False)       # user | assistant | tool | system
    content = Column(Text, nullable=False)
    tool_name = Column(String, nullable=True)
    channel = Column(String, default="web")
    created_at = Column(DateTime, default=datetime.utcnow)

    execution = relationship("Execution", back_populates="messages")
    agent = relationship("Agent", back_populates="messages")
