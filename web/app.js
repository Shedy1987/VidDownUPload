/**
 * VidDownUPload v2.0 — Main Application Controller
 * Handles: tabs, terminal log, video grids, studio canvas, upload flow
 */

// ────────────────────────────────────────────────────────────
// STATE
// ────────────────────────────────────────────────────────────

const State = {
  currentTab: 'download',
  downloadedVideos: [],
  processedVideos: [],
  currentStudioPath: null,
  uploadTargetPath: null,
  profileScanItems: [],
  logoRelX: 0.78,
  logoRelY: 0.88,
  blurRelX: 0.65,
  blurRelY: 0.88,
  quality: 'Yüksek Kalite (Varsayılan)',
  eqAnimId: null,
  eqRunning: false,
  logCollapsed: false,
  previewLogoBitmap: null,
  logoDragging: false,
  blurDragging: false,
  updateDownloadUrl: ''
};

// ────────────────────────────────────────────────────────────
// INIT
// ────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  initEqualizer();
  initPreviewCanvas();
  setupPreviewDrag();

  // Wait for pywebview API to be ready
  const waitForApi = () => {
    if (window.pywebview && window.pywebview.api) {
      onApiReady();
    } else {
      setTimeout(waitForApi, 100);
    }
  };
  waitForApi();
});

function onApiReady() {
  appendLog('VidDownUPload v2.0 başlatıldı. Hazır.', 'success');

  // Load app version
  window.pywebview.api.get_app_info().then(info => {
    if (info && info.version) {
      document.getElementById('appVersion').textContent = 'v' + info.version;
      document.getElementById('settingsVersion').textContent = 'v' + info.version;
    }
  });

  // Load video grids
  refreshDownloads();
  refreshStudioGrid();
  refreshQueueGrid();
  loadApiKeys();
}

// ────────────────────────────────────────────────────────────
// TABS
// ────────────────────────────────────────────────────────────

function switchTab(name) {
  // Deactivate all
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));

  // Activate target
  document.getElementById('tab-' + name).classList.add('active');
  document.getElementById('panel-' + name).classList.add('active');
  State.currentTab = name;

  if (name === 'studio') refreshStudioGrid();
  if (name === 'queue')  refreshQueueGrid();
  if (name === 'api')    refreshApiKeysUI();
}

// ────────────────────────────────────────────────────────────
// TERMINAL LOG
// ────────────────────────────────────────────────────────────

window.appendLog = function(message, type = 'info') {
  const out = document.getElementById('terminalOutput');
  if (!out) return;

  const line = document.createElement('div');
  line.className = 'log-line log-' + type;
  const ts = new Date().toLocaleTimeString('tr-TR');
  line.textContent = '[' + ts + '] ' + message;
  out.appendChild(line);
  out.scrollTop = out.scrollHeight;

  // Also kick the equalizer
  eqKick();
};

function clearLog() {
  const out = document.getElementById('terminalOutput');
  if (out) out.innerHTML = '';
}

function toggleLog() {
  const out = document.getElementById('terminalOutput');
  const btn = document.getElementById('btnToggleLog');
  State.logCollapsed = !State.logCollapsed;
  if (State.logCollapsed) {
    out.classList.add('collapsed');
    btn.textContent = '▲ Göster';
  } else {
    out.classList.remove('collapsed');
    btn.textContent = '▼ Gizle';
  }
}

// ────────────────────────────────────────────────────────────
// EQUALIZER ANIMATION
// ────────────────────────────────────────────────────────────

function initEqualizer() {
  const container = document.getElementById('equalizer');
  if (!container) return;
  for (let i = 0; i < 32; i++) {
    const bar = document.createElement('div');
    bar.className = 'eq-bar';
    bar.style.height = '2px';
    bar.style.flex = '1';
    container.appendChild(bar);
  }
}

function eqKick() {
  if (State.eqRunning) return;
  State.eqRunning = true;
  let ticks = 0;
  const bars = document.querySelectorAll('.eq-bar');
  const animate = () => {
    bars.forEach(bar => {
      const h = Math.random() * 18 + 2;
      bar.style.height = h + 'px';
    });
    ticks++;
    if (ticks < 25) {
      State.eqAnimId = requestAnimationFrame(animate);
    } else {
      // Wind down
      bars.forEach(bar => { bar.style.height = '2px'; });
      State.eqRunning = false;
    }
  };
  State.eqAnimId = requestAnimationFrame(animate);
}

