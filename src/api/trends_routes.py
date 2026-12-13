import datetime
import traceback
from flask import Blueprint, jsonify, Response

trends_bp = Blueprint('trends_api', __name__, url_prefix='/api/trends')


def _format_hashtags(results_list):
    """Converts [(hashtag, score), ...] or ['#hashtag', ...] into clean ['#tag1', '#tag2'] list."""
    formatted = []
    if not results_list:
        return formatted
    for item in results_list:
        if isinstance(item, (list, tuple)) and len(item) > 0:
            tag = str(item[0]).strip()
        else:
            tag = str(item).strip()
        if tag:
            if not tag.startswith("#"):
                tag = f"#{tag}"
            if tag not in formatted:
                formatted.append(tag)
    return formatted


@trends_bp.route('/instagram', methods=['GET'])
def get_instagram_trends_endpoint():
    """GET /api/trends/instagram -> returns Instagram trending hashtags."""
    try:
        from trend_sistemi.config import INSTAGRAM_ACCESS_TOKEN, INSTAGRAM_BUSINESS_ACCOUNT_ID
        if not INSTAGRAM_ACCESS_TOKEN or not INSTAGRAM_BUSINESS_ACCOUNT_ID:
            return jsonify({
                "success": False,
                "error": "INSTAGRAM_ACCESS_TOKEN veya INSTAGRAM_BUSINESS_ACCOUNT_ID tanımlı değil. Lütfen .env dosyasını doldurun."
            }), 503

        from trend_sistemi.instagram_trends import get_trending_hashtags
        raw_results = get_trending_hashtags(force=False)
        hashtags = _format_hashtags(raw_results)
        iso_now = datetime.datetime.now(datetime.timezone.utc).isoformat()

        return jsonify({
            "success": True,
            "instagram": hashtags,
            "fetched_at": iso_now
        }), 200
    except Exception as e:
        return jsonify({
            "success": False,
            "error": f"Instagram trendleri alınırken hata oluştu: {str(e)}"
        }), 503


@trends_bp.route('/youtube', methods=['GET'])
def get_youtube_trends_endpoint():
    """GET /api/trends/youtube -> returns YouTube trending hashtags."""
    try:
        from trend_sistemi.config import YOUTUBE_API_KEY
        if not YOUTUBE_API_KEY:
            return jsonify({
                "success": False,
                "error": "YOUTUBE_API_KEY tanımlı değil. Lütfen .env dosyasını doldurun."
            }), 503

        from trend_sistemi.youtube_trends import get_trending_hashtags
        raw_results = get_trending_hashtags()
        hashtags = _format_hashtags(raw_results)
        iso_now = datetime.datetime.now(datetime.timezone.utc).isoformat()

        return jsonify({
            "success": True,
            "youtube": hashtags,
            "fetched_at": iso_now
        }), 200
    except Exception as e:
        return jsonify({
            "success": False,
            "error": f"YouTube trendleri alınırken hata oluştu: {str(e)}"
        }), 503


@trends_bp.route('/all', methods=['GET'])
def get_all_trends_endpoint():
    """
    GET /api/trends/all -> returns both Instagram & YouTube trend results.
    Format:
    {
      "instagram": ["#etiket1", "#etiket2", ...],
      "youtube": ["#etiket1", "#etiket2", ...],
      "fetched_at": "<ISO 8601 timestamp>"
    }
    """
    iso_now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    ig_tags = []
    yt_tags = []

    # Instagram
    try:
        from trend_sistemi.config import INSTAGRAM_ACCESS_TOKEN, INSTAGRAM_BUSINESS_ACCOUNT_ID
        if INSTAGRAM_ACCESS_TOKEN and INSTAGRAM_BUSINESS_ACCOUNT_ID:
            from trend_sistemi.instagram_trends import get_trending_hashtags
            raw_ig = get_trending_hashtags(force=False)
            ig_tags = _format_hashtags(raw_ig)
    except Exception as e:
        print(f"[trends_bp] Instagram error: {e}")

    # YouTube
    try:
        from trend_sistemi.config import YOUTUBE_API_KEY
        if YOUTUBE_API_KEY:
            from trend_sistemi.youtube_trends import get_trending_hashtags
            raw_yt = get_trending_hashtags()
            yt_tags = _format_hashtags(raw_yt)
    except Exception as e:
        print(f"[trends_bp] YouTube error: {e}")

    return jsonify({
        "instagram": ig_tags,
        "youtube": yt_tags,
        "fetched_at": iso_now
    }), 200