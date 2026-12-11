"""Tool calling tanpa framework: skema JSON dari fungsi Python, validasi argumen, lalu jalankan."""

import inspect
import json
from collections.abc import Callable

TYPES = {str: "string", int: "integer", float: "number", bool: "boolean"}
REGISTRY: dict[str, Callable] = {}


def tool(fn: Callable) -> Callable:
    """Daftarkan fungsi sebagai tool. Docstring jadi deskripsi; anotasi tipe jadi skema."""
    REGISTRY[fn.__name__] = fn
    return fn


def schema(fn: Callable) -> dict:
    params = inspect.signature(fn).parameters
    return {
        "type": "function",
        "function": {
            "name": fn.__name__,
            "description": inspect.getdoc(fn) or "",
            "parameters": {
                "type": "object",
                "properties": {n: {"type": TYPES[p.annotation]} for n, p in params.items()},
                "required": [n for n, p in params.items() if p.default is inspect.Parameter.empty],
            },
        },
    }


def validate(fn: Callable, args: dict) -> list[str]:
    """Kesalahan yang sering dibuat model: argumen hilang, nama salah, tipe salah."""
    s = schema(fn)["function"]["parameters"]
    errors = [f"argumen wajib '{r}' tidak ada" for r in s["required"] if r not in args]
    errors += [f"argumen '{k}' tidak dikenal" for k in args if k not in s["properties"]]
    for k, v in args.items():
        want = s["properties"].get(k, {}).get("type")
        if want and TYPES.get(type(v)) != want and not (want == "number" and isinstance(v, int)):
            errors.append(f"argumen '{k}' harus {want}")
    return errors


def execute(call: dict) -> str:
    """call = {"name": ..., "arguments": {...}} dari model. Kesalahan dikembalikan sebagai teks untuk model."""
    fn = REGISTRY.get(call.get("name", ""))
    if fn is None:
        return f"error: tool '{call.get('name')}' tidak ada"
    args = call.get("arguments") or {}
    if isinstance(args, str):
        args = json.loads(args)
    if errors := validate(fn, args):
        return "error: " + "; ".join(errors)
    return str(fn(**args))


@tool
def sisa_semester(semester_sekarang: int, batas: int = 14) -> int:
    """Hitung sisa semester sampai batas masa studi."""
    return batas - semester_sekarang
