from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from database import get_db
from models import Workflow
from schemas import WorkflowCreate, WorkflowUpdate, WorkflowOut

router = APIRouter()

# ── Pre-built workflow templates ──────────────────────────────────────────────

TEMPLATES = [
    {
        "name": "Research & Summarize",
        "description": "Agent 1 searches the web for information; Agent 2 summarizes the findings into a concise report.",
        "is_template": True,
        "template_name": "research_summarize",
        "nodes": [
            {
                "id": "node_researcher",
                "type": "agent",
                "position": {"x": 100, "y": 200},
                "data": {
                    "label": "Researcher",
                    "agentId": None,
                    "role": "researcher",
                    "description": "Searches the web and gathers raw information",
                }
            },
            {
                "id": "node_summarizer",
                "type": "agent",
                "position": {"x": 500, "y": 200},
                "data": {
                    "label": "Summarizer",
                    "agentId": None,
                    "role": "summarizer",
                    "description": "Condenses research into a clean report",
                }
            },
        ],
        "edges": [
            {"id": "e1", "source": "node_researcher", "target": "node_summarizer"}
        ],
    },
    {
        "name": "Customer Support Pipeline",
        "description": "Triage agent classifies the issue; Specialist agent resolves it; Escalation agent handles edge cases.",
        "is_template": True,
        "template_name": "customer_support",
        "nodes": [
            {
                "id": "node_triage",
                "type": "agent",
                "position": {"x": 50, "y": 200},
                "data": {
                    "label": "Triage Agent",
                    "agentId": None,
                    "role": "triage",
                    "description": "Classifies the incoming issue and extracts key details",
                }
            },
            {
                "id": "node_specialist",
                "type": "agent",
                "position": {"x": 400, "y": 200},
                "data": {
                    "label": "Specialist Agent",
                    "agentId": None,
                    "role": "specialist",
                    "description": "Resolves the classified issue using available tools",
                }
            },
            {
                "id": "node_escalation",
                "type": "agent",
                "position": {"x": 750, "y": 200},
                "data": {
                    "label": "Escalation Agent",
                    "agentId": None,
                    "role": "escalation",
                    "description": "Prepares escalation summary if not resolved",
                }
            },
        ],
        "edges": [
            {"id": "e1", "source": "node_triage", "target": "node_specialist"},
            {"id": "e2", "source": "node_specialist", "target": "node_escalation"},
        ],
    },
]


@router.get("/templates", response_model=List[WorkflowOut])
def list_templates():
    """Return built-in workflow templates (not from DB)."""
    from datetime import datetime
    from uuid import uuid4
    result = []
    for t in TEMPLATES:
        result.append({
            **t,
            "id": f"template_{t['template_name']}",
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow(),
        })
    return result


@router.get("/", response_model=List[WorkflowOut])
def list_workflows(db: Session = Depends(get_db)):
    return db.query(Workflow).order_by(Workflow.created_at.desc()).all()


@router.post("/", response_model=WorkflowOut, status_code=201)
def create_workflow(payload: WorkflowCreate, db: Session = Depends(get_db)):
    wf = Workflow(**payload.model_dump())
    db.add(wf)
    db.commit()
    db.refresh(wf)
    return wf


@router.get("/{workflow_id}", response_model=WorkflowOut)
def get_workflow(workflow_id: str, db: Session = Depends(get_db)):
    wf = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    if not wf:
        raise HTTPException(status_code=404, detail="Workflow not found")
    return wf


@router.put("/{workflow_id}", response_model=WorkflowOut)
def update_workflow(workflow_id: str, payload: WorkflowUpdate, db: Session = Depends(get_db)):
    wf = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    if not wf:
        raise HTTPException(status_code=404, detail="Workflow not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(wf, field, value)
    db.commit()
    db.refresh(wf)
    return wf


@router.delete("/{workflow_id}", status_code=204)
def delete_workflow(workflow_id: str, db: Session = Depends(get_db)):
    wf = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    if not wf:
        raise HTTPException(status_code=404, detail="Workflow not found")
    db.delete(wf)
    db.commit()