// ────────────────────────────────────────────────────────────
// UPDATE LOGIC
// ────────────────────────────────────────────────────────────

function checkUpdates() {
  const btn = document.getElementById('btnUpdate');
  btn.disabled = true;
  btn.textContent = '⏳ Kontrol...';
  if (window.pywebview && window.pywebview.api) {
    window.pywebview.api.check_for_updates();
  }
  setTimeout(() => {
    btn.disabled = false;
    btn.textContent = '🔄 Güncelle';
  }, 4000);
}

window.showUpdatePrompt = function(newVer, dlUrl) {
  State.updateDownloadUrl = dlUrl;
  document.getElementById('newVerTag').textContent = 'v' + newVer;
  openModal('updateModal');
};

document.getElementById('btnApplyUpdate').addEventListener('click', () => {
  if (State.updateDownloadUrl && window.pywebview && window.pywebview.api) {
    window.pywebview.api.apply_update(State.updateDownloadUrl);
    closeModal('updateModal');
  }
});

// ────────────────────────────────────────────────────────────
// MODALS
// ────────────────────────────────────────────────────────────

function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// ────────────────────────────────────────────────────────────
// VIDEO GRID BUILDER
// ────────────────────────────────────────────────────────────

/**
 * Renders a list of video objects into a grid container.
 * @param {string} gridId - DOM id of the video-grid div
 * @param {string} emptyId - DOM id of the empty state element (or null)
 * @param {Array}  videos  - Array of video info objects from api
 * @param {Object} opts    - Options: { showStudio, showUpload, showDelete }
 */
function renderVideoGrid(gridId, emptyId, videos, opts = {}) {
  const grid = document.getElementById(gridId);
  if (!grid) return;

  // Clear old cards (keep empty-state if present)
  const existing = grid.querySelectorAll('.video-card');
  existing.forEach(el => el.remove());

  if (emptyId) {
    document.getElementById(emptyId).style.display = videos.length ? 'none' : '';
  }

  videos.forEach(v => {
    const card = buildVideoCard(v, opts);
    grid.appendChild(card);
  });
}

