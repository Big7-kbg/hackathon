const API_BASE = window.EDUVIZ_API || 'http://localhost:5000';

/* ── DOM refs ─────────────────────────────────────────────── */
const $ = id => document.getElementById(id);

const DOM = {
  cards: $('cards'),
  statusMsg: $('status-msg'),
  conceptsCount: $('concepts-count'),
  statConcepts: $('stat-concepts'),

  overlay: $('overlay'),
  overlayBackdrop: $('overlay-backdrop'),
  overlayClose: $('overlay-close'),
  overlayTag: $('overlay-tag'),
  overlayTitle: $('overlay-title'),
  overlayDesc: $('overlay-desc'),
  overlayModelPath: $('overlay-model-path'),

  viewerSlot: $('viewer-slot'),
  partsSection: $('parts-section'),
  partsList: $('parts-list'),
  stepsSection: $('steps-section'),
  stepsList: $('steps-list'),
};


window.currentConcept = null;

/* ── Utility ──────────────────────────────────────────────── */
function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function setStatus(msg, isError = false) {
  DOM.statusMsg.textContent = msg;
  DOM.statusMsg.className = 'status-msg' + (isError ? ' status-msg--error' : '');
}

/* ── API helpers ──────────────────────────────────────────── */
async function apiFetch(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} — ${res.statusText}`);
  return res.json();
}

/* ── Card rendering ───────────────────────────────────────── */
function getIcon(id) {
  const icons = window.EDUVIZ_ICONS || {};
  return icons[id] || icons['placeholder'] || '';
}

function renderCards(concepts) {
  if (!concepts?.length) {
    DOM.cards.innerHTML = `
      <p class="status-msg status-msg--error" style="grid-column:1/-1;margin:0">
        No concepts returned from API.
      </p>`;
    return;
  }

  DOM.cards.innerHTML = concepts.map((c, i) => `
    <article
      class="card"
      role="listitem"
      tabindex="0"
      aria-label="Explore ${escapeHtml(c.title)}"
      data-concept-id="${escapeHtml(c.id)}"
      style="animation-delay:${(i * 0.07).toFixed(2)}s"
    >
      <div class="card__thumbnail">${getIcon(c.id)}</div>
      <div class="card__body">
        <div class="card__tag">${escapeHtml(c.tag || 'Concept')}</div>
        <h2 class="card__title">${escapeHtml(c.title)}</h2>
        <p  class="card__desc">${escapeHtml(c.description)}</p>
        <div class="card__footer">
          <span class="card__cta">
            Explore
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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

  // Attach click + keyboard handlers
  DOM.cards.querySelectorAll('.card').forEach(card => {
    const id = card.dataset.conceptId;
    card.addEventListener('click', () => openConcept(id));
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openConcept(id);
      }
    });
  });
}

/* ── Load concept list ────────────────────────────────────── */
async function loadConcepts() {
  setStatus('Connecting to API…');
  try {
    const json = await apiFetch('/api/concepts');
    const concepts = json.data || [];

    renderCards(concepts);

    const count = json.count ?? concepts.length;
    DOM.conceptsCount.textContent = count;
    DOM.statConcepts.textContent = count;
    setStatus(`${count} concept${count !== 1 ? 's' : ''} available — click any card to begin`);
  } catch (err) {
    console.error('[EduViz] Failed to load concepts:', err);
    DOM.cards.innerHTML = '';

    // Show demo cards so the UI isn't empty
    renderCards(DEMO_CONCEPTS);
    DOM.conceptsCount.textContent = DEMO_CONCEPTS.length + ' (demo)';
    DOM.statConcepts.textContent = DEMO_CONCEPTS.length;
    setStatus('⚠ API unreachable — showing demo data. Start Flask on port 5000.', true);
  }
}

/* ── Open concept overlay ─────────────────────────────────── */
async function openConcept(id) {
  // Optimistically open overlay with loading state
  DOM.overlayTag.textContent = 'Loading…';
  DOM.overlayTitle.textContent = '…';
  DOM.overlayDesc.textContent = '';
  DOM.overlayModelPath.textContent = '';
  DOM.partsList.innerHTML = '';
  DOM.stepsList.innerHTML = '';
  DOM.partsSection.hidden = true;
  DOM.stepsSection.hidden = true;
  openOverlay();

  try {
    const json = await apiFetch(`/api/concepts/${encodeURIComponent(id)}`);
    const data = json.data || json;
    populateOverlay(data);

    // Expose for Three.js viewer
    window.currentConcept = data;
    window.dispatchEvent(new CustomEvent('conceptSelected', { detail: data }));

  } catch (err) {
    console.error('[EduViz] Failed to load concept:', err);
    DOM.overlayTitle.textContent = 'Failed to load';
    DOM.overlayDesc.textContent = `Could not reach ${API_BASE}/api/concepts/${id}. Is the backend running?`;
  }
}

