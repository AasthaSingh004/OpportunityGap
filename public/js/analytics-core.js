export const BRANCHES = ['CSE', 'ISE', 'ECE', 'AIML', 'EEE', 'MECH', 'CIVIL', 'MCA'];
export const CAT_RANK = ['Mass', 'Core', 'Dream', 'Open Dream'];
export const SMALL_N = 30;

export const TIER_COLOR = {
  'Dream': 'var(--navy)',
  'Open Dream': 'var(--terracotta)',
  'Core': 'var(--teal)',
  'Mass': '#748498',
  'Startup': 'var(--amber)'
};

export const SK_MAP = {
  'Python': 'Python',
  'C/C++': 'C/C++',
  'DSA': 'Data Structures & Algorithms',
  'SQL': 'SQL / Relational DB',
  'Communication': 'Communication',
  'Problem solving': 'Problem solving',
  'Teamwork': 'Teamwork',
  'Cloud': 'Cloud (AWS/Azure/GCP)',
  'Linux': 'Linux',
  'Java': 'Java',
  'Git': 'Git',
  'Agile': 'Agile',
  'CI/CD': 'CI/CD',
  'SDLC': 'SDLC',
  'JavaScript': 'JavaScript',
  'Embedded Systems': 'Embedded Systems',
  'Operating Systems': 'Operating Systems',
  'REST / APIs': 'REST / APIs',
  'Docker / Kubernetes': 'docker / kubernetes'
};

export const EXTRA_SKILL_OPTIONS = [
  'Java', 'JavaScript', 'Cloud (AWS/Azure/GCP)', 'Linux', 'Git', 'Agile / SDLC',
  'CI/CD', 'Docker / Kubernetes', 'REST / APIs', 'Embedded Systems',
  'Operating Systems', 'Networking (TCP/IP)', 'React / Next.js', 'CAD / SolidWorks', 'MATLAB'
];

export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[ch]));

export const nn = x => x !== null && x !== undefined && !Number.isNaN(Number(x));
export const pct = (x, d = 1) => (!nn(x)) ? '—' : `${Number(x).toFixed(d)}%`;
export const num = n => Number(n).toLocaleString('en-US');
export const f1 = x => (!nn(x)) ? '—' : Number(x).toFixed(1);
export const f2 = x => (!nn(x)) ? '—' : Number(x).toFixed(2);
export const small = n => (n != null && n < SMALL_N) ? ' *' : '';

export const mean = arr => arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : null;
export const median = arr => {
  if (!arr.length) return null;
  const b = [...arr].sort((x, y) => x - y);
  const m = b.length >> 1;
  return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
};

export const isReg = r => r.status === 'Placed' || r.status === 'Not placed';
export const statusKey = r => r.status || 'Unknown';

/* Placement rate over registered students only: Placed / (Placed + Not placed) */
export function rate(rows) {
  const reg = rows.filter(isReg);
  const p = reg.filter(r => r.status === 'Placed').length;
  return { v: reg.length ? (100 * p) / reg.length : null, n: reg.length, p };
}

/* Share of rows with a yes (1) among rows where value is recorded */
export function share(rows, key) {
  const k = rows.filter(r => nn(r[key]));
  const y = k.filter(r => r[key] === 1).length;
  return { v: k.length ? (100 * y) / k.length : null, n: k.length, y };
}

export function cats(rows, list) {
  return list.map(c => {
    const sub = rows.filter(r => c.t(r));
    const x = rate(sub);
    return { label: c.label, v: x.v, n: x.n, p: x.p, color: c.color };
  });
}

export function tipRate(label, x) {
  return `${label}\nPlacement rate: ${pct(x.v)}\nPlaced ${num(x.p)} of ${num(x.n)} registered (n=${num(x.n)})${small(x.n) ? '\n* small sample (n<30)' : ''}`;
}

export const BIN_CGPA = [
  { label: '< 6.5', t: r => nn(r.cgpa) && r.cgpa < 6.5 },
  { label: '6.5–6.9', t: r => nn(r.cgpa) && r.cgpa >= 6.5 && r.cgpa < 7 },
  { label: '7.0–7.4', t: r => nn(r.cgpa) && r.cgpa >= 7 && r.cgpa < 7.5 },
  { label: '7.5–7.9', t: r => nn(r.cgpa) && r.cgpa >= 7.5 && r.cgpa < 8 },
  { label: '8.0–8.4', t: r => nn(r.cgpa) && r.cgpa >= 8 && r.cgpa < 8.5 },
  { label: '≥ 8.5', t: r => nn(r.cgpa) && r.cgpa >= 8.5 }
];
export const BIN_BL = [
  { label: '0', t: r => r.bl === 0 },
  { label: '1', t: r => r.bl === 1 },
  { label: '2+', t: r => nn(r.bl) && r.bl >= 2 }
];
export const BIN_INT = [
  { label: '0', t: r => r.intern === 0 },
  { label: '1', t: r => r.intern === 1 },
  { label: '2+', t: r => nn(r.intern) && r.intern >= 2 }
];
export const BIN_PROJ = [
  { label: '0', t: r => r.proj === 0 },
  { label: '1', t: r => r.proj === 1 },
  { label: '2', t: r => r.proj === 2 },
  { label: '3', t: r => r.proj === 3 },
  { label: '4+', t: r => nn(r.proj) && r.proj >= 4 }
];
export const BIN_CERT = [
  { label: '0', t: r => r.cert === 0 },
  { label: '1', t: r => r.cert === 1 },
  { label: '2', t: r => r.cert === 2 },
  { label: '3', t: r => r.cert === 3 },
  { label: '4+', t: r => nn(r.cert) && r.cert >= 4 }
];
export const BIN_APT = [
  { label: '< 40', t: r => nn(r.apt) && r.apt < 40 },
  { label: '40–59', t: r => nn(r.apt) && r.apt >= 40 && r.apt < 60 },
  { label: '60–74', t: r => nn(r.apt) && r.apt >= 60 && r.apt < 75 },
  { label: '≥ 75', t: r => nn(r.apt) && r.apt >= 75 }
];
export const BIN_COD = [
  { label: '< 30', t: r => nn(r.cod) && r.cod < 30 },
  { label: '30–49', t: r => nn(r.cod) && r.cod >= 30 && r.cod < 50 },
  { label: '50–74', t: r => nn(r.cod) && r.cod >= 50 && r.cod < 75 },
  { label: '≥ 75', t: r => nn(r.cod) && r.cod >= 75 }
];
export const BIN_COMM = [
  { label: '1–3', t: r => nn(r.comm) && r.comm < 4 },
  { label: '4–5', t: r => nn(r.comm) && r.comm >= 4 && r.comm < 6 },
  { label: '6–7', t: r => nn(r.comm) && r.comm >= 6 && r.comm < 8 },
  { label: '8–10', t: r => nn(r.comm) && r.comm >= 8 }
];

