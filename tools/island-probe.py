"""Reproduce the two-choice replay for the Neural Decompiler panel.

Run with torch, transformers and safetensors in an offline environment
that has the pinned model in its Hugging Face cache. Only the four
differences printed here go to the browser. No model ships with the site.
"""

import torch
from transformers import GPTNeoXForCausalLM

# screening/behavior-candidates/manifest-v1.json
# regular-plural-selection-holdout-coordinated-adjective-21, x_a and x_b
PROMPTS = torch.tensor([
    [45, 6736, 285, 38900, 8653, 581, 1355],  # Lena and Omar displayed one small
    [45, 6736, 285, 38900, 8653, 767, 1355],  # Lena and Omar displayed two small
])
ENDINGS = [8930, 17546]  # " island", " islands"
REVISION = "e93a9faa9c77e5d09219f6c868bfc7a1bd65593c"


@torch.inference_mode()
def replay():
    model = GPTNeoXForCausalLM.from_pretrained(
        "EleutherAI/pythia-70m-deduped",
        revision=REVISION,
        dtype=torch.float32,
        attn_implementation="eager",
        use_safetensors=True,
        local_files_only=True,
    ).eval()

    def compare():
        pair = model(PROMPTS, use_cache=False).logits[:, -1, ENDINGS]
        return (pair[:, 0] - pair[:, 1]).tolist()

    # Each row receives the other sentence's L03.H04 result at "small".
    # Change only its slice of the concatenation before the output projection.
    size = model.config.hidden_size // model.config.num_attention_heads
    head = slice(4 * size, 5 * size)

    def swap(_module, inputs):
        features = inputs[0].clone()
        features[:, -1, head] = inputs[0].flip(0)[:, -1, head]
        return (features,)

    print("original", compare())
    projection = model.gpt_neox.layers[3].attention.dense
    handle = projection.register_forward_pre_hook(swap)
    try:
        print("swapped", compare())
    finally:
        handle.remove()


if __name__ == "__main__":
    replay()
