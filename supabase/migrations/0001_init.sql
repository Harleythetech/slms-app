-- ============================================================================
-- SLMS — Student Learning Management System
-- Migration 0001: schema, helpers, triggers and row level security
-- Apply with:  supabase db push   (or paste into the SQL editor)
-- ============================================================================

create extension if not exists pgcrypto;

-- ─── Enums ───────────────────────────────────────────────────────────────────

create type public.user_role         as enum ('student', 'instructor', 'admin');
create type public.user_status       as enum ('active', 'pending', 'suspended');
create type public.course_status     as enum ('active', 'archived');
create type public.enrollment_status as enum ('enrolled', 'dropped', 'completed');
create type public.assessment_type   as enum ('quiz', 'lab', 'exam', 'activity', 'recitation', 'performance', 'service');
create type public.submission_status as enum ('pending', 'graded', 'late');
create type public.announcement_status as enum ('draft', 'published');
create type public.application_status  as enum ('pending', 'approved', 'rejected');

-- ─── Helpers ─────────────────────────────────────────────────────────────────

-- Two-letter initials from a display name ("Juan Dela Cruz" -> "JC").
create or replace function public.compute_initials(p_name text)
returns text
language sql
immutable
as $$
  select upper(
    case
      when position(' ' in trim(p_name)) = 0 then left(trim(p_name), 2)
      else left(trim(p_name), 1) || left(regexp_replace(trim(p_name), '.*\s', ''), 1)
    end
  );
$$;

-- ─── profiles ────────────────────────────────────────────────────────────────

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null unique,
  full_name  text not null,
  initials   text not null default '',
  role       public.user_role not null default 'student',
  status     public.user_status not null default 'pending',
  student_no text unique,
  program    text,
  year_level text,
  section    text,
  department text,
  phone      text,
  address    text,
  birthdate  date,
  gender     text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_role_idx   on public.profiles (role);
create index profiles_status_idx on public.profiles (status);

-- Role of the signed-in user. SECURITY DEFINER so RLS policies can read
-- profiles without recursively triggering profiles' own policies. Defined
-- after the table because the SQL body is validated at creation time.
create or replace function public.current_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false);
$$;

