/* Resala Nasr City: PDF.js canvas-only committee guide presentation viewer.
   Displays slides one after another with arrow/keyboard/swipe navigation,
   progress bar, fullscreen mode, and lazily rendered thumbnail strip.
   No iframe, embed, object, or browser PDF viewer. */
import * as pdfjsLib from './vendor/pdfjs/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdfjs/pdf.worker.min.mjs';

const GUIDES = {
  hr: { name: 'لجنة HR', file: 'guides/hr.pdf' },
  lab: { name: 'لجنة المعمل', file: 'guides/lab.pdf' },
  media: { name: 'لجنة الميديا', file: 'guides/media.pdf' },
  dental: { name: 'لجنة الأسنان', file: 'guides/dental.pdf' },
  awareness: { name: 'لجنة التوعية', file: 'guides/awareness.pdf' },
  organization: { name: 'لجنة التنظيم', file: 'guides/organization.pdf' },
  'kids-party': { name: 'لجنة حفلة الأطفال', file: 'guides/kids-party.pdf' },
  doctors: { name: 'لجنة الدكاترة', file: 'guides/doctors.pdf' },
  clinics: { name: 'لجنة العيادات', file: 'guides/clinics.pdf' },
  pharmacy: { name: 'لجنة الصيدلية', file: 'guides/pharmacy.pdf' },
};

const titleEl = document.getElementById('gv-title');
const countEl = document.getElementById('gv-count');
const fsBtn = document.getElementById('gv-fs');
const loadingEl = document.getElementById('gv-loading');
const errorEl = document.getElementById('gv-error');
const errorMsgEl = document.getElementById('gv-error-msg');
const deckEl = document.getElementById('gv-deck');
const stageWrapEl = document.getElementById('gv-stage-wrap');
const stageEl = document.getElementById('gv-stage');
const stagePhEl = document.getElementById('gv-stage-ph');
const mainCanvas = document.getElementById('gv-canvas');
const prevBtn = document.getElementById('gv-prev');
const nextBtn = document.getElementById('gv-next');
const prevSideBtn = document.getElementById('gv-prev-side');
const nextSideBtn = document.getElementById('gv-next-side');
const progBarEl = document.getElementById('gv-prog-bar');
const progFillEl = document.getElementById('gv-prog-fill');
const slideLabelEl = document.getElementById('gv-slide-label');
const thumbsEl = document.getElementById('gv-thumbs');

function showError(msg) {
  loadingEl.hidden = true;
  deckEl.hidden = true;
  errorMsgEl.textContent = msg;
  errorEl.hidden = false;
  countEl.textContent = '0 / 0';
}

function getSlug() {
  const params = new URLSearchParams(window.location.search);
  return (params.get('c') || '').trim().toLowerCase();
}

const slug = getSlug();
const guide = Object.prototype.hasOwnProperty.call(GUIDES, slug) ? GUIDES[slug] : null;

if (!guide) {
  document.title = 'دليل غير موجود | قوافل طبية رسالة – فرع مدينة نصر';
  titleEl.textContent = 'دليل اللجنة';
  showError('لم يتم العثور على الدليل المطلوب. ارجع إلى صفحة دليل اللجان واختر لجنة صحيحة.');
} else {
  initPresentation(guide);
}

