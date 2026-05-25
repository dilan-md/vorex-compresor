/**
 * VOREX Studio — SPA router, library, export UI, ffmpeg.wasm (Fase 2)
 */

export const appState = {
  currentView: 'proyectos',
  files: [],
  selectedFileIndex: 0,
  project: 'Proyecto_Final_v3.vpx',
  videoMeta: null,
  exportMode: 'quick',
  exportSettings: {
    format: 'mp4',
    resolution: '1080p',
    quality: 'high',
    fps: 60,
    exportAudio: true,
  },
  previewObjectUrl: null,
};

const VIEW_IDS = {
  proyectos: 'view-proyectos',
  editor: 'view-editor',
  libreria: 'view-libreria',
  exportar: 'view-exportar',
};

const NAV_ACTIVE =
  'bg-primary text-background font-bold p-4 flex items-center gap-4 border-b-2 border-background -translate-x-1 -translate-y-1 transition-none relative shadow-[4px_4px_0px_#000000] border border-black z-10';
const NAV_INACTIVE =
  'text-primary p-4 flex items-center gap-4 border-b-2 border-primary hover:bg-surface-container-highest transition-none';
const MOB_NAV_ACTIVE =
  'flex flex-col items-center justify-center w-full h-full bg-primary text-background font-bold border-t-4 border-background -mt-[4px]';
const MOB_NAV_INACTIVE =
  'flex flex-col items-center justify-center w-full h-full text-primary hover:bg-surface-container-highest transition-none';

const RESOLUTION_PRESETS = {
  '4k': { label: '4K UHD', w: 3840, h: 2160, pixels: 3840 * 2160 },
  '1080p': { label: '1080p HD', w: 1920, h: 1080, pixels: 1920 * 1080 },
  '720p': { label: '720p HD', w: 1280, h: 720, pixels: 1280 * 720 },
};

const QUALITY_VIDEO_MBPS = { low: 4, medium: 12, high: 28 };
const QUALITY_LABELS = {
  low: { video: 'Baja (4 Mbps)', gif: 'Baja (8 FPS · paleta reducida)' },
  medium: { video: 'Media (12 Mbps)', gif: 'Media (12 FPS)' },
  high: { video: 'Alta (28 Mbps)', gif: 'Alta (15 FPS · más detalle)' },
};

const FORMAT_META = {
  mp4: { label: 'MP4', codec: 'H.264 + AAC', ext: 'mp4', factor: 1 },
  mov: { label: 'MOV', codec: 'H.264 + AAC', ext: 'mov', factor: 1.02 },
  webm: { label: 'WEBM', codec: 'VP9 + Opus', ext: 'webm', factor: 0.88 },
  gif: { label: 'GIF', codec: 'Paleta animada', ext: 'gif', factor: 1 },
};

let ffmpegInstance = null;
let ffmpegLoading = false;

const COMPRESS_PRESETS = {
  web: { label: 'Web / WhatsApp', resolution: '720p', quality: 'low', format: 'mp4', fps: 30 },
  social: { label: 'Redes sociales', resolution: '1080p', quality: 'medium', format: 'mp4', fps: 30 },
  archive: { label: 'Archivo ligero', resolution: '1080p', quality: 'low', format: 'mp4', fps: 24 },
};

export function showView(name) {
  const viewName = name === 'compresor' ? 'exportar' : name;
  if (!VIEW_IDS[viewName]) return;

  appState.currentView = viewName;

  Object.entries(VIEW_IDS).forEach(([key, id]) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (key === viewName) {
      el.classList.remove('hidden');
      el.setAttribute('aria-hidden', 'false');
    } else {
      el.classList.add('hidden');
      el.setAttribute('aria-hidden', 'true');
    }
  });

  document.querySelectorAll('[data-nav]').forEach((link) => {
    const nav = link.getAttribute('data-nav');
    const isActive = nav === viewName;
    const isSidebar = link.closest('#sidebar-nav');
    if (isSidebar) {
      link.className = isActive ? NAV_ACTIVE : NAV_INACTIVE;
      const icon = link.querySelector('.material-symbols-outlined');
      if (icon) {
        icon.style.fontVariationSettings = isActive ? "'FILL' 1" : "'FILL' 0";
      }
    }
  });

  document.querySelectorAll('[data-mobile-nav]').forEach((link) => {
    const nav = link.getAttribute('data-mobile-nav');
    const isActive = nav === viewName;
    link.className = isActive ? MOB_NAV_ACTIVE : MOB_NAV_INACTIVE;
    const icon = link.querySelector('.material-symbols-outlined');
    if (icon) {
      icon.style.fontVariationSettings = isActive ? "'FILL' 1" : "'FILL' 0";
    }
  });

  if (viewName === 'editor') updateEditorPreview();
  if (viewName === 'exportar') {
    syncExportControlsUI();
    syncExportModeUI();
    updateExportSummary();
  }
}

