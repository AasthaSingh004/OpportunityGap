import {
  BRANCHES, EXTRA_SKILL_OPTIONS, esc, nn, pct, f1, f2,
  computeReadinessProfile
} from '../analytics-core.js';
import { semesterLineChart, readinessRing } from '../charts.js';

export function renderMySpace(container, state, actions) {
  const user = state.user;

  if (!user || user.role !== 'student') {
    container.innerHTML = `
      <div class="welcome-gate">
        <span class="badge badge-teal" style="margin-bottom:14px">Personal Student Space · Demo Preview</span>
        <h1>What should we call you?</h1>
        <p>Enter your first name to open a private guest profile. Track your CGPA, skills, semester progress, and personalised placement roadmap.</p>
        <form id="ms-name-form" class="welcome-form">
          <input type="text" name="full_name" required minlength="2" maxlength="60" placeholder="Enter your name (e.g. Ananya)" aria-label="Your name" autofocus>
          <button type="submit" class="btn-primary">Continue →</button>
        </form>
        <div id="ms-name-err" class="form-error" hidden style="margin-top:12px"></div>

        <div class="quick-presets">
          <div style="font-size:14px;color:var(--muted);margin-bottom:10px;font-weight:500">Or jump in with a pre-filled sample profile:</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button type="button" class="btn-outline btn-sm" data-preset="cse3|Ananya Kulkarni">Ananya · 3rd Yr CSE</button>
            <button type="button" class="btn-outline btn-sm" data-preset="mech2|Rohan Gowda">Rohan · 2nd Yr MECH</button>
          </div>
        </div>
        <p style="font-size:13px;color:var(--muted);margin-top:18px">
          Your guest data is stored only for this browser session and kept completely separate from NIE's 2026 historical dataset.
        </p>
      </div>
    `;

    container.querySelector('#ms-name-form').addEventListener('submit', async e => {
      e.preventDefault();
      const name = new FormData(e.target).get('full_name');
      const errBox = container.querySelector('#ms-name-err');
      errBox.hidden = true;
      try {
        await actions.demoEnter(name, '');
      } catch (err) {
        errBox.textContent = err.message;
        errBox.hidden = false;
      }
    });

    container.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [preset, name] = btn.dataset.preset.split('|');
        actions.demoEnter(name, preset);
      });
    });
    return;
  }

  const dossier = state.dossier;
  if (!dossier) return;

  const p = dossier.profile;
  const counts = {
    projects: dossier.projects.length,
    internships: dossier.internships.length,
    certifications: dossier.certifications.length
  };
  const readiness = computeReadinessProfile(p, counts, state.institutional.companies);

  const strengths = [];
  const gaps = [];
  if (p.active_backlogs === 0) strengths.push('Zero active backlogs');
  else gaps.push(`Clear ${p.active_backlogs} active backlog(s)`);
  if (nn(p.cgpa) && p.cgpa >= 7.5) strengths.push(`CGPA ${f2(p.cgpa)} opens ${pct(readiness.elig.pct, 0)} of recruiters`);
  else gaps.push(`Target CGPA ≥ 7.5 (opens 82% of recruiters)`);
  if (nn(p.aptitude_score) && p.aptitude_score >= 60) strengths.push(`Aptitude ${f1(p.aptitude_score)} ≥ 60`);
  else gaps.push('Raise aptitude score above 60');
  if (nn(p.coding_score) && p.coding_score >= 60) strengths.push(`Coding ${f1(p.coding_score)} ≥ 60`);
  else gaps.push('Raise coding score above 60');
  if (p.dsa) strengths.push('DSA covered');
  else gaps.push('Learn DSA (only 43% of batch has it)');
  if (p.sql) strengths.push('SQL covered');
  else gaps.push('Add SQL fundamentals');
  if (counts.projects >= 2) strengths.push(`${counts.projects} projects built`);
  else gaps.push('Build 2+ projects');

  const activeTab = state.mySpaceTab || 'overview';

  container.innerHTML = `
    <div class="page-header">
      <div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
          <span class="badge badge-teal">Guest Demo Profile · Private Session</span>
          <span class="badge badge-navy">${esc(p.branch)} · Year ${p.academic_year} · Sem ${p.semester}</span>
        </div>
        <h1>Hi, ${esc(p.full_name)}</h1>
        <p>${p.target_role ? `Goal: ${esc(p.target_role)} · ` : ''}Personal updates are isolated to your session and never alter institutional records.</p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button type="button" class="btn-outline" id="ms-go-compare">Compare with Cohort</button>
        <button type="button" class="btn-primary" id="ms-go-roadmap">View Your Roadmap</button>
      </div>
    </div>

    <div class="kpi-row">
      <div class="kpi-block">
        <div class="kpi-val num">${nn(p.cgpa) ? f2(p.cgpa) : '—'}</div>
        <div class="kpi-lbl">Current CGPA</div>
        <div class="kpi-sub">${readiness.elig.pct != null ? `Unlocks ${pct(readiness.elig.pct, 0)} of stated cut-offs` : 'Add CGPA to check eligibility'}</div>
      </div>
      <div class="kpi-block">
        <div class="kpi-val teal num">${readiness.coreSkillsCount} / 4</div>
        <div class="kpi-lbl">Core Skills</div>
        <div class="kpi-sub">${[p.python ? 'Python' : '', p.c_cpp ? 'C/C++' : '', p.dsa ? 'DSA' : '', p.sql ? 'SQL' : ''].filter(Boolean).join(', ') || 'None selected yet'}</div>
      </div>
      <div class="kpi-block">
        <div class="kpi-val num">${counts.projects} · ${counts.internships} · ${counts.certifications}</div>
        <div class="kpi-lbl">Projects · Internships · Certs</div>
        <div class="kpi-sub">Portfolio experience log</div>
      </div>
      <div class="kpi-block">
        <div class="kpi-val ${p.active_backlogs === 0 ? 'teal' : 'terra'} num">${p.active_backlogs}</div>
        <div class="kpi-lbl">Active Backlogs</div>
        <div class="kpi-sub">${p.active_backlogs === 0 ? 'Eligible for no-backlog drives' : 'Priority to clear'}</div>
      </div>
    </div>

    <div class="space-grid">
      <aside class="space-summary">
        <div style="display:flex;align-items:center;gap:18px">
          ${readinessRing(readiness.readiness)}
          <div>
            <div style="font-size:14px;color:var(--muted);font-weight:600">Placement Readiness</div>
            <div style="font-size:20px;font-weight:800;color:var(--navy);margin-top:2px">
              ${readiness.readiness >= 70 ? 'Strong Pace' : readiness.readiness >= 45 ? 'Building Up' : 'Early Stage'}
            </div>
            <div style="font-size:13.5px;color:var(--ink-2);margin-top:4px">Aptitude ${nn(p.aptitude_score) ? f1(p.aptitude_score) : '—'} · Coding ${nn(p.coding_score) ? f1(p.coding_score) : '—'}</div>
          </div>
        </div>

        <div>
          <div style="font-size:14px;font-weight:700;color:var(--teal);margin-bottom:8px">Strengths</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${strengths.length ? strengths.map(s => `<span class="badge badge-teal">${esc(s)}</span>`).join('') : '<span class="muted-copy">Update your profile to surface strengths</span>'}
          </div>
        </div>

        <div>
          <div style="font-size:14px;font-weight:700;color:var(--terra);margin-bottom:8px">Focus Areas</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${gaps.length ? gaps.map(g => `<span class="badge badge-terra">${esc(g)}</span>`).join('') : '<span class="badge badge-teal">All key targets met</span>'}
          </div>
        </div>

        <details class="how-calc" style="margin-top:0">
          <summary>How is readiness scored?</summary>
          <p>Weighted heuristic: Coding (25%), Aptitude (20%), Core Skills (20%), CGPA (15%), Projects/Internships/Certs (10%), Communication (10%), with an eligibility penalty if active backlogs &gt; 0.</p>
        </details>
      </aside>

      <div>
        <div class="pill-tabs" role="tablist">
          <button type="button" class="pill-tab ${activeTab === 'overview' ? 'active' : ''}" data-tab="overview">Edit Profile &amp; Scores</button>
          <button type="button" class="pill-tab ${activeTab === 'skills' ? 'active' : ''}" data-tab="skills">Skills (${readiness.coreSkillsCount + (p.technical_skills?.length || 0)})</button>
          <button type="button" class="pill-tab ${activeTab === 'semesters' ? 'active' : ''}" data-tab="semesters">Semester Progress (${dossier.semesters.length})</button>
          <button type="button" class="pill-tab ${activeTab === 'portfolio' ? 'active' : ''}" data-tab="portfolio">Projects, Internships &amp; Certs</button>
        </div>
        <div id="ms-panel"></div>
      </div>
    </div>
  `;

  container.querySelector('#ms-go-compare').addEventListener('click', () => actions.navigate('compare'));
  container.querySelector('#ms-go-roadmap').addEventListener('click', () => actions.navigate('roadmap'));
  container.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.mySpaceTab = btn.dataset.tab;
      renderMySpace(container, state, actions);
    });
  });

  const panel = container.querySelector('#ms-panel');

  if (activeTab === 'overview') {
    panel.innerHTML = `
      <div class="viz-card">
        <div class="viz-head"><div><h2>Academic &amp; Assessment Details</h2><p class="viz-takeaway">Update your numbers — benchmarks and your roadmap update immediately.</p></div></div>
        <form id="ms-profile-form" class="form-stack">
          <div class="form-row-2">
            <label class="field-lbl">Your Name<input type="text" name="full_name" required value="${esc(p.full_name)}"></label>
            <label class="field-lbl">Branch<select name="branch">${BRANCHES.map(b => `<option value="${b}" ${p.branch === b ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
          </div>
          <div class="form-row-3">
            <label class="field-lbl">Academic Year<select name="academic_year">${[1, 2, 3, 4].map(y => `<option value="${y}" ${p.academic_year === y ? 'selected' : ''}>Year ${y}</option>`).join('')}</select></label>
            <label class="field-lbl">Semester<select name="semester">${[1, 2, 3, 4, 5, 6, 7, 8].map(s => `<option value="${s}" ${p.semester === s ? 'selected' : ''}>Sem ${s}</option>`).join('')}</select></label>
            <label class="field-lbl">Active Backlogs<input type="number" min="0" max="20" name="active_backlogs" value="${p.active_backlogs ?? 0}"></label>
          </div>
          <div class="form-row-2">
            <label class="field-lbl">Current CGPA (0–10)<input type="number" step="0.01" min="0" max="10" name="cgpa" value="${p.cgpa ?? ''}" placeholder="e.g. 7.85"></label>
            <label class="field-lbl">Target Role<input type="text" name="target_role" value="${esc(p.target_role)}" placeholder="e.g. Software Engineer, Embedded Systems"></label>
          </div>
          <div class="form-row-3">
            <label class="field-lbl">Aptitude Score (0–100)<input type="number" step="1" min="0" max="100" name="aptitude_score" value="${p.aptitude_score ?? ''}" placeholder="e.g. 64"></label>
            <label class="field-lbl">Coding Score (0–100)<input type="number" step="1" min="0" max="100" name="coding_score" value="${p.coding_score ?? ''}" placeholder="e.g. 60"></label>
            <label class="field-lbl">Communication (1–10)<input type="number" step="0.5" min="1" max="10" name="communication_rating" value="${p.communication_rating ?? ''}" placeholder="e.g. 7"></label>
          </div>
          <div id="ms-profile-err" class="form-error" hidden></div>
          <div style="display:flex;justify-content:flex-end"><button type="submit" class="btn-primary">Save Changes</button></div>
        </form>
      </div>
    `;
    panel.querySelector('#ms-profile-form').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const errBox = panel.querySelector('#ms-profile-err');
      errBox.hidden = true;
      try {
        await actions.updateProfile({
          ...p,
          full_name: fd.get('full_name'),
          branch: fd.get('branch'),
          academic_year: Number(fd.get('academic_year')),
          semester: Number(fd.get('semester')),
          active_backlogs: Number(fd.get('active_backlogs') || 0),
          cgpa: fd.get('cgpa') === '' ? null : Number(fd.get('cgpa')),
          target_role: fd.get('target_role'),
          aptitude_score: fd.get('aptitude_score') === '' ? null : Number(fd.get('aptitude_score')),
          coding_score: fd.get('coding_score') === '' ? null : Number(fd.get('coding_score')),
          communication_rating: fd.get('communication_rating') === '' ? null : Number(fd.get('communication_rating'))
        });
      } catch (err) {
        errBox.textContent = err.message;
        errBox.hidden = false;
      }
    });
  } else if (activeTab === 'skills') {
    const extraSet = new Set(p.technical_skills || []);
    const customExtras = (p.technical_skills || []).filter(s => !EXTRA_SKILL_OPTIONS.includes(s));
    panel.innerHTML = `
      <div class="viz-card">
        <div class="viz-head"><div><h2>Technical Skills</h2><p class="viz-takeaway">Select the languages, fundamentals, and tools you have practised.</p></div></div>
        <form id="ms-skills-form" class="form-stack">
          <div style="font-size:14.5px;font-weight:700;color:var(--navy)">Core Tracked Skills</div>
          <div class="skill-grid">
            <label class="skill-check"><input type="checkbox" name="python" ${p.python ? 'checked' : ''}><span>Python</span></label>
            <label class="skill-check"><input type="checkbox" name="c_cpp" ${p.c_cpp ? 'checked' : ''}><span>C / C++</span></label>
            <label class="skill-check"><input type="checkbox" name="dsa" ${p.dsa ? 'checked' : ''}><span>DSA</span></label>
            <label class="skill-check"><input type="checkbox" name="sql" ${p.sql ? 'checked' : ''}><span>SQL</span></label>
          </div>
          <div style="font-size:14.5px;font-weight:700;color:var(--navy);margin-top:8px">Recruiter-Demanded Technologies</div>
          <div class="skill-grid">
            ${EXTRA_SKILL_OPTIONS.map(sk => `
              <label class="skill-check"><input type="checkbox" name="extra" value="${esc(sk)}" ${extraSet.has(sk) ? 'checked' : ''}><span>${esc(sk)}</span></label>
            `).join('')}
          </div>
          <label class="field-lbl">Other Skills (comma-separated)<input type="text" name="custom_skills" value="${esc(customExtras.join(', '))}" placeholder="e.g. Kubernetes, TensorFlow, AutoCAD"></label>
          <div style="display:flex;justify-content:flex-end"><button type="submit" class="btn-primary">Save Skills</button></div>
        </form>
      </div>
    `;
    panel.querySelector('#ms-skills-form').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const checkedExtras = fd.getAll('extra');
      const custom = String(fd.get('custom_skills') || '').split(',').map(s => s.trim()).filter(Boolean);
      await actions.updateProfile({
        ...p,
        python: fd.get('python') ? 1 : 0,
        c_cpp: fd.get('c_cpp') ? 1 : 0,
        dsa: fd.get('dsa') ? 1 : 0,
        sql: fd.get('sql') ? 1 : 0,
        technical_skills: [...new Set([...checkedExtras, ...custom])]
      });
    });
  } else if (activeTab === 'semesters') {
    panel.innerHTML = `
      <div class="viz-stack">
        <div class="viz-card">
          <div class="viz-head"><div><h2>Progress Over Semesters</h2><p class="viz-takeaway">SGPA &amp; Cumulative CGPA (left) vs. Coding practice score (right)</p></div></div>
          <div class="legend-row">
            <span><i style="background:var(--navy)"></i>Cumulative CGPA</span>
            <span><i style="background:var(--teal)"></i>Semester SGPA</span>
            <span><i style="background:var(--terra)"></i>Coding Practice</span>
          </div>
          ${semesterLineChart(dossier.semesters)}
        </div>

        <div class="viz-card">
          <div class="viz-head"><div><h2>Add or Update a Semester</h2></div></div>
          <form id="ms-sem-form" class="form-stack">
            <div class="form-row-3">
              <label class="field-lbl">Semester<select name="semester">${[1, 2, 3, 4, 5, 6, 7, 8].map(s => `<option value="${s}" ${s === p.semester ? 'selected' : ''}>Sem ${s}</option>`).join('')}</select></label>
              <label class="field-lbl">SGPA (0–10)<input type="number" step="0.01" min="0" max="10" name="sgpa" placeholder="8.10"></label>
              <label class="field-lbl">Cumulative CGPA<input type="number" step="0.01" min="0" max="10" name="cgpa_cumulative" placeholder="7.90"></label>
            </div>
            <div class="form-row-2">
              <label class="field-lbl">Aptitude Practice (0–100)<input type="number" min="0" max="100" name="aptitude_practice" placeholder="60"></label>
              <label class="field-lbl">Coding Practice (0–100)<input type="number" min="0" max="100" name="coding_practice" placeholder="58"></label>
            </div>
            <label class="field-lbl">Notes<input type="text" name="notes" placeholder="Key milestones this semester"></label>
            <div style="display:flex;justify-content:flex-end"><button type="submit" class="btn-primary">Save Semester</button></div>
          </form>
        </div>

        ${dossier.semesters.length ? `
          <div class="table-wrap">
            <table>
              <thead><tr><th>Sem</th><th class="n">SGPA</th><th class="n">CGPA</th><th class="n">Aptitude</th><th class="n">Coding</th><th>Notes</th><th></th></tr></thead>
              <tbody>
                ${dossier.semesters.map(s => `
                  <tr>
                    <td><strong>Sem ${s.semester}</strong></td>
                    <td class="n">${s.sgpa != null ? f2(s.sgpa) : '—'}</td>
                    <td class="n">${s.cgpa_cumulative != null ? f2(s.cgpa_cumulative) : '—'}</td>
                    <td class="n">${s.aptitude_practice ?? '—'}</td>
                    <td class="n">${s.coding_practice ?? '—'}</td>
                    <td>${esc(s.notes)}</td>
                    <td class="n"><button type="button" class="btn-danger" data-del-sem="${s.semester}">Remove</button></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>` : ''}
      </div>
    `;
    panel.querySelector('#ms-sem-form').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await actions.saveSemester({
        semester: Number(fd.get('semester')),
        sgpa: fd.get('sgpa') === '' ? null : Number(fd.get('sgpa')),
        cgpa_cumulative: fd.get('cgpa_cumulative') === '' ? null : Number(fd.get('cgpa_cumulative')),
        aptitude_practice: fd.get('aptitude_practice') === '' ? null : Number(fd.get('aptitude_practice')),
        coding_practice: fd.get('coding_practice') === '' ? null : Number(fd.get('coding_practice')),
        notes: fd.get('notes')
      });
    });
    panel.querySelectorAll('[data-del-sem]').forEach(b => b.addEventListener('click', () => actions.deleteSemester(Number(b.dataset.delSem))));
  } else if (activeTab === 'portfolio') {
    panel.innerHTML = `
      <div class="viz-stack">
        <div class="viz-card">
          <div class="viz-head"><div><h2>Projects (${dossier.projects.length})</h2><p class="viz-takeaway">4+ projects align with 74% placement in the NIE dataset.</p></div></div>
          <form id="ms-proj-form" class="form-stack" style="margin-bottom:16px">
            <div class="form-row-2">
              <label class="field-lbl">Project Title<input type="text" name="title" required placeholder="e.g. Campus Energy Monitor"></label>
              <label class="field-lbl">Tech Stack<input type="text" name="tech_stack" placeholder="e.g. Python, SQL"></label>
            </div>
            <label class="field-lbl">Description<input type="text" name="description" placeholder="Brief summary of what you built"></label>
            <div style="display:flex;justify-content:flex-end"><button type="submit" class="btn-primary btn-sm">Add Project</button></div>
          </form>
          <div class="item-list">
            ${dossier.projects.length ? dossier.projects.map(pr => `
              <div class="item-row">
                <div><strong>${esc(pr.title)}</strong> <span class="badge badge-navy">${esc(pr.tech_stack || 'Project')}</span>${pr.description ? `<p style="font-size:14.5px;color:var(--ink-2);margin-top:4px">${esc(pr.description)}</p>` : ''}</div>
                <button type="button" class="btn-danger" data-del-proj="${pr.id}">Delete</button>
              </div>`).join('') : '<div class="empty-state">No projects added yet.</div>'}
          </div>
        </div>

        <div class="viz-card">
          <div class="viz-head"><div><h2>Internships (${dossier.internships.length})</h2><p class="viz-takeaway">1+ internship adds +15 percentage points to placement rate.</p></div></div>
          <form id="ms-int-form" class="form-stack" style="margin-bottom:16px">
            <div class="form-row-3">
              <label class="field-lbl">Company<input type="text" name="company" required placeholder="e.g. Bosch"></label>
              <label class="field-lbl">Role<input type="text" name="role" required placeholder="e.g. Intern"></label>
              <label class="field-lbl">Weeks<input type="number" min="1" max="104" name="duration_weeks" value="6"></label>
            </div>
            <div class="form-row-2">
              <label class="field-lbl">Mode<select name="mode"><option>Onsite</option><option>Remote</option><option>Hybrid</option></select></label>
              <label class="field-lbl">Year<input type="text" name="year_label" placeholder="2025"></label>
            </div>
            <div style="display:flex;justify-content:flex-end"><button type="submit" class="btn-primary btn-sm">Add Internship</button></div>
          </form>
          <div class="item-list">
            ${dossier.internships.length ? dossier.internships.map(it => `
              <div class="item-row">
                <div><strong>${esc(it.role)}</strong> · ${esc(it.company)} <span class="badge badge-teal">${it.duration_weeks} wks · ${esc(it.mode)}</span></div>
                <button type="button" class="btn-danger" data-del-int="${it.id}">Delete</button>
              </div>`).join('') : '<div class="empty-state">No internships added yet.</div>'}
          </div>
        </div>

        <div class="viz-card">
          <div class="viz-head"><div><h2>Certifications (${dossier.certifications.length})</h2></div></div>
          <form id="ms-cert-form" class="form-stack" style="margin-bottom:16px">
            <div class="form-row-3">
              <label class="field-lbl">Title<input type="text" name="title" required placeholder="e.g. NPTEL Cloud Computing"></label>
              <label class="field-lbl">Issuer<input type="text" name="issuer" placeholder="e.g. IIT Kharagpur"></label>
              <label class="field-lbl">Year<input type="text" name="year_label" placeholder="2025"></label>
            </div>
            <div style="display:flex;justify-content:flex-end"><button type="submit" class="btn-primary btn-sm">Add Certification</button></div>
          </form>
          <div class="item-list">
            ${dossier.certifications.length ? dossier.certifications.map(ct => `
              <div class="item-row">
                <div><strong>${esc(ct.title)}</strong> <span class="badge badge-neutral">${esc(ct.issuer || 'Verified')} ${esc(ct.year_label)}</span></div>
                <button type="button" class="btn-danger" data-del-cert="${ct.id}">Delete</button>
              </div>`).join('') : '<div class="empty-state">No certifications added yet.</div>'}
          </div>
        </div>
      </div>
    `;
    panel.querySelector('#ms-proj-form').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await actions.addPortfolio('projects', { title: fd.get('title'), tech_stack: fd.get('tech_stack'), description: fd.get('description') });
    });
    panel.querySelector('#ms-int-form').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await actions.addPortfolio('internships', {
        company: fd.get('company'), role: fd.get('role'), duration_weeks: Number(fd.get('duration_weeks') || 4),
        mode: fd.get('mode'), year_label: fd.get('year_label')
      });
    });
    panel.querySelector('#ms-cert-form').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await actions.addPortfolio('certifications', { title: fd.get('title'), issuer: fd.get('issuer'), year_label: fd.get('year_label') });
    });
    panel.querySelectorAll('[data-del-proj]').forEach(b => b.addEventListener('click', () => actions.deletePortfolio('projects', b.dataset.delProj)));
    panel.querySelectorAll('[data-del-int]').forEach(b => b.addEventListener('click', () => actions.deletePortfolio('internships', b.dataset.delInt)));
    panel.querySelectorAll('[data-del-cert]').forEach(b => b.addEventListener('click', () => actions.deletePortfolio('certifications', b.dataset.delCert)));
  }
}
