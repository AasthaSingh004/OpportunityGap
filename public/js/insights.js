import { esc } from './analytics-core.js';

/**
 * Renders the required 4-part structured interpretation block:
 * 1. What happened?
 * 2. What does it mean?
 * 3. Why does it matter?
 * 4. What action can be taken?
 */
export function renderInsightDossier({ title = 'Analytical Interpretation', badge = 'Measured Finding', what, mean, why, action }) {
  return `<aside class="insight-dossier" aria-label="${esc(title)}">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px">
      <h4 style="margin:0">${esc(title)}</h4>
      <span class="tag tag-neutral">${esc(badge)}</span>
    </div>
    <div class="insight-4q">
      <div class="q-block q-what">
        <span class="q-label">1. What happened?</span>
        <p class="q-text">${what}</p>
      </div>
      <div class="q-block">
        <span class="q-label">2. What does it mean?</span>
        <p class="q-text">${mean}</p>
      </div>
      <div class="q-block">
        <span class="q-label">3. Why does it matter?</span>
        <p class="q-text">${why}</p>
      </div>
      <div class="q-block q-action">
        <span class="q-label">4. What action can be taken?</span>
        <p class="q-text">${action}</p>
      </div>
    </div>
  </aside>`;
}