export function applyCompressPreset(presetKey) {
  const preset = COMPRESS_PRESETS[presetKey];
  if (!preset) return;
  appState.exportSettings.resolution = preset.resolution;
  appState.exportSettings.quality = preset.quality;
  appState.exportSettings.format = preset.format;
  appState.exportSettings.fps = preset.fps;
  appState.exportSettings.exportAudio = true;
  syncExportControlsFromState();
  updateExportSummary();
}

function syncExportControlsFromState() {
  const s = appState.exportSettings;
  document.querySelectorAll('[data-format]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.format === s.format);
  });
  document.querySelectorAll('[data-fps]').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.fps) === s.fps);
  });
  const resSelect = document.getElementById('export-resolution');
  if (resSelect) {
    if (s.resolution === '4k') resSelect.selectedIndex = 0;
    else if (s.resolution === '720p') resSelect.selectedIndex = 2;
    else resSelect.selectedIndex = 1;
  }
  const qualityBar = document.getElementById('quality-bar');
  const qEl = qualityBar?.querySelector(`[data-quality="${s.quality}"]`);
  if (qEl) {
    [...(qualityBar?.children || [])].forEach((child) => {
      child.classList.remove('opacity-50');
      child.querySelector('.border-4')?.remove();
    });
    qEl.classList.add('opacity-50');
    const border = document.createElement('div');
    border.className = 'absolute inset-0 border-4 border-white pointer-events-none';
    qEl.appendChild(border);
  }
  syncExportControlsUI();
}

export function setExportMode(mode) {
  appState.exportMode = mode;
  syncExportModeUI();
}

function syncExportModeUI() {
  const isQuick = appState.exportMode === 'quick';
  document.getElementById('export-quick-panel')?.classList.toggle('hidden', !isQuick);
  document.getElementById('export-advanced-panel')?.classList.toggle('hidden', isQuick);
  document.querySelectorAll('[data-export-mode]').forEach((tab) => {
    const active = tab.dataset.exportMode === appState.exportMode;
    tab.classList.toggle('active', active);
    tab.classList.toggle('bg-primary', active);
    tab.classList.toggle('text-background', active);
    tab.classList.toggle('font-bold', active);
  });
  const title = document.getElementById('export-page-title');
  if (title) {
    title.textContent = isQuick
      ? 'COMPRIMIR VÍDEO'
      : 'EXPORTACIÓN AVANZADA';
  }
}

function initNav() {
  document.body.addEventListener('click', (e) => {
    const navEl = e.target.closest('[data-nav], [data-mobile-nav], [data-goto]');
    if (!navEl) return;
    e.preventDefault();
    const target =
      navEl.getAttribute('data-nav') ||
      navEl.getAttribute('data-mobile-nav') ||
      navEl.getAttribute('data-goto');
    if (target) showView(target);
  });
}

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDuration(seconds) {
  if (!seconds || !Number.isFinite(seconds)) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function isVideoFile(file) {
  return file.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|avi)$/i.test(file.name);
}

function revokePreviewUrl() {
  if (appState.previewObjectUrl) {
    URL.revokeObjectURL(appState.previewObjectUrl);
    appState.previewObjectUrl = null;
  }
}

function probeVideoMeta(file) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    const url = URL.createObjectURL(file);
    video.onloadedmetadata = () => {
      resolve({
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
      });
      URL.revokeObjectURL(url);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    video.src = url;
  });
}

async function refreshVideoMeta() {
  const file = appState.files.find(isVideoFile);
  if (!file) {
    appState.videoMeta = null;
    return;
  }
  appState.videoMeta = await probeVideoMeta(file);
}

