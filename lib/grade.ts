// ─── Academic grading helpers (pure, unit-tested) ────────────────────────────
// ISCP uses the Philippine 1.00–5.00 scale: 1.00 is the highest, 3.00 is the
// lowest passing grade and 5.00 is a failure.

const SCALE: Array<{ min: number; grade: string }> = [
  { min: 97, grade: '1.00' },
  { min: 93, grade: '1.25' },
  { min: 89, grade: '1.50' },
  { min: 85, grade: '1.75' },
  { min: 81, grade: '2.00' },
  { min: 77, grade: '2.25' },
  { min: 73, grade: '2.50' },
  { min: 69, grade: '2.75' },
  { min: 65, grade: '3.00' },
];

/** Map a raw score to the equivalent 1.00–5.00 grade. */
export function scoreToGrade(score: number, maxScore: number): string {
  if (!Number.isFinite(score) || !Number.isFinite(maxScore) || maxScore <= 0) return '—';
  const percentage = (score / maxScore) * 100;
  return SCALE.find((entry) => percentage >= entry.min)?.grade ?? '5.00';
}

/** Percentage score, rounded to one decimal, clamped to 0–100. */
export function scorePercentage(score: number, maxScore: number): number {
  if (!Number.isFinite(score) || !Number.isFinite(maxScore) || maxScore <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((score / maxScore) * 1000) / 10));
}

/** Anything at or below 3.00 (that is not INC / missing) is passing. */
export function isPassingGrade(grade: string | null | undefined): boolean {
  if (!grade) return false;
  const parsed = Number.parseFloat(grade);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 3;
}

/** True for INC, blank, or unparseable grades. */
export function isIncompleteGrade(grade: string | null | undefined): boolean {
  if (!grade) return true;
  return grade.trim().toUpperCase() === 'INC' || !Number.isFinite(Number.parseFloat(grade));
}

export interface GwaSubject {
  finalGrade: string | null;
  units: number;
}

/**
 * Unit-weighted general weighted average. Incomplete subjects are skipped;
 * returns "—" when no subject can be averaged.
 */
export function computeGwa(subjects: GwaSubject[]): string {
  const graded = subjects.filter(
    (subject) => !isIncompleteGrade(subject.finalGrade) && subject.units > 0
  );
  if (graded.length === 0) return '—';

  const weighted = graded.reduce(
    (sum, subject) => sum + Number.parseFloat(subject.finalGrade as string) * subject.units,
    0
  );
  const units = graded.reduce((sum, subject) => sum + subject.units, 0);
  return (weighted / units).toFixed(2);
}

/** Human label for the score chip, e.g. "92/100". */
export function formatScore(score: number | null, maxScore: number | null): string {
  if (score === null || maxScore === null) return '—';
  return `${trimNumber(score)}/${trimNumber(maxScore)}`;
}

function trimNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

/** "Today", "Tomorrow", "3 days", or a short date. */
export function describeDueDate(iso: string | null, now: Date = new Date()): string {
  if (!iso) return '—';
  const due = new Date(iso);
  if (Number.isNaN(due.getTime())) return '—';

  const startOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startOf(due).getTime() - startOf(now).getTime()) / (24 * 60 * 60 * 1000)
  );

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';
  if (diffDays > 1 && diffDays <= 7) return `${diffDays} days`;

  return due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** True when the deadline is in the past. */
export function isOverdue(iso: string | null, now: Date = new Date()): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() < now.getTime();
}

/** Short date label, e.g. "Oct 25, 2024". */
export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Title-cases an enum value: "lab" -> "Lab". */
export function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Compact relative timestamp: "Just now", "2 hrs ago", "Yesterday", "Oct 22". */
export function timeAgo(iso: string | null, now: Date = new Date()): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hrs ago`;
  if (seconds < 172800) return 'Yesterday';
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
