# Test & Debugging Record

Project: ISCP Student Learning Management System (SLMS)
Stack: Expo SDK 56 / React Native 0.85 / TypeScript / Supabase
Last updated: 2026-12-02

---

## 1. Test strategy

| Level | What is covered | Tool |
| --- | --- | --- |
| Static | Every `.ts`/`.tsx` file, strict mode | `tsc --noEmit` |
| Unit | Grade scale, GWA weighting, date/overdue helpers | Jest |
| Component | Loading/error/empty states, retry interaction | Jest + Testing Library |
| Integration | Auth/session mapping, role home paths | Jest (mocked Supabase) |
| Manual E2E | Login, role routing, CRUD, RLS behaviour | Expo app + cloud Supabase |

Automated tests run without a Supabase project because the client and API
modules are mocked where needed.

---

## 2. Automated results

Commands:

```bash
npm test
npm run typecheck
```

Result on 2026-12-02:

```
PASS __tests__/auth-context.test.ts
PASS __tests__/query-state.test.tsx
PASS __tests__/grade.test.ts

Test Suites: 3 passed, 3 total
Tests:       24 passed, 24 total
Time:        3.335 s
```

```
npx tsc --noEmit
EXIT=0
```

### What the tests assert

**`__tests__/grade.test.ts`**
- Score → 1.00–5.00 mapping at every band boundary, including fractional scores.
- Failure below 65% and `—` for invalid inputs.
- Percentage rounding/clamping.
- Passing (`≤ 3.00`) vs incomplete (`INC`, blank, non-numeric).
- Unit-weighted GWA, including skipping incomplete subjects.
- Today/Tomorrow/Yesterday/N days, overdue detection, full date formatting,
  relative timestamps and score/title-case formatting.

**`__tests__/auth-context.test.ts`**
- `Profile` → `SessionUser` mapping.
- Student/instructor/admin home paths.
- Initials fallback when the stored column is blank.

**`__tests__/query-state.test.tsx`**
- Empty state renders title and description.
- Error state renders the message and invokes `onRetry`.
- Loading state renders its label.

---

## 3. Debugging log

### 3.1 `npm install` peer dependency failure

- **Symptom:** Installing the latest `jest-expo` (SDK 58 line) failed against
  Expo 56 / React 19.
- **Cause:** `jest-expo` majors track Expo SDK majors.
- **Fix:** Pinned `jest-expo@~56.0.6`, `jest@29.7.0`,
  `@testing-library/react-native@13.3.3` and `react-test-renderer@19.2.3`.
- **Verification:** `npm install` completed; `npm test` started successfully.

### 3.2 Jest: “module factory is not allowed to reference `_ReactNativeCSSInterop`”

- **Symptom:** All suites failed before running because `jest.setup.ts` called
  `jest.mock('nativewind', …)`.
- **Cause:** The NativeWind Babel preset injects a CSS-interop binding into every
  transformed module. Jest hoists `jest.mock` factories above that binding, so
  the factory looked like it referenced an out-of-scope variable.
- **Fix:** `babel.config.js` now skips the NativeWind preset when
  `NODE_ENV === 'test'`; tests only need the mocked colour-scheme hook.
- **Verification:** Suites executed; `query-state.test.tsx` passed.

### 3.3 Jest/Babel: “Caching has already been configured with .never or .forever()”

- **Symptom:** After adding an environment check, Babel threw while loading
  `babel.config.js`.
- **Cause:** `api.cache(true)` was called before `api.env('test')`; Babel forbids
  changing cache configuration after it is locked.
- **Fix:** Read `process.env.NODE_ENV` before `api.cache(true)`.
- **Verification:** Config loaded and all suites ran.

### 3.4 TypeScript could not find Jest globals

- **Symptom:** `tsc --noEmit` reported `Cannot find name 'describe'` and
  `Cannot use namespace 'jest' as a value`, despite `@types/jest` being installed.
- **Cause:** The Expo base config controls `types`; test globals were not included.
- **Fix:** Added `"types": ["jest"]` to `tsconfig.json`.
- **Verification:** `tsc --noEmit` exits 0.

### 3.5 Incorrect grade expectation in the first test run