function getGifFps() {
  const q = appState.exportSettings.quality;
  if (q === 'low') return 8;
  if (q === 'medium') return 12;
  return 15;
}

function getGifWidth() {
  const r = appState.exportSettings.resolution;
  if (r === '720p') return 480;
  if (r === '4k') return 960;
  return 640;
}

function getScaleFilter() {
  const preset = RESOLUTION_PRESETS[appState.exportSettings.resolution];
  const w = preset?.w ?? 1920;
  const h = preset?.h ?? 1080;
  const fast =
    appState.exportMode === 'quick' || appState.exportSettings.quality !== 'high';
  const flags = fast ? 'fast_bilinear' : 'bicubic';
  return `scale=${w}:${h}:force_original_aspect_ratio=decrease:flags=${flags}`;
}

/** Preset x264: en WASM "ultrafast" puede ser 3–5× más rápido que "medium". */
function getX264Preset() {
  if (appState.exportMode === 'quick') return 'ultrafast';
  const q = appState.exportSettings.quality;
  if (q === 'low') return 'ultrafast';
  if (q === 'medium') return 'veryfast';
  return 'fast';
}

function estimateEncodeMinutes(durationSec) {
  if (!durationSec || !Number.isFinite(durationSec)) return null;
  const { format, resolution, quality } = appState.exportSettings;
  let factor = 2.5;
  if (appState.exportMode === 'quick' || quality === 'low') factor = 1.2;
  else if (quality === 'medium') factor = 2;
  if (resolution === '1080p') factor *= 1.4;
  if (resolution === '4k') factor *= 3;
  if (format === 'webm') factor *= 4;
  if (format === 'gif') factor *= 6;
  return Math.max(1, Math.ceil((durationSec / 60) * factor));
}

function getCrf() {
  const q = appState.exportSettings.quality;
  if (q === 'low') return '28';
  if (q === 'medium') return '23';
  return '18';
}

function getVp9Crf() {
  const q = appState.exportSettings.quality;
  if (q === 'low') return '35';
  if (q === 'medium') return '28';
  return '22';
}

/**
 * Estima bytes de salida según formato, resolución, calidad, FPS y duración.
 */
export function estimateExportSize(sourceBytes, durationSec, settings = appState.exportSettings) {
  const duration = Math.max(durationSec || 30, 1);
  const res = RESOLUTION_PRESETS[settings.resolution] || RESOLUTION_PRESETS['1080p'];
  const pixelFactor = res.pixels / RESOLUTION_PRESETS['1080p'].pixels;
  const fpsFactor = settings.fps / 30;
  const meta = FORMAT_META[settings.format] || FORMAT_META.mp4;

  if (settings.format === 'gif') {
    const gifFps = getGifFps();
    const width = getGifWidth();
    const height = Math.round(width * (9 / 16));
    const paletteFactor = settings.quality === 'low' ? 0.55 : settings.quality === 'medium' ? 0.75 : 1;
    const bytesPerFrame = width * height * 0.12 * paletteFactor;
    return Math.round(bytesPerFrame * gifFps * duration * meta.factor);
  }

  let videoMbps = QUALITY_VIDEO_MBPS[settings.quality] || 12;
  videoMbps *= pixelFactor * Math.sqrt(fpsFactor);
  videoMbps *= meta.factor;

  let audioMbps = 0;
  if (settings.exportAudio && settings.format !== 'gif') {
    audioMbps = settings.quality === 'low' ? 0.128 : settings.quality === 'medium' ? 0.192 : 0.32;
  }

  const totalMbps = videoMbps + audioMbps;
  const bytes = (totalMbps * 1e6 * duration) / 8;
  return Math.max(Math.round(bytes), 1024);
}

export function syncExportControlsUI() {
  const { format } = appState.exportSettings;
  const isGif = format === 'gif';
  const qualityTitle = document.getElementById('quality-section-title');
  const gifHint = document.getElementById('gif-quality-hint');
  const audioPanel = document.getElementById('export-audio-panel');
  const fpsSection = document.getElementById('export-fps-section');

  if (qualityTitle) {
    qualityTitle.textContent = isGif ? 'Calidad GIF' : 'Tasa de Bits';
  }
  gifHint?.classList.toggle('hidden', !isGif);
  audioPanel?.classList.toggle('opacity-40', isGif);
  audioPanel?.classList.toggle('pointer-events-none', isGif);
  fpsSection?.classList.toggle('hidden', isGif);

  const qualityLabel = document.getElementById('quality-label');
  const q = appState.exportSettings.quality;
  if (qualityLabel) {
    qualityLabel.textContent = isGif
      ? QUALITY_LABELS[q].gif
      : QUALITY_LABELS[q].video;
  }
}

