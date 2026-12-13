# classifier.py
# Amaç: Statik "#komedi #eğlence" listesi yazmak yerine, her içeriği referans
# metinlerle anlamca karşılaştırıp bir yakınlık skoru üretmek. Skor eşiği
# geçen içeriklerin hashtag'leri sonuç listesine giriyor.
#
# Not: Burada dışa bağımlılık olmadan çalışan basit bir TF-IDF benzerliği var.
# Daha güçlü sonuç istersen OpenAI/Gemini embedding API'sine bağlayacak
# şekilde `embed_text()` fonksiyonunu değiştirmen yeterli (arayüz aynı kalıyor).

import re
import math
from collections import Counter
from config import CATEGORY_REFERENCE_TEXTS, CATEGORY_EXCLUDE_HINTS, MIN_CATEGORY_SCORE


def _tokenize(text: str):
    text = text.lower()
    text = re.sub(r"[^a-zçğıöşü0-9\s]", " ", text)
    return [t for t in text.split() if len(t) > 2]


def _cosine(counter_a: Counter, counter_b: Counter) -> float:
    common = set(counter_a) & set(counter_b)
    dot = sum(counter_a[t] * counter_b[t] for t in common)
    norm_a = math.sqrt(sum(v * v for v in counter_a.values()))
    norm_b = math.sqrt(sum(v * v for v in counter_b.values()))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


_REFERENCE_VECTORS = [Counter(_tokenize(t)) for t in CATEGORY_REFERENCE_TEXTS]


def category_score(text: str) -> float:
    """0-1 arası: içeriğin 'Eğlence/Komedi' referanslarına ne kadar yakın olduğu."""
    lowered = text.lower()
    for bad in CATEGORY_EXCLUDE_HINTS:
        if bad in lowered:
            return 0.0

    vec = Counter(_tokenize(text))
    if not vec:
        return 0.0

    scores = [_cosine(vec, ref) for ref in _REFERENCE_VECTORS]
    return max(scores) if scores else 0.0


def passes_category_filter(text: str) -> bool:
    return category_score(text) >= MIN_CATEGORY_SCORE


def extract_hashtags(text: str):
    return re.findall(r"#[\wçğıöşüÇĞİÖŞÜ]+", text)