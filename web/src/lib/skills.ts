import type { CSSProperties } from 'react';
import type { TFunction } from 'i18next';
import { BookOpen, Headphones, Mic, Pencil } from 'lucide-react';
import { isMcqAttempt, type Attempt, type Skill } from './types';
import { pad2 } from './time';

export const SKILLS: Skill[] = ['CE', 'CO', 'EE', 'EO'];
export const DURATION_MIN: Record<Skill, number> = { CE: 60, CO: 35, EE: 60, EO: 12 };
export const SKILL_ICON = { CE: BookOpen, CO: Headphones, EE: Pencil, EO: Mic };

export function skillVars(skill: Skill): CSSProperties {
  const key = skill.toLowerCase();
  return {
    '--sk': `var(--color-skill-${key}-main)`,
    '--sk-dark': `var(--color-skill-${key}-dark)`,
    '--sk-tint': `var(--color-skill-${key}-tint)`,
  } as CSSProperties;
}

export function sessionTitle(session: string, month: number, t: TFunction): string {
  return `${t(`m${month}`)} ${session.slice(0, 4)}`;
}

export function attemptTitle(attempt: Attempt, t: TFunction): string {
  if (isMcqAttempt(attempt)) return `${t('serie')} ${pad2(attempt.serie)}`;
  const month = Number(attempt.session.slice(5, 7));
  return `${sessionTitle(attempt.session, month, t)} · ${t('combinaison')} ${attempt.combo}`;
}

export const draftIdOf = (attempt: Attempt): string =>
  isMcqAttempt(attempt) ? pad2(attempt.serie) : `${attempt.session}.${attempt.combo}`;

export function examPath(attempt: Attempt): string {
  const skill = attempt.skill.toLowerCase();
  return isMcqAttempt(attempt)
    ? `/${skill}/${pad2(attempt.serie)}`
    : `/${skill}/${attempt.session}/${attempt.combo}`;
}
