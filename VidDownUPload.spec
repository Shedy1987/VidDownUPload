# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_all

import os
from pathlib import Path
BASE = Path(__file__).parent
datas = [(str(BASE / 'web'), 'web'), (str(BASE / 'assets'), 'assets'), (str(BASE / 'src'), 'src')]
binaries = [(str(BASE / 'ffmpeg.exe'), '.')] if os.path.exists(str(BASE / 'ffmpeg.exe')) else []
hiddenimports = ['yt_dlp', 'webview', 'webview.platforms.winforms', 'clr', 'requests', 'PIL', 'PIL.Image', 'PIL.ImageTk', 'imageio_ffmpeg']
tmp_ret = collect_all('yt_dlp')
datas += tmp_ret[0]; binaries += tmp_ret[1]; hiddenimports += tmp_ret[2]


a = Analysis(
    ['main.py'],
    pathex=[],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=['jedi', 'IPython', 'notebook', 'torch', 'torchvision', 'torchaudio', 'tensorflow', 'scipy', 'pandas', 'sklearn', 'transformers', 'matplotlib', 'h5py', 'soundfile', 'onnxruntime', 'sqlalchemy'],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='VidDownUPload',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=[str(BASE / 'assets' / 'icon.ico')],
)
coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name='VidDownUPload',
)