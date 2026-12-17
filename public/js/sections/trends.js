import { BRANCHES, esc, nn, pct, num, f2, rate, buildCompanyDemandStats } from '../analytics-core.js';
import { groupedBarChart, hbars } from '../charts.js';

export function renderTrends(container, state) {
  const S = state.institutional.students;
  const C = state.institutional.companies;
  const H = state.institutional.historical;
  const demand = buildCompanyDemandStats(C);

  const years = H.years;
  const yGroups = years.map(y => String(y.year));
  const tierSeries = [
    { name: 'Dream', color: 'var(--navy)', values: years.map(y => y.tiers.Dream || 0) },
    { name: 'Mass', color: '#8a96a8', values: years.map(y => y.tiers.Mass || 0) },
    { name: 'Core', color: 'var(--teal)', values: years.map(y => y.tiers.Core || 0) },
    { name: 'Open Dream', color: 'var(--terra)', values: years.map(y => y.tiers['Open Dream'] || 0) },
    { name: 'Startup', color: 'var(--amber)', values: years.map(y => y.tiers.Startup || 0) }
  ];

  const emergingTokens = [
    'Communication', 'Problem solving', 'Python', 'Cloud (AWS/Azure/GCP)',
    'SQL / Relational DB', 'C/C++', 'Linux', 'CI/CD', 'Java',
    'Data Structures & Algorithms', 'Security', 'Microservices',
    'Distributed systems', 'docker / kubernetes', 'Embedded Systems'
  ];
  const emergingBars = emergingTokens.map(tok => {
    const kAll = demand.cnt[tok] || 0;
    const kVer = demand.verifiedCnt[tok] || 0;
    const pAll = demand.withSkills.length ? (100 * kAll) / demand.withSkills.length : 0;
    const pVer = demand.verifiedCos.length ? (100 * kVer) / demand.verifiedCos.length : 0;
    return {
      label: tok,
      v: pAll,
      n: demand.withSkills.length,
      color: ['Cloud (AWS/Azure/GCP)', 'CI/CD', 'Security', 'Microservices', 'docker / kubernetes', 'Embedded Systems', 'Linux'].includes(tok)
        ? 'var(--terra)' : 'var(--navy)',
      tip: `${tok}\nAll skill-listed companies: ${kAll}/${demand.withSkills.length} (${pct(pAll)})\nVerified JDs only: ${kVer}/${demand.verifiedCos.length} (${pct(pVer)})`
    };
  }).sort((a, b) => b.v - a.v);

  const branchAudit = BRANCHES.map(b => {
    const sub = S.filter(r => r.branch === b);
    return { branch: b, overall: rate(sub), hiCg: rate(sub.filter(r => nn(r.cgpa) && r.cgpa >= 7.5)) };
  });

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Placement Trends &amp; Future Skill Demand</h1>
        <p>Historical recruiter shifts across 2022, 2023, and 2025 company lists alongside 2025–26 verified skill demand.</p>
      </div>
      <span class="badge badge-amber">Qualified Outlook Only · No Fabricated Forecasts</span>
    </div>

    <div class="kpi-row">
      <div class="kpi-block">
        <div class="kpi-val num">44% → 60%</div>
        <div class="kpi-lbl">Dream + Open Dream Share</div>
        <div class="kpi-sub">Rose from 28/64 (2022) to 72/120 (2025)</div>
      </div>
      <div class="kpi-block">
        <div class="kpi-val teal num">7.5 → 9.0 LPA</div>
        <div class="kpi-lbl">Median Listed CTC</div>
        <div class="kpi-sub">2023 company list vs. 2025 list</div>
      </div>
      <div class="kpi-block">
        <div class="kpi-val terra num">28% · 24% · 22%</div>
        <div class="kpi-lbl">Cloud · Linux · CI/CD</div>
        <div class="kpi-sub">Top emerging untracked demands</div>
      </div>
      <div class="kpi-block">
        <div class="kpi-val num">1 Batch</div>
        <div class="kpi-lbl">Student Records Available</div>
        <div class="kpi-sub">Multi-year rate forecast withheld</div>
      </div>
    </div>

    <div class="viz-stack">
      <div class="viz-row-2">
        <article class="viz-card">
          <div class="viz-head">
            <div>
              <h2>Recruiter tier mix: 2022 → 2023 → 2025</h2>
              <p class="viz-takeaway">Dream &amp; Open Dream companies expanded while Mass hiring share shrank.</p>
            </div>
          </div>
          <div class="legend-row">
            ${tierSeries.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}
          </div>
          ${groupedBarChart(yGroups, tierSeries, { ariaLabel: 'Recruiter tier mix across 2022, 2023, and 2025' })}
          <details class="how-calc">
            <summary>Sources &amp; exact counts (2022–2025)</summary>
            <p>2022 Senior List: 64 companies (28 Dream, 21 Core, 14 Mass, 1 Internship). 2023 List: 162 rows (72 Dream, 7 Open Dream, 21 Core, 28 Mass, 34 other/blank; median CTC 7.50 LPA). 2025 List: 120 rows (64 Dream, 8 Open Dream, 17 Core, 21 Mass, 9 Startup, 1 blank; 330 selects; median listed CTC 9.00 LPA, selects-weighted mean 10.36 LPA).</p>
          </details>
        </article>

        <article class="viz-card">
          <div class="viz-head">
            <div>
              <h2>Historical summary</h2>
              <p class="viz-takeaway">Observed shifts across official NIE recruiter records.</p>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Year</th><th class="n">Companies</th><th class="n">Dream+</th><th class="n">Median CTC</th></tr></thead>
              <tbody>
                ${years.map(y => {
                  const dr = (y.tiers.Dream || 0) + (y.tiers['Open Dream'] || 0);
                  return `<tr>
                    <td><strong>${y.year}</strong></td>
                    <td class="n">${num(y.total_companies)}</td>
                    <td class="n">${num(dr)} (${pct((100 * dr) / y.total_companies, 0)})</td>
                    <td class="n">${y.median_ctc_lpa != null ? `${f2(y.median_ctc_lpa)} LPA` : 'Not recorded'}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
          <div class="notice-soft terra" style="margin-top:16px">
            <strong>Why no placement-rate forecast?</strong><br>
            Student-level data exists only for the 2026 graduating cohort (n=1,145). Without multi-year student batches, future placement percentages cannot be statistically forecasted.
          </div>
        </article>
      </div>

      <div class="viz-row-2">
        <article class="viz-card">
          <div class="viz-head">
            <div>
              <h2>Emerging skills companies are asking for</h2>
              <p class="viz-takeaway">Terracotta = Cloud, Linux, CI/CD, Docker &amp; Embedded skills not yet tracked in student records.</p>
            </div>
            <span class="badge badge-teal">${demand.verifiedCos.length} verified JDs</span>
          </div>
          ${hbars(emergingBars, { max: 100, xLabel: '% of 72 Companies' })}
        </article>

        <article class="viz-card">
          <div class="viz-head">
            <div>
              <h2>Branch gap: overall vs. CGPA ≥ 7.5</h2>
              <p class="viz-takeaway">EEE &amp; MECH close most of the gap at 7.5+ CGPA; CIVIL &amp; MCA need dedicated recruiter outreach.</p>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Branch</th><th class="n">Overall (n)</th><th class="n">CGPA ≥ 7.5 (n)</th><th>Pattern</th></tr></thead>
              <tbody>
                ${branchAudit.map(b => {
                  let diag = 'High baseline';
                  if (['EEE', 'MECH'].includes(b.branch)) diag = 'CGPA-sensitive (closes at ≥ 7.5)';
                  else if (b.branch === 'CIVIL') diag = 'Needs core drives + SQL cross-skill';
                  else if (b.branch === 'MCA') diag = 'Structural / eligibility audit needed';
                  else if (b.branch === 'ISE') diag = 'Rises sharply above 7.5';
                  return `<tr>
                    <td><strong>${b.branch}</strong></td>
                    <td class="n">${pct(b.overall.v)} <small style="color:var(--muted)">(${num(b.overall.n)})</small></td>
                    <td class="n"><strong>${pct(b.hiCg.v)}</strong> <small style="color:var(--muted)">(${num(b.hiCg.n)})</small></td>
                    <td style="font-size:14px;color:var(--ink-2)">${diag}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </article>
      </div>
    </div>
  `;
}
