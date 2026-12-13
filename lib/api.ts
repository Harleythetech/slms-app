import type { PostgrestError } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { supabase } from './supabase';
import { describeDueDate } from './grade';
import type {
  Announcement,
  Assessment,
  AssessmentWithSection,
  Course,
  Enrollment,
  EnrollmentWithSection,
  Invitation,
  Profile,
  Role,
  Section,
  SectionWithCourse,
  Submission,
  SubmissionWithAssessment,
  SubmissionWithStudent,
  UserStatus,
} from './types';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function unwrap<T>(data: T | null, error: PostgrestError | null): T {
  if (error) throw new Error(error.message);
  if (data === null) throw new Error('No data returned');
  return data;
}

function rows<T>(data: unknown, error: PostgrestError | null): T[] {
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

const ENROLLMENT_SELECT = `
  *,
  sections!enrollments_section_id_fkey (
    *,
    courses!sections_course_id_fkey (*),
    instructor:profiles!sections_instructor_id_fkey (id, full_name)
  )
`;

const SUBMISSION_SELECT = `
  *,
  assessments!submissions_assessment_id_fkey (
    *,
    sections!assessments_section_id_fkey (
      *,
      courses!sections_course_id_fkey (id, code, title)
    )
  )
`;

const ASSESSMENT_SELECT = `
  *,
  sections!assessments_section_id_fkey (
    *,
    courses!sections_course_id_fkey (id, code, title, color)
  )
`;

// ─── Auth ────────────────────────────────────────────────────────────────────

export async function fetchProfile(userId: string): Promise<Profile> {
  const result = await supabase.from('profiles').select('*').eq('id', userId).single();
  return unwrap(result.data as Profile | null, result.error);
}

/**
 * Load the profile behind the current Supabase session without applying the
 * app's active-status rule. Used by the OAuth callback to explain *why* a user
 * was not admitted (pending vs suspended vs missing).
 */
export async function getCurrentProfile(): Promise<Profile | null> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  try {
    return await fetchProfile(data.user.id);
  } catch {
    return null;
  }
}

export async function signInWithPassword(
  email: string,
  password: string
): Promise<{ profile: Profile; userId: string }> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) throw new Error(error.message);
  if (!data.user) throw new Error('Sign in failed');

  let profile: Profile;
  try {
    profile = await fetchProfile(data.user.id);
  } catch {
    // Auth user exists but the profile trigger has not run yet.
    await supabase.auth.signOut();
    throw new Error('Your profile is missing. Contact the administrator.');
  }

  if (profile.status === 'suspended') {
    await supabase.auth.signOut();
    throw new Error('This account has been suspended. Contact the administrator.');
  }

  if (profile.status === 'pending') {
    await supabase.auth.signOut();
    throw new Error('Your application is still awaiting administrator approval.');
  }

  return { profile, userId: data.user.id };
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message);
}

/** Where Supabase should send the browser after a Google sign-in. */
function oauthRedirectUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}/auth/callback`;
  }
  return 'slms-app://auth/callback';
}

/**
 * Start the Google OAuth flow.
 *
 * On the web the browser is redirected to Google and then back to
 * `/auth/callback`; supabase-js picks the session out of the URL. On native the
 * auth sheet is opened in-app and the returned deep link tokens are exchanged
 * for a session here, so the caller can continue without a page reload.
 */
export async function signInWithGoogle(): Promise<void> {
  const redirectTo = oauthRedirectUrl();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      // Native needs the URL first so it can be opened in an auth session.
      skipBrowserRedirect: Platform.OS !== 'web',
    },
  });

  if (error) throw new Error(error.message);
  if (Platform.OS === 'web') return; // The browser is navigating to Google.

  if (!data.url) throw new Error('Google sign-in could not be started');

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') throw new Error('Google sign-in was cancelled');

  const raw = result.url.includes('#')
    ? result.url.split('#')[1]
    : result.url.split('?')[1] ?? '';
  const params = new URLSearchParams(raw);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');

  if (!accessToken || !refreshToken) {
    const message = params.get('error_description') ?? params.get('error');
    throw new Error(message ?? 'Google did not return a session');
  }

  const { error: sessionError } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  if (sessionError) throw new Error(sessionError.message);
}

/**
 * Reset links open the installed app through its `slms-app://` scheme. A browser
 * cannot follow that scheme, so the web build redirects to its own origin and
 * supabase-js picks the recovery tokens up from the URL hash.
 */
