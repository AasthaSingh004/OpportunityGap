'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const { getDb, DB_PATH } = require('./db');
const {
  hashPassword,
  verifyPassword,
  createSession,
  getAuthenticatedUser,
  setSessionCookie,
  clearSessionCookie
} = require('./auth');
const { seedIfEmpty } = require('./seed');

const VALID_BRANCHES = new Set(['CSE', 'ISE', 'ECE', 'AIML', 'EEE', 'MECH', 'CIVIL', 'MCA']);
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const INSTITUTIONAL_DIR = path.join(__dirname, '..', 'data', 'institutional');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function loadInstitutionalData() {
  const students = JSON.parse(fs.readFileSync(path.join(INSTITUTIONAL_DIR, 'students_cleaned.json'), 'utf8'));
  const companies = JSON.parse(fs.readFileSync(path.join(INSTITUTIONAL_DIR, 'companies_cleaned.json'), 'utf8'));
  const historical = JSON.parse(fs.readFileSync(path.join(INSTITUTIONAL_DIR, 'historical_companies.json'), 'utf8'));
  const dav = JSON.parse(fs.readFileSync(path.join(INSTITUTIONAL_DIR, 'dav_analytics.json'), 'utf8'));
  return { students, companies, historical, dav };
}

function json(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function numOrNull(v, min, max) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return NaN;
  if (n < min || n > max) return NaN;
  return n;
}

