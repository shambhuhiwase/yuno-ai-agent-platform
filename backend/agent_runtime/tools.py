"""
Tool definitions available to agents.
Each tool is a LangChain-compatible tool that can be assigned to any agent.
"""
from langchain_core.tools import tool
from duckduckgo_search import DDGS
import math
import json
import httpx
from datetime import datetime


@tool
def web_search(query: str) -> str:
    """Search the web for current information about a topic. Returns top 5 results."""
    try:
        with DDGS() as ddgs:
            results = list(ddgs.text(query, max_results=5))
        if not results:
            return "No results found."
        output = []
        for r in results:
            output.append(f"**{r['title']}**\n{r['body']}\nSource: {r['href']}\n")
        return "\n---\n".join(output)
    except Exception as e:
        return f"Search error: {str(e)}"


@tool
def calculator(expression: str) -> str:
    """Evaluate a mathematical expression safely. Examples: '2 + 2', 'sqrt(16)', '10 * 5'."""
    try:
        allowed_names = {
            "abs": abs, "round": round, "min": min, "max": max,
            "sqrt": math.sqrt, "pow": math.pow, "log": math.log,
            "log10": math.log10, "sin": math.sin, "cos": math.cos,
            "tan": math.tan, "pi": math.pi, "e": math.e,
            "floor": math.floor, "ceil": math.ceil,
        }
        result = eval(expression, {"__builtins__": {}}, allowed_names)
        return str(result)
    except Exception as e:
        return f"Calculation error: {str(e)}"


@tool
def get_current_time() -> str:
    """Get the current date and time."""
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S UTC")


@tool
def summarize_text(text: str) -> str:
    """Extract key points from a long piece of text (first 2000 chars)."""
    if len(text) <= 500:
        return text
    sentences = text.replace("\n", " ").split(". ")
    key = sentences[:5]
    return ". ".join(key) + "..."


@tool
def format_as_json(data: str) -> str:
    """Attempt to parse and pretty-print a JSON string."""
    try:
        parsed = json.loads(data)
        return json.dumps(parsed, indent=2)
    except Exception:
        return f"Could not parse as JSON: {data}"


# Registry: tool_name → tool function
TOOL_REGISTRY: dict = {
    "web_search": web_search,
    "calculator": calculator,
    "get_current_time": get_current_time,
    "summarize_text": summarize_text,
    "format_as_json": format_as_json,
}

TOOL_DESCRIPTIONS: dict = {
    "web_search": "Search the web for current information",
    "calculator": "Evaluate mathematical expressions",
    "get_current_time": "Get the current date and time",
    "summarize_text": "Summarize a long piece of text",
    "format_as_json": "Parse and format JSON data",
}


def get_tools(tool_names: list[str]) -> list:
    """Return LangChain tool objects for a list of tool names."""
    return [TOOL_REGISTRY[name] for name in tool_names if name in TOOL_REGISTRY]