function buildVideoCard(v, opts) {
  const card = document.createElement('div');
  card.className = 'video-card fade-in';
  card.dataset.path = v.path;

  // Thumbnail
  const thumbDiv = document.createElement('div');
  thumbDiv.className = 'video-thumb';
  thumbDiv.style.position = 'relative';

  const placeholder = document.createElement('div');
  placeholder.className = 'video-thumb-placeholder';
  placeholder.textContent = '🎬';
  thumbDiv.appendChild(placeholder);

  // Single-Letter Upload Badges Overlay (Top-Left of Thumbnail: I, Y, F, T, H)
  const upMap = v.uploaded_platforms || {};
  const platLetters = [
    { key: 'instagram', letter: 'I', name: 'Instagram', bg: '#EC4899' },
    { key: 'youtube', letter: 'Y', name: 'YouTube Shorts', bg: '#EF4444' },
    { key: 'facebook', letter: 'F', name: 'Facebook Reels', bg: '#3B82F6' },
    { key: 'tiktok', letter: 'T', name: 'TikTok', bg: '#A855F7' },
    { key: 'threads', letter: 'H', name: 'Threads', bg: '#6B7280' }
  ];

  const letterOverlay = document.createElement('div');
  letterOverlay.style.cssText = 'position:absolute; top:6px; left:6px; display:flex; gap:3px; z-index:10; pointer-events:none;';

  platLetters.forEach(pl => {
    if (upMap[pl.key]) {
      const chip = document.createElement('span');
      chip.textContent = pl.letter;
      chip.title = `${pl.name}'a Yüklendi`;
      chip.style.cssText = `width:18px; height:18px; border-radius:4px; display:inline-flex; align-items:center; justify-content:center; font-size:10px; font-weight:800; color:#FFFFFF; background:${pl.bg}; box-shadow:0 1px 4px rgba(0,0,0,0.6); border:1px solid rgba(255,255,255,0.3);`;
      letterOverlay.appendChild(chip);
    }
  });

  if (letterOverlay.children.length > 0) {
    thumbDiv.appendChild(letterOverlay);
  }

  // İşlendi Badge (Hidden in Paylaşım / Queue tab when opts.showUpload is true)
  const badge = document.createElement('div');
  badge.className = 'video-card-badge';
  badge.textContent = '✦ İşlendi';
  const isProcessed = v.is_processed || (v.path && v.path.includes('processed')) || (State.processedVideos && State.processedVideos.some(pv => pv.filename.includes(v.stem) || (pv.stem && pv.stem.includes(v.stem))));
  badge.style.display = (!opts.showUpload && isProcessed) ? '' : 'none';
  thumbDiv.appendChild(badge);

  const ratio = document.createElement('div');
  ratio.className = 'video-ratio-label';
  ratio.textContent = '9:16';
  thumbDiv.appendChild(ratio);

  card.appendChild(thumbDiv);

  // Instant thumbnail load if pre-cached
  if (v.thumbnail && v.thumbnail.startsWith('data:')) {
    const img = document.createElement('img');
    img.src = v.thumbnail;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.position = 'absolute';
    img.style.top = '0';
    img.style.left = '0';
    thumbDiv.insertBefore(img, placeholder);
    placeholder.style.display = 'none';
  } else {
    loadThumbnail(v.path, thumbDiv, placeholder);
  }

  // Info
  const info = document.createElement('div');
  info.className = 'video-card-info';

  const title = document.createElement('div');
  title.className = 'video-card-title';
  title.textContent = v.title || v.filename;
  info.appendChild(title);

  const meta = document.createElement('div');
  meta.className = 'video-card-meta';
  meta.textContent = v.size_mb + ' MB  •  ' + (v.modified || '');
  info.appendChild(meta);

  card.appendChild(info);

  // Action buttons
  const actions = document.createElement('div');
  actions.className = 'video-card-actions';

  if (opts.showStudio) {
    const btnS = document.createElement('button');
    btnS.className = 'btn btn-secondary';
    btnS.textContent = '🎨 Stüdyo';
    btnS.title = 'Stüdyoya Aç';
    btnS.onclick = e => { e.stopPropagation(); openInStudio(v.path, v.filename); };
    actions.appendChild(btnS);
  }

  if (opts.showUpload) {
    const btnU = document.createElement('button');
    btnU.className = 'btn btn-primary';
    btnU.textContent = '🚀 Yükle';
    btnU.title = 'Platforma Yükle';
    btnU.onclick = e => { e.stopPropagation(); openUploadModal(v.path, v.filename, v.caption, v.hashtags_str); };
    actions.appendChild(btnU);
  }

  const btnLoc = document.createElement('button');
  btnLoc.className = 'btn btn-secondary btn-icon';
  btnLoc.textContent = '📂';
  btnLoc.title = 'Dosya Konumunda Göster';
  btnLoc.onclick = e => { e.stopPropagation(); openFileLocation(v.path); };
  actions.appendChild(btnLoc);

  const btnDel = document.createElement('button');
  btnDel.className = 'btn btn-danger btn-icon';
  btnDel.textContent = '🗑';
  btnDel.title = 'Sil';
  btnDel.onclick = e => { e.stopPropagation(); deleteVideoConfirm(v.path, card); };
  actions.appendChild(btnDel);

  card.appendChild(actions);

  // Click to open in studio
  if (opts.showStudio) {
    card.onclick = () => openInStudio(v.path, v.filename);
  }

  return card;
}

window.openFolder = function(type = 'downloads') {
  if (window.pywebview && window.pywebview.api) {
    window.pywebview.api.open_folder(type);
  }
};

window.openFileLocation = function(videoPath) {
  if (window.pywebview && window.pywebview.api) {
    window.pywebview.api.open_file_location(videoPath);
  }
};

function loadThumbnail(videoPath, thumbDiv, placeholder) {
  if (!window.pywebview || !window.pywebview.api) return;
  window.pywebview.api.get_video_thumbnail(videoPath).then(dataUrl => {
    if (dataUrl && dataUrl.startsWith('data:')) {
      const img = document.createElement('img');
      img.src = dataUrl;
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      img.style.position = 'absolute';
      img.style.top = '0';
      img.style.left = '0';
      thumbDiv.style.position = 'relative';
      thumbDiv.insertBefore(img, placeholder);
      placeholder.style.display = 'none';
    }
  }).catch(() => {});
}

// ────────────────────────────────────────────────────────────
// DOWNLOADS TAB
// ────────────────────────────────────────────────────────────

let urlFetchTimer = null;

function onUrlInput(value) {
  clearTimeout(urlFetchTimer);
  const infoCard = document.getElementById('urlInfoCard');
  if (!value || value.length < 15) {
    infoCard.classList.remove('visible');
    return;
  }
  urlFetchTimer = setTimeout(() => fetchUrlInfo(value), 900);
}