function passwordResetRedirect(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}/auth/forgot-password`;
  }
  return 'slms-app://auth/forgot-password';
}

export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: passwordResetRedirect(),
  });
  if (error) throw new Error(error.message);
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(error.message);
}

export interface StudentDirectoryRecord {
  student_no: string;
  email: string;
  full_name: string;
  program: string | null;
  year_level: string | null;
  section: string | null;
  claimed: boolean;
}

/** Roster lookup used by step 1 of the existing-student flow. */
export async function verifyStudentRecord(
  studentNo: string,
  email: string
): Promise<StudentDirectoryRecord | null> {
  const { data, error } = await supabase.rpc('verify_student_record', {
    p_student_no: studentNo,
    p_email: email,
  });
  if (error) throw new Error(error.message);
  return (data ?? null) as StudentDirectoryRecord | null;
}

export interface ExistingStudentInput {
  studentNo: string;
  email: string;
  password: string;
  fullName: string;
  program?: string | null;
  yearLevel?: string | null;
  section?: string | null;
}

/**
 * Existing-student registration: verify the roster record, create the auth
 * account and (when a session is returned) claim the directory seat.
 */
export async function registerExistingStudent(
  input: ExistingStudentInput
): Promise<{ needsEmailConfirmation: boolean }> {
  const verification = await supabase.rpc('verify_student_record', {
    p_student_no: input.studentNo,
    p_email: input.email,
  });
  if (verification.error) throw new Error(verification.error.message);
  if (!verification.data) {
    throw new Error('No unclaimed student record matches that student number and email.');
  }

  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: {
      data: {
        full_name: input.fullName,
        role: 'student',
        student_no: input.studentNo,
        program: input.program ?? undefined,
        year_level: input.yearLevel ?? undefined,
        section: input.section ?? undefined,
      },
    },
  });
  if (error) throw new Error(error.message);

  if (data.session) {
    const claim = await supabase.rpc('claim_student_record', { p_student_no: input.studentNo });
    if (claim.error) throw new Error(claim.error.message);
    await supabase.auth.signOut();
  }

  return { needsEmailConfirmation: !data.session };
}

export interface ApplicantInput {
  firstName: string;
  middleName?: string;
  lastName: string;
  birthdate?: string;
  phone?: string;
  address?: string;
  strand?: string;
  preferredCourse?: string;
  previousSchool?: string;
  schoolYear?: string;
  documents: Record<string, boolean>;
  email: string;
  password: string;
}

export async function registerApplicant(
  input: ApplicantInput
): Promise<{ needsEmailConfirmation: boolean }> {
  const fullName = [input.firstName, input.middleName, input.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();

  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: {
      data: {
        full_name: fullName,
        role: 'student',
        program: input.preferredCourse ?? undefined,
        year_level: '1st Year',
      },
    },
  });
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error('Could not create the account');

  const application = await supabase.from('applications').insert({
    applicant_id: data.user.id,
    first_name: input.firstName,
    middle_name: input.middleName ?? null,
    last_name: input.lastName,
    birthdate: input.birthdate || null,
    phone: input.phone ?? null,
    address: input.address ?? null,
    strand: input.strand ?? null,
    preferred_course: input.preferredCourse ?? null,
    previous_school: input.previousSchool ?? null,
    school_year: input.schoolYear ?? null,
    documents: input.documents,
  });
  if (application.error) throw new Error(application.error.message);

  if (data.session) await supabase.auth.signOut();

  return { needsEmailConfirmation: !data.session };
}

// ─── Shared reads ────────────────────────────────────────────────────────────

export async function getPublishedAnnouncements(limit = 5): Promise<Announcement[]> {
  const result = await supabase
    .from('announcements')
    .select('*')
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .limit(limit);
  return rows<Announcement>(result.data, result.error);
}

// ─── Notification centre ─────────────────────────────────────────────────────

export type NotificationKind =
  | 'announcement'
  | 'deadline'
  | 'grade'
  | 'submission'
  | 'approval';

export interface NotificationItem {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  /** ISO timestamp used for ordering and the relative label. */
  date: string | null;
}

function newestFirst(a: NotificationItem, b: NotificationItem): number {
  const left = a.date ? Date.parse(a.date) : 0;
  const right = b.date ? Date.parse(b.date) : 0;
  return right - left;
}

/**
 * Build the signed-in user's notification feed from data they can already read:
 * announcements plus role-specific activity (deadlines, grades, submissions,
 * pending approvals). There is no per-item read state yet, so the bell shows a
 * generic indicator.
 */
export async function getNotificationFeed(
  userId: string,
  role: Role
): Promise<NotificationItem[]> {
  const announcements = await getPublishedAnnouncements(10);
  const items: NotificationItem[] = announcements.map((announcement) => ({
    id: `announcement-${announcement.id}`,
    kind: 'announcement',
    title: announcement.title,
    body: announcement.body,
    date: announcement.published_at ?? announcement.created_at,
  }));

  if (role === 'student') {
    const dashboard = await getStudentDashboard(userId);

    // Deadlines are time-sensitive, so they stay in due-date order at the top.
    const deadlines: NotificationItem[] = [];
    for (const assessment of dashboard.upcoming) {
      if (assessment.submission) continue;
      const code = assessment.sections?.courses.code ?? '';
      deadlines.push({
        id: `deadline-${assessment.id}`,
        kind: 'deadline',
        title: assessment.title,
        body: `${code ? `${code} · ` : ''}Due ${describeDueDate(assessment.due_date)}`,
        date: assessment.due_date,
      });
    }

    for (const submission of dashboard.recentGrades) {
      items.push({
        id: `grade-${submission.id}`,
        kind: 'grade',
        title: submission.assessments?.title ?? 'Grade posted',
        body: `Your work was graded${
          submission.score === null ? '' : ` · ${submission.score} pts`
        }`,
        date: submission.graded_at ?? submission.submitted_at,
      });
    }

    return [...deadlines, ...items.sort(newestFirst)];
  } else if (role === 'instructor') {
    const dashboard = await getInstructorDashboard(userId);

    for (const submission of dashboard.recentSubmissions) {
      const studentName = submission.profiles?.full_name ?? 'A student';
      const assessmentTitle = submission.assessments?.title ?? 'an assessment';
      const sectionCode = submission.assessments?.sections?.code;
      items.push({
        id: `submission-${submission.id}`,
        kind: 'submission',
        title: `${studentName} submitted ${assessmentTitle}`,
        body: `${sectionCode ? `${sectionCode} · ` : ''}${
          submission.status === 'graded' ? 'Already graded' : 'Waiting to be graded'
        }`,
        date: submission.submitted_at,
      });
    }

    if (dashboard.pendingCount > 0) {
      items.push({
        id: 'pending-submissions',
        kind: 'submission',
        title: `${dashboard.pendingCount} submission${
          dashboard.pendingCount === 1 ? '' : 's'
        } need grading`,
        body: 'Open Grading to review the queue.',
        date: null,
      });
    }
  } else {
    const dashboard = await getAdminDashboard();
    const pending = dashboard.recentProfiles.filter((profile) => profile.status === 'pending');

    for (const profile of pending) {
      items.push({
        id: `approval-${profile.id}`,
        kind: 'approval',
        title: `${profile.full_name} is awaiting approval`,
        body: profile.email,
        date: profile.created_at,
      });
    }

    if (dashboard.counts.pending > pending.length) {
      items.push({
        id: 'pending-users',
        kind: 'approval',
        title: `${dashboard.counts.pending} account${
          dashboard.counts.pending === 1 ? '' : 's'
        } awaiting approval`,
        body: 'Open User Management to review them.',
        date: null,
      });
    }
  }

  return items.sort(newestFirst);
}

// ─── Student ─────────────────────────────────────────────────────────────────

export async function getStudentEnrollments(
  studentId: string
): Promise<EnrollmentWithSection[]> {
  const result = await supabase
    .from('enrollments')
    .select(ENROLLMENT_SELECT)
    .eq('student_id', studentId)
    .order('created_at', { ascending: true });
  return rows<EnrollmentWithSection>(result.data, result.error);
}

export async function getStudentGrades(studentId: string): Promise<{
  enrollments: EnrollmentWithSection[];
  submissions: SubmissionWithAssessment[];
  assessments: Assessment[];
}> {
  const enrollments = await getStudentEnrollments(studentId);
  const sectionIds = enrollments.map((enrollment) => enrollment.section_id);

  const [submissions, assessments] = await Promise.all([
    supabase
      .from('submissions')
      .select(SUBMISSION_SELECT)
      .eq('student_id', studentId)
      .order('submitted_at', { ascending: false }),
    sectionIds.length
      ? supabase.from('assessments').select('*').in('section_id', sectionIds).order('due_date')
      : Promise.resolve({ data: [], error: null }),
  ]);

  return {
    enrollments,
    submissions: rows<SubmissionWithAssessment>(submissions.data, submissions.error),
    assessments: rows<Assessment>(assessments.data, assessments.error),
  };
}

export interface StudentDashboardData {
  enrollments: EnrollmentWithSection[];
  recentGrades: SubmissionWithAssessment[];
  upcoming: Array<AssessmentWithSection & { submission: Submission | null }>;
  announcements: Announcement[];
}

export async function getStudentDashboard(studentId: string): Promise<StudentDashboardData> {
  const enrollments = await getStudentEnrollments(studentId);
  const sectionIds = enrollments
    .map((enrollment) => enrollment.section_id)
    .filter(Boolean) as string[];

  const [recent, announcements, assessments] = await Promise.all([
    supabase
      .from('submissions')
      .select(SUBMISSION_SELECT)
      .eq('student_id', studentId)
      .eq('status', 'graded')
      .order('graded_at', { ascending: false })
      .limit(4),
    getPublishedAnnouncements(3),
    sectionIds.length
      ? supabase
          .from('assessments')
          .select(ASSESSMENT_SELECT)
          .in('section_id', sectionIds)
          .order('due_date', { ascending: true })
          .limit(12)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const assessmentRows = rows<AssessmentWithSection>(assessments.data, assessments.error);
  const assessmentIds = assessmentRows.map((assessment) => assessment.id);

  const mySubmissions = assessmentIds.length
    ? await supabase
        .from('submissions')
        .select('*')
        .eq('student_id', studentId)
        .in('assessment_id', assessmentIds)
    : { data: [], error: null };

  const submissionRows = rows<Submission>(mySubmissions.data, mySubmissions.error);
  const byAssessment = new Map(
    submissionRows.map((submission) => [submission.assessment_id, submission])
  );

  const now = Date.now();
  const upcoming = assessmentRows
    .filter((assessment) => assessment.due_date && new Date(assessment.due_date).getTime() >= now)
    .slice(0, 4)
    .map((assessment) => ({ ...assessment, submission: byAssessment.get(assessment.id) ?? null }));

  return {
    enrollments,
    recentGrades: rows<SubmissionWithAssessment>(recent.data, recent.error),
    upcoming,
    announcements,
  };
}

export interface StudentCourseDetail {
  course: Course;
  section: SectionWithCourse | null;
  progress: number;
  finalGrade: string | null;
  assessments: Assessment[];
  submissions: Submission[];
}

export async function getStudentCourseDetail(
  studentId: string,
  courseCode: string
): Promise<StudentCourseDetail> {
  const courseResult = await supabase
    .from('courses')
    .select('*')
    .eq('code', courseCode)
    .maybeSingle();
  if (courseResult.error) throw new Error(courseResult.error.message);
  if (!courseResult.data) throw new Error(`Course ${courseCode} was not found`);

  const course = courseResult.data as Course;

  // Fetch the student's enrollments and match the course client-side. Filtering
  // on an embedded `sections.course_id` is fragile in PostgREST when a student
  // has several sections, so keep the query simple.
  const enrollmentResult = await supabase
    .from('enrollments')
    .select(ENROLLMENT_SELECT)
    .eq('student_id', studentId);
  if (enrollmentResult.error) throw new Error(enrollmentResult.error.message);

  const enrollment =
    rows<EnrollmentWithSection>(enrollmentResult.data, null).find(
      (row) => row.sections?.course_id === course.id
    ) ?? null;
  const section = enrollment?.sections ?? null;

  if (!section) {
    return {
      course,
      section: null,
      progress: 0,
      finalGrade: null,
      assessments: [],
      submissions: [],
    };
  }

  const [assessments, submissions] = await Promise.all([
    supabase
      .from('assessments')
      .select('*')
      .eq('section_id', section.id)
      .order('due_date', { ascending: true }),
    supabase.from('submissions').select('*').eq('student_id', studentId),
  ]);

  const assessmentRows = rows<Assessment>(assessments.data, assessments.error);
  const assessmentIds = new Set(assessmentRows.map((assessment) => assessment.id));

  return {
    course,
    section,
    progress: enrollment?.progress ?? 0,
    finalGrade: enrollment?.final_grade ?? null,
    assessments: assessmentRows,
    submissions: rows<Submission>(submissions.data, submissions.error).filter((submission) =>
      assessmentIds.has(submission.assessment_id)
    ),
  };
}

// ─── Instructor ──────────────────────────────────────────────────────────────

export interface InstructorSection extends SectionWithCourse {
  enrollments: Array<Pick<EnrollmentWithSection, 'id' | 'student_id' | 'final_grade'>>;
}

export async function getInstructorSections(
  instructorId: string
): Promise<InstructorSection[]> {
  const result = await supabase
    .from('sections')
    .select(
      `*,
       courses!sections_course_id_fkey (*),
       instructor:profiles!sections_instructor_id_fkey (id, full_name),
       enrollments!enrollments_section_id_fkey (id, student_id, final_grade)`
    )
    .eq('instructor_id', instructorId)
    .order('code', { ascending: true });

  return rows<InstructorSection>(result.data, result.error);
}

export interface InstructorDashboardData {
  sections: InstructorSection[];
  pendingCount: number;
  recentSubmissions: SubmissionWithStudent[];
  announcements: Announcement[];
}

export async function getInstructorDashboard(
  instructorId: string
): Promise<InstructorDashboardData> {
  const sections = await getInstructorSections(instructorId);
  const sectionIds = sections.map((section) => section.id);

  const assessments = sectionIds.length
    ? await supabase.from('assessments').select('id').in('section_id', sectionIds)
    : { data: [], error: null };

  const assessmentIds = rows<Pick<Assessment, 'id'>>(
    assessments.data,
    assessments.error
  ).map((assessment) => assessment.id);

  const [pending, recent, announcements] = await Promise.all([
    assessmentIds.length
      ? supabase
          .from('submissions')
          .select('id', { count: 'exact', head: true })
          .in('assessment_id', assessmentIds)
          .eq('status', 'pending')
      : Promise.resolve({ count: 0, error: null }),
    assessmentIds.length
      ? supabase
          .from('submissions')
          .select(
            `*,
             profiles!submissions_student_id_fkey (id, full_name, student_no, initials, section),
             assessments!submissions_assessment_id_fkey (
               id, title,
               sections!assessments_section_id_fkey (
                 id, code,
                 courses!sections_course_id_fkey (code)
               )
             )`
          )
          .in('assessment_id', assessmentIds)
          .order('submitted_at', { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [], error: null }),
    getPublishedAnnouncements(3),
  ]);

  return {
    sections,
    pendingCount: pending.count ?? 0,
    recentSubmissions: rows<SubmissionWithStudent>(recent.data, recent.error),
    announcements,
  };
}

export interface InstructorSectionDetail {
  section: SectionWithCourse;
  roster: Array<{
    enrollment: Pick<EnrollmentWithSection, 'id' | 'student_id' | 'final_grade' | 'progress'>;
    student: Pick<Profile, 'id' | 'full_name' | 'student_no' | 'initials' | 'section'> | null;
  }>;
  assessments: Array<Assessment & { submissionCount: number; gradedCount: number }>;
}

export async function getInstructorSectionDetail(
  instructorId: string,
  sectionCode: string
): Promise<InstructorSectionDetail> {
  const sectionResult = await supabase
    .from('sections')
    .select(
      `*,
       courses!sections_course_id_fkey (*),
       instructor:profiles!sections_instructor_id_fkey (id, full_name)`
    )
    .eq('code', sectionCode)
    .eq('instructor_id', instructorId)
    .limit(1)
    .maybeSingle();

  if (sectionResult.error) throw new Error(sectionResult.error.message);
  if (!sectionResult.data) throw new Error(`Section ${sectionCode} was not found`);

  const section = sectionResult.data as SectionWithCourse;

  const [enrollments, assessments] = await Promise.all([
    supabase
      .from('enrollments')
      .select(
        `*,
         student:profiles!enrollments_student_id_fkey (id, full_name, student_no, initials, section)`
      )
      .eq('section_id', section.id)
      .order('created_at', { ascending: true }),
    supabase.from('assessments').select('*').eq('section_id', section.id).order('due_date'),
  ]);

  const assessmentRows = rows<Assessment>(assessments.data, assessments.error);
  const assessmentIds = assessmentRows.map((assessment) => assessment.id);

  const submissions = assessmentIds.length
    ? await supabase
        .from('submissions')
        .select('assessment_id, status')
        .in('assessment_id', assessmentIds)
    : { data: [], error: null };

  const submissionRows = rows<Pick<Submission, 'assessment_id' | 'status'>>(
    submissions.data,
    submissions.error
  );

  // `enrollments` is selected as `*, student:profiles!… (…)`, so each row is a
  // flat enrollment with a nested `student`. Group it into the roster shape the
  // section page expects — reading `row.enrollment` directly would be
  // undefined and crash on `final_grade`.
  type RosterRow = Enrollment & {
    student: Pick<Profile, 'id' | 'full_name' | 'student_no' | 'initials' | 'section'> | null;
  };
  const enrollmentRows = rows<RosterRow>(enrollments.data, enrollments.error);

  return {
    section,
    roster: enrollmentRows.map((row) => ({
      enrollment: {
        id: row.id,
        student_id: row.student_id,
        final_grade: row.final_grade ?? null,
        progress: row.progress ?? 0,
      },
      student: row.student ?? null,
    })),
    assessments: assessmentRows.map((assessment) => ({
      ...assessment,
      submissionCount: submissionRows.filter((row) => row.assessment_id === assessment.id).length,
      gradedCount: submissionRows.filter(
        (row) => row.assessment_id === assessment.id && row.status === 'graded'
      ).length,
    })),
  };
}

export interface GradingAssessment extends AssessmentWithSection {
  submissions: Array<Pick<Submission, 'id' | 'status' | 'student_id'>>;
}

export async function getInstructorGradingOverview(
  instructorId: string
): Promise<
  Array<
    SectionWithCourse & {
      assessments: GradingAssessment[];
      enrollments: Array<Pick<Enrollment, 'id' | 'student_id' | 'final_grade'>>;
    }
  >
> {
  const result = await supabase
    .from('sections')
    .select(
      `*,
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
       )`
    )
    .eq('instructor_id', instructorId)
    .order('code', { ascending: true });

  return rows(result.data, result.error);
}

export interface AssessmentDetail {
  assessment: Assessment;
  section: SectionWithCourse;
  submissions: SubmissionWithStudent[];
  enrolledCount: number;
}

export async function getAssessmentDetail(assessmentId: string): Promise<AssessmentDetail> {
  const result = await supabase
    .from('assessments')
    .select(
      `*,
       sections!assessments_section_id_fkey (
         *,
         courses!sections_course_id_fkey (*),
         instructor:profiles!sections_instructor_id_fkey (id, full_name),
         enrollments!enrollments_section_id_fkey (student_id)
       ),
       submissions!submissions_assessment_id_fkey (
         *,
         profiles!submissions_student_id_fkey (id, full_name, student_no, initials, section)
       )`
    )
    .eq('id', assessmentId)
    .maybeSingle();

  if (result.error) throw new Error(result.error.message);
  if (!result.data) throw new Error('Assessment not found');

  const row = result.data as Assessment & {
    sections: SectionWithCourse & { enrollments: Array<{ student_id: string }> };
    submissions: SubmissionWithStudent[];
  };

  return {
    assessment: row,
    section: row.sections,
    submissions: row.submissions ?? [],
    enrolledCount: row.sections.enrollments?.length ?? 0,
  };
}

export interface SubmissionDetail {
  submission: Submission;
  assessment: Assessment;
  section: SectionWithCourse;
  student: Profile;
}

export async function getSubmissionDetail(submissionId: string): Promise<SubmissionDetail> {
  const result = await supabase
    .from('submissions')
    .select(
      `*,
       assessments!submissions_assessment_id_fkey (
         *,
         sections!assessments_section_id_fkey (
           *,
           courses!sections_course_id_fkey (*),
           instructor:profiles!sections_instructor_id_fkey (id, full_name)
         )
       ),
       profiles!submissions_student_id_fkey (*)`
    )
    .eq('id', submissionId)
    .maybeSingle();

  if (result.error) throw new Error(result.error.message);
  if (!result.data) throw new Error('Submission not found');

  const row = result.data as Submission & {
    assessments: Assessment & { sections: SectionWithCourse };
    profiles: Profile;
  };

  return {
    submission: row,
    assessment: row.assessments,
    section: row.assessments.sections,
    student: row.profiles,
  };
}

export interface GradeInput {
  submissionId: string;
  score: number;
  feedback: string;
  gradedBy: string;
}

export async function gradeSubmission(input: GradeInput): Promise<void> {
  const { error } = await supabase
    .from('submissions')
    .update({
      score: input.score,
      feedback: input.feedback.trim() || null,
      status: 'graded',
      graded_by: input.gradedBy,
      graded_at: new Date().toISOString(),
    })
    .eq('id', input.submissionId);

  if (error) throw new Error(error.message);
}

// ─── Admin ───────────────────────────────────────────────────────────────────

export interface AdminCounts {
  users: number;
  students: number;
  instructors: number;
  pending: number;
  courses: number;
  active_courses: number;
  archived_courses: number;
  enrolled: number;
}

export interface AdminCourse extends Course {
  instructor: Pick<Profile, 'id' | 'full_name'> | null;
  sections: Array<{ id: string }>;
}

export interface AdminDashboardData {
  counts: AdminCounts;
  recentProfiles: Profile[];
  courses: AdminCourse[];
  announcements: Announcement[];
}

export async function getAdminDashboard(): Promise<AdminDashboardData> {
  const [counts, profiles, courses, announcements] = await Promise.all([
    supabase.rpc('admin_dashboard_counts'),
    supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(5),
    supabase
      .from('courses')
      .select('*, instructor:profiles!courses_instructor_id_fkey (id, full_name), sections!sections_course_id_fkey (id)')
      .order('code'),
    supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(5),
  ]);

  if (counts.error) throw new Error(counts.error.message);

  return {
    counts: (counts.data ?? {}) as AdminCounts,
    recentProfiles: rows<Profile>(profiles.data, profiles.error),
    courses: rows<AdminCourse>(courses.data, courses.error),
    announcements: rows<Announcement>(announcements.data, announcements.error),
  };
}

export async function getAdminUsers(search = ''): Promise<Profile[]> {
  let query = supabase.from('profiles').select('*').order('full_name');
  // PostgREST's `or` filter uses commas/parentheses as syntax, so strip them
  // from the search text before interpolating.
  const term = search.trim().replace(/[,()]/g, ' ');
  if (term) {
    query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,student_no.ilike.%${term}%`);
  }
  const result = await query.limit(200);
  return rows<Profile>(result.data, result.error);
}