export function renderFileQueue() {
  const list = document.getElementById('import-queue-list');
  const countEl = document.getElementById('import-queue-count');
  const importAllBtn = document.getElementById('import-all-btn');
  if (!list) return;

  list.innerHTML = '';
  const count = appState.files.length;
  if (countEl) {
    countEl.textContent =
      count === 0
        ? 'Sin archivos'
        : `${count} Archivo${count !== 1 ? 's' : ''} detectado${count !== 1 ? 's' : ''}`;
  }
  if (importAllBtn) {
    importAllBtn.textContent =
      count === 0 ? 'IMPORTAR ARCHIVOS' : `IMPORTAR TODO (${count})`;
    importAllBtn.disabled = count === 0;
  }

  appState.files.forEach((file, index) => {
    const panel = document.createElement('div');
    panel.className =
      'manga-panel-queue p-4 flex gap-4 items-center group cursor-pointer relative overflow-hidden';
    panel.dataset.index = String(index);

    const isVideo = isVideoFile(file);
    const thumb = isVideo
      ? `<video class="w-full h-full object-cover grayscale contrast-150" muted playsinline preload="metadata"></video>`
      : `<span class="material-symbols-outlined text-3xl text-outline group-hover:text-background">graphic_eq</span>`;

    panel.innerHTML = `
      <div class="w-16 h-16 bg-surface-container-highest border-2 border-primary flex-shrink-0 relative flex items-center justify-center overflow-hidden">
        ${thumb}
      </div>
      <div class="flex-1 min-w-0">
        <p class="font-label-sm text-label-sm uppercase truncate font-bold text-primary mb-1 group-hover:text-background">${file.name}</p>
        <div class="flex items-center gap-2">
          <span class="font-label-sm text-[10px] text-background bg-primary px-1">${isVideo ? 'VIDEO' : 'AUDIO'}</span>
          <span class="font-label-sm text-[10px] text-outline group-hover:text-background">${formatFileSize(file.size)}</span>
        </div>
      </div>
      <button type="button" class="queue-remove material-symbols-outlined text-outline hover:text-error transition-none z-10 relative" aria-label="Quitar">close</button>
    `;

    if (isVideo) {
      const vid = panel.querySelector('video');
      vid.src = URL.createObjectURL(file);
    }

    panel.addEventListener('click', (ev) => {
      if (ev.target.closest('.queue-remove')) return;
      appState.selectedFileIndex = index;
      updateEditorPreview();
      showView('editor');
    });

    panel.querySelector('.queue-remove').addEventListener('click', (ev) => {
      ev.stopPropagation();
      removeFile(index);
    });

    list.appendChild(panel);
  });
}

async function addFiles(fileList) {
  const incoming = Array.from(fileList).filter(
    (f) =>
      f.type.startsWith('video/') ||
      f.type.startsWith('audio/') ||
      /\.(mp4|webm|mov|mkv|avi|wav|mp3|m4a)$/i.test(f.name)
  );
  if (!incoming.length) return;
  appState.files.push(...incoming);
  if (appState.selectedFileIndex >= appState.files.length) {
    appState.selectedFileIndex = 0;
  }
  await refreshVideoMeta();
  renderFileQueue();
  updateExportSummary();
}

async function removeFile(index) {
  appState.files.splice(index, 1);
  if (appState.selectedFileIndex >= appState.files.length) {
    appState.selectedFileIndex = Math.max(0, appState.files.length - 1);
  }
  await refreshVideoMeta();
  renderFileQueue();
  updateEditorPreview();
  updateExportSummary();
}

async function clearQueue() {
  appState.files = [];
  appState.selectedFileIndex = 0;
  appState.videoMeta = null;
  revokePreviewUrl();
  renderFileQueue();
  updateEditorPreview();
  updateExportSummary();
}

