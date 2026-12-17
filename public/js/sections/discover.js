import {
  BRANCHES, CAT_RANK, TIER_COLOR,
  BIN_CGPA, BIN_BL, BIN_INT, BIN_PROJ, BIN_CERT, BIN_APT, BIN_COD, BIN_COMM,
  esc, nn, pct, num, f1, f2, mean, median, rate, share, cats, tipRate, statusKey,
  pearson, buildCompanyDemandStats
} from '../analytics-core.js';
import {
  hbars, vbars, donut, boxplotSVG, histogramSVG, splitHistogramSVG,
  scatterSVG, corrHeatmapHTML, elbowSilhouetteSVG, dualLineChart
} from '../charts.js';

function stdDev(arr) {
  if (arr.length < 2) return null;
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / (arr.length - 1));
}

function quantile(arr, q) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return s[base + 1] !== undefined ? s[base] + rest * (s[base + 1] - s[base]) : s[base];
}

function wilsonCI(pCount, n) {
  if (!n) return [null, null];
  const z = 1.96;
  const p = pCount / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom;
  return [Math.max(0, 100 * (center - half)), Math.min(100, 100 * (center + half))];
}

function insight4(cells) {
  return `<div class="insight-grid-4">
    <div class="insight-cell c-teal"><span class="ic-q">1. Data Shows</span><p>${cells[0]}</p></div>
    <div class="insight-cell"><span class="ic-q">2. Pattern Means</span><p>${cells[1]}</p></div>
    <div class="insight-cell"><span class="ic-q">3. Why It Matters</span><p>${cells[2]}</p></div>
    <div class="insight-cell c-terra"><span class="ic-q">4. Action</span><p>${cells[3]}</p></div>
  </div>`;
}

const UNI_VARS = [
  { key: 'cgpa', label: 'CGPA (0–10)', bins: 10, min: 5, max: 10, d: 2, unit: '' },
  { key: 'apt', label: 'Aptitude Score (0–100)', bins: 12, min: 15, max: 90, d: 1, unit: 'pts' },
  { key: 'cod', label: 'Coding Score (0–100)', bins: 12, min: 0, max: 100, d: 1, unit: 'pts' },
  { key: 'comm', label: 'Communication Rating (1–10)', bins: 7, min: 3, max: 10, d: 1, unit: '/10' },
  { key: 'pkg', label: 'Package (LPA, Placed Only)', bins: 12, min: 3, max: 39, d: 2, unit: 'LPA', placedOnly: true },
  { key: 'proj', label: 'Projects Count', bins: 9, min: 0, max: 8, d: 0, unit: '' },
  { key: 'intern', label: 'Internships Count', bins: 4, min: 0, max: 3, d: 0, unit: '' },
  { key: 'cert', label: 'Certifications Count', bins: 9, min: 0, max: 8, d: 0, unit: '' },
  { key: 'bl', label: 'Active Backlogs', bins: 4, min: 0, max: 3, d: 0, unit: '' }
];

const CLUSTER_COLORS = ['#12897d', '#132238', '#526782', '#c4611e'];
const CLUSTER_NAMES_K4 = [
  'Profile A · High Academic & Project-Heavy',
  'Profile B · Internship-Rich & Balanced',
  'Profile C · Moderate Academics, Low Experience',
  'Profile D · Multi-Area Support Needed'
];
const CLUSTER_NAMES_K3 = [
  'Profile A · High Readiness & Experience',
  'Profile B · Moderate Academics, Low Internships',
  'Profile C · Foundational Support Needed'
];

