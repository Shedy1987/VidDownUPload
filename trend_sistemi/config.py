# config.py
# Tüm anahtarlar ve ayarlar burada tutulur. Gerçek değerleri .env dosyasına
# koyup buradan os.environ ile okumanı öneririm (bu dosyada örnek amaçlı düz yazıldı).

import os
import json
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

def _get_config_val(env_key: str, fallback_json_key: str) -> str:
    val = os.environ.get(env_key, "").strip()
    if val:
        return val
    try:
        user_data = Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData" / "Local")) / "VidDownUPload" / "config_keys.json"
        for kf in [user_data, Path("config_keys.json")]:
            if kf.exists():
                with open(kf, "r", encoding="utf-8") as f:
                    d = json.load(f)
                    if d.get(fallback_json_key):
                        return str(d[fallback_json_key]).strip()
    except Exception:
        pass
    return ""

# --- YouTube Data API ---
YOUTUBE_API_KEY = _get_config_val("YOUTUBE_API_KEY", "youtube_api_key")
YOUTUBE_REGION_CODE = "TR"
YOUTUBE_CATEGORY_IDS = ["23", "24"]

# --- Instagram Graph API (Business/Creator hesap üzerinden) ---
INSTAGRAM_ACCESS_TOKEN = _get_config_val("INSTAGRAM_ACCESS_TOKEN", "instagram_access_token")
INSTAGRAM_BUSINESS_ACCOUNT_ID = _get_config_val("INSTAGRAM_BUSINESS_ACCOUNT_ID", "instagram_account_id")

# Seed & expand mantığı: buraya birkaç başlangıç etiketi veriyorsun,
# sistem bunların en çok etkileşim alan gönderilerinde geçen DİĞER etiketleri
# tarayıp genişletiyor. Bunlar sabit "sonuç listesi" değil, sadece başlangıç noktası.
INSTAGRAM_SEED_HASHTAGS = ["komedi", "eğlence", "gülme", "mizah"]

# Instagram API kısıtı: bir IG User ID, 7 günde en fazla 30 FARKLI hashtag sorgulayabilir.
# Bu yüzden seed listesini küçük ve stratejik tutmak gerekiyor.

# Bu kısıtı güvenli tarafta aşmamak için çekim sıklığını sınırlıyoruz.
# 4 seed hashtag x (7 gün / 2 gün) ~ 14 sorgu/hafta -> 30 limitinin altında kalır.
INSTAGRAM_FETCH_INTERVAL_HOURS = 48

# Son çekim zamanının tutulduğu dosya (uygulama yeniden kurulsa/başlatılsa bile
# bu dosya SİLİNMEDİĞİ sürece "vakti gelmeden tekrar çekme" koruması çalışır).
INSTAGRAM_STATE_FILE = "state/instagram_last_fetch.json"

# Her başarılı çekimin tarih-saat damgalı kaydedildiği klasör.
INSTAGRAM_RECORDS_DIR = "records/instagram"

# --- Kategori filtresi ---
CATEGORY_NAME = "Eğlence / Komedi"

# Sınıflandırıcının "bu yöne yakın" diye bakacağı referans cümleler.
# Bunlar sabit hashtag listesi DEĞİL; sadece anlam karşılaştırması için örnek metin seti.
CATEGORY_REFERENCE_TEXTS = [
    "komik anlar gülme kahkaha mizah şaka eğlenceli video",
    "stand up komedi skeç parodi absürt şaka",
    "viral eğlenceli içerik güldüren video sosyal medya trendi",
    "eğlence programı şov performans komik replik",
]

# Bu kelimeler geçen içerikler otomatik elenir (savaş, siyaset, müzik-only vb.)
CATEGORY_EXCLUDE_HINTS = [
    "savaş", "asker", "silah", "siyaset", "seçim", "deprem", "afet",
    "müzik klibi", "konser bileti",
]

MIN_CATEGORY_SCORE = 0.12  # 0-1 arası, eşik düşürülüp yükseltilebilir
TOP_N_RESULTS = 15