export function updateEditorPreview() {
  const video = document.getElementById('editor-preview-video');
  const placeholder = document.getElementById('editor-preview-placeholder');
  const playBtn = document.getElementById('editor-play-btn');
  if (!video || !placeholder) return;

  let file = appState.files[appState.selectedFileIndex];
  if (!file || !isVideoFile(file)) {
    file = appState.files.find(isVideoFile);
  }
  if (!file) {
    video.classList.add('hidden');
    placeholder.classList.remove('hidden');
    video.removeAttribute('src');
    revokePreviewUrl();
    return;
  }

  revokePreviewUrl();
  appState.previewObjectUrl = URL.createObjectURL(file);
  video.src = appState.previewObjectUrl;
  video.classList.remove('hidden');
  placeholder.classList.add('hidden');

  video.onloadedmetadata = () => {
    if (!appState.videoMeta || appState.videoMeta.duration !== video.duration) {
      appState.videoMeta = {
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
      };
      updateExportSummary();
    }
  };

  if (playBtn) {
    playBtn.onclick = () => {
      if (video.paused) video.play();
      else video.pause();
    };
  }
}

function initLibrary() {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const clearBtn = document.getElementById('clear-queue-btn');
  const importAllBtn = document.getElementById('import-all-btn');

  if (!dropZone || !fileInput) return;

  const preventDefaults = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((ev) => {
    dropZone.addEventListener(ev, preventDefaults, false);
  });

  ['dragenter', 'dragover'].forEach((ev) => {
    dropZone.addEventListener(ev, () => dropZone.classList.add('drag-active'), false);
  });

  ['dragleave', 'drop'].forEach((ev) => {
    dropZone.addEventListener(ev, () => dropZone.classList.remove('drag-active'), false);
  });

  dropZone.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));
  fileInput.addEventListener('change', (e) => {
    addFiles(e.target.files);
    fileInput.value = '';
  });

  clearBtn?.addEventListener('click', clearQueue);
  importAllBtn?.addEventListener('click', () => {
    if (appState.files.length) {
      appState.exportMode = 'quick';
      showView('exportar');
    }
  });

  renderFileQueue();
}

function initExport() {
  const qualityBar = document.getElementById('quality-bar');
  const qualityLabel = document.getElementById('quality-label');
  const formatBtns = document.querySelectorAll('[data-format]');
  const fpsBtns = document.querySelectorAll('[data-fps]');
  const resolutionSelect = document.getElementById('export-resolution');
  const audioToggle = document.getElementById('export-audio-toggle');
  const startBtn = document.getElementById('export-start-btn');

  function onSettingsChange() {
    syncExportControlsUI();
    updateExportSummary();
  }

  function setQuality(element) {
    if (!qualityBar || !element) return;
    const level = element.dataset.quality;
    appState.exportSettings.quality = level;
    [...qualityBar.children].forEach((child) => {
      child.classList.remove('opacity-50');
      child.querySelector('.border-4')?.remove();
    });
    element.classList.add('opacity-50');
    const border = document.createElement('div');
    border.className = 'absolute inset-0 border-4 border-white pointer-events-none';
    element.appendChild(border);
    onSettingsChange();
  }

  qualityBar?.querySelectorAll('[data-quality]').forEach((el) => {
    el.addEventListener('click', () => setQuality(el));
  });

  formatBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      formatBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      appState.exportSettings.format = btn.dataset.format;
      onSettingsChange();
    });
  });

  fpsBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      fpsBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      appState.exportSettings.fps = Number(btn.dataset.fps);
      onSettingsChange();
    });
  });

  resolutionSelect?.addEventListener('change', () => {
    const val = resolutionSelect.value;
    if (val.includes('3840')) appState.exportSettings.resolution = '4k';
    else if (val.includes('1280')) appState.exportSettings.resolution = '720p';
    else appState.exportSettings.resolution = '1080p';
    onSettingsChange();
  });

  audioToggle?.addEventListener('click', (e) => {
    e.preventDefault();
    const icon = audioToggle.querySelector('.material-symbols-outlined');
    if (!icon) return;
    const on = icon.classList.contains('opacity-0');
    icon.classList.toggle('opacity-0', !on);
    icon.classList.toggle('opacity-100', on);
    appState.exportSettings.exportAudio = on;
    onSettingsChange();
  });

  startBtn?.addEventListener('click', () => runExport());

  document.querySelectorAll('[data-export-mode]').forEach((tab) => {
    tab.addEventListener('click', () => setExportMode(tab.dataset.exportMode));
  });

  document.querySelectorAll('[data-compress-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-compress-preset]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      applyCompressPreset(btn.dataset.compressPreset);
    });
  });

  const quickStart = document.getElementById('export-quick-start-btn');
  quickStart?.addEventListener('click', () => runExport());

  applyCompressPreset('web');
  syncExportControlsUI();
  syncExportModeUI();
  updateExportSummary();
}

