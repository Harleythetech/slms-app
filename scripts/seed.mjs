#!/usr/bin/env node
/**
 * Seed the SLMS Supabase project with demo accounts and sample academic data.
 *
 * Usage:
 *   1. Copy .env.example to .env and fill in the project URL + service role key.
 *   2. Run `npm run seed`.
 *
 * This script uses the SERVICE ROLE key, which bypasses Row Level Security. It
 * is meant for local/demo environments only — never ship this key in the app.
 */

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// ─── Minimal .env loader (no extra dependency) ───────────────────────────────
function loadEnv() {
  const file = resolve(root, '.env');
  if (!existsSync(file)) return;
  for (const rawLine of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnv();

const url = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey || !/^https?:\/\//.test(url) || url.includes('your-project')) {
  console.error(
    '\nMissing Supabase credentials.\n' +
      'Add SUPABASE_URL (or EXPO_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY to .env.\n'
  );
  process.exit(1);
}

const db = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_PASSWORD = {
  student: 'student123',
  instructor: 'instructor123',
  admin: 'admin123',
};

const semester = '1st Semester';
const academicYear = 'AY 2024-2025';

const USERS = [
  {
    email: 'student@iscp.edu.ph',
    password: DEMO_PASSWORD.student,
    full_name: 'Juan Dela Cruz',
    role: 'student',
    status: 'active',
    student_no: '2024-00001',
    program: 'BSIT',
    year_level: '1st Year',
    section: 'BSIT-1A',
    phone: '0917 555 0101',
    address: '123 Rizal St., Sta. Mesa, Manila',
    birthdate: '2005-04-12',
    gender: 'Male',
  },
  {
    email: 'instructor@iscp.edu.ph',
    password: DEMO_PASSWORD.instructor,
    full_name: 'Prof. Maria Santos',
    role: 'instructor',
    status: 'active',
    department: 'Dept. of Information Technology',
    phone: '0917 555 0201',
  },
  {
    email: 'admin@iscp.edu.ph',
    password: DEMO_PASSWORD.admin,
    full_name: 'System Administrator',
    role: 'admin',
    status: 'active',
    department: 'ISCP Portal Administration',
  },
  {
    email: 'ramon.flores@iscp.edu.ph',
    password: 'instructor123',
    full_name: 'Prof. Ramon Flores',
    role: 'instructor',
    status: 'active',
    department: 'Dept. of Mathematics',
  },
  {
    email: 'liza.garcia@iscp.edu.ph',
    password: 'instructor123',
    full_name: 'Prof. Liza Garcia',
    role: 'instructor',
    status: 'active',
    department: 'Dept. of Languages',
  },
  {
    email: 'pedro.reyes@iscp.edu.ph',
    password: 'student123',
    full_name: 'Pedro Reyes',
    role: 'student',
    status: 'pending',
    student_no: '2024-00002',
    program: 'BSCS',
    year_level: '1st Year',
    section: 'BSCS-1A',
  },
  {
    email: 'ana.lim@iscp.edu.ph',
    password: 'student123',
    full_name: 'Ana Lim',
    role: 'student',
    status: 'active',
    student_no: '2024-00003',
    program: 'BSIT',
    year_level: '1st Year',
    section: 'BSIT-1A',
  },
  {
    email: 'sophia.cruz@iscp.edu.ph',
    password: 'student123',
    full_name: 'Sophia Cruz',
    role: 'student',
    status: 'active',
    student_no: '2024-00005',
    program: 'BSIT',
    year_level: '1st Year',
    section: 'BSIT-1A',
  },
  {
    email: 'carlos.mendoza@iscp.edu.ph',
    password: 'instructor123',
    full_name: 'Prof. Carlos Mendoza',
    role: 'instructor',
    status: 'suspended',
    department: 'Dept. of Physical Education',
  },
];

const COURSES = [
  {
    code: 'IT101',
    title: 'Information Technology 101',
    description: 'Foundations of computing, hardware, software and the internet.',
    units: 3,
    color: '#1d4ed8',
    instructor: 'instructor@iscp.edu.ph',
  },
  {
    code: 'MATH1',
    title: 'Mathematics in the Modern World',
    description: 'Mathematical reasoning and its applications in everyday life.',
    units: 3,
    color: '#7c3aed',
    instructor: 'ramon.flores@iscp.edu.ph',
  },
  {
    code: 'ENG2',
    title: 'Purposive Communication',
    description: 'Written and oral communication for academic and professional contexts.',
    units: 3,
    color: '#0891b2',
    instructor: 'liza.garcia@iscp.edu.ph',
  },
  {
    code: 'PE1',
    title: 'Physical Education 1',
    description: 'Physical fitness, movement and healthy living.',
    units: 2,
    color: '#059669',
    instructor: 'liza.garcia@iscp.edu.ph',
  },
  {
    code: 'NSTP1',
    title: 'National Service Training Program 1',
    description: 'Civic welfare training and community service.',
    units: 3,
    color: '#d97706',
    instructor: 'liza.garcia@iscp.edu.ph',
  },
  {
    code: 'CS201',
    title: 'Data Structures & Algorithms',
    description: 'Lists, trees, graphs, sorting and algorithmic complexity.',
    units: 3,
    color: '#7c3aed',
    instructor: 'ramon.flores@iscp.edu.ph',
  },
  {
    code: 'IT301',
    title: 'Systems Integration & Architecture',
    description: 'Designing and integrating enterprise software systems.',
    units: 3,
    color: '#1d4ed8',
    instructor: 'instructor@iscp.edu.ph',
    status: 'archived',
  },
];

const SECTIONS = [
  { course: 'IT101', code: 'BSIT-1A', room: 'Lab 3', schedule: 'MWF · 7:30 – 9:00 AM', instructor: 'instructor@iscp.edu.ph' },
  { course: 'IT101', code: 'BSIT-1B', room: 'Lab 4', schedule: 'MWF · 9:00 – 10:30 AM', instructor: 'instructor@iscp.edu.ph' },
  { course: 'MATH1', code: 'BSIT-1A', room: 'Room 201', schedule: 'TTh · 8:00 – 9:30 AM', instructor: 'ramon.flores@iscp.edu.ph' },
  { course: 'ENG2', code: 'BSIT-1A', room: 'Room 105', schedule: 'TTh · 10:00 – 11:30 AM', instructor: 'liza.garcia@iscp.edu.ph' },
  { course: 'PE1', code: 'BSIT-1A', room: 'Gym', schedule: 'F · 1:00 – 3:00 PM', instructor: 'liza.garcia@iscp.edu.ph' },
  { course: 'NSTP1', code: 'BSIT-1A', room: 'Room 302', schedule: 'S · 8:00 – 11:00 AM', instructor: 'liza.garcia@iscp.edu.ph' },
  { course: 'CS201', code: 'BSCS-2A', room: 'Lab 1', schedule: 'MW · 1:00 – 3:00 PM', instructor: 'ramon.flores@iscp.edu.ph' },
  { course: 'IT301', code: 'BSIT-3A', room: 'Lab 2', schedule: 'TTh · 1:00 – 3:00 PM', instructor: 'instructor@iscp.edu.ph' },
];

/** code -> array of section codes (with the grade the demo student earned). */
const ENROLLMENTS = {
  'student@iscp.edu.ph': [
    { course: 'IT101', section: 'BSIT-1A', progress: 72, grade: '1.50' },
    { course: 'MATH1', section: 'BSIT-1A', progress: 68, grade: '1.75' },
    { course: 'ENG2', section: 'BSIT-1A', progress: 80, grade: '1.25' },
    { course: 'PE1', section: 'BSIT-1A', progress: 90, grade: '1.00' },
    { course: 'NSTP1', section: 'BSIT-1A', progress: 55, grade: null },
  ],
  'ana.lim@iscp.edu.ph': [
    { course: 'IT101', section: 'BSIT-1A', progress: 64, grade: '1.75' },
    { course: 'MATH1', section: 'BSIT-1A', progress: 60, grade: '2.00' },
  ],
  'sophia.cruz@iscp.edu.ph': [
    { course: 'IT101', section: 'BSIT-1A', progress: 81, grade: '1.25' },
    { course: 'ENG2', section: 'BSIT-1A', progress: 77, grade: '1.50' },
  ],
  'pedro.reyes@iscp.edu.ph': [
    { course: 'CS201', section: 'BSCS-2A', progress: 45, grade: null },
  ],
};

const daysFromNow = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(23, 59, 0, 0);
  return date.toISOString();
};

