/**
 * Ruturaj Madewar — Zero-build vanilla ES module portfolio
 * H3 Minimalist Index Home + W2 Pure White 2-Column Projects Gallery (#projects)
 * Includes hidden GitHub Contents API CMS (#owner or 5-tap copyright trigger).
 */

const REPO_OWNER = 'ruturaj-madewar';
const REPO_NAME = 'ruturaj-madewar.github.io';
const GITHUB_API_BASE = 'https://api.github.com';
const PROJECTS_FILE_PATH = 'projects.json';
const SESSION_TOKEN_KEY = 'rm_portfolio_gh_token';
const SESSION_LAST_ACTIVE_KEY = 'rm_portfolio_gh_ts';
const OWNER_IDLE_TIMEOUT_MS = 15 * 60 * 1000;
const GALLERY_PAGE_SIZE = 12;
const OWNER_PAGE_SIZE = 24;
const CONTACT_EMAIL = 'ruturajmadewar.dev@gmail.com';
const GITHUB_PROFILE_URL = 'https://github.com/ruturaj-madewar';
const MAX_SCREENSHOT_BYTES = 3 * 1024 * 1024;
const MAX_PROJECTS_COUNT = 500;
const MAX_CONTACT_NAME_LEN = 80;
const MAX_CONTACT_MESSAGE_LEN = 2000;
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_CATEGORIES = new Map([
  ['web', 'Web'],
  ['android', 'Android'],
]);
const RELATIVE_IMAGE_PATH_RE = /^images\/[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.(png|jpe?g|webp)$/;
const BLOCKED_ATTRS = new Set(['style', 'srcdoc', 'formaction', 'innerhtml', 'outerhtml']);
const SVG_NS = 'http://www.w3.org/2000/svg';

// Optional Web3Forms endpoint slot (leave empty to use mailto: draft by default).
// 1. Create a free access key at https://web3forms.com
// 2. Replace the empty string below with your public Web3Forms access key.
const WEB3FORMS_ACCESS_KEY = '309bfe7d-3d6d-45ae-8b47-5931447107fd';

// Google Analytics 4 (external gtag.js loaded in index.html; no inline script)
const GA_MEASUREMENT_ID = 'G-2ZT1KQ5YPF';
window.dataLayer = window.dataLayer || [];
function gtag() {
  window.dataLayer.push(arguments);
}
gtag('js', new Date());
gtag('config', GA_MEASUREMENT_ID);

const state = {
  projects: [],
  screen: 'home', // 'home' | 'projects'
  activeCategory: 'All', // 'All' | 'Web' | 'Android'
  searchQuery: '',
  searchOpen: false,
  visibleCount: GALLERY_PAGE_SIZE,
  activeProjectId: null,
  lastFocusedTile: null,
  toastTimer: null,
  closeSheetTimer: null,
  closeOwnerTimer: null,
  tapTimes: [],
  owner: {
    isOpen: false,
    token: '',
    idleTimer: null,
    repoProjects: [],
    fileSha: '',
    searchQuery: '',
    categoryFilter: 'All',
    visibleCount: OWNER_PAGE_SIZE,
    busy: false,
    error: '',
    notice: '',
    mode: 'list', // 'list' | 'edit'
    editingId: null,
    draft: null,
    confirmDeleteId: null,
    uploadingShot: false,
  },
};

const els = {};

/* ==========================================================================
   Safe DOM & Validation Helpers (zero innerHTML, strict URL validation)
   ========================================================================== */

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val === undefined || val === null || val === false) continue;
    if (key === 'className') {
      node.className = String(val);
    } else if (key === 'textContent') {
      node.textContent = String(val);
    } else if (key === 'dataset' && typeof val === 'object') {
      for (const [dKey, dVal] of Object.entries(val)) {
        if (dVal !== undefined && dVal !== null) {
          node.dataset[dKey] = String(dVal);
        }
      }
    } else if (key.startsWith('on')) {
      if (typeof val === 'function') {
        node.addEventListener(key.slice(2).toLowerCase(), val);
      }
    } else if (BLOCKED_ATTRS.has(key.toLowerCase())) {
      continue;
    } else if (val === true) {
      node.setAttribute(key, '');
    } else {
      node.setAttribute(key, String(val));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function clearChildren(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

function createIcon(type, className = 'icon icon-sm') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', type === 'web' || type === 'android' ? '0 0 24 24' : '0 0 16 16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');

  const addPath = (d, strokeWidth = '1.65') => {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', strokeWidth);
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(p);
  };

  const addRect = (x, y, w, h, rx, strokeWidth = '1.5') => {
    const r = document.createElementNS(SVG_NS, 'rect');
    r.setAttribute('x', x);
    r.setAttribute('y', y);
    r.setAttribute('width', w);
    r.setAttribute('height', h);
    r.setAttribute('rx', rx);
    r.setAttribute('stroke', 'currentColor');
    r.setAttribute('stroke-width', strokeWidth);
    svg.appendChild(r);
  };

  if (type === 'arrow-up-right') {
    addPath('M4.5 11.5L11.5 4.5M11.5 4.5H6M11.5 4.5V10');
  } else if (type === 'download') {
    addPath('M8 2.5v7.5M4.75 7.25L8 10.5l3.25-3.25M3 13h10');
  } else if (type === 'share') {
    addPath('M8 9.5V2.75M5.25 5.25L8 2.5l2.75 2.75M3.5 8.5v4a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1v-4', '1.6');
  } else if (type === 'plus') {
    addPath('M8 3.25v9.5M3.25 8h9.5');
  } else if (type === 'close') {
    addPath('M4 4l8 8M12 4l-8 8');
  } else if (type === 'upload') {
    addPath('M8 10.5V3M5 5.75L8 2.75l3 3M3 12.75h10', '1.6');
  } else if (type === 'android') {
    addRect('7', '3', '10', '18', '2.5', '1.5');
    addPath('M10.5 18h3', '1.5');
  } else if (type === 'web') {
    addRect('3', '4.5', '18', '15', '2.5', '1.5');
    addPath('M3 9h18', '1.5');
    addPath('M6.5 6.8h.01M9 6.8h.01', '1.8');
  }

  return svg;
}

function isSafeHttpsUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || /[\u0000-\u001F\u007F\s]/.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function isSafeScreenshotSrc(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) return '';
  if (trimmed.includes('..') || trimmed.includes('\\')) return '';
  const cleanRel = trimmed.startsWith('./') ? trimmed.slice(2) : trimmed;
  if (RELATIVE_IMAGE_PATH_RE.test(cleanRel)) {
    return `./${cleanRel}`;
  }
  return isSafeHttpsUrl(trimmed);
}

function sanitizeErrorText(rawMessage, secret = '') {
  let msg = typeof rawMessage === 'string' && rawMessage.trim() ? rawMessage.trim() : 'Request failed.';
  if (secret && secret.length >= 4) {
    msg = msg.split(secret).join('[redacted]');
  }
  msg = msg.replace(/\b(github_pat_[A-Za-z0-9_]+|gh[pousr]_[A-Za-z0-9_]+)\b/g, '[redacted]');
  return msg.slice(0, 240);
}