/* ── Populate overlay content ─────────────────────────────── */
function populateOverlay(data) {
  DOM.overlayTag.textContent = escapeHtml(data.tag || 'Concept');
  DOM.overlayTitle.textContent = escapeHtml(data.title || 'Untitled');
  DOM.overlayDesc.textContent = escapeHtml(data.description || '');
  DOM.overlayModelPath.textContent = data.model ? `Model: ${data.model}` : '';

  // Parts
  const parts = data.parts || [];
  if (parts.length) {
    DOM.partsList.innerHTML = parts.map(p => `
      <li class="parts-list__item">
        <span class="parts-list__id">${escapeHtml(p.id || '?')}</span>
        <span class="parts-list__name">${escapeHtml(p.name || '')}</span>
        <span class="parts-list__desc">${escapeHtml(p.description || '')}</span>
      </li>
    `).join('');
    DOM.partsSection.hidden = false;
  } else {
    DOM.partsSection.hidden = true;
  }

  // Guided steps
  const steps = data.guidedSteps || data.guided_steps || [];
  if (steps.length) {
    DOM.stepsList.innerHTML = steps.map((s, i) => `
      <li class="steps-list__item" 
          style="cursor: pointer; transition: background 0.2s;"
          onmouseover="this.style.background='rgba(255,255,255,0.05)'"
          onmouseout="this.style.background='transparent'"
          onclick="window.dispatchEvent(new CustomEvent('stepClicked', { detail: '${escapeHtml(s.highlightPart || '')}' }))"
          title="Click to view part in 3D">
        <span class="steps-list__num">${String(i + 1).padStart(2, '0')}</span>
        <span class="steps-list__title">${escapeHtml(s.title || '')}</span>
        <span class="steps-list__instruction">${escapeHtml(s.instruction || '')}</span>
        ${s.highlightPart ? `
          <span class="steps-list__highlight">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="5" r="4"/>
            </svg>
            Focus: ${escapeHtml(s.highlightPart)}
          </span>` : ''}
      </li>
    `).join('');
    DOM.stepsSection.hidden = false;
  } else {
    DOM.stepsSection.hidden = true;
  }
}

/* ── Overlay open / close ─────────────────────────────────── */
function openOverlay() {
  DOM.overlay.classList.add('is-open');
  document.body.style.overflow = 'hidden';
  // Focus the close button for accessibility
  requestAnimationFrame(() => DOM.overlayClose.focus());
}

function closeOverlay() {
  DOM.overlay.classList.remove('is-open');
  document.body.style.overflow = '';
  window.currentConcept = null;
  window.dispatchEvent(new CustomEvent('conceptClosed'));
}

// Expose so inline onclick in HTML works too
window.EduViz = { openConcept, closeOverlay, openOverlay };

/* ── Event listeners ──────────────────────────────────────── */
DOM.overlayClose.addEventListener('click', closeOverlay);
DOM.overlayBackdrop.addEventListener('click', closeOverlay);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && DOM.overlay.classList.contains('is-open')) {
    closeOverlay();
  }
});

/* ── Trap focus inside overlay ────────────────────────────── */
DOM.overlay.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const focusable = DOM.overlay.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (e.shiftKey ? document.activeElement === first : document.activeElement === last) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
});

/* ── Demo data (shown when API is offline) ────────────────── */
const DEMO_CONCEPTS = [
  {
    id: 'dc-motor',
    tag: 'Electrical',
    title: 'DC Motor',
    description: 'Converts electrical energy into rotational mechanical energy using magnetic fields and current-carrying conductors.',
  },
  {
    id: 'transformer',
    tag: 'Electrical',
    title: 'Transformer',
    description: 'Transfers electrical energy between circuits through electromagnetic induction, stepping voltage up or down.',
  },
  {
    id: 'pn-junction',
    tag: 'Electronics',
    title: 'PN Junction',
    description: 'Fundamental semiconductor structure formed when P-type and N-type materials meet, enabling diodes and transistors.',
  },
];


loadConcepts();

