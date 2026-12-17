import { esc } from '../analytics-core.js';

const CATEGORIES = [
  'NIE College Event', 'Hackathon', 'Coding Competition',
  'Technical Workshop', 'Internship', 'Project Competition', 'Conference'
];

function logoForOpportunity(it) {
  const hay = `${it.title} ${it.organizer} ${it.source_url}`.toLowerCase();
  if (hay.includes('sih') || hay.includes('smart india')) return '/assets/logos/sih.svg';
  if (hay.includes('aicte')) return '/assets/logos/aicte.svg';
  if (hay.includes('nptel') || hay.includes('swayam')) return '/assets/logos/nptel.svg';
  if (hay.includes('summer of code') || hay.includes('gsoc')) return '/assets/logos/gsoc.svg';
  if (hay.includes('ieee')) return '/assets/logos/ieee.svg';
  return '/assets/nie-logo.png';
}

export async function renderOpportunities(container, state, actions) {
  let items = state.opportunities || [];
  try {
    const res = await fetch('/api/opportunities');
    const data = await res.json();
    items = data.items || [];
    state.opportunities = items;
  } catch (err) {
    container.innerHTML = `<div class="notice-soft terra">Failed to load opportunities: ${esc(err.message)}</div>`;
    return;
  }

  const isCoordinator = state.user?.role === 'coordinator';
  const locations = [...new Set(items.map(i => i.location).filter(Boolean))].sort();

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Opportunities for NIE Students</h1>
        <p>Verified campus events, national hackathons, internships, and technical certifications — with sample placement-cell listings clearly separated.</p>
      </div>
      ${isCoordinator ? `<button type="button" class="btn-accent" id="opp-toggle-admin">+ Add Opportunity</button>` : ''}
    </div>

    <div id="opp-admin-drawer" class="viz-card" hidden style="margin-bottom:24px;border:2px solid var(--terra)">
      <div class="viz-head">
        <div><h2>Publish Verified or Sample Opportunity</h2></div>
        <button type="button" class="btn-outline btn-sm" id="opp-close-admin">Cancel</button>
      </div>
      <form id="opp-create-form" class="form-stack">
        <div class="form-row-2">
          <label class="field-lbl">Title<input type="text" name="title" required placeholder="e.g. NIE CSE Cloud Workshop"></label>
          <label class="field-lbl">Organiser<input type="text" name="organizer" required placeholder="e.g. Department of CSE, NIE Mysuru"></label>
        </div>
        <div class="form-row-3">
          <label class="field-lbl">Category<select name="category">${CATEGORIES.map(c => `<option>${c}</option>`).join('')}</select></label>
          <label class="field-lbl">Scope<select name="scope"><option>NIE Campus</option><option>External</option></select></label>
          <label class="field-lbl">Mode<select name="mode"><option>Offline</option><option>Online</option><option>Hybrid</option></select></label>
        </div>
        <div class="form-row-3">
          <label class="field-lbl">Location<input type="text" name="location" required value="NIE North Campus, Mysuru"></label>
          <label class="field-lbl">Eligibility<input type="text" name="eligibility" required placeholder="e.g. 2nd &amp; 3rd Year All Branches"></label>
          <label class="field-lbl">Deadline Status<select name="deadline_status"><option>Open</option><option>Upcoming</option><option>Rolling</option><option>Closed</option></select></label>
        </div>
        <div class="form-row-2">
          <label class="field-lbl">Deadline / Schedule<input type="text" name="deadline" required placeholder="e.g. 2026-12-20 or Check official portal"></label>
          <label class="field-lbl">Registration / Source URL<input type="url" name="source_url" required placeholder="https://nie.ac.in/..."></label>
        </div>
        <div class="form-row-2">
          <label class="field-lbl">Source Type<select name="verification_type"><option>Verified Official Source</option><option>Sample / Admin-Managed Entry</option></select></label>
          <label class="field-lbl">Tags (comma-separated)<input type="text" name="tags" placeholder="Cloud, Linux, DSA"></label>
        </div>
        <label class="field-lbl">Description<textarea name="description" rows="2" required></textarea></label>
        <div id="opp-admin-err" class="form-error" hidden></div>
        <div style="display:flex;justify-content:flex-end"><button type="submit" class="btn-primary">Publish</button></div>
      </form>
    </div>

    <div class="filter-bar" role="group" aria-label="Filter opportunities">
      <div class="filter-item" style="flex:1.4 1 220px"><label for="opp-q">Search</label><input type="search" id="opp-q" placeholder="Search title, organiser, skill…"></div>
      <div class="filter-item"><label for="opp-scope">Scope</label><select id="opp-scope"><option value="all">All scopes</option><option value="NIE Campus">NIE Campus</option><option value="External">External</option></select></div>
      <div class="filter-item"><label for="opp-mode">Mode</label><select id="opp-mode"><option value="all">All modes</option><option value="Offline">Offline</option><option value="Online">Online</option><option value="Hybrid">Hybrid</option></select></div>
      <div class="filter-item"><label for="opp-cat">Category</label><select id="opp-cat"><option value="all">All categories</option>${CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('')}</select></div>
      <div class="filter-item"><label for="opp-loc">Location</label><select id="opp-loc"><option value="all">All locations</option>${locations.map(l => `<option value="${esc(l)}">${esc(l)}</option>`).join('')}</select></div>
      <div class="filter-item"><label for="opp-elig">Eligibility</label>
        <select id="opp-elig">
          <option value="all">All students</option><option value="1st">1st Year</option><option value="2nd">2nd Year</option>
          <option value="3rd">3rd Year</option><option value="4th">4th Year / MCA</option><option value="nie">NIE Exclusive</option>
        </select>
      </div>
      <div class="filter-item"><label for="opp-status">Status</label><select id="opp-status"><option value="all">Any status</option><option value="Open">Open</option><option value="Upcoming">Upcoming</option><option value="Rolling">Rolling</option><option value="Closed">Closed</option></select></div>
      <button type="button" class="btn-outline" id="opp-reset">Reset</button>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin:-8px 0 18px">
      <span id="opp-count" style="font-size:15px;color:var(--muted)"></span>
      ${state.user?.role === 'student' ? `<label class="skill-check" style="padding:7px 12px;background:var(--surface)"><input type="checkbox" id="opp-saved-only"><span>Saved only</span></label>` : ''}
    </div>

    <div class="opp-grid" id="opp-grid"></div>
  `;

  if (isCoordinator) {
    const drawer = container.querySelector('#opp-admin-drawer');
    container.querySelector('#opp-toggle-admin').addEventListener('click', () => { drawer.hidden = !drawer.hidden; });
    container.querySelector('#opp-close-admin').addEventListener('click', () => { drawer.hidden = true; });
    container.querySelector('#opp-create-form').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const errBox = container.querySelector('#opp-admin-err');
      errBox.hidden = true;
      try {
        await actions.createOpportunity(Object.fromEntries(fd.entries()));
        renderOpportunities(container, state, actions);
      } catch (err) {
        errBox.textContent = err.message;
        errBox.hidden = false;
      }
    });
  }

  function applyFilters() {
    const q = container.querySelector('#opp-q').value.trim().toLowerCase();
    const scope = container.querySelector('#opp-scope').value;
    const mode = container.querySelector('#opp-mode').value;
    const cat = container.querySelector('#opp-cat').value;
    const loc = container.querySelector('#opp-loc').value;
    const elig = container.querySelector('#opp-elig').value;
    const status = container.querySelector('#opp-status').value;
    const savedOnly = container.querySelector('#opp-saved-only')?.checked;

    const filtered = items.filter(it => {
      if (scope !== 'all' && it.scope !== scope) return false;
      if (mode !== 'all' && it.mode !== mode) return false;
      if (cat !== 'all' && it.category !== cat) return false;
      if (loc !== 'all' && it.location !== loc) return false;
      if (status !== 'all' && it.deadline_status !== status) return false;
      if (savedOnly && !it.saved) return false;
      if (elig !== 'all') {
        const elTxt = it.eligibility.toLowerCase();
        if (elig === 'nie' && !elTxt.includes('nie')) return false;
        if (elig === '1st' && !elTxt.includes('all') && !elTxt.includes('1–4') && !elTxt.includes('1st')) return false;
        if (elig === '2nd' && !elTxt.includes('all') && !elTxt.includes('1–4') && !elTxt.includes('2–4') && !elTxt.includes('2nd')) return false;
        if (elig === '3rd' && !elTxt.includes('all') && !elTxt.includes('1–4') && !elTxt.includes('2–4') && !elTxt.includes('3rd')) return false;
        if (elig === '4th' && !elTxt.includes('all') && !elTxt.includes('1–4') && !elTxt.includes('2–4') && !elTxt.includes('mca')) return false;
      }
      if (q) {
        const hay = `${it.title} ${it.organizer} ${it.description} ${it.location} ${(it.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    container.querySelector('#opp-count').textContent = `Showing ${filtered.length} of ${items.length} listings`;
    const grid = container.querySelector('#opp-grid');
    if (!filtered.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">No opportunities match your filters.</div>`;
      return;
    }

    grid.innerHTML = filtered.map(it => {
      const isVer = it.verification_type === 'Verified Official Source';
      return `<article class="opp-card">
        <div>
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:14px">
            <span class="badge ${isVer ? 'badge-teal' : 'badge-amber'}">${isVer ? 'Verified Official Source' : 'Sample Entry'}</span>
            <div style="display:flex;gap:6px">
              <span class="badge badge-navy">${esc(it.mode)}</span>
              <span class="badge badge-neutral">${esc(it.category)}</span>
            </div>
          </div>
          <div class="opp-head">
            <img src="${logoForOpportunity(it)}" alt="${esc(it.organizer)} logo" class="opp-logo">
            <div>
              <h3>${esc(it.title)}</h3>
              <div class="opp-org">${esc(it.organizer)}</div>
            </div>
          </div>
          <p style="font-size:15px;color:var(--ink-2);margin-top:14px">${esc(it.description)}</p>
        </div>

        <div>
          <div class="opp-facts">
            <div><strong>Eligibility:</strong> ${esc(it.eligibility)}</div>
            <div><strong>Deadline:</strong> ${esc(it.deadline)}</div>
            <div><strong>Location:</strong> ${esc(it.location)} (${esc(it.scope)})</div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px">
            <div style="display:flex;gap:8px">
              ${state.user?.role === 'student' ? `<button type="button" class="btn-outline btn-sm" data-save-opp="${it.id}">${it.saved ? '★ Saved' : '☆ Save'}</button>` : ''}
              ${isCoordinator ? `<button type="button" class="btn-danger" data-del-opp="${it.id}">Delete</button>` : ''}
            </div>
            <a href="${esc(it.source_url)}" target="_blank" rel="noopener noreferrer" class="btn-primary btn-sm">Official Portal ↗</a>
          </div>
        </div>
      </article>`;
    }).join('');

    grid.querySelectorAll('[data-save-opp]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.saveOpp);
        const saved = await actions.toggleSaveOpportunity(id);
        const target = items.find(x => x.id === id);
        if (target) target.saved = saved;
        applyFilters();
      });
    });

    grid.querySelectorAll('[data-del-opp]').forEach(btn => {
      btn.addEventListener('click', async () => {
        await actions.deleteOpportunity(Number(btn.dataset.delOpp));
        renderOpportunities(container, state, actions);
      });
    });
  }

  ['opp-q', 'opp-scope', 'opp-mode', 'opp-cat', 'opp-loc', 'opp-elig', 'opp-status'].forEach(id => {
    container.querySelector(`#${id}`).addEventListener(id === 'opp-q' ? 'input' : 'change', applyFilters);
  });
  const savedChk = container.querySelector('#opp-saved-only');
  if (savedChk) savedChk.addEventListener('change', applyFilters);

  container.querySelector('#opp-reset').addEventListener('click', () => {
    container.querySelector('#opp-q').value = '';
    ['opp-scope', 'opp-mode', 'opp-cat', 'opp-loc', 'opp-elig', 'opp-status'].forEach(id => container.querySelector(`#${id}`).value = 'all');
    if (savedChk) savedChk.checked = false;
    applyFilters();
  });

  applyFilters();
}
