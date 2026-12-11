"""Tracer minimal: setiap langkah jadi span dengan waktu mulai, durasi, atribut, dan induknya."""

import time
import uuid
from contextlib import contextmanager
from contextvars import ContextVar

_current: ContextVar[str | None] = ContextVar("span", default=None)
SPANS: list[dict] = []


@contextmanager
def span(name: str, **attributes):
    span_id, parent = uuid.uuid4().hex[:8], _current.get()
    record = {"id": span_id, "parent": parent, "name": name, "attributes": dict(attributes), "start": time.perf_counter()}
    token = _current.set(span_id)
    try:
        yield record["attributes"]  # kode di dalam span bisa menambah atribut, misalnya jumlah token
    except Exception as exc:
        record["error"] = repr(exc)
        raise
    finally:
        record["ms"] = round((time.perf_counter() - record["start"]) * 1000, 2)
        _current.reset(token)
        SPANS.append(record)


def answer(question: str, retrieve, generate) -> str:
    with span("rag", question=question):
        with span("retrieve") as attrs:
            chunks = retrieve(question)
            attrs["n_chunks"] = len(chunks)
        with span("generate") as attrs:
            text, tokens_in, tokens_out = generate(question, chunks)
            attrs.update(tokens_in=tokens_in, tokens_out=tokens_out)
        return text
