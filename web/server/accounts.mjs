import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db } from './db.mjs';

const scrypt = promisify(scryptCallback);
const SCRYPT = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const KEY_LENGTH = 32;
export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const now = () => new Date().toISOString();

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEY_LENGTH, SCRYPT);
  return `${salt.toString('base64')}$${key.toString('base64')}`;
}

// Used for unknown accounts so a failed login takes the same time either way.
const dummyHash = hashPassword(randomBytes(16).toString('hex'));

export async function verifyPassword(password, stored) {
  const [salt, expected] = (stored ?? (await dummyHash)).split('$');
  const key = await scrypt(password, Buffer.from(salt, 'base64'), KEY_LENGTH, SCRYPT);
  return timingSafeEqual(key, Buffer.from(expected, 'base64')) && Boolean(stored);
}

export function publicUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    emailVerified: Boolean(row.email_verified),
    hasPassword: Boolean(row.password_hash),
    passwordChangedAt: row.password_changed_at,
    googleLinked: Boolean(row.google_sub),
  };
}

export const findUserByEmail = (email) => db.prepare('SELECT * FROM users WHERE email = ?').get(email);
export const findUserById = (id) => db.prepare('SELECT * FROM users WHERE id = ?').get(id);

export async function createEmailUser({ email, name, password }) {
  const id = randomUUID();
  const time = now();
  db.prepare(
    'INSERT INTO users (id, email, name, password_hash, password_changed_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, email, name, await hashPassword(password), time, time);
  return findUserById(id);
}

export async function setPassword(userId, password) {
  db.prepare('UPDATE users SET password_hash = ?, password_changed_at = ? WHERE id = ?').run(
    await hashPassword(password),
    now(),
    userId,
  );
  return findUserById(userId);
}

/** Finds or creates the account for a verified Google identity. Returns null if the email is unverified. */
export function signInWithGoogle({ sub, email, name, email_verified: verified }) {
  const known = db.prepare('SELECT * FROM users WHERE google_sub = ?').get(sub);
  if (known) return known;
  if (!verified || !email) return null;

  const normalized = email.toLowerCase();
  const existing = findUserByEmail(normalized);
  if (existing) {
    // Password signups never prove email ownership, so someone may have pre-registered this address.
    // Google has proved who owns it: the old password and its sessions stop working.
    db.prepare(
      'UPDATE users SET google_sub = ?, email_verified = 1, password_hash = NULL, password_changed_at = NULL WHERE id = ?',
    ).run(sub, existing.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(existing.id);
    return findUserById(existing.id);
  }

  const id = randomUUID();
  db.prepare('INSERT INTO users (id, email, name, google_sub, email_verified, created_at) VALUES (?, ?, ?, ?, 1, ?)').run(
    id,
    normalized,
    name ?? '',
    sub,
    now(),
  );
  return findUserById(id);
}

export function createSession(userId) {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  const token = randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    sha256(token),
    userId,
    Date.now() + SESSION_MS,
  );
  return token;
}

export function userFromToken(token) {
  return db
    .prepare(
      `SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ?`,
    )
    .get(sha256(token), Date.now());
}

export const deleteSession = (token) => db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));

export const deleteOtherSessions = (userId, token) =>
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?').run(userId, sha256(token));
