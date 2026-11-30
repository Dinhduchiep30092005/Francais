import express from 'express';
import { OAuth2Client } from 'google-auth-library';
import {
  SESSION_MS,
  createEmailUser,
  createSession,
  deleteOtherSessions,
  deleteSession,
  findUserByEmail,
  publicUser,
  setPassword,
  signInWithGoogle,
  userFromToken,
  verifyPassword,
} from './accounts.mjs';
import { db } from './db.mjs';

const PORT = Number(process.env.PORT ?? 8787);
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? '';
const COOKIE = 'palier_session';
const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.COOKIE_SECURE === '1',
  path: '/',
};
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;
const FEEDBACK_TYPES = ['fbBug', 'fbWrong', 'fbIdea'];
const STATE_KEY = /^palier\.(exam|examWidget|accountTab|settings|profile|notifRead|drafts\.[a-z0-9.-]+)$/;

const google = new OAuth2Client();
const app = express();
app.use(express.json({ limit: '1mb' }));

const fail = (res, status, error) => res.status(status).json({ error });
const validEmail = (email) => typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validPassword = (password) =>
  typeof password === 'string' && password.length >= MIN_PASSWORD && password.length <= MAX_PASSWORD;
const normalizeEmail = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');
const readToken = (req) => req.headers.cookie?.match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`))?.[1] ?? null;

function signIn(res, user) {
  res.cookie(COOKIE, createSession(user.id), { ...COOKIE_OPTIONS, maxAge: SESSION_MS });
  res.json({ user: publicUser(user) });
}

const failures = new Map();
const LIMIT_WINDOW_MS = 15 * 60 * 1000;
const LIMIT_MAX = 10;

function isLimited(key) {
  const entry = failures.get(key);
  if (!entry) return false;
  if (entry.resetAt < Date.now()) {
    failures.delete(key);
    return false;
  }
  return entry.count >= LIMIT_MAX;
}

function recordFailure(key) {
  if (failures.size > 10_000) failures.clear();
  const entry = failures.get(key);
  if (entry && entry.resetAt >= Date.now()) entry.count += 1;
  else failures.set(key, { count: 1, resetAt: Date.now() + LIMIT_WINDOW_MS });
}

app.use((req, _res, next) => {
  const token = readToken(req);
  req.token = token;
  req.user = token ? userFromToken(token) : undefined;
  next();
});

function requireUser(req, res, next) {
  if (!req.user) return fail(res, 401, 'unauthenticated');
  next();
}

app.get('/api/config', (_req, res) => res.json({ googleClientId: GOOGLE_CLIENT_ID }));

app.get('/api/me', (req, res) => res.json({ user: req.user ? publicUser(req.user) : null }));

app.post('/api/auth/register', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const { password, name } = req.body ?? {};
  const limitKey = `register|${req.ip}`;
  if (isLimited(limitKey)) return fail(res, 429, 'rate_limited');
  if (!validEmail(email)) return fail(res, 400, 'invalid_email');
  if (!validPassword(password)) return fail(res, 400, 'weak_password');
  recordFailure(limitKey); // every signup counts: hashing a password is deliberately expensive
  if (findUserByEmail(email)) return fail(res, 409, 'email_taken');
  signIn(res, await createEmailUser({ email, password, name: typeof name === 'string' ? name.trim().slice(0, 80) : '' }));
});

app.post('/api/auth/login', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  const limitKey = `login|${req.ip}|${email}`;
  if (isLimited(limitKey)) return fail(res, 429, 'rate_limited');
  const user = findUserByEmail(email);
  const ok = typeof password === 'string' && password.length <= MAX_PASSWORD && (await verifyPassword(password, user?.password_hash));
  if (!ok) {
    recordFailure(limitKey);
    return fail(res, 401, 'invalid_credentials');
  }
  failures.delete(limitKey);
  signIn(res, user);
});

app.post('/api/auth/google', async (req, res) => {
  if (!GOOGLE_CLIENT_ID) return fail(res, 503, 'google_failed');
  let payload;
  try {
    const ticket = await google.verifyIdToken({ idToken: req.body?.credential, audience: GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch (error) {
    console.warn('[palier] Google token rejected:', error.message);
    return fail(res, 401, 'google_failed');
  }
  const user = signInWithGoogle(payload);
  if (!user) return fail(res, 403, 'google_failed');
  signIn(res, user);
});

app.post('/api/auth/logout', (req, res) => {
  if (req.token) deleteSession(req.token);
  res.clearCookie(COOKIE, COOKIE_OPTIONS);
  res.status(204).end();
});

app.post('/api/me/password', requireUser, async (req, res) => {
  const { current, next } = req.body ?? {};
  const limitKey = `password|${req.user.id}`;
  if (isLimited(limitKey)) return fail(res, 429, 'rate_limited');
  if (!validPassword(next)) return fail(res, 400, 'weak_password');
  if (req.user.password_hash && !(typeof current === 'string' && (await verifyPassword(current, req.user.password_hash)))) {
    recordFailure(limitKey);
    return fail(res, 403, 'wrong_password');
  }
  const user = await setPassword(req.user.id, next);
  deleteOtherSessions(user.id, req.token);
  res.json({ user: publicUser(user) });
});

app.delete('/api/me', requireUser, (req, res) => {
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
  res.clearCookie(COOKIE, COOKIE_OPTIONS);
  res.status(204).end();
});

app.get('/api/state', requireUser, (req, res) => {
  const state = Object.fromEntries(
    db
      .prepare('SELECT key, value FROM user_state WHERE user_id = ?')
      .all(req.user.id)
      .map((row) => [row.key, row.value]),
  );
  const saved = db
    .prepare('SELECT data FROM attempts WHERE user_id = ? ORDER BY CAST(id AS INTEGER)')
    .all(req.user.id)
    .map((row) => JSON.parse(row.data));
  res.json({ state, attempts: saved });
});

app.put('/api/state/:key', requireUser, (req, res) => {
  const { key } = req.params;
  const value = req.body?.value;
  if (!STATE_KEY.test(key) || typeof value !== 'string') return fail(res, 400, 'invalid_state');
  db.prepare(
    `INSERT INTO user_state (user_id, key, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).run(req.user.id, key, value, new Date().toISOString());
  res.status(204).end();
});