- **Symptom:** `scoreToGrade(45, 50)` returned `1.50`, test expected `1.75`.
- **Cause:** The test treated 90% as 1.75; the ISCP scale maps 89–92.99% to 1.50.
- **Fix:** Corrected test expectations (90% → 1.50, 80% → 2.25). The
  implementation was already correct, which is why the scale is unit-tested.
- **Verification:** 24/24 tests passed.

### 3.6 Security: self-registration could choose its own role/status

- **Symptom (code review):** `handle_new_user()` read `role` and `status` from
  `raw_user_meta_data`, which is supplied by the client during `signUp()`.
  Anyone could register as `admin` with `status = 'active'`.
- **Fix:** The trigger now always inserts `role = 'student'` and
  `status = 'pending'`. Elevation is only possible through the service role
  (seed) or the admin-only `admin_set_user_status` RPC.
- **Verification:** Reviewed the SQL; seed script explicitly updates profiles
  with the service role after creating auth users.

### 3.7 Password recovery produced no session

- **Symptom:** The reset screen called `updateUser({ password })` but the user
  was not signed in after opening the email link.
- **Cause:** `detectSessionInUrl` is disabled for React Native, and nothing
  parsed the incoming deep link.
- **Fix:** `AuthContext` now listens for `expo-linking` URLs, extracts
  `access_token` / `refresh_token` from the fragment and calls
  `supabase.auth.setSession()`. README documents the allowed redirect URL.
- **Verification:** Type-checked; full verification requires a configured
  Supabase project and a real recovery email.

### 3.8 Instructor grading route mismatch

- **Symptom:** The grading overview linked to `/instructor/grading/{assignmentId}`,
  which rendered the single-submission screen with the wrong id type.
- **Fix:** Added `app/instructor/grading/assessment/[assessmentID].tsx` for the
  submission list and kept `[submissionID].tsx` for one submission. All links now
  point at the correct route.
- **Verification:** `tsc --noEmit` passes; route tree reviewed.

### 3.9 Student route guard missing

- **Symptom:** Student routes were reachable by any signed-in role (other
  portals had guards, the student layout did not).
- **Fix:** `app/student/_layout.tsx` now redirects unauthenticated users to login
  and non-students to their own portal via the session check.
- **Verification:** Code reviewed; all three layouts use the same pattern.

### 3.10 Migration failed locally: helper functions created before `profiles`

- **Symptom:** A local `supabase start` rejected `0001_init.sql` with
  `relation "public.profiles" does not exist` while creating `current_role()`.
- **Cause:** `LANGUAGE sql` function bodies are validated when created, and the
  helpers referenced `profiles` before the table existed.
- **Fix:** Moved `current_role()` and `is_admin()` to immediately after the
  `profiles` table and its indexes.
- **Verification:** The full migration then applied cleanly on a fresh local
  database.

### 3.11 Students could not see instructor names

- **Symptom:** Course pages joined `instructor:profiles!…`, but the row was
  hidden by RLS because students may only select their own profile.
- **Fix:** Added `profiles_select_staff`, allowing authenticated users to read
  rows whose role is `instructor` or `admin` (never peers or pending students).
- **Verification:** `npm run smoke` confirms “instructor names resolve for
  students” for all five enrolments.

### 3.12 `claim_student_record` trusted any signed-in caller

- **Symptom (code review):** Any authenticated user could claim an unclaimed
  student number without owning the roster email. Sign-up metadata could also
  pre-fill `student_no` before verification.
- **Fix:** The trigger no longer copies `student_no` from metadata;
  `claim_student_record` now requires the signed-in profile's email to match the
  roster row, then copies the student number, program, year and section.
- **Verification:** Registration smoke test shows sign-up lands as
  `student/pending` with `student_no = null`, and only the matching email can
  claim `2024-00099`.

### 3.13 PostgREST embedded-filter returned multiple rows

- **Symptom:** Filtering `enrollments` with `.eq('sections.course_id', …)` plus
  `maybeSingle()` failed when PostgREST treated the embedded filter as
  non-inner.
