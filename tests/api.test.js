'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

const { createServer } = require('../server/index');

function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'og-test-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const { server, db } = createServer({ dbPath });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise(r => {
          server.close(() => {
            try { db.close(); } catch {}
            fs.rmSync(tmpDir, { recursive: true, force: true });
            r();
          });
        })
      });
    });
  });
}

async function req(baseUrl, pathStr, opts = {}) {
  const res = await fetch(baseUrl + pathStr, {
    headers: { 'Content-Type': 'application/json', ...(opts.cookie ? { Cookie: opts.cookie } : {}) },
    method: opts.method || 'GET',
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const setCookie = res.headers.get('set-cookie');
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, cookie: setCookie ? setCookie.split(';')[0] : null };
}

test('Institutional dataset parity and verified metrics', async () => {
  const srv = await startTestServer();
  try {
    const r = await req(srv.baseUrl, '/api/institutional');
    assert.equal(r.status, 200);
    assert.equal(r.data.students.length, 1145);
    assert.equal(r.data.companies.length, 74);
    assert.equal(r.data.historical.years.length, 3);

    const placed = r.data.students.filter(s => s.status === 'Placed').length;
    const reg = r.data.students.filter(s => s.status === 'Placed' || s.status === 'Not placed').length;
    assert.equal(placed, 444);
    assert.equal(reg, 1046);
    assert.equal(Number(((100 * placed) / reg).toFixed(2)), 42.45);

    const selects = r.data.companies.reduce((sum, c) => sum + (c.selects || 0), 0);
    assert.equal(selects, 330);

    assert.ok(r.data.dav, 'Expected dav_analytics.json payload on /api/institutional');
    assert.equal(r.data.dav.audit.raw_rows, 1162);
    assert.equal(r.data.dav.audit.cleaned_rows, 1145);
    assert.equal(r.data.dav.bivariate_tests.length, 8);
    assert.equal(r.data.dav.correlation.matrix.length, 13);
    assert.equal(r.data.dav.kmeans.k4_profiles.length, 4);
  } finally {
    await srv.close();
  }
});

test('Authentication, private record isolation, and authorization checks', async () => {
  const srv = await startTestServer();
  try {
    // Unauthenticated access blocked
    const unauth = await req(srv.baseUrl, '/api/profile');
    assert.equal(unauth.status, 401);

    // Register Student A
    const regA = await req(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        identifier: 'studentA@nie.ac.in',
        password: 'PasswordA123',
        full_name: 'Student Alpha',
        usn: '4NI23CS101',
        branch: 'CSE',
        academic_year: 3,
        semester: 5
      }
    });
    assert.equal(regA.status, 201);
    assert.ok(regA.cookie);

    // Update profile, semester, project, roadmap
    const updA = await req(srv.baseUrl, '/api/profile', {
      method: 'PUT',
      cookie: regA.cookie,
      body: {
        full_name: 'Student Alpha',
        usn: '4NI23CS101',
        branch: 'CSE',
        academic_year: 3,
        semester: 5,
        cgpa: 8.15,
        active_backlogs: 0,
        aptitude_score: 72,
        coding_score: 68,
        communication_rating: 8,
        python: 1,
        c_cpp: 1,
        dsa: 1,
        sql: 1,
        technical_skills: ['Cloud (AWS/Azure/GCP)', 'Git'],
        target_role: 'Backend Engineer'
      }
    });
    assert.equal(updA.status, 200);
    assert.equal(updA.data.profile.cgpa, 8.15);

    const semA = await req(srv.baseUrl, '/api/profile/semesters', {
      method: 'POST',
      cookie: regA.cookie,
      body: { semester: 5, sgpa: 8.4, cgpa_cumulative: 8.15, aptitude_practice: 72, coding_practice: 68, notes: 'Sem 5' }
    });
    assert.equal(semA.status, 200);
    assert.equal(semA.data.semesters.length, 1);

    const projA = await req(srv.baseUrl, '/api/profile/projects', {
      method: 'POST',
      cookie: regA.cookie,
      body: { title: 'Private Alpha Project', tech_stack: 'Python, SQL', description: 'Confidential test' }
    });
    assert.equal(projA.status, 201);
    const projAId = projA.data.projects[0].id;

    // Register Student B
    const regB = await req(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        identifier: 'studentB@nie.ac.in',
        password: 'PasswordB123',
        full_name: 'Student Beta',
        usn: '4NI23IS102',
        branch: 'ISE',
        academic_year: 2,
        semester: 3
      }
    });
    assert.equal(regB.status, 201);

    // Student B only sees own empty profile
    const profB = await req(srv.baseUrl, '/api/profile', { cookie: regB.cookie });
    assert.equal(profB.status, 200);
    assert.equal(profB.data.profile.full_name, 'Student Beta');
    assert.equal(profB.data.projects.length, 0);

    // Student B cannot delete Student A's project
    const delAttempt = await req(srv.baseUrl, `/api/profile/projects/${projAId}`, {
      method: 'DELETE',
      cookie: regB.cookie
    });
    assert.equal(delAttempt.status, 404);

    // Verify Student A's project is still intact
    const profA = await req(srv.baseUrl, '/api/profile', { cookie: regA.cookie });
    assert.equal(profA.data.projects.length, 1);
    assert.equal(profA.data.projects[0].title, 'Private Alpha Project');

    // Student cannot create coordinator-only opportunity
    const studentOpp = await req(srv.baseUrl, '/api/opportunities', {
      method: 'POST',
      cookie: regA.cookie,
      body: { title: 'Hack', organizer: 'Test', source_url: 'https://nie.ac.in' }
    });
    assert.equal(studentOpp.status, 403);

    // Coordinator login & opportunity creation
    const coordLogin = await req(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { identifier: 'placement.cell@nie.ac.in', password: 'AdminNIE@2026' }
    });
    assert.equal(coordLogin.status, 200);
    const coordOpp = await req(srv.baseUrl, '/api/opportunities', {
      method: 'POST',
      cookie: coordLogin.cookie,
      body: {
        title: 'NIE Verified Placement Drive',
        organizer: 'NIE Placement Cell',
        category: 'Technical Workshop',
        scope: 'NIE Campus',
        mode: 'Offline',
        location: 'NIE North Campus',
        eligibility: 'All Years',
        deadline: '2026-12-25',
        deadline_status: 'Open',
        description: 'Official drive',
        source_url: 'https://nie.ac.in',
        verification_type: 'Verified Official Source',
        tags: 'SQL,DSA'
      }
    });
    assert.equal(coordOpp.status, 201);
  } finally {
    await srv.close();
  }
});

