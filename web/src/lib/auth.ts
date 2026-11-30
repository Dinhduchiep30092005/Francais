import { create } from 'zustand';
import { api, ApiError, setUnauthorizedHandler } from './api';
import { deleteUserRecordings } from './recordings';
import { clearUserData, loadJson, loadText, saveJson, saveText, writeRemote } from './storage';
import { useStore } from './store';
import { flushSync, startSync, stopSync } from './sync';
import type { Attempt } from './types';

export interface User {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  hasPassword: boolean;
  passwordChangedAt: string | null;
  googleLinked: boolean;
}

interface AuthState {
  status: 'loading' | 'anon' | 'authed' | 'unreachable';
  user: User | null;
  googleClientId: string;
}

export const useAuth = create<AuthState>(() => ({ status: 'loading', user: null, googleClientId: '' }));

const USER_KEY = 'palier.userId';

/** Loads the account's saved state into this browser before any screen reads it. */
async function enter(user: User) {
  const remote = await api<{ state: Record<string, string>; attempts: Attempt[] }>('/state');
  const sameUser = loadText(USER_KEY) === user.id;
  const localOnly = sameUser
    ? loadJson<Attempt[]>('palier.attempts', []).filter((local) => !remote.attempts.some((item) => item.id === local.id))
    : [];

  stopSync();
  clearUserData();
  Object.entries(remote.state).forEach(([key, value]) => writeRemote(key, value));
  saveText(USER_KEY, user.id);
  saveJson(
    'palier.attempts',
    [...remote.attempts, ...localOnly].sort((a, b) => Number(a.id) - Number(b.id)),
  );
  useStore.getState().reload();
  localOnly.forEach((attempt) => void api('/attempts', { method: 'POST', body: { attempt } }).catch(console.warn));
  startSync();
  useAuth.setState({ status: 'authed', user });
}

function leave() {
  stopSync();
  clearUserData();
  useStore.getState().reload();
  useAuth.setState({ status: 'anon', user: null });
}

// The session ended elsewhere, for example after a password change on another device.
setUnauthorizedHandler(() => {
  if (useAuth.getState().status === 'authed') leave();
});

export async function initAuth() {
  useAuth.setState({ status: 'loading' });
  try {
    const [{ user }, config] = await Promise.all([
      api<{ user: User | null }>('/me'),
      api<{ googleClientId: string }>('/config'),
    ]);
    useAuth.setState({ googleClientId: config.googleClientId });
    if (user) await enter(user);
    else leave();
  } catch (error) {
    console.error(error);
    useAuth.setState({ status: 'unreachable' });
  }
}

const authenticate = (path: string, body: unknown) =>
  api<{ user: User }>(path, { method: 'POST', body }).then(({ user }) => enter(user));

export const login = (email: string, password: string) => authenticate('/auth/login', { email, password });
export const register = (email: string, password: string, name: string) =>
  authenticate('/auth/register', { email, password, name });
export const loginWithGoogle = (credential: string) => authenticate('/auth/google', { credential });

export async function logout() {
  await flushSync();
  await api('/auth/logout', { method: 'POST' });
  leave();
  window.location.assign('/login');
}

export async function changePassword(current: string, next: string) {
  const { user } = await api<{ user: User }>('/me/password', { method: 'POST', body: { current, next } });
  useAuth.setState({ user });
}

export async function deleteAccount() {
  const userId = useAuth.getState().user?.id;
  await api('/me', { method: 'DELETE' });
  if (userId) await deleteUserRecordings(userId);
  leave();
  window.location.assign('/login');
}

export const errorCode = (error: unknown) => (error instanceof ApiError ? error.code : 'server_error');
