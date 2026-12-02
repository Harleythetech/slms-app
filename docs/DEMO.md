# Demonstration Script

Target length: 12–15 minutes. Have the app running (`npm start` → web or a
device), `.env` configured, and `npm run seed` completed beforehand.

---

## 0. Before you start (2 minutes)

1. Show the repository and the key folders: `app/`, `lib/`, `supabase/`,
   `scripts/`, `__tests__/`.
2. Open `supabase/migrations/0001_init.sql` and point out:
   - tables and enums,
   - RLS enabled on every table,
   - `handle_new_user()` forcing `pending`/`student`,
   - `guard_student_grading()` trigger,
   - admin RPCs.
3. Run the checks live:

   ```bash
   npm run typecheck
   npm test
   ```

   Expected: `tsc` exits 0 and **24 tests pass**.

Talking point: the schema is the source of truth; `lib/types.ts` mirrors it and
`lib/api.ts` is the only place screens touch the database.

---

## 1. Student experience (4 minutes)

Sign in as **student@iscp.edu.ph / student123**.

1. **Dashboard**
   - Profile banner: Juan Dela Cruz, `2024-00001`, BSIT, 1st Semester.
   - Stats: unit-weighted GWA, enrolled units, pending tasks, course count.
   - Class schedule, deadlines, recent grades and announcements all come from
     Supabase (no hardcoded arrays).
2. **Courses** → open `IT101`.
   - Progress bar, instructor (Prof. Maria Santos), room/schedule.
   - Assessment table shows the graded Lab 3 (45/50 → 1.50) and pending Quiz 2.
3. **Grades**
   - Per-subject breakdown and passing/incomplete badges.
   - Point out that `NSTP1` has no final grade yet and is skipped by the GWA.

Optional: open **Profile**, then **Settings**, and show the session-driven name,
email and sign-out.

---

## 2. Registration (2 minutes)

Sign out.

1. **Create account → Existing Student**
   - Student number `2024-00099`, email `mark.villanueva@iscp.edu.ph`.
   - **Continue** → the app verifies the roster through the
     `verify_student_record` RPC and previews the record.
   - Continue → choose a password (8+ chars) → complete.
   - Result: account created as **pending**.
2. Try signing in: the app explains that an administrator must approve the
   account. This demonstrates the status gate, not just an auth check.

Optional: show **New Applicant** (3 steps: personal info, academic background,
document checklist). It writes to `applications` and also lands pending.

---

## 3. Instructor experience (3 minutes)

Sign in as **instructor@iscp.edu.ph / instructor123**.

1. **Dashboard**
   - Sections, total students, pending submissions, recent activity.
2. **Sections** → `BSIT-1A`.
   - Roster with grades, class average, assessments with submitted/graded counts.
3. **Grading** → `IT101` → `BSIT-1A` → **Lab Exercise 3**.
   - Open Ana Lim's pending submission.
   - Enter rubric scores (e.g. 18 + 9 + 9 + 9) and feedback → **Submit Grade**.
   - The list now shows the submission as Graded and the pending count drops.
4. Sign in again as the student and open Grades/Courses: the new score and
   feedback are visible (live read-after-write through RLS).

Talking point: the update passes because the submission's section belongs to
this instructor; a student session cannot change `score` at all (trigger +
column rules).

---

## 4. Administrator experience (3 minutes)

Sign in as **admin@iscp.edu.ph / admin123**.

1. **Dashboard**
   - Live totals: users, students, instructors, pending, active/archived courses,
     enrolments.
   - Recent registrations include the newly created applicant.
2. **Users**
   - Filter **Pending** → approve Mark Villanueva.
   - Filter **Suspended** → reactivate or suspend an account.
   - Show the invitation record (`new.faculty@iscp.edu.ph`).
3. **Courses**
   - Add a course (code, title, units, instructor, accent colour) → appears in
     the list immediately.
   - Archive/activate an existing course.
4. **Announcements**
   - Create a published announcement → appears on student/instructor dashboards.
   - Unpublish a seeded announcement → it disappears from the student dashboard.

---

## 5. Security wrap-up (1 minute)

Explain the checks that were just exercised:

- Role routing is enforced in `app/student/_layout.tsx`,
  `app/instructor/_layout.tsx` and `app/admin/_layout.tsx`.
- Self sign-up cannot pick a role or status (hardened trigger).
- Students can update only contact fields on their own profile.
- Grading fields are protected by `guard_student_grading()`.
- Admin counts and status changes go through `SECURITY DEFINER` RPCs with
  `is_admin()` checks.

---

## 6. Build & close (1 minute)

Show:

```bash
eas build --platform android --profile preview
```

- `eas.json` defines preview/production profiles.
- `app.json` has `ph.edu.iscp.slms` as the iOS/Android identifier.
- EAS environment variables carry the two `EXPO_PUBLIC_SUPABASE_*` values.

Close with the deliverables: source, SQL migration, seed script, tests,
`docs/TESTING.md` (results and debugging log) and this demo script.

---

## Backup plan

If the network/project is unavailable:

- Show the login screen's “Supabase is not configured” notice (graceful
  degradation).
- Run `npm test` and `npm run typecheck` live.
- Walk through `supabase/migrations/0001_init.sql`, `lib/api.ts` and the
  testing record instead of the live CRUD steps.