test('Anonymized cohort benchmarks and k-anonymity enforcement', async () => {
  const srv = await startTestServer();
  try {
    // Year 4 has 0 live profiles initially -> must be suppressed
    const b4 = await req(srv.baseUrl, '/api/compare/benchmarks?branch=MECH&year=4');
    assert.equal(b4.status, 200);
    assert.equal(b4.data.live_student_peers.year_cohort.suppressed, true);
    // Branch vs Overall historical benchmarks must differ properly
    assert.notEqual(
      Number(b4.data.historical_2026.branch.cgpa.median.toFixed(2)),
      Number(b4.data.historical_2026.overall.cgpa.median.toFixed(2))
    );
    assert.equal(b4.data.historical_2026.branch.n_placed, 31); // MECH placed count
  } finally {
    await srv.close();
  }
});

test('Name-only Grand Finale demo entry keeps guest sessions isolated', async () => {
  const srv = await startTestServer();
  try {
    const g1 = await req(srv.baseUrl, '/api/demo/enter', {
      method: 'POST',
      body: { full_name: 'Kavya Nair', preset: '' }
    });
    assert.equal(g1.status, 201);
    assert.ok(g1.cookie);
    assert.equal(g1.data.user.full_name, 'Kavya Nair');

    const proj = await req(srv.baseUrl, '/api/profile/projects', {
      method: 'POST',
      cookie: g1.cookie,
      body: { title: 'Guest Private Build', tech_stack: 'Python', description: 'Test' }
    });
    assert.equal(proj.status, 201);
    const pid = proj.data.projects[0].id;

    const g2 = await req(srv.baseUrl, '/api/demo/enter', {
      method: 'POST',
      body: { full_name: 'Vikram Rao', preset: 'cse3' }
    });
    assert.equal(g2.status, 201);
    assert.equal(g2.data.user.full_name, 'Vikram Rao');

    const delAttempt = await req(srv.baseUrl, `/api/profile/projects/${pid}`, {
      method: 'DELETE',
      cookie: g2.cookie
    });
    assert.equal(delAttempt.status, 404);
  } finally {
    await srv.close();
  }
});
