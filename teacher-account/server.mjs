import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { dirname, extname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { adminPage } from './admin-page.mjs';

const minute = 60_000;
const codeLifetime = 10 * minute;
const sessionLifetime = 14 * 24 * 60 * minute;
const teachersPerPage = 50;
const resources = new Map([
  ['/admin/admin.css', ['./admin.css', 'text/css; charset=utf-8']],
  ['/account/', ['./login.html', 'text/html; charset=utf-8']],
  ['/account/account.css', ['./account.css', 'text/css; charset=utf-8']],
  ['/account/account.js', ['./account.js', 'text/javascript; charset=utf-8']],
  ['/account/book.js', ['./book.js', 'text/javascript; charset=utf-8']],
  ['/account/knowledge-book.js', ['./knowledge-book.js', 'text/javascript; charset=utf-8']],
  ['/account/vendor/three/three.module.min.js', ['./vendor/three/three.module.min.js', 'text/javascript; charset=utf-8']],
  ['/account/vendor/three/three.core.min.js', ['./vendor/three/three.core.min.js', 'text/javascript; charset=utf-8']],
  ['/account/vendor/three/RoomEnvironment.js', ['./vendor/three/RoomEnvironment.js', 'text/javascript; charset=utf-8']],
  ['/account/site.css', ['../dist/styles.css', 'text/css; charset=utf-8']],
  ['/account/mektep-theme.css', ['../dist/mektep-theme.css', 'text/css; charset=utf-8']],
  ['/account/logo.png', ['../dist/assets/bilim-ai-logo-light.png', 'image/png']]
]);
const publicTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'], ['.jpg', 'image/jpeg'], ['.webp', 'image/webp'],
  ['.svg', 'image/svg+xml'], ['.ttf', 'font/ttf'], ['.gif', 'image/gif'],
  ['.txt', 'text/plain; charset=utf-8'], ['.pdf', 'application/pdf'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
]);
const teacherPages = new Set([
  '/webinars.html',
  '/administrative-support.html',
  '/presentations/interactive-materials/materials/extra/prompt-bricks.html'
]);
const teacherScripts = new Set(['/webinars.js', '/presentation-gallery.js', '/prompt-constructor.js']);

function siteFilePath(path) {
  const file = path === '/' ? '/index.html' : path;
  let decoded;
  try { decoded = decodeURIComponent(file); } catch { return null; }
  if (!/^\/(?:[\p{L}\p{N}][\p{L}\p{N} ._-]*\/)*[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(decoded)) return null;
  if (/[ .](?:\/|$)/.test(decoded)) return null;
  return decoded;
}

async function serveSiteFile(file, response) {
  const normalized = file.toLowerCase();
  const type = publicTypes.get(extname(normalized));
  if (!type) return false;
  try {
    const resource = file.split('/').map(encodeURIComponent).join('/');
    const source = await readFile(new URL('../dist' + resource, import.meta.url));
    const body = normalized === '/index.html'
      ? source.toString('utf8').replace('<body id="top">', '<body id="top" data-teacher-accounts>')
      : source;
    response.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' }).end(body);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
    throw error;
  }
}

function normalEmail(value) {
  if (typeof value !== 'string') return '';
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@,;<>]+@[^\s@,;<>.]+(?:\.[^\s@,;<>.]+)+$/.test(email) ? email : '';
}

function normalPhone(value) {
  if (typeof value !== 'string' || !/^[+\d().\s-]{7,32}$/.test(value)) return '';
  const phone = value.replace(/[().\s-]/g, '');
  if (/^[78]\d{10}$/.test(phone)) return '+7' + phone.slice(1);
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : '';
}

async function readJson(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] || '')) {
    throw Object.assign(new Error('Expected JSON'), { status: 415 });
  }
  const parts = [];
  let length = 0;
  for await (const part of request) {
    length += part.length;
    if (length > 4096) {
      throw Object.assign(new Error('Body too large'), { status: 413 });
    }
    parts.push(part);
  }
  try {
    const value = JSON.parse(Buffer.concat(parts).toString('utf8'));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {}
  throw Object.assign(new Error('Invalid JSON'), { status: 400 });
}

