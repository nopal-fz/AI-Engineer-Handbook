"""Server MCP yang membuka tool pencarian pedoman dan kalkulator ke klien MCP mana pun (IDE, chat app, agen)."""

from mcp.server.mcpserver import MCPServer

CHUNKS = {
    "D. Beban dan Masa Studi": "Masa studi jenjang S-1 di UNESA maksimal 14 semester.",
    "H. Status Cuti Akademik": "Cuti akademik paling banyak 2 semester dan tidak diberikan pada semester 1.",
}

server = MCPServer("pedoman-unesa")


@server.tool()
def cari_pedoman(kueri: str) -> str:
    """Cari bagian Pedoman Akademik UNESA yang memuat kata dalam kueri."""
    words = set(kueri.lower().split())
    hits = [f"[{s}] {t}" for s, t in CHUNKS.items() if words & set(t.lower().split())]
    return "\n".join(hits) or "Tidak ditemukan."


@server.tool()
def kalkulator(a: float, b: float, operasi: str) -> float:
    """Operasi: tambah, kurang, kali, bagi."""
    return {"tambah": a + b, "kurang": a - b, "kali": a * b, "bagi": a / b}[operasi]


if __name__ == "__main__":
    server.run()  # stdio: daftarkan perintah ini di konfigurasi klien MCP
