import type { TFunction } from 'i18next';
import { nclcLabel } from './nclc';
import { attemptTitle } from './skills';
import { ofSkill } from './stats';
import type { Exam, Settings } from './store';
import { addDays, daysBetween, isoDate } from './time';
import { isMcqAttempt, type Attempt, type McqAttempt } from './types';

export type NotifType = 'grade' | 'milestone' | 'reminder' | 'countdown' | 'content' | 'review';

export interface Notif {
  id: string;
  type: NotifType;
  title: string;
  date: string;
  to: string;
}

const COUNTDOWN_MARKS = [7, 14, 30];

// Every notification is derived from the learner's real data; grade and content ones need a backend.
export function buildNotifications(attempts: Attempt[], exam: Exam, settings: Settings, t: TFunction): Notif[] {
  const today = isoDate();
  const list: Notif[] = [];

  for (const skill of ['CE', 'CO'] as const) {
    let best = 3;
    for (const attempt of ofSkill<McqAttempt>(attempts, skill)) {
      if (attempt.nclc > best) {
        best = attempt.nclc;
        list.push({
          id: `milestone.${attempt.id}`,
          type: 'milestone',
          title: t('n_milestone', { l: nclcLabel(attempt.nclc), s: skill }),
          date: attempt.date,
          to: `/result/${attempt.id}`,
        });
      }
    }
  }

  const bySerie = new Map<string, McqAttempt[]>();
  for (const attempt of attempts.filter(isMcqAttempt)) {
    const key = `${attempt.skill}.${attempt.serie}`;
    bySerie.set(key, [...(bySerie.get(key) ?? []), attempt]);
  }
  for (const group of bySerie.values()) {
    const misses = new Map<number, number>();
    group.forEach((attempt) => attempt.wrong.forEach((n) => misses.set(n, (misses.get(n) ?? 0) + 1)));
    const repeated = [...misses.values()].filter((count) => count >= 2).length;
    const latest = group[group.length - 1];
    if (repeated > 0) {
      list.push({
        id: `review.${latest.id}`,
        type: 'review',
        title: t('n_review', { n: repeated, t: `${latest.skill} · ${attemptTitle(latest, t)}` }),
        date: latest.date,
        to: `/result/${latest.id}`,
      });
    }
  }

  if (settings.daily && !attempts.some((attempt) => isoDate(new Date(attempt.date)) === today)) {
    list.push({ id: `reminder.${today}`, type: 'reminder', title: t('n_reminder'), date: today, to: '/' });
  }

  if (settings.count && exam.date) {
    const days = daysBetween(today, exam.date);
    const mark = COUNTDOWN_MARKS.find((value) => days >= 0 && days <= value);
    if (mark !== undefined) {
      list.push({
        id: `countdown.${exam.date}.${mark}`,
        type: 'countdown',
        title: t('n_countdown', { n: days }),
        date: addDays(exam.date, -mark),
        to: '/account/goal',
      });
    }
  }

  return list.sort((a, b) => b.date.localeCompare(a.date));
}
