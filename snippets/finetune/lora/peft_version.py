"""LoRA dengan PEFT: konfigurasi yang sama dengan rekaman di GitHub Actions (r=8, alpha=16, proyeksi attention)."""

from peft import LoraConfig, get_peft_model

CONFIG = LoraConfig(
    task_type="CAUSAL_LM",
    r=8,  # rank: makin besar, makin banyak yang bisa dipelajari, makin banyak parameter
    lora_alpha=16,  # skala update, efektifnya alpha / r
    lora_dropout=0.05,
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj"],
)


def wrap(model):
    peft_model = get_peft_model(model, CONFIG)
    trainable = sum(p.numel() for p in peft_model.parameters() if p.requires_grad)
    total = sum(p.numel() for p in peft_model.parameters())
    return peft_model, trainable, total