function fetchUrlInfo(url) {
  if (!window.pywebview || !window.pywebview.api) return;
  window.pywebview.api.fetch_video_info(url).then(info => {
    if (info && info.title) {
      document.getElementById('urlTitle').textContent = info.title.substring(0, 80);
      document.getElementById('urlSub').textContent =
        (info.uploader || '') + '  •  ' + (info.platform || '') + '  •  ' + (info.duration_str || '');

      const thumbEl = document.getElementById('urlThumb');
      if (info.thumbnail_url) {
        thumbEl.src = info.thumbnail_url;
        thumbEl.style.display = '';
      } else {
        thumbEl.style.display = 'none';
      }
      document.getElementById('urlInfoCard').classList.add('visible');
    }
  }).catch(() => {});
}

function startDownload() {
  const url = document.getElementById('urlInput').value.trim();
  if (!url) {
    appendLog('⚠️ Lütfen geçerli bir video bağlantısı girin!', 'warning');
    return;
  }
  if (!window.pywebview || !window.pywebview.api) {
    appendLog('❌ Python API bağlantısı henüz hazır değil.', 'error');
    return;
  }

  const btn = document.getElementById('btnDownload');
  btn.disabled = true;
  btn.textContent = '⏳ İndiriliyor...';
  document.getElementById('dlProgressWrap').style.display = '';

  window.pywebview.api.start_download(url);
}

window.onDownloadComplete = function(filePath) {
  const btn = document.getElementById('btnDownload');
  btn.disabled = false;
  btn.textContent = '⬇️ İndir';
  document.getElementById('dlProgressWrap').style.display = 'none';

  appendLog('✅ İndirme tamamlandı!', 'success');
  refreshDownloads();

  // Auto-open in studio
  if (filePath) {
    const fn = filePath.split(/[\\/]/).pop();
    setTimeout(() => openInStudio(filePath, fn), 300);
  }
};

function refreshDownloads() {
  if (!window.pywebview || !window.pywebview.api) return;
  window.pywebview.api.get_downloaded_videos().then(videos => {
    State.downloadedVideos = videos;
    renderVideoGrid('downloadGrid', 'downloadEmpty', videos, {
      showStudio: true, showDelete: true
    });
    refreshStudioGrid();
  }).catch(() => {});
}

function startScanProfile() {
  const url = document.getElementById('urlInput').value.trim();
  if (!url) {
    appendLog('⚠️ Lütfen profil / kanal URL\'si girin!', 'warning');
    return;
  }
  const btn = document.getElementById('btnScan');
  btn.disabled = true;
  btn.textContent = '⏳ Taranıyor...';

  document.getElementById('profileResultsWrap').style.display = 'none';

  if (window.pywebview && window.pywebview.api) {
    window.pywebview.api.scan_profile(url);
  }

  setTimeout(() => {
    btn.disabled = false;
    btn.textContent = '🔍 Tara';
  }, 5000);
}

window.onProfileScanComplete = function(items) {
  State.profileScanItems = items || [];
  const btn = document.getElementById('btnScan');
  btn.disabled = false;
  btn.textContent = '🔍 Tara';

  if (!items || items.length === 0) {
    appendLog('⚠️ Profil videoları bulunamadı.', 'warning');
    return;
  }

  appendLog('✅ ' + items.length + ' video bulundu.', 'success');
  document.getElementById('profileResultCount').textContent = items.length + ' video';
  document.getElementById('profileResultsWrap').style.display = '';
  renderProfileResults(items);
};

function renderProfileResults(items) {
  const container = document.getElementById('profileResults');
  container.innerHTML = '';

  items.slice(0, 50).forEach(item => {
    const card = document.createElement('div');
    card.className = 'profile-reel-card';

    const thumb = document.createElement('div');
    thumb.className = 'profile-reel-thumb';
    thumb.textContent = '🎬';

    if (item.thumbnail_url) {
      const img = document.createElement('img');
      img.src = item.thumbnail_url;
      img.style.cssText = 'width:120px;height:213px;object-fit:cover;display:block;';
      img.onerror = () => {};
      thumb.textContent = '';
      thumb.appendChild(img);
    }

    const title = document.createElement('div');
    title.className = 'profile-reel-title';
    title.textContent = (item.title || 'Reel Video').substring(0, 30);

    const btn = document.createElement('button');
    btn.className = 'btn btn-primary';
    btn.textContent = '⚡ İndir';
    btn.onclick = () => {
      document.getElementById('urlInput').value = item.url || '';
      startDownload();
    };

    card.appendChild(thumb);
    card.appendChild(title);
    card.appendChild(btn);
    container.appendChild(card);
  });
}