const LAB_RUBRIC = [
  { criterion: 'Functionality (CRUD)', maxPoints: 20, description: 'All create, read, update and delete operations work.' },
  { criterion: 'Code Quality', maxPoints: 10, description: 'Code is clean, readable and well-commented.' },
  { criterion: 'UI / UX', maxPoints: 10, description: 'Interface is intuitive and visually clean.' },
  { criterion: 'Documentation', maxPoints: 10, description: 'README and inline notes are complete.' },
];

const ASSESSMENTS = [
  {
    course: 'IT101',
    section: 'BSIT-1A',
    title: 'Lab Exercise 3 — CRUD Application',
    type: 'lab',
    max_score: 50,
    due_date: daysFromNow(-3),
    instructions:
      'Create a simple CRUD application using HTML, CSS and JavaScript. It should add, view, edit and delete records stored in localStorage.',
    rubric: LAB_RUBRIC,
  },
  {
    course: 'IT101',
    section: 'BSIT-1A',
    title: 'Quiz 2 — Networking Basics',
    type: 'quiz',
    max_score: 30,
    due_date: daysFromNow(-1),
    instructions: 'Answer the 15-item quiz on IP addressing and network topologies.',
    rubric: [],
  },
  {
    course: 'IT101',
    section: 'BSIT-1A',
    title: 'Midterm Examination',
    type: 'exam',
    max_score: 100,
    due_date: daysFromNow(12),
    instructions: 'Covers modules 1–4: hardware, operating systems, networking and the web.',
    rubric: [],
  },
  {
    course: 'IT101',
    section: 'BSIT-1B',
    title: 'Lab Exercise 3 — CRUD Application',
    type: 'lab',
    max_score: 50,
    due_date: daysFromNow(-3),
    instructions: 'Build a CRUD application and document it.',
    rubric: LAB_RUBRIC,
  },
  {
    course: 'MATH1',
    section: 'BSIT-1A',
    title: 'Problem Set 3 — Logic',
    type: 'activity',
    max_score: 40,
    due_date: daysFromNow(2),
    instructions: 'Solve the truth-table and set-theory exercises in the handout.',
    rubric: [],
  },
  {
    course: 'ENG2',
    section: 'BSIT-1A',
    title: 'Reflection Essay',
    type: 'activity',
    max_score: 50,
    due_date: daysFromNow(-5),
    instructions: 'Write a 500-word reflection on purposive communication.',
    rubric: [],
  },
  {
    course: 'NSTP1',
    section: 'BSIT-1A',
    title: 'Community Service Plan',
    type: 'performance',
    max_score: 60,
    due_date: daysFromNow(7),
    instructions: 'Submit a one-page plan for your barangay clean-up activity.',
    rubric: [],
  },
  {
    course: 'CS201',
    section: 'BSCS-2A',
    title: 'Problem Set 1 — Linked Lists',
    type: 'activity',
    max_score: 40,
    due_date: daysFromNow(4),
    instructions: 'Implement a singly linked list with insert, delete and traverse operations.',
    rubric: [],
  },
];

