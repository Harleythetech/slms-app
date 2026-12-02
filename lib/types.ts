// ─── Domain types ────────────────────────────────────────────────────────────
// Hand-written mirror of supabase/migrations/0001_init.sql. Keep this file in
// sync when the schema changes.

export type Role = 'student' | 'instructor' | 'admin';
export type UserStatus = 'active' | 'pending' | 'suspended';
export type CourseStatus = 'active' | 'archived';
export type EnrollmentStatus = 'enrolled' | 'dropped' | 'completed';
export type AssessmentType =
  | 'quiz'
  | 'lab'
  | 'exam'
  | 'activity'
  | 'recitation'
  | 'performance'
  | 'service';
export type SubmissionStatus = 'pending' | 'graded' | 'late';
export type AnnouncementStatus = 'draft' | 'published';
export type ApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  initials: string;
  role: Role;
  status: UserStatus;
  student_no: string | null;
  program: string | null;
  year_level: string | null;
  section: string | null;
  department: string | null;
  phone: string | null;
  address: string | null;
  birthdate: string | null;
  gender: string | null;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  description: string | null;
  units: number;
  status: CourseStatus;
  color: string;
  instructor_id: string | null;
  created_at: string;
}

export interface Section {
  id: string;
  course_id: string;
  code: string;
  room: string | null;
  schedule: string | null;
  semester: string;
  academic_year: string;
  instructor_id: string | null;
  created_at: string;
}

export interface Enrollment {
  id: string;
  student_id: string;
  section_id: string;
  status: EnrollmentStatus;
  progress: number;
  final_grade: string | null;
  created_at: string;
}

export interface RubricItem {
  criterion: string;
  maxPoints: number;
  description: string;
}

export interface Assessment {
  id: string;
  section_id: string;
  title: string;
  type: AssessmentType;
  max_score: number;
  due_date: string | null;
  instructions: string | null;
  rubric: RubricItem[];
  created_at: string;
}

export interface Submission {
  id: string;
  assessment_id: string;
  student_id: string;
  submitted_at: string;
  file_name: string | null;
  file_url: string | null;
  status: SubmissionStatus;
  score: number | null;
  feedback: string | null;
  graded_by: string | null;
  graded_at: string | null;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  tag: string;
  author_id: string | null;
  status: AnnouncementStatus;
  published_at: string | null;
  created_at: string;
}

export interface Invitation {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  status: string;
  invited_by: string | null;
  created_at: string;
}

// ─── Joined / view-model shapes ──────────────────────────────────────────────

export interface SectionWithCourse extends Section {
  courses: Course;
  instructor: Pick<Profile, 'id' | 'full_name'> | null;
}

export interface EnrollmentWithSection extends Enrollment {
  sections: SectionWithCourse | null;
}

export interface SubmissionWithAssessment extends Submission {
  assessments:
    | (Assessment & {
        sections:
          | (Section & {
              courses: Pick<Course, 'code' | 'title'>;
            })
          | null;
      })
    | null;
}

export interface AssessmentWithSection extends Assessment {
  sections:
    | (Section & {
        courses: Pick<Course, 'id' | 'code' | 'title' | 'color'>;
      })
    | null;
}

export interface SubmissionWithStudent extends Submission {
  profiles:
    | (Pick<Profile, 'id' | 'full_name' | 'student_no' | 'initials'> & {
        section: string | null;
      })
    | null;
  assessments?:
    | (Pick<Assessment, 'id' | 'title'> & {
        sections?:
          | (Pick<Section, 'id' | 'code'> & {
              courses?: Pick<Course, 'code'> | null;
            })
          | null;
      })
    | null;
}

// ─── Auth session exposed by AuthContext ────────────────────────────────────

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  initials: string;
  status: UserStatus;
  studentNo: string | null;
  program: string | null;
  yearLevel: string | null;
  section: string | null;
  department: string | null;
  phone: string | null;
  address: string | null;
  birthdate: string | null;
  gender: string | null;
  /** Where this role's portal lives. */
  homePath: string;
}

export type { Profile as ProfileRow };
