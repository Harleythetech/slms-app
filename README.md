# ISCP Student Learning Management System (SLMS)

[![Android APK](https://github.com/Harleythetech/slms-app/actions/workflows/android-apk.yml/badge.svg)](https://github.com/Harleythetech/slms-app/actions/workflows/android-apk.yml)

A full-stack mobile learning management system for the International State College
of the Philippines. Built with **React Native + TypeScript + Expo Router** and a
**Supabase** backend (Postgres, Auth, Row Level Security).

The app supports three roles — **student**, **instructor** and **administrator** —
each with its own portal, navigation and permissions. Every screen reads and
writes live Supabase data; there are no mock arrays left in the app.

---

## Table of contents

1. [Feature overview](#feature-overview)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Supabase setup](#supabase-setup)
5. [Environment variables](#environment-variables)
6. [Seed the demo data](#seed-the-demo-data)
7. [Run the app](#run-the-app)
8. [Deploy the web build (Vercel)](#deploy-the-web-build-vercel)
9. [Demo accounts](#demo-accounts)
10. [Data model & security](#data-model--security)
11. [Testing](#testing)
12. [EAS builds](#eas-builds)
13. [Android APK via GitHub Actions](#android-apk-github-actions)
14. [Troubleshooting](#troubleshooting)
15. [Deliverables](#deliverables)

---

## Feature overview

### Student portal
- Dashboard with GWA, enrolled units, pending tasks, class schedule, deadlines,
  recent grades and published announcements.
- Course list with progress, instructor, schedule and room; course detail with
  every assessment and the student's score.
- Grades page with per-subject assessment breakdown, passing/failed badges and
  unit-weighted GWA.
- Profile with account, personal and academic information plus sign-out.
- Existing-student registration (verified against the registrar's roster) and a
  new-applicant application flow with document checklist.
- Password reset by email.

### Instructor portal
- Dashboard with section count, total students, pending submissions, recent
  submissions and announcements.
- Section list with class averages, graded/pending counts and roster detail.
- Grading queue grouped by subject and section, with per-assessment submission
  lists and a rubric-based grading form (score + feedback).
- Instructor settings.

### Administrator portal
- Dashboard with live user/course/enrolment counts, recent registrations,
  announcements and course overview.
- User management: search/filter, approve pending accounts, suspend/reactivate
  users, record invitations.
- Course management: create courses, assign instructors, archive/activate.
- Announcement management: draft, publish, unpublish and search.
- Admin settings.

### Cross-cutting
- Supabase Auth with persisted sessions (AsyncStorage), role-based redirects and
  route guards on every portal layout.
- Email/password sign-in plus Google OAuth (web and native) and password reset.
- In-app notification centre reachable from the bell in every portal header;
  notification toggles persist per account on the device.
- Terms of Service and Privacy Policy screens linked from login and Settings.
- Row Level Security on every table plus column-level grants and a trigger that
  stops students from writing scores, feedback or `graded` status.
- Loading, error (with retry) and empty states on every data screen.
- Responsive layout: desktop sidebar + mobile bottom tabs, light/dark themes.
- Jest unit/component tests and a TypeScript compile gate.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| App | Expo SDK 56, React Native 0.85, React 19, TypeScript |
| Routing | expo-router (typed routes) |
| Styling | NativeWind (Tailwind for React Native) |
| Backend | Supabase (Postgres 15, Auth, PostgREST, RLS) |
| Data access | `@supabase/supabase-js` with typed service functions in `lib/api.ts` |
| Tests | Jest + jest-expo + `@testing-library/react-native` |
| Builds | Expo Application Services (EAS) |

---

## Project structure

```
app/                       Expo Router routes
  _layout.tsx              Fonts, theme and auth providers
  index.tsx                Session-based landing redirect
  auth/                    Login, register (existing/new), forgot password, OAuth callback
  student/                 Dashboard, courses, grades, profile, settings
  instructor/              Dashboard, sections, grading, settings
  admin/                   Dashboard, users, courses, announcements, settings
  notifications.tsx        Notification centre (announcements + role activity)
  legal/                   Terms of Service and Privacy Policy screens
components/
  context/                 AuthContext, ThemeContext
  navigation/              Sidebar, TopHeader, BottomTabBar
  screens/Settings.tsx     Shared settings screen (session-driven)
  screens/LegalDocument.tsx Shared legal-document reader
  ui/                      Text, FormField, Card, QueryState, ModalSheet
hooks/useAsync.ts          Loading/error/reload data hook
lib/
  supabase.ts              Client + `isSupabaseConfigured`
  api.ts                   All database/auth calls
  grade.ts                 Pure grading/date helpers (unit-tested)
  preferences.ts           Device-local settings (notification toggles)
  types.ts                 Domain and joined view-model types
supabase/
  migrations/0001_init.sql Schema, triggers, RPCs and RLS policies
  config.toml              Local Supabase CLI config
scripts/seed.mjs           Idempotent demo data seeder (service role)
scripts/smoke.mjs          Live RLS/query smoke test against a project
__tests__/                 Jest tests
docs/                      Testing/debugging record and demo script
eas.json                   EAS build profiles
```

---

## Supabase setup

You need a Supabase project (the free tier is enough).

1. Create a project at <https://supabase.com/dashboard>.
   A brand-new project is empty: **Database → Tables** says *“No tables created
   yet”*. That is expected — the next step is what creates the SLMS schema.
2. Open the **SQL Editor** (the `>_` icon in the left rail), paste the contents of
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) and run it.
   This creates the enums, tables, indexes, triggers, RPCs and RLS policies.
   Verify with `select to_regclass('public.profiles');` — it must not return null.
   If it does return null, the script did not run; if `npm run seed` still reports
   the table as missing, reload PostgREST's cache with
   `notify pgrst, 'reload schema';`.
3. Open **Authentication → Providers → Email** and **disable “Confirm email”**
   for the demo. The registration flows create the account and immediately use
   the returned session to attach the roster record / application row. (If you
   keep confirmation on, users can still confirm and sign in, but the applicant
   row cannot be written until they have a session.)
4. Copy the project URL and **anon** key from **Project Settings → API**.

Alternative with the Supabase CLI:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

---

## Environment variables

Copy `.env.example` to `.env` and fill it in:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key>

# Only used by scripts/seed.mjs — never expose this in the app bundle.
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
```

`.env` is git-ignored. Variables prefixed with `EXPO_PUBLIC_` are embedded in
the client bundle, which is safe for the anon key because RLS protects the data.
The service role key must stay server-side.

Without a configured `.env` the app still boots; the login screen shows a setup
notice instead of failing with network errors.

---

## Google sign-in

The “Continue with Google” button uses Supabase OAuth. It stays disabled until
`EXPO_PUBLIC_SUPABASE_*` are configured, and it needs four one-time settings:

1. **Google Cloud Console → APIs & Services → Credentials → Create OAuth client
   ID → Web application.** Add this authorised redirect URI exactly:
   `https://<project-ref>.supabase.co/auth/v1/callback`.
2. **Supabase → Authentication → Providers → Google:** enable the provider and
   paste the Google client ID and client secret.
3. **Supabase → Authentication → URL Configuration → Redirect URLs:** add every
   place the app can land after the provider redirects back:
   - `http://localhost:8081/auth/callback` (Expo web dev server)
   - `https://<your-vercel-domain>/auth/callback` (production web)
   - `slms-app://auth/callback` (installed Android/iOS app)
4. Keep **Confirm email** as configured for the applicant flow. A first-time
   Google sign-in creates a `pending` student profile through the auth trigger,
   which an administrator must approve. Google accounts that match an existing
   confirmed institutional email sign in to that profile.

The register screen (`/auth/register`) offers the same flow as **Sign up with
Google**, using the Google name and email for the new profile. On native it
reports “account created, awaiting approval” inline; on the web the browser
returns to `/auth/callback`, which shows the same pending message. Once an
administrator approves the account (Users → Pending → Approve), the user signs
in with Google and lands in the student portal.

On the web, Supabase redirects the browser to `/auth/callback`; on native, the
app opens the Google auth sheet with `expo-web-browser` and exchanges the
returned tokens for a session. Both paths end in the same callback screen, which
forwards the user to their portal or explains whether the account is pending,
suspended or missing.

---

## Seed the demo data

```bash
npm install
npm run seed
```

The script uses the service role key and is idempotent: it creates the demo auth
users (if missing), then upserts profiles, courses, sections, enrolments,
assessments, submissions, announcements, one unclaimed roster record and an
invitation.

Seeded content includes 7 courses, 8 sections, 4 students (1 pending), 4 instructors
(1 suspended), 5 announcements, 8 assessments and graded/pending submissions so
every screen has data.

---

## Run the app

```bash
npm start          # Expo dev server (press a / i / w)
npm run web        # Browser
npm run android    # Android emulator/device
npm run ios        # iOS simulator (macOS)
```

After changing `.env`, restart Expo with `npx expo start -c` so the new values
are embedded.

---

## Deploy the web build (Vercel)

**Yes — the web target runs on Vercel as a static single-page app.** The iOS and
Android builds are not hosted there; they ship through EAS (see
[EAS builds](#eas-builds)).

[`vercel.json`](vercel.json) already contains the settings, so the dashboard needs
no build tweaking:

| Setting | Value |
| --- | --- |
| Framework preset | Other (`"framework": null`) |
| Build command | `npm run build:web` → `expo export --platform web` |
| Output directory | `dist` |
| Rewrites | every path → `index.html` (client-side routing) |

1. Import the GitHub repo at <https://vercel.com/new>.
2. Add these environment variables for Production **and** Preview:
   `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
   Do **not** add `SUPABASE_SERVICE_ROLE_KEY` — the web bundle is public, and the
   seed script is the only thing that needs the service role key.
3. Deploy.

`EXPO_PUBLIC_*` values are inlined at build time, so after changing them in Vercel
you must redeploy (**Deployments → ⋯ → Redeploy**).

Finally, allow the deployment in Supabase: **Authentication → URL Configuration**
→ set **Site URL** to the Vercel domain and add
`https://<your-app>.vercel.app/**` to **Redirect URLs**. That is what makes the
"Forgot password" email link return to the deployed app instead of the native
`slms-app://` scheme (see `passwordResetRedirect()` in
[`lib/api.ts`](lib/api.ts)).

Notes:

- The export is an SPA: sessions live in the browser's `localStorage` and there is
  no SSR/SEO output. That is fine for a portal/demo app.
- `npx expo export --platform web` was verified locally; it writes
  `dist/index.html` plus hashed JS/CSS bundles, and Metro bundles ~2 MB of JS, so
  expect the first Vercel build to take a few minutes.
- `npm run web` is still the fastest way to iterate locally; the Vercel build uses
  the same Metro pipeline.

---

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@iscp.edu.ph` | `student123` |
| Instructor | `instructor@iscp.edu.ph` | `instructor123` |
| Admin | `admin@iscp.edu.ph` | `admin123` |

Additional seeded accounts:

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| Student | `ana.lim@iscp.edu.ph` | `student123` | Active |
| Student | `sophia.cruz@iscp.edu.ph` | `student123` | Active |
| Student | `pedro.reyes@iscp.edu.ph` | `student123` | Pending approval |
| Instructor | `ramon.flores@iscp.edu.ph` | `instructor123` | Active |
| Instructor | `liza.garcia@iscp.edu.ph` | `instructor123` | Active |
| Instructor | `carlos.mendoza@iscp.edu.ph` | `instructor123` | Suspended |

Registration demo: student number `2024-00099` with email
`mark.villanueva@iscp.edu.ph` is in the roster and unclaimed. Use any password
of 8+ characters; the account lands in `pending` until an admin approves it.

---

## Data model & security

Tables: `profiles`, `courses`, `sections`, `enrollments`, `assessments`,
`submissions`, `announcements`, `applications`, `student_directory`,
`invitations`.

Key security decisions:

- **RLS on every table.** Students see only their own profile, enrolments,
  submissions and the assessments for sections they are enrolled in. Instructors
  see only sections/assessments/submissions they own. Admins see everything.
- **Self sign-up cannot self-elevate.** `handle_new_user()` ignores role/status
  metadata and always creates a `pending` student. Only the service role (seed)
  or the `admin_set_user_status` RPC can change status.
- **Column-level grants.** Authenticated users may update only contact fields on
  their own profile; `role`, `status`, `student_no` and `email` are not writable.
- **Grading trigger.** `guard_student_grading()` rejects any student update that
  changes `score`, `feedback`, `status`, `graded_by` or `graded_at`.
- **RPCs.** `verify_student_record`, `claim_student_record`,
  `admin_set_user_status` and `admin_dashboard_counts` are `SECURITY DEFINER`
  with explicit checks.

`lib/types.ts` mirrors the schema by hand; update it whenever the SQL changes.

---

## Testing

```bash
npm test               # Jest suite (32 tests)
npm run test:coverage  # With coverage
npm run typecheck      # tsc --noEmit
npm run smoke          # Live RLS/query checks against a configured project
```

Automated result: **5 suites, 32 tests passing**; `tsc --noEmit` exits 0.

- `__tests__/grade.test.ts` — grade scale, GWA weighting, incomplete grades,
  date/overdue helpers.
- `__tests__/auth-context.test.ts` — profile → session mapping and role home
  paths.
- `__tests__/query-state.test.tsx` — loading/error/empty states and retry button.

### Live database validation

The schema was applied and exercised against a local Supabase stack
(`supabase start` + `npm run seed`), not just type-checked:

- Migration `0001_init.sql` applied without errors.
- Seed script created 9 auth users, 7 courses, 8 sections, enrolments,
  assessments, submissions, announcements, the unclaimed roster record and an
  invitation.
- `SMOKE_WRITE=1 npm run smoke` — **26/26 checks passed**, including the app's
  deepest PostgREST queries (`getInstructorGradingOverview`,
  `getSubmissionDetail`, `getStudentDashboard`, `getAdminDashboard`) and the
  RLS denials (students cannot read peers, invitations or write grades).
- Registration flows — **13/13 checks passed**: roster claim, rejection of
  self-elevation via sign-up metadata, applicant row insert, and admin approval.

Manual end-to-end checks and the full debugging log live in
[`docs/TESTING.md`](docs/TESTING.md). The demonstration script is in
[`docs/DEMO.md`](docs/DEMO.md).

#### Running the local stack on Windows

`supabase/config.toml` uses 56xxx ports because Windows/Hyper-V often reserves
the default 5432x range. Start with `npx supabase start`, then copy `API URL`
and `ANON_KEY` from its output into `.env`. `npm run smoke` reads `.env`
automatically.

---

## EAS builds

One-time setup (requires an Expo account):

```bash
npm install -g eas-cli
eas login
eas init            # writes extra.eas.projectId into app.json
```

Then build:

```bash
eas build --platform android --profile preview     # installable APK
eas build --platform android --profile production  # Play Store AAB
eas build --platform ios --profile production      # requires Apple credentials
```

`eas.json` defines `preview` (internal distribution, APK) and `production`
(auto-incrementing version, AAB). Bundle identifiers are
`ph.edu.iscp.slms` for both platforms.

Supabase environment variables must also exist in the EAS build environment.
With EAS CLI you can create them from your local `.env`:

```bash
eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://..." --environment production --visibility plaintext
eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "..." --environment production --visibility sensitive
```

The service role key is **not** needed for builds.

---

## Android APK via GitHub Actions

[`.github/workflows/android-apk.yml`](.github/workflows/android-apk.yml) builds a
release APK on GitHub's runners, so you need neither Android Studio, a local JDK
or the Android SDK — and no Expo account.

1. **One-time:** add the Supabase values as repository secrets
   (**Settings → Secrets and variables → Actions → New repository secret**):
   `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Without them
   the APK still builds, but it opens to the "Supabase is not configured" notice.
2. **Run it:** push to `main`, or open **Actions → Android APK → Run workflow**.
3. **Download:** the newest APK is published automatically to **Releases →
   Continuous Android build (main)** — no sign-in needed — and also as the
   `slms-apk-<sha>` **artifact** of that run (kept 30 days).
4. **Install:** copy the APK to the phone and open it (allow "install unknown
   apps"), or run `adb install -r slms-app.apk`.

Every push to `main` (that touches app code) refreshes the rolling
`apk-main` prerelease and its single asset, so the direct link always serves the
latest build:

```
https://github.com/Harleythetech/slms-app/releases/download/apk-main/slms-app.apk
```

The job runs `npm ci` → `npx expo prebuild --platform android` →
`./gradlew assembleRelease` → publish release + upload artifact, with the Gradle
cache reused between runs.

The APK is signed with the **debug keystore** that `expo prebuild` generates, so
it sideloads fine but Google Play will not accept it. For store distribution use
the EAS `production` profile with a real keystore.

Expect ~25–40 minutes for the first run (four ABIs, New Architecture, Hermes);
later runs are faster thanks to the Gradle cache.

Building the APK **locally** instead needs JDK 17 as `JAVA_HOME` (the generated
project requests a Java 17 toolchain; with a newer JDK, Gradle tries to download
one and fails on its outdated Foojay resolver), and the Android SDK path must not
contain spaces — otherwise the NDK's CMake toolchain mis-parses its flags and
`libc++` symbols go missing at link time. GitHub's runners have neither problem,
which is why this workflow exists.

### Releases

Two kinds of release come out of the same workflow:

- **Rolling build (automatic).** Every push to `main` refreshes the
  `apk-main` prerelease, replacing its single `slms-app.apk` asset. That gives a
  stable download URL that is always the newest build (see above) and needs no
  GitHub sign-in, which is what testers should use.
- **Versioned build.** Pushing a `v*` tag creates a permanent release with a
  versioned asset:

```bash
git tag v1.0.0
git push origin v1.0.0
```

The asset is `slms-app-v1.0.0.apk`. Keep `version` in `app.json` in step with the
tag so the APK's `versionName` matches the release. Re-running the workflow for an
existing tag replaces the asset (`--clobber`) rather than failing, and the tag
release stays marked **Latest** — the rolling build is a prerelease, so it never
hijacks that badge.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Login screen says “Supabase is not configured” | Create `.env` from `.env.example`, then `npx expo start -c`. |
| “No unclaimed student record matches…” | Check student number and email; the record may already be claimed. Use `2024-00099` / `mark.villanueva@iscp.edu.ph` for the demo. |
| Pending after registration | Expected. Sign in as admin → Users → Approve. |
| “new row violates row-level security policy” on application submit | Enable a session by disabling “Confirm email” in Supabase Auth (see setup step 3). |
| Password reset link does not sign you in | The app listens for `slms-app://auth/forgot-password#access_token=…`; make sure the redirect URL is allowed in **Authentication → URL Configuration**. |
| “Continue with Google” returns to a blank page or `redirect_uri_mismatch` | Add `/auth/callback` on the web domain and `slms-app://auth/callback` to **Authentication → URL Configuration**, and the Supabase callback to the Google client. See [Google sign-in](#google-sign-in). |
| `npm install` peer conflicts | Keep `jest-expo` pinned to the Expo SDK major (`~56`). |
| Blank data screens | Run `npm run seed` and confirm the service role key is set. |
| `gradlew assembleRelease` fails with `JvmVendorSpec ... IBM_SEMERU` | The native build wants a Java 17 toolchain. Point `JAVA_HOME` at a JDK 17, or let the GitHub Actions workflow build it. |
| Native link fails with `undefined symbol: operator new` / `std::__ndk1::...` | The Android SDK (or project) path contains a space; the NDK CMake toolchain drops flags. Move the SDK/project to a space-free path or use the GitHub Actions workflow. |
| `supabase start` fails with “ports are not available / access permissions” | Windows reserved the default ports. The repo's `config.toml` already uses 56xxx; if you changed it, pick another range outside `netsh int ipv4 show excludedportrange protocol=tcp`. |
| `supabase start` warns about `supabase/seed.sql` | The SQL seeder is disabled in `config.toml`; demo data comes from `npm run seed`. |

---

## Deliverables

- Full-stack source in this repository (`main` branch).
- SQL schema/RLS in `supabase/migrations/0001_init.sql`.
- Seed script in `scripts/seed.mjs`.
- Live smoke test in `scripts/smoke.mjs`.
- EAS configuration in `eas.json` + identifiers in `app.json`.
- Automated tests in `__tests__/`.
- Test/debug record: [`docs/TESTING.md`](docs/TESTING.md).
- Demonstration script: [`docs/DEMO.md`](docs/DEMO.md).
