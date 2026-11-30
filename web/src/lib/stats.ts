import { addDays, daysBetween, isoDate } from './time';
import { isMcqAttempt, type Attempt, type McqAttempt, type Skill } from './types';

export const newestFirst = (attempts: Attempt[]) => [...attempts].reverse();

export const ofSkill = <T extends Attempt = Attempt>(attempts: Attempt[], skill: Skill) =>
  attempts.filter((attempt) => attempt.skill === skill) as T[];

const practiceDays = (attempts: Attempt[]) => new Set(attempts.map((attempt) => isoDate(new Date(attempt.date))));

export function currentStreak(attempts: Attempt[]): number {
  const days = practiceDays(attempts);
  let day = isoDate();
  if (!days.has(day)) day = addDays(day, -1);
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

export function longestStreak(attempts: Attempt[]): number {
  const days = [...practiceDays(attempts)].sort();
  let longest = 0;
  let run = 0;
  days.forEach((day, index) => {
    run = index > 0 && daysBetween(days[index - 1], day) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  return longest;
}

export function activityByDay(attempts: Attempt[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const attempt of attempts) {
    const day = isoDate(new Date(attempt.date));
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return counts;
}

export function levelAccuracy(attempts: Attempt[]) {
  const totals = new Map<string, [number, number]>();
  for (const attempt of attempts.filter(isMcqAttempt)) {
    for (const [level, [correct, total]] of Object.entries(attempt.levels)) {
      const row = totals.get(level) ?? [0, 0];
      totals.set(level, [row[0] + correct, row[1] + total]);
    }
  }
  return totals;
}

export function mcqSummary(attempts: McqAttempt[]) {
  if (attempts.length === 0) return { best: null, average: null, latest: null };
  const scores = attempts.map((attempt) => attempt.score);
  return {
    best: Math.max(...scores),
    average: Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length),
    latest: attempts[attempts.length - 1],
  };
}