function clampString(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeSlug(raw) {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function sanitizeFilenameBase(raw) {
  const cleaned = String(raw || 'screenshot')
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return cleaned || 'screenshot';
}

function normalizeProject(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = sanitizeSlug(typeof raw.id === 'string' && raw.id.trim() ? raw.id : raw.name);
  const name = clampString(raw.name, 100);
  if (!id || !name) return null;

  let category = 'Web';
  if (raw.category !== undefined && raw.category !== null && raw.category !== '') {
    if (typeof raw.category !== 'string') return null;
    const normalizedCat = ALLOWED_CATEGORIES.get(raw.category.trim().toLowerCase());
    if (!normalizedCat) return null;
    category = normalizedCat;
  }

  const tech = Array.isArray(raw.tech)
    ? raw.tech
        .filter((t) => typeof t === 'string')
        .map((t) => t.trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 20)
    : [];

  const changelog = Array.isArray(raw.changelog)
    ? raw.changelog
        .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
        .map((item) => ({
          version: clampString(item.version, 32),
          date: clampString(item.date, 24),
          note: clampString(item.note, 400),
        }))
        .filter((item) => item.version || item.note)
        .slice(0, 50)
    : [];

  const screenshots = Array.isArray(raw.screenshots)
    ? raw.screenshots
        .filter((s) => typeof s === 'string')
        .map((s) => isSafeScreenshotSrc(s))
        .filter(Boolean)
        .slice(0, 12)
    : [];

  return {
    id,
    name,
    version: clampString(raw.version, 32) || 'v1.0',
    category,
    published: raw.published !== false,
    pinned: raw.pinned === true,
    liveUrl: isSafeHttpsUrl(raw.liveUrl),
    apkUrl: isSafeHttpsUrl(raw.apkUrl),
    repoUrl: isSafeHttpsUrl(raw.repoUrl),
    summary: clampString(raw.summary, 240),
    description: clampString(raw.description, 4000),
    tech,
    license: clampString(raw.license, 40),
    changelog,
    screenshots,
  };
}

function getPublishedProjects() {
  const list = state.projects.filter((p) => p.published !== false);
  return [...list].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
}

function currentYearMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function bumpVersionString(version) {
  const raw = String(version || 'v1.0').trim();
  const match = raw.match(/^(v?)(\d+)\.(\d+)(.*)$/i);
  if (match) {
    const [, prefix, major, minor, suffix] = match;
    return `${prefix || 'v'}${major}.${Number(minor) + 1}${suffix || ''}`;
  }
  const intMatch = raw.match(/^(v?)(\d+)$/i);
  if (intMatch) {
    return `${intMatch[1] || 'v'}${Number(intMatch[2]) + 1}.0`;
  }
  return `${raw}.1`;
}

/* ==========================================================================
   Toast & Clipboard Helpers
   ========================================================================== */

function showToast(message) {
  if (!els.toast || !els.toastText) return;
  clearTimeout(state.toastTimer);
  els.toastText.textContent = message;
  els.toast.hidden = false;
  void els.toast.offsetWidth;
  els.toast.classList.add('is-visible');

  state.toastTimer = setTimeout(() => {
    els.toast.classList.remove('is-visible');
    setTimeout(() => {
      if (!els.toast.classList.contains('is-visible')) {
        els.toast.hidden = true;
      }
    }, 180);
  }, 2200);
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    area.style.pointerEvents = 'none';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/* ==========================================================================
   Screen Navigation (iOS Push / Pop between Home and #projects)
   ========================================================================== */

function setScreenInert(screenEl, isInert) {
  if (!screenEl) return;
  if (isInert) {
    screenEl.setAttribute('aria-hidden', 'true');
    if ('inert' in screenEl) screenEl.inert = true;
  } else {
    screenEl.removeAttribute('aria-hidden');
    if ('inert' in screenEl) screenEl.inert = false;
  }
}

function setScrollLockClass(className, active) {
  document.documentElement.classList.toggle(className, active);
  document.body.classList.toggle(className, active);
}

function updateViewportInert() {
  const modalOpen = Boolean(state.activeProjectId) || state.owner.isOpen;
  if (modalOpen) {
    setScreenInert(els.screenHome, true);
    setScreenInert(els.screenProjects, true);
    setScrollLockClass('scroll-locked', true);
  } else {
    setScrollLockClass('scroll-locked', false);
    const projectsActive = state.screen === 'projects';
    setScreenInert(els.screenHome, projectsActive);
    setScreenInert(els.screenProjects, !projectsActive);
  }
}

function showProjectsScreen(pushHash = false) {
  state.screen = 'projects';
  els.appViewport.classList.add('is-projects-open');
  setScrollLockClass('projects-view-open', true);
  updateViewportInert();
  requestAnimationFrame(() => {
    updateDivisionIndicator();
    if (!state.activeProjectId && !state.owner.isOpen && els.galleryBackBtn) {
      els.galleryBackBtn.focus({ preventScroll: true });
    }
  });
  if (pushHash && window.location.hash !== '#projects') {
    history.pushState(null, '', '#projects');
  }
}

function showHomeScreen(updateHash = true) {
  state.screen = 'home';
  els.appViewport.classList.remove('is-projects-open');
  setScrollLockClass('projects-view-open', false);
  setGallerySearchOpen(false);
  updateViewportInert();
  if (updateHash && window.location.hash === '#projects') {
    history.pushState(null, '', `${window.location.pathname}${window.location.search}`);
  }
  if (els.indexProjectsLink) {
    els.indexProjectsLink.focus({ preventScroll: true });
  }
}

/* ==========================================================================
   Gallery Search, Division Tabs & 2-Column Visual Grid
   ========================================================================== */

function updateDivisionIndicator() {
  if (!els.divisionStrip || !els.divisionIndicator) return;
  const activeTab = els.divisionStrip.querySelector('.division-tab[aria-selected="true"]');
  if (!activeTab) return;
  els.divisionIndicator.style.width = `${activeTab.offsetWidth}px`;
  els.divisionIndicator.style.transform = `translate3d(${activeTab.offsetLeft}px, 0, 0)`;
}

function setGallerySearchOpen(open) {
  state.searchOpen = open;
  if (!els.gallerySearchToggle || !els.gallerySearchCollapse) return;
  els.gallerySearchToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  els.gallerySearchCollapse.setAttribute('aria-hidden', open ? 'false' : 'true');
  els.gallerySearchCollapse.classList.toggle('is-open', open);
  if (open && els.projectsSearch) {
    setTimeout(() => els.projectsSearch.focus({ preventScroll: true }), 140);
  }
}

function buildTileVisual(project) {
  const frame = el('div', { className: 'tile-frame' });
  const firstShot =
    project.screenshots && project.screenshots.length > 0
      ? isSafeScreenshotSrc(project.screenshots[0])
      : '';

  if (firstShot) {
    const img = el('img', {
      src: firstShot,
      alt: `${project.name} preview`,
      loading: 'lazy',
      decoding: 'async',
      referrerpolicy: 'no-referrer',
    });
    img.addEventListener('error', () => {
      clearChildren(frame);
      frame.appendChild(
        createIcon(project.category === 'Android' ? 'android' : 'web', 'tile-placeholder-icon')
      );
    });
    frame.appendChild(img);
  } else {
    frame.appendChild(
      createIcon(project.category === 'Android' ? 'android' : 'web', 'tile-placeholder-icon')
    );
  }

  return frame;
}

function renderGallery() {
  if (!els.projectsGrid || !els.galleryEmpty) return;

  const published = getPublishedProjects();
  if (published.length === 0) {
    els.galleryEmpty.hidden = false;
    els.projectsGrid.hidden = true;
    clearChildren(els.projectsGrid);
    if (els.projectsMoreWrap) els.projectsMoreWrap.hidden = true;
    return;
  }

  const query = state.searchQuery.trim().toLowerCase();
  const filtered = published.filter((p) => {
    if (state.activeCategory !== 'All' && p.category !== state.activeCategory) return false;
    if (!query) return true;
    const haystack = [p.name, p.summary, p.description, ...(p.tech || [])].join(' ').toLowerCase();
    return haystack.includes(query);
  });

  if (filtered.length === 0) {
    els.galleryEmpty.hidden = true;
    els.projectsGrid.hidden = false;
    clearChildren(els.projectsGrid);
    els.projectsGrid.appendChild(
      el('div', {
        className: 'empty-state',
        textContent: query
          ? 'No projects match your search.'
          : `No ${state.activeCategory} projects published yet.`,
      })
    );
    if (els.projectsMoreWrap) els.projectsMoreWrap.hidden = true;
    return;
  }

  els.galleryEmpty.hidden = true;
  els.projectsGrid.hidden = false;
  clearChildren(els.projectsGrid);

  const pageItems = filtered.slice(0, state.visibleCount);
  for (const project of pageItems) {
    const tile = el(
      'button',
      {
        type: 'button',
        className: 'project-tile',
        dataset: { projectId: project.id },
        'aria-label': `Open ${project.name}`,
        onClick: (ev) => {
          state.lastFocusedTile = ev.currentTarget;
          openProjectSheet(project.id, true);
        },
      },
      [
        buildTileVisual(project),
        el('span', { className: 'tile-name', textContent: project.name }),
        project.summary
          ? el('span', { className: 'tile-desc', textContent: project.summary })
          : null,
      ]
    );
    els.projectsGrid.appendChild(tile);
  }

  if (els.projectsMoreWrap) {
    const remaining = filtered.length - pageItems.length;
    els.projectsMoreWrap.hidden = remaining <= 0;
    if (els.projectsMoreBtn && remaining > 0) {
      els.projectsMoreBtn.textContent = `Load more (${remaining})`;
    }
  }
}

/* ==========================================================================
   Project Detail Sheet (#project/<id>)
   ========================================================================== */

function buildSheetGallery(project) {
  const validShots = (project.screenshots || [])
    .map((raw) => isSafeScreenshotSrc(raw))
    .filter(Boolean);

  if (validShots.length === 0) return null;

  const mainWrap = el('div', { className: 'sheet-gallery-main' });
  const mainImg = el('img', {
    src: validShots[0],
    alt: `${project.name} screenshot 1`,
    referrerpolicy: 'no-referrer',
  });
  mainImg.addEventListener('error', () => {
    clearChildren(mainWrap);
    mainWrap.appendChild(
      createIcon(project.category === 'Android' ? 'android' : 'web', 'tile-placeholder-icon')
    );
  });
  mainWrap.appendChild(mainImg);

  const wrap = el('div', { className: 'gallery' }, [mainWrap]);

  if (validShots.length > 1) {
    const thumbs = el('div', { className: 'gallery-thumbs' });
    validShots.forEach((src, i) => {
      const thumbImg = el('img', {
        src,
        alt: `${project.name} thumbnail ${i + 1}`,
        loading: 'lazy',
        referrerpolicy: 'no-referrer',
      });
      const thumbBtn = el(
        'button',
        {
          type: 'button',
          className: i === 0 ? 'gallery-thumb is-active' : 'gallery-thumb',
          'aria-label': `Show screenshot ${i + 1}`,
          onClick: () => {
            clearChildren(mainWrap);
            const nextImg = el('img', {
              src,
              alt: `${project.name} screenshot ${i + 1}`,
              referrerpolicy: 'no-referrer',
            });
            nextImg.addEventListener('error', () => {
              clearChildren(mainWrap);
              mainWrap.appendChild(
                createIcon(project.category === 'Android' ? 'android' : 'web', 'tile-placeholder-icon')
              );
            });
            mainWrap.appendChild(nextImg);
            Array.from(thumbs.querySelectorAll('.gallery-thumb')).forEach((b) =>
              b.classList.remove('is-active')
            );
            thumbBtn.classList.add('is-active');
          },
        },
        [thumbImg]
      );
      thumbs.appendChild(thumbBtn);
    });
    wrap.appendChild(thumbs);
  }

  return wrap;
}

function openProjectSheet(projectId, updateHash = false) {
  const project = getPublishedProjects().find((p) => p.id === projectId);
  if (!project || !els.projectOverlay) return;

  if (state.screen !== 'projects') {
    showProjectsScreen(false);
  }

  clearTimeout(state.closeSheetTimer);
  state.activeProjectId = project.id;

  els.sheetTitle.textContent = project.name;
  const metaParts = [project.category, project.version];
  if (project.license) metaParts.push(project.license);
  els.sheetMeta.textContent = metaParts.join(' · ');

  clearChildren(els.sheetBody);

  const gallery = buildSheetGallery(project);
  if (gallery) {
    els.sheetBody.appendChild(gallery);
  }

  if (project.description || project.summary) {
    els.sheetBody.appendChild(
      el('div', {}, [
        el('p', {
          className: 'sheet-description',
          textContent: project.description || project.summary,
        }),
      ])
    );
  }

  if (project.tech && project.tech.length > 0) {
    els.sheetBody.appendChild(
      el('div', {}, [
        el('h3', { className: 'sheet-section-label', textContent: 'Built with' }),
        el('p', { className: 'tech-line', textContent: project.tech.join(' · ') }),
      ])
    );
  }

  if (project.changelog && project.changelog.length > 0) {
    const list = el('div', { className: 'changelog-list' });
    for (const entry of project.changelog) {
      list.appendChild(
        el('div', { className: 'changelog-item' }, [
          el('div', { className: 'changelog-head' }, [
            entry.version
              ? el('span', { className: 'changelog-version', textContent: entry.version })
              : null,
            entry.date ? el('span', { className: 'changelog-date', textContent: entry.date }) : null,
          ]),
          entry.note ? el('p', { className: 'changelog-note', textContent: entry.note }) : null,
        ])
      );
    }
    els.sheetBody.appendChild(
      el('div', {}, [
        el('h3', { className: 'sheet-section-label', textContent: 'Changelog' }),
        list,
      ])
    );
  }

  clearChildren(els.sheetFooter);

  if (project.liveUrl) {
    els.sheetFooter.appendChild(
      el(
        'a',
        {
          href: project.liveUrl,
          target: '_blank',
          rel: 'noopener noreferrer',
          className: 'btn btn-primary',
        },
        [el('span', { textContent: 'Live App' }), createIcon('arrow-up-right')]
      )
    );
  }

  if (project.apkUrl) {
    els.sheetFooter.appendChild(
      el(
        'a',
        {
          href: project.apkUrl,
          target: '_blank',
          rel: 'noopener noreferrer',
          className: 'btn btn-secondary',
        },
        [el('span', { textContent: 'Download APK' }), createIcon('download')]
      )
    );
  }

  if (project.repoUrl) {
    els.sheetFooter.appendChild(
      el(
        'a',
        {
          href: project.repoUrl,
          target: '_blank',
          rel: 'noopener noreferrer',
          className: 'btn btn-secondary',
        },
        [el('span', { textContent: 'GitHub' }), createIcon('arrow-up-right')]
      )
    );
  }

  els.sheetFooter.appendChild(
    el(
      'button',
      {
        type: 'button',
        className: 'btn btn-ghost',
        onClick: async () => {
          const shareUrl = `${window.location.origin}${window.location.pathname}#project/${project.id}`;
          if (navigator.share) {
            try {
              await navigator.share({
                title: project.name,
                text: project.summary || project.name,
                url: shareUrl,
              });
              return;
            } catch (err) {
              if (err && err.name === 'AbortError') return;
            }
          }
          const ok = await copyText(shareUrl);
          showToast(ok ? 'Link copied' : 'Could not copy link');
        },
      },
      [createIcon('share'), el('span', { textContent: 'Share' })]
    )
  );

  els.sheetBody.scrollTop = 0;
  els.projectOverlay.hidden = false;
  updateViewportInert();

  requestAnimationFrame(() => {
    els.projectOverlay.classList.add('is-open');
    els.projectSheet.focus({ preventScroll: true });
  });

  if (updateHash && window.location.hash !== `#project/${project.id}`) {
    history.pushState(null, '', `#project/${project.id}`);
  }
}

function closeProjectSheet(updateHash = true) {
  if (!state.activeProjectId || !els.projectOverlay) return;
  const previousFocus = state.lastFocusedTile;
  state.activeProjectId = null;

  els.projectOverlay.classList.remove('is-open');
  updateViewportInert();

  clearTimeout(state.closeSheetTimer);
  state.closeSheetTimer = setTimeout(() => {
    if (!state.activeProjectId) {
      els.projectOverlay.hidden = true;
    }
  }, 220);

  if (updateHash && window.location.hash.startsWith('#project/')) {
    history.replaceState(null, '', '#projects');
  }

  if (previousFocus && typeof previousFocus.focus === 'function') {
    previousFocus.focus({ preventScroll: true });
  }
}

/* ==========================================================================
   Contact Inline Form
   ========================================================================== */

function setMessageFormOpen(open) {
  if (!els.toggleMessageBtn || !els.messageCollapse) return;
  els.toggleMessageBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  els.messageCollapse.setAttribute('aria-hidden', open ? 'false' : 'true');
  els.messageCollapse.classList.toggle('is-open', open);
  if (open && els.contactName) {
    setTimeout(() => els.contactName.focus({ preventScroll: true }), 160);
  }
}

async function handleContactSubmit(ev) {
  ev.preventDefault();
  const name = els.contactName.value.trim().replace(/[\r\n]+/g, ' ');
  const message = els.contactMessage.value.trim();

  if (!name) {
    els.contactError.textContent = 'Please enter your name.';
    els.contactError.hidden = false;
    els.contactName.focus();
    return;
  }
  if (name.length > MAX_CONTACT_NAME_LEN) {
    els.contactError.textContent = `Name must be ${MAX_CONTACT_NAME_LEN} characters or fewer.`;
    els.contactError.hidden = false;
    els.contactName.focus();
    return;
  }
  if (!message) {
    els.contactError.textContent = 'Please write a short message.';
    els.contactError.hidden = false;
    els.contactMessage.focus();
    return;
  }
  if (message.length > MAX_CONTACT_MESSAGE_LEN) {
    els.contactError.textContent = `Message must be ${MAX_CONTACT_MESSAGE_LEN} characters or fewer.`;
    els.contactError.hidden = false;
    els.contactMessage.focus();
    return;
  }
  els.contactError.hidden = true;

  if (WEB3FORMS_ACCESS_KEY) {
    const submitBtn = els.contactForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: WEB3FORMS_ACCESS_KEY,
          name,
          message,
          subject: `Message from ${name}`,
        }),
      });
      if (!response.ok) throw new Error('Request failed');
      els.contactForm.reset();
      setMessageFormOpen(false);
      showToast('Message sent');
    } catch {
      els.contactError.textContent = 'Could not send right now. Please email directly.';
      els.contactError.hidden = false;
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
    return;
  }

  const subject = encodeURIComponent(`Message from ${name}`);
  const body = encodeURIComponent(`Hi Ruturaj,\n\n${message}\n\n— ${name}`);
  window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  showToast('Opening email draft');
}