export function updateExportSummary() {
  const durationEl = document.getElementById('summary-duration');
  const originEl = document.getElementById('summary-origin');
  const outputEl = document.getElementById('summary-output');
  const sourceSizeEl = document.getElementById('summary-source-size');
  const sizeEl = document.getElementById('summary-size');
  const savingsEl = document.getElementById('summary-savings');
  const projectEl = document.getElementById('export-project-name');

  if (projectEl) projectEl.textContent = appState.project;

  const file = appState.files.find(isVideoFile);
  const settings = appState.exportSettings;
  const res = RESOLUTION_PRESETS[settings.resolution];
  const fmt = FORMAT_META[settings.format];

  if (!file) {
    if (durationEl) durationEl.textContent = '—';
    if (originEl) originEl.textContent = 'Sin vídeo importado';
    if (outputEl) outputEl.textContent = '—';
    if (sourceSizeEl) sourceSizeEl.textContent = '—';
    if (sizeEl) sizeEl.textContent = '—';
    if (savingsEl) savingsEl.textContent = '';
    return;
  }

  const duration =
    appState.videoMeta?.duration ||
    document.getElementById('editor-preview-video')?.duration ||
    0;

  if (durationEl) durationEl.textContent = formatDuration(duration);
  if (originEl) {
    const dim = appState.videoMeta
      ? `${appState.videoMeta.width}×${appState.videoMeta.height}`
      : '—';
    const shortName = file.name.length > 18 ? file.name.slice(0, 16) + '…' : file.name;
    originEl.textContent = `${shortName} (${dim})`;
    originEl.title = file.name;
  }
  if (sourceSizeEl) sourceSizeEl.textContent = formatFileSize(file.size);

  const fpsLabel =
    settings.format === 'gif' ? `${getGifFps()} fps` : `${settings.fps} fps`;
  if (outputEl) {
    outputEl.textContent = `${fmt.label} · ${res.label} · ${fpsLabel}`;
    outputEl.title = fmt.codec;
  }

  const estimated = estimateExportSize(file.size, duration, settings);
  const minEst = estimated * 0.85;
  const maxEst = estimated * 1.15;

  if (sizeEl) {
    if (minEst >= maxEst * 0.95) {
      sizeEl.textContent = `~ ${formatFileSize(estimated)}`;
    } else {
      sizeEl.textContent = `~ ${formatFileSize(minEst)} – ${formatFileSize(maxEst)}`;
    }
    sizeEl.classList.toggle('text-error', estimated > file.size * 1.1);
    sizeEl.classList.toggle('text-primary', estimated <= file.size * 1.1);
  }

  if (savingsEl) {
    const diff = file.size - estimated;
    const pct = Math.round((diff / file.size) * 100);
    if (settings.format === 'gif' && estimated > file.size) {
      savingsEl.textContent = `El GIF puede pesar ~${formatFileSize(estimated - file.size)} más que el original (animación sin compresión temporal).`;
      savingsEl.classList.add('text-error');
    } else if (pct > 2) {
      savingsEl.textContent = `Ahorro estimado: ~${pct}% (${formatFileSize(diff)} menos)`;
      savingsEl.classList.remove('text-error');
    } else if (pct < -2) {
      savingsEl.textContent = `El archivo podría crecer ~${Math.abs(pct)}% con estos ajustes`;
      savingsEl.classList.add('text-error');
    } else {
      savingsEl.textContent = 'Tamaño similar al original';
      savingsEl.classList.remove('text-error');
    }
    const mins = estimateEncodeMinutes(duration);
    if (mins && duration > 0) {
      const speedTip =
        appState.exportSettings.format === 'webm' || appState.exportSettings.format === 'gif'
          ? ' WEBM/GIF son lentos en el navegador; usa MP4 + preset Web para ir más rápido.'
          : appState.exportMode === 'quick'
            ? ''
            : ' Modo rápido o 720p acorta el tiempo.';
      savingsEl.textContent += ` · Est. ~${mins} min en navegador.${speedTip}`;
    }
  }
}

