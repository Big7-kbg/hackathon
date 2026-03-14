/**
 * icons.js — SVG icon map for EduViz concept cards
 *
 * Keys should match the concept `id` returned by /api/concepts.
 * Fallback key: "placeholder" (used when no matching id is found).
 *
 * Roommate tip:
 *   – Replace the <svg> strings with <img> tags once assets are ready.
 *   – Or add new keys here to match additional API concept ids.
 */

window.EDUVIZ_ICONS = {

      /* ── DC Motor ─────────────────────────────────────────── */
      'dc-motor': `
    <svg class="card__icon" width="88" height="88" viewBox="0 0 96 96"
         fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="48" cy="48" r="32" stroke="#3b6fd4" stroke-width="1.8"
              fill="rgba(59,111,212,0.06)"/>
      <circle cx="48" cy="48" r="20" stroke="#3b6fd4" stroke-width="1.3"
              stroke-dasharray="5 3" fill="rgba(59,111,212,0.06)"/>
      <line x1="80" y1="48" x2="94" y2="48"
            stroke="#3b6fd4" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="48" cy="48" r="6" fill="#3b6fd4"/>
      <path d="M24 40 Q19 48 24 56" stroke="#3b6fd4" stroke-width="1.4"
            fill="none" stroke-linecap="round"/>
      <path d="M22 54 L24 56 L26 54" stroke="#3b6fd4" stroke-width="1.4"
            fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="48" y1="28" x2="48" y2="16" stroke="#3b6fd4"
            stroke-width="1.3" stroke-dasharray="2 2" opacity=".4"/>
      <line x1="65" y1="48" x2="77" y2="42" stroke="#3b6fd4"
            stroke-width="1.3" stroke-dasharray="2 2" opacity=".4"/>
      <line x1="31" y1="48" x2="19" y2="54" stroke="#3b6fd4"
            stroke-width="1.3" stroke-dasharray="2 2" opacity=".4"/>
      <rect x="12" y="40" width="8" height="16" rx="2"
            fill="rgba(59,111,212,0.12)" stroke="#3b6fd4" stroke-width="1"/>
    </svg>`,

      /* ── Transformer ──────────────────────────────────────── */
      'transformer': `
    <svg class="card__icon" width="88" height="88" viewBox="0 0 96 96"
         fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="38" y="18" width="20" height="60" rx="3"
            fill="rgba(108,95,212,0.08)" stroke="#6c5fd4" stroke-width="1.5"/>
      <path d="M24 26 Q30 26 30 32 Q30 38 24 38 Q30 38 30 44
               Q30 50 24 50 Q30 50 30 56 Q30 62 24 62 Q30 62 30 68 Q30 72 24 72"
            stroke="#6c5fd4" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <line x1="24" y1="26" x2="10" y2="26" stroke="#6c5fd4"
            stroke-width="1.4" stroke-linecap="round"/>
      <line x1="24" y1="72" x2="10" y2="72" stroke="#6c5fd4"
            stroke-width="1.4" stroke-linecap="round"/>
      <path d="M72 26 Q66 26 66 32 Q66 38 72 38 Q66 38 66 44
               Q66 50 72 50 Q66 50 66 56 Q66 62 72 62 Q66 62 66 68 Q66 72 72 72"
            stroke="#6c5fd4" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <line x1="72" y1="26" x2="86" y2="26" stroke="#6c5fd4"
            stroke-width="1.4" stroke-linecap="round"/>
      <line x1="72" y1="72" x2="86" y2="72" stroke="#6c5fd4"
            stroke-width="1.4" stroke-linecap="round"/>
      <path d="M46 34 L46 62" stroke="#6c5fd4" stroke-width="1"
            stroke-dasharray="3 2" opacity=".35"/>
      <path d="M50 34 L50 62" stroke="#6c5fd4" stroke-width="1"
            stroke-dasharray="3 2" opacity=".35"/>
    </svg>`,

      /* ── Transistor (NPN) ─────────────────────────────────── */
      'transistor': `
    <svg class="card__icon" width="88" height="88" viewBox="0 0 96 96"
         fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="48" cy="48" r="30" stroke="#2d9e8f" stroke-width="1.5"
              fill="rgba(45,158,143,0.06)"/>
      <line x1="16" y1="48" x2="38" y2="48" stroke="#2d9e8f" stroke-width="2"/>
      <line x1="38" y1="32" x2="38" y2="64" stroke="#2d9e8f" stroke-width="3"/>
      <line x1="38" y1="40" x2="64" y2="24" stroke="#2d9e8f" stroke-width="2"/>
      <line x1="64" y1="24" x2="64" y2="16" stroke="#2d9e8f" stroke-width="2"/>
      <line x1="38" y1="56" x2="64" y2="72" stroke="#2d9e8f" stroke-width="2"/>
      <line x1="64" y1="72" x2="64" y2="80" stroke="#2d9e8f" stroke-width="2"/>
      <!-- Emitter arrow -->
      <polygon points="56,67 52,60 62,56" fill="#2d9e8f"/>
      <!-- Labels -->
      <text x="24" y="44" fill="#2d9e8f" font-size="12" font-family="'Space Mono',monospace">B</text>
      <text x="70" y="24" fill="#2d9e8f" font-size="12" font-family="'Space Mono',monospace">C</text>
      <text x="70" y="80" fill="#2d9e8f" font-size="12" font-family="'Space Mono',monospace">E</text>
    </svg>`,

      /* ── PN Junction (diode) ──────────────────────────────── */
      'pn-junction': `
    <svg class="card__icon" width="88" height="88" viewBox="0 0 96 96"
         fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="8" y="28" width="36" height="40" rx="4"
            fill="rgba(45,158,143,0.08)" stroke="#2d9e8f" stroke-width="1.5"/>
      <text x="26" y="52" text-anchor="middle" fill="#2d9e8f"
            font-size="13" font-weight="700" font-family="'Space Mono',monospace">P</text>
      <rect x="52" y="28" width="36" height="40" rx="4"
            fill="rgba(45,158,143,0.04)" stroke="#2d9e8f"
            stroke-width="1.5" stroke-dasharray="4 2"/>
      <text x="70" y="52" text-anchor="middle" fill="#2d9e8f"
            font-size="13" font-weight="700" font-family="'Space Mono',monospace">N</text>
      <line x1="44" y1="22" x2="44" y2="74" stroke="#2d9e8f"
            stroke-width="1.8" stroke-dasharray="3 2" opacity=".6"/>
      <circle cx="20" cy="40" r="3.2" stroke="#2d9e8f" stroke-width="1.4" fill="none"/>
      <circle cx="32" cy="56" r="3.2" stroke="#2d9e8f" stroke-width="1.4" fill="none"/>
      <circle cx="62" cy="40" r="3.2" fill="#2d9e8f"/>
      <circle cx="76" cy="56" r="3.2" fill="#2d9e8f"/>
      <line x1="8"  y1="48" x2="2"  y2="48" stroke="#2d9e8f"
            stroke-width="1.8" stroke-linecap="round"/>
      <line x1="88" y1="48" x2="94" y2="48" stroke="#2d9e8f"
            stroke-width="1.8" stroke-linecap="round"/>
    </svg>`,

      /* ── Placeholder (fallback) ───────────────────────────── */
      'placeholder': `
    <svg class="card__icon" width="88" height="88" viewBox="0 0 96 96"
         fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="16" y="16" width="64" height="64" rx="8"
            stroke="#b8bec9" stroke-width="1.5"
            stroke-dasharray="5 3" fill="rgba(180,188,200,0.08)"/>
      <path d="M36 48h24M48 36v24" stroke="#b8bec9"
            stroke-width="2" stroke-linecap="round"/>
      <circle cx="48" cy="48" r="8" stroke="#b8bec9"
              stroke-width="1.5" fill="rgba(180,188,200,0.1)"/>
    </svg>`
};