"""Pipeline yang sama dengan OpenTelemetry. Exporter-nya bisa diganti ke Langfuse, Phoenix, Jaeger, dan lainnya."""

from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

exporter = InMemorySpanExporter()  # di production: OTLPSpanExporter ke backend observability
provider = TracerProvider()
provider.add_span_processor(SimpleSpanProcessor(exporter))
tracer = provider.get_tracer("handbook.rag")


def answer(question: str, retrieve, generate) -> str:
    with tracer.start_as_current_span("rag") as root:
        root.set_attribute("input.question", question)
        with tracer.start_as_current_span("retrieve") as s:
            chunks = retrieve(question)
            s.set_attribute("retrieval.n_chunks", len(chunks))
        with tracer.start_as_current_span("generate") as s:
            text, tokens_in, tokens_out = generate(question, chunks)
            # Nama atribut mengikuti GenAI semantic conventions OpenTelemetry.
            s.set_attribute("gen_ai.usage.input_tokens", tokens_in)
            s.set_attribute("gen_ai.usage.output_tokens", tokens_out)
        return text
