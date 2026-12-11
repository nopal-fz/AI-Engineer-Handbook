"""Tool calling di LangChain: @tool membuat skema, bind_tools memberi tahu model, tool_calls dijalankan."""

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from langchain_core.tools import tool


@tool
def sisa_semester(semester_sekarang: int, batas: int = 14) -> int:
    """Hitung sisa semester sampai batas masa studi."""
    return batas - semester_sekarang


TOOLS = {t.name: t for t in [sisa_semester]}


def ask(model: BaseChatModel, question: str) -> list:
    messages = [HumanMessage(question)]
    ai: AIMessage = model.bind_tools(list(TOOLS.values())).invoke(messages)
    messages.append(ai)
    for call in ai.tool_calls:  # [{"name", "args", "id"}]
        result = TOOLS[call["name"]].invoke(call["args"])
        messages.append(ToolMessage(content=str(result), tool_call_id=call["id"]))
    return messages
