import { BRANCHES, esc, nn, pct, num, f1, f2 } from '../analytics-core.js';

export async function renderCompare(container, state, actions) {
  const dossier = state.user?.role === 'student' ? state.dossier : null;
  const p = dossier ? dossier.profile : (state.whatIfProfile || {
    branch: 'CSE',
    academic_year: 3,
    cgpa: 7.5,
    active_backlogs: 0,
    aptitude_score: 58,
    coding_score: 55,
    communication_rating: 6.5,
    python: 1,
    c_cpp: 1,
    dsa: 0,
    sql: 1,
    projects: 1,
    internships: 0,
    certifications: 1
  });

  const projCount = dossier ? dossier.projects.length : (p.projects ?? 1);
  const intCount = dossier ? dossier.internships.length : (p.internships ?? 0);
  const certCount = dossier ? dossier.certifications.length : (p.certifications ?? 1);

  let bench;
  try {
    const res = await fetch(`/api/compare/benchmarks?branch=${encodeURIComponent(p.branch)}&year=${encodeURIComponent(p.academic_year || 3)}`);
    bench = await res.json();
  } catch (err) {
    container.innerHTML = `<div class="notice-soft terra">Could not load benchmarks: ${esc(err.message)}</div>`;
    return;
  }

  const hAll = bench.historical_2026.overall;
  const hBr = bench.historical_2026.branch;
  const hBrPl = bench.historical_2026.branch_placed;
  const liveYr = bench.live_student_peers.year_cohort;

  const metrics = [
    { label: 'CGPA (out of 10)', scale: 10, d: 2, yours: p.cgpa, br: hBr.cgpa.mean, brMed: hBr.cgpa.median, brPl: hBrPl.cgpa.mean, all: hAll.cgpa.mean, liveYr: liveYr.suppressed ? null : liveYr.cgpa.mean },
    { label: 'Aptitude Score', scale: 100, d: 0, yours: p.aptitude_score, br: hBr.apt.mean, brMed: hBr.apt.median, brPl: hBrPl.apt.mean, all: hAll.apt.mean, liveYr: liveYr.suppressed ? null : liveYr.apt.mean },
    { label: 'Coding Score', scale: 100, d: 0, yours: p.coding_score, br: hBr.cod.mean, brMed: hBr.cod.median, brPl: hBrPl.cod.mean, all: hAll.cod.mean, liveYr: liveYr.suppressed ? null : liveYr.cod.mean },
    { label: 'Communication (1–10)', scale: 10, d: 1, yours: p.communication_rating, br: hBr.comm.mean, brMed: hBr.comm.median, brPl: hBrPl.comm.mean, all: hAll.comm.mean, liveYr: liveYr.suppressed ? null : liveYr.comm.mean },
    { label: 'Projects Completed', scale: 6, d: 1, yours: projCount, br: hBr.proj.mean, brMed: hBr.proj.median, brPl: hBrPl.proj.mean, all: hAll.proj.mean, liveYr: liveYr.suppressed ? null : liveYr.proj.mean },
    { label: 'Internships Completed', scale: 3, d: 1, yours: intCount, br: hBr.intern.mean, brMed: hBr.intern.median, brPl: hBrPl.intern.mean, all: hAll.intern.mean, liveYr: liveYr.suppressed ? null : liveYr.intern.mean },
    { label: 'Certifications', scale: 5, d: 1, yours: certCount, br: hBr.cert.mean, brMed: hBr.cert.median, brPl: hBrPl.cert.mean, all: hAll.cert.mean, liveYr: liveYr.suppressed ? null : liveYr.cert.mean }
  ];

  const skillComp = [
    ['Python', p.python, hBr.skills.py, hBrPl.skills.py, hAll.skills.py],
    ['C / C++', p.c_cpp, hBr.skills.cpp, hBrPl.skills.cpp, hAll.skills.cpp],
    ['DSA', p.dsa, hBr.skills.dsa, hBrPl.skills.dsa, hAll.skills.dsa],
    ['SQL', p.sql, hBr.skills.sql, hBrPl.skills.sql, hAll.skills.sql]
  ];

  const fmt = (v, d) => (nn(v) ? Number(v).toFixed(d) : '—');
  const deltaBadge = (yours, ref, d) => {
    if (!nn(yours) || !nn(ref)) return '';
    const diff = Number(yours) - Number(ref);
    const sign = diff >= 0 ? '+' : '';
    return `<span class="badge ${diff >= 0 ? 'badge-teal' : 'badge-terra'}">${sign}${diff.toFixed(d)} vs ${esc(p.branch)} avg</span>`;
  };

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Where do I stand compared with ${esc(p.branch)} and NIE?</h1>
        <p>${dossier ? `Comparing <strong>${esc(p.full_name)}</strong> (${esc(p.branch)} · Year ${p.academic_year}) against anonymised cohort benchmarks.` : 'Adjust the inputs below for a quick self-check, or open My Space to enter your name.'}</p>
      </div>
      ${!dossier ? `<button type="button" class="btn-primary" id="cmp-go-space">Open My Space →</button>` : ''}
    </div>

    ${!dossier ? `
      <form id="cmp-whatif-form" class="filter-bar">
        <div class="filter-item"><label>Branch</label><select name="branch">${BRANCHES.map(b => `<option value="${b}" ${p.branch === b ? 'selected' : ''}>${b}</option>`).join('')}</select></div>
        <div class="filter-item"><label>Academic Year</label><select name="academic_year">${[1, 2, 3, 4].map(y => `<option value="${y}" ${p.academic_year === y ? 'selected' : ''}>Year ${y}</option>`).join('')}</select></div>
        <div class="filter-item"><label>CGPA</label><input type="number" step="0.05" min="0" max="10" name="cgpa" value="${p.cgpa ?? ''}"></div>
        <div class="filter-item"><label>Aptitude</label><input type="number" step="1" min="0" max="100" name="aptitude_score" value="${p.aptitude_score ?? ''}"></div>
        <div class="filter-item"><label>Coding</label><input type="number" step="1" min="0" max="100" name="coding_score" value="${p.coding_score ?? ''}"></div>
        <div class="filter-item"><label>Comm (1–10)</label><input type="number" step="0.5" min="1" max="10" name="communication_rating" value="${p.communication_rating ?? ''}"></div>
        <button type="submit" class="btn-primary">Update</button>
      </form>` : ''}

    <div class="viz-stack">
      <div class="viz-card">
        <div class="viz-head">
          <div>
            <h2>Visual Benchmark vs. ${esc(p.branch)} &amp; Placed Peers</h2>
            <p class="viz-takeaway">Teal bar = Your score · Navy marker = ${esc(p.branch)} average · Terracotta marker = ${esc(p.branch)} placed average</p>
          </div>
          <div class="legend-row" style="margin:0">
            <span><i style="background:var(--teal)"></i>You</span>
            <span><i style="background:var(--navy)"></i>${esc(p.branch)} avg</span>
            <span><i style="background:var(--terra)"></i>${esc(p.branch)} placed avg</span>
          </div>
        </div>
        <div class="bench-list">
          ${metrics.map(m => {
            const w = nn(m.yours) ? Math.max(0, Math.min(100, (100 * m.yours) / m.scale)) : 0;
            const mBr = nn(m.br) ? Math.max(0, Math.min(100, (100 * m.br) / m.scale)) : null;
            const mPl = nn(m.brPl) ? Math.max(0, Math.min(100, (100 * m.brPl) / m.scale)) : null;
            return `<div class="bench-item" style="box-shadow:none;background:var(--bg)">
              <div>
                <div style="font-size:16px;font-weight:700;color:var(--navy)">${esc(m.label)}</div>
                <div style="margin-top:6px">${deltaBadge(m.yours, m.br, m.d)}</div>
              </div>
              <div class="bench-track" tabindex="0" data-tip="${esc(`${m.label}\nYou: ${fmt(m.yours, m.d)}\n${p.branch} avg: ${fmt(m.br, m.d)}\n${p.branch} placed avg: ${fmt(m.brPl, m.d)}\nNIE avg: ${fmt(m.all, m.d)}`)}">
                <div class="bench-fill" style="width:${w.toFixed(1)}%"></div>
                ${mBr != null ? `<div class="bench-mark m-branch" style="left:calc(${mBr.toFixed(1)}% - 2px)"></div>` : ''}
                ${mPl != null ? `<div class="bench-mark m-placed" style="left:calc(${mPl.toFixed(1)}% - 2px)"></div>` : ''}
              </div>
              <div style="font-size:15px;color:var(--ink-2);text-align:right" class="num">
                You <strong>${fmt(m.yours, m.d)}</strong> · Placed <strong>${fmt(m.brPl, m.d)}</strong>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="viz-row-2">
        <article class="viz-card">
          <div class="viz-head"><div><h2>Core Skill Coverage</h2><p class="viz-takeaway">Your status vs. ${esc(p.branch)} and NIE overall</p></div></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Skill</th><th class="n">You</th><th class="n">${esc(p.branch)} %</th><th class="n">${esc(p.branch)} Placed %</th><th class="n">NIE %</th></tr></thead>
              <tbody>
                ${skillComp.map(([name, has, brPct, plPct, allPct]) => `<tr>
                  <td><strong>${esc(name)}</strong></td>
                  <td class="n">${has ? '<span class="badge badge-teal">Yes</span>' : '<span class="badge badge-terra">Missing</span>'}</td>
                  <td class="n">${pct(brPct)}</td>
                  <td class="n"><strong>${pct(plPct)}</strong></td>
                  <td class="n">${pct(allPct)}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </article>

        <article class="viz-card">
          <div class="viz-head"><div><h2>Historical vs. Live Peer Cohort</h2><p class="viz-takeaway">Anonymised aggregates only — individual student scores are never shown.</p></div></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Metric</th><th class="n">${esc(p.branch)} Avg</th><th class="n">NIE Avg</th><th class="n">Live Year ${p.academic_year} Peers</th></tr></thead>
              <tbody>
                ${metrics.slice(0, 5).map(m => `<tr>
                  <td><strong>${esc(m.label)}</strong></td>
                  <td class="n">${fmt(m.br, m.d)}</td>
                  <td class="n">${fmt(m.all, m.d)}</td>
                  <td class="n">${m.liveYr != null ? fmt(m.liveYr, m.d) : '<span class="badge badge-neutral">Hidden (&lt;3 peers)</span>'}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
          <details class="how-calc">
            <summary>How is privacy protected in Compare?</summary>
            <p>Historical benchmarks come from the 2026 graduating cohort (n=1,145; ${esc(p.branch)} n=${num(hBr.n_total)}). Live student-entered peer averages are only displayed when at least 3 active profiles exist in that cohort (k-anonymity), preventing any individual student's scores from being inferred.</p>
          </details>
        </article>
      </div>
    </div>
  `;

  const goBtn = container.querySelector('#cmp-go-space');
  if (goBtn) goBtn.addEventListener('click', () => actions.navigate('myspace'));

  const wiForm = container.querySelector('#cmp-whatif-form');
  if (wiForm) {
    wiForm.addEventListener('submit', e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      state.whatIfProfile = {
        ...p,
        branch: fd.get('branch'),
        academic_year: Number(fd.get('academic_year')),
        cgpa: fd.get('cgpa') === '' ? null : Number(fd.get('cgpa')),
        aptitude_score: fd.get('aptitude_score') === '' ? null : Number(fd.get('aptitude_score')),
        coding_score: fd.get('coding_score') === '' ? null : Number(fd.get('coding_score')),
        communication_rating: fd.get('communication_rating') === '' ? null : Number(fd.get('communication_rating'))
      };
      renderCompare(container, state, actions);
    });
  }
}
