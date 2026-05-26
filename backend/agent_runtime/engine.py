from __future__ import annotations
import asyncio
from datetime import datetime
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from langchain_groq import ChatGroq


import os
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
MODEL = "llama-3.1-8b-instant"


async def run_single_agent(agent_cfg: dict, input_text: str) -> str:
    llm = ChatGroq(
        model=MODEL,
        temperature=agent_cfg.get("temperature", 0.7),
        api_key=GROQ_API_KEY,
    )
    messages = [
        SystemMessage(content=agent_cfg.get("system_prompt", "You are a helpful assistant.")),
        HumanMessage(content=input_text),
    ]
    response = await llm.ainvoke(messages)
    if isinstance(response.content, list):
        return " ".join([c.get("text", "") for c in response.content if isinstance(c, dict)])
    return str(response.content)


async def run_workflow(
    workflow: dict,
    agents_by_id: dict,
    input_message: str,
    execution_id: str,
    ws_manager=None,
) -> dict:
    nodes = [n for n in workflow.get("nodes", []) if n.get("type") == "agent"]
    edges = workflow.get("edges", [])

    if not nodes:
        return {"output": "No agent nodes in workflow."}

    # Build ordered sequence
    adjacency = {e["source"]: e["target"] for e in edges}
    targets = {e["target"] for e in edges}
    starts = [n["id"] for n in nodes if n["id"] not in targets]
    start = starts[0] if starts else nodes[0]["id"]

    ordered = []
    cur = start
    visited = set()
    node_map = {n["id"]: n for n in nodes}
    while cur and cur not in visited:
        ordered.append(cur)
        visited.add(cur)
        cur = adjacency.get(cur)

    if ws_manager:
        await ws_manager.broadcast({
            "execution_id": execution_id,
            "agent_name": "System",
            "message": f"Starting workflow with {len(ordered)} agent(s)",
            "type": "info",
            "timestamp": datetime.utcnow().isoformat(),
        })

    current_input = input_message
    final_output = ""

    for node_id in ordered:
        node = node_map.get(node_id)
        if not node:
            continue

        agent_id = node.get("data", {}).get("agentId")
        agent_cfg = agents_by_id.get(agent_id)

        if not agent_cfg:
            continue

        agent_name = agent_cfg.get("name") or node.get("data", {}).get("role", "Agent")

        if ws_manager:
            await ws_manager.broadcast({
                "execution_id": execution_id,
                "agent_name": agent_name,
                "message": f"Processing: {current_input[:100]}",
                "type": "agent_message",
                "timestamp": datetime.utcnow().isoformat(),
            })

        output = await run_single_agent(agent_cfg, current_input)
        final_output = output
        current_input = output

        if ws_manager:
            await ws_manager.broadcast({
                "execution_id": execution_id,
                "agent_name": agent_name,
                "message": output,
                "type": "agent_message",
                "timestamp": datetime.utcnow().isoformat(),
            })

    if ws_manager:
        await ws_manager.broadcast({
            "execution_id": execution_id,
            "agent_name": "System",
            "message": f"Workflow completed!",
            "type": "complete",
            "timestamp": datetime.utcnow().isoformat(),
        })

    return {"output": final_output, "agent_outputs": {}}
