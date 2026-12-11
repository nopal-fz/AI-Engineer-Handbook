"""Memori percakapan: jendela geser dan ringkasan, supaya riwayat panjang tetap muat di konteks."""

from collections.abc import Callable


def sliding_window(messages: list[dict], keep: int) -> list[dict]:
    """Simpan system prompt dan `keep` pesan terakhir. Murah, tapi fakta di awal percakapan hilang."""
    system = [m for m in messages if m["role"] == "system"]
    rest = [m for m in messages if m["role"] != "system"]
    return system + rest[-keep:]


def summarize_old(messages: list[dict], keep: int, llm: Callable[[str], str]) -> list[dict]:
    """Pesan lama diringkas jadi satu pesan; `keep` pesan terakhir tetap utuh."""
    system = [m for m in messages if m["role"] == "system"]
    rest = [m for m in messages if m["role"] != "system"]
    old, recent = rest[:-keep], rest[-keep:]
    if not old:
        return messages
    text = "\n".join(f"{m['role']}: {m['content']}" for m in old)
    summary = llm(f"Ringkas percakapan ini, simpan fakta penting tentang pengguna:\n{text}")
    return system + [{"role": "system", "content": f"Ringkasan percakapan sebelumnya: {summary}"}] + recent
