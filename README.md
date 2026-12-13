# VidDownUPload

Windows desktop application for downloading, processing, and managing social-media video content.

## Requirements
- Windows 10/11
- Python 3.10+
- FFmpeg installed separately and available on PATH

## Setup
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python main.py
```

## Source layout
- `src/downloader/`: downloading and metadata retrieval
- `src/processor/`: video processing
- `src/ui/`: desktop interface
- `src/uploader/`: social platform integrations
- `src/api/`: local API routes
- `trend_sistemi/`: trend discovery modules
- `web/`: embedded web interface

## Security
Keep API keys, access tokens, cookies, and local credentials in a local `.env` file. Never commit secrets. Generated videos, local databases, build output, downloads, and runtime state are excluded from this repository.

Install dependencies with `pip install -r requirements.txt`.
