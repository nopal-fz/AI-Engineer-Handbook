"""LoRA dari nol dengan numpy: bobot asli dibekukan, yang dilatih hanya dua matriks kecil A dan B."""

import numpy as np


class LoRALinear:
    def __init__(self, weight: np.ndarray, r: int, alpha: float, seed: int = 0):
        out_dim, in_dim = weight.shape
        rng = np.random.default_rng(seed)
        self.W = weight  # beku, tidak pernah diubah
        self.A = rng.normal(0, 1 / np.sqrt(r), size=(r, in_dim))  # acak kecil
        self.B = np.zeros((out_dim, r))  # nol, jadi di awal model persis sama dengan model asli
        self.scale = alpha / r

    def __call__(self, x: np.ndarray) -> np.ndarray:
        return x @ self.W.T + self.scale * (x @ self.A.T @ self.B.T)

    def trainable(self) -> int:
        return self.A.size + self.B.size

    def merged(self) -> np.ndarray:
        """Setelah training, B @ A bisa digabung ke W: inferensi tanpa latensi tambahan."""
        return self.W + self.scale * self.B @ self.A
