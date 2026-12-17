'use strict';

const { hashPassword } = require('./auth');

function seedIfEmpty(db) {
  const oppCount = db.prepare('SELECT COUNT(*) AS c FROM opportunities').get().c;
  if (oppCount === 0) {
    const insertOpp = db.prepare(`
      INSERT INTO opportunities
      (title, organizer, category, scope, mode, location, eligibility, deadline, deadline_status, description, source_url, verification_type, tags_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const initialOpps = [
      [
        'NIErnaya 2026 — Data to Decision (Phase 1–3)',
        'Department of CSE, The National Institute of Engineering, Mysuru',
        'NIE College Event',
        'NIE Campus',
        'Offline',
        'NIE North Campus, Koorgalli, Mysuru',
        '2nd-year (3rd semester) students from all branches with @nie.ac.in (Team of 2–3)',
        '2026-10-29 (Phase 1: 2 Nov · Phase 2: 6 Nov · Phase 3: 13 Nov 2026)',
        'Open',
        'College-level data analytics and visualization hackathon hosted by Dept. of CSE, NIE Mysuru. Teams progress through Data Hunt, Data Lab & Visualization War, and Live Data Battle. Total prize pool ₹10,000.',
        'https://nie.ac.in',
        'Verified Official Source',
        JSON.stringify(['Data Analytics', 'Visualization', 'Python', 'Team Event'])
      ],
      [
        'Smart India Hackathon (SIH)',
        'Ministry of Education Innovation Cell & AICTE',
        'Hackathon',
        'External',
        'Hybrid',
        'National (Campus Nodal Round + Regional Centres)',
        'All B.E. / MCA students via institutional SPOC nomination',
        'Annual cycle — check official SIH portal for active dates',
        'Rolling',
        'Nationwide hackathon solving real ministry and industry problem statements across software and hardware editions. Strong alignment with project-building and teamwork.',
        'https://www.sih.gov.in',
        'Verified Official Source',
        JSON.stringify(['Hackathon', 'Full-Stack', 'Hardware', 'Teamwork'])
      ],
      [
        'AICTE National Internship Portal',
        'All India Council for Technical Education (AICTE)',
        'Internship',
        'External',
        'Hybrid',
        'Mysuru, Bengaluru & Remote (India)',
        'B.E. / B.Tech / MCA students across all branches (Year 2–4)',
        'Rolling — verify active listings on portal',
        'Rolling',
        'Official government-backed internship portal listing verified technical, core engineering, and software internships with stipends and completion certificates.',
        'https://internship.aicte-india.org',
        'Verified Official Source',
        JSON.stringify(['Internship', 'Core Engineering', 'Software', 'Verified Portal'])
      ],
      [
        'NPTEL / SWAYAM Technical Certification Courses',
        'IITs & IISc (Ministry of Education)',
        'Technical Workshop',
        'External',
        'Online',
        'Online + Mysuru Exam Centres',
        'Open to all UG / PG engineering students (Years 1–4)',
        'Seasonal Jan / Jul semester enrolment — check NPTEL portal',
        'Rolling',
        'Structured university-grade courses in Python, Data Structures & Algorithms, DBMS/SQL, Cloud Computing, and Embedded Systems with proctored certification.',
        'https://nptel.ac.in',
        'Verified Official Source',
        JSON.stringify(['DSA', 'SQL', 'Python', 'Cloud', 'Certification'])
      ],
      [
        'Google Summer of Code (GSoC)',
        'Google Open Source',
        'Coding Competition',
        'External',
        'Online',
        'Remote',
        'Students 18+ contributing to open-source organizations',
        'Annual cycle (Feb–Apr applications) — check official site',
        'Upcoming',
        'Global program pairing university developers with open-source mentoring organizations for 12+ week summer coding contributions using Git, Linux, Python, C/C++, or Java.',
        'https://summerofcode.withgoogle.com',
        'Verified Official Source',
        JSON.stringify(['Open Source', 'Git', 'Linux', 'Coding'])
      ],
      [
        'IEEE India Student Technical Conferences & Symposia',
        'IEEE India Council & IEEE Mysuru / Bengaluru Section',
        'Conference',
        'External',
        'Hybrid',
        'Mysuru / Bengaluru, Karnataka',
        'Undergraduate & Postgraduate Engineering / MCA students',
        'Rolling call-for-papers — verify active conference calendar',
        'Rolling',
        'Regional IEEE student paper contests, project exhibitions, and technical symposia across Computing, Electronics, Electrical, and Mechanical tracks.',
        'https://www.ieee.org/conferences/index.html',
        'Verified Official Source',
        JSON.stringify(['Research', 'Project Competition', 'Communication', 'IEEE'])
      ],
      [
        'Sample: NIE Placement Readiness — DSA & SQL Bootcamp',
        'NIE Training & Placement Cell (Sample Entry)',
        'Technical Workshop',
        'NIE Campus',
        'Offline',
        'NIE North Campus & South Campus Seminar Halls, Mysuru',
        '2nd & 3rd Year students (All Branches; priority for DSA/SQL gap cohorts)',
        'Sample entry — confirm live schedule via NIE Placement Cell',
        'Upcoming',
        'Illustrative placement-cell managed listing showing how department bootcamps targeting DSA (43% coverage) and SQL (46% coverage) can be published for students.',
        'https://nie.ac.in/placement/',
        'Sample / Admin-Managed Entry',
        JSON.stringify(['DSA', 'SQL', 'Placement Prep', 'NIE Campus'])
      ],
      [
        'Sample: Core Engineering & Embedded Systems Project Expo',
        'NIE Departments of ECE, EEE & MECH (Sample Entry)',
        'Project Competition',
        'NIE Campus',
        'Offline',
        'NIE South Campus, Manandavadi Road, Mysuru',
        'ECE, EEE, MECH & CIVIL students (Years 2–4)',
        'Sample entry — confirm live schedule via Department Coordinator',
        'Upcoming',
        'Illustrative campus project showcase aligned with core recruiters (Alstom, Schneider Electric, Texas Instruments, TVS Motors, Bosch) evaluating practical builds.',
        'https://nie.ac.in',
        'Sample / Admin-Managed Entry',
        JSON.stringify(['Core Engineering', 'Embedded', 'Projects', 'NIE Campus'])
      ]
    ];

    for (const row of initialOpps) {
      insertOpp.run(...row);
    }
  }

  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (userCount === 0) {
    const insertUser = db.prepare(`INSERT INTO users (identifier, full_name, role, password_hash) VALUES (?, ?, ?, ?)`);
    const insertProfile = db.prepare(`
      INSERT INTO student_profiles
      (user_id, usn, full_name, branch, academic_year, semester, cgpa, active_backlogs, aptitude_score, coding_score, communication_rating, python, c_cpp, dsa, sql, technical_skills_json, target_role)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertSem = db.prepare(`
      INSERT INTO semester_records (user_id, semester, sgpa, cgpa_cumulative, aptitude_practice, coding_practice, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertProj = db.prepare(`
      INSERT INTO student_projects (user_id, title, tech_stack, description, link, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertInt = db.prepare(`
      INSERT INTO student_internships (user_id, company, role, duration_weeks, mode, year_label, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertCert = db.prepare(`
      INSERT INTO student_certifications (user_id, title, issuer, year_label, credential_url)
      VALUES (?, ?, ?, ?, ?)
    `);

    // Demo Student 1: 3rd Year CSE student
    const u1 = insertUser.run('demo.cse3@nie.ac.in', 'Ananya Kulkarni', 'student', hashPassword('DemoNIE@2026')).lastInsertRowid;
    insertProfile.run(
      u1, '4NI23CS018', 'Ananya Kulkarni', 'CSE', 3, 5, 7.82, 0, 62, 58, 7.0,
      1, 1, 0, 1, JSON.stringify(['Git', 'Linux', 'REST APIs']),
      'Dream Software Engineer (Backend / Data)'
    );
    insertSem.run(u1, 1, 7.55, 7.55, 45, 35, 'C programming & engineering maths foundation');
    insertSem.run(u1, 2, 7.72, 7.64, 50, 42, 'Python basics and digital logic');
    insertSem.run(u1, 3, 7.88, 7.72, 54, 49, 'Started SQL and version control with Git');
    insertSem.run(u1, 4, 8.05, 7.80, 58, 54, 'Built first full-stack academic project');
    insertSem.run(u1, 5, 7.90, 7.82, 62, 58, 'Focusing on DSA problem-solving & aptitude speed');
    insertProj.run(u1, 'Campus Library Queue Tracker', 'Python, SQLite, HTML/CSS', 'Web queue and book availability utility built for student lab teams.', '', 'Completed');
    insertProj.run(u1, 'NIE Bus Route & Timetable Assistant', 'JavaScript, Node.js, SQL', 'Tracks Mysuru campus shuttle timings and stops for North/South Campus commuters.', '', 'Completed');
    insertCert.run(u1, 'Programming, Data Structures and Algorithms using Python', 'NPTEL (IIT Madras)', '2025', 'https://nptel.ac.in');

    // Demo Student 2: 2nd Year MECH student
    const u2 = insertUser.run('demo.mech2@nie.ac.in', 'Rohan Gowda', 'student', hashPassword('DemoNIE@2026')).lastInsertRowid;
    insertProfile.run(
      u2, '4NI24ME042', 'Rohan Gowda', 'MECH', 2, 3, 7.25, 1, 51, 34, 6.0,
      1, 0, 0, 0, JSON.stringify(['CAD / SolidWorks', 'MATLAB']),
      'Core Automotive / Manufacturing + Analytics'
    );
    insertSem.run(u2, 1, 7.30, 7.30, 42, 24, 'First-year engineering sciences');
    insertSem.run(u2, 2, 7.15, 7.22, 46, 29, 'Cleared core mechanics; one backlog to clear in Sem 3');
    insertSem.run(u2, 3, 7.30, 7.25, 51, 34, 'Joined NIE Formula / SAE club & learning Python basics');
    insertProj.run(u2, 'Solar Dryer Thermal Efficiency Rig', 'CAD, Python, Excel', 'Measured airflow and temperature decay curves for agricultural drying prototypes.', '', 'Completed');
    insertInt.run(u2, 'Mysuru Precision Components', 'Manufacturing Trainee', 4, 'Onsite', '2025', 'Observed CNC tolerance inspection and FMEA quality checklists.');

    // Demo Coordinator: NIE Placement Cell
    insertUser.run('placement.cell@nie.ac.in', 'NIE Placement Cell Coordinator', 'coordinator', hashPassword('AdminNIE@2026'));
  }
}

module.exports = { seedIfEmpty };