/* ==========================================================================
   Hidden Owner CMS — GitHub Contents API (sessionStorage + 15-min timeout)
   ========================================================================== */

function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function bytesToBase64(uint8) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < uint8.length; i += chunk) {
    binary += String.fromCharCode(...uint8.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const clean = String(b64 || '').replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function detectMagicImageType(bytes) {
  if (!bytes || bytes.length < 12) return null;
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

async function ghRequest(path, token, options = {}) {
  const res = await fetch(`${GITHUB_API_BASE}${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    let detail = `GitHub request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data && data.message) detail = data.message;
    } catch {
      // Keep status message
    }
    const err = new Error(sanitizeErrorText(detail, token));
    err.status = res.status;
    throw err;
  }
  if (res.status === 204) return null;
  return res.json();
}

async function fetchRepoProjects(token) {
  await ghRequest(`/repos/${REPO_OWNER}/${REPO_NAME}`, token);
  const fileData = await ghRequest(
    `/repos/${REPO_OWNER}/${REPO_NAME}/contents/${PROJECTS_FILE_PATH}`,
    token
  );
  const parsed = JSON.parse(base64ToUtf8(fileData.content));
  if (!Array.isArray(parsed)) {
    throw new Error('projects.json must contain a JSON array.');
  }
  const normalized = parsed.slice(0, MAX_PROJECTS_COUNT).map(normalizeProject).filter(Boolean);
  state.owner.repoProjects = normalized;
  state.owner.fileSha = fileData.sha;
  state.projects = normalized.map((p) => ({ ...p }));
  renderGallery();
}

async function commitRepoProjects(nextProjects, commitMessage) {
  const token = state.owner.token;
  if (!token) throw new Error('Not authenticated.');

  const payload = `${JSON.stringify(nextProjects, null, 2)}\n`;
  const result = await ghRequest(
    `/repos/${REPO_OWNER}/${REPO_NAME}/contents/${PROJECTS_FILE_PATH}`,
    token,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: commitMessage,
        content: utf8ToBase64(payload),
        sha: state.owner.fileSha,
      }),
    }
  );

  if (result && result.content && result.content.sha) {
    state.owner.fileSha = result.content.sha;
  }
  state.owner.repoProjects = nextProjects.map((p) => ({ ...p }));
  state.projects = nextProjects.map((p) => ({ ...p }));
  renderGallery();
}