const SUBMISSIONS = [
  {
    student: 'student@iscp.edu.ph',
    course: 'IT101',
    section: 'BSIT-1A',
    assessment: 'Lab Exercise 3 — CRUD Application',
    file_name: 'lab3_juandelacruz.zip',
    status: 'graded',
    score: 45,
    feedback: 'Great work! The CRUD flow is complete. Add input validation and clearer comments next time.',
  },
  {
    student: 'student@iscp.edu.ph',
    course: 'ENG2',
    section: 'BSIT-1A',
    assessment: 'Reflection Essay',
    file_name: 'reflection_juan.pdf',
    status: 'graded',
    score: 47,
    feedback: 'Well-organised and thoughtful. Watch minor grammar slips.',
  },
  {
    student: 'student@iscp.edu.ph',
    course: 'IT101',
    section: 'BSIT-1A',
    assessment: 'Quiz 2 — Networking Basics',
    file_name: 'quiz2_juan.pdf',
    status: 'pending',
    score: null,
    feedback: null,
  },
  {
    student: 'ana.lim@iscp.edu.ph',
    course: 'IT101',
    section: 'BSIT-1A',
    assessment: 'Lab Exercise 3 — CRUD Application',
    file_name: 'lab3_analim.zip',
    status: 'pending',
    score: null,
    feedback: null,
  },
  {
    student: 'ana.lim@iscp.edu.ph',
    course: 'IT101',
    section: 'BSIT-1A',
    assessment: 'Quiz 2 — Networking Basics',
    file_name: 'quiz2_analim.pdf',
    status: 'graded',
    score: 24,
    feedback: 'Good understanding of the basics.',
  },
  {
    student: 'sophia.cruz@iscp.edu.ph',
    course: 'IT101',
    section: 'BSIT-1A',
    assessment: 'Lab Exercise 3 — CRUD Application',
    file_name: 'lab3_sophiacruz.zip',
    status: 'graded',
    score: 48,
    feedback: 'Excellent structure and documentation.',
  },
  {
    student: 'sophia.cruz@iscp.edu.ph',
    course: 'ENG2',
    section: 'BSIT-1A',
    assessment: 'Reflection Essay',
    file_name: 'reflection_sophia.pdf',
    status: 'pending',
    score: null,
    feedback: null,
  },
];

