import { esc } from './analytics-core.js';
import { renderDiscover } from './sections/discover.js';
import { renderMySpace } from './sections/myspace.js';
import { renderCompare } from './sections/compare.js';
import { renderOpportunities } from './sections/opportunities.js';
import { renderRoadmap } from './sections/roadmap.js';
import { renderTrends } from './sections/trends.js';

const SECTIONS = ['discover', 'myspace', 'compare', 'opportunities', 'roadmap', 'trends'];

const state = {
  section: 'discover',
  institutional: null,
  user: null,
  dossier: null,
  mySpaceTab: 'overview',
  roadmapYearOverride: null,
  whatIfProfile: null,
  roadmapPreviewProfile: null,
  guestRoadmapProgress: {}
};

async function api(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function toast(msg) {
  const region = document.getElementById('toast-region');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  region.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function syncSessionPill() {
  const sidebarBox = document.getElementById('sidebar-student');
  const mobileChip = document.getElementById('mobile-session-chip');
  if (!state.user) {
    if (sidebarBox) {
      sidebarBox.innerHTML = `<div class="student-card">
        <div class="s-name">NIE Guest Explorer</div>
        <div class="s-sub">Public institutional view</div>
        <div class="student-card-actions">
          <button type="button" class="btn-secondary btn-sm" id="sidebar-enter-space">Enter My Space →</button>
        </div>
      </div>`;
      sidebarBox.querySelector('#sidebar-enter-space')?.addEventListener('click', () => {
        closeMobileDrawer();
        actions.navigate('myspace');
      });
    }
    if (mobileChip) mobileChip.innerHTML = '';
    return;
  }

  const isCoord = state.user.role === 'coordinator';
  const prof = state.dossier?.profile;
  const subLabel = isCoord
    ? 'Placement Coordinator Mode'
    : (prof ? `${prof.branch || 'Student'} · Year ${prof.academic_year || '—'}` : 'Personal Demo Profile');

  if (sidebarBox) {
    sidebarBox.innerHTML = `<div class="student-card">
      <div class="s-name">${esc(isCoord ? 'Coordinator Mode' : state.user.full_name)}</div>
      <div class="s-sub">${esc(subLabel)}</div>
      <div class="student-card-actions">
        <span class="badge ${isCoord ? 'amber' : 'teal'}">${isCoord ? 'Staff' : 'Demo Profile'}</span>
        <button type="button" class="text-btn" id="sidebar-signout">${isCoord ? 'Exit' : 'Switch'}</button>
      </div>
    </div>`;
    sidebarBox.querySelector('#sidebar-signout')?.addEventListener('click', () => actions.logout());
  }

  if (mobileChip) {
    mobileChip.innerHTML = `<span class="badge ${isCoord ? 'amber' : 'teal'}">${esc(isCoord ? 'Coordinator' : state.user.full_name)}</span>`;
  }
}

function closeMobileDrawer() {
  const sb = document.getElementById('app-sidebar');
  const bd = document.getElementById('sidebar-backdrop');
  if (sb) sb.classList.remove('open');
  if (bd) bd.hidden = true;
}

function initMobileDrawer() {
  const sb = document.getElementById('app-sidebar');
  const bd = document.getElementById('sidebar-backdrop');
  const openBtn = document.getElementById('sidebar-toggle');
  const closeBtn = document.getElementById('sidebar-close');
  const openDrawer = () => {
    if (sb) sb.classList.add('open');
    if (bd) bd.hidden = false;
  };
  openBtn?.addEventListener('click', openDrawer);
  closeBtn?.addEventListener('click', closeMobileDrawer);
  bd?.addEventListener('click', closeMobileDrawer);
  document.querySelectorAll('#primary-nav a').forEach(a => {
    a.addEventListener('click', () => closeMobileDrawer());
  });
}

async function refreshDossier() {
  if (state.user?.role === 'student') {
    state.dossier = await api('/api/profile');
  } else {
    state.dossier = null;
  }
  syncSessionPill();
}

const actions = {
  navigate(sec) {
    if (!SECTIONS.includes(sec)) sec = 'discover';
    location.hash = '#' + sec;
  },
  async demoEnter(full_name, preset = '') {
    const res = await api('/api/demo/enter', {
      method: 'POST',
      body: JSON.stringify({ full_name, preset })
    });
    state.user = res.user;
    state.dossier = res.data;
    state.roadmapYearOverride = null;
    syncSessionPill();
    toast(`Welcome, ${res.user.full_name}`);
    renderCurrentSection();
  },
  async login(identifier, password) {
    const res = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password })
    });
    state.user = res.user;
    state.dossier = res.data || null;
    state.roadmapYearOverride = null;
    syncSessionPill();
    toast(`Signed in as ${res.user.full_name}`);
    renderCurrentSection();
  },
  async logout() {
    await api('/api/auth/logout', { method: 'POST' });
    state.user = null;
    state.dossier = null;
    state.roadmapYearOverride = null;
    syncSessionPill();
    renderCurrentSection();
  },
  async updateProfile(payload) {
    state.dossier = await api('/api/profile', { method: 'PUT', body: JSON.stringify(payload) });
    state.user.full_name = state.dossier.profile.full_name;
    syncSessionPill();
    toast('Profile updated');
    renderCurrentSection();
  },
  async saveSemester(payload) {
    state.dossier = await api('/api/profile/semesters', { method: 'POST', body: JSON.stringify(payload) });
    toast(`Semester ${payload.semester} saved`);
    renderCurrentSection();
  },
  async deleteSemester(sem) {
    state.dossier = await api(`/api/profile/semesters/${sem}`, { method: 'DELETE' });
    toast(`Semester ${sem} removed`);
    renderCurrentSection();
  },
  async addPortfolio(type, payload) {
    state.dossier = await api(`/api/profile/${type}`, { method: 'POST', body: JSON.stringify(payload) });
    toast('Saved to your profile');
    renderCurrentSection();
  },
  async deletePortfolio(type, id) {
    state.dossier = await api(`/api/profile/${type}/${id}`, { method: 'DELETE' });
    toast('Removed item');
    renderCurrentSection();
  },
  async updateRoadmapGoal(goal_id, status) {
    state.dossier = await api('/api/roadmap/progress', {
      method: 'PUT',
      body: JSON.stringify({ goal_id, status })
    });
    renderCurrentSection();
  },
  async toggleSaveOpportunity(opportunity_id) {
    const res = await api('/api/opportunities/save', {
      method: 'POST',
      body: JSON.stringify({ opportunity_id })
    });
    toast(res.saved ? 'Opportunity saved' : 'Removed from saved');
    return res.saved;
  },
  async createOpportunity(payload) {
    await api('/api/opportunities', { method: 'POST', body: JSON.stringify(payload) });
    toast('Opportunity published');
  },
  async deleteOpportunity(id) {
    await api(`/api/opportunities/${id}`, { method: 'DELETE' });
    toast('Opportunity deleted');
  }
};

