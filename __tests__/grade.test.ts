import {
  computeGwa,
  describeDueDate,
  formatDate,
  formatScore,
  isIncompleteGrade,
  isOverdue,
  isPassingGrade,
  scorePercentage,
  scoreToGrade,
  timeAgo,
  titleCase,
} from '@/lib/grade';

describe('scoreToGrade', () => {
  it('maps percentages onto the 1.00–5.00 scale', () => {
    expect(scoreToGrade(100, 100)).toBe('1.00');
    expect(scoreToGrade(97, 100)).toBe('1.00');
    expect(scoreToGrade(93, 100)).toBe('1.25');
    expect(scoreToGrade(85, 100)).toBe('1.75');
    expect(scoreToGrade(65, 100)).toBe('3.00');
  });

  it('fails anything below 65%', () => {
    expect(scoreToGrade(64.9, 100)).toBe('5.00');
    expect(scoreToGrade(0, 100)).toBe('5.00');
  });

  it('handles fractional scores', () => {
    expect(scoreToGrade(45, 50)).toBe('1.50'); // 90%
    expect(scoreToGrade(24, 30)).toBe('2.25'); // 80%
  });

  it('returns a dash for unusable input', () => {
    expect(scoreToGrade(Number.NaN, 100)).toBe('—');
    expect(scoreToGrade(10, 0)).toBe('—');
  });
});

describe('scorePercentage', () => {
  it('rounds to one decimal and clamps', () => {
    expect(scorePercentage(45, 50)).toBe(90);
    expect(scorePercentage(1, 3)).toBe(33.3);
    expect(scorePercentage(120, 100)).toBe(100);
    expect(scorePercentage(-5, 100)).toBe(0);
  });
});

describe('isPassingGrade / isIncompleteGrade', () => {
  it('treats 1.00–3.00 as passing', () => {
    expect(isPassingGrade('1.00')).toBe(true);
    expect(isPassingGrade('3.00')).toBe(true);
    expect(isPassingGrade('3.25')).toBe(false);
    expect(isPassingGrade('5.00')).toBe(false);
    expect(isPassingGrade(null)).toBe(false);
  });

  it('flags blank, INC and non-numeric grades as incomplete', () => {
    expect(isIncompleteGrade(null)).toBe(true);
    expect(isIncompleteGrade('')).toBe(true);
    expect(isIncompleteGrade('INC')).toBe(true);
    expect(isIncompleteGrade('inc')).toBe(true);
    expect(isIncompleteGrade('1.50')).toBe(false);
  });
});

describe('computeGwa', () => {
  it('computes a unit-weighted average', () => {
    expect(
      computeGwa([
        { finalGrade: '1.00', units: 3 },
        { finalGrade: '2.00', units: 3 },
      ])
    ).toBe('1.50');
  });

  it('weights subjects with more units more heavily', () => {
    expect(
      computeGwa([
        { finalGrade: '1.00', units: 1 },
        { finalGrade: '3.00', units: 3 },
      ])
    ).toBe('2.50');
  });

  it('skips incomplete subjects', () => {
    expect(
      computeGwa([
        { finalGrade: '1.25', units: 3 },
        { finalGrade: 'INC', units: 3 },
        { finalGrade: null, units: 2 },
      ])
    ).toBe('1.25');
  });

  it('returns a dash when nothing can be averaged', () => {
    expect(computeGwa([])).toBe('—');
    expect(computeGwa([{ finalGrade: 'INC', units: 3 }])).toBe('—');
  });
});

describe('date helpers', () => {
  const now = new Date(2026, 9, 25, 12, 0, 0); // Oct 25 2026, local time

  it('describes nearby due dates', () => {
    expect(describeDueDate(new Date(2026, 9, 25, 23, 0).toISOString(), now)).toBe('Today');
    expect(describeDueDate(new Date(2026, 9, 26, 9, 0).toISOString(), now)).toBe('Tomorrow');
    expect(describeDueDate(new Date(2026, 9, 24, 9, 0).toISOString(), now)).toBe('Yesterday');
    expect(describeDueDate(new Date(2026, 9, 28, 9, 0).toISOString(), now)).toBe('3 days');
  });

  it('falls back to a short date further out', () => {
    expect(describeDueDate(new Date(2026, 10, 5, 9, 0).toISOString(), now)).toMatch(/Nov/);
    expect(describeDueDate(null, now)).toBe('—');
  });

  it('detects overdue deadlines', () => {
    expect(isOverdue(new Date(2026, 9, 24).toISOString(), now)).toBe(true);
    expect(isOverdue(new Date(2026, 9, 26).toISOString(), now)).toBe(false);
    expect(isOverdue(null, now)).toBe(false);
  });

  it('formats full dates', () => {
    expect(formatDate(new Date(2026, 9, 25).toISOString())).toMatch(/Oct 25, 2026/);
    expect(formatDate(null)).toBe('—');
  });

  it('formats relative timestamps', () => {
    expect(timeAgo(new Date(2026, 9, 25, 11, 59, 30).toISOString(), now)).toBe('Just now');
    expect(timeAgo(new Date(2026, 9, 25, 10, 0).toISOString(), now)).toBe('2 hrs ago');
    expect(timeAgo(new Date(2026, 9, 24, 10, 0).toISOString(), now)).toBe('Yesterday');
  });
});

describe('formatting helpers', () => {
  it('formats scores', () => {
    expect(formatScore(45, 50)).toBe('45/50');
    expect(formatScore(44.5, 50)).toBe('44.5/50');
    expect(formatScore(null, 50)).toBe('—');
  });

  it('title-cases enum values', () => {
    expect(titleCase('lab')).toBe('Lab');
    expect(titleCase('performance')).toBe('Performance');
  });
});
