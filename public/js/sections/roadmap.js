import {
  BRANCHES, esc, nn, pct, f1, f2, computeEligibilityShare
} from '../analytics-core.js';

function generateRoadmapPlan(profile, counts, companies) {
  const yr = Number(profile.academic_year || 3);
  const br = profile.branch || 'CSE';
  const cgpa = nn(profile.cgpa) ? Number(profile.cgpa) : null;
  const bl = Number(profile.active_backlogs || 0);
  const apt = nn(profile.aptitude_score) ? Number(profile.aptitude_score) : null;
  const cod = nn(profile.coding_score) ? Number(profile.coding_score) : null;
  const comm = nn(profile.communication_rating) ? Number(profile.communication_rating) : null;
  const extra = new Set((profile.technical_skills || []).map(s => s.toLowerCase()));
  const elig = computeEligibilityShare(cgpa, bl, companies);

  const isSoftwareBranch = ['CSE', 'ISE', 'AIML', 'MCA'].includes(br);
  const isCircuitBranch = ['ECE', 'EEE'].includes(br);
  const isCoreBranch = ['MECH', 'CIVIL'].includes(br);

  const strengths = [];
  const goals = [];

  if (bl > 0) {
    goals.push({
      id: 'goal-clear-backlogs',
      priority: 'Critical',
      title: `Clear ${bl} active backlog(s)`,
      reason: 'Zero backlogs placed at 46.6% vs 13.0% with 1+ backlogs.',
      activity: 'Prioritise clearing supplementary exams before placement registrations.'
    });
  } else {
    strengths.push('Zero active backlogs');
  }

  if (cgpa == null || cgpa < 7.5) {
    goals.push({
      id: 'goal-cgpa-75',
      priority: 'High',
      title: cgpa == null ? 'Target CGPA ≥ 7.50' : `Raise CGPA from ${f2(cgpa)} to 7.50+`,
      reason: `CGPA 7.50 opens 81.7% (49/60) of recruiters stating a cut-off${cgpa != null ? ` (currently ${pct(elig.pct, 0)})` : ''}.`,
      activity: 'Focus on high-credit core courses and labs this semester.'
    });
  } else {
    strengths.push(`CGPA ${f2(cgpa)} opens ${pct(elig.pct, 0)} of stated cut-offs`);
  }

  if (yr === 1) {
    if (!profile.python && !profile.c_cpp) {
      goals.push({
        id: 'goal-y1-lang',
        priority: 'High',
        title: 'Learn Python and C/C++ foundations',
        reason: '74% of placed students know Python (placement rate 50% vs 29% without).',
        activity: 'Solve 100 structured logic exercises across arrays, functions, and file handling.'
      });
    } else {
      strengths.push('Programming language basics started');
    }
    goals.push(
      {
        id: 'goal-y1-comm',
        priority: 'Medium',
        title: 'Practise presentations & technical communication',
        reason: 'Communication is requested by 62.5% of recruiters.',
        activity: 'Join NIE technical clubs and present 2 mini-seminars this year.'
      },
      {
        id: 'goal-y1-explore',
        priority: 'Medium',
        title: isCoreBranch ? 'Build CAD / Python fundamentals' : 'Start Git version control & 1 starter project',
        reason: 'Early project habits compound toward the 4+ project benchmark (74% placed).',
        activity: 'Publish your first documented lab or hobby project on GitHub.'
      }
    );
  } else if (yr === 2) {
    if (!profile.dsa) {
      goals.push({
        id: 'goal-y2-dsa',
        priority: 'High',
        title: 'Start Data Structures & Algorithms (DSA)',
        reason: 'Only 43% of NIE students have DSA (52% placed with DSA vs 36% without).',
        activity: 'Practise 3–5 problems weekly on arrays, hashing, stacks, and trees.'
      });
    } else {
      strengths.push('DSA started early');
    }
    if (!profile.sql) {
      goals.push({
        id: 'goal-y2-sql',
        priority: 'Medium',
        title: 'Learn SQL & Relational Databases',
        reason: '53% placement with SQL vs 34% without; asked by 26% of recruiters.',
        activity: 'Build a small schema with JOINs and GROUP BY queries.'
      });
    } else {
      strengths.push('SQL covered');
    }
    goals.push({
      id: 'goal-y2-proj',
      priority: 'Medium',
      title: 'Complete 2+ applied projects',
      reason: 'Placement climbs from 32% (0 projects) to 50% (2 projects).',
      activity: isCoreBranch ? `Combine 1 ${br} hardware/CAD build with 1 Python/SQL project.` : 'Build 2 full-stack or data projects with SQL & Git.'
    });
  } else if (yr === 3) {
    if (!profile.dsa) {
      goals.push({
        id: 'goal-y3-dsa',
        priority: 'Critical',
        title: 'Complete DSA before Semester 7 drives',
        reason: 'Dream & Open Dream recruiters (10.8–27.7 LPA medians) screen heavily on DSA.',
        activity: 'Work through trees, graphs, binary search, and dynamic programming.'
      });
    } else {
      strengths.push('DSA covered');
    }
    if ((counts.internships || 0) === 0) {
      goals.push({
        id: 'goal-y3-intern',
        priority: 'High',
        title: 'Secure 1 summer internship',
        reason: 'Completing 1 internship lifts placement from 36% to 51% (+15 pts).',
        activity: 'Apply via AICTE Internship Portal, campus drives, and alumni network.'
      });
    } else {
      strengths.push(`${counts.internships} internship(s) completed`);
    }
    if ((counts.projects || 0) < 3) {
      goals.push({
        id: 'goal-y3-proj',
        priority: 'High',
        title: `Reach 3–4 substantive projects (currently ${counts.projects || 0})`,
        reason: 'Students with 4+ projects placed at 74% vs 32% with none.',
        activity: isCircuitBranch ? 'Build an Embedded/RTOS or VLSI project alongside C++/Linux.' : 'Deploy a project using Cloud, Linux, or REST APIs.'
      });
    } else {
      strengths.push(`${counts.projects} projects built`);
    }
    if (!extra.has('linux') && !extra.has('cloud (aws/azure/gcp)') && !extra.has('git')) {
      goals.push({
        id: 'goal-y3-untracked',
        priority: 'Medium',
        title: 'Learn Cloud, Linux, and Git basics',
        reason: 'Cloud (28%), Linux (24%), and CI/CD/Git (22%) rank in top recruiter demands.',
        activity: 'Host one project on a Linux cloud VM with Git version control.'
      });
    }
  } else {
    if (apt == null || apt < 60) {
      goals.push({
        id: 'goal-y4-apt',
        priority: 'Critical',
        title: `Push Aptitude score ≥ 60 (now ${apt != null ? f1(apt) : 'unset'})`,
        reason: 'Aptitude ≥ 60 reaches 73–77% placement vs 2.5% below 40 (r = 0.49).',
        activity: 'Run 3 timed 45-minute quant + logical drills weekly.'
      });
    } else {
      strengths.push(`Aptitude ${f1(apt)} ≥ 60`);
    }
    if (cod == null || cod < 60) {
      goals.push({
        id: 'goal-y4-cod',
        priority: 'Critical',
        title: `Raise Coding score ≥ 60 (now ${cod != null ? f1(cod) : 'unset'})`,
        reason: 'Coding ≥ 75 reaches 82% placement; only 27% of the batch currently clears 60.',
        activity: 'Practise timed 2-question online coding rounds (DSA + SQL).'
      });
    } else {
      strengths.push(`Coding ${f1(cod)} ≥ 60`);
    }
    if (comm == null || comm < 7) {
      goals.push({
        id: 'goal-y4-comm',
        priority: 'High',
        title: 'Reach Communication 7+/10 via mock interviews',
        reason: 'Communication is requested by 62.5% of recruiters (72% of 2025 selections).',
        activity: 'Complete 2 mock technical + HR interviews this month.'
      });
    }
  }

  // Branch strategy
  if (br === 'MCA') {
    goals.push({
      id: 'goal-br-mca',
      priority: 'Critical',
      title: 'MCA Targeted Outreach & Eligibility Check',
      reason: 'MCA placed at 1% despite test scores matching CSE/ISE — confirm drive eligibility early.',
      activity: 'Verify MCA eligibility per drive with Placement Cell and maintain off-campus referrals.'
    });
  } else if (br === 'CIVIL') {
    goals.push({
      id: 'goal-br-civil',
      priority: 'High',
      title: 'CIVIL Dual Track: Core + SQL/Python',
      reason: 'CIVIL placed at 6.3% due to software-heavy drives; SQL/Python widens eligible roles.',
      activity: 'Target core infrastructure drives alongside SQL + Python + Aptitude ≥ 60.'
    });
  } else if (isCoreBranch) {
    goals.push({
      id: 'goal-br-mech',
      priority: 'High',
      title: 'MECH Core + CGPA ≥ 7.5 Strategy',
      reason: 'MECH rises from 29.8% overall to 67% at CGPA ≥ 7.5.',
      activity: 'Pair CAD/FMEA core prep with Aptitude ≥ 60 and Python/SQL basics.'
    });
  } else if (isCircuitBranch) {
    goals.push({
      id: 'goal-br-ece-eee',
      priority: 'High',
      title: `${br} Dual Track: Embedded/Core + DSA`,
      reason: `${br} reaches ~67–70% placement at CGPA ≥ 7.5 across semiconductor & IT drives.`,
      activity: 'Pair C/C++ & Embedded Systems with DSA and SQL.'
    });
  } else if (isSoftwareBranch) {
    goals.push({
      id: 'goal-br-cs',
      priority: 'Medium',
      title: `${br} Stack Depth: Cloud, Git & System Design`,
      reason: 'Over 60% of peers know Python/C++; Dream offers require DSA, SQL, and Cloud/Linux.',
      activity: 'Demonstrate all 4 core skills + Cloud/Git in deployed projects.'
    });
  }

  return { strengths, goals, elig };
}

