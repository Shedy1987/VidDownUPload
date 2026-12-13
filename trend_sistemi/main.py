# main.py
# İki platformu bağımsız çalıştırıp, istenen formatta ekrana basar:
# Instagram : #etiket1 #etiket2 ...
# Youtube   : #etiket1 #etiket2 ...

from config import CATEGORY_NAME

def run():
    print(f"Kategori filtresi: {CATEGORY_NAME}\n")

    try:
        from instagram_trends import get_trending_hashtags as get_ig
        ig_results = get_ig()
    except Exception as e:
        ig_results = []
        print(f"[Instagram modülü hata]: {e}\n")

    try:
        from youtube_trends import get_trending_hashtags as get_yt
        yt_results = get_yt()
    except Exception as e:
        yt_results = []
        print(f"[YouTube modülü hata]: {e}\n")

    ig_line = " ".join(h for h, _ in ig_results) if ig_results else "(veri alınamadı)"
    yt_line = " ".join(h for h, _ in yt_results) if yt_results else "(veri alınamadı)"

    print(f"Instagram : {ig_line}")
    print(f"Youtube   : {yt_line}")


if __name__ == "__main__":
    run()