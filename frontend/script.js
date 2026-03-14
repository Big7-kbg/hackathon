
const API_BASE = (window.EDUVIZ_API || 'http://localhost:5000').replace(/\/$/, '');

// Milliseconds to wait before showing the API error state
const API_TIMEOUT_MS = 8000;

/* 
   DOM REFERENCES 
 */
function $(id) { return document.getElementById(id); }

const DOM = {
  // Main page
  cards:          $('cards'),
  statusMsg:      $('status-msg'),
  conceptsCount:  $('concepts-count'),
  statConcepts:   $('stat-concepts'),

  // Overlay shell
  overlay:        $('overlay'),
  overlayBackdrop:$('overlay-backdrop'),
  overlayClose:   $('overlay-close'),
  overlayTag:     $('overlay-tag'),
  overlayTitle:   $('overlay-title'),
  overlayDesc:    $('overlay-desc'),
  overlayModelPath: $('overlay-model-path'),

  // Overlay content sections
  viewerSlot:       $('viewer-slot'),
  viewerPlaceholder:$('viewer-placeholder'),
  partsSection:   $('parts-section'),
  partsList:      $('parts-list'),
  stepsSection:   $('steps-section'),
  stepsList:      $('steps-list'),
};

/* 
   GLOBAL STATE
 */
window.currentConcept = null;   // always the latest full concept object (or null)

/* 
   UTILITIES
 */
function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Update the status bar under the card grid */
function setStatus(msg, isError = false) {
  if (!DOM.statusMsg) return;
  DOM.statusMsg.textContent = msg;
  DOM.statusMsg.className = 'status-msg' + (isError ? ' status-msg--error' : '');
}

/* 
   API LAYER
 */
/**
 * Thin fetch wrapper that:
 *   – Adds a configurable timeout (prevents hanging indefinitely)
 *   – Throws a typed error for non-2xx responses
 *   – Attaches the HTTP status to the error for caller inspection
 */
async function apiFetch(path) {
  const url = `${API_BASE}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} ${res.statusText}`);
      err.status = res.status;
      throw err;
    }
    return res.json();

  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      throw new Error(`Request timed out after ${API_TIMEOUT_MS / 1000}s — is Flask running at ${API_BASE}?`);
    }
    throw err;
  }
}

/* 
   ICON HELPER
 */
/** Returns the SVG string for a concept id, falling back to placeholder */
function getIcon(id) {
  const map = window.EDUVIZ_ICONS || {};
  return map[id] || map['placeholder'] || '';
}

/* 
   CARD RENDERING
 */
function renderCards(concepts) {
  if (!Array.isArray(concepts) || concepts.length === 0) {
    DOM.cards.innerHTML = `
      <p class="status-msg status-msg--error" style="grid-column:1/-1;margin:0;text-align:center">
        No concepts returned from the API.
      </p>`;
    return;
  }

  DOM.cards.innerHTML = concepts.map((c, i) => `
    <article
      class="card"
      role="listitem"
      tabindex="0"
      aria-label="Explore ${esc(c.title)}"
      data-concept-id="${esc(c.id)}"
      style="animation-delay:${(i * 0.07).toFixed(2)}s"
    >
      <div class="card__thumbnail">${getIcon(c.id)}</div>
      <div class="card__body">
        <div class="card__tag">${esc(c.tag || 'Concept')}</div>
        <h2 class="card__title">${esc(c.title)}</h2>
        <p  class="card__desc">${esc(c.description)}</p>
        <div class="card__footer">
          <span class="card__cta" aria-hidden="true">
            Explore
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 8h10M9 4l4 4-4 4"/>
            </svg>
          </span>
          <span class="card__arrow" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
                 stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
              <path d="M2 10L10 2M4 2h6v6"/>
            </svg>
          </span>
        </div>
      </div>
    </article>
  `).join('');

  // Attach interaction handlers after innerHTML is set
  DOM.cards.querySelectorAll('.card[data-concept-id]').forEach(card => {
    const id = card.dataset.conceptId;
    card.addEventListener('click',   ()  => openConcept(id));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openConcept(id); }
    });
  });
}

