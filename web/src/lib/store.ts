import { create } from 'zustand';
import { api } from './api';
import { loadJson, loadText, saveJson, saveText } from './storage';
import { isoDate } from './time';
import type { Attempt, Skill } from './types';

export interface Exam {
  date: string;
  target: string;
  setAt: string;
  type: string;
  skills: Record<Skill, string>;
  mins: number;
}

export interface Settings {
  grade: boolean;
  daily: boolean;
  remindAt: string;
  count: boolean;
  newt: boolean;
  weekly: boolean;
  autoNext: boolean;
  timer: boolean;
  size: number;
}

export interface Profile {
  name: string;
  phone: string;
  country: string;
  nativeLang: string;
  photo: string;
}

const DEFAULT_EXAM: Exam = {
  date: '',
  target: '',
  setAt: '',
  type: 'TCF Canada',
  skills: { CE: '', CO: '', EE: '', EO: '' },
  mins: 60,
};

const DEFAULT_SETTINGS: Settings = {
  grade: true,
  daily: true,
  remindAt: '20:00',
  count: true,
  newt: true,
  weekly: false,
  autoNext: false,
  timer: true,
  size: 17,
};

const DEFAULT_PROFILE: Profile = { name: '', phone: '', country: '', nativeLang: '', photo: '' };

function loadPersisted() {
  return {
    exam: { ...DEFAULT_EXAM, ...loadJson('palier.exam', {}) },
    examWidget: (loadText('palier.examWidget') === 'open' ? 'open' : 'closed') as 'open' | 'closed',
    accountTab: loadText('palier.accountTab') ?? 'profile',
    settings: { ...DEFAULT_SETTINGS, ...loadJson('palier.settings', {}) },
    profile: { ...DEFAULT_PROFILE, ...loadJson('palier.profile', {}) },
    attempts: loadJson<Attempt[]>('palier.attempts', []),
    notifRead: loadJson<string[]>('palier.notifRead', []),
  };
}

interface Store extends ReturnType<typeof loadPersisted> {
  reload: () => void;
  updateExam: (patch: Partial<Exam>) => void;
  setExamWidget: (state: 'open' | 'closed') => void;
  setAccountTab: (tab: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  addAttempt: (attempt: Attempt) => void;
  markRead: (ids: string[]) => void;
}

export const useStore = create<Store>((set, get) => ({
  ...loadPersisted(),

  reload: () => set(loadPersisted()),
  updateExam: (patch) => {
    const previous = get().exam;
    const dateChanged = patch.date !== undefined && patch.date !== previous.date;
    const exam = { ...previous, ...patch, setAt: dateChanged ? isoDate() : previous.setAt };
    saveJson('palier.exam', exam);
    set({ exam });
  },
  setExamWidget: (examWidget) => {
    saveText('palier.examWidget', examWidget);
    set({ examWidget });
  },
  setAccountTab: (accountTab) => {
    saveText('palier.accountTab', accountTab);
    set({ accountTab });
  },
  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    saveJson('palier.settings', settings);
    set({ settings });
  },
  updateProfile: (patch) => {
    const profile = { ...get().profile, ...patch };
    saveJson('palier.profile', profile);
    set({ profile });
  },
  addAttempt: (attempt) => {
    const attempts = [...get().attempts, attempt];
    saveJson('palier.attempts', attempts);
    set({ attempts });
    void api('/attempts', { method: 'POST', body: { attempt } }).catch(console.warn);
  },
  markRead: (ids) => {
    const notifRead = [...new Set([...get().notifRead, ...ids])];
    saveJson('palier.notifRead', notifRead);
    set({ notifRead });
  },
}));
