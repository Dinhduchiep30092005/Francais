import type { McqSkill } from './types';

const THRESHOLDS: { nclc: number; CE: number; CO: number }[] = [
  { nclc: 10, CE: 549, CO: 549 },
  { nclc: 9, CE: 524, CO: 523 },
  { nclc: 8, CE: 499, CO: 503 },
  { nclc: 7, CE: 453, CO: 458 },
  { nclc: 6, CE: 406, CO: 398 },
  { nclc: 5, CE: 375, CO: 369 },
  { nclc: 4, CE: 342, CO: 331 },
];

/** NCLC level for a score; 3 stands for "below NCLC 4". */
export function nclcFor(skill: McqSkill, score: number): number {
  return THRESHOLDS.find((row) => score >= row[skill])?.nclc ?? 3;
}

export function nclcLabel(nclc: number): string {
  if (nclc >= 10) return 'NCLC 10+';
  if (nclc < 4) return 'NCLC < 4';
  return `NCLC ${nclc}`;
}

export function thresholdFor(skill: McqSkill, nclc: number): number | null {
  return THRESHOLDS.find((row) => row.nclc === nclc)?.[skill] ?? null;
}

export function nextLevel(skill: McqSkill, score: number) {
  const target = nclcFor(skill, score) + 1;
  const threshold = thresholdFor(skill, target);
  return threshold === null ? null : { points: threshold - score, label: nclcLabel(target) };
}

export function parseTargetNclc(target: string): number | null {
  const match = target.match(/NCLC\s*(\d+)/i);
  return match ? Number(match[1]) : null;
}