-- Keep updated_at fresh.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Create a profile for every new auth user. Every self-service sign-up lands in
-- "pending" as a student; role and status are NEVER taken from user-supplied
-- metadata (that would let anyone sign up as an administrator). Only the
-- service role / admin RPCs can elevate an account afterwards.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  insert into public.profiles (
    id, email, full_name, initials, role, status,
    student_no, program, year_level, section, department, phone, address
  )
  values (
    new.id,
    coalesce(new.email, ''),
    v_name,
    public.compute_initials(v_name),
    'student',
    'pending',
    -- Student number is NOT taken from sign-up metadata; it is assigned by
    -- claim_student_record() only after the roster email is verified.
    null,
    nullif(new.raw_user_meta_data ->> 'program', ''),
    nullif(new.raw_user_meta_data ->> 'year_level', ''),
    nullif(new.raw_user_meta_data ->> 'section', ''),
    nullif(new.raw_user_meta_data ->> 'department', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'address', '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (id = auth.uid());

-- Everyone signed in can resolve staff names (students need instructor names on
-- their course pages). This only exposes instructor/admin rows, never peers.
create policy "profiles_select_staff"
  on public.profiles for select
  using (auth.role() = 'authenticated' and role in ('instructor', 'admin'));

create policy "profiles_select_admin"
  on public.profiles for select
  using (public.is_admin());

create policy "profiles_update_own"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- Column-level guard: a user can edit contact details but never their own
-- role, status, student number or email. Admins use RPCs below.
revoke update on public.profiles from authenticated, anon;
grant update (full_name, initials, phone, address, birthdate, gender)
  on public.profiles to authenticated;

-- ─── courses / sections ──────────────────────────────────────────────────────

create table public.courses (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  title         text not null,
  description   text,
  units         integer not null default 3 check (units between 0 and 12),
  status        public.course_status not null default 'active',
  color         text not null default '#1d4ed8',
  instructor_id uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now()
);

create table public.sections (
  id            uuid primary key default gen_random_uuid(),
  course_id     uuid not null references public.courses (id) on delete cascade,
  code          text not null,
  room          text,
  schedule      text,
  semester      text not null default '1st Semester',
  academic_year text not null default 'AY 2024-2025',
  instructor_id uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (course_id, code, semester, academic_year)
);

create index sections_instructor_idx on public.sections (instructor_id);

alter table public.courses  enable row level security;
alter table public.sections enable row level security;

create policy "courses_select_authenticated"
  on public.courses for select
  using (auth.role() = 'authenticated');

create policy "courses_manage_admin"
  on public.courses for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "courses_update_instructor"
  on public.courses for update
  using (instructor_id = auth.uid())
  with check (instructor_id = auth.uid());

create policy "sections_select_authenticated"
  on public.sections for select
  using (auth.role() = 'authenticated');

create policy "sections_manage_admin"
  on public.sections for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "sections_update_instructor"
  on public.sections for update
  using (instructor_id = auth.uid())
  with check (instructor_id = auth.uid());

-- ─── enrollments ─────────────────────────────────────────────────────────────

create table public.enrollments (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.profiles (id) on delete cascade,
  section_id  uuid not null references public.sections (id) on delete cascade,
  status      public.enrollment_status not null default 'enrolled',
  progress    integer not null default 0 check (progress between 0 and 100),
  final_grade text,
  created_at  timestamptz not null default now(),
  unique (student_id, section_id)
);

create index enrollments_student_idx on public.enrollments (student_id);
create index enrollments_section_idx on public.enrollments (section_id);

alter table public.enrollments enable row level security;

create policy "enrollments_select_student"
  on public.enrollments for select
  using (student_id = auth.uid());

create policy "enrollments_select_instructor"
  on public.enrollments for select
  using (
    public.current_role() = 'instructor'
    and exists (
      select 1 from public.sections s
      where s.id = enrollments.section_id and s.instructor_id = auth.uid()
    )
  );

create policy "enrollments_select_admin"
  on public.enrollments for select
  using (public.is_admin());

create policy "enrollments_manage_admin"
  on public.enrollments for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "enrollments_update_instructor"
  on public.enrollments for update
  using (
    public.current_role() = 'instructor'
    and exists (
      select 1 from public.sections s
      where s.id = enrollments.section_id and s.instructor_id = auth.uid()
    )
  )
  with check (
    public.current_role() = 'instructor'
    and exists (
      select 1 from public.sections s
      where s.id = enrollments.section_id and s.instructor_id = auth.uid()
    )
  );

-- Instructors can read the profiles of students enrolled in their sections.
-- Created here (after enrollments/sections exist) because the policy body
-- references both tables.
create policy "profiles_select_instructor"
  on public.profiles for select
  using (
    public.current_role() = 'instructor'
    and role = 'student'
    and exists (
      select 1
      from public.enrollments e
      join public.sections s on s.id = e.section_id
      where e.student_id = profiles.id
        and s.instructor_id = auth.uid()
    )
  );

-- ─── assessments / submissions ───────────────────────────────────────────────

create table public.assessments (
  id           uuid primary key default gen_random_uuid(),
  section_id   uuid not null references public.sections (id) on delete cascade,
  title        text not null,
  type         public.assessment_type not null default 'activity',
  max_score    numeric(6, 2) not null default 100,
  due_date     timestamptz,
  instructions text,
  rubric       jsonb not null default '[]'::jsonb,
  created_at   timestamptz not null default now()
);

create index assessments_section_idx on public.assessments (section_id);

create table public.submissions (
  id            uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments (id) on delete cascade,
  student_id    uuid not null references public.profiles (id) on delete cascade,
  submitted_at  timestamptz not null default now(),
  file_name     text,
  file_url      text,
  status        public.submission_status not null default 'pending',
  score         numeric(6, 2),
  feedback      text,
  graded_by     uuid references public.profiles (id) on delete set null,
  graded_at     timestamptz,
  unique (assessment_id, student_id)
);

create index submissions_student_idx on public.submissions (student_id);
create index submissions_assessment_idx on public.submissions (assessment_id);

alter table public.assessments enable row level security;
alter table public.submissions enable row level security;

create policy "assessments_select_enrolled"
  on public.assessments for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.sections s
      where s.id = assessments.section_id and s.instructor_id = auth.uid()
    )
    or exists (
      select 1 from public.enrollments e
      where e.section_id = assessments.section_id and e.student_id = auth.uid()
    )
  );