function batchDownloadAll() {
  const items = State.profileScanItems;
  if (!items || items.length === 0) return;
  appendLog('⚡ Toplu indirme başlatılıyor: ' + items.length + ' video...', 'info');

  let idx = 0;
  const next = () => {
    if (idx >= items.length) {
      appendLog('🎉 Toplu indirme tamamlandı!', 'success');
      refreshDownloads();
      return;
    }
    const item = items[idx++];
    if (!item.url) { next(); return; }
    if (window.pywebview && window.pywebview.api) {
      window.pywebview.api.start_download(item.url).then(() => {
        setTimeout(next, 500);
      }).catch(() => next());
    }
  };
  next();
}

// ────────────────────────────────────────────────────────────
// STUDIO TAB
// ────────────────────────────────────────────────────────────

function refreshStudioGrid() {
  if (!window.pywebview || !window.pywebview.api) return;
  window.pywebview.api.get_downloaded_videos().then(videos => {
    renderVideoGrid('studioGrid', 'studioEmpty', videos, { showStudio: false, showDelete: false });
    // Attach click handlers manually
    document.querySelectorAll('#studioGrid .video-card').forEach(card => {
      card.onclick = () => openInStudio(card.dataset.path, card.dataset.path.split(/[\\/]/).pop());
    });
  }).catch(() => {});
}

function formatFileUrl(pathStr) {
  if (!pathStr) return '';
  const normalized = pathStr.replace(/\\/g, '/');
  const parts = normalized.split('/');
  const encodedParts = parts.map((part, idx) => {
    if (idx === 0 && part.endsWith(':')) return part;
    return encodeURIComponent(part);
  });
  let result = encodedParts.join('/');
  if (!result.startsWith('/')) result = '/' + result;
  return 'file://' + result;
}

function openInStudio(videoPath, filename) {
  State.currentStudioPath = videoPath;
  if (window.pywebview && window.pywebview.api) {
    window.pywebview.api.set_studio_video(videoPath);
  }

  // Load video into preview with proper URL encoding
  const video = document.getElementById('previewVideo');
  video.src = formatFileUrl(videoPath);
  video.load();
  video.play().then(() => {
    startPreviewAnimation();
  }).catch(() => {
    updatePreview();
  });

  document.getElementById('studioFileName').textContent = filename;

  // Mark selected in studio grid
  document.querySelectorAll('#studioGrid .video-card').forEach(c => {
    c.classList.toggle('selected', c.dataset.path === videoPath);
  });

  appendLog('🎬 Stüdyoya yüklendi: ' + filename, 'info');
  switchTab('studio');
  updatePreview();
}

function applyPreset(preset) {
  if (preset === 'reels') {
    document.getElementById('chkLogo').checked = true;
    document.getElementById('chkBlur').checked = true;
    setLogoPreset('logo_724mizah_transparent.png');
    appendLog('✅ Instagram Reels şablonu uygulandı.', 'success');
  } else if (preset === 'tiktok') {
    document.getElementById('chkLogo').checked = true;
    document.getElementById('chkBlur').checked = true;
    setLogoPreset('logo_724mizah_dark.png');
    appendLog('✅ TikTok şablonu uygulandı.', 'success');
  } else if (preset === 'shorts') {
    document.getElementById('chkLogo').checked = true;
    document.getElementById('chkBlur').checked = true;
    setLogoPreset('logo_724mizah_light.png');
    appendLog('✅ YouTube Shorts şablonu uygulandı.', 'success');
  }
  updatePreview();
}

function setLogoPreset(filename) {
  // Get base path from API
  if (window.pywebview && window.pywebview.api) {
    window.pywebview.api.get_app_info().then(info => {
      if (info && info.base_dir) {
        const logoPath = info.base_dir + '\\assets\\' + filename;
        document.getElementById('logoPath').value = logoPath;
        loadLogoPreview(logoPath);
        updatePreview();
      }
    });
  }
}

function browseLogo() {
  if (window.pywebview && window.pywebview.api) {
    window.pywebview.api.select_logo_file().then(path => {
      if (path) {
        document.getElementById('logoPath').value = path;
        loadLogoPreview(path);
        updatePreview();
        appendLog('Logo seçildi: ' + path.split(/[\\/]/).pop(), 'info');
      }
    });
  }
}