async function uploadScreenshotToRepo(projectId, file) {
  const token = state.owner.token;
  if (!token) throw new Error('Not authenticated.');
  if (!file) throw new Error('No file selected.');
  if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
    throw new Error('Only PNG, JPEG, or WebP images are allowed.');
  }
  if (file.size === 0 || file.size > MAX_SCREENSHOT_BYTES) {
    throw new Error('Image must be 3 MB or smaller.');
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectMagicImageType(bytes);
  if (!detected) {
    throw new Error('File header does not match a valid PNG, JPEG, or WebP image.');
  }
  if (detected.mime !== file.type) {
    throw new Error('File extension or MIME type does not match image contents.');
  }

  const safeSlug = sanitizeSlug(projectId) || 'project';
  const baseName = sanitizeFilenameBase(file.name);
  const stamp = Math.floor(Date.now() / 1000);
  const relativePath = `images/${safeSlug}-${baseName}-${stamp}.${detected.ext}`;
  if (!RELATIVE_IMAGE_PATH_RE.test(relativePath)) {
    throw new Error('Generated screenshot filename is not valid.');
  }

  let existingSha;
  try {
    const existing = await ghRequest(
      `/repos/${REPO_OWNER}/${REPO_NAME}/contents/${relativePath}`,
      token
    );
    if (existing && existing.sha) existingSha = existing.sha;
  } catch (err) {
    if (err.status !== 404) throw err;
  }

  const body = {
    message: `Add screenshot ${relativePath}`,
    content: bytesToBase64(bytes),
  };
  if (existingSha) body.sha = existingSha;

  await ghRequest(`/repos/${REPO_OWNER}/${REPO_NAME}/contents/${relativePath}`, token, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  return relativePath;
}

function stopOwnerIdleTimer() {
  if (state.owner.idleTimer) {
    clearTimeout(state.owner.idleTimer);
    state.owner.idleTimer = null;
  }
}

function clearOwnerSession(reasonMessage = '') {
  stopOwnerIdleTimer();
  sessionStorage.removeItem(SESSION_TOKEN_KEY);
  sessionStorage.removeItem(SESSION_LAST_ACTIVE_KEY);
  state.owner.token = '';
  state.owner.repoProjects = [];
  state.owner.fileSha = '';
  state.owner.searchQuery = '';
  state.owner.categoryFilter = 'All';
  state.owner.visibleCount = OWNER_PAGE_SIZE;
  state.owner.mode = 'list';
  state.owner.editingId = null;
  state.owner.draft = null;
  state.owner.confirmDeleteId = null;
  state.owner.notice = '';
  state.owner.error = reasonMessage;
  if (state.owner.isOpen) {
    renderOwnerBody();
  }
}

function isOwnerSessionExpired() {
  const raw = sessionStorage.getItem(SESSION_LAST_ACTIVE_KEY);
  if (!raw) return false;
  const last = Number(raw);
  if (!Number.isFinite(last)) return true;
  return Date.now() - last >= OWNER_IDLE_TIMEOUT_MS;
}

function touchOwnerActivity() {
  if (!state.owner.token) return;
  if (isOwnerSessionExpired()) {
    clearOwnerSession('Session expired after 15 minutes of inactivity. Sign in again to continue.');
    showToast('Signed out due to inactivity');
    return;
  }
  sessionStorage.setItem(SESSION_LAST_ACTIVE_KEY, String(Date.now()));
  stopOwnerIdleTimer();
  state.owner.idleTimer = setTimeout(() => {
    if (state.owner.token) {
      clearOwnerSession('Session expired after 15 minutes of inactivity. Sign in again to continue.');
      showToast('Signed out due to inactivity');
    }
  }, OWNER_IDLE_TIMEOUT_MS);
}

function createEmptyDraft() {
  return {
    id: '',
    name: '',
    version: 'v1.0',
    category: 'Web',
    published: true,
    pinned: false,
    summary: '',
    description: '',
    techText: '',
    license: 'MIT',
    liveUrl: '',
    apkUrl: '',
    repoUrl: '',
    changelog: [{ version: 'v1.0', date: currentYearMonth(), note: 'Initial release.' }],
    screenshots: [],
  };
}

function draftFromProject(project) {
  return {
    id: project.id,
    name: project.name,
    version: project.version,
    category: project.category === 'Android' ? 'Android' : 'Web',
    published: project.published !== false,
    pinned: project.pinned === true,
    summary: project.summary || '',
    description: project.description || '',
    techText: (project.tech || []).join(', '),
    license: project.license || '',
    liveUrl: project.liveUrl || '',
    apkUrl: project.apkUrl || '',
    repoUrl: project.repoUrl || '',
    changelog: (project.changelog || []).map((c) => ({ ...c })),
    screenshots: [...(project.screenshots || [])],
  };
}

function buildProjectFromDraft(draft) {
  const name = draft.name.trim();
  const id = sanitizeSlug(draft.id || name);
  if (!name) throw new Error('Project name is required.');
  if (!id) throw new Error('Valid project ID is required.');

  const liveUrl = draft.liveUrl.trim();
  if (liveUrl && !isSafeHttpsUrl(liveUrl)) {
    throw new Error('Live App URL must start with https://');
  }
  const apkUrl = draft.apkUrl.trim();
  if (apkUrl && !isSafeHttpsUrl(apkUrl)) {
    throw new Error('APK URL must start with https://');
  }
  const repoUrl = draft.repoUrl.trim();
  if (repoUrl && !isSafeHttpsUrl(repoUrl)) {
    throw new Error('GitHub URL must start with https://');
  }

  return normalizeProject({
    id,
    name,
    version: draft.version.trim() || 'v1.0',
    category: draft.category === 'Android' ? 'Android' : 'Web',
    published: draft.published !== false,
    pinned: draft.pinned === true,
    summary: draft.summary.trim(),
    description: draft.description.trim(),
    tech: draft.techText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    license: draft.license.trim(),
    liveUrl,
    apkUrl,
    repoUrl,
    changelog: draft.changelog
      .map((c) => ({
        version: String(c.version || '').trim(),
        date: String(c.date || '').trim(),
        note: String(c.note || '').trim(),
      }))
      .filter((c) => c.version || c.note),
    screenshots: draft.screenshots.filter((s) => Boolean(isSafeScreenshotSrc(s))),
  });
}

function openOwnerModal(updateHash = false) {
  if (!els.ownerOverlay) return;
  if (state.activeProjectId) closeProjectSheet(false);

  clearTimeout(state.closeOwnerTimer);
  state.owner.isOpen = true;
  state.owner.error = '';
  state.owner.notice = '';

  const savedToken = sessionStorage.getItem(SESSION_TOKEN_KEY) || '';
  if (savedToken) {
    if (isOwnerSessionExpired()) {
      clearOwnerSession('Session expired after 15 minutes of inactivity. Sign in again to continue.');
    } else if (!state.owner.token) {
      state.owner.token = savedToken;
      touchOwnerActivity();
    } else {
      touchOwnerActivity();
    }
  }

  els.ownerOverlay.hidden = false;
  updateViewportInert();
  renderOwnerBody();

  requestAnimationFrame(() => {
    els.ownerOverlay.classList.add('is-open');
    els.ownerModal.focus({ preventScroll: true });
  });

  if (updateHash && window.location.hash !== '#owner') {
    history.pushState(null, '', '#owner');
  }

  if (state.owner.token && state.owner.repoProjects.length === 0 && !state.owner.busy) {
    state.owner.busy = true;
    renderOwnerBody();
    fetchRepoProjects(state.owner.token)
      .then(() => {
        state.owner.error = '';
        touchOwnerActivity();
      })
      .catch((err) => {
        state.owner.error = err.message || 'Could not load repository data.';
        if (err.status === 401 || err.status === 403) {
          clearOwnerSession(state.owner.error);
        }
      })
      .finally(() => {
        state.owner.busy = false;
        renderOwnerBody();
      });
  }
}

function closeOwnerModal(updateHash = true) {
  if (!state.owner.isOpen || !els.ownerOverlay) return;
  state.owner.isOpen = false;
  state.owner.confirmDeleteId = null;

  els.ownerOverlay.classList.remove('is-open');
  updateViewportInert();

  clearTimeout(state.closeOwnerTimer);
  state.closeOwnerTimer = setTimeout(() => {
    if (!state.owner.isOpen) {
      els.ownerOverlay.hidden = true;
    }
  }, 220);

  if (updateHash && window.location.hash === '#owner') {
    history.replaceState(
      null,
      '',
      state.screen === 'projects'
        ? '#projects'
        : `${window.location.pathname}${window.location.search}`
    );
  }
}

function renderOwnerAuth() {
  const tokenInput = el('input', {
    type: 'password',
    id: 'owner-token-input',
    className: 'field-input',
    placeholder: 'github_pat_...',
    autocomplete: 'off',
    spellcheck: 'false',
    required: true,
  });

  const form = el(
    'form',
    {
      className: 'owner-form',
      onSubmit: async (ev) => {
        ev.preventDefault();
        const token = tokenInput.value.trim();
        tokenInput.value = '';
        if (!token) {
          state.owner.error = 'Enter your fine-grained GitHub Personal Access Token.';
          renderOwnerBody();
          return;
        }
        state.owner.busy = true;
        state.owner.error = '';
        renderOwnerBody();
        try {
          await fetchRepoProjects(token);
          sessionStorage.setItem(SESSION_TOKEN_KEY, token);
          state.owner.token = token;
          touchOwnerActivity();
          state.owner.mode = 'list';
          state.owner.notice = 'Connected to repository.';
        } catch (err) {
          state.owner.error =
            err.status === 401
              ? 'Invalid or expired GitHub token.'
              : err.status === 403
                ? 'Token lacks Contents read/write permission for this repository.'
                : sanitizeErrorText(err.message || 'Could not authenticate.', token);
        } finally {
          tokenInput.value = '';
          state.owner.busy = false;
          renderOwnerBody();
        }
      },
    },
    [
      el('div', { className: 'field' }, [
        el('label', {
          for: 'owner-token-input',
          className: 'field-label',
          textContent: 'Fine-grained Personal Access Token',
        }),
        tokenInput,
        el('p', {
          className: 'field-hint',
          textContent:
            'Stored only in this tab (sessionStorage) with a 15-minute auto-signout timer. Grant Contents read & write access for ruturaj-madewar.github.io.',
        }),
      ]),
      state.owner.error
        ? el('p', { className: 'form-error', role: 'alert', textContent: state.owner.error })
        : null,
      el('div', { className: 'form-actions' }, [
        el('button', {
          type: 'submit',
          className: 'btn btn-primary',
          disabled: state.owner.busy,
          textContent: state.owner.busy ? 'Connecting...' : 'Sign In with GitHub Token',
        }),
      ]),
    ]
  );

  els.ownerBody.appendChild(form);
}

function renderOwnerList() {
  const toolbar = el('div', { className: 'owner-toolbar' }, [
    el('span', {
      className: 'sheet-meta',
      textContent: `${state.owner.repoProjects.length} ${
        state.owner.repoProjects.length === 1 ? 'project' : 'projects'
      } in projects.json`,
    }),
    el(
      'button',
      {
        type: 'button',
        className: 'btn btn-primary btn-compact',
        disabled: state.owner.busy,
        onClick: () => {
          state.owner.mode = 'edit';
          state.owner.editingId = null;
          state.owner.draft = createEmptyDraft();
          state.owner.error = '';
          state.owner.notice = '';
          renderOwnerBody();
        },
      },
      [createIcon('plus'), el('span', { textContent: 'Add Project' })]
    ),
  ]);

  els.ownerBody.appendChild(toolbar);

  if (state.owner.error) {
    els.ownerBody.appendChild(
      el('p', { className: 'form-error', role: 'alert', textContent: state.owner.error })
    );
  }
  if (state.owner.notice) {
    els.ownerBody.appendChild(
      el('p', { className: 'form-success', textContent: state.owner.notice })
    );
  }

  if (state.owner.repoProjects.length === 0) {
    els.ownerBody.appendChild(
      el('div', { className: 'empty-state', textContent: 'No projects yet. Add your first project.' })
    );
    return;
  }

  const list = el('div', { className: 'owner-project-list' });
  const moreWrap = el('div', { className: 'owner-more-wrap', hidden: true });
  const countMeta = el('p', { className: 'sheet-meta', hidden: true });

  const renderRows = () => {
    clearChildren(list);
    clearChildren(moreWrap);
    const q = state.owner.searchQuery.trim().toLowerCase();
    const cat = state.owner.categoryFilter || 'All';
    const matchingItems = state.owner.repoProjects
      .map((project, index) => ({ project, index }))
      .filter(({ project }) => {
        if (cat !== 'All' && project.category !== cat) return false;
        if (!q) return true;
        return [project.name, project.category, project.summary, ...(project.tech || [])]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });

    if (matchingItems.length === 0) {
      countMeta.hidden = true;
      moreWrap.hidden = true;
      list.appendChild(
        el('div', { className: 'owner-project-row' }, [
          el('p', { className: 'owner-project-sub', textContent: 'No projects match your filter.' }),
        ])
      );
      return;
    }

    const visibleItems = matchingItems.slice(0, state.owner.visibleCount);
    const hasMore = matchingItems.length > visibleItems.length;
    if (q || cat !== 'All' || hasMore) {
      countMeta.hidden = false;
      countMeta.textContent = `Showing ${visibleItems.length} of ${matchingItems.length} ${
        matchingItems.length === 1 ? 'project' : 'projects'
      }`;
    } else {
      countMeta.hidden = true;
    }

    const moveProject = async (fromIndex, delta) => {
      const toIndex = fromIndex + delta;
      if (toIndex < 0 || toIndex >= state.owner.repoProjects.length) return;
      touchOwnerActivity();
      state.owner.busy = true;
      state.owner.error = '';
      renderOwnerBody();
      try {
        const next = [...state.owner.repoProjects];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        await commitRepoProjects(next, `Reorder project ${moved.id}`);
        state.owner.notice = `Moved ${moved.name} ${delta < 0 ? 'up' : 'down'}.`;
        showToast('Order saved');
      } catch (err) {
        state.owner.error = err.message || 'Could not reorder projects.';
      } finally {
        state.owner.busy = false;
        renderOwnerBody();
      }
    };

    const togglePin = async (index) => {
      touchOwnerActivity();
      state.owner.busy = true;
      state.owner.error = '';
      renderOwnerBody();
      try {
        const target = state.owner.repoProjects[index];
        const nextPinned = !target.pinned;
        const next = state.owner.repoProjects.map((p, i) =>
          i === index ? { ...p, pinned: nextPinned } : p
        );
        await commitRepoProjects(next, `${nextPinned ? 'Pin' : 'Unpin'} project ${target.id}`);
        state.owner.notice = `${nextPinned ? 'Pinned' : 'Unpinned'} ${target.name}.`;
        showToast(nextPinned ? 'Pinned to top' : 'Unpinned');
      } catch (err) {
        state.owner.error = err.message || 'Could not update pin state.';
      } finally {
        state.owner.busy = false;
        renderOwnerBody();
      }
    };

    for (const { project, index } of visibleItems) {
      const isFirst = index === 0;
      const isLast = index === state.owner.repoProjects.length - 1;
      const row = el('div', { className: 'owner-project-row' }, [
        el('div', { className: 'owner-project-info' }, [
          el('div', { className: 'owner-project-name' }, [
            el('span', { textContent: project.name }),
            project.pinned ? el('span', { className: 'pin-tag', textContent: 'Pinned' }) : null,
          ]),
          el('p', {
            className: 'owner-project-sub',
            textContent: `${project.category} · ${project.version} · ${
              project.published === false ? 'Draft' : 'Published'
            }`,
          }),
        ]),
        el('div', { className: 'owner-row-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-secondary btn-compact',
            disabled: state.owner.busy || isFirst,
            'aria-label': `Move ${project.name} up`,
            textContent: 'Up',
            onClick: () => moveProject(index, -1),
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-secondary btn-compact',
            disabled: state.owner.busy || isLast,
            'aria-label': `Move ${project.name} down`,
            textContent: 'Down',
            onClick: () => moveProject(index, 1),
          }),
          el('button', {
            type: 'button',
            className: project.pinned ? 'btn btn-primary btn-compact' : 'btn btn-secondary btn-compact',
            disabled: state.owner.busy,
            textContent: project.pinned ? 'Unpin' : 'Pin',
            onClick: () => togglePin(index),
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-secondary btn-compact',
            disabled: state.owner.busy,
            textContent: 'Edit',
            onClick: () => {
              state.owner.mode = 'edit';
              state.owner.editingId = project.id;
              state.owner.draft = draftFromProject(project);
              state.owner.confirmDeleteId = null;
              state.owner.error = '';
              state.owner.notice = '';
              renderOwnerBody();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-danger btn-compact',
            disabled: state.owner.busy,
            textContent: 'Delete',
            onClick: () => {
              state.owner.confirmDeleteId = project.id;
              renderOwnerBody();
            },
          }),
        ]),
      ]);
      list.appendChild(row);

      if (state.owner.confirmDeleteId === project.id) {
        list.appendChild(
          el('div', { className: 'confirm-bar' }, [
            el('span', { textContent: `Delete "${project.name}" and commit projects.json?` }),
            el('div', { className: 'owner-row-actions' }, [
              el('button', {
                type: 'button',
                className: 'btn btn-danger btn-compact',
                disabled: state.owner.busy,
                textContent: state.owner.busy ? 'Deleting...' : 'Confirm Delete',
                onClick: async () => {
                  touchOwnerActivity();
                  state.owner.busy = true;
                  state.owner.error = '';
                  renderOwnerBody();
                  try {
                    const next = state.owner.repoProjects.filter((p) => p.id !== project.id);
                    await commitRepoProjects(next, `Remove project ${project.id}`);
                    state.owner.confirmDeleteId = null;
                    state.owner.notice = `Deleted ${project.name}.`;
                    showToast('Project deleted');
                  } catch (err) {
                    state.owner.error = err.message || 'Could not delete project.';
                  } finally {
                    state.owner.busy = false;
                    renderOwnerBody();
                  }
                },
              }),
              el('button', {
                type: 'button',
                className: 'btn btn-ghost btn-compact',
                disabled: state.owner.busy,
                textContent: 'Cancel',
                onClick: () => {
                  state.owner.confirmDeleteId = null;
                  renderOwnerBody();
                },
              }),
            ]),
          ])
        );
      }
    }

    if (hasMore) {
      const remaining = matchingItems.length - visibleItems.length;
      const batch = Math.min(OWNER_PAGE_SIZE, remaining);
      moreWrap.hidden = false;
      moreWrap.appendChild(
        el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-compact',
          textContent: `Show ${batch} more (${remaining} remaining)`,
          onClick: () => {
            state.owner.visibleCount += OWNER_PAGE_SIZE;
            touchOwnerActivity();
            renderRows();
          },
        })
      );
    } else {
      moreWrap.hidden = true;
    }
  };

  if (state.owner.repoProjects.length >= 2) {
    const searchInput = el('input', {
      type: 'search',
      id: 'owner-search-input',
      className: 'field-input owner-search-input',
      placeholder: 'Filter projects by name, category, or tech...',
      autocomplete: 'off',
      spellcheck: 'false',
    });
    searchInput.value = state.owner.searchQuery;
    searchInput.addEventListener('input', () => {
      state.owner.searchQuery = searchInput.value;
      state.owner.visibleCount = OWNER_PAGE_SIZE;
      touchOwnerActivity();
      renderRows();
    });

    const filterRow = el('div', { className: 'owner-filters', role: 'group', 'aria-label': 'Filter by category' });
    const categories = ['All', 'Web', 'Android'];
    const filterButtons = categories.map((cat) => {
      const btn = el('button', {
        type: 'button',
        className: state.owner.categoryFilter === cat ? 'owner-filter-btn is-active' : 'owner-filter-btn',
        'aria-pressed': state.owner.categoryFilter === cat ? 'true' : 'false',
        textContent: cat,
        onClick: () => {
          if (state.owner.categoryFilter === cat) return;
          state.owner.categoryFilter = cat;
          state.owner.visibleCount = OWNER_PAGE_SIZE;
          touchOwnerActivity();
          filterButtons.forEach((b, idx) => {
            const active = categories[idx] === cat;
            b.className = active ? 'owner-filter-btn is-active' : 'owner-filter-btn';
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          renderRows();
        },
      });
      return btn;
    });
    filterButtons.forEach((btn) => filterRow.appendChild(btn));

    els.ownerBody.appendChild(
      el('div', { className: 'owner-controls' }, [
        el('div', { className: 'field' }, [
          el('label', { for: 'owner-search-input', className: 'sr-only', textContent: 'Filter projects' }),
          searchInput,
        ]),
        filterRow,
        countMeta,
      ])
    );
  }

  renderRows();
  els.ownerBody.appendChild(list);
  els.ownerBody.appendChild(moreWrap);
}

function renderOwnerEditor() {
  const draft = state.owner.draft;
  if (!draft) return;

  const isNew = !state.owner.editingId;

  const makeInput = (label, value, onInput, opts = {}) => {
    const input = el(opts.textarea ? 'textarea' : 'input', {
      type: opts.textarea ? undefined : opts.type || 'text',
      className: opts.textarea ? 'field-input field-textarea' : 'field-input',
      rows: opts.textarea ? opts.rows || 3 : undefined,
      placeholder: opts.placeholder || '',
      disabled: state.owner.busy || opts.disabled,
    });
    input.value = value;
    input.addEventListener('input', () => onInput(input.value));
    return el('div', { className: 'field' }, [
      el('label', { className: 'field-label', textContent: label }),
      input,
    ]);
  };

  const categorySelect = el('select', { className: 'field-input', disabled: state.owner.busy }, [
    ...['Web', 'Android'].map((cat) =>
      el('option', { value: cat, textContent: cat, selected: draft.category === cat })
    ),
  ]);
  categorySelect.addEventListener('change', () => {
    draft.category = categorySelect.value;
  });

  const publishedCheckbox = el('input', {
    type: 'checkbox',
    checked: draft.published !== false,
    disabled: state.owner.busy,
  });
  publishedCheckbox.addEventListener('change', () => {
    draft.published = publishedCheckbox.checked;
  });

  const pinnedCheckbox = el('input', {
    type: 'checkbox',
    checked: draft.pinned === true,
    disabled: state.owner.busy,
  });
  pinnedCheckbox.addEventListener('change', () => {
    draft.pinned = pinnedCheckbox.checked;
  });

  const topBar = el('div', { className: 'owner-toolbar' }, [
    el('h3', {
      className: 'detail-title',
      textContent: isNew ? 'New Project' : `Editing ${draft.name || draft.id}`,
    }),
    el('button', {
      type: 'button',
      className: 'btn btn-ghost btn-compact',
      disabled: state.owner.busy,
      textContent: 'Back to List',
      onClick: () => {
        state.owner.mode = 'list';
        state.owner.editingId = null;
        state.owner.draft = null;
        state.owner.error = '';
        renderOwnerBody();
      },
    }),
  ]);

  const vInput = el('input', {
    type: 'text',
    className: 'field-input',
    placeholder: 'v1.0',
    disabled: state.owner.busy,
  });
  vInput.value = draft.version;
  vInput.addEventListener('input', () => {
    draft.version = vInput.value;
  });

  const versionRow = el('div', { className: 'field' }, [
    el('label', { className: 'field-label', textContent: 'Version' }),
    el('div', { className: 'owner-version-row' }, [
      vInput,
      el('button', {
        type: 'button',
        className: 'btn btn-secondary btn-compact',
        disabled: state.owner.busy,
        textContent: 'Bump',
        onClick: () => {
          const nextVersion = bumpVersionString(draft.version);
          draft.version = nextVersion;
          draft.changelog.unshift({ version: nextVersion, date: currentYearMonth(), note: '' });
          state.owner.notice = `Bumped to ${nextVersion}.`;
          renderOwnerBody();
        },
      }),
    ]),
  ]);

  const fileInput = el('input', {
    type: 'file',
    accept: 'image/png,image/jpeg,image/webp',
    className: 'file-input-hidden',
    disabled: state.owner.busy || state.owner.uploadingShot,
  });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    touchOwnerActivity();
    state.owner.uploadingShot = true;
    state.owner.error = '';
    state.owner.notice = '';
    renderOwnerBody();
    try {
      const targetId = sanitizeSlug(draft.id || draft.name || 'project');
      const relPath = await uploadScreenshotToRepo(targetId, file);
      draft.screenshots.push(relPath);
      if (!isNew) {
        const built = buildProjectFromDraft(draft);
        const next = state.owner.repoProjects.map((p) =>
          p.id === state.owner.editingId ? built : p
        );
        await commitRepoProjects(next, `Attach screenshot to ${built.id}`);
        state.owner.notice = `Uploaded ${relPath} and updated projects.json.`;
      } else {
        state.owner.notice = `Uploaded ${relPath}. Save project to commit projects.json.`;
      }
      showToast('Screenshot uploaded');
    } catch (err) {
      state.owner.error = err.message || 'Screenshot upload failed.';
    } finally {
      state.owner.uploadingShot = false;
      renderOwnerBody();
    }
  });

  const shotsSection = el('div', { className: 'owner-subsection' }, [
    el('div', { className: 'owner-subhead' }, [
      el('h3', { textContent: 'Screenshots' }),
      el('div', {}, [
        fileInput,
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-secondary btn-compact',
            disabled: state.owner.busy || state.owner.uploadingShot,
            onClick: () => fileInput.click(),
          },
          [
            createIcon('upload'),
            el('span', {
              textContent: state.owner.uploadingShot ? 'Uploading...' : 'Upload Image',
            }),
          ]
        ),
      ]),
    ]),
    el('p', {
      className: 'field-hint',
      textContent: 'PNG, JPEG, or WebP (max 3 MB). Magic bytes and filename are validated before upload.',
    }),
  ]);

  if (draft.screenshots.length > 0) {
    const grid = el('div', { className: 'owner-shots-grid' });
    draft.screenshots.forEach((shotPath, idx) => {
      const safeSrc = isSafeScreenshotSrc(shotPath);
      const preview = safeSrc
        ? el('img', {
            src: safeSrc,
            alt: `Screenshot ${idx + 1}`,
            referrerpolicy: 'no-referrer',
            onError: (ev) => {
              ev.currentTarget.hidden = true;
            },
          })
        : null;
      grid.appendChild(
        el('div', { className: 'owner-shot-item' }, [
          preview,
          el('div', { className: 'owner-shot-meta' }, [
            el('span', { className: 'owner-shot-path', textContent: shotPath }),
            el(
              'button',
              {
                type: 'button',
                className: 'icon-btn owner-shot-remove',
                'aria-label': `Remove ${shotPath}`,
                onClick: () => {
                  draft.screenshots.splice(idx, 1);
                  renderOwnerBody();
                },
              },
              [createIcon('close', 'icon icon-sm')]
            ),
          ]),
        ])
      );
    });
    shotsSection.appendChild(grid);
  }

  const changelogSection = el('div', { className: 'owner-subsection' }, [
    el('div', { className: 'owner-subhead' }, [
      el('h3', { textContent: 'Changelog' }),
      el(
        'button',
        {
          type: 'button',
          className: 'btn btn-secondary btn-compact',
          disabled: state.owner.busy,
          onClick: () => {
            draft.changelog.unshift({
              version: draft.version || 'v1.0',
              date: currentYearMonth(),
              note: '',
            });
            renderOwnerBody();
          },
        },
        [createIcon('plus'), el('span', { textContent: 'Add Entry' })]
      ),
    ]),
  ]);

  draft.changelog.forEach((entry, idx) => {
    const verIn = el('input', { type: 'text', className: 'field-input', placeholder: 'v1.0' });
    verIn.value = entry.version;
    verIn.addEventListener('input', () => {
      entry.version = verIn.value;
    });

    const dIn = el('input', { type: 'text', className: 'field-input', placeholder: '2026-12' });
    dIn.value = entry.date;
    dIn.addEventListener('input', () => {
      entry.date = dIn.value;
    });

    const nIn = el('textarea', {
      className: 'field-input',
      rows: 2,
      placeholder: 'What changed?',
    });
    nIn.value = entry.note;
    nIn.addEventListener('input', () => {
      entry.note = nIn.value;
    });

    changelogSection.appendChild(
      el('div', { className: 'owner-cl-row' }, [
        el('div', { className: 'owner-cl-top' }, [
          verIn,
          dIn,
          el('button', {
            type: 'button',
            className: 'btn btn-ghost btn-compact',
            textContent: 'Remove',
            onClick: () => {
              draft.changelog.splice(idx, 1);
              renderOwnerBody();
            },
          }),
        ]),
        nIn,
      ])
    );
  });

  const form = el(
    'form',
    {
      className: 'owner-form',
      onSubmit: async (ev) => {
        ev.preventDefault();
        touchOwnerActivity();
        state.owner.busy = true;
        state.owner.error = '';
        state.owner.notice = '';
        renderOwnerBody();
        try {
          const built = buildProjectFromDraft(draft);
          let nextProjects;
          if (isNew) {
            if (state.owner.repoProjects.some((p) => p.id === built.id)) {
              throw new Error(`A project with id "${built.id}" already exists.`);
            }
            nextProjects = [built, ...state.owner.repoProjects];
          } else {
            nextProjects = state.owner.repoProjects.map((p) =>
              p.id === state.owner.editingId ? built : p
            );
          }
          await commitRepoProjects(
            nextProjects,
            isNew ? `Add project ${built.id}` : `Update project ${built.id}`
          );
          state.owner.mode = 'list';
          state.owner.editingId = null;
          state.owner.draft = null;
          state.owner.notice = `Saved ${built.name} to projects.json.`;
          showToast('Saved to GitHub');
        } catch (err) {
          state.owner.error = err.message || 'Could not save project.';
        } finally {
          state.owner.busy = false;
          renderOwnerBody();
        }
      },
    },
    [
      topBar,
      state.owner.error
        ? el('p', { className: 'form-error', role: 'alert', textContent: state.owner.error })
        : null,
      state.owner.notice ? el('p', { className: 'form-success', textContent: state.owner.notice }) : null,
      el('div', { className: 'field-row' }, [
        makeInput('App Name', draft.name, (v) => {
          draft.name = v;
        }, { placeholder: 'My App' }),
        makeInput('ID (URL slug)', draft.id, (v) => {
          draft.id = v;
        }, { placeholder: 'auto-from-name', disabled: !isNew }),
      ]),
      el('div', { className: 'field-row' }, [
        el('div', { className: 'field' }, [
          el('label', { className: 'field-label', textContent: 'Category' }),
          categorySelect,
        ]),
        versionRow,
      ]),
      makeInput('Short 1-Line Description', draft.summary, (v) => {
        draft.summary = v;
      }, { placeholder: 'Short description shown under the app name.' }),
      makeInput('Full Description', draft.description, (v) => {
        draft.description = v;
      }, { textarea: true, rows: 4, placeholder: 'Details shown in the project sheet.' }),
      el('div', { className: 'field-row' }, [
        makeInput('Tech (comma separated)', draft.techText, (v) => {
          draft.techText = v;
        }, { placeholder: 'HTML, CSS, Python' }),
        makeInput('License', draft.license, (v) => {
          draft.license = v;
        }, { placeholder: 'MIT' }),
      ]),
      el('div', { className: 'field-row' }, [
        makeInput('Live App URL (https://)', draft.liveUrl, (v) => {
          draft.liveUrl = v;
        }, { type: 'url', placeholder: 'https://...' }),
        makeInput('GitHub Repo URL (https://)', draft.repoUrl, (v) => {
          draft.repoUrl = v;
        }, { type: 'url', placeholder: 'https://github.com/...' }),
      ]),
      makeInput('APK Download URL (optional, https://)', draft.apkUrl, (v) => {
        draft.apkUrl = v;
      }, { type: 'url', placeholder: 'https://...' }),
      el('div', { className: 'owner-checkbox-group' }, [
        el('label', { className: 'checkbox-line' }, [
          publishedCheckbox,
          el('span', { textContent: 'Published' }),
        ]),
        el('label', { className: 'checkbox-line' }, [
          pinnedCheckbox,
          el('span', { textContent: 'Pin to top' }),
        ]),
      ]),
      shotsSection,
      changelogSection,
      el('div', { className: 'form-actions owner-form-actions' }, [
        el('button', {
          type: 'submit',
          className: 'btn btn-primary',
          disabled: state.owner.busy || state.owner.uploadingShot,
          textContent: state.owner.busy ? 'Committing...' : 'Save & Commit projects.json',
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-ghost',
          disabled: state.owner.busy,
          textContent: 'Cancel',
          onClick: () => {
            state.owner.mode = 'list';
            state.owner.editingId = null;
            state.owner.draft = null;
            state.owner.error = '';
            renderOwnerBody();
          },
        }),
      ]),
    ]
  );

  els.ownerBody.appendChild(form);
}