export async function setUserStatus(userId: string, status: UserStatus): Promise<void> {
  const { error } = await supabase.rpc('admin_set_user_status', {
    target_id: userId,
    new_status: status,
  });
  if (error) throw new Error(error.message);
}

export async function getAdminCourses(): Promise<AdminCourse[]> {
  const result = await supabase
    .from('courses')
    .select('*, instructor:profiles!courses_instructor_id_fkey (id, full_name), sections!sections_course_id_fkey (id)')
    .order('code');
  return rows<AdminCourse>(result.data, result.error);
}

export interface CreateCourseInput {
  code: string;
  title: string;
  description?: string;
  units: number;
  color: string;
  instructorId?: string | null;
}

export async function createCourse(input: CreateCourseInput): Promise<Course> {
  const result = await supabase
    .from('courses')
    .insert({
      code: input.code.trim().toUpperCase(),
      title: input.title.trim(),
      description: input.description?.trim() || null,
      units: input.units,
      color: input.color,
      instructor_id: input.instructorId || null,
      status: 'active',
    })
    .select('*')
    .single();
  return unwrap(result.data as Course | null, result.error);
}

export async function setCourseStatus(
  courseId: string,
  status: 'active' | 'archived'
): Promise<void> {
  const { error } = await supabase.from('courses').update({ status }).eq('id', courseId);
  if (error) throw new Error(error.message);
}

