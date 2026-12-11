"""Tool di LlamaIndex: FunctionTool membuat skema dari fungsi dan bisa dipanggil langsung."""

from llama_index.core.tools import FunctionTool


def sisa_semester(semester_sekarang: int, batas: int = 14) -> int:
    """Hitung sisa semester sampai batas masa studi."""
    return batas - semester_sekarang


tool = FunctionTool.from_defaults(fn=sisa_semester)


def openai_schema() -> dict:
    return tool.metadata.to_openai_tool()  # format yang dikirim ke model yang mendukung function calling


def run(arguments: dict) -> str:
    return str(tool.call(**arguments))