export function renderDiscover(container, state) {
  const S = state.institutional.students;
  const C = state.institutional.companies;
  const DAV = state.institutional.dav;
  const demand = buildCompanyDemandStats(C);

  const ALL = rate(S);
  const placedN = S.filter(r => r.status === 'Placed').length;
  const notPlacedN = S.filter(r => r.status === 'Not placed').length;
  const notRegN = S.filter(r => r.status === 'Not registered').length;
  const unkN = S.filter(r => !r.status).length;
  const pkgAll = S.filter(r => r.status === 'Placed' && nn(r.pkg)).map(r => r.pkg);
  const medPkg = median(pkgAll);
  const totalSel = C.reduce((s, c) => s + (nn(c.selects) ? c.selects : 0), 0);

  let activeSection = state.discoverFocus || 'all';
  let selectedUniKey = state.discoverUniVar || 'cgpa';
  let selectedBivKey = state.discoverBivVar || 'cgpa';
  let selectedK = state.discoverK || 4;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>NIE Placement Data Analytics (DAV)</h1>
        <p>${num(DAV.audit.raw_rows)} raw records → ${num(DAV.audit.cleaned_rows)} cleaned students · ${DAV.audit.student_variables} student variables · ${num(C.length)} recruiters (${num(totalSel)} selections)</p>
      </div>
      <span class="badge badge-teal">Verified Cleaned Cohort · No Synthetic Imputation</span>
    </div>

    <div class="kpi-row cols-5" aria-label="Dataset summary metrics">
      <div class="kpi-block">
        <div class="kpi-val num">${num(DAV.audit.cleaned_rows)}</div>
        <div class="kpi-lbl">Cleaned Students</div>
        <div class="kpi-sub">${num(DAV.audit.raw_rows)} raw (${DAV.audit.duplicates_removed} dupes removed)</div>
      </div>
      <div class="kpi-block">
        <div class="kpi-val teal num">${pct(ALL.v)}</div>
        <div class="kpi-lbl">Placement Rate</div>
        <div class="kpi-sub">${num(placedN)} placed / ${num(ALL.n)} registered</div>
      </div>
      <div class="kpi-block">
        <div class="kpi-val terra num">${f2(medPkg)} LPA</div>
        <div class="kpi-lbl">Median Package</div>
        <div class="kpi-sub">Mean ${f2(mean(pkgAll))} LPA (n=${num(pkgAll.length)})</div>
      </div>
      <div class="kpi-block">
        <div class="kpi-val num">${num(C.length)}</div>
        <div class="kpi-lbl">Recruiters Mapped</div>
        <div class="kpi-sub">${num(totalSel)} total 2025 selects</div>
      </div>
      <div class="kpi-block">
        <div class="kpi-val num">${DAV.audit.student_variables} + ${DAV.audit.company_variables}</div>
        <div class="kpi-lbl">Variables Audited</div>
        <div class="kpi-sub">17 student · 11 recruiter cols</div>
      </div>
    </div>

    <!-- Analytical Section Filter Tabs + Cohort Filters -->
    <div class="dav-tabs" role="tablist" aria-label="Analytical stages">
      <button type="button" class="dav-tab ${activeSection === 'all' ? 'active' : ''}" data-dav="all">All Stages (A–F)</button>
      <button type="button" class="dav-tab ${activeSection === 'A' ? 'active' : ''}" data-dav="A">A. Dataset Overview</button>
      <button type="button" class="dav-tab ${activeSection === 'B' ? 'active' : ''}" data-dav="B">B. Univariate</button>
      <button type="button" class="dav-tab ${activeSection === 'C' ? 'active' : ''}" data-dav="C">C. Bivariate</button>
      <button type="button" class="dav-tab ${activeSection === 'D' ? 'active' : ''}" data-dav="D">D. Multivariate</button>
      <button type="button" class="dav-tab ${activeSection === 'E' ? 'active' : ''}" data-dav="E">E. K-Means Clustering</button>
      <button type="button" class="dav-tab ${activeSection === 'F' ? 'active' : ''}" data-dav="F">F. Statistical Tests</button>
    </div>

    <div class="filter-bar" role="group" aria-label="Filter student cohort">
      <div class="filter-item">
        <label for="disc-branch">Branch</label>
        <select id="disc-branch"><option value="all">All 8 branches</option>${BRANCHES.map(b => `<option value="${b}">${b}</option>`).join('')}</select>
      </div>
      <div class="filter-item">
        <label for="disc-status">Placement Status</label>
        <select id="disc-status">
          <option value="all">All statuses</option>
          <option value="Placed">Placed</option>
          <option value="Not placed">Not placed</option>
          <option value="Not registered">Not registered</option>
          <option value="Unknown">Status unknown</option>
        </select>
      </div>
      <div class="filter-item">
        <label for="disc-cgpa">CGPA Band</label>
        <select id="disc-cgpa">
          <option value="all">All CGPA</option>
          <option value="lt65">&lt; 6.5</option>
          <option value="mid">6.5 – 7.49</option>
          <option value="hi">7.5 – 8.49</option>
          <option value="top">≥ 8.5</option>
        </select>
      </div>
      <div class="filter-item">
        <label for="disc-tier">Offer Tier</label>
        <select id="disc-tier">
          <option value="all">All tiers</option>
          <option value="Open Dream">Open Dream</option>
          <option value="Dream">Dream</option>
          <option value="Core">Core</option>
          <option value="Mass">Mass</option>
          <option value="No offer">No offer</option>
        </select>
      </div>
      <button type="button" class="btn-outline" id="disc-reset">Reset Filters</button>
    </div>
    <p id="disc-scope" style="font-size:16.5px;color:var(--muted);margin:-10px 0 20px;font-weight:500"></p>

    <div id="disc-body"></div>
  `;

  function getFiltered() {
    const b = container.querySelector('#disc-branch').value;
    const st = container.querySelector('#disc-status').value;
    const cg = container.querySelector('#disc-cgpa').value;
    const tr = container.querySelector('#disc-tier').value;
    const range = { lt65: [0, 6.5], mid: [6.5, 7.5], hi: [7.5, 8.5], top: [8.5, 99] }[cg];
    return S.filter(r =>
      (b === 'all' || r.branch === b) &&
      (st === 'all' || statusKey(r) === st) &&
      (!range || (nn(r.cgpa) && r.cgpa >= range[0] && r.cgpa < range[1])) &&
      (tr === 'all' || r.tier === tr)
    );
  }

  function renderAll() {
    const rows = getFiltered();
    const reg = rate(rows);
    const pN = rows.filter(r => r.status === 'Placed').length;
    const npN = rows.filter(r => r.status === 'Not placed').length;
    const nrN = rows.filter(r => r.status === 'Not registered').length;
    const uN = rows.filter(r => !r.status).length;

    container.querySelector('#disc-scope').textContent =
      `Active cohort: ${num(rows.length)} of ${num(S.length)} students · Registered: ${num(reg.n)} · Placed: ${num(pN)} (${pct(reg.v)})`;

    const show = sec => activeSection === 'all' || activeSection === sec;
    let html = '';

    // ==================== SECTION A: DATASET OVERVIEW ====================
    if (show('A')) {
      const brCounts = BRANCHES.map(b => {
        const sub = rows.filter(r => r.branch === b);
        const rBr = rate(sub);
        return { label: b, count: sub.length, rate: rBr.v, regN: rBr.n, color: (rBr.v || 0) >= (reg.v || 0) ? 'var(--teal)' : 'var(--terra)' };
      }).filter(x => x.count > 0);

      const missBars = DAV.audit.raw_vs_cleaned_missing
        .filter(m => m.column !== 'package_lpa')
        .sort((a, b) => b.total_missing_raw - a.total_missing_raw)
        .slice(0, 10)
        .map(m => ({
          label: m.column,
          v: m.cleaned_missing,
          n: DAV.audit.cleaned_rows,
          color: m.cleaned_missing > 140 ? 'var(--terra)' : 'var(--navy)',
          tip: `${m.column}\nRaw missing (blank + placeholders): ${m.total_missing_raw} / ${DAV.audit.raw_rows}\nCleaned missing preserved: ${m.cleaned_missing} / ${DAV.audit.cleaned_rows} (${pct(100 * m.cleaned_missing / DAV.audit.cleaned_rows)})`
        }));

      html += `
      <div class="section-band" style="margin-top:0;padding-top:0;border-top:0">
        <div class="band-head">
          <div>
            <h2>A. Dataset Overview &amp; Quality Audit</h2>
            <p>Raw (1,162) vs. cleaned (1,145) records, missing-value preservation, and cohort composition.</p>
          </div>
          <span class="badge badge-navy">n = ${num(rows.length)} in view</span>
        </div>

        <div class="viz-row-2">
          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>Placement Status &amp; Participation</h3>
                <p class="viz-takeaway">${num(pN)} placed · ${num(npN)} not placed · ${num(nrN)} opted out (${pct(100 * nrN / (rows.length || 1))})</p>
              </div>
            </div>
            ${donut([
              { label: 'Placed', v: pN, color: 'var(--teal)' },
              { label: 'Not placed', v: npN, color: '#a8b3c2' },
              { label: 'Not registered', v: nrN, color: 'var(--terra)' },
              { label: 'Status unknown', v: uN, color: '#e3dfd4' }
            ], 'students')}
          </article>

          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>Missing Values Preserved After Cleaning</h3>
                <p class="viz-takeaway">Scores missing in 10–16% of records were kept blank (never mean-filled to avoid bias).</p>
              </div>
            </div>
            ${hbars(missBars, { max: 250, fmt: v => `${num(v)}`, xLabel: 'Missing cells (out of 1,145)' })}
          </article>
        </div>

        <article class="viz-card" style="margin-top:24px">
          <div class="viz-head">
            <div>
              <h3>Branch Distribution &amp; Placement Rate Comparison</h3>
              <p class="viz-takeaway">CSE (n=${brCounts.find(x => x.label === 'CSE')?.count || 0}) and ISE (n=${brCounts.find(x => x.label === 'ISE')?.count || 0}) are the largest cohorts; AIML leads placement rate.</p>
            </div>
            <span class="badge badge-teal">Overall Rate ${pct(reg.v)}</span>
          </div>
          <div class="viz-row-2">
            <div>
              ${vbars(brCounts.map(b => ({ label: b.label, v: b.count, n: b.count, color: 'var(--navy)', tip: `${b.label}: ${b.count} students` })), { yLabel: 'Total Students', xLabel: 'Branch', fmt: v => num(v) })}
            </div>
            <div>
              ${hbars(brCounts.slice().sort((a, b) => (b.rate || 0) - (a.rate || 0)).map(b => ({
                label: b.label, v: b.rate, n: b.regN, color: b.color, tip: `${b.label}: ${pct(b.rate)} placed (n=${b.regN} registered)`
              })), { max: 100, refLine: reg.v, xLabel: 'Placement Rate (%)' })}
            </div>
          </div>
          ${insight4([
            `42.4% of registered students placed overall; AIML (61.9%) and CSE (56.3%) lead while CIVIL (6.3%) and MCA (1.0%) trail.`,
            `84 unregistered students (half with active backlogs) opt out; missing scores were left blank rather than fabricated.`,
            `Non-software branches cannot rely on generic software drives; MCA needs recruiter eligibility auditing.`,
            `Separate branch-specific training for CIVIL/MECH/EEE and audit MCA drive eligibility early.`
          ])}
        </article>
      </div>`;
    }

    // ==================== SECTION B: UNIVARIATE ANALYSIS ====================
    if (show('B')) {
      const uniCfg = UNI_VARS.find(v => v.key === selectedUniKey) || UNI_VARS[0];
      const uniVals = rows
        .filter(r => (!uniCfg.placedOnly || r.status === 'Placed') && nn(r[uniCfg.key]))
        .map(r => Number(r[uniCfg.key]));
      const uniSd = stdDev(uniVals);
      const uniQ1 = quantile(uniVals, 0.25);
      const uniMed = median(uniVals);
      const uniQ3 = quantile(uniVals, 0.75);

      const cgpaVals = rows.filter(r => nn(r.cgpa)).map(r => r.cgpa);
      const aptVals = rows.filter(r => nn(r.apt)).map(r => r.apt);
      const codVals = rows.filter(r => nn(r.cod)).map(r => r.cod);
      const pkgVals = rows.filter(r => r.status === 'Placed' && nn(r.pkg)).map(r => r.pkg);

      const sPy = share(rows, 'py'), sCpp = share(rows, 'cpp'), sDsa = share(rows, 'dsa'), sSql = share(rows, 'sql');
      const blDist = BIN_BL.map(b => ({ label: `${b.label} backlogs`, v: rows.filter(b.t).length, n: rows.filter(r => nn(r.bl)).length, color: b.label === '0' ? 'var(--teal)' : 'var(--terra)' }));
      const commDist = BIN_COMM.map(b => ({ label: b.label, v: rows.filter(b.t).length, n: rows.filter(r => nn(r.comm)).length, color: 'var(--navy)' }));

      html += `
      <div class="section-band">
        <div class="band-head">
          <div>
            <h2>B. Univariate Analysis — Individual Variable Distributions</h2>
            <p>Histograms, frequencies, mean, median, standard deviation, min/max, and quartiles (Q1–Q3).</p>
          </div>
          <div style="min-width:290px">
            <label for="uni-var-select" style="font-size:14.5px;font-weight:700;color:var(--ink-2);display:block;margin-bottom:4px">Select Variable to Inspect</label>
            <select id="uni-var-select">${UNI_VARS.map(v => `<option value="${v.key}" ${v.key === selectedUniKey ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select>
          </div>
        </div>

        <!-- Interactive Univariate Explorer -->
        <article class="viz-card" style="margin-bottom:24px">
          <div class="viz-head">
            <div>
              <h3>Distribution of ${esc(uniCfg.label)}</h3>
              <p class="viz-takeaway">Teal dashed line = Median · Terracotta dotted line = Mean · Sample size n = ${num(uniVals.length)}</p>
            </div>
            <span class="badge badge-navy">n = ${num(uniVals.length)}</span>
          </div>
          ${histogramSVG(uniVals, { bins: uniCfg.bins, min: uniCfg.min, max: uniCfg.max, decimals: uniCfg.d, unit: uniCfg.unit, xLabel: uniCfg.label })}
          <div class="stat-pills">
            <span class="stat-chip">Mean: <strong>${f2(mean(uniVals))}</strong></span>
            <span class="stat-chip">Median: <strong>${f2(uniMed)}</strong></span>
            <span class="stat-chip">Std Dev: <strong>${f2(uniSd)}</strong></span>
            <span class="stat-chip">Min: <strong>${uniVals.length ? Math.min(...uniVals).toFixed(uniCfg.d) : '—'}</strong></span>
            <span class="stat-chip">Q1 (25%): <strong>${f2(uniQ1)}</strong></span>
            <span class="stat-chip">Q3 (75%): <strong>${f2(uniQ3)}</strong></span>
            <span class="stat-chip">Max: <strong>${uniVals.length ? Math.max(...uniVals).toFixed(uniCfg.d) : '—'}</strong></span>
          </div>
        </article>

        <!-- Key Univariate Distribution Grid -->
        <div class="viz-row-2">
          <article class="viz-card">
            <div class="viz-head"><div><h3>CGPA &amp; Aptitude Distributions</h3><p class="viz-takeaway">CGPA median ${f2(median(cgpaVals))} (SD ${f2(stdDev(cgpaVals))}) · Aptitude median ${f1(median(aptVals))} (SD ${f1(stdDev(aptVals))})</p></div></div>
            ${histogramSVG(cgpaVals, { bins: 10, min: 5, max: 10, decimals: 2, color: 'var(--teal)', xLabel: 'CGPA (5.0 – 9.9)' })}
            <div style="margin-top:18px">${histogramSVG(aptVals, { bins: 10, min: 15, max: 90, decimals: 0, color: 'var(--navy)', xLabel: 'Aptitude Score (17 – 89)' })}</div>
          </article>

          <article class="viz-card">
            <div class="viz-head"><div><h3>Coding Score &amp; Package (LPA) Distributions</h3><p class="viz-takeaway">Coding is wide (SD ${f1(stdDev(codVals))}); Packages are right-skewed (Med ${f2(median(pkgVals))} vs Mean ${f2(mean(pkgVals))} LPA)</p></div></div>
            ${histogramSVG(codVals, { bins: 10, min: 0, max: 100, decimals: 0, color: 'var(--navy)', xLabel: 'Coding Score (2.7 – 98)' })}
            <div style="margin-top:18px">${histogramSVG(pkgVals, { bins: 10, min: 3, max: 39, decimals: 1, color: 'var(--terra)', xLabel: 'Package (LPA, Placed Students)' })}</div>
          </article>
        </div>

        <div class="viz-row-3" style="margin-top:24px">
          <article class="viz-card">
            <div class="viz-head"><div><h3>Core Technical Skills (%)</h3><p class="viz-takeaway">Only ${pct(sDsa.v, 0)} know DSA &amp; ${pct(sSql.v, 0)} know SQL.</p></div></div>
            ${hbars([
              { label: 'Python', v: sPy.v, n: sPy.n, color: 'var(--teal)' },
              { label: 'C / C++', v: sCpp.v, n: sCpp.n, color: 'var(--teal)' },
              { label: 'SQL', v: sSql.v, n: sSql.n, color: 'var(--terra)' },
              { label: 'DSA', v: sDsa.v, n: sDsa.n, color: 'var(--terra)' }
            ], { max: 100, xLabel: '% of students' })}
          </article>

          <article class="viz-card">
            <div class="viz-head"><div><h3>Active Backlogs &amp; Communication</h3><p class="viz-takeaway">86.7% have 0 backlogs; 70% of comm ratings cluster at 5–7.</p></div></div>
            ${vbars(blDist, { fmt: v => num(v), yLabel: 'Students', height: 220 })}
            <div style="margin-top:14px">${vbars(commDist, { fmt: v => num(v), xLabel: 'Comm Rating (1–10)', height: 210 })}</div>
          </article>

          <article class="viz-card">
            <div class="viz-head"><div><h3>Projects &amp; Internships Counts</h3><p class="viz-takeaway">Median 1 project, 0 internships across the cohort.</p></div></div>
            ${vbars(BIN_PROJ.map(b => ({ label: b.label, v: rows.filter(b.t).length, n: rows.filter(r => nn(r.proj)).length, color: 'var(--teal)' })), { fmt: v => num(v), xLabel: 'Projects', height: 220 })}
            <div style="margin-top:14px">${vbars(BIN_INT.map(b => ({ label: b.label, v: rows.filter(b.t).length, n: rows.filter(r => nn(r.intern)).length, color: 'var(--navy)' })), { fmt: v => num(v), xLabel: 'Internships', height: 210 })}</div>
          </article>
        </div>
      </div>`;
    }

    // ==================== SECTION C: BIVARIATE ANALYSIS ====================
    if (show('C')) {
      const bivVars = [
        { key: 'cgpa', label: 'CGPA (out of 10)', min: 5, max: 10, d: 2, bins: 9 },
        { key: 'apt', label: 'Aptitude Score (0–100)', min: 15, max: 90, d: 0, bins: 8 },
        { key: 'cod', label: 'Coding Score (0–100)', min: 0, max: 100, d: 0, bins: 9 },
        { key: 'comm', label: 'Communication Rating (1–10)', min: 3, max: 10, d: 1, bins: 7 },
        { key: 'proj', label: 'Projects Completed', min: 0, max: 8, d: 0, bins: 8 }
      ];
      const bCfg = bivVars.find(v => v.key === selectedBivKey) || bivVars[0];
      const bPlaced = rows.filter(r => r.status === 'Placed' && nn(r[bCfg.key])).map(r => r[bCfg.key]);
      const bNot = rows.filter(r => r.status === 'Not placed' && nn(r[bCfg.key])).map(r => r[bCfg.key]);
      const bR = pearson(rows, bCfg.key);

      // CGPA vs Package scatter (Placed students)
      const cpPoints = rows
        .filter(r => r.status === 'Placed' && nn(r.cgpa) && nn(r.pkg))
        .map(r => ({
          x: r.cgpa,
          y: r.pkg,
          color: TIER_COLOR[r.tier] || 'var(--teal)',
          tip: `${r.id || 'Student'} (${r.branch || '—'})\nCGPA: ${f2(r.cgpa)} · Package: ${f2(r.pkg)} LPA\nTier: ${r.tier || '—'}`
        }));
      const rCp = pearson(rows.filter(r => r.status === 'Placed'), 'cgpa', 'pkg');

      // Eligibility dual line
      const statedCut = C.filter(c => nn(c.cutoff));
      const stuCgpaRows = rows.filter(r => nn(r.cgpa));
      const eligPoints = [6.0, 6.5, 7.0, 7.5, 8.0].map(th => {
        const recPct = statedCut.length ? (100 * statedCut.filter(c => c.cutoff <= th).length) / statedCut.length : 0;
        const stuPct = stuCgpaRows.length ? (100 * stuCgpaRows.filter(r => r.cgpa >= th).length) / stuCgpaRows.length : 0;
        return {
          xLabel: th.toFixed(1), a: stuPct, b: recPct,
          tipA: `CGPA ≥ ${th.toFixed(1)}: ${pct(stuPct)} of students`,
          tipB: `CGPA ≤ ${th.toFixed(1)}: ${pct(recPct)} of recruiters open`
        };
      });

      const all4 = rows.filter(r => nn(r.py) && nn(r.cpp) && nn(r.dsa) && nn(r.sql));
      const skCountBars = [0, 1, 2, 3, 4].map(k => {
        const x = rate(all4.filter(r => (r.py + r.cpp + r.dsa + r.sql) === k));
        return { label: `${k} skills`, v: x.v, n: x.n, p: x.p, color: 'var(--navy)', tip: tipRate(`${k} of 4 skills`, x) };
      });

      const tierBoxes = CAT_RANK.map(t => ({
        label: t,
        values: rows.filter(r => r.status === 'Placed' && r.tier === t && nn(r.pkg)).map(r => r.pkg),
        color: TIER_COLOR[t]
      }));

      html += `
      <div class="section-band">
        <div class="band-head">
          <div>
            <h2>C. Bivariate Analysis — Factors Associated with Placement</h2>
            <p>Comparing placed vs. not-placed distributions, banded placement rates, and package relationships.</p>
          </div>
          <div style="min-width:290px">
            <label for="biv-var-select" style="font-size:14.5px;font-weight:700;color:var(--ink-2);display:block;margin-bottom:4px">Split Distribution Variable</label>
            <select id="biv-var-select">${bivVars.map(v => `<option value="${v.key}" ${v.key === selectedBivKey ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select>
          </div>
        </div>

        <!-- Split Histogram + Box Plot -->
        <div class="viz-row-2">
          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>${esc(bCfg.label)}: Placed vs. Not Placed Distribution</h3>
                <p class="viz-takeaway">Placed median <strong>${f2(median(bPlaced))}</strong> (n=${num(bPlaced.length)}) vs. Not placed <strong>${f2(median(bNot))}</strong> (n=${num(bNot.length)}) ${bR != null ? `· r = ${bR.toFixed(2)}` : ''}</p>
              </div>
            </div>
            <div class="legend-row"><span><i style="background:var(--teal)"></i>Placed</span><span><i style="background:var(--terra)"></i>Not placed</span></div>
            ${splitHistogramSVG(bPlaced, bNot, { bins: bCfg.bins, min: bCfg.min, max: bCfg.max, decimals: bCfg.d, xLabel: bCfg.label })}
          </article>

          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>${esc(bCfg.label)}: Box Plot Comparison</h3>
                <p class="viz-takeaway">Quartiles (IQR) and medians show separation between outcomes.</p>
              </div>
            </div>
            ${boxplotSVG([
              { label: 'Placed', values: bPlaced, color: 'var(--teal)' },
              { label: 'Not placed', values: bNot, color: 'var(--terra)' }
            ], { min: bCfg.min, max: bCfg.max, decimals: bCfg.d, yLabel: bCfg.label })}
          </article>
        </div>

        <!-- Banded Placement Rates: CGPA, Aptitude, Coding, Communication -->
        <div class="viz-row-2" style="margin-top:24px">
          <article class="viz-card">
            <div class="viz-head"><div><h3>CGPA &amp; Active Backlogs vs. Placement Rate</h3><p class="viz-takeaway">CGPA ≥ 8.5 places at 86%; 1+ backlog drops rate from 47% to 13%.</p></div></div>
            ${vbars(cats(rows, BIN_CGPA).map(x => ({ ...x, color: 'var(--teal)', tip: tipRate(`CGPA ${x.label}`, x) })), { max: 100, yLabel: 'Placed (%)', xLabel: 'CGPA Band' })}
            <div style="margin-top:16px">${hbars(cats(rows, BIN_BL).map(x => ({ label: `${x.label} backlogs`, ...x, color: x.label === '0' ? 'var(--teal)' : 'var(--terra)', tip: tipRate(`${x.label} backlogs`, x) })), { max: 100, xLabel: 'Placed (%)' })}</div>
          </article>

          <article class="viz-card">
            <div class="viz-head"><div><h3>Aptitude, Coding &amp; Communication vs. Placement</h3><p class="viz-takeaway">Aptitude ≥ 60 reaches 73–77%; Coding ≥ 75 reaches 82%.</p></div></div>
            <div class="viz-row-2">
              ${vbars(cats(rows, BIN_APT).map(x => ({ ...x, color: 'var(--navy)', tip: tipRate(`Aptitude ${x.label}`, x) })), { max: 100, xLabel: 'Aptitude', height: 230 })}
              ${vbars(cats(rows, BIN_COD).map(x => ({ ...x, color: 'var(--teal)', tip: tipRate(`Coding ${x.label}`, x) })), { max: 100, xLabel: 'Coding', height: 230 })}
            </div>
            <div style="margin-top:14px">${hbars(cats(rows, BIN_COMM).map(x => ({ label: `Comm ${x.label}`, ...x, color: 'var(--terra)', tip: tipRate(`Comm ${x.label}`, x) })), { max: 100, xLabel: 'Placed (%)' })}</div>
          </article>
        </div>

        <!-- Projects, Internships, Certs, Skill Count -->
        <div class="viz-row-2" style="margin-top:24px">
          <article class="viz-card">
            <div class="viz-head"><div><h3>Projects, Internships &amp; Certifications vs. Placement</h3><p class="viz-takeaway">4+ projects → 74% placed; 1+ internship → 51–58% placed.</p></div></div>
            ${vbars(cats(rows, BIN_PROJ).map(x => ({ ...x, color: 'var(--teal)', tip: tipRate(`${x.label} projects`, x) })), { max: 100, xLabel: 'Projects', height: 240 })}
            <div class="viz-row-2" style="margin-top:16px">
              ${vbars(cats(rows, BIN_INT).map(x => ({ ...x, color: 'var(--navy)', tip: tipRate(`${x.label} internships`, x) })), { max: 100, xLabel: 'Internships', height: 210 })}
              ${vbars(cats(rows, BIN_CERT).map(x => ({ ...x, color: 'var(--terra)', tip: tipRate(`${x.label} certs`, x) })), { max: 100, xLabel: 'Certifications', height: 210 })}
            </div>
          </article>

          <article class="viz-card">
            <div class="viz-head"><div><h3>Skill Count (0–4) &amp; CGPA Eligibility Curve</h3><p class="viz-takeaway">0 skills → 14% placed vs. all 4 skills → 59%; 7.5 CGPA opens 82% of recruiters.</p></div></div>
            ${vbars(skCountBars, { max: 100, xLabel: 'Tracked Skills Held (Python, C/C++, DSA, SQL)', height: 230 })}
            <div style="margin-top:18px">
              <div class="legend-row"><span><i style="background:var(--teal)"></i>Students reaching CGPA</span><span><i style="background:var(--terra)"></i>Recruiters unlocked</span></div>
              ${dualLineChart(eligPoints, { xLabel: 'Minimum CGPA Threshold' })}
            </div>
          </article>
        </div>

        <!-- Scatter Plot: CGPA vs Package + Box Plot by Offer Tier -->
        <div class="viz-row-2" style="margin-top:24px">
          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>CGPA vs. Package Among Placed Students</h3>
                <p class="viz-takeaway">Positive trend (Pearson r = ${rCp != null ? rCp.toFixed(2) : '—'}, n = ${num(cpPoints.length)}) — higher CGPA unlocks Dream &amp; Open Dream tiers.</p>
              </div>
              <div class="legend-row" style="margin:0">
                ${CAT_RANK.map(t => `<span><i style="background:${TIER_COLOR[t]}"></i>${t}</span>`).join('')}
              </div>
            </div>
            ${scatterSVG(cpPoints, { xMin: 6, xMax: 10, yMin: 2, yMax: 40, xDecimals: 1, yDecimals: 0, showTrend: true, xLabel: 'CGPA', yLabel: 'Package (LPA)' })}
          </article>

          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>Package Distribution by Offer Tier</h3>
                <p class="viz-takeaway">Clear tier separation: Mass (~3.4) · Core (~5.8) · Dream (~10.3) · Open Dream (~27.1 LPA medians).</p>
              </div>
            </div>
            ${boxplotSVG(tierBoxes, { min: 0, max: 40, decimals: 1, unit: 'LPA', yLabel: 'Package (LPA)' })}
          </article>
        </div>

        ${insight4([
          `CGPA (r=0.50), Aptitude (r=0.49), and Coding (r=0.42) separate placed from unplaced students most strongly.`,
          `Recruiters use CGPA and backlogs as hard first-round gates, then aptitude and coding to rank candidates.`,
          `Among placed students, CGPA correlates moderately with package (r=0.37) because Open Dream recruiters set 7.5–8.0+ cut-offs.`,
          `Students should secure ≥ 7.5 CGPA + 0 backlogs first, then push aptitude ≥ 60, coding ≥ 60, and 3+ projects.`
        ])}
      </div>`;
    }

    // ==================== SECTION D: MULTIVARIATE ANALYSIS ====================
    if (show('D')) {
      const miBars = DAV.mutual_info.map(m => ({
        label: m.label,
        v: m.mi,
        color: m.mi >= 0.05 ? 'var(--teal)' : 'var(--navy)',
        fmt: v => v.toFixed(3),
        tip: `${m.label}\nMutual Information with Placed: ${m.mi.toFixed(4)}`
      }));

      const screeBars = DAV.pca.explained_7.map((v, i) => ({
        label: `PC${i + 1}`,
        v,
        color: i < 2 ? 'var(--teal)' : 'var(--navy)',
        fmt: x => `${x.toFixed(1)}%`,
        tip: `PC${i + 1}: ${v}% variance explained`
      }));

      html += `
      <div class="section-band">
        <div class="band-head">
          <div>
            <h2>D. Multivariate Analysis — Correlations, Feature Importance &amp; PCA</h2>
            <p>Joint relationships across all 12 preparation features (evaluated on registered students, outcome leakage excluded).</p>
          </div>
          <span class="badge badge-navy">13 × 13 Correlation Matrix</span>
        </div>

        <article class="viz-card" style="margin-bottom:24px">
          <div class="viz-head">
            <div>
              <h3>Pearson Correlation Heatmap (Registered Students)</h3>
              <p class="viz-takeaway">Teal = positive correlation · Terracotta = negative correlation. Features overlap moderately (max r = 0.55), so each adds unique signal.</p>
            </div>
          </div>
          ${corrHeatmapHTML(DAV.correlation.labels, DAV.correlation.matrix)}
        </article>

        <div class="viz-row-2">
          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>Mutual Information Ranking with Placement</h3>
                <p class="viz-takeaway">Non-linear feature importance computed on preparation variables only (status/tier/package excluded).</p>
              </div>
            </div>
            ${hbars(miBars, { max: 0.16, fmt: v => v.toFixed(3), xLabel: 'Mutual Information Score' })}
          </article>

          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>PCA Variance Explained (7 Preparation Features)</h3>
                <p class="viz-takeaway">PC1 (36.8%) captures overall readiness (CGPA +0.47, Coding +0.47, Apt +0.43, Skills +0.41); PC2 (15.1%) contrasts communication vs. coding.</p>
              </div>
            </div>
            ${vbars(screeBars, { max: 45, fmt: v => `${v.toFixed(1)}%`, yLabel: 'Variance Explained (%)', xLabel: 'Principal Components' })}
            <details class="how-calc">
              <summary>Why PCA is used for visualisation, not dimensionality reduction</summary>
              <p>Across the full 12 standardized features, 8 components are required to explain 80.5% of total variance (and 5 of 7 continuous features for 87%). Thus PCA provides an informative 2D projection (PC1 × PC2 = 51.9% variance) without discarding original features in predictive models.</p>
            </details>
          </article>
        </div>
      </div>`;
    }

    // ==================== SECTION E: K-MEANS CLUSTERING ====================
    if (show('E')) {
      const profiles = selectedK === 3 ? DAV.kmeans.k3_profiles : DAV.kmeans.k4_profiles;
      const names = selectedK === 3 ? CLUSTER_NAMES_K3 : CLUSTER_NAMES_K4;
      const pcaPts = DAV.pca.points
        .filter(pt => {
          if (container.querySelector('#disc-branch').value !== 'all' && pt.branch !== container.querySelector('#disc-branch').value) return false;
          if (container.querySelector('#disc-status').value !== 'all' && (pt.status || 'Unknown') !== container.querySelector('#disc-status').value) return false;
          return true;
        })
        .map(pt => {
          const cid = selectedK === 3 ? pt.k3 : pt.k4;
          return {
            x: pt.pc1,
            y: pt.pc2,
            color: CLUSTER_COLORS[cid],
            r: 4.8,
            tip: `${pt.id || 'Student'} (${pt.branch || '—'})\n${names[cid]}\nOutcome (held out): ${pt.status || 'Unknown'}\nPC1=${pt.pc1}, PC2=${pt.pc2}`
          };
        });

      html += `
      <div class="section-band">
        <div class="band-head">
          <div>
            <h2>E. K-Means Clustering — Exploratory Student Preparation Profiles</h2>
            <p>Standardized clustering on 7 preparation features (CGPA, Aptitude, Coding, Comm, Skills, Projects, Internships) — outcome columns strictly excluded.</p>
          </div>
          <div class="dav-tabs" style="margin:0">
            <button type="button" class="dav-tab ${selectedK === 4 ? 'active' : ''}" data-kval="4">k = 4 Profiles</button>
            <button type="button" class="dav-tab ${selectedK === 3 ? 'active' : ''}" data-kval="3">k = 3 Profiles</button>
          </div>
        </div>

        <div class="viz-row-2">
          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>2D PCA Cluster Projection (PC1 × PC2, n = ${num(pcaPts.length)})</h3>
                <p class="viz-takeaway">Students form a continuous readiness gradient along PC1 (51.9% variance in 2D) rather than isolated islands.</p>
              </div>
            </div>
            <div class="legend-row">
              ${profiles.map(pr => `<span><i style="background:${CLUSTER_COLORS[pr.cluster]}"></i>${esc(names[pr.cluster])} (n=${pr.n})</span>`).join('')}
            </div>
            ${scatterSVG(pcaPts, { xMin: -4.2, xMax: 4.5, yMin: -3.2, yMax: 3.5, xDecimals: 1, yDecimals: 1, xLabel: 'PC1 (36.8%): Overall Academic & Coding Readiness →', yLabel: 'PC2 (15.1%): Soft Skills vs. Technical Focus' })}
          </article>

          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>Cluster Selection: Elbow (Inertia) &amp; Silhouette Score</h3>
                <p class="viz-takeaway">Silhouette ranges from 0.200 (k=2) to 0.146 (k=4), confirming overlapping continuous profiles.</p>
              </div>
            </div>
            ${elbowSilhouetteSVG(DAV.kmeans.k_eval)}
            <div class="notice-soft terra" style="margin-top:16px">
              <strong>Important Interpretation Caveat:</strong> Because Silhouette scores are modest (0.14–0.20), these K-means groups represent <strong>exploratory preparation profiles</strong> for targeted training — never permanent student labels or placement guarantees.
            </div>
          </article>
        </div>

        <article class="viz-card" style="margin-top:24px">
          <div class="viz-head">
            <div>
              <h3>Cluster Centroid Characteristics &amp; Post-Hoc Placement Outcomes (k = ${selectedK})</h3>
              <p class="viz-takeaway">Placement rate was NOT an input to K-means — it is shown post-hoc to check whether preparation profiles align with outcomes.</p>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-tbl">
              <thead>
                <tr>
                  <th>Preparation Profile</th><th class="n">Students</th><th class="n">Med CGPA</th><th class="n">Med Apt</th>
                  <th class="n">Med Coding</th><th class="n">Avg Skills</th><th class="n">Avg Projects</th><th class="n">Avg Internships</th>
                  <th class="n">Post-Hoc Placed %</th>
                </tr>
              </thead>
              <tbody>
                ${profiles.map(pr => `<tr>
                  <td><span class="badge" style="background:${CLUSTER_COLORS[pr.cluster]};color:#fff">${esc(names[pr.cluster])}</span></td>
                  <td class="n"><strong>${num(pr.n)}</strong></td>
                  <td class="n">${f2(pr.cgpa_med)}</td>
                  <td class="n">${f1(pr.apt_med)}</td>
                  <td class="n">${f1(pr.cod_med)}</td>
                  <td class="n">${f2(pr.skills_mean)} / 4</td>
                  <td class="n">${f2(pr.proj_mean)}</td>
                  <td class="n">${f2(pr.intern_mean)}</td>
                  <td class="n"><strong style="color:${pr.posthoc_placed_rate >= 50 ? 'var(--teal)' : 'var(--terra)'}">${pct(pr.posthoc_placed_rate)}</strong></td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </article>
      </div>`;
    }

    // ==================== SECTION F: ADVANCED STATISTICAL ANALYSIS ====================
    if (show('F')) {
      const ciBranches = BRANCHES.map(b => {
        const sub = rows.filter(r => r.branch === b);
        const x = rate(sub);
        const [lo, hi] = wilsonCI(x.p, x.n);
        return { branch: b, ...x, lo, hi };
      }).filter(x => x.n > 0);

      html += `
      <div class="section-band">
        <div class="band-head">
          <div>
            <h2>F. Advanced Statistical Analysis, Significance &amp; Methodological Limits</h2>
            <p>Non-parametric hypothesis tests (Mann-Whitney U), 95% Wilson confidence intervals, missingness audit, and outlier transparency.</p>
          </div>
          <span class="badge badge-teal">Descriptive &amp; Associative Evidence</span>
        </div>

        <div class="viz-row-2">
          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>Mann-Whitney U Hypothesis Tests (Placed vs. Not Placed)</h3>
                <p class="viz-takeaway">Non-parametric test chosen because counts and packages are skewed; all 8 numeric preparation indicators differ significantly (p &lt; 10⁻⁶).</p>
              </div>
            </div>
            <div class="table-wrap">
              <table class="data-tbl">
                <thead><tr><th>Variable</th><th class="n">Placed Med (n)</th><th class="n">Unplaced Med (n)</th><th class="n">Pearson r</th><th class="n">Mann-Whitney p</th></tr></thead>
                <tbody>
                  ${DAV.bivariate_tests.map(t => `<tr>
                    <td><strong>${esc(t.label)}</strong></td>
                    <td class="n">${f2(t.placed_median)} <small style="color:var(--muted)">(${num(t.placed_n)})</small></td>
                    <td class="n">${f2(t.not_placed_median)} <small style="color:var(--muted)">(${num(t.not_placed_n)})</small></td>
                    <td class="n"><strong>${t.pearson_r >= 0 ? '+' : ''}${t.pearson_r.toFixed(3)}</strong></td>
                    <td class="n"><span class="badge badge-teal">${t.u_p_value < 0.0001 ? t.u_p_value.toExponential(2) : t.u_p_value.toFixed(4)}</span></td>
                  </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </article>

          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>95% Wilson Confidence Intervals by Branch</h3>
                <p class="viz-takeaway">Shows uncertainty range around each branch placement rate given sample size n.</p>
              </div>
            </div>
            <div class="table-wrap">
              <table class="data-tbl">
                <thead><tr><th>Branch</th><th class="n">Registered n</th><th class="n">Placed %</th><th class="n">95% Confidence Interval</th></tr></thead>
                <tbody>
                  ${ciBranches.map(b => `<tr>
                    <td><strong>${b.branch}</strong></td>
                    <td class="n">${num(b.n)}</td>
                    <td class="n"><strong>${pct(b.v)}</strong></td>
                    <td class="n">[${pct(b.lo)} – ${pct(b.hi)}]</td>
                  </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </article>
        </div>

        <div class="viz-row-2" style="margin-top:24px">
          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>Missing-Value Sensitivity Audit</h3>
                <p class="viz-takeaway">Checks whether missing values systematically hide unplaced students. Core variables differ by only 1–4 percentage points.</p>
              </div>
            </div>
            <div class="table-wrap" style="max-height:360px;overflow:auto">
              <table class="data-tbl">
                <thead><tr><th>Variable</th><th class="n">Missing n</th><th class="n">Placed % (Missing)</th><th class="n">Placed % (Present)</th></tr></thead>
                <tbody>
                  ${DAV.audit.missing_pattern.map(m => `<tr>
                    <td><strong>${esc(m.column)}</strong></td>
                    <td class="n">${num(m.missing_n)}</td>
                    <td class="n">${m.placed_if_missing != null ? pct(m.placed_if_missing) : '—'}</td>
                    <td class="n">${m.placed_if_present != null ? pct(m.placed_if_present) : '—'}</td>
                  </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </article>

          <article class="viz-card">
            <div class="viz-head">
              <div>
                <h3>Outlier Treatment, Recruiter Reliability &amp; Limitations</h3>
                <p class="viz-takeaway">Clear separation between descriptive findings, statistical associations, and causal claims.</p>
              </div>
            </div>
            <ul style="margin:0;padding-left:20px;display:grid;gap:12px;font-size:16.5px;color:var(--ink-2)">
              <li><strong>Outlier Handling:</strong> 57 impossible raw values (e.g., 999 backlogs, 520/999 LPA, 100 internships) were blanked, while valid extremes (38.38 LPA Open Dream, 9.9 CGPA, 6–8 projects) were retained.</li>
              <li><strong>Recruiter Source Caveat:</strong> Only 24 of 74 recruiter skill lists come from verified job descriptions or campus test patterns; 48 are sector-inferred templates.</li>
              <li><strong>Association ≠ Causation:</strong> Statistical significance (p &lt; 0.001) establishes strong association in this single-batch 2026 cohort, not single-variable causation.</li>
            </ul>
            <details class="how-calc">
              <summary>Browse all 74 mapped recruiters &amp; source labels</summary>
              <div class="table-wrap" style="max-height:320px;overflow:auto;margin-top:12px">
                <table class="data-tbl">
                  <thead><tr><th>Company</th><th>Tier</th><th>Sector</th><th class="n">CTC</th><th class="n">Selects</th><th class="n">Cut-off</th><th>Source</th></tr></thead>
                  <tbody>
                    ${C.slice().sort((a, b) => (b.selects || 0) - (a.selects || 0)).map(c => `<tr>
                      <td><strong>${esc(c.name)}</strong></td><td>${esc(c.tier || '—')}</td><td>${esc(c.sector || '—')}</td>
                      <td class="n">${nn(c.ctc) ? f2(c.ctc) : '—'}</td><td class="n">${nn(c.selects) ? num(c.selects) : '—'}</td>
                      <td class="n">${nn(c.cutoff) ? f1(c.cutoff) : '—'}</td><td>${esc(c.source)}</td>
                    </tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </details>
          </article>
        </div>
      </div>`;
    }

    const bodyEl = container.querySelector('#disc-body');
    bodyEl.innerHTML = html;

    const uniSel = bodyEl.querySelector('#uni-var-select');
    if (uniSel) uniSel.addEventListener('change', e => {
      selectedUniKey = e.target.value;
      state.discoverUniVar = selectedUniKey;
      renderAll();
    });
    const bivSel = bodyEl.querySelector('#biv-var-select');
    if (bivSel) bivSel.addEventListener('change', e => {
      selectedBivKey = e.target.value;
      state.discoverBivVar = selectedBivKey;
      renderAll();
    });
    bodyEl.querySelectorAll('[data-kval]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedK = Number(btn.dataset.kval);
        state.discoverK = selectedK;
        renderAll();
      });
    });
  }

  container.querySelectorAll('[data-dav]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeSection = btn.dataset.dav;
      state.discoverFocus = activeSection;
      container.querySelectorAll('[data-dav]').forEach(b => b.classList.toggle('active', b.dataset.dav === activeSection));
      renderAll();
    });
  });

  ['disc-branch', 'disc-status', 'disc-cgpa', 'disc-tier'].forEach(id => {
    container.querySelector(`#${id}`).addEventListener('change', renderAll);
  });
  container.querySelector('#disc-reset').addEventListener('click', () => {
    ['disc-branch', 'disc-status', 'disc-cgpa', 'disc-tier'].forEach(id => { container.querySelector(`#${id}`).value = 'all'; });
    renderAll();
  });

  renderAll();
}
