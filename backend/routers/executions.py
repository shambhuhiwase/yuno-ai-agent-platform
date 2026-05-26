from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
import asyncio

from database import get_db
from models import Workflow, Agent, Execution, Message
from schemas import ExecutionCreate, ExecutionOut, MessageOut

router = APIRouter()


@router.get("/", response_model=List[ExecutionOut])
def list_executions(limit: int = 50, db: Session = Depends(get_db)):
    return (
        db.query(Execution)
        .order_by(Execution.created_at.desc())
        .limit(limit)
        .all()
    )


@router.get("/{execution_id}", response_model=ExecutionOut)
def get_execution(execution_id: str, db: Session = Depends(get_db)):
    ex = db.query(Execution).filter(Execution.id == execution_id).first()
    if not ex:
        raise HTTPException(status_code=404, detail="Execution not found")
    return ex


@router.get("/{execution_id}/messages", response_model=List[MessageOut])
def get_messages(execution_id: str, db: Session = Depends(get_db)):
    return (
        db.query(Message)
        .filter(Message.execution_id == execution_id)
        .order_by(Message.created_at)
        .all()
    )


@router.post("/", response_model=ExecutionOut, status_code=201)
async def run_execution(
    payload: ExecutionCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Trigger a workflow execution.
    Runs the LangGraph pipeline asynchronously and returns
    the completed execution record.
    """
    from agent_runtime.engine import run_workflow

    # Load workflow
    wf = db.query(Workflow).filter(Workflow.id == payload.workflow_id).first()
    if not wf:
        raise HTTPException(status_code=404, detail="Workflow not found")

    # Load agents referenced in the workflow nodes
    agent_ids = [
        n.get("data", {}).get("agentId")
        for n in wf.nodes
        if n.get("type") == "agent"
    ]
    agents = db.query(Agent).filter(Agent.id.in_(agent_ids)).all()
    agents_by_id = {
        a.id: {
            "id": a.id, "name": a.name, "role": a.role,
            "system_prompt": a.system_prompt, "model": a.model,
            "tools": a.tools or [], "temperature": a.temperature,
            "max_iterations": a.max_iterations,
            "memory_enabled": a.memory_enabled,
        }
        for a in agents
    }

    # Create execution record
    from uuid import uuid4
    exec_id = str(uuid4())
    exec_record = Execution(
        id=exec_id,
        workflow_id=wf.id,
        status="running",
        input_message=payload.input_message,
        source_channel=payload.source_channel,
        started_at=datetime.utcnow(),
    )
    db.add(exec_record)
    db.commit()

    # Get WebSocket manager from app state
    ws_manager = getattr(request.app.state, "ws_manager", None)

    try:
        result = await run_workflow(
            workflow={"nodes": wf.nodes, "edges": wf.edges},
            agents_by_id=agents_by_id,
            input_message=payload.input_message,
            execution_id=exec_id,
            ws_manager=ws_manager,
        )

        exec_record.status = "completed"
        exec_record.output_message = result.get("output", "")
        exec_record.completed_at = datetime.utcnow()

        # Persist message history
        db.add(Message(
            execution_id=exec_id, role="user",
            content=payload.input_message, channel=payload.source_channel
        ))
        db.add(Message(
            execution_id=exec_id, role="assistant",
            content=result.get("output", ""), channel=payload.source_channel
        ))

        db.commit()
        db.refresh(exec_record)
        return exec_record

    except Exception as e:
        exec_record.status = "failed"
        exec_record.output_message = str(e)
        exec_record.completed_at = datetime.utcnow()
        db.commit()
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{execution_id}", status_code=204)
def delete_execution(execution_id: str, db: Session = Depends(get_db)):
    ex = db.query(Execution).filter(Execution.id == execution_id).first()
    if not ex:
        raise HTTPException(status_code=404, detail="Execution not found")
    db.delete(ex)
    db.commit()