function startProcess() {
  if (!State.currentStudioPath) {
    appendLog('⚠️ Önce bir video seçin!', 'warning');
    return;
  }

  const frameEnabled = document.getElementById('chkFrame') && document.getElementById('chkFrame').checked && !!selectedFrameTemplate;
  const frameZoom = document.getElementById('sliderFrameZoom') ? parseInt(document.getElementById('sliderFrameZoom').value) / 100 : 1.0;
  const frameOffX = document.getElementById('sliderFrameOffX') ? parseInt(document.getElementById('sliderFrameOffX').value) : 0;
  const frameOffY = document.getElementById('sliderFrameOffY') ? parseInt(document.getElementById('sliderFrameOffY').value) : 0;

  // Active Multi-Blur Boxes (B1..B5)
  const activeBlurBoxes = blurSlots
    .filter(slot => slot.enabled)
    .map(slot => [slot.rx, slot.ry, slot.rw, slot.rh]);

  const options = {
    source_path: State.currentStudioPath,
    logo_enabled: document.getElementById('chkLogo').checked,
    logo_path: document.getElementById('logoPath').value.trim() || null,
    logo_scale: parseInt(document.getElementById('sliderLogoScale').value) / 100,
    logo_x: State.logoRelX,
    logo_y: State.logoRelY,

    // Multi-Blur Parameters
    blur_enabled: activeBlurBoxes.length > 0,
    blur_boxes: activeBlurBoxes,

    text_watermark: document.getElementById('textWatermark').value.trim() || null,
    quality_label: State.quality,

    // Frame Studio Parameters
    frame_enabled: frameEnabled,
    frame_png_path: frameEnabled && selectedFrameTemplate ? selectedFrameTemplate.png_path : null,
    frame_config: frameEnabled && selectedFrameTemplate ? selectedFrameTemplate : null,
    frame_adjustments: frameEnabled ? { zoom: frameZoom, offsetX: frameOffX, offsetY: frameOffY } : null
  };

  const btn = document.getElementById('btnProcess');
  btn.disabled = true;
  btn.textContent = '⏳ İşleniyor...';
  document.getElementById('processProgressWrap').style.display = '';

  appendLog('🎨 Video işleniyor...', 'info');

  if (window.pywebview && window.pywebview.api) {
    window.pywebview.api.start_process(options);
  }
}

window.onProcessComplete = function(outPath) {
  const btn = document.getElementById('btnProcess');
  btn.disabled = false;
  btn.textContent = '✨ Videoyu İşle ve Yüksek Kalitede Kaydet';
  document.getElementById('processProgressWrap').style.display = 'none';
  appendLog('🎉 İşlem tamamlandı! → ' + (outPath.split(/[\\/]/).pop()), 'success');
  refreshQueueGrid();
  setTimeout(() => switchTab('queue'), 500);
};

// ────────────────────────────────────────────────────────────
// CANVAS PREVIEW (9:16 overlay with drag support)
// ────────────────────────────────────────────────────────────

let canvasCtx = null;
let logoPosX = 0.78, logoPosY = 0.88;
let logoImg = null;
let isDraggingLogo = false;
let draggingBlurIndex = -1;

// Multi-Blur Slots B1 - B5
let blurSlots = [
  { enabled: true,  rx: 0.65, ry: 0.88, rw: 0.35, rh: 0.12 }, // B1
  { enabled: false, rx: 0.35, ry: 0.88, rw: 0.35, rh: 0.12 }, // B2
  { enabled: false, rx: 0.50, ry: 0.50, rw: 0.35, rh: 0.12 }, // B3
  { enabled: false, rx: 0.50, ry: 0.30, rw: 0.35, rh: 0.12 }, // B4
  { enabled: false, rx: 0.50, ry: 0.70, rw: 0.35, rh: 0.12 }  // B5
];
let activeBlurIndex = 0;

