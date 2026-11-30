import type { Level, McqQuestion } from './types';

export const LEVELS: { level: Level; from: number; to: number; points: number }[] = [
  { level: 'A1', from: 1, to: 4, points: 3 },
  { level: 'A2', from: 5, to: 10, points: 9 },
  { level: 'B1', from: 11, to: 19, points: 15 },
  { level: 'B2', from: 20, to: 29, points: 21 },
  { level: 'C1', from: 30, to: 35, points: 26 },
  { level: 'C2', from: 36, to: 39, points: 33 },
];

export const MAX_SCORE = 699;

export function levelOf(n: number) {
  const found = LEVELS.find((level) => n >= level.from && n <= level.to);
  if (!found) throw new Error(`Question ${n} is outside the 1–39 scale`);
  return found;
}

export function gradeAttempt(questions: McqQuestion[], answers: Record<number, string>) {
  const levels = Object.fromEntries(
    LEVELS.map(({ level, from, to }) => [level, [0, to - from + 1]]),
  ) as Record<Level, [number, number]>;
  const wrong: number[] = [];
  let score = 0;
  let correct = 0;
  for (const question of questions) {
    if (answers[question.n] === question.answer) {
      const { level, points } = levelOf(question.n);
      score += points;
      correct += 1;
      levels[level][0] += 1;
    } else {
      wrong.push(question.n);
    }
  }
  return { score, correct, wrong, levels };
}