app.delete('/api/state/:key', requireUser, (req, res) => {
  if (!STATE_KEY.test(req.params.key)) return fail(res, 400, 'invalid_state');
  db.prepare('DELETE FROM user_state WHERE user_id = ? AND key = ?').run(req.user.id, req.params.key);
  res.status(204).end();
});

app.post('/api/attempts', requireUser, (req, res) => {
  const attempt = req.body?.attempt;
  if (typeof attempt?.id !== 'string' || !/^\d+$/.test(attempt.id)) return fail(res, 400, 'invalid_attempt');
  db.prepare('INSERT OR IGNORE INTO attempts (user_id, id, data) VALUES (?, ?, ?)').run(
    req.user.id,
    attempt.id,
    JSON.stringify(attempt),
  );
  res.status(204).end();
});

app.post('/api/feedback', requireUser, (req, res) => {
  const { type, message } = req.body ?? {};
  if (!FEEDBACK_TYPES.includes(type) || typeof message !== 'string' || !message.trim() || message.length > 5000) {
    return fail(res, 400, 'invalid_feedback');
  }
  db.prepare('INSERT INTO feedback (user_id, type, message, created_at) VALUES (?, ?, ?, ?)').run(
    req.user.id,
    type,
    message.trim(),
    new Date().toISOString(),
  );
  res.status(204).end();
});

app.use('/api', (_req, res) => fail(res, 404, 'not_found'));

app.use((error, _req, res, _next) => {
  console.error('[palier]', error);
  if (!res.headersSent) fail(res, error.status && error.status < 500 ? error.status : 500, 'server_error');
});

app.listen(PORT, '127.0.0.1', () => console.log(`[palier] API on http://127.0.0.1:${PORT}`));