export function pearson(rows, keyA, keyB = 'placed_bin') {
  const pts = rows
    .map(r => [r[keyA], keyB === 'placed_bin' ? (r.status === 'Placed' ? 1 : r.status === 'Not placed' ? 0 : null) : r[keyB]])
    .filter(([a, b]) => nn(a) && nn(b));
  if (pts.length < 5) return null;
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p[0], 0) / n;
  const my = pts.reduce((s, p) => s + p[1], 0) / n;
  let numSum = 0, dx = 0, dy = 0;
  for (const [x, y] of pts) {
    numSum += (x - mx) * (y - my);
    dx += (x - mx) ** 2;
    dy += (y - my) ** 2;
  }
  const den = Math.sqrt(dx * dy);
  return den ? numSum / den : null;
}

export function buildCompanyDemandStats(companies) {
  const withSkills = companies.filter(c => Array.isArray(c.skills) && c.skills.length > 0);
  const cnt = {};
  const verifiedCnt = {};
  const verifiedCos = withSkills.filter(c => String(c.source || '').startsWith('Verified'));

  withSkills.forEach(c => {
    new Set(c.skills).forEach(tok => {
      cnt[tok] = (cnt[tok] || 0) + 1;
      if (String(c.source || '').startsWith('Verified')) {
        verifiedCnt[tok] = (verifiedCnt[tok] || 0) + 1;
      }
    });
  });

  const recShare = tok => {
    const k = cnt[tok] || 0;
    return { v: withSkills.length ? (100 * k) / withSkills.length : 0, n: withSkills.length, k };
  };

  return { withSkills, verifiedCos, cnt, verifiedCnt, recShare };
}

export function computeEligibilityShare(cgpa, backlogs, companies) {
  const stated = companies.filter(c => nn(c.cutoff));
  if (!nn(cgpa) || !stated.length) return { pct: null, eligibleCount: 0, totalStated: stated.length };
  const eligible = stated.filter(c => Number(cgpa) >= Number(c.cutoff)).length;
  return {
    pct: (100 * eligible) / stated.length,
    eligibleCount: eligible,
    totalStated: stated.length,
    backlogNote: (backlogs || 0) > 0 ? 'Active backlogs disqualify candidates from most drives regardless of CGPA.' : null
  };
}

export function computeReadinessProfile(profile, counts, companies) {
  const cgpa = nn(profile.cgpa) ? Number(profile.cgpa) : null;
  const bl = Number(profile.active_backlogs || 0);
  const apt = nn(profile.aptitude_score) ? Number(profile.aptitude_score) : null;
  const cod = nn(profile.coding_score) ? Number(profile.coding_score) : null;
  const comm = nn(profile.communication_rating) ? Number(profile.communication_rating) : null;
  const coreSkillsCount = (profile.python ? 1 : 0) + (profile.c_cpp ? 1 : 0) + (profile.dsa ? 1 : 0) + (profile.sql ? 1 : 0);
  const projN = counts.projects ?? 0;
  const intN = counts.internships ?? 0;
  const certN = counts.certifications ?? 0;

  const elig = computeEligibilityShare(cgpa, bl, companies);

  // Interpretable readiness score (0..100) using transparent weights grounded in OpportunityGap Phase 2
  // Weights: Coding 25%, Aptitude 20%, Core Skills 20%, Academic/CGPA 15%, Practical Experience 10%, Communication 10%
  const sCod = cod != null ? Math.min(100, (cod / 75) * 100) : 0;
  const sApt = apt != null ? Math.min(100, (apt / 75) * 100) : 0;
  const sSkill = (coreSkillsCount / 4) * 100;
  const sCgpa = cgpa != null ? Math.max(0, Math.min(100, ((cgpa - 5) / 3.5) * 100)) : 0;
  const sPrac = Math.min(100, (Math.min(4, projN) / 4) * 60 + (Math.min(2, intN) / 2) * 30 + (Math.min(2, certN) / 2) * 10);
  const sComm = comm != null ? Math.min(100, (comm / 8) * 100) : 0;

  let readiness = Math.round(
    0.25 * sCod + 0.20 * sApt + 0.20 * sSkill + 0.15 * sCgpa + 0.10 * sPrac + 0.10 * sComm
  );
  if (bl > 0) readiness = Math.max(0, readiness - Math.min(25, bl * 12));

  return {
    readiness,
    elig,
    coreSkillsCount,
    subscores: { sCod, sApt, sSkill, sCgpa, sPrac, sComm }
  };
}
