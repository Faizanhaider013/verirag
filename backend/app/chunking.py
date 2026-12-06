"""Sliding-window text chunking with overlap.

Chunk size is expressed in tokens, approximated by whitespace-separated
word count (no tokenizer dependency needed at prototype scale — this stays
within ~20% of a real BPE tokenizer's count for English prose, which is
precise enough for a chunk-size knob).
"""

import re


def chunk_text(text: str, max_tokens: int = 500, overlap: int = 50) -> list[str]:
    text = re.sub(r"\s+", " ", text.strip())
    if not text:
        return []

    words = text.split(" ")
    if len(words) <= max_tokens:
        return [text]

    chunks = []
    step = max(1, max_tokens - overlap)
    start = 0
    while start < len(words):
        end = min(start + max_tokens, len(words))
        chunk = " ".join(words[start:end]).strip()
        if chunk:
            chunks.append(chunk)
        if end == len(words):
            break
        start += step
    return chunks