function switchBlurSlot(index) {
  activeBlurIndex = index;
  for (let i = 0; i < 5; i++) {
    const btn = document.getElementById('btnBlurSlot' + i);
    if (btn) {
      if (i === index) {
        btn.style.background = 'rgba(59,130,246,0.2)';
        btn.style.borderColor = 'var(--accent-blue)';
      } else {
        btn.style.background = 'transparent';
        btn.style.borderColor = 'rgba(255,255,255,0.1)';
      }
    }
  }

  const slot = blurSlots[index];
  const titleEl = document.getElementById('lblActiveBlurSlotTitle');
  if (titleEl) titleEl.textContent = `B${index + 1} Blur Kutusu`;

  const chk = document.getElementById('chkActiveBlur');
  if (chk) chk.checked = slot.enabled;

  const sliderW = document.getElementById('sliderBlurW');
  const sliderH = document.getElementById('sliderBlurH');
  if (sliderW) {
    sliderW.value = Math.round(slot.rw * 100);
    const wVal = document.getElementById('blurWVal');
    if (wVal) wVal.textContent = sliderW.value + '%';
  }
  if (sliderH) {
    sliderH.value = Math.round(slot.rh * 100);
    const hVal = document.getElementById('blurHVal');
    if (hVal) hVal.textContent = sliderH.value + '%';
  }
  updatePreview();
}

function toggleActiveBlurSlot(checked) {
  blurSlots[activeBlurIndex].enabled = checked;
  updatePreview();
}

function onBlurWidthChange(val) {
  blurSlots[activeBlurIndex].rw = parseInt(val) / 100;
  const wVal = document.getElementById('blurWVal');
  if (wVal) wVal.textContent = val + '%';
  updatePreview();
}

function onBlurHeightChange(val) {
  blurSlots[activeBlurIndex].rh = parseInt(val) / 100;
  const hVal = document.getElementById('blurHVal');
  if (hVal) hVal.textContent = val + '%';
  updatePreview();
}

let previewAnimFrameId = null;

function startPreviewAnimation() {
  if (previewAnimFrameId) cancelAnimationFrame(previewAnimFrameId);

  function renderLoop() {
    const vid = document.getElementById('previewVideo');
    if (vid && !vid.paused && !vid.ended) {
      drawOverlay();
      previewAnimFrameId = requestAnimationFrame(renderLoop);
    } else {
      previewAnimFrameId = null;
    }
  }
  previewAnimFrameId = requestAnimationFrame(renderLoop);
}

function stopPreviewAnimation() {
  if (previewAnimFrameId) {
    cancelAnimationFrame(previewAnimFrameId);
    previewAnimFrameId = null;
  }
}

function initPreviewCanvas() {
  const canvas = document.getElementById('previewCanvas');
  if (!canvas) return;
  canvasCtx = canvas.getContext('2d');

  const video = document.getElementById('previewVideo');
  if (video) {
    video.onplay = () => startPreviewAnimation();
    video.onpause = () => { stopPreviewAnimation(); drawOverlay(); };
    video.onseeked = () => drawOverlay();
    video.onloadeddata = () => drawOverlay();
    video.ontimeupdate = () => {
      if (!previewAnimFrameId) drawOverlay();
    };
  }

  drawOverlay();
}

function loadLogoPreview(path) {
  if (!path) { logoImg = null; drawOverlay(); return; }
  const img = new Image();
  img.onload = () => { logoImg = img; drawOverlay(); };
  img.onerror = () => { logoImg = null; };
  img.src = formatFileUrl(path);
}

function updatePreview() {
  State.logoRelX = logoPosX;
  State.logoRelY = logoPosY;
  drawOverlay();
}

