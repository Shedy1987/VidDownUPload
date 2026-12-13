# instagram_trends.py
# Instagram'da resmi bir "trend hashtag" API'si YOK. Bu yüzden "seed & expand"
# yöntemini kullanıyoruz: birkaç başlangıç (seed) etiketi veriyoruz, sistem bu
# etiketlerin en çok etkileşim alan gönderilerini (top_media) çekip, o
# gönderilerin caption'larında geçen DİĞER etiketleri topluyor. Böylece sabit
# liste yazmadan, gerçek gönderi verisinden hashtag genişletmesi yapılıyor.
#
# GEREKSİNİMLER:
# - Facebook Sayfasına bağlı Instagram Business/Creator hesabı
# - Meta for Developers'ta instagram_basic + pages_show_list izinli bir app
# - O app'ten alınmış geçerli access token
# - KISIT: Bir IG User ID, 7 günde en fazla 30 farklı hashtag sorgulayabilir.
#   Bu yüzden INSTAGRAM_SEED_HASHTAGS listesini küçük tutmalısın.

import requests
from collections import Counter
from config import (
    INSTAGRAM_ACCESS_TOKEN,
    INSTAGRAM_BUSINESS_ACCOUNT_ID,
    INSTAGRAM_SEED_HASHTAGS,
    INSTAGRAM_FETCH_INTERVAL_HOURS,
    INSTAGRAM_STATE_FILE,
    INSTAGRAM_RECORDS_DIR,
    TOP_N_RESULTS,
)
from classifier import passes_category_filter, extract_hashtags
from scheduler import is_fetch_due, mark_fetch_done, save_record, load_latest_record, next_allowed_fetch_time

GRAPH_URL = "https://graph.facebook.com/v19.0"


def _get_hashtag_id(hashtag_name: str):
    params = {
        "user_id": INSTAGRAM_BUSINESS_ACCOUNT_ID,
        "q": hashtag_name,
        "access_token": INSTAGRAM_ACCESS_TOKEN,
    }
    resp = requests.get(f"{GRAPH_URL}/ig_hashtag_search", params=params, timeout=15)
    resp.raise_for_status()
    data = resp.json().get("data", [])
    return data[0]["id"] if data else None


def _get_top_media_captions(hashtag_id: str, limit: int = 25):
    params = {
        "user_id": INSTAGRAM_BUSINESS_ACCOUNT_ID,
        "fields": "caption,like_count,comments_count",
        "access_token": INSTAGRAM_ACCESS_TOKEN,
        "limit": limit,
    }
    resp = requests.get(f"{GRAPH_URL}/{hashtag_id}/top_media", params=params, timeout=15)
    resp.raise_for_status()
    return resp.json().get("data", [])


def _fetch_fresh_from_api():
    if not INSTAGRAM_ACCESS_TOKEN or not INSTAGRAM_BUSINESS_ACCOUNT_ID:
        raise RuntimeError(
            "INSTAGRAM_ACCESS_TOKEN / INSTAGRAM_BUSINESS_ACCOUNT_ID tanımlı değil. "
            "Kurulum için README.md'ye bak."
        )

    counter = Counter()

    for seed in INSTAGRAM_SEED_HASHTAGS:
        try:
            hashtag_id = _get_hashtag_id(seed)
            if not hashtag_id:
                continue
            media_items = _get_top_media_captions(hashtag_id)
        except Exception as e:
            print(f"[Instagram] '{seed}' işlenemedi: {e}")
            continue

        for item in media_items:
            caption = item.get("caption", "") or ""
            # En çok etkileşim alan (beğeni+yorum yüksek) gönderiler daha güvenilir sinyaldir
            weight = 1 + (item.get("like_count", 0) // 500)

            if not passes_category_filter(caption):
                continue

            for h in extract_hashtags(caption):
                counter[h.lower()] += weight

    return counter.most_common(TOP_N_RESULTS)


def get_trending_hashtags(force: bool = False):
    """Instagram'ın 7 günde 30 hashtag sorgu kısıtını aşmamak için varsayılan
    olarak INSTAGRAM_FETCH_INTERVAL_HOURS (48 saat) dolmadan yeni API çağrısı
    yapmaz; bunun yerine en son kaydedilen sonucu diskten okur. force=True
    verilirse süre beklenmeden zorla yeni çekim yapılır."""

    if not force and not is_fetch_due(INSTAGRAM_STATE_FILE, INSTAGRAM_FETCH_INTERVAL_HOURS):
        cached = load_latest_record(INSTAGRAM_RECORDS_DIR)
        if cached:
            next_time = next_allowed_fetch_time(INSTAGRAM_STATE_FILE, INSTAGRAM_FETCH_INTERVAL_HOURS)
            print(
                f"[Instagram] Henüz çekim vakti gelmedi -> kayıtlı sonuç kullanılıyor "
                f"(kaynak: {cached['file']}, sıradaki çekim: {next_time})"
            )
            return cached["results"]
        # Kayıt dosyası hiç yoksa (ilk çalıştırma) çekime devam et.

    results = _fetch_fresh_from_api()
    save_record(INSTAGRAM_RECORDS_DIR, "instagram", results)
    mark_fetch_done(INSTAGRAM_STATE_FILE)
    return results


if __name__ == "__main__":
    results = get_trending_hashtags()
    print("Instagram :", " ".join(h for h, _ in results) if results else "(sonuç yok)")

[executed on device: DESKTOP-7E728CB (e297e8e5-d6f6-49bb-980c-0b276f638ff6)]