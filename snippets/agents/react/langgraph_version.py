"""Agent ReAct dengan LangGraph: create_react_agent membuat graf model <-> tools dengan loop dan state."""

import ast
import operator

from langchain_core.language_models import BaseChatModel
from langchain_core.tools import tool
from langgraph.prebuilt import create_react_agent

OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv, ast.USub: operator.neg}


def _eval(node):
    # Hanya angka dan + - * /. Pangkat, nama, dan panggilan fungsi ditolak, jadi model tidak bisa menjalankan kode.
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return node.value
    if isinstance(node, ast.BinOp) and type(node.op) in OPS:
        return OPS[type(node.op)](_eval(node.left), _eval(node.right))
    if isinstance(node, ast.UnaryOp) and type(node.op) in OPS:
        return OPS[type(node.op)](_eval(node.operand))
    raise ValueError("ekspresi tidak didukung")


@tool
def kalkulator(ekspresi: str) -> str:
    """Hitung ekspresi aritmetika sederhana, misalnya 14 - 9."""
    try:
        return str(_eval(ast.parse(ekspresi, mode="eval").body))
    except Exception as exc:
        return f"error: {exc}"


def build(model: BaseChatModel, system: str = "Kamu asisten akademik. Pakai tool untuk hitungan."):
    return create_react_agent(model, [kalkulator], prompt=system)


def ask(agent, question: str, max_steps: int = 10) -> str:
    # recursion_limit membatasi jumlah langkah graf, sama seperti max_steps di versi Python murni.
    state = agent.invoke({"messages": [("user", question)]}, config={"recursion_limit": max_steps})
    return state["messages"][-1].content
