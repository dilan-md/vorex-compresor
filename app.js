/**
 * VOREX Studio — SPA router, library, export UI, ffmpeg.wasm (Fase 2)
 */

export const appState = {
  currentView: 'proyectos',
  files: [],
  selectedFileIndex: 0,
  project: 'Proyecto_Final_v3.vpx',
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

let ffmpegInstance = null;
let ffmpegLoading = false;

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
    const isActive =
      nav === viewName || (nav === 'compresor' && viewName === 'exportar');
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
    const isActive =
      nav === viewName || (nav === 'compresor' && viewName === 'exportar');
    link.className = isActive ? MOB_NAV_ACTIVE : MOB_NAV_INACTIVE;
    const icon = link.querySelector('.material-symbols-outlined');
    if (icon) {
      icon.style.fontVariationSettings = isActive ? "'FILL' 1" : "'FILL' 0";
    }
  });

  if (viewName === 'editor') updateEditorPreview();
  if (viewName === 'exportar') updateExportSummary();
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
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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
      'manga-panel p-4 flex gap-4 items-center group cursor-pointer relative overflow-hidden';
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

function addFiles(fileList) {
  const incoming = Array.from(fileList).filter(
    (f) => f.type.startsWith('video/') || f.type.startsWith('audio/') || /\.(mp4|webm|mov|mkv|avi|wav|mp3|m4a)$/i.test(f.name)
  );
  if (!incoming.length) return;
  appState.files.push(...incoming);
  if (appState.selectedFileIndex >= appState.files.length) {
    appState.selectedFileIndex = 0;
  }
  renderFileQueue();
  updateExportSummary();
}

function removeFile(index) {
  appState.files.splice(index, 1);
  if (appState.selectedFileIndex >= appState.files.length) {
    appState.selectedFileIndex = Math.max(0, appState.files.length - 1);
  }
  renderFileQueue();
  updateEditorPreview();
  updateExportSummary();
}

function clearQueue() {
  appState.files = [];
  appState.selectedFileIndex = 0;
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

  dropZone.addEventListener('drop', (e) => {
    addFiles(e.dataTransfer.files);
  });

  fileInput.addEventListener('change', (e) => {
    addFiles(e.target.files);
    fileInput.value = '';
  });

  clearBtn?.addEventListener('click', clearQueue);

  importAllBtn?.addEventListener('click', () => {
    if (appState.files.length) showView('exportar');
  });

  renderFileQueue();
}

function initExport() {
  const qualityBar = document.getElementById('quality-bar');
  const qualityLabel = document.getElementById('quality-label');
  const formatBtns = document.querySelectorAll('[data-format]');
  const fpsBtns = document.querySelectorAll('[data-fps]');
  const resolutionSelect = document.getElementById('export-resolution');
  const exportCheckboxes = document.querySelectorAll('#view-exportar label.cursor-pointer');
  const startBtn = document.getElementById('export-start-btn');

  const qualityMap = {
    low: { label: 'Baja (5 Mbps)', key: 'low' },
    medium: { label: 'Media (15 Mbps)', key: 'medium' },
    high: { label: 'Alta (30 Mbps)', key: 'high' },
  };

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
    if (qualityLabel && qualityMap[level]) {
      qualityLabel.textContent = qualityMap[level].label;
    }
  }

  qualityBar?.querySelectorAll('[data-quality]').forEach((el) => {
    el.addEventListener('click', () => setQuality(el));
  });

  formatBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      formatBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      appState.exportSettings.format = btn.dataset.format;
    });
  });

  fpsBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      fpsBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      appState.exportSettings.fps = Number(btn.dataset.fps);
    });
  });

  resolutionSelect?.addEventListener('change', () => {
    const val = resolutionSelect.value;
    if (val.includes('3840')) appState.exportSettings.resolution = '4k';
    else if (val.includes('1280')) appState.exportSettings.resolution = '720p';
    else appState.exportSettings.resolution = '1080p';
    updateExportSummary();
  });

  exportCheckboxes.forEach((cb) => {
    cb.addEventListener('click', (e) => {
      e.preventDefault();
      const icon = cb.querySelector('.material-symbols-outlined');
      if (!icon) return;
      const on = icon.classList.contains('opacity-0');
      icon.classList.toggle('opacity-0', !on);
      icon.classList.toggle('opacity-100', on);
      if (cb.textContent.includes('Audio')) {
        appState.exportSettings.exportAudio = on;
      }
    });
  });

  startBtn?.addEventListener('click', () => runExport());

  updateExportSummary();
}

