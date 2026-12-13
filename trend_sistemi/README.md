# Trend Etiket Sistemi (Eğlence / Komedi)

Instagram ve YouTube için ayrı ayrı, kategoriye göre filtrelenmiş güncel hashtag
listesi üreten sistem.

## Kurulum

```bash
pip install requests
```

Ortam değişkenlerini ayarla:

```bash
export YOUTUBE_API_KEY="senin_youtube_api_anahtarın"
export INSTAGRAM_ACCESS_TOKEN="senin_instagram_access_tokenın"
export INSTAGRAM_BUSINESS_ACCOUNT_ID="senin_ig_business_account_idn"
```

## Çalıştırma

```bash
python main.py
```

Çıktı:
```
Instagram : #komedi #gülme ...
Youtube   : #komedi #eğlence ...
```

## Nasıl çalışıyor?

- **YouTube (`youtube_trends.py`)**: YouTube'un resmi "o anki en popüler videolar"
  listesini (Komedi + Eğlence kategorileri, Türkiye bölgesi) çeker. Bu tamamen
  gerçek zamanlı ve resmi veridir, ekstra izin gerekmez — sadece ücretsiz bir
  API anahtarı.

- **Instagram (`instagram_trends.py`)**: Instagram'ın resmi API'sinde "trend
  hashtag listesi" diye bir uç nokta YOK. Bunun yerine "seed & expand" (tohum
  & genişletme) yapıyoruz: `config.py` içindeki birkaç başlangıç etiketinin
  (`INSTAGRAM_SEED_HASHTAGS`) en çok etkileşim alan gönderilerini çekip, o
  gönderilerde birlikte geçen diğer etiketleri topluyoruz. Bu, gerçek gönderi
  verisinden hashtag genişletmesi yapar ama Instagram'ın "gerçek trend
  algoritmasının" birebir aynısı değildir — çünkü Instagram bunu kimseyle
  paylaşmıyor.

- **Kategori filtresi (`classifier.py`)**: Statik "#komedi #eğlence" listesi
  yazmak yerine, her içeriği "Eğlence/Komedi" referans metinleriyle anlamca
  karşılaştırıp bir skor üretiyor. Skor eşiği geçenler listeye giriyor, savaş/
  siyaset gibi kelimeler geçenler otomatik eleniyor. `config.py` içindeki
  `CATEGORY_REFERENCE_TEXTS` ve `MIN_CATEGORY_SCORE` ile ayarlanabilir.

## Instagram tarafında bilmen gerekenler

1. Instagram hesabının **Business veya Creator** hesabına çevrilmiş ve bir
   **Facebook Sayfasına bağlanmış** olması gerekiyor.
2. [Meta for Developers](https://developers.facebook.com/) üzerinde bir app
   oluşturup `instagram_basic` ve `pages_show_list` izinlerini alman gerekiyor.
3. **Kota kısıtı**: Bir Instagram Business hesabı, 7 günde en fazla **30 farklı
   hashtag** sorgulayabiliyor. Bu yüzden `INSTAGRAM_SEED_HASHTAGS` listesini
   küçük ve stratejik tutmalısın (örn. haftada 4-5 seed, kalanı YouTube'dan
   gelen trend kelimelerle senkronize edebiliriz).
4. Eğer bu kısıtları aşıp gerçek "trend keşfi" istiyorsan, tek gerçekçi yol
   ücretli bir 3. parti trend-analitik servisine (Analisa.io, RiteTag,
   HypeAuditor vb.) abone olup onun API'sine bağlanan bir connector eklemek —
   bunu istersen aynı arayüze (`get_trending_hashtags()`) uyacak şekilde ayrı
   bir modül olarak ekleyebiliriz.

## Instagram çekim sıklığı ve kayıt sistemi (mükerrer çekim koruması)

`scheduler.py` şunu sağlıyor:

- **2 günde 1 çekim**: `config.py` içindeki `INSTAGRAM_FETCH_INTERVAL_HOURS = 48`
  değeri, Instagram API'sinden en fazla 48 saatte bir yeni veri çekilmesini
  sağlar (7 günde 30 hashtag limitinin güvenli tarafında kalmak için).
- **Tarih-saat damgalı kayıt**: Her başarılı çekim, `records/instagram/`
  klasörüne `instagram_YYYYMMDD_HHMMSS.json` adıyla, çekilen tüm etiketlerle
  birlikte kaydedilir. Geçmiş çekimleri buradan inceleyebilirsin.
- **Mükerrer çekim engeli**: Son çekim zamanı `state/instagram_last_fetch.json`
  dosyasında tutulur. `get_trending_hashtags()` çağrıldığında önce bu dosyaya
  bakar; 48 saat dolmamışsa API'ye HİÇ istek atmaz, `records/instagram/`
  klasöründeki en son kaydı okuyup onu döner.
- **Yeniden kurulumlarda tekrar çekmeme**: Bu koruma `state/` ve `records/`
  klasörlerinin var olmasına bağlı. **Bu iki klasörü projeyle birlikte kalıcı
  bir yerde tut, silme veya sıfırlama** — silinirse sistem "hiç çekim
  yapılmamış" sanıp yeniden en baştan sayar. Sunucu taşırken/deploy ederken bu
  klasörleri de kopyalamayı unutma.
- **Zorla yeni çekim**: Gerekirse `get_trending_hashtags(force=True)` ile süre
  beklenmeden manuel çekim tetiklenebilir (dikkatli kullan, kotayı hızlı
  tüketir).

## Otomatik/anlık çalıştırma

Bunu bir cron job / scheduled task olarak (örn. her 30 dakikada bir) çalıştırıp
sonuçları bir dosyaya veya veritabanına yazdırarak "anlık güncellenen" bir
sisteme çevirebiliriz. İstersen bir sonraki adımda bunu kurarız.