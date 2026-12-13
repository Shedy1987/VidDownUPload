# scheduler.py
# "Vakti gelmeden tekrar çekme" ve "her çekimi tarih-saat damgalı kaydetme"
# mantığını platform-bağımsız (Instagram, YouTube, ileride başka platform)
# çalışacak şekilde tek yerde topluyoruz.
#
# ÖNEMLİ: state/ ve records/ klasörleri kalıcı bir yerde durmalı. Uygulamayı
# yeniden kurarken ya da sunucuyu değiştirirken bu klasörleri SİLME/taşımayı
# unutma — silinirse sistem "hiç çekmemiş" sanıp limiti tekrar sıfırdan sayar.

import json
import os
from datetime import datetime, timezone, timedelta
from pathlib import Path

BASE_DIR = Path(__file__).parent


def _full_path(rel_path: str) -> Path:
    p = BASE_DIR / rel_path
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def is_fetch_due(state_file: str, interval_hours: int) -> bool:
    """Son çekimin üzerinden yeterli süre geçmiş mi? Hiç çekim yapılmamışsa True döner."""
    path = _full_path(state_file)
    if not path.exists():
        return True

    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        last_fetch = datetime.fromisoformat(data["last_fetch_utc"])
    except (json.JSONDecodeError, KeyError, ValueError):
        return True

    return datetime.now(timezone.utc) >= last_fetch + timedelta(hours=interval_hours)


def mark_fetch_done(state_file: str):
    path = _full_path(state_file)
    path.write_text(
        json.dumps({"last_fetch_utc": datetime.now(timezone.utc).isoformat()}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def next_allowed_fetch_time(state_file: str, interval_hours: int):
    path = _full_path(state_file)
    if not path.exists():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        last_fetch = datetime.fromisoformat(data["last_fetch_utc"])
        return last_fetch + timedelta(hours=interval_hours)
    except (json.JSONDecodeError, KeyError, ValueError):
        return None


def save_record(records_dir: str, platform: str, results: list):
    """Çekilen sonuçları tarih-saat damgalı bir JSON dosyasına yazar."""
    dir_path = BASE_DIR / records_dir
    dir_path.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc)
    filename = now.strftime(f"{platform}_%Y%m%d_%H%M%S.json")
    file_path = dir_path / filename

    payload = {
        "platform": platform,
        "fetched_at_utc": now.isoformat(),
        "hashtags": [{"tag": tag, "score": score} for tag, score in results],
    }
    file_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return file_path


def load_latest_record(records_dir: str):
    """En son kaydedilen çekim dosyasını okur (yeni çekim vakti gelmemişse bu kullanılır)."""
    dir_path = BASE_DIR / records_dir
    if not dir_path.exists():
        return None
    files = sorted(dir_path.glob("*.json"), reverse=True)
    if not files:
        return None

    data = json.loads(files[0].read_text(encoding="utf-8"))
    results = [(item["tag"], item["score"]) for item in data.get("hashtags", [])]
    return {"file": files[0].name, "fetched_at_utc": data.get("fetched_at_utc"), "results": results}

[executed on device: DESKTOP-7E728CB (e297e8e5-d6f6-49bb-980c-0b276f638ff6)]