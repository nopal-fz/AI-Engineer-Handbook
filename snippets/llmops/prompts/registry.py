"""Prompt sebagai file berversi: setiap jawaban mencatat versi dan hash prompt yang dipakai."""

import hashlib
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Prompt:
    name: str
    version: str
    template: str

    @property
    def sha(self) -> str:
        return hashlib.sha256(self.template.encode()).hexdigest()[:10]

    def render(self, **values) -> str:
        return self.template.format(**values)


def load(directory: Path, name: str, version: str) -> Prompt:
    """Simpan di prompts/<name>/<version>.txt, review lewat pull request seperti kode biasa."""
    return Prompt(name, version, (directory / name / f"{version}.txt").read_text(encoding="utf-8"))


def log_record(prompt: Prompt, question: str, answer: str) -> dict:
    # Tanpa versi dan hash ini, jawaban lama tidak bisa dibandingkan setelah prompt berubah.
    return {"prompt": prompt.name, "version": prompt.version, "sha": prompt.sha, "question": question, "answer": answer}