function renderOwnerBody() {
  if (!els.ownerBody || !els.ownerSignoutBtn) return;
  clearChildren(els.ownerBody);
  els.ownerSignoutBtn.hidden = !state.owner.token;

  if (!state.owner.token) {
    renderOwnerAuth();
  } else if (state.owner.mode === 'edit' && state.owner.draft) {
    renderOwnerEditor();
  } else {
    renderOwnerList();
  }
}

/* ==========================================================================
   Hash Routing & Data Loading
   ========================================================================== */

function syncFromHash() {
  const hash = window.location.hash || '';

  if (hash === '#owner') {
    openOwnerModal(false);
    return;
  }
  if (state.owner.isOpen) {
    closeOwnerModal(false);
  }

  if (hash.startsWith('#project/')) {
    const id = sanitizeSlug(hash.slice('#project/'.length));
    if (id) {
      openProjectSheet(id, false);
      return;
    }
  }
  if (state.activeProjectId) {
    closeProjectSheet(false);
  }

  if (hash === '#projects') {
    showProjectsScreen(false);
  } else if (state.screen === 'projects') {
    showHomeScreen(false);
  }
}

async function loadProjects() {
  try {
    const res = await fetch('./projects.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('Invalid format');
    state.projects = data.slice(0, MAX_PROJECTS_COUNT).map(normalizeProject).filter(Boolean);
  } catch {
    state.projects = [];
  }
}

/* ==========================================================================
   Initialization
   ========================================================================== */

async function init() {
  els.appViewport = document.getElementById('app-viewport');
  els.screenHome = document.getElementById('screen-home');
  els.screenProjects = document.getElementById('screen-projects');
  els.indexProjectsLink = document.getElementById('index-projects-link');

  els.copyEmailBtn = document.getElementById('copy-email-btn');
  els.copyEmailLabel = document.getElementById('copy-email-label');
  els.toggleMessageBtn = document.getElementById('toggle-message-btn');
  els.messageCollapse = document.getElementById('message-collapse');
  els.contactForm = document.getElementById('contact-form');
  els.contactName = document.getElementById('contact-name');
  els.contactMessage = document.getElementById('contact-message');
  els.contactError = document.getElementById('contact-error');
  els.cancelMessageBtn = document.getElementById('cancel-message-btn');
  els.copyrightTrigger = document.getElementById('copyright-trigger');

  els.galleryBackBtn = document.getElementById('gallery-back-btn');
  els.gallerySearchToggle = document.getElementById('gallery-search-toggle');
  els.gallerySearchCollapse = document.getElementById('gallery-search-collapse');
  els.projectsSearch = document.getElementById('projects-search');
  els.divisionStrip = document.querySelector('.division-strip');
  els.divisionIndicator = document.getElementById('division-indicator');
  els.galleryEmpty = document.getElementById('gallery-empty');
  els.projectsGrid = document.getElementById('projects-grid');
  els.projectsMoreWrap = document.getElementById('projects-more-wrap');
  els.projectsMoreBtn = document.getElementById('projects-more-btn');

  els.projectOverlay = document.getElementById('project-overlay');
  els.projectBackdrop = document.getElementById('project-backdrop');
  els.projectSheet = document.getElementById('project-sheet');
  els.sheetTitle = document.getElementById('sheet-title');
  els.sheetMeta = document.getElementById('sheet-meta');
  els.sheetCloseBtn = document.getElementById('sheet-close-btn');
  els.sheetBody = document.getElementById('sheet-body');
  els.sheetFooter = document.getElementById('sheet-footer');

  els.ownerOverlay = document.getElementById('owner-overlay');
  els.ownerBackdrop = document.getElementById('owner-backdrop');
  els.ownerModal = document.getElementById('owner-modal');
  els.ownerCloseBtn = document.getElementById('owner-close-btn');
  els.ownerSignoutBtn = document.getElementById('owner-signout-btn');
  els.ownerBody = document.getElementById('owner-body');

  els.toast = document.getElementById('toast');
  els.toastText = document.getElementById('toast-text');

  // Home Index -> Projects screen push
  if (els.indexProjectsLink) {
    els.indexProjectsLink.addEventListener('click', (ev) => {
      ev.preventDefault();
      showProjectsScreen(true);
    });
  }

  // Projects Back button -> Home pop
  if (els.galleryBackBtn) {
    els.galleryBackBtn.addEventListener('click', () => {
      showHomeScreen(true);
    });
  }

  // Gallery Search toggle
  if (els.gallerySearchToggle) {
    els.gallerySearchToggle.addEventListener('click', () => {
      const next = !state.searchOpen;
      setGallerySearchOpen(next);
      if (!next && state.searchQuery) {
        state.searchQuery = '';
        if (els.projectsSearch) els.projectsSearch.value = '';
        state.visibleCount = GALLERY_PAGE_SIZE;
        renderGallery();
      }
    });
  }

  if (els.projectsSearch) {
    els.projectsSearch.addEventListener('input', () => {
      state.searchQuery = els.projectsSearch.value;
      state.visibleCount = GALLERY_PAGE_SIZE;
      renderGallery();
    });
  }

  // Division Tabs (All, Web, Android)
  if (els.divisionStrip) {
    const tabs = Array.from(els.divisionStrip.querySelectorAll('.division-tab'));
    for (const tab of tabs) {
      tab.addEventListener('click', () => {
        const cat = tab.dataset.category || 'All';
        if (state.activeCategory === cat) return;
        state.activeCategory = cat;
        state.visibleCount = GALLERY_PAGE_SIZE;
        for (const t of tabs) {
          t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
        }
        updateDivisionIndicator();
        renderGallery();
      });
    }
  }

  if (els.projectsMoreBtn) {
    els.projectsMoreBtn.addEventListener('click', () => {
      state.visibleCount += GALLERY_PAGE_SIZE;
      renderGallery();
    });
  }

  // Copy Email
  if (els.copyEmailBtn) {
    els.copyEmailBtn.addEventListener('click', async () => {
      const ok = await copyText(CONTACT_EMAIL);
      if (ok) {
        els.copyEmailLabel.textContent = 'Copied';
        showToast('Email copied');
        setTimeout(() => {
          els.copyEmailLabel.textContent = 'Copy';
        }, 1800);
      } else {
        showToast('Could not copy email');
      }
    });
  }

  // Contact form toggle
  if (els.toggleMessageBtn) {
    els.toggleMessageBtn.addEventListener('click', () => {
      const expanded = els.toggleMessageBtn.getAttribute('aria-expanded') === 'true';
      setMessageFormOpen(!expanded);
    });
  }
  if (els.cancelMessageBtn) {
    els.cancelMessageBtn.addEventListener('click', () => {
      els.contactError.hidden = true;
      setMessageFormOpen(false);
    });
  }
  if (els.contactForm) {
    els.contactForm.addEventListener('submit', handleContactSubmit);
  }

  // Hidden 5-tap trigger on copyright text
  if (els.copyrightTrigger) {
    els.copyrightTrigger.addEventListener('click', () => {
      const now = Date.now();
      state.tapTimes = state.tapTimes.filter((t) => now - t < 3000);
      state.tapTimes.push(now);
      if (state.tapTimes.length >= 5) {
        state.tapTimes = [];
        openOwnerModal(true);
      }
    });
  }

  // Sheet & Modal dismiss
  if (els.sheetCloseBtn) {
    els.sheetCloseBtn.addEventListener('click', () => closeProjectSheet(true));
  }
  if (els.projectBackdrop) {
    els.projectBackdrop.addEventListener('click', () => closeProjectSheet(true));
  }
  if (els.ownerCloseBtn) {
    els.ownerCloseBtn.addEventListener('click', () => closeOwnerModal(true));
  }
  if (els.ownerBackdrop) {
    els.ownerBackdrop.addEventListener('click', () => closeOwnerModal(true));
  }
  if (els.ownerSignoutBtn) {
    els.ownerSignoutBtn.addEventListener('click', () => {
      clearOwnerSession('');
      showToast('Signed out');
    });
  }

  // Reset 15-min idle timer on activity inside Owner CMS
  if (els.ownerModal) {
    for (const evtName of ['pointerdown', 'keydown', 'input', 'change']) {
      els.ownerModal.addEventListener(evtName, touchOwnerActivity, { passive: true });
    }
  }
  if (els.ownerBody) {
    els.ownerBody.addEventListener('scroll', touchOwnerActivity, { passive: true });
  }

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      if (state.owner.isOpen) {
        closeOwnerModal(true);
      } else if (state.activeProjectId) {
        closeProjectSheet(true);
      } else if (state.screen === 'projects') {
        showHomeScreen(true);
      }
    }
  });

  const enforceIdleExpiry = () => {
    if (state.owner.token && isOwnerSessionExpired()) {
      clearOwnerSession('Session expired after 15 minutes of inactivity. Sign in again to continue.');
      showToast('Signed out due to inactivity');
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') enforceIdleExpiry();
  });
  window.addEventListener('focus', enforceIdleExpiry);
  window.addEventListener('hashchange', syncFromHash);
  window.addEventListener('resize', updateDivisionIndicator);

  await loadProjects();
  renderGallery();
  updateViewportInert();
  syncFromHash();
}

// Defensive ES module initialization
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