export function updateExportSummary() {
  const durationEl = document.getElementById('summary-duration');
  const originEl = document.getElementById('summary-origin');
  const sizeEl = document.getElementById('summary-size');
  const projectEl = document.getElementById('export-project-name');
  const video = document.getElementById('editor-preview-video');

  if (projectEl) projectEl.textContent = appState.project;

  const file = appState.files.find(isVideoFile);
  if (!file) {
    if (durationEl) durationEl.textContent = '—';
    if (originEl) originEl.textContent = 'Sin vídeo importado';
    if (sizeEl) sizeEl.textContent = '—';
    return;
  }

  if (originEl) {
    originEl.innerHTML = `${file.name}<br/>${formatFileSize(file.size)}`;
  }

  const q = appState.exportSettings.quality;
  const mult = q === 'low' ? 0.15 : q === 'medium' ? 0.35 : 0.55;
  const est = file.size * mult;
  if (sizeEl) sizeEl.textContent = `~ ${formatFileSize(est)}`;

  const setDuration = () => {
    if (!durationEl || !video?.duration) return;
    const d = video.duration;
    const h = Math.floor(d / 3600);
    const m = Math.floor((d % 3600) / 60);
    const s = Math.floor(d % 60);
    durationEl.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (video && video.readyState >= 1) setDuration();
  else if (video) {
    video.addEventListener('loadedmetadata', setDuration, { once: true });
  } else if (durationEl) {
    durationEl.textContent = '—';
  }
}

function getCrf() {
  const q = appState.exportSettings.quality;
  if (q === 'low') return '28';
  if (q === 'medium') return '23';
  return '18';
}

function getScaleFilter() {
  const r = appState.exportSettings.resolution;
  if (r === '4k') return 'scale=3840:2160:force_original_aspect_ratio=decrease';
  if (r === '720p') return 'scale=1280:720:force_original_aspect_ratio=decrease';
  return 'scale=1920:1080:force_original_aspect_ratio=decrease';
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

  const { FFmpeg } = await import(
    'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js'
  );
  const { fetchFile, toBlobURL } = await import(
    'https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.js'
  );

  const base = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm';
  const ffmpeg = new FFmpeg();
  ffmpeg.on('progress', ({ progress }) => {
    if (progressText) {
      progressText.textContent = `Exportando... ${Math.round(progress * 100)}%`;
    }
    const bar = document.getElementById('export-progress-bar');
    if (bar) bar.style.width = `${Math.min(100, Math.round(progress * 100))}%`;
  });

  await ffmpeg.load({
    coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm'),
  });

  ffmpegInstance = { ffmpeg, fetchFile };
  ffmpegLoading = false;
  return ffmpegInstance;
}

async function runExport() {
  const file = appState.files.find(isVideoFile);
  const progressEl = document.getElementById('export-progress');
  const progressText = document.getElementById('export-progress-text');
  const startBtn = document.getElementById('export-start-btn');

  if (!file) {
    alert('Importa un vídeo en Librería antes de exportar.');
    showView('libreria');
    return;
  }

  try {
    startBtn?.setAttribute('disabled', 'true');
    if (progressEl) progressEl.classList.remove('hidden');
    if (progressText) progressText.textContent = 'Preparando...';

    const { ffmpeg, fetchFile } = await loadFfmpeg();
    const inputName = 'input' + (file.name.match(/\.[^.]+$/)?.[0] || '.mp4');
    const outputName = 'output.mp4';

    await ffmpeg.writeFile(inputName, await fetchFile(file));

    const args = [
      '-i',
      inputName,
      '-vf',
      getScaleFilter(),
      '-c:v',
      'libx264',
      '-crf',
      getCrf(),
      '-preset',
      'medium',
      '-r',
      String(appState.exportSettings.fps),
    ];
    if (appState.exportSettings.exportAudio) {
      args.push('-c:a', 'aac', '-b:a', '192k');
    } else {
      args.push('-an');
    }
    args.push(outputName);

    if (progressText) progressText.textContent = 'Codificando...';
    await ffmpeg.exec(args);

    const data = await ffmpeg.readFile(outputName);
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    const blob = new Blob([bytes.buffer], { type: 'video/mp4' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vorex_${file.name.replace(/\.[^.]+$/, '')}_compressed.mp4`;
    a.click();
    URL.revokeObjectURL(url);

    if (progressText) progressText.textContent = 'Exportación completada';
    const bar = document.getElementById('export-progress-bar');
    if (bar) bar.style.width = '100%';
  } catch (err) {
    console.error(err);
    alert(
      'Error al exportar. Prueba un vídeo más corte o usa la app de escritorio (Tauri + FFmpeg) para archivos grandes.\n\n' +
        (err.message || err)
    );
    if (progressText) progressText.textContent = 'Error en exportación';
  } finally {
    startBtn?.removeAttribute('disabled');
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