create policy "assessments_manage_instructor"
  on public.assessments for all
  using (
    public.is_admin()
    or exists (
      select 1 from public.sections s
      where s.id = assessments.section_id and s.instructor_id = auth.uid()
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.sections s
      where s.id = assessments.section_id and s.instructor_id = auth.uid()
    )
  );

create policy "submissions_select_student"
  on public.submissions for select
  using (student_id = auth.uid());

create policy "submissions_select_instructor"
  on public.submissions for select
  using (
    public.is_admin()
    or exists (
      select 1
      from public.assessments a
      join public.sections s on s.id = a.section_id
      where a.id = submissions.assessment_id and s.instructor_id = auth.uid()
    )
  );

create policy "submissions_insert_student"
  on public.submissions for insert
  with check (
    student_id = auth.uid()
    and exists (
      select 1
      from public.assessments a
      join public.enrollments e on e.section_id = a.section_id
      where a.id = submissions.assessment_id and e.student_id = auth.uid()
    )
  );

create policy "submissions_update_student"
  on public.submissions for update
  using (student_id = auth.uid() and status = 'pending')
  with check (student_id = auth.uid());

create policy "submissions_update_instructor"
  on public.submissions for update
  using (
    public.is_admin()
    or exists (
      select 1
      from public.assessments a
      join public.sections s on s.id = a.section_id
      where a.id = submissions.assessment_id and s.instructor_id = auth.uid()
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1
      from public.assessments a
      join public.sections s on s.id = a.section_id
      where a.id = submissions.assessment_id and s.instructor_id = auth.uid()
    )
  );

create policy "submissions_delete_admin"
  on public.submissions for delete
  using (public.is_admin());

-- Students may attach files to their own pending submission but must never be
-- able to write a score, feedback or the graded status.
create or replace function public.guard_student_grading()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.current_role() = 'student' then
    if new.score is distinct from old.score
       or new.feedback is distinct from old.feedback
       or new.status is distinct from old.status
       or new.graded_by is distinct from old.graded_by
       or new.graded_at is distinct from old.graded_at then
      raise exception 'Students cannot modify grading fields';
    end if;
  end if;
  return new;
end;
$$;

create trigger submissions_guard_grading
  before update on public.submissions
  for each row execute function public.guard_student_grading();

-- ─── announcements ───────────────────────────────────────────────────────────

create table public.announcements (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  body         text not null,
  tag          text not null default 'General',
  author_id    uuid references public.profiles (id) on delete set null,
  status       public.announcement_status not null default 'draft',
  published_at timestamptz,
  created_at   timestamptz not null default now()
);

alter table public.announcements enable row level security;

create policy "announcements_select_published"
  on public.announcements for select
  using (status = 'published' and auth.role() = 'authenticated');

create policy "announcements_select_admin"
  on public.announcements for select
  using (public.is_admin());

create policy "announcements_manage_admin"
  on public.announcements for all
  using (public.is_admin())
  with check (public.is_admin());

-- ─── applications (new applicants) ───────────────────────────────────────────