export async function getInstructors(): Promise<Array<Pick<Profile, 'id' | 'full_name'>>> {
  const result = await supabase
    .from('profiles')
    .select('id, full_name')
    .eq('role', 'instructor')
    .eq('status', 'active')
    .order('full_name');
  return rows(result.data, result.error);
}

export async function getAdminAnnouncements(): Promise<Announcement[]> {
  const result = await supabase
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false });
  return rows<Announcement>(result.data, result.error);
}

export interface CreateAnnouncementInput {
  title: string;
  body: string;
  tag: string;
  status: 'draft' | 'published';
  authorId: string;
}

export async function createAnnouncement(input: CreateAnnouncementInput): Promise<void> {
  const { error } = await supabase.from('announcements').insert({
    title: input.title.trim(),
    body: input.body.trim(),
    tag: input.tag.trim() || 'General',
    status: input.status,
    author_id: input.authorId,
    published_at: input.status === 'published' ? new Date().toISOString() : null,
  });
  if (error) throw new Error(error.message);
}

export async function setAnnouncementStatus(
  announcementId: string,
  status: 'draft' | 'published'
): Promise<void> {
  const { error } = await supabase
    .from('announcements')
    .update({
      status,
      published_at: status === 'published' ? new Date().toISOString() : null,
    })
    .eq('id', announcementId);
  if (error) throw new Error(error.message);
}

export async function inviteUser(input: {
  email: string;
  fullName: string;
  role: Role;
  invitedBy: string;
}): Promise<Invitation> {
  const result = await supabase
    .from('invitations')
    .insert({
      email: input.email.trim().toLowerCase(),
      full_name: input.fullName.trim() || null,
      role: input.role,
      invited_by: input.invitedBy,
    })
    .select('*')
    .single();
  return unwrap(result.data as Invitation | null, result.error);
}

export async function getInvitations(): Promise<Invitation[]> {
  const result = await supabase
    .from('invitations')
    .select('*')
    .order('created_at', { ascending: false });
  return rows<Invitation>(result.data, result.error);
}
