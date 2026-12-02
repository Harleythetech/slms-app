#!/usr/bin/env node
/**
 * Read-only-by-default smoke test for a configured SLMS Supabase project.
 *
 *   npm run smoke            # read + RLS checks
 *   SMOKE_WRITE=1 npm run smoke   # also grades a submission and approves a user
 *
 * Local usage:
 *   supabase start
 *   SUPABASE_URL=http://127.0.0.1:56321 \
 *   SUPABASE_ANON_KEY=<anon key> \
 *   SMOKE_WRITE=1 node scripts/smoke.mjs
 *
 * The write checks are opt-in because they mutate demo data.
 */

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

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
const anon = process.env.SUPABASE_ANON_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const write = process.env.SMOKE_WRITE === '1';

if (!url || !anon || url.includes('your-project')) {
  console.error('\nSet SUPABASE_URL and SUPABASE_ANON_KEY (or an EXPO_PUBLIC_ URL/key).\n');
  process.exit(1);
}

const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
}

function client() {
  return createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const db = client();

// ── Student ────────────────────────────────────────────────────────────────
const student = client();
const { data: sLogin, error: sErr } = await student.auth.signInWithPassword({
  email: 'student@iscp.edu.ph',
  password: 'student123',
});
check('student sign-in', !sErr && !!sLogin.user, sErr?.message);
const studentId = sLogin.user.id;

const { data: ownProfile } = await student
  .from('profiles')
  .select('*')
  .eq('id', studentId)
  .single();
check('student reads own profile', ownProfile?.student_no === '2024-00001', ownProfile?.full_name);

const { data: otherProfile } = await student
  .from('profiles')
  .select('*')
  .eq('email', 'ana.lim@iscp.edu.ph');
check('student cannot read another student profile', (otherProfile ?? []).length === 0);

const { data: enrollments, error: eErr } = await student.from('enrollments').select(`
  *,
  sections!enrollments_section_id_fkey (
    *,
    courses!sections_course_id_fkey (*),
    instructor:profiles!sections_instructor_id_fkey (id, full_name)
  )
`);
check('student reads 5 enrollments', !eErr && enrollments.length === 5, `${enrollments?.length} rows`);
check(
  'instructor names resolve for students',
  enrollments.every((row) => row.sections?.instructor?.full_name),
  enrollments[0]?.sections?.instructor?.full_name
);

const { data: assessments } = await student.from('assessments').select('*');
check(
  'student sees only enrolled-section assessments',
  assessments.length === 6,
  `${assessments?.length}`
);

const { data: mySubs } = await student.from('submissions').select('*');
check('student sees only own submissions', mySubs?.length === 3, `${mySubs?.length}`);

const pending = mySubs.find((s) => s.status === 'pending');
const { error: gradeErr } = await student
  .from('submissions')
  .update({ score: 50, status: 'graded' })
  .eq('id', pending.id);
check('student cannot write grading fields (trigger)', !!gradeErr, gradeErr?.message);

const { data: adminOnly } = await student.from('invitations').select('*');
check('student cannot read invitations', (adminOnly ?? []).length === 0);

// ── Instructor ─────────────────────────────────────────────────────────────
const instructor = client();
const { data: iLogin, error: iErr } = await instructor.auth.signInWithPassword({
  email: 'instructor@iscp.edu.ph',
  password: 'instructor123',
});
check('instructor sign-in', !iErr && !!iLogin.user, iErr?.message);

const { data: sections } = await instructor
  .from('sections')
  .select('*')
  .eq('instructor_id', iLogin.user.id);
check('instructor reads own sections', sections?.length === 3, `${sections?.length} sections`);

const { data: details, error: dErr } = await instructor
  .from('assessments')
  .select(`
    *,
    sections!assessments_section_id_fkey (
      *,
      courses!sections_course_id_fkey (*),
      instructor:profiles!sections_instructor_id_fkey (id, full_name)
    ),
    submissions!submissions_assessment_id_fkey (
      *,
      profiles!submissions_student_id_fkey (id, full_name, student_no, initials, section)
    )
  `)
  .eq('title', 'Lab Exercise 3 — CRUD Application');
// Both sections own an assessment with this title; pick BSIT-1A client-side
// (PostgREST does not filter parent rows on a non-inner embedded column).
const detail = (details ?? []).find((row) => row.sections?.code === 'BSIT-1A');
check('instructor reads assessment + submissions', !dErr && !!detail, dErr?.message);
check(
  'submission student profiles resolve',
  !!detail?.submissions?.[0]?.profiles?.full_name,
  detail?.submissions?.[0]?.profiles?.full_name
);

const anaSubmission = detail.submissions.find((s) => s.profiles?.full_name === 'Ana Lim');

// The grading overview nests assessments under sections and a section/course
// again under each assessment — the most complex select in the app.
const { data: grading, error: gradingErr } = await instructor
  .from('sections')
  .select(`
    *,
    courses!sections_course_id_fkey (*),
    instructor:profiles!sections_instructor_id_fkey (id, full_name),
    enrollments!enrollments_section_id_fkey (id, student_id, final_grade),
    assessments!assessments_section_id_fkey (
      *,
      sections!assessments_section_id_fkey (
        *,
        courses!sections_course_id_fkey (id, code, title, color)
      ),
      submissions!submissions_assessment_id_fkey (id, status, student_id)
    )
  `)
  .eq('instructor_id', iLogin.user.id);
check(
  'grading overview query',
  !gradingErr && grading?.length === 3 && grading.some((row) => row.assessments?.length),
  gradingErr?.message
);

const { data: sectionRow } = await instructor
  .from('sections')
  .select(
    `*, courses!sections_course_id_fkey (*), instructor:profiles!sections_instructor_id_fkey (id, full_name)`
  )
  .eq('code', 'BSIT-1A')
  .eq('instructor_id', iLogin.user.id)
  .limit(1)
  .maybeSingle();

const { data: roster, error: rosterErr } = await instructor
  .from('enrollments')
  .select(
    `*, student:profiles!enrollments_student_id_fkey (id, full_name, student_no, initials, section)`
  )
  .eq('section_id', sectionRow.id);
check(
  'section roster query',
  !rosterErr && roster?.length === 3 && roster.every((row) => row.student?.full_name),
  rosterErr?.message
);

const { data: submissionDetail, error: subDetailErr } = await instructor
  .from('submissions')
  .select(`
    *,
    assessments!submissions_assessment_id_fkey (
      *,
      sections!assessments_section_id_fkey (
        *,
        courses!sections_course_id_fkey (*),
        instructor:profiles!sections_instructor_id_fkey (id, full_name)
      )
    ),
    profiles!submissions_student_id_fkey (*)
  `)
  .eq('id', anaSubmission.id)
  .maybeSingle();
check(
  'submission detail query',
  !subDetailErr && !!submissionDetail?.profiles?.full_name,
  subDetailErr?.message
);

if (write) {
  const { error: gErr } = await instructor
    .from('submissions')
    .update({
      score: 42,
      feedback: 'Smoke test feedback',
      status: 'graded',
      graded_by: iLogin.user.id,
      graded_at: new Date().toISOString(),
    })
    .eq('id', anaSubmission.id);
  check('instructor grades a submission', !gErr, gErr?.message);
}

// ── Student dashboard query shapes ─────────────────────────────────────────
const { data: dashboardAssessments, error: daErr } = await student
  .from('assessments')
  .select(
    `*, sections!assessments_section_id_fkey (*, courses!sections_course_id_fkey (id, code, title, color))`
  )
  .in(
    'section_id',
    enrollments.map((row) => row.section_id)
  );
check('student dashboard assessment query', !daErr && dashboardAssessments.length === 6, daErr?.message);

const { data: recentGrades, error: rgErr } = await student
  .from('submissions')
  .select(
    `*, assessments!submissions_assessment_id_fkey (*, sections!assessments_section_id_fkey (*, courses!sections_course_id_fkey (id, code, title)))`
  )
  .eq('student_id', studentId)
  .eq('status', 'graded')
  .limit(4);
check('student recent grades query', !rgErr && recentGrades.length > 0, rgErr?.message);

// ── Admin ──────────────────────────────────────────────────────────────────
const admin = client();
const { data: aLogin, error: aErr } = await admin.auth.signInWithPassword({
  email: 'admin@iscp.edu.ph',
  password: 'admin123',
});
check('admin sign-in', !aErr && !!aLogin.user, aErr?.message);

const { data: counts, error: cErr } = await admin.rpc('admin_dashboard_counts');
check(
  'admin dashboard counts',
  !cErr && counts.users >= 9 && counts.students >= 4 && counts.instructors === 4,
  JSON.stringify(counts)
);

const { data: users, error: uErr } = await admin.from('profiles').select('*').order('full_name');
check('admin reads all users', !uErr && users.length >= 9, `${users?.length}`);

const { data: adminCourses, error: acErr } = await admin
  .from('courses')
  .select(
    '*, instructor:profiles!courses_instructor_id_fkey (id, full_name), sections!sections_course_id_fkey (id)'
  )
  .order('code');
check(
  'admin course list query',
  !acErr && adminCourses?.length === 7 && adminCourses.some((row) => row.sections?.length),
  acErr?.message
);

const searchTerm = 'ana';
const { data: searched, error: seErr } = await admin
  .from('profiles')
  .select('*')
  .or(
    `full_name.ilike.%${searchTerm}%,email.ilike.%${searchTerm}%,student_no.ilike.%${searchTerm}%`
  );
check(
  'admin user search query',
  !seErr && searched?.some((row) => row.email.startsWith('ana')),
  seErr?.message
);

if (write) {
  const pedro = users.find((u) => u.email === 'pedro.reyes@iscp.edu.ph');
  const { error: approveErr } = await admin.rpc('admin_set_user_status', {
    target_id: pedro.id,
    new_status: 'active',
  });
  check('admin approves pending user', !approveErr, approveErr?.message);
}

// ── Registration roster ────────────────────────────────────────────────────
const { data: rosterRecord, error: rrErr } = await db.rpc('verify_student_record', {
  p_student_no: '2024-00099',
  p_email: 'mark.villanueva@iscp.edu.ph',
});
check(
  'roster verification RPC',
  !rrErr && (rosterRecord === null || rosterRecord?.full_name === 'Mark Villanueva'),
  rosterRecord?.full_name ?? 'already claimed (expected after the registration demo)'
);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
