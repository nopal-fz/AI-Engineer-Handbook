"""Batas keamanan agent: daftar tool yang diizinkan, konfirmasi untuk aksi berisiko, dan anggaran langkah."""

from collections.abc import Callable

SAFE = {"cari_pedoman", "kalkulator"}  # boleh jalan otomatis
NEEDS_APPROVAL = {"kirim_email", "ubah_krs"}  # mengubah sesuatu di luar: tanya manusia dulu


def guarded_execute(call: dict, tools: dict[str, Callable], approve: Callable[[dict], bool]) -> str:
    name = call["name"]
    if name not in SAFE | NEEDS_APPROVAL:
        return f"ditolak: tool {name!r} tidak ada di daftar yang diizinkan"
    if name in NEEDS_APPROVAL and not approve(call):
        return f"ditolak: {name} butuh persetujuan pengguna"
    return str(tools[name](**call["arguments"]))


class Budget:
    """Hentikan agent saat langkah atau token melewati batas."""

    def __init__(self, max_steps: int = 8, max_tokens: int = 20_000):
        self.max_steps, self.max_tokens, self.steps, self.tokens = max_steps, max_tokens, 0, 0

    def spend(self, tokens: int) -> bool:
        self.steps += 1
        self.tokens += tokens
        return self.steps <= self.max_steps and self.tokens <= self.max_tokens