function buildFfmpegArgs(inputName, outputName) {
  const { format, fps, exportAudio } = appState.exportSettings;
  const scale = getScaleFilter();

  if (format === 'gif') {
    const gifFps = Math.min(getGifFps(), 12);
    const w = getGifWidth();
    const colors = appState.exportSettings.quality === 'low' ? 64 : 96;
    return [
      '-i',
      inputName,
      '-vf',
      `fps=${gifFps},scale=${w}:-1:flags=fast_bilinear,split[s0][s1];[s0]palettegen=max_colors=${colors}:stats_mode=diff[p];[s1][p]paletteuse`,
      '-loop',
      '0',
      outputName,
    ];
  }

  const args = ['-i', inputName, '-vf', scale];
  const fastEncode =
    appState.exportMode === 'quick' || appState.exportSettings.quality === 'low';

  if (format === 'webm') {
    /* VP8 + realtime es mucho más rápido que VP9 en el navegador */
    args.push(
      '-c:v',
      'libvpx',
      '-crf',
      fastEncode ? '36' : getVp9Crf(),
      '-b:v',
      '1M',
      '-deadline',
      'realtime',
      '-cpu-used',
      fastEncode ? '8' : '5'
    );
    if (exportAudio) {
      args.push('-c:a', 'libopus', '-b:a', fastEncode ? '96k' : '128k');
    } else {
      args.push('-an');
    }
  } else {
    args.push(
      '-c:v',
      'libx264',
      '-crf',
      getCrf(),
      '-preset',
      getX264Preset(),
      '-movflags',
      '+faststart'
    );
    if (exportAudio) {
      args.push('-c:a', 'aac', '-b:a', fastEncode ? '128k' : '192k');
    } else {
      args.push('-an');
    }
  }

  if (format !== 'gif') {
    args.push('-r', String(fastEncode ? Math.min(fps, 30) : fps));
  }

  args.push(outputName);
  return args;
}

async function loadFfmpeg() {
  if (ffmpegInstance) return ffmpegInstance;
  if (ffmpegLoading) {
    while (ffmpegLoading) await new Promise((r) => setTimeout(r, 200));
    return ffmpegInstance;
  }
  ffmpegLoading = true;
  const progressEl = document.getElementById('export-progress');
  const progressText = document.getElementById('export-progress-text');
  if (progressEl) progressEl.classList.remove('hidden');
  if (progressText) progressText.textContent = 'Cargando motor FFmpeg (~30 MB)...';

  try {
  /*
   * FFmpeg DEBE importarse desde esta carpeta (mismo origen que Live Server).
   * Si se importa desde cdn.jsdelivr, classes.js crea el Worker con
   * import.meta.url del CDN → SecurityError cross-origin.
   */
  const { FFmpeg } = await import(new URL('./vendor/ffmpeg-esm/index.js', import.meta.url));
  const { fetchFile } = await import(
    'https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.js'
  );

  const coreJs = new URL('./vendor/ffmpeg/ffmpeg-core.js', import.meta.url).href;
  const coreWasm = new URL('./vendor/ffmpeg/ffmpeg-core.wasm', import.meta.url).href;

  const ffmpeg = new FFmpeg();
  ffmpeg.on('progress', ({ progress, time }) => {
    const pct = Math.round((progress || 0) * 100);
    const bar = document.getElementById('export-progress-bar');
    if (bar) bar.style.width = `${Math.min(99, pct)}%`;
    if (progressText) {
      const timeHint = time ? ` · ${Math.round(time / 1000)}s` : '';
      progressText.textContent = `Codificando... ${pct}%${timeHint}`;
    }
  });
  ffmpeg.on('log', ({ message }) => {
    if (progressText && /time=/.test(message)) {
      progressText.textContent = `Codificando... ${message.trim().slice(-40)}`;
    }
  });

  if (progressText) progressText.textContent = 'Iniciando motor FFmpeg local...';

  await ffmpeg.load({
    coreURL: coreJs,
    wasmURL: coreWasm,
  });

  ffmpegInstance = { ffmpeg, fetchFile };
  ffmpegLoading = false;
  return ffmpegInstance;
  } catch (loadErr) {
    ffmpegInstance = null;
    ffmpegLoading = false;
    throw loadErr;
  }
}