function intInRange(v, min, max, fallback = 0) {
  if (v === '' || v === null || v === undefined) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) return NaN;
  return n;
}

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function mean(arr) {
  if (!arr.length) return null;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function summarizeCohort(rows) {
  const pick = key => rows.map(r => r[key]).filter(v => v !== null && v !== undefined && !Number.isNaN(v));
  const reg = rows.filter(r => r.status === 'Placed' || r.status === 'Not placed');
  const placed = rows.filter(r => r.status === 'Placed');
  const ratePct = reg.length ? (100 * placed.length) / reg.length : null;
  const skillShare = k => {
    const vals = pick(k);
    return vals.length ? (100 * vals.filter(v => v === 1).length) / vals.length : null;
  };
  return {
    n_total: rows.length,
    n_registered: reg.length,
    n_placed: placed.length,
    placement_rate: ratePct,
    cgpa: { mean: mean(pick('cgpa')), median: median(pick('cgpa')), n: pick('cgpa').length },
    apt: { mean: mean(pick('apt')), median: median(pick('apt')), n: pick('apt').length },
    cod: { mean: mean(pick('cod')), median: median(pick('cod')), n: pick('cod').length },
    comm: { mean: mean(pick('comm')), median: median(pick('comm')), n: pick('comm').length },
    proj: { mean: mean(pick('proj')), median: median(pick('proj')), n: pick('proj').length },
    intern: { mean: mean(pick('intern')), median: median(pick('intern')), n: pick('intern').length },
    cert: { mean: mean(pick('cert')), median: median(pick('cert')), n: pick('cert').length },
    bl_zero_pct: pick('bl').length ? (100 * pick('bl').filter(v => v === 0).length) / pick('bl').length : null,
    skills: {
      py: skillShare('py'),
      cpp: skillShare('cpp'),
      dsa: skillShare('dsa'),
      sql: skillShare('sql')
    }
  };
}

function getFullProfile(db, userId) {
  const profile = db.prepare(`SELECT * FROM student_profiles WHERE user_id = ?`).get(userId);
  if (!profile) return null;
  let extraSkills = [];
  try { extraSkills = JSON.parse(profile.technical_skills_json || '[]'); } catch { extraSkills = []; }

  const semesters = db.prepare(`SELECT * FROM semester_records WHERE user_id = ? ORDER BY semester ASC`).all(userId);
  const projects = db.prepare(`SELECT * FROM student_projects WHERE user_id = ? ORDER BY id DESC`).all(userId);
  const internships = db.prepare(`SELECT * FROM student_internships WHERE user_id = ? ORDER BY id DESC`).all(userId);
  const certifications = db.prepare(`SELECT * FROM student_certifications WHERE user_id = ? ORDER BY id DESC`).all(userId);
  const roadmapRows = db.prepare(`SELECT goal_id, status, updated_at FROM roadmap_progress WHERE user_id = ?`).all(userId);
  const roadmap = {};
  for (const r of roadmapRows) roadmap[r.goal_id] = r.status;
  const savedIds = db.prepare(`SELECT opportunity_id FROM saved_opportunities WHERE user_id = ?`).all(userId).map(r => r.opportunity_id);

  return {
    profile: {
      usn: profile.usn,
      full_name: profile.full_name,
      branch: profile.branch,
      academic_year: profile.academic_year,
      semester: profile.semester,
      cgpa: profile.cgpa,
      active_backlogs: profile.active_backlogs,
      aptitude_score: profile.aptitude_score,
      coding_score: profile.coding_score,
      communication_rating: profile.communication_rating,
      python: profile.python,
      c_cpp: profile.c_cpp,
      dsa: profile.dsa,
      sql: profile.sql,
      technical_skills: extraSkills,
      target_role: profile.target_role,
      updated_at: profile.updated_at
    },
    semesters,
    projects,
    internships,
    certifications,
    roadmap,
    saved_opportunity_ids: savedIds
  };
}

function createServer(options = {}) {
  const db = getDb(options.dbPath || DB_PATH);
  seedIfEmpty(db);
  const institutional = loadInstitutionalData();

  const server = http.createServer(async (req, res) => {
    const parsed = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsed.pathname;
    const method = req.method.toUpperCase();

    try {
      // ==================== API ROUTES ====================
      if (pathname === '/api/health' && method === 'GET') {
        return json(res, 200, { ok: true, students: institutional.students.length, companies: institutional.companies.length });
      }

      if (pathname === '/api/institutional' && method === 'GET') {
        return json(res, 200, institutional);
      }

      // ---------- AUTH ----------
      if (pathname === '/api/auth/register' && method === 'POST') {
        const body = await readJsonBody(req);
        const identifier = String(body.identifier || '').trim().toLowerCase();
        const fullName = String(body.full_name || '').trim();
        const password = String(body.password || '');
        const usn = String(body.usn || '').trim().toUpperCase();
        const branch = String(body.branch || 'CSE').trim().toUpperCase();
        const academicYear = intInRange(body.academic_year, 1, 4, 2);
        const semester = intInRange(body.semester, 1, 8, 3);

        if (identifier.length < 4 || !identifier.includes('@') && !/^[a-z0-9._-]+$/i.test(identifier)) {
          return json(res, 400, { error: 'Enter a valid NIE email (@nie.ac.in) or student USN identifier.' });
        }
        if (fullName.length < 2) {
          return json(res, 400, { error: 'Full name must be at least 2 characters.' });
        }
        if (password.length < 6) {
          return json(res, 400, { error: 'Password must be at least 6 characters.' });
        }
        if (!VALID_BRANCHES.has(branch)) {
          return json(res, 400, { error: 'Select a valid NIE branch.' });
        }
        if (Number.isNaN(academicYear) || Number.isNaN(semester)) {
          return json(res, 400, { error: 'Academic year (1–4) and semester (1–8) must be valid numbers.' });
        }

        const existing = db.prepare(`SELECT id FROM users WHERE identifier = ?`).get(identifier);
        if (existing) {
          return json(res, 409, { error: 'An account with this identifier already exists. Please sign in.' });
        }

        const userRes = db.prepare(`INSERT INTO users (identifier, full_name, role, password_hash) VALUES (?, ?, 'student', ?)`)
          .run(identifier, fullName, hashPassword(password));
        const userId = Number(userRes.lastInsertRowid);

        db.prepare(`
          INSERT INTO student_profiles (user_id, usn, full_name, branch, academic_year, semester)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(userId, usn, fullName, branch, academicYear, semester);

        const sess = createSession(db, userId);
        setSessionCookie(res, sess.rawToken);
        return json(res, 201, {
          user: { id: userId, identifier, full_name: fullName, role: 'student' },
          data: getFullProfile(db, userId)
        });
      }

      if (pathname === '/api/auth/login' && method === 'POST') {
        const body = await readJsonBody(req);
        const identifier = String(body.identifier || '').trim().toLowerCase();
        const password = String(body.password || '');
        if (!identifier || !password) {
          return json(res, 400, { error: 'Identifier and password are required.' });
        }
        const user = db.prepare(`SELECT id, identifier, full_name, role, password_hash FROM users WHERE identifier = ?`).get(identifier);
        if (!user || !verifyPassword(password, user.password_hash)) {
          return json(res, 401, { error: 'Invalid credentials. Check your NIE email/USN and password.' });
        }
        const sess = createSession(db, user.id);
        setSessionCookie(res, sess.rawToken);
        return json(res, 200, {
          user: { id: user.id, identifier: user.identifier, full_name: user.full_name, role: user.role },
          data: user.role === 'student' ? getFullProfile(db, user.id) : null
        });
      }

      if (pathname === '/api/auth/logout' && method === 'POST') {
        const authUser = getAuthenticatedUser(db, req);
        if (authUser) {
          db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(authUser.tokenHash);
        }
        clearSessionCookie(res);
        return json(res, 200, { ok: true });
      }

      if (pathname === '/api/auth/me' && method === 'GET') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 200, { user: null });
        return json(res, 200, {
          user: { id: authUser.id, identifier: authUser.identifier, full_name: authUser.full_name, role: authUser.role }
        });
      }

      // ---------- GRAND FINALE NAME-ONLY GUEST ENTRY ----------
      if (pathname === '/api/demo/enter' && method === 'POST') {
        const body = await readJsonBody(req);
        const fullName = String(body.full_name || '').trim();
        const preset = String(body.preset || '').trim();
        if (fullName.length < 2) {
          return json(res, 400, { error: 'Please enter your name (at least 2 characters) to continue.' });
        }

        const guestTag = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const userRes = db.prepare(`INSERT INTO users (identifier, full_name, role, password_hash) VALUES (?, ?, 'student', ?)`)
          .run(guestTag, fullName.slice(0, 80), hashPassword(guestTag));
        const userId = Number(userRes.lastInsertRowid);

        if (preset === 'cse3') {
          db.prepare(`
            INSERT INTO student_profiles
            (user_id, usn, full_name, branch, academic_year, semester, cgpa, active_backlogs, aptitude_score, coding_score, communication_rating, python, c_cpp, dsa, sql, technical_skills_json, target_role)
            VALUES (?, '', ?, 'CSE', 3, 5, 7.82, 0, 62, 58, 7.0, 1, 1, 0, 1, ?, 'Software Engineer')
          `).run(userId, fullName.slice(0, 80), JSON.stringify(['Git', 'Linux', 'REST / APIs']));
          const insSem = db.prepare(`INSERT INTO semester_records (user_id, semester, sgpa, cgpa_cumulative, aptitude_practice, coding_practice, notes) VALUES (?, ?, ?, ?, ?, ?, ?)`);
          insSem.run(userId, 1, 7.55, 7.55, 45, 35, 'C programming & engineering maths');
          insSem.run(userId, 2, 7.72, 7.64, 50, 42, 'Python & digital logic');
          insSem.run(userId, 3, 7.88, 7.72, 54, 49, 'SQL & version control');
          insSem.run(userId, 4, 8.05, 7.80, 58, 54, 'Full-stack academic project');
          insSem.run(userId, 5, 7.90, 7.82, 62, 58, 'DSA & aptitude focus');
          const insProj = db.prepare(`INSERT INTO student_projects (user_id, title, tech_stack, description, link, status) VALUES (?, ?, ?, ?, '', 'Completed')`);
          insProj.run(userId, 'Campus Library Queue Tracker', 'Python, SQLite', 'Queue and book availability tracker for student labs.');
          insProj.run(userId, 'NIE Bus Route Assistant', 'JavaScript, SQL', 'Tracks Mysuru North/South campus shuttle timings.');
          db.prepare(`INSERT INTO student_certifications (user_id, title, issuer, year_label, credential_url) VALUES (?, ?, ?, ?, '')`)
            .run(userId, 'Programming, DSA using Python', 'NPTEL (IIT Madras)', '2025');
        } else if (preset === 'mech2') {
          db.prepare(`
            INSERT INTO student_profiles
            (user_id, usn, full_name, branch, academic_year, semester, cgpa, active_backlogs, aptitude_score, coding_score, communication_rating, python, c_cpp, dsa, sql, technical_skills_json, target_role)
            VALUES (?, '', ?, 'MECH', 2, 3, 7.25, 1, 51, 34, 6.0, 1, 0, 0, 0, ?, 'Core Automotive + Analytics')
          `).run(userId, fullName.slice(0, 80), JSON.stringify(['CAD / SolidWorks', 'MATLAB']));
          const insSem = db.prepare(`INSERT INTO semester_records (user_id, semester, sgpa, cgpa_cumulative, aptitude_practice, coding_practice, notes) VALUES (?, ?, ?, ?, ?, ?, ?)`);
          insSem.run(userId, 1, 7.30, 7.30, 42, 24, 'First-year engineering sciences');
          insSem.run(userId, 2, 7.15, 7.22, 46, 29, 'Core mechanics');
          insSem.run(userId, 3, 7.30, 7.25, 51, 34, 'Joined SAE club & Python basics');
          db.prepare(`INSERT INTO student_projects (user_id, title, tech_stack, description, link, status) VALUES (?, ?, ?, ?, '', 'Completed')`)
            .run(userId, 'Solar Dryer Thermal Rig', 'CAD, Python', 'Measured airflow and temperature decay curves.');
          db.prepare(`INSERT INTO student_internships (user_id, company, role, duration_weeks, mode, year_label, description) VALUES (?, ?, ?, 4, 'Onsite', '2025', ?)`)
            .run(userId, 'Mysuru Precision Components', 'Manufacturing Trainee', 'CNC tolerance inspection and FMEA checklists.');
        } else {
          db.prepare(`
            INSERT INTO student_profiles (user_id, usn, full_name, branch, academic_year, semester)
            VALUES (?, '', ?, 'CSE', 3, 5)
          `).run(userId, fullName.slice(0, 80));
        }

        const sess = createSession(db, userId);
        setSessionCookie(res, sess.rawToken);
        return json(res, 201, {
          user: { id: userId, identifier: guestTag, full_name: fullName.slice(0, 80), role: 'student', is_guest: true },
          data: getFullProfile(db, userId)
        });
      }

      // ---------- PERSONAL PROFILE (STRICTLY AUTHENTICATED & SCOPED TO SESSION USER) ----------
      if (pathname === '/api/profile' && method === 'GET') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required to access personal student records.' });
        if (authUser.role !== 'student') return json(res, 403, { error: 'Personal student dossier is restricted to student accounts.' });
        return json(res, 200, getFullProfile(db, authUser.id));
      }

      if (pathname === '/api/profile' && method === 'PUT') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required.' });
        if (authUser.role !== 'student') return json(res, 403, { error: 'Only student accounts have personal profiles.' });

        const b = await readJsonBody(req);
        const fullName = String(b.full_name || '').trim();
        const usn = String(b.usn || '').trim().toUpperCase();
        const branch = String(b.branch || '').trim().toUpperCase();
        const academicYear = intInRange(b.academic_year, 1, 4, NaN);
        const semester = intInRange(b.semester, 1, 8, NaN);
        const cgpa = numOrNull(b.cgpa, 0, 10);
        const activeBacklogs = intInRange(b.active_backlogs, 0, 20, 0);
        const apt = numOrNull(b.aptitude_score, 0, 100);
        const cod = numOrNull(b.coding_score, 0, 100);
        const comm = numOrNull(b.communication_rating, 1, 10);
        const py = b.python ? 1 : 0;
        const cpp = b.c_cpp ? 1 : 0;
        const dsa = b.dsa ? 1 : 0;
        const sql = b.sql ? 1 : 0;
        const targetRole = String(b.target_role || '').trim().slice(0, 120);
        const extraSkills = Array.isArray(b.technical_skills)
          ? [...new Set(b.technical_skills.map(s => String(s).trim()).filter(Boolean))].slice(0, 25)
          : [];

        if (fullName.length < 2) return json(res, 400, { error: 'Full name is required (min 2 characters).' });
        if (!VALID_BRANCHES.has(branch)) return json(res, 400, { error: 'Select a valid NIE branch.' });
        if (Number.isNaN(academicYear) || Number.isNaN(semester)) return json(res, 400, { error: 'Academic year (1–4) and semester (1–8) must be valid integers.' });
        if (branch === 'MCA' && semester > 4) return json(res, 400, { error: 'MCA is a 2-year (4-semester) programme.' });
        if (Number.isNaN(cgpa)) return json(res, 400, { error: 'CGPA must be between 0.00 and 10.00.' });
        if (Number.isNaN(activeBacklogs)) return json(res, 400, { error: 'Active backlogs must be an integer between 0 and 20.' });
        if (Number.isNaN(apt)) return json(res, 400, { error: 'Aptitude score must be between 0 and 100.' });
        if (Number.isNaN(cod)) return json(res, 400, { error: 'Coding score must be between 0 and 100.' });
        if (Number.isNaN(comm)) return json(res, 400, { error: 'Communication rating must be between 1 and 10.' });

        db.prepare(`UPDATE users SET full_name = ? WHERE id = ?`).run(fullName, authUser.id);
        db.prepare(`
          UPDATE student_profiles
          SET usn = ?, full_name = ?, branch = ?, academic_year = ?, semester = ?,
              cgpa = ?, active_backlogs = ?, aptitude_score = ?, coding_score = ?, communication_rating = ?,
              python = ?, c_cpp = ?, dsa = ?, sql = ?, technical_skills_json = ?, target_role = ?,
              updated_at = datetime('now')
          WHERE user_id = ?
        `).run(
          usn, fullName, branch, academicYear, semester,
          cgpa, activeBacklogs, apt, cod, comm,
          py, cpp, dsa, sql, JSON.stringify(extraSkills), targetRole,
          authUser.id
        );

        return json(res, 200, getFullProfile(db, authUser.id));
      }

      // ---------- SEMESTERS ----------
      if (pathname === '/api/profile/semesters' && method === 'POST') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required.' });
        if (authUser.role !== 'student') return json(res, 403, { error: 'Student role required.' });

        const b = await readJsonBody(req);
        const sem = intInRange(b.semester, 1, 8, NaN);
        const sgpa = numOrNull(b.sgpa, 0, 10);
        const cgpaCum = numOrNull(b.cgpa_cumulative, 0, 10);
        const apt = numOrNull(b.aptitude_practice, 0, 100);
        const cod = numOrNull(b.coding_practice, 0, 100);
        const notes = String(b.notes || '').trim().slice(0, 300);

        if (Number.isNaN(sem)) return json(res, 400, { error: 'Semester must be between 1 and 8.' });
        if (Number.isNaN(sgpa) || Number.isNaN(cgpaCum)) return json(res, 400, { error: 'SGPA and cumulative CGPA must be between 0 and 10.' });
        if (Number.isNaN(apt) || Number.isNaN(cod)) return json(res, 400, { error: 'Practice scores must be between 0 and 100.' });

        db.prepare(`
          INSERT INTO semester_records (user_id, semester, sgpa, cgpa_cumulative, aptitude_practice, coding_practice, notes, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(user_id, semester) DO UPDATE SET
            sgpa = excluded.sgpa,
            cgpa_cumulative = excluded.cgpa_cumulative,
            aptitude_practice = excluded.aptitude_practice,
            coding_practice = excluded.coding_practice,
            notes = excluded.notes,
            updated_at = datetime('now')
        `).run(authUser.id, sem, sgpa, cgpaCum, apt, cod, notes);

        return json(res, 200, getFullProfile(db, authUser.id));
      }

      if (pathname.startsWith('/api/profile/semesters/') && method === 'DELETE') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required.' });
        const sem = Number(pathname.split('/').pop());
        if (!Number.isInteger(sem)) return json(res, 400, { error: 'Invalid semester.' });
        db.prepare(`DELETE FROM semester_records WHERE user_id = ? AND semester = ?`).run(authUser.id, sem);
        return json(res, 200, getFullProfile(db, authUser.id));
      }

      // ---------- PROJECTS CRUD ----------
      if (pathname === '/api/profile/projects' && method === 'POST') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required.' });
        const b = await readJsonBody(req);
        const title = String(b.title || '').trim();
        if (title.length < 2) return json(res, 400, { error: 'Project title is required.' });
        db.prepare(`INSERT INTO student_projects (user_id, title, tech_stack, description, link, status) VALUES (?, ?, ?, ?, ?, ?)`)
          .run(authUser.id, title.slice(0, 120), String(b.tech_stack || '').trim().slice(0, 160),
               String(b.description || '').trim().slice(0, 400), String(b.link || '').trim().slice(0, 240),
               String(b.status || 'Completed').trim().slice(0, 40));
        return json(res, 201, getFullProfile(db, authUser.id));
      }

      if (pathname.startsWith('/api/profile/projects/') && method === 'DELETE') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required.' });
        const id = Number(pathname.split('/').pop());
        const r = db.prepare(`DELETE FROM student_projects WHERE id = ? AND user_id = ?`).run(id, authUser.id);
        if (r.changes === 0) return json(res, 404, { error: 'Project not found in your account.' });
        return json(res, 200, getFullProfile(db, authUser.id));
      }

      // ---------- INTERNSHIPS CRUD ----------
      if (pathname === '/api/profile/internships' && method === 'POST') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required.' });
        const b = await readJsonBody(req);
        const company = String(b.company || '').trim();
        const role = String(b.role || '').trim();
        const weeks = intInRange(b.duration_weeks, 1, 104, 4);
        if (company.length < 2 || role.length < 2) return json(res, 400, { error: 'Company and role are required.' });
        if (Number.isNaN(weeks)) return json(res, 400, { error: 'Duration (weeks) must be between 1 and 104.' });
        db.prepare(`INSERT INTO student_internships (user_id, company, role, duration_weeks, mode, year_label, description) VALUES (?, ?, ?, ?, ?, ?, ?)`)
          .run(authUser.id, company.slice(0, 120), role.slice(0, 120), weeks,
               String(b.mode || 'Onsite').trim().slice(0, 40), String(b.year_label || '').trim().slice(0, 20),
               String(b.description || '').trim().slice(0, 400));
        return json(res, 201, getFullProfile(db, authUser.id));
      }

      if (pathname.startsWith('/api/profile/internships/') && method === 'DELETE') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required.' });
        const id = Number(pathname.split('/').pop());
        const r = db.prepare(`DELETE FROM student_internships WHERE id = ? AND user_id = ?`).run(id, authUser.id);
        if (r.changes === 0) return json(res, 404, { error: 'Internship not found in your account.' });
        return json(res, 200, getFullProfile(db, authUser.id));
      }

      // ---------- CERTIFICATIONS CRUD ----------
      if (pathname === '/api/profile/certifications' && method === 'POST') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required.' });
        const b = await readJsonBody(req);
        const title = String(b.title || '').trim();
        if (title.length < 2) return json(res, 400, { error: 'Certification title is required.' });
        db.prepare(`INSERT INTO student_certifications (user_id, title, issuer, year_label, credential_url) VALUES (?, ?, ?, ?, ?)`)
          .run(authUser.id, title.slice(0, 140), String(b.issuer || '').trim().slice(0, 100),
               String(b.year_label || '').trim().slice(0, 20), String(b.credential_url || '').trim().slice(0, 240));
        return json(res, 201, getFullProfile(db, authUser.id));
      }

      if (pathname.startsWith('/api/profile/certifications/') && method === 'DELETE') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required.' });
        const id = Number(pathname.split('/').pop());
        const r = db.prepare(`DELETE FROM student_certifications WHERE id = ? AND user_id = ?`).run(id, authUser.id);
        if (r.changes === 0) return json(res, 404, { error: 'Certification not found in your account.' });
        return json(res, 200, getFullProfile(db, authUser.id));
      }

      // ---------- ROADMAP PROGRESS ----------
      if (pathname === '/api/roadmap/progress' && method === 'PUT') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required.' });
        const b = await readJsonBody(req);
        const goalId = String(b.goal_id || '').trim();
        const status = String(b.status || '').trim();
        if (!goalId || !['pending', 'in_progress', 'completed'].includes(status)) {
          return json(res, 400, { error: 'Valid goal_id and status (pending, in_progress, completed) required.' });
        }
        db.prepare(`
          INSERT INTO roadmap_progress (user_id, goal_id, status, updated_at)
          VALUES (?, ?, ?, datetime('now'))
          ON CONFLICT(user_id, goal_id) DO UPDATE SET status = excluded.status, updated_at = datetime('now')
        `).run(authUser.id, goalId.slice(0, 80), status);
        return json(res, 200, getFullProfile(db, authUser.id));
      }

      // ---------- ANONYMIZED COHORT BENCHMARKING (PRIVACY-PRESERVING) ----------
      if (pathname === '/api/compare/benchmarks' && method === 'GET') {
        const branch = (parsed.searchParams.get('branch') || 'CSE').toUpperCase();
        const year = Number(parsed.searchParams.get('year') || 3);
        const validBranch = VALID_BRANCHES.has(branch) ? branch : 'CSE';

        const overallHist = summarizeCohort(institutional.students);
        const branchRows = institutional.students.filter(r => r.branch === validBranch);
        const branchHist = summarizeCohort(branchRows);
        const branchPlacedHist = summarizeCohort(branchRows.filter(r => r.status === 'Placed'));
        const overallPlacedHist = summarizeCohort(institutional.students.filter(r => r.status === 'Placed'));

        // Live student-entered anonymized aggregates (enforcing k-anonymity >= 3 so no single student can be inferred)
        const MIN_K = 3;
        const liveYearRows = db.prepare(`
          SELECT p.cgpa, p.aptitude_score AS apt, p.coding_score AS cod, p.communication_rating AS comm,
                 p.active_backlogs AS bl, p.python AS py, p.c_cpp AS cpp, p.dsa, p.sql,
                 (SELECT COUNT(*) FROM student_projects pr WHERE pr.user_id = p.user_id) AS proj,
                 (SELECT COUNT(*) FROM student_internships it WHERE it.user_id = p.user_id) AS intern,
                 (SELECT COUNT(*) FROM student_certifications ct WHERE ct.user_id = p.user_id) AS cert
          FROM student_profiles p
          WHERE p.academic_year = ?
        `).all(Number.isInteger(year) && year >= 1 && year <= 4 ? year : 3);

        const liveBranchRows = db.prepare(`
          SELECT p.cgpa, p.aptitude_score AS apt, p.coding_score AS cod, p.communication_rating AS comm,
                 p.active_backlogs AS bl, p.python AS py, p.c_cpp AS cpp, p.dsa, p.sql,
                 (SELECT COUNT(*) FROM student_projects pr WHERE pr.user_id = p.user_id) AS proj,
                 (SELECT COUNT(*) FROM student_internships it WHERE it.user_id = p.user_id) AS intern,
                 (SELECT COUNT(*) FROM student_certifications ct WHERE ct.user_id = p.user_id) AS cert
          FROM student_profiles p
          WHERE p.branch = ?
        `).all(validBranch);

        return json(res, 200, {
          branch: validBranch,
          academic_year: year,
          historical_2026: {
            source_note: 'Historical institutional dataset (2026 graduating cohort, n=1,145 cleaned records). Does not contain Year 1–3 breakdowns.',
            overall: overallHist,
            branch: branchHist,
            branch_placed: branchPlacedHist,
            overall_placed: overallPlacedHist
          },
          live_student_peers: {
            k_threshold: MIN_K,
            year_cohort: liveYearRows.length >= MIN_K ? summarizeCohort(liveYearRows) : { n_total: liveYearRows.length, suppressed: true, reason: `Fewer than ${MIN_K} active student-entered profiles in Year ${year}; hidden to protect individual privacy.` },
            branch_cohort: liveBranchRows.length >= MIN_K ? summarizeCohort(liveBranchRows) : { n_total: liveBranchRows.length, suppressed: true, reason: `Fewer than ${MIN_K} active student-entered profiles in ${validBranch}; hidden to protect individual privacy.` }
          }
        });
      }

      // ---------- OPPORTUNITIES ----------
      if (pathname === '/api/opportunities' && method === 'GET') {
        const authUser = getAuthenticatedUser(db, req);
        const rows = db.prepare(`SELECT * FROM opportunities ORDER BY CASE verification_type WHEN 'Verified Official Source' THEN 0 ELSE 1 END, id DESC`).all();
        const savedSet = new Set(
          authUser
            ? db.prepare(`SELECT opportunity_id FROM saved_opportunities WHERE user_id = ?`).all(authUser.id).map(r => r.opportunity_id)
            : []
        );
        const items = rows.map(r => ({
          ...r,
          tags: (() => { try { return JSON.parse(r.tags_json || '[]'); } catch { return []; } })(),
          saved: savedSet.has(r.id)
        }));
        return json(res, 200, { items });
      }

      if (pathname === '/api/opportunities/save' && method === 'POST') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Sign in to bookmark opportunities.' });
        const b = await readJsonBody(req);
        const oppId = Number(b.opportunity_id);
        const exists = db.prepare(`SELECT 1 FROM saved_opportunities WHERE user_id = ? AND opportunity_id = ?`).get(authUser.id, oppId);
        if (exists) {
          db.prepare(`DELETE FROM saved_opportunities WHERE user_id = ? AND opportunity_id = ?`).run(authUser.id, oppId);
          return json(res, 200, { saved: false });
        }
        db.prepare(`INSERT OR IGNORE INTO saved_opportunities (user_id, opportunity_id) VALUES (?, ?)`).run(authUser.id, oppId);
        return json(res, 200, { saved: true });
      }

      if (pathname === '/api/opportunities' && method === 'POST') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required.' });
        if (authUser.role !== 'coordinator') return json(res, 403, { error: 'Only NIE Placement Cell / Faculty Coordinators can publish or edit listings.' });
        const b = await readJsonBody(req);
        const title = String(b.title || '').trim();
        const organizer = String(b.organizer || '').trim();
        const url = String(b.source_url || '').trim();
        if (title.length < 3 || organizer.length < 2 || !/^https?:\/\//i.test(url)) {
          return json(res, 400, { error: 'Title, organizer, and a valid https:// source/registration URL are required.' });
        }
        const tags = Array.isArray(b.tags) ? b.tags : String(b.tags || '').split(',').map(s => s.trim()).filter(Boolean);
        const resIns = db.prepare(`
          INSERT INTO opportunities
          (title, organizer, category, scope, mode, location, eligibility, deadline, deadline_status, description, source_url, verification_type, tags_json)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          title.slice(0, 160), organizer.slice(0, 140), String(b.category || 'NIE College Event').slice(0, 60),
          ['NIE Campus', 'External'].includes(b.scope) ? b.scope : 'NIE Campus',
          ['Offline', 'Online', 'Hybrid'].includes(b.mode) ? b.mode : 'Offline',
          String(b.location || 'NIE Mysuru').slice(0, 120),
          String(b.eligibility || 'All NIE Students').slice(0, 180),
          String(b.deadline || 'Verify on official portal').slice(0, 120),
          ['Open', 'Upcoming', 'Rolling', 'Closed'].includes(b.deadline_status) ? b.deadline_status : 'Open',
          String(b.description || '').slice(0, 600),
          url.slice(0, 300),
          ['Verified Official Source', 'Sample / Admin-Managed Entry'].includes(b.verification_type) ? b.verification_type : 'Verified Official Source',
          JSON.stringify(tags.slice(0, 8))
        );
        return json(res, 201, { id: Number(resIns.lastInsertRowid) });
      }

      if (pathname.startsWith('/api/opportunities/') && method === 'DELETE') {
        const authUser = getAuthenticatedUser(db, req);
        if (!authUser) return json(res, 401, { error: 'Authentication required.' });
        if (authUser.role !== 'coordinator') return json(res, 403, { error: 'Coordinator role required.' });
        const id = Number(pathname.split('/').pop());
        db.prepare(`DELETE FROM opportunities WHERE id = ?`).run(id);
        return json(res, 200, { ok: true });
      }

      if (pathname.startsWith('/api/')) {
        return json(res, 404, { error: 'API endpoint not found.' });
      }

      // ==================== STATIC FILE SERVING ====================
      let relPath = pathname === '/' ? '/index.html' : pathname;
      relPath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(PUBLIC_DIR, relPath);
      if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(PUBLIC_DIR, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      return json(res, 500, { error: err.message || 'Internal server error' });
    }
  });

  return { server, db };
}

if (require.main === module) {
  const PORT = Number(process.env.PORT || 3000);
  const { server } = createServer();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`OpportunityGap NIE Platform listening at http://127.0.0.1:${PORT}`);
  });
}

module.exports = { createServer };
