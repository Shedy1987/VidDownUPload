# youtube_trends.py
# YouTube Data API v3 üzerinden o anki (region bazlı) trend videoları çekip
# başlık/açıklama/etiketlerden hashtag çıkarır ve kategori filtresinden geçirir.
# Bu veri GERÇEK ve GÜNCELdir (YouTube'un kendi "mostPopular" listesi).

import requests
from collections import Counter
from config import YOUTUBE_API_KEY, YOUTUBE_REGION_CODE, YOUTUBE_CATEGORY_IDS, TOP_N_RESULTS
from classifier import category_score, passes_category_filter, extract_hashtags

API_URL = "https://www.googleapis.com/youtube/v3/videos"


def fetch_trending_videos(category_id: str, max_results: int = 50):
    if not YOUTUBE_API_KEY:
        raise RuntimeError("YOUTUBE_API_KEY tanımlı değil. config.py / ortam değişkenini ayarla.")

    params = {
        "part": "snippet",
        "chart": "mostPopular",
        "regionCode": YOUTUBE_REGION_CODE,
        "videoCategoryId": category_id,
        "maxResults": max_results,
        "key": YOUTUBE_API_KEY,
    }
    resp = requests.get(API_URL, params=params, timeout=15)
    resp.raise_for_status()
    return resp.json().get("items", [])


def get_trending_hashtags():
    """Tüm ilgili kategorilerden trend videoları toplar, hashtag frekansı çıkarır,
    kategori filtresinden geçirip en çok geçenleri döner."""
    counter = Counter()

    for cat_id in YOUTUBE_CATEGORY_IDS:
        try:
            videos = fetch_trending_videos(cat_id)
        except Exception as e:
            print(f"[YouTube] kategori {cat_id} çekilemedi: {e}")
            continue

        for video in videos:
            snippet = video.get("snippet", {})
            title = snippet.get("title", "")
            description = snippet.get("description", "")
            tags = snippet.get("tags", []) or []

            full_text = f"{title} {description} {' '.join(tags)}"
            if not passes_category_filter(full_text):
                continue

            found = extract_hashtags(full_text)
            # description/title'da hashtag yoksa, ham etiketleri de #'siz hashtag gibi say
            if not found:
                found = [f"#{t.replace(' ', '')}" for t in tags[:5]]

            for h in found:
                counter[h.lower()] += 1

    return counter.most_common(TOP_N_RESULTS)


if __name__ == "__main__":
    results = get_trending_hashtags()
    print("YouTube :", " ".join(h for h, _ in results) if results else "(sonuç yok)")