/* 
   LOAD CONCEPT LIST  (called once on boot)
 */
async function loadConcepts() {
  setStatus('Connecting to API…');

  try {
    const json = await apiFetch('/api/concepts');
    const concepts = json.data || [];
    const count    = json.count ?? concepts.length;

    renderCards(concepts);

    // Update count badges
    if (DOM.conceptsCount) DOM.conceptsCount.textContent = count;
    if (DOM.statConcepts)  DOM.statConcepts.textContent  = count;

    setStatus(
      count > 0
        ? `${count} concept${count !== 1 ? 's' : ''} available — click any card to begin`
        : 'No concepts found. Add some via the Flask API.'
    );

  } catch (err) {
    console.error('[EduViz] loadConcepts failed:', err.message);

    // Fall back to demo data so the UI is never blank
    renderCards(DEMO_CONCEPTS);
    if (DOM.conceptsCount) DOM.conceptsCount.textContent = `${DEMO_CONCEPTS.length} (demo)`;
    if (DOM.statConcepts)  DOM.statConcepts.textContent  = DEMO_CONCEPTS.length;

    setStatus(
      `⚠ Cannot reach API at ${API_BASE} — showing demo data. ` +
      `Start Flask and make sure CORS is enabled. (${err.message})`,
      true
    );
  }
}

/* 
   OPEN CONCEPT OVERLAY  (called on card click)
 */
async function openConcept(id) {
  // 1. Reset overlay to a loading state and open it immediately
  //    so the user gets instant feedback.
  resetOverlay();
  openOverlay();

  try {
    const json = await apiFetch(`/api/concepts/${encodeURIComponent(id)}`);
    const data = json.data ?? json;

    populateOverlay(data);

    // Expose globally for Three.js viewer
    window.currentConcept = data;
    window.dispatchEvent(new CustomEvent('conceptSelected', { detail: data }));

  } catch (err) {
    console.error('[EduViz] openConcept failed:', err.message);

    // Show error inside the open overlay rather than closing it
    if (DOM.overlayTag)   DOM.overlayTag.textContent   = 'Error';
    if (DOM.overlayTitle) DOM.overlayTitle.textContent = 'Failed to load concept';
    if (DOM.overlayDesc)  DOM.overlayDesc.textContent  =
      `Could not reach ${API_BASE}/api/concepts/${id}.\n${err.message}`;
  }
}

/* 
   OVERLAY HELPERS
 */

/** Clear overlay content back to a neutral loading state */
function resetOverlay() {
  if (DOM.overlayTag)   DOM.overlayTag.textContent   = 'Loading…';
  if (DOM.overlayTitle) DOM.overlayTitle.textContent = '…';
  if (DOM.overlayDesc)  DOM.overlayDesc.textContent  = '';
  if (DOM.overlayModelPath) DOM.overlayModelPath.textContent = '';
  if (DOM.partsList)    DOM.partsList.innerHTML       = '';
  if (DOM.stepsList)    DOM.stepsList.innerHTML       = '';
  if (DOM.partsSection) DOM.partsSection.hidden       = true;
  if (DOM.stepsSection) DOM.stepsSection.hidden       = true;
  // Show the Three.js placeholder again
  if (DOM.viewerPlaceholder) DOM.viewerPlaceholder.hidden = false;
}