- **Fix:** `getStudentCourseDetail` now loads the student's enrolments and
  matches `sections.course_id` client-side. The smoke test uses the same
  approach for assessments with duplicate titles.
- **Verification:** Student course detail and the live smoke checks pass.

---

## 4. Live database validation

Run against a local Supabase stack (Docker), not mocks:

```powershell
npx supabase start
$env:SUPABASE_URL='http://127.0.0.1:56321'
$env:SUPABASE_SERVICE_ROLE_KEY='<service-role-key>'
npm run seed
$env:SUPABASE_ANON_KEY='<anon-key>'
$env:SMOKE_WRITE='1'; npm run smoke
```

Results on 2026-12-02:

```
Migration 0001_init.sql  applied without errors
Seed                     9 users, 7 courses, 8 sections, 8 assessments
Smoke                    26/26 checks passed
Registration flows       13/13 checks passed
```

The 26 smoke checks include every app query shape, the deepest nesting in
`getInstructorGradingOverview`, and negative RLS assertions:

- student cannot read another student's profile, submissions or applications;
- student cannot read invitations;
- student cannot write `score`, `feedback` or `status` (trigger error observed);
- instructor can read the roster and grade only their own section;
- admin RPC counts match the seed (`users=9`, `students=4`, `instructors=4`);
- roster RPC resolves the unclaimed `2024-00099` record.

The registration checks additionally verify that supplying
`role: 'admin', status: 'active'` in sign-up metadata is ignored, and that the
admin approval RPC flips the application to `approved`.

---

## 5. Manual end-to-end checklist

These steps require a Supabase project with `.env` filled in and `npm run seed`
completed. Record the result in the “Actual” column during the demo.

> Items marked **DB ✔** were validated at the database/API layer by the live
> seed + smoke + registration scripts. The UI walkthrough is still performed
> live during the demonstration.

| # | Scenario | Steps | Expected | Actual |
| --- | --- | --- | --- | --- |
| 1 | Student login | Login as `student@iscp.edu.ph` | Redirect to `/student/dashboard`, name/GWA visible | DB ✔ |
| 2 | Student data | Open Courses → IT101 | Instructor, schedule, assessments and score render from DB | DB ✔ |
| 3 | Student grades | Open Grades | Unit-weighted GWA matches enrolments; INC shown as incomplete | Unit tests ✔ |
| 4 | Instructor login | Login as `instructor@iscp.edu.ph` | Redirect to `/instructor`; sections and pending count | DB ✔ |
| 5 | Grading | Grading → IT101 → BSIT-1A → Lab 3 → a pending student | Score + feedback save, status becomes Graded | DB ✔ |
| 6 | Admin login | Login as `admin@iscp.edu.ph` | Dashboard counts match seed data | DB ✔ |
| 7 | Approve user | Users → filter Pending → Approve `pedro.reyes` | Status becomes Active; Pedro can sign in | DB ✔ |
| 8 | Create course | Courses → Add Course | New course appears immediately | |
| 9 | Announcement | Announcements → New → Publish | Appears on student and instructor dashboards | |
| 10 | Applicant flow | Register → New Applicant, complete 3 steps | Application row created; account pending | DB ✔ |
| 11 | Existing student | Register → Existing Student, `2024-00099` + `mark.villanueva@iscp.edu.ph` | Roster record preview; account pending | DB ✔ |
| 12 | Suspended account | Login as `carlos.mendoza@iscp.edu.ph` | Rejected with suspension message | |
| 13 | Student cannot grade | Using the student session, attempt to update a submission score | Postgres trigger rejects the update | DB ✔ |
| 14 | RLS isolation | Student cannot select another student's submission | Query returns no rows | DB ✔ |
| 15 | Sign out | Profile/Settings → Sign out | Session cleared, login screen shown | |

---

## 6. Known limitations

- The cloud Supabase project and EAS project are user-provisioned; the repo
  contains the schema, seed script and build config, but the actual hosted
  build/URLs depend on the user's accounts.
- Email confirmation must be disabled for the applicant flow to write its row
  immediately (documented in the README).
- File uploads are modelled (`file_name`, `file_url`) but no Supabase Storage
  bucket is configured; the seed uses example URLs.