export function createAccountServer({ origin, secret, dbPath, deliver, privacyUrl, demo = false, adminEmails = [] }) {
  const db = new DatabaseSync(dbPath);
  const admins = new Set(adminEmails.map(normalEmail).filter(Boolean));
  const secure = new URL(origin).protocol === 'https:';
  const cookieName = secure ? '__Host-bilim_account' : 'bilim_account';
  const digest = value => createHmac('sha256', secret).update(value).digest('hex');
  const tokenHash = token => createHash('sha256').update(token).digest('hex');
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS codes (
      id TEXT PRIMARY KEY, email TEXT NOT NULL, hash TEXT NOT NULL,
      expires INTEGER NOT NULL, created INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS codes_email_created ON codes(email, created);
    CREATE TABLE IF NOT EXISTS email_limits (
      id TEXT PRIMARY KEY, period INTEGER NOT NULL, sent INTEGER NOT NULL, last_sent INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS teachers (
      email TEXT PRIMARY KEY, full_name TEXT NOT NULL, phone TEXT NOT NULL,
      registered_at INTEGER NOT NULL, consent_at INTEGER NOT NULL, consent_policy TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS teachers_registered ON teachers(registered_at DESC, email);
    CREATE TABLE IF NOT EXISTS sessions (
      hash TEXT PRIMARY KEY, email TEXT NOT NULL, expires INTEGER NOT NULL
    );
  `);

  const q = {
    expireCodes: db.prepare('DELETE FROM codes WHERE expires <= ?'),
    expireSessions: db.prepare('DELETE FROM sessions WHERE expires <= ?'),
    expireLimits: db.prepare('DELETE FROM email_limits WHERE last_sent <= ?'),
    limit: db.prepare('SELECT * FROM email_limits WHERE id = ?'),
    countSend: db.prepare(`INSERT INTO email_limits VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET period=excluded.period, sent=excluded.sent, last_sent=excluded.last_sent`),
    deleteEmailCodes: db.prepare('DELETE FROM codes WHERE email = ?'),
    addCode: db.prepare('INSERT INTO codes (id,email,hash,expires,created) VALUES (?, ?, ?, ?, ?)'),
    deleteCode: db.prepare('DELETE FROM codes WHERE id = ?'),
    tryCode: db.prepare('UPDATE codes SET tries = tries + 1 WHERE id = ? AND expires > ? AND tries < 5'),
    redeem: db.prepare('DELETE FROM codes WHERE id = ? AND hash = ? AND expires > ? AND tries <= 5 RETURNING email'),
    addSession: db.prepare('INSERT INTO sessions VALUES (?, ?, ?)'),
    session: db.prepare('SELECT email FROM sessions WHERE hash = ? AND expires > ?'),
    deleteSession: db.prepare('DELETE FROM sessions WHERE hash = ?'),
    profile: db.prepare('SELECT full_name AS fullName, phone FROM teachers WHERE email = ?'),
    teacherCount: db.prepare('SELECT COUNT(*) AS total FROM teachers'),
    listTeachers: db.prepare(`SELECT email, full_name AS fullName, phone, registered_at AS registeredAt
      FROM teachers ORDER BY registered_at DESC, email LIMIT ? OFFSET ?`),
    saveProfile: db.prepare(`INSERT INTO teachers VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(email) DO UPDATE SET full_name=excluded.full_name, phone=excluded.phone`)
  };
  const clients = new Map();

  function throttleClient(ip, now) {
    const previous = clients.get(ip);
    if (previous?.until > now) return ++previous.requests <= 12;
    for (const [key, bucket] of clients) if (bucket.until <= now) clients.delete(key);
    if (clients.size >= 5000) return false;
    clients.set(ip, { requests: 1, until: now + 10 * minute });
    return true;
  }

  function json(response, status, value) {
    response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(value));
  }

  function sessionFrom(request, now) {
    const raw = request.headers.cookie?.split(/;\s*/).find(value => value.startsWith(cookieName + '='))
      ?.slice(cookieName.length + 1);
    if (!raw || !/^[a-f0-9]{64}$/.test(raw)) return null;
    const hash = tokenHash(raw);
    const session = q.session.get(hash, now);
    return session ? { hash, email: session.email } : null;
  }

  function sessionCookie(response, token, age) {
    response.setHeader('Set-Cookie', `${cookieName}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`);
  }

  async function handle(request, response) {
    const url = new URL(request.url, origin);
    const path = url.pathname;
    const readOnly = request.method === 'GET' || request.method === 'HEAD';
    if (readOnly && !resources.has(path)) {
      const file = siteFilePath(path);
      const normalized = file?.toLowerCase();
      const teacherPage = teacherPages.has(normalized);
      if (teacherPage || teacherScripts.has(normalized) ||
          normalized?.startsWith('/presentations/') || normalized?.startsWith('/assets/presentations/')) {
        response.setHeader('Cache-Control', 'private, no-store');
        response.setHeader('Vary', 'Cookie');
        const session = sessionFrom(request, Date.now());
        if (!session || !q.profile.get(session.email)) {
          if (teacherPage) {
            response.writeHead(302, { Location: '/?material=' + encodeURIComponent(normalized + url.search) }).end();
            return;
          }
          return json(response, 401, { error: 'registration_required' });
        }
      }
      if (file && await serveSiteFile(file, response)) return;
    }

    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    const embedded = readOnly && path === '/account/' && url.searchParams.get('view') === 'modal';
    response.setHeader('Content-Security-Policy', `default-src 'self'; frame-ancestors ${embedded ? "'self'" : "'none'"}; form-action 'self'; base-uri 'none'`);
    if (readOnly && path === '/account') {
      response.writeHead(302, { Location: '/account/' }).end();
      return;
    }
    const resource = resources.get(path);
    if (readOnly && resource) {
      const body = await readFile(new URL(resource[0], import.meta.url));
      response.writeHead(200, { 'Content-Type': resource[1] }).end(body);
      return;
    }

    const now = Date.now();
    const session = sessionFrom(request, now);
    if (readOnly && path === '/admin') {
      response.writeHead(302, { Location: '/admin/' }).end();
      return;
    }
    if (readOnly && path === '/admin/') {
      if (!session) {
        response.writeHead(302, { Location: '/account/?next=admin' }).end();
        return;
      }
      const allowed = admins.has(session.email);
      response.setHeader('Cache-Control', 'private, no-store');
      response.setHeader('Vary', 'Cookie');
      response.setHeader('Referrer-Policy', 'same-origin');
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      if (!allowed) {
        response.writeHead(403).end(adminPage());
        return;
      }
      const { total } = q.teacherCount.get();
      const pageCount = Math.max(1, Math.ceil(total / teachersPerPage));
      const requested = Number(url.searchParams.get('page'));
      const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, pageCount) : 1;
      const teachers = q.listTeachers.all(teachersPerPage, (page - 1) * teachersPerPage);
      response.writeHead(200).end(adminPage({ teachers, total, page, pageCount, demo }));
      return;
    }
    if (request.method === 'POST' && path === '/admin/logout') {
      if (request.headers.origin !== origin) return json(response, 403, { error: 'origin' });
      if (session) q.deleteSession.run(session.hash);
      sessionCookie(response, '', 0);
      response.writeHead(303, { Location: '/account/?next=admin' }).end();
      return;
    }
    if (readOnly && path === '/api/account') {
      return json(response, 200, {
        demo, privacyUrl, email: session?.email || null,
        profile: session ? q.profile.get(session.email) || null : null
      });
    }
    if (request.method !== 'POST' || !path.startsWith('/api/account/')) {
      return json(response, 404, { error: 'not_found' });
    }
    if (request.headers.origin !== origin) return json(response, 403, { error: 'origin' });
    const body = await readJson(request);

    if (path === '/api/account/code') {
      const email = normalEmail(body.email);
      if (!email || (demo && !email.endsWith('.test'))) return json(response, 400, { error: 'email' });
      if (body.consent !== true) return json(response, 400, { error: 'consent' });
      const proxyIP = request.headers['x-real-ip'];
      const clientIP = secure && typeof proxyIP === 'string' && isIP(proxyIP) ? proxyIP : request.socket.remoteAddress;
      if (!throttleClient(clientIP, now)) return json(response, 429, { error: 'limit' });
      q.expireCodes.run(now);
      q.expireSessions.run(now);
      q.expireLimits.run(now - 60 * minute);
      const key = digest('rate:' + email);
      const rate = q.limit.get(key);
      const period = rate && rate.period > now - 60 * minute ? rate.period : now;
      const sent = period === now ? 0 : rate.sent;
      if ((rate && rate.last_sent > now - minute) || sent >= 5) {
        return json(response, 429, { error: 'limit' });
      }
      const id = randomBytes(24).toString('hex');
      const code = String(randomInt(1_000_000)).padStart(6, '0');
      q.countSend.run(key, period, sent + 1, now);
      q.deleteEmailCodes.run(email);
      q.addCode.run(id, email, digest(id + ':' + code), now + codeLifetime, now);
      try {
        await deliver(email, code, body.language === 'kk' ? 'kk' : 'ru');
      } catch {
        q.deleteCode.run(id);
        console.error('Email delivery failed. Check SMTP configuration.');
        return json(response, 503, { error: 'delivery' });
      }
      return json(response, 200, { challenge: id });
    }

    if (path === '/api/account/verify') {
      if (typeof body.challenge !== 'string' || !/^[a-f0-9]{48}$/.test(body.challenge) ||
          typeof body.code !== 'string' || !/^\d{6}$/.test(body.code)) {
        return json(response, 400, { error: 'code' });
      }
      if (!q.tryCode.run(body.challenge, now).changes) return json(response, 400, { error: 'code' });
      const result = q.redeem.get(body.challenge, digest(body.challenge + ':' + body.code), now);
      if (!result) return json(response, 400, { error: 'code' });
      const token = randomBytes(32).toString('hex');
      q.addSession.run(tokenHash(token), result.email, now + sessionLifetime);
      if (session) q.deleteSession.run(session.hash);
      sessionCookie(response, token, Math.floor(sessionLifetime / 1000));
      return json(response, 200, { email: result.email, profile: q.profile.get(result.email) || null });
    }

    if (path === '/api/account/logout') {
      if (session) q.deleteSession.run(session.hash);
      sessionCookie(response, '', 0);
      return json(response, 200, { signedOut: true });
    }
    if (!session) return json(response, 401, { error: 'session' });
    if (path === '/api/account/profile') {
      const fullName = typeof body.fullName === 'string' ? body.fullName.trim().replace(/\s+/gu, ' ') : '';
      const phone = normalPhone(body.phone);
      if (fullName.length < 3 || fullName.length > 120 || !/^[\p{L}\p{M} .\-'’]+$/u.test(fullName)) {
        return json(response, 400, { error: 'name' });
      }
      if (!phone) return json(response, 400, { error: 'phone' });
      q.saveProfile.run(session.email, fullName, phone, now, now, privacyUrl || 'local-demo');
      return json(response, 200, { profile: q.profile.get(session.email) });
    }
    return json(response, 404, { error: 'not_found' });
  }

  const server = createServer((request, response) => {
    handle(request, response).catch(error => {
      if (!response.headersSent) json(response, error.status || 500, { error: 'request' });
      else response.end();
      if (!error.status) console.error('Account request failed.');
    });
  });
  server.requestTimeout = 15_000;
  server.on('close', () => db.close());
  return server;
}

async function start() {
  const demo = process.argv.includes('--demo');
  const port = Number(process.env.PORT || (demo ? 4187 : 4190));
  const origin = demo ? `http://127.0.0.1:${port}` : new URL(process.env.PUBLIC_ORIGIN).origin;
  const secret = demo ? randomBytes(32).toString('hex') : process.env.AUTH_SECRET;
  const dbPath = demo ? ':memory:' : process.env.DB_PATH;
  const privacyUrl = demo ? null : new URL(process.env.PRIVACY_URL).href;
  const adminEmails = demo ? ['admin@example.test'] : (process.env.ADMIN_EMAILS || '').split(',');
  if (!demo && (!origin.startsWith('https:') || !privacyUrl.startsWith('https:') ||
      !secret || !/^[a-f0-9]{64,}$/i.test(secret) || !dbPath || dbPath === ':memory:')) {
    throw new Error('Configure HTTPS, the privacy notice, a private DB path and a random 32-byte hex secret.');
  }

  let deliver = (_email, code) => console.info(`Local test email code: ${code}`);
  if (!demo) {
    const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, EMAIL_FROM } = process.env;
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !normalEmail(EMAIL_FROM)) {
      throw new Error('Configure an approved SMTP sender.');
    }
    const { default: nodemailer } = await import('nodemailer');
    const smtpPort = Number(process.env.SMTP_PORT || 587);
    const mail = nodemailer.createTransport({
      host: SMTP_HOST, port: smtpPort, secure: smtpPort === 465, requireTLS: smtpPort !== 465,
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
      connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000
    });
    await mail.verify();
    await mkdir(dirname(dbPath), { recursive: true });
    deliver = (email, code, language) => mail.sendMail({
      from: { address: EMAIL_FROM }, to: { address: email },
      subject: language === 'kk' ? 'Bilim AI кіру коды' : 'Код входа в Bilim AI',
      text: language === 'kk' ? `Кіру коды: ${code}. Код 10 минут жарамды.` : `Код входа: ${code}. Код действует 10 минут.`
    });
  }
  const server = createAccountServer({ origin, secret, dbPath, deliver, privacyUrl, demo, adminEmails });
  server.listen(port, '127.0.0.1', () => console.info(`Bilim AI: ${origin}/`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch(() => {
    console.error('Could not start the account service. Check local configuration and SMTP.');
    process.exitCode = 1;
  });
}