/** Fill overlay with data returned from the API */
function populateOverlay(data) {
  if (DOM.overlayTag)   DOM.overlayTag.textContent   = esc(data.tag   || 'Concept');
  if (DOM.overlayTitle) DOM.overlayTitle.textContent = esc(data.title || 'Untitled');
  if (DOM.overlayDesc)  DOM.overlayDesc.textContent  = esc(data.description || '');

  // Model file path (used by Three.js loader)
  if (DOM.overlayModelPath) {
    DOM.overlayModelPath.textContent = data.model ? `Model: ${data.model}` : '';
  }

  // ── Parts list ──────────────────────────────────────────
  const parts = data.parts || [];
  if (parts.length && DOM.partsList) {
    DOM.partsList.innerHTML = parts.map(p => `
      <li class="parts-list__item">
        <span class="parts-list__id">${esc(p.id || '?')}</span>
        <span class="parts-list__name">${esc(p.name || '')}</span>
        <span class="parts-list__desc">${esc(p.description || '')}</span>
      </li>
    `).join('');
    if (DOM.partsSection) DOM.partsSection.hidden = false;
  }

  // ── Guided steps ────────────────────────────────────────
  const steps = data.guidedSteps || data.guided_steps || [];
  if (steps.length && DOM.stepsList) {
    DOM.stepsList.innerHTML = steps.map((s, i) => `
      <li class="steps-list__item">
        <span class="steps-list__num">${String(i + 1).padStart(2, '0')}</span>
        <span class="steps-list__title">${esc(s.title || '')}</span>
        <span class="steps-list__instruction">${esc(s.instruction || '')}</span>
        ${s.highlightPart ? `
          <span class="steps-list__highlight">
            <svg width="8" height="8" viewBox="0 0 8 8" fill="currentColor" aria-hidden="true">
              <circle cx="4" cy="4" r="3"/>
            </svg>
            Focus: ${esc(s.highlightPart)}
          </span>` : ''}
      </li>
    `).join('');
    if (DOM.stepsSection) DOM.stepsSection.hidden = false;
  }
}

/** Show the overlay panel */
function openOverlay() {
  if (!DOM.overlay) return;
  DOM.overlay.classList.add('is-open');
  document.body.style.overflow = 'hidden';
  // Move focus into the overlay for keyboard/screen-reader users
  requestAnimationFrame(() => DOM.overlayClose?.focus());
}

/** Hide the overlay and clean up state */
function closeOverlay() {
  if (!DOM.overlay) return;
  DOM.overlay.classList.remove('is-open');
  document.body.style.overflow = '';
  window.currentConcept = null;
  window.dispatchEvent(new CustomEvent('conceptClosed'));
}

// Expose on window so inline onclick="EduViz.closeOverlay()" works
window.EduViz = { openConcept, closeOverlay, openOverlay };

/* ════════════════════════════════════════════════════════════
   OVERLAY EVENT LISTENERS
═══════════════════════════════════════════════════════════ */
DOM.overlayClose?.addEventListener('click', closeOverlay);
DOM.overlayBackdrop?.addEventListener('click', closeOverlay);

// Escape key
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && DOM.overlay?.classList.contains('is-open')) {
    closeOverlay();
  }
});

// Focus trap — keeps Tab/Shift-Tab cycling inside the open overlay
DOM.overlay?.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const focusable = Array.from(DOM.overlay.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  )).filter(el => !el.disabled && el.offsetParent !== null);

  if (!focusable.length) return;
  const first = focusable[0];
  const last  = focusable[focusable.length - 1];

  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault(); last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault(); first.focus();
  }
});

/* ════════════════════════════════════════════════════════════
   DEMO DATA  — shown when Flask API is unreachable
   Keep these ids in sync with window.EDUVIZ_ICONS in icons.js
═══════════════════════════════════════════════════════════ */
const DEMO_CONCEPTS = [
  {
    id: 'dc-motor',
    tag: 'Electrical',
    title: 'DC Motor',
    description:
      'Converts electrical energy into rotational mechanical energy using ' +
      'magnetic fields and current-carrying conductors.',
  },
  {
    id: 'transformer',
    tag: 'Electrical',
    title: 'Transformer',
    description:
      'Transfers electrical energy between circuits through electromagnetic ' +
      'induction, stepping voltage up or down.',
  },
  {
    id: 'pn-junction',
    tag: 'Electronics',
    title: 'PN Junction',
    description:
      'Fundamental semiconductor structure formed when P-type and N-type ' +
      'materials meet, enabling diodes and transistors.',
  },
];

/* ════════════════════════════════════════════════════════════
   BOOT
═══════════════════════════════════════════════════════════ */
loadConcepts();