"""Generation di LangChain dengan output terstruktur: jawaban, nomor sumber, dan apakah jawabannya ditemukan."""

from langchain_core.language_models import BaseLanguageModel
from langchain_core.output_parsers import PydanticOutputParser
from langchain_core.prompts import PromptTemplate
from langchain_core.runnables import Runnable
from pydantic import BaseModel, Field


class Answer(BaseModel):
    found: bool = Field(description="false jika jawabannya tidak ada di konteks")
    answer: str = Field(description="jawaban singkat, atau 'Tidak ditemukan di pedoman.'")
    sources: list[int] = Field(default_factory=list, description="nomor sumber yang dipakai, misalnya [1, 3]")


parser = PydanticOutputParser(pydantic_object=Answer)

PROMPT = PromptTemplate.from_template(
    "Jawab hanya berdasarkan konteks bernomor di bawah.\n{format_instructions}\n\n"
    "Konteks:\n{context}\n\nPertanyaan: {question}",
    partial_variables={"format_instructions": parser.get_format_instructions()},
)


def build_chain(llm: BaseLanguageModel) -> Runnable:
    # Model chat yang mendukung tool calling bisa memakai llm.with_structured_output(Answer) sebagai gantinya.
    return PROMPT | llm | parser