const ANNOUNCEMENTS = [
  {
    title: 'Enrollment for 2nd Semester Now Open',
    body: 'Enrollment for the 2nd Semester of AY 2024–2025 is now open for all eligible students. Proceed to the enrollment portal to select your courses.',
    tag: 'Enrollment',
    status: 'published',
  },
  {
    title: 'Midterm Examination Schedule Released',
    body: 'The midterm examination schedule has been finalised. Check your course pages for dates, times and rooms.',
    tag: 'Exams',
    status: 'published',
  },
  {
    title: 'System Maintenance — Nov 1, 2:00–4:00 AM',
    body: 'The ISCP Portal will undergo scheduled maintenance on November 1 from 2:00 AM to 4:00 AM. Save your work before this window.',
    tag: 'System',
    status: 'published',
  },
  {
    title: 'No Classes on Nov 1 (All Saints Day)',
    body: 'In observance of All Saints Day there will be no classes on November 1. Classes resume on November 4.',
    tag: 'Holiday',
    status: 'published',
  },
  {
    title: 'Faculty Meeting Agenda — Oct 28',
    body: 'A faculty meeting will be held on October 28 at 2:00 PM in the conference room. All instructors are required to attend.',
    tag: 'Meeting',
    status: 'draft',
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────
function log(message) {
  console.log(`  ${message}`);
}

async function assert(step, promise) {
  const { error } = await promise;
  if (error) throw new Error(`${step}: ${error.message}`);
}

async function listAllUsers() {
  const users = [];
  let page = 1;
  for (;;) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`listUsers: ${error.message}`);
    users.push(...data.users);
    if (data.users.length < 1000) break;
    page += 1;
  }
  return users;
}

async function ensureUser(existing, spec) {
  const match = existing.find((user) => user.email?.toLowerCase() === spec.email.toLowerCase());
  let id = match?.id;

  if (!id) {
    const { data, error } = await db.auth.admin.createUser({
      email: spec.email,
      password: spec.password,
      email_confirm: true,
      user_metadata: { full_name: spec.full_name },
    });
    if (error) throw new Error(`createUser ${spec.email}: ${error.message}`);
    id = data.user.id;
    log(`created auth user ${spec.email}`);
  } else {
    // Keep demo credentials valid across repeated runs.
    const { error: updateError } = await db.auth.admin.updateUserById(id, {
      password: spec.password,
      email_confirm: true,
      user_metadata: { full_name: spec.full_name },
    });
    if (updateError) throw new Error(`updateUser ${spec.email}: ${updateError.message}`);
    log(`reusing auth user ${spec.email}`);
  }

  // The trigger creates a pending student profile. Overwrite the protected
  // columns with the service role so demo accounts are active and role-correct.
  const { error: profileError } = await db.from('profiles').upsert(
    {
      id,
      email: spec.email,
      full_name: spec.full_name,
      // Mirrors public.compute_initials(): first letter + first letter of the
      // last word, e.g. "Juan Dela Cruz" -> "JC".
      initials: (() => {
        const parts = spec.full_name.trim().split(/\s+/);
        return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
      })(),
      role: spec.role,
      status: spec.status,
      student_no: spec.student_no ?? null,
      program: spec.program ?? null,
      year_level: spec.year_level ?? null,
      section: spec.section ?? null,
      department: spec.department ?? null,
      phone: spec.phone ?? null,
      address: spec.address ?? null,
      birthdate: spec.birthdate ?? null,
      gender: spec.gender ?? null,
    },
    { onConflict: 'id' }
  );
  if (profileError) throw new Error(`profile ${spec.email}: ${profileError.message}`);

  return id;
}