async function initPresentation(entry) {
  document.title = `دليل ${entry.name} | قوافل طبية رسالة – فرع مدينة نصر`;
  titleEl.textContent = `دليل ${entry.name}`;

  let pdfDoc;
  try {
    const loadingTask = pdfjsLib.getDocument({
      url: entry.file,
      cMapUrl: './vendor/pdfjs/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: './vendor/pdfjs/standard_fonts/',
      disableFontFace: true,
      useSystemFonts: false,
    });
    pdfDoc = await loadingTask.promise;
  } catch (err) {
    console.error('PDF load error:', err);
    showError('حدث خطأ أثناء تحميل ملف الدليل. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.');
    return;
  }

  const totalSlides = pdfDoc.numPages;
  if (!totalSlides) {
    showError('ملف الدليل لا يحتوي على شرائح قابلة للعرض.');
    return;
  }

  // Size stage from slide 1 aspect ratio
  let defaultAspect = 16 / 9;
  try {
    const p1 = await pdfDoc.getPage(1);
    const vp1 = p1.getViewport({ scale: 1 });
    defaultAspect = vp1.width / vp1.height;
  } catch {
    // keep 16:9 default
  }

  stageEl.style.aspectRatio = String(defaultAspect);
  stageEl.style.setProperty('--gv-ar', String(defaultAspect));
  loadingEl.hidden = true;
  deckEl.hidden = false;
  fsBtn.hidden = false;

  let currentSlide = 1;
  let activeRenderId = 0;
  let activeTask = null;
  // Cache offscreen rendered canvases for quick back/next switching (limited LRU)
  const slideCache = new Map();
  const MAX_CACHED_SLIDES = 7;

  // Build thumbnail strip
  const thumbButtons = [];
  const thumbStates = new Map();

  for (let i = 1; i <= totalSlides; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gv-thumb';
    btn.dataset.slide = String(i);
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', i === 1 ? 'true' : 'false');
    btn.setAttribute('aria-label', `شريحة ${i} من ${totalSlides}`);

    const box = document.createElement('span');
    box.className = 'gv-thumb-box';
    box.style.aspectRatio = String(defaultAspect);

    const tCanvas = document.createElement('canvas');
    tCanvas.className = 'gv-thumb-canvas';
    tCanvas.dir = 'ltr';
    box.appendChild(tCanvas);

    const num = document.createElement('span');
    num.className = 'gv-thumb-num';
    num.textContent = String(i);

    btn.appendChild(box);
    btn.appendChild(num);
    btn.addEventListener('click', () => goToSlide(i));
    thumbsEl.appendChild(btn);

    thumbButtons.push(btn);
    thumbStates.set(btn, { slideNum: i, canvas: tCanvas, rendered: false, rendering: false });
  }

  async function renderSlideToOffscreen(slideNum, targetWidth) {
    const cached = slideCache.get(slideNum);
    if (cached && Math.abs(cached.targetWidth - targetWidth) < 40) {
      // Refresh LRU order
      slideCache.delete(slideNum);
      slideCache.set(slideNum, cached);
      return cached;
    }

    const page = await pdfDoc.getPage(slideNum);
    const baseVp = page.getViewport({ scale: 1 });
    const aspect = baseVp.width / baseVp.height;

    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
    const cssScale = targetWidth / baseVp.width;
    const viewport = page.getViewport({ scale: cssScale * dpr });

    const offscreen = document.createElement('canvas');
    offscreen.width = Math.floor(viewport.width);
    offscreen.height = Math.floor(viewport.height);

    const ctx = offscreen.getContext('2d', { alpha: false });
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';

    const task = page.render({ canvasContext: ctx, viewport });
    activeTask = task;
    await task.promise;
    if (activeTask === task) activeTask = null;

    const entryData = { canvas: offscreen, aspect, targetWidth };
    slideCache.set(slideNum, entryData);
    while (slideCache.size > MAX_CACHED_SLIDES) {
      const oldestKey = slideCache.keys().next().value;
      slideCache.delete(oldestKey);
    }
    return entryData;
  }

  function paintFromOffscreen(entryData) {
    stageEl.style.aspectRatio = String(entryData.aspect);
    stageEl.style.setProperty('--gv-ar', String(entryData.aspect));
    mainCanvas.width = entryData.canvas.width;
    mainCanvas.height = entryData.canvas.height;
    const ctx = mainCanvas.getContext('2d', { alpha: false });
    ctx.direction = 'ltr';
    ctx.drawImage(entryData.canvas, 0, 0);
  }

  function preloadNeighbor(slideNum, targetWidth) {
    if (slideNum < 1 || slideNum > totalSlides || slideCache.has(slideNum)) return;
    pdfDoc.getPage(slideNum).then((page) => {
      const baseVp = page.getViewport({ scale: 1 });
      const aspect = baseVp.width / baseVp.height;
      const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
      const cssScale = targetWidth / baseVp.width;
      const viewport = page.getViewport({ scale: cssScale * dpr });
      const offscreen = document.createElement('canvas');
      offscreen.width = Math.floor(viewport.width);
      offscreen.height = Math.floor(viewport.height);
      const ctx = offscreen.getContext('2d', { alpha: false });
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      return page.render({ canvasContext: ctx, viewport }).promise.then(() => {
        if (!slideCache.has(slideNum)) {
          slideCache.set(slideNum, { canvas: offscreen, aspect, targetWidth });
          while (slideCache.size > MAX_CACHED_SLIDES) {
            const oldestKey = slideCache.keys().next().value;
            slideCache.delete(oldestKey);
          }
        }
      });
    }).catch(() => {});
  }

  function updateUI() {
    countEl.textContent = `${currentSlide} / ${totalSlides}`;
    slideLabelEl.textContent = `شريحة ${currentSlide} من ${totalSlides}`;
    const pct = totalSlides > 1 ? (currentSlide / totalSlides) * 100 : 100;
    progFillEl.style.width = `${pct}%`;
    progBarEl.setAttribute('aria-valuemax', String(totalSlides));
    progBarEl.setAttribute('aria-valuenow', String(currentSlide));

    const atStart = currentSlide <= 1;
    const atEnd = currentSlide >= totalSlides;
    prevBtn.disabled = atStart;
    prevSideBtn.disabled = atStart;
    nextBtn.disabled = atEnd;
    nextSideBtn.disabled = atEnd;

    thumbButtons.forEach((btn, idx) => {
      const isCur = idx + 1 === currentSlide;
      btn.classList.toggle('is-active', isCur);
      btn.setAttribute('aria-selected', isCur ? 'true' : 'false');
      if (isCur) {
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    });
  }

  async function renderCurrentSlide(animate) {
    const renderId = ++activeRenderId;
    const targetWidth = Math.max(320, Math.floor(stageEl.clientWidth || deckEl.clientWidth || window.innerWidth));

    if (!slideCache.has(currentSlide)) {
      stageEl.classList.remove('is-ready');
      stagePhEl.textContent = `جاري تجهيز شريحة ${currentSlide}...`;
    }

    if (activeTask && typeof activeTask.cancel === 'function') {
      try { activeTask.cancel(); } catch {}
    }

    try {
      const data = await renderSlideToOffscreen(currentSlide, targetWidth);
      if (renderId !== activeRenderId) return;

      paintFromOffscreen(data);
      stageEl.classList.add('is-ready');
      stageEl.classList.remove('is-error');
      mainCanvas.setAttribute('aria-label', `دليل ${entry.name} - شريحة ${currentSlide} من ${totalSlides}`);

      if (animate) {
        stageEl.classList.remove('is-anim');
        void stageEl.offsetWidth;
        stageEl.classList.add('is-anim');
      }

      preloadNeighbor(currentSlide + 1, targetWidth);
      preloadNeighbor(currentSlide - 1, targetWidth);
    } catch (err) {
      if (err && err.name === 'RenderingCancelledException') return;
      if (renderId !== activeRenderId) return;
      console.error('Slide render error:', currentSlide, err);
      stagePhEl.textContent = `تعذر عرض شريحة ${currentSlide}`;
      stageEl.classList.add('is-error');
    }
  }

  function goToSlide(n, animate = true) {
    const clamped = Math.max(1, Math.min(totalSlides, n));
    if (clamped === currentSlide && stageEl.classList.contains('is-ready')) return;
    currentSlide = clamped;
    updateUI();
    renderCurrentSlide(animate);
  }

  // Lazy-render thumbnails via IntersectionObserver
  async function renderThumb(btn) {
    const st = thumbStates.get(btn);
    if (!st || st.rendered || st.rendering) return;
    st.rendering = true;
    try {
      const page = await pdfDoc.getPage(st.slideNum);
      const baseVp = page.getViewport({ scale: 1 });
      const thumbWidth = 220;
      const scale = thumbWidth / baseVp.width;
      const viewport = page.getViewport({ scale });
      st.canvas.width = Math.floor(viewport.width);
      st.canvas.height = Math.floor(viewport.height);
      const ctx = st.canvas.getContext('2d', { alpha: false });
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      await page.render({ canvasContext: ctx, viewport }).promise;
      st.rendered = true;
      btn.classList.add('is-loaded');
    } catch {
      // ignore thumb failure
    } finally {
      st.rendering = false;
    }
  }

  if ('IntersectionObserver' in window) {
    const thumbObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            renderThumb(en.target);
            thumbObs.unobserve(en.target);
          }
        });
      },
      { root: thumbsEl, rootMargin: '0px 240px' }
    );
    thumbButtons.forEach((btn) => thumbObs.observe(btn));
  } else {
    thumbButtons.forEach((btn) => renderThumb(btn));
  }

  // Button navigation
  prevBtn.addEventListener('click', () => goToSlide(currentSlide - 1));
  prevSideBtn.addEventListener('click', () => goToSlide(currentSlide - 1));
  nextBtn.addEventListener('click', () => goToSlide(currentSlide + 1));
  nextSideBtn.addEventListener('click', () => goToSlide(currentSlide + 1));

  // Keyboard navigation (RTL aware: ArrowLeft advances to next slide, ArrowRight goes back)
  document.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault();
      goToSlide(currentSlide + 1);
    } else if (e.key === 'ArrowRight' || e.key === 'PageUp') {
      e.preventDefault();
      goToSlide(currentSlide - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      goToSlide(1);
    } else if (e.key === 'End') {
      e.preventDefault();
      goToSlide(totalSlides);
    } else if (e.key === 'Escape' && document.body.classList.contains('gv-fs-active')) {
      exitFullscreen();
    }
  });

  // Touch swipe navigation on the stage (RTL: swipe right -> next slide, swipe left -> prev slide?
  // Standard mobile deck feel: swipe left OR swipe right moves smoothly; on Arabic RTL galleries:
  // swiping right (dx > 40) brings the previous or next; intuitively on RTL horizontal decks:
  // let's make swipe left -> next slide & swipe right -> prev slide, matching standard Touch slider muscle memory)
  let touchStartX = 0;
  let touchStartY = 0;
  stageEl.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  stageEl.addEventListener('touchend', (e) => {
    if (!e.changedTouches || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx > 0) goToSlide(currentSlide + 1);
      else goToSlide(currentSlide - 1);
    }
  }, { passive: true });

  // Fullscreen support with CSS fallback
  function updateFsBtn(active) {
    document.body.classList.toggle('gv-fs-active', active);
    const labelSpan = fsBtn.querySelector('span');
    if (labelSpan) labelSpan.textContent = active ? 'إنهاء ملء الشاشة' : 'ملء الشاشة';
    fsBtn.setAttribute('aria-label', active ? 'إنهاء ملء الشاشة' : 'عرض بملء الشاشة');
  }

  function exitFullscreen() {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    updateFsBtn(false);
    setTimeout(() => renderCurrentSlide(false), 80);
  }

  fsBtn.addEventListener('click', () => {
    const isFs = Boolean(document.fullscreenElement) || document.body.classList.contains('gv-fs-active');
    if (isFs) {
      exitFullscreen();
      return;
    }
    if (deckEl.requestFullscreen) {
      deckEl.requestFullscreen().then(() => {
        updateFsBtn(true);
        setTimeout(() => renderCurrentSlide(false), 120);
      }).catch(() => {
        updateFsBtn(true);
        setTimeout(() => renderCurrentSlide(false), 80);
      });
    } else {
      updateFsBtn(true);
      setTimeout(() => renderCurrentSlide(false), 80);
    }
  });

  document.addEventListener('fullscreenchange', () => {
    updateFsBtn(Boolean(document.fullscreenElement));
    setTimeout(() => renderCurrentSlide(false), 120);
  });

  // Re-render current slide on significant width change
  let lastWidth = Math.floor(stageEl.clientWidth || deckEl.clientWidth || window.innerWidth);
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const nextWidth = Math.floor(stageEl.clientWidth || deckEl.clientWidth || window.innerWidth);
      if (Math.abs(nextWidth - lastWidth) < 40) return;
      lastWidth = nextWidth;
      slideCache.clear();
      renderCurrentSlide(false);
    }, 200);
  });

  // Initial render
  updateUI();
  renderCurrentSlide(false);
}