function renderCurrentSection() {
  if (!state.institutional) return;
  let sec = (location.hash || '#discover').slice(1);
  if (!SECTIONS.includes(sec)) sec = 'discover';
  state.section = sec;

  SECTIONS.forEach(s => {
    const el = document.getElementById(`sec-${s}`);
    if (el) el.hidden = s !== sec;
  });
  document.querySelectorAll('#primary-nav a').forEach(a => {
    a.setAttribute('aria-current', a.dataset.section === sec ? 'page' : 'false');
  });

  const target = document.getElementById(`sec-${sec}`);
  if (sec === 'discover') renderDiscover(target, state, actions);
  else if (sec === 'myspace') renderMySpace(target, state, actions);
  else if (sec === 'compare') renderCompare(target, state, actions);
  else if (sec === 'opportunities') renderOpportunities(target, state, actions);
  else if (sec === 'roadmap') renderRoadmap(target, state, actions);
  else if (sec === 'trends') renderTrends(target, state, actions);
}

function initTooltips() {
  const tip = document.getElementById('chart-tooltip');
  const place = (x, y) => {
    const pad = 14, w = tip.offsetWidth, h = tip.offsetHeight;
    let lx = x + pad, ly = y + pad;
    if (lx + w > window.innerWidth - 10) lx = x - w - pad;
    if (ly + h > window.innerHeight - 10) ly = y - h - pad;
    tip.style.left = Math.max(8, lx) + 'px';
    tip.style.top = Math.max(8, ly) + 'px';
  };
  document.addEventListener('mouseover', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (!t) return;
    tip.textContent = t.getAttribute('data-tip');
    tip.classList.add('on');
    place(e.clientX, e.clientY);
  });
  document.addEventListener('mousemove', e => {
    if (tip.classList.contains('on')) place(e.clientX, e.clientY);
  });
  document.addEventListener('mouseout', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (t) tip.classList.remove('on');
  });
  document.addEventListener('focusin', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (!t) return;
    const r = t.getBoundingClientRect();
    tip.textContent = t.getAttribute('data-tip');
    tip.classList.add('on');
    place(r.left, r.bottom);
  });
  document.addEventListener('focusout', () => tip.classList.remove('on'));
}

function initCoordinatorModal() {
  const modal = document.getElementById('coord-modal');
  const errBox = document.getElementById('coord-err');
  document.getElementById('coord-open-btn').addEventListener('click', () => {
    errBox.hidden = true;
    modal.hidden = false;
  });
  document.getElementById('coord-close-btn').addEventListener('click', () => { modal.hidden = true; });
  modal.addEventListener('click', e => { if (e.target.id === 'coord-modal') modal.hidden = true; });
  document.getElementById('coord-demo-fill').addEventListener('click', async () => {
    try {
      await actions.login('placement.cell@nie.ac.in', 'AdminNIE@2026');
      modal.hidden = true;
      actions.navigate('opportunities');
    } catch (err) {
      errBox.textContent = err.message;
      errBox.hidden = false;
    }
  });
  document.getElementById('coord-form').addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    errBox.hidden = true;
    try {
      await actions.login(fd.get('identifier'), fd.get('password'));
      modal.hidden = true;
      actions.navigate('opportunities');
    } catch (err) {
      errBox.textContent = err.message;
      errBox.hidden = false;
    }
  });
}

async function boot() {
  initTooltips();
  initMobileDrawer();
  initCoordinatorModal();
  window.addEventListener('hashchange', () => {
    renderCurrentSection();
    window.scrollTo({ top: 0 });
  });

  try {
    const [inst, me] = await Promise.all([api('/api/institutional'), api('/api/auth/me')]);
    state.institutional = inst;
    state.user = me.user;
    await refreshDossier();
    syncSessionPill();
    const loader = document.getElementById('loading-banner');
    if (loader) loader.remove();
    renderCurrentSection();
  } catch (err) {
    const loader = document.getElementById('loading-banner');
    if (loader) {
      loader.innerHTML = `<div class="notice-soft terra">Failed to load OpportunityGap: ${esc(err.message)}</div>`;
    }
  }
}

boot();
