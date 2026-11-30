export type McqSkill = 'CE' | 'CO';
export type WriteSkill = 'EE' | 'EO';
export type Skill = McqSkill | WriteSkill;
export type Level = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export interface McqQuestion {
  n: number;
  answer: string;
  options: string[];
  question?: string;
  document?: [string, boolean][];
  explanation?: string;
  audio?: string;
  image?: string | null;
  transcript?: string | null;
}

export interface Serie {
  skill: McqSkill;
  serie: number;
  questions: McqQuestion[];
}

export interface Task {
  t: number;
  min?: number;
  max?: number;
  seconds?: number;
  suggested: string;
  prompt: string;
  title: string | null;
  documents: { label: string; text: string }[];
  needsReview?: boolean;
}

export interface Session {
  skill: WriteSkill;
  session: string;
  month: number;
  combinaisons: { k: number; tasks: Task[] }[];
}

export interface DataIndex {
  CE: { serie: number; questions: number }[];
  CO: { serie: number; questions: number }[];
  EE: { session: string; month: number; combinaisons: number }[];
  EO: { session: string; month: number; combinaisons: number }[];
}

export interface McqAttempt {
  id: string;
  skill: McqSkill;
  serie: number;
  answers: Record<number, string>;
  score: number;
  nclc: number;
  correct: number;
  wrong: number[];
  levels: Record<Level, [number, number]>;
  usedSec: number;
  date: string;
}

export interface WriteAttempt {
  id: string;
  skill: WriteSkill;
  session: string;
  combo: number;
  texts?: Record<number, string>;
  takes?: Record<number, number>;
  usedSec: number;
  date: string;
}

export type Attempt = McqAttempt | WriteAttempt;

export const isMcqAttempt = (attempt: Attempt): attempt is McqAttempt =>
  attempt.skill === 'CE' || attempt.skill === 'CO';