function drawOverlay() {
  const canvas = document.getElementById('previewCanvas');
  if (!canvasCtx || !canvas) return;
  const W = canvas.width;   // 540
  const H = canvas.height;  // 960

  canvasCtx.clearRect(0, 0, W, H);

  // Draw Custom Frame Overlay & Video Clip if active
  const frameEnabled = document.getElementById('chkFrame') && document.getElementById('chkFrame').checked && selectedFrameTemplate && selectedFrameImageObj;
  if (frameEnabled) {
    canvasCtx.fillStyle = '#0B0F19';
    canvasCtx.fillRect(0, 0, W, H);

    const va = selectedFrameTemplate.videoArea || { x: 0, y: 0, width: 1080, height: 1920 };
    const refW = selectedFrameTemplate.canvasWidth || 1080;
    const refH = selectedFrameTemplate.canvasHeight || 1920;

    const scaleX = W / refW;
    const scaleY = H / refH;

    const fbx = va.x * scaleX;
    const fby = va.y * scaleY;
    const fbw = va.width * scaleX;
    const fbh = va.height * scaleY;

    const zoom = document.getElementById('sliderFrameZoom') ? parseInt(document.getElementById('sliderFrameZoom').value) / 100 : 1.0;
    const offX = document.getElementById('sliderFrameOffX') ? parseInt(document.getElementById('sliderFrameOffX').value) * scaleX : 0;
    const offY = document.getElementById('sliderFrameOffY') ? parseInt(document.getElementById('sliderFrameOffY').value) * scaleY : 0;

    const vid = document.getElementById('previewVideo');
    if (vid && vid.readyState >= 1 && vid.videoWidth > 0) {
      canvasCtx.save();
      canvasCtx.beginPath();
      canvasCtx.rect(fbx, fby, fbw, fbh);
      canvasCtx.clip();

      const vw = fbw * zoom;
      const vh = fbh * zoom;
      const vx = fbx + (fbw - vw) / 2 + offX;
      const vy = fby + (fbh - vh) / 2 + offY;

      canvasCtx.drawImage(vid, vx, vy, vw, vh);
      canvasCtx.restore();
    }

    // CRITICAL: Draw Frame PNG Overlay ALWAYS ON TOP of video
    canvasCtx.drawImage(selectedFrameImageObj, 0, 0, W, H);
  }

  // Draw Multi-Blur Boxes (B1 - B5)
  const vid = document.getElementById('previewVideo');
  blurSlots.forEach((slot, idx) => {
    if (!slot.enabled) return;

    const bw = slot.rw * W;
    const bh = slot.rh * H;
    const bx = slot.rx * W - bw / 2;
    const by = slot.ry * H - bh / 2;

    try {
      canvasCtx.filter = 'blur(24px)';
      canvasCtx.drawImage(canvas, bx, by, bw, bh, bx, by, bw, bh);
      canvasCtx.filter = 'none';

      canvasCtx.fillStyle = 'rgba(0, 0, 0, 0.15)';
      canvasCtx.fillRect(bx, by, bw, bh);
    } catch (err) {
      canvasCtx.globalAlpha = 0.75;
      canvasCtx.fillStyle = '#0f172a';
      canvasCtx.fillRect(bx, by, bw, bh);
      canvasCtx.globalAlpha = 1.0;
    }

    // Blur box border
    canvasCtx.strokeStyle = (idx === activeBlurIndex) ? '#3B82F6' : '#6366F1';
    canvasCtx.lineWidth = (idx === activeBlurIndex) ? 2.0 : 1.2;
    canvasCtx.setLineDash([4, 3]);
    canvasCtx.strokeRect(bx, by, bw, bh);
    canvasCtx.setLineDash([]);

    // Draw drag handle labeled B1, B2, B3, B4, B5
    const handleColor = (idx === activeBlurIndex) ? '#2563EB' : '#4F46E5';
    drawDragHandle(slot.rx * W, slot.ry * H, handleColor, 'B' + (idx + 1));
    canvasCtx.restore();
  });

  // Draw logo
  const logoEnabled = document.getElementById('chkLogo') && document.getElementById('chkLogo').checked;
  if (logoEnabled && logoImg) {
    const logoScale = parseInt(document.getElementById('sliderLogoScale').value) / 100;
    const lw = W * logoScale;
    const lh = lw * logoImg.height / logoImg.width;
    const lx = logoPosX * W - lw / 2;
    const ly = logoPosY * H - lh / 2;
    canvasCtx.drawImage(logoImg, lx, ly, lw, lh);
    drawDragHandle(logoPosX * W, logoPosY * H, '#7C3AED', 'L');
  } else if (logoEnabled) {
    drawDragHandle(logoPosX * W, logoPosY * H, '#7C3AED', 'L');
  }

  // Text watermark
  const text = document.getElementById('textWatermark') && document.getElementById('textWatermark').value;
  if (text) {
    canvasCtx.save();
    canvasCtx.font = 'bold 22px Inter, sans-serif';
    canvasCtx.fillStyle = '#FFFFFF';
    canvasCtx.globalAlpha = 0.85;
    canvasCtx.textAlign = 'center';
    canvasCtx.fillText(text, W / 2, H - 40);
    canvasCtx.restore();
  }
}

function drawDragHandle(cx, cy, color, label) {
  const r = 16;
  canvasCtx.save();
  canvasCtx.beginPath();
  canvasCtx.arc(cx, cy, r, 0, Math.PI * 2);
  canvasCtx.fillStyle = color;
  canvasCtx.globalAlpha = 0.85;

[executed on device: DESKTOP-7E728CB (e297e8e5-d6f6-49bb-980c-0b276f638ff6)]