// Fail before touching auth users when the project has no SLMS schema yet.
// Without this the first profile upsert fails with PostgREST's fairly cryptic
// "Could not find the table 'public.profiles' in the schema cache".
async function preflight() {
  const { error } = await db.from('profiles').select('id').limit(1);
  if (!error) return;

  const missingTable =
    error.code === 'PGRST205' || /could not find the table|does not exist/i.test(error.message);

  if (!missingTable) throw new Error(`preflight: ${error.message}`);

  console.error(
    '\nThe SLMS schema is missing: public.profiles does not exist.\n\n' +
      `This project (${url}) has no tables yet. Apply the migration first:\n` +
      '  1. Open the Supabase dashboard for this project\n' +
      '  2. SQL Editor -> New query\n' +
      '  3. Paste the whole of supabase/migrations/0001_init.sql and press Run\n' +
      "  4. Run: notify pgrst, 'reload schema';\n" +
      '  5. Run `npm run seed` again\n\n' +
      'CLI alternative:\n' +
      '  npx supabase link --project-ref <project-ref>\n' +
      '  npx supabase db push\n'
  );
  process.exit(1);
}

async function main() {
  console.log(`\nSeeding ${url}\n`);
  await preflight();

  // 1. Accounts ──────────────────────────────────────────────────────────────
  console.log('Accounts');
  const existing = await listAllUsers();
  const userIds = {};
  for (const spec of USERS) {
    userIds[spec.email] = await ensureUser(existing, spec);
  }

  // 2. Courses ───────────────────────────────────────────────────────────────
  console.log('\nCourses');
  const courseIds = {};
  for (const course of COURSES) {
    const { data, error } = await db
      .from('courses')
      .upsert(
        {
          code: course.code,
          title: course.title,
          description: course.description,
          units: course.units,
          color: course.color,
          status: course.status ?? 'active',
          instructor_id: userIds[course.instructor] ?? null,
        },
        { onConflict: 'code' }
      )
      .select('id')
      .single();
    if (error) throw new Error(`course ${course.code}: ${error.message}`);
    courseIds[course.code] = data.id;
    log(`${course.code} — ${course.title}`);
  }

  // 3. Sections ──────────────────────────────────────────────────────────────
  console.log('\nSections');
  const sectionIds = {};
  for (const section of SECTIONS) {
    const { data, error } = await db
      .from('sections')
      .upsert(
        {
          course_id: courseIds[section.course],
          code: section.code,
          room: section.room,
          schedule: section.schedule,
          semester,
          academic_year: academicYear,
          instructor_id: userIds[section.instructor] ?? null,
        },
        { onConflict: 'course_id,code,semester,academic_year' }
      )
      .select('id')
      .single();
    if (error) throw new Error(`section ${section.code}: ${error.message}`);
    sectionIds[`${section.course}:${section.code}`] = data.id;
    log(`${section.course} / ${section.code}`);
  }

  // 4. Enrollments ───────────────────────────────────────────────────────────
  console.log('\nEnrollments');
  for (const [email, rows] of Object.entries(ENROLLMENTS)) {
    for (const row of rows) {
      const sectionId = sectionIds[`${row.course}:${row.section}`];
      if (!sectionId) continue;
      const { error } = await db.from('enrollments').upsert(
        {
          student_id: userIds[email],
          section_id: sectionId,
          status: 'enrolled',
          progress: row.progress,
          final_grade: row.grade,
        },
        { onConflict: 'student_id,section_id' }
      );
      if (error) throw new Error(`enrollment ${email} ${row.course}: ${error.message}`);
    }
    log(`${email} — ${rows.length} subjects`);
  }

  // 5. Assessments ───────────────────────────────────────────────────────────
  console.log('\nAssessments');
  const assessmentIds = {};
  for (const assessment of ASSESSMENTS) {
    const sectionId = sectionIds[`${assessment.course}:${assessment.section}`];
    if (!sectionId) continue;

    const { data: found, error: findError } = await db
      .from('assessments')
      .select('id')
      .eq('section_id', sectionId)
      .eq('title', assessment.title)
      .maybeSingle();
    if (findError) throw new Error(`find assessment ${assessment.title}: ${findError.message}`);

    let id = found?.id;
    if (id) {
      const { error } = await db
        .from('assessments')
        .update({
          type: assessment.type,
          max_score: assessment.max_score,
          due_date: assessment.due_date,
          instructions: assessment.instructions,
          rubric: assessment.rubric,
        })
        .eq('id', id);
      if (error) throw new Error(`update assessment ${assessment.title}: ${error.message}`);
    } else {
      const { data, error } = await db
        .from('assessments')
        .insert({
          section_id: sectionId,
          title: assessment.title,
          type: assessment.type,
          max_score: assessment.max_score,
          due_date: assessment.due_date,
          instructions: assessment.instructions,
          rubric: assessment.rubric,
        })
        .select('id')
        .single();
      if (error) throw new Error(`insert assessment ${assessment.title}: ${error.message}`);
      id = data.id;
    }

    assessmentIds[`${assessment.section}:${assessment.title}`] = id;
    log(`${assessment.section} — ${assessment.title}`);
  }

  // 6. Submissions ───────────────────────────────────────────────────────────
  console.log('\nSubmissions');
  for (const submission of SUBMISSIONS) {
    const assessmentId = assessmentIds[`${submission.section}:${submission.assessment}`];
    if (!assessmentId) continue;
    const instructorEmail =
      SECTIONS.find(
        (section) =>
          section.course === submission.course && section.code === submission.section
      )?.instructor ?? 'instructor@iscp.edu.ph';

    const { error } = await db.from('submissions').upsert(
      {
        assessment_id: assessmentId,
        student_id: userIds[submission.student],
        file_name: submission.file_name,
        file_url: `https://example.com/submissions/${encodeURIComponent(submission.file_name)}`,
        status: submission.status,
        score: submission.score,
        feedback: submission.feedback,
        graded_by: submission.status === 'graded' ? userIds[instructorEmail] : null,
        graded_at: submission.status === 'graded' ? new Date().toISOString() : null,
      },
      { onConflict: 'assessment_id,student_id' }
    );
    if (error) throw new Error(`submission ${submission.student} ${submission.assessment}: ${error.message}`);
    log(`${submission.student} — ${submission.assessment} (${submission.status})`);
  }

  // 7. Announcements ─────────────────────────────────────────────────────────
  console.log('\nAnnouncements');
  for (const announcement of ANNOUNCEMENTS) {
    const { data: found, error: findError } = await db
      .from('announcements')
      .select('id')
      .eq('title', announcement.title)
      .maybeSingle();
    if (findError) throw new Error(`find announcement: ${findError.message}`);

    const payload = {
      title: announcement.title,
      body: announcement.body,
      tag: announcement.tag,
      status: announcement.status,
      author_id: userIds['admin@iscp.edu.ph'],
      published_at: announcement.status === 'published' ? new Date().toISOString() : null,
    };

    if (found?.id) {
      const { error } = await db.from('announcements').update(payload).eq('id', found.id);
      if (error) throw new Error(`update announcement: ${error.message}`);
    } else {
      const { error } = await db.from('announcements').insert(payload);
      if (error) throw new Error(`insert announcement: ${error.message}`);
    }
    log(`${announcement.status} — ${announcement.title}`);
  }

  // 8. Student directory (for the existing-student sign-up demo) ────────────
  console.log('\nStudent directory');
  const { error: directoryError } = await db.from('student_directory').upsert(
    [
      {
        student_no: '2024-00001',
        email: 'student@iscp.edu.ph',
        full_name: 'Juan Dela Cruz',
        program: 'BSIT',
        year_level: '1st Year',
        section: 'BSIT-1A',
        claimed: true,
      },
      {
        student_no: '2024-00099',
        email: 'mark.villanueva@iscp.edu.ph',
        full_name: 'Mark Villanueva',
        program: 'BSIT',
        year_level: '1st Year',
        section: 'BSIT-1A',
        claimed: false,
      },
    ],
    { onConflict: 'student_no' }
  );
  if (directoryError) throw new Error(`student_directory: ${directoryError.message}`);
  log('2 roster records (1 unclaimed)');

  // 9. Invitations ───────────────────────────────────────────────────────────
  console.log('\nInvitations');
  const { error: inviteError } = await db.from('invitations').upsert(
    {
      email: 'new.faculty@iscp.edu.ph',
      full_name: 'Prof. New Faculty',
      role: 'instructor',
      status: 'pending',
      invited_by: userIds['admin@iscp.edu.ph'],
    },
    { onConflict: 'email' }
  );
  if (inviteError) throw new Error(`invitations: ${inviteError.message}`);
  log('new.faculty@iscp.edu.ph');

  console.log(`
Done.

Demo accounts
  Student     student@iscp.edu.ph     / student123
  Instructor  instructor@iscp.edu.ph  / instructor123
  Admin       admin@iscp.edu.ph       / admin123

Unclaimed roster record for the registration demo:
  2024-00099 · mark.villanueva@iscp.edu.ph
`);
}

main().catch((error) => {
  console.error(`\nSeed failed: ${error.message}\n`);
  process.exit(1);
});