create table public.applications (
  id               uuid primary key default gen_random_uuid(),
  applicant_id     uuid not null references public.profiles (id) on delete cascade,
  first_name       text not null,
  middle_name      text,
  last_name        text not null,
  birthdate        date,
  phone            text,
  address          text,
  strand           text,
  preferred_course text,
  previous_school  text,
  school_year      text,
  documents        jsonb not null default '{}'::jsonb,
  status           public.application_status not null default 'pending',
  created_at       timestamptz not null default now()
);

alter table public.applications enable row level security;

create policy "applications_insert_own"
  on public.applications for insert
  with check (applicant_id = auth.uid());

create policy "applications_select_own"
  on public.applications for select
  using (applicant_id = auth.uid());

create policy "applications_select_admin"
  on public.applications for select
  using (public.is_admin());

create policy "applications_manage_admin"
  on public.applications for update
  using (public.is_admin())
  with check (public.is_admin());

-- ─── student directory (existing students who have not claimed an account) ───

create table public.student_directory (
  student_no text primary key,
  email      text not null unique,
  full_name  text not null,
  program    text,
  year_level text,
  section    text,
  claimed    boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.student_directory enable row level security;

create policy "student_directory_admin"
  on public.student_directory for all
  using (public.is_admin())
  with check (public.is_admin());

-- ─── invitations (admin-issued accounts) ─────────────────────────────────────

create table public.invitations (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique,
  full_name  text,
  role       public.user_role not null default 'student',
  status     text not null default 'pending',
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.invitations enable row level security;

create policy "invitations_admin"
  on public.invitations for all
  using (public.is_admin())
  with check (public.is_admin());

-- ─── RPCs ────────────────────────────────────────────────────────────────────

-- Used by the "Existing Student" registration flow. Returns the directory
-- record when the student number + email match, otherwise null.
create or replace function public.verify_student_record(p_student_no text, p_email text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select to_jsonb(d)
  from public.student_directory d
  where lower(d.student_no) = lower(trim(p_student_no))
    and lower(d.email) = lower(trim(p_email))
    and d.claimed = false
  limit 1;
$$;

-- Admin-only: approve / suspend / reactivate a user without exposing the
-- restricted columns to the authenticated role.
create or replace function public.admin_set_user_status(target_id uuid, new_status public.user_status)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only administrators can change user status';
  end if;

  update public.profiles
     set status = new_status
   where id = target_id;

  if new_status = 'active' then
    update public.applications
       set status = 'approved'
     where applicant_id = target_id;
  end if;
end;
$$;

-- Claim a seat after sign-up (called by the existing-student flow).
create or replace function public.claim_student_record(p_student_no text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select email into v_email from public.profiles where id = auth.uid();

  -- Only the owner of the roster email may claim the seat.
  update public.student_directory
     set claimed = true
   where student_no = p_student_no
     and claimed = false
     and lower(email) = lower(coalesce(v_email, ''));

  if not found then
    raise exception 'No matching unclaimed student record';
  end if;

  update public.profiles p
     set student_no = d.student_no,
         program    = coalesce(p.program, d.program),
         year_level = coalesce(p.year_level, d.year_level),
         section    = coalesce(p.section, d.section)
    from public.student_directory d
   where p.id = auth.uid()
     and p.student_no is null
     and d.student_no = p_student_no;
end;
$$;

-- Aggregate counts for the admin dashboard (avoids downloading every row).
create or replace function public.admin_dashboard_counts()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case when public.is_admin() then jsonb_build_object(
    'users',            (select count(*) from public.profiles),
    'students',         (select count(*) from public.profiles where role = 'student'),
    'instructors',      (select count(*) from public.profiles where role = 'instructor'),
    'pending',          (select count(*) from public.profiles where status = 'pending'),
    'courses',          (select count(*) from public.courses),
    'active_courses',   (select count(*) from public.courses where status = 'active'),
    'archived_courses', (select count(*) from public.courses where status = 'archived'),
    'enrolled',         (select count(*) from public.enrollments where status = 'enrolled')
  ) else '{}'::jsonb end;
$$;