export function renderRoadmap(container, state, actions) {
  const dossier = state.user?.role === 'student' ? state.dossier : null;
  const profile = dossier ? dossier.profile : (state.roadmapPreviewProfile || {
    branch: 'CSE', academic_year: 3, semester: 5, cgpa: 7.40, active_backlogs: 0,
    aptitude_score: 54, coding_score: 52, communication_rating: 6,
    python: 1, c_cpp: 1, dsa: 0, sql: 0, technical_skills: []
  });
  const counts = dossier
    ? { projects: dossier.projects.length, internships: dossier.internships.length, certifications: dossier.certifications.length }
    : { projects: 1, internships: 0, certifications: 1 };

  const selectedYear = state.roadmapYearOverride || Number(profile.academic_year || 3);
  const plan = generateRoadmapPlan({ ...profile, academic_year: selectedYear }, counts, state.institutional.companies);
  const progressMap = dossier ? (dossier.roadmap || {}) : (state.guestRoadmapProgress || {});

  const doneCount = plan.goals.filter(g => progressMap[g.id] === 'completed').length;
  const pctDone = plan.goals.length ? Math.round((100 * doneCount) / plan.goals.length) : 0;

  const yearTabs = [
    { y: 1, title: '1st Year', sub: 'Foundations & logic' },
    { y: 2, title: '2nd Year', sub: 'DSA, SQL & builds' },
    { y: 3, title: '3rd Year', sub: 'Projects & internships' },
    { y: 4, title: 'Final Year', sub: 'Aptitude & interviews' }
  ];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Your Roadmap · Year ${selectedYear} ${esc(profile.branch)}</h1>
        <p>Personalised priorities grounded in NIE recruiter requirements and placement outcomes.</p>
      </div>
      <div style="display:flex;gap:10px;align-items:center">
        <span class="badge ${pctDone === 100 ? 'badge-teal' : 'badge-navy'}" style="font-size:15px;padding:8px 16px">${doneCount} / ${plan.goals.length} completed (${pctDone}%)</span>
        ${!dossier ? `<button type="button" class="btn-primary" id="rm-open-space">Personalise with Your Name →</button>` : ''}
      </div>
    </div>

    ${!dossier ? `
      <div class="filter-bar" style="margin-bottom:24px">
        <div class="filter-item"><label>Preview Branch</label><select id="rm-guest-branch">${BRANCHES.map(b => `<option value="${b}" ${profile.branch === b ? 'selected' : ''}>${b}</option>`).join('')}</select></div>
        <div class="filter-item"><label>Preview CGPA</label><input type="number" id="rm-guest-cgpa" step="0.1" min="0" max="10" value="${profile.cgpa ?? 7.4}"></div>
      </div>` : ''}

    <div class="journey-steps" role="tablist" aria-label="Academic year roadmap">
      ${yearTabs.map(t => `
        <button type="button" class="journey-btn ${selectedYear === t.y ? 'active' : ''}" data-yr="${t.y}">
          <span>Year ${t.y}</span>
          <strong>${t.title}</strong>
          <small>${t.sub}</small>
        </button>`).join('')}
    </div>

    <div class="viz-row-asym">
      <div class="viz-stack" style="gap:16px">
        <div class="viz-card">
          <div class="viz-head"><div><h2>Action Milestones</h2><p class="viz-takeaway">Each step shows why it matters in NIE's data.</p></div></div>
          <div style="display:grid;gap:12px">
            ${plan.goals.map(g => {
              const st = progressMap[g.id] || 'pending';
              const isDone = st === 'completed';
              const prioCls = g.priority === 'Critical' ? 'badge-terra' : g.priority === 'High' ? 'badge-amber' : 'badge-navy';
              return `<div class="goal-card ${isDone ? 'done' : ''}">
                <input type="checkbox" ${isDone ? 'checked' : ''} data-goal-chk="${esc(g.id)}" aria-label="Complete ${esc(g.title)}" style="width:20px;height:20px;margin-top:4px;cursor:pointer">
                <div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px">
                    <span class="badge ${prioCls}">${esc(g.priority)}</span>
                    <span class="badge ${isDone ? 'badge-teal' : 'badge-neutral'}">${isDone ? 'Completed' : st === 'in_progress' ? 'In Progress' : 'Pending'}</span>
                  </div>
                  <h4 style="font-size:17px;font-weight:700;color:var(--navy)">${esc(g.title)}</h4>
                  <p style="font-size:14.5px;color:var(--ink-2);margin-top:4px"><strong>Why:</strong> ${esc(g.reason)}</p>
                  <p style="font-size:14.5px;color:var(--teal);margin-top:3px"><strong>Next step:</strong> ${esc(g.activity)}</p>
                </div>
                <select data-goal-sel="${esc(g.id)}" style="width:auto;font-size:13.5px;padding:6px 10px" aria-label="Status">
                  <option value="pending" ${st === 'pending' ? 'selected' : ''}>Pending</option>
                  <option value="in_progress" ${st === 'in_progress' ? 'selected' : ''}>In Progress</option>
                  <option value="completed" ${st === 'completed' ? 'selected' : ''}>Completed</option>
                </select>
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>

      <div class="viz-stack" style="gap:20px">
        <div class="viz-card">
          <div class="viz-head"><div><h2>Journey Progress</h2></div></div>
          <div class="hbar-track" style="height:16px;margin-bottom:12px">
            <div class="hbar-fill" style="width:${pctDone}%;background:var(--teal)"></div>
          </div>
          <p style="font-size:16px;color:var(--ink)"><strong>${doneCount}</strong> of <strong>${plan.goals.length}</strong> milestones completed</p>
          <p style="font-size:14.5px;color:var(--muted);margin-top:6px">CGPA eligibility: ${plan.elig.eligibleCount} of ${plan.elig.totalStated} stated recruiters unlocked.</p>
        </div>

        <div class="viz-card">
          <div class="viz-head"><div><h2>Current Strengths</h2></div></div>
          ${plan.strengths.length
            ? `<div style="display:flex;flex-wrap:wrap;gap:8px">${plan.strengths.map(s => `<span class="badge badge-teal">${esc(s)}</span>`).join('')}</div>`
            : `<p class="muted-copy">Complete milestones on the left to build your verified readiness base.</p>`}
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-yr]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.roadmapYearOverride = Number(btn.dataset.yr);
      renderRoadmap(container, state, actions);
    });
  });

  const openSpace = container.querySelector('#rm-open-space');
  if (openSpace) openSpace.addEventListener('click', () => actions.navigate('myspace'));

  const gBr = container.querySelector('#rm-guest-branch');
  const gCg = container.querySelector('#rm-guest-cgpa');
  if (gBr && gCg) {
    const syncGuest = () => {
      state.roadmapPreviewProfile = { ...profile, branch: gBr.value, cgpa: gCg.value === '' ? null : Number(gCg.value) };
      renderRoadmap(container, state, actions);
    };
    gBr.addEventListener('change', syncGuest);
    gCg.addEventListener('change', syncGuest);
  }

  const updateGoal = async (goalId, status) => {
    if (dossier) {
      await actions.updateRoadmapGoal(goalId, status);
    } else {
      state.guestRoadmapProgress = { ...(state.guestRoadmapProgress || {}), [goalId]: status };
      renderRoadmap(container, state, actions);
    }
  };
  container.querySelectorAll('[data-goal-chk]').forEach(chk => {
    chk.addEventListener('change', () => updateGoal(chk.dataset.goalChk, chk.checked ? 'completed' : 'pending'));
  });
  container.querySelectorAll('[data-goal-sel]').forEach(sel => {
    sel.addEventListener('change', () => updateGoal(sel.dataset.goalSel, sel.value));
  });
}