async function runExport() {
  const file = appState.files.find(isVideoFile);
  const progressEl = document.getElementById('export-progress');
  const progressText = document.getElementById('export-progress-text');
  const startBtn = document.getElementById('export-start-btn');
  const quickStartBtn = document.getElementById('export-quick-start-btn');
  const bar = document.getElementById('export-progress-bar');

  if (!file) {
    alert('Importa un vídeo en Librería antes de exportar.');
    showView('libreria');
    return;
  }

  const fmt = FORMAT_META[appState.exportSettings.format];
  const ext = fmt.ext;
  const outputName = `output.${ext}`;

  if (appState.exportSettings.format === 'gif' && (appState.videoMeta?.duration || 0) > 120) {
    const ok = confirm(
      'GIFs largos (>2 min) pueden ser muy pesados y tardar mucho. ¿Continuar?'
    );
    if (!ok) return;
  }

  try {
    startBtn?.setAttribute('disabled', 'true');
    quickStartBtn?.setAttribute('disabled', 'true');
    if (progressEl) progressEl.classList.remove('hidden');
    if (bar) bar.style.width = '0%';
    if (progressText) progressText.textContent = 'Preparando...';

    const { ffmpeg, fetchFile } = await loadFfmpeg();
    const inputName = 'input' + (file.name.match(/\.[^.]+$/)?.[0] || '.mp4');

    await ffmpeg.writeFile(inputName, await fetchFile(file));

    const args = buildFfmpegArgs(inputName, outputName);
    const estMin = estimateEncodeMinutes(appState.videoMeta?.duration);
    const t0 = Date.now();
    if (progressText) {
      progressText.textContent = estMin
        ? `Codificando ${fmt.label}… (puede tardar ~${estMin} min en el navegador, no cierres la pestaña)`
        : `Codificando ${fmt.label}…`;
    }
    await ffmpeg.exec(args);
    const elapsed = Math.round((Date.now() - t0) / 1000);

    const data = await ffmpeg.readFile(outputName);
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    const mime =
      ext === 'webm'
        ? 'video/webm'
        : ext === 'gif'
          ? 'image/gif'
          : 'video/mp4';
    const blob = new Blob([bytes.buffer], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vorex_${file.name.replace(/\.[^.]+$/, '')}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);

    try {
      await ffmpeg.deleteFile(inputName);
      await ffmpeg.deleteFile(outputName);
    } catch {
      /* ignore cleanup */
    }

    if (progressText) {
      progressText.textContent = `Listo en ${elapsed}s — ${formatFileSize(blob.size)} descargado`;
    }
    if (bar) bar.style.width = '100%';

    const finalSizeEl = document.getElementById('summary-size');
    if (finalSizeEl) finalSizeEl.textContent = formatFileSize(blob.size);
  } catch (err) {
    console.error(err);
    const isNetwork =
      err.message?.includes('404') ||
      err.message?.includes('fetch') ||
      err.message?.includes('Failed to load');
    const hint = isNetwork
      ? '\n\nComprueba tu conexión a internet (FFmpeg se descarga del CDN la primera vez).'
      : err.message?.includes('Worker') || err.message?.includes('origin')
        ? '\n\nRecarga con Ctrl+F5. Debe abrirse con Live Server, no como archivo local.'
        : '';
    alert(
      `Error al exportar ${fmt.label}. Prueba 720p, calidad baja, o un vídeo de menos de 1 minuto.${hint}\n\n` +
        (err.message || err)
    );
    if (progressText) progressText.textContent = 'Error en exportación';
  } finally {
    startBtn?.removeAttribute('disabled');
    quickStartBtn?.removeAttribute('disabled');
  }
}

function init() {
  initNav();
  initLibrary();
  initExport();
  showView('proyectos');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
