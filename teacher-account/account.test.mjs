import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createAccountServer } from './server.mjs';

test('teacher signs in with email, saves a profile and retrieves it on a later sign-in', async t => {
  const origin = 'https://account.example.test';
  let delivered;
  const server = createAccountServer({
    origin, secret: 'test-secret', dbPath: ':memory:',
    deliver(email, code, language) { delivered = { email, code, language }; },
    privacyUrl: 'https://account.example.test/privacy',
    demo: true,
    adminEmails: [' Admin@Example.Test ']
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());

  const base = 'http://127.0.0.1:' + server.address().port;
  const site = (path, cookie, method = 'GET') => fetch(base + path, {
    method, redirect: 'manual', headers: cookie ? { Cookie: cookie } : {}
  });
  const route = (path, data, cookie, requestOrigin = origin) => fetch(base + '/api/account' + path, {
    method: data === undefined ? 'GET' : 'POST',
    headers: {
      ...(data === undefined ? {} : { 'Content-Type': 'application/json', Origin: requestOrigin }),
      ...(cookie ? { Cookie: cookie } : {})
    },
    body: data === undefined ? undefined : JSON.stringify(data)
  });
  const signup = { email: ' Teacher@Example.Test ', language: 'kk', consent: true };
  const home = await fetch(base + '/');
  assert.equal(home.status, 200);
  const homeHead = await site('/', undefined, 'HEAD');
  assert.equal(homeHead.status, 200);
  assert.match(homeHead.headers.get('content-type'), /^text\/html/);
  assert.equal(await homeHead.text(), '');
  const homeHtml = await home.text();
  const accountLink = homeHtml.match(/<a\s+id="account"\s+href="(account\/)"/)?.[1];
  assert.ok(accountLink, 'The home page links to the teacher account');
  assert.match(homeHtml, /<body\b[^>]+data-teacher-accounts/);
  assert.match(homeHtml, /<dialog id="teacher-account-dialog"/);
  for (const path of ['/about.html', '/materials.html', '/plugins.html']) {
    assert.equal((await site(path)).status, 200, path);
  }
  const teacherPages = [
    '/webinars.html',
    '/administrative-support.html',
    '/presentations/interactive-materials/materials/extra/prompt-bricks.html?lang=kk'
  ];
  for (const path of teacherPages) {
    const result = await site(path);
    assert.equal(result.status, 302, path);
    assert.equal(result.headers.get('location'), '/?material=' + encodeURIComponent(path));
    assert.match(result.headers.get('cache-control'), /no-store/);
  }
  const normalizedRedirect = await site('/%57ebinars.html?lang=kk');
  assert.equal(normalizedRedirect.headers.get('location'), '/?material=%2Fwebinars.html%3Flang%3Dkk');
  const privateHead = await site('/webinars.html', undefined, 'HEAD');
  assert.equal(privateHead.status, 302);
  assert.equal(privateHead.headers.get('location'), '/?material=%2Fwebinars.html');
  const teacherResources = [
    '/webinars.js', '/presentation-gallery.js', '/prompt-constructor.js', '/assets/presentations/school-ru-cover.webp',
    '/presentations/interactive-materials/materials/water-cycle-ru/index.html'
  ];
  for (const path of teacherResources) {
    assert.equal((await site(path)).status, 401, path);
  }
  const accountPage = await fetch(new URL(accountLink, home.url));
  assert.equal(accountPage.status, 200);
  assert.match(accountPage.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(await accountPage.text(), /id="email-form"/);
  const modalPage = await fetch(new URL(accountLink + '?view=modal', home.url));
  assert.equal(modalPage.status, 200);
  assert.match(modalPage.headers.get('content-security-policy'), /frame-ancestors 'self';/);
  assert.equal((await route('/profile', { fullName: 'Тест Учитель', phone: '+77000000000' })).status, 401);
  assert.equal((await route('/code', signup, '', 'https://other.example.test')).status, 403);
  assert.equal((await route('/code', { ...signup, consent: false })).status, 400);
  assert.equal((await route('/code', { ...signup, email: 'teacher@example.com' })).status, 400);

  const signInRequired = await site('/admin/');
  assert.equal(signInRequired.status, 302);
  assert.equal(signInRequired.headers.get('location'), '/account/?next=admin');
  const adminCode = await route('/code', { ...signup, email: 'admin@example.test' });
  assert.equal(adminCode.status, 200);
  const adminLogin = await route('/verify', { ...await adminCode.json(), code: delivered.code });
  assert.equal(adminLogin.status, 200);
  assert.deepEqual(await adminLogin.json(), { email: 'admin@example.test', profile: null });
  const adminCookie = adminLogin.headers.get('set-cookie').split(';')[0];
  const emptyRegistry = await site('/admin/', adminCookie);
  assert.equal(emptyRegistry.status, 200);
  assert.match(await emptyRegistry.text(), /Зарегистрированных учителей пока нет/);

  const response = await route('/code', signup);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.deepEqual(Object.keys(payload), ['challenge']);
  assert.equal(delivered.email, 'teacher@example.test');
  assert.equal(delivered.language, 'kk');
  assert.match(delivered.code, /^\d{6}$/);
  assert.equal((await route('/code', signup)).status, 429);
  const wrong = delivered.code === '000000' ? '999999' : '000000';
  assert.equal((await route('/verify', { challenge: payload.challenge, code: wrong })).status, 400);

  const verify = await route('/verify', { challenge: payload.challenge, code: delivered.code });
  assert.equal(verify.status, 200);
  assert.deepEqual(await verify.json(), { email: 'teacher@example.test', profile: null });
  const cookieHeader = verify.headers.get('set-cookie');
  assert.match(cookieHeader, /HttpOnly; Path=\/; SameSite=Lax; Max-Age=\d+; Secure/);
  const cookie = cookieHeader.split(';')[0];
  assert.equal((await site('/administrative-support.html', cookie)).status, 302);
  assert.equal((await site('/prompt-constructor.js', cookie)).status, 401);
  assert.equal((await route('/verify', { challenge: payload.challenge, code: delivered.code })).status, 400);

  const save = await route('/profile', { fullName: '  Айдана   Тестова ', phone: '8 (700) 000-00-00' }, cookie);
  assert.equal(save.status, 200);
  const expected = { fullName: 'Айдана Тестова', phone: '+77000000000' };
  assert.deepEqual((await save.json()).profile, expected);
  const teacherRegistry = await site('/admin/', cookie);
  assert.equal(teacherRegistry.status, 403);
  assert.doesNotMatch(await teacherRegistry.text(), /Айдана Тестова|teacher@example\.test/);
  const registry = await site('/admin/', adminCookie);
  assert.equal(registry.status, 200);
  assert.equal(registry.headers.get('cache-control'), 'private, no-store');
  assert.equal(registry.headers.get('vary'), 'Cookie');
  assert.equal(registry.headers.get('referrer-policy'), 'same-origin');
  const rows = await registry.text();
  assert.match(rows, /Айдана Тестова[\s\S]*teacher@example\.test[\s\S]*\+77000000000[\s\S]*<time datetime=/);
  assert.match(rows, /Всего зарегистрировано <strong>1<\/strong>/);
  assert.doesNotMatch(rows, /admin@example\.test/);
  assert.equal((await site('/webinars.html', cookie, 'HEAD')).status, 200);
  for (const path of [...teacherPages, ...teacherResources]) {
    const result = await site(path, cookie);
    assert.equal(result.status, 200, path);
    assert.equal(result.headers.get('cache-control'), 'private, no-store');
    assert.equal(result.headers.get('vary'), 'Cookie');
    await result.body.cancel();
  }
  assert.equal((await route('/logout', {}, cookie)).status, 200);
  assert.equal((await (await route('', undefined, cookie)).json()).email, null);
  assert.equal((await site('/webinars.html', cookie)).status, 302);

  const adminLogout = requestOrigin => fetch(base + '/admin/logout', {
    method: 'POST', redirect: 'manual', headers: { Origin: requestOrigin, Cookie: adminCookie }
  });
  assert.equal((await adminLogout('https://other.example.test')).status, 403);
  const signedOut = await adminLogout(origin);
  assert.equal(signedOut.status, 303);
  assert.equal(signedOut.headers.get('location'), '/account/?next=admin');
  assert.equal((await site('/admin/', adminCookie)).status, 302);

  const originalDateNow = Date.now;
  const later = originalDateNow() + 60_001;
  Date.now = () => later;
  try {
    const next = await (await route('/code', signup)).json();
    const resumed = await route('/verify', { challenge: next.challenge, code: delivered.code });
    assert.equal(resumed.status, 200);
    assert.deepEqual((await resumed.json()).profile, expected);

    const locked = await (await route('/code', { ...signup, email: 'another@example.test' })).json();
    const incorrect = delivered.code === '000000' ? '999999' : '000000';
    for (let attempt = 0; attempt < 5; attempt++) {
      assert.equal((await route('/verify', { challenge: locked.challenge, code: incorrect })).status, 400);
    }
    assert.equal((await route('/verify', { challenge: locked.challenge, code: delivered.code })).status, 400);
  } finally {
    Date.now = originalDateNow;
  }
});

test('file-backed SQLite retains the profile and session across a restart and expires credentials', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'bilimai-account-test-'));
  const dbPath = join(directory, 'teachers.sqlite');
  const origin = 'https://account.example.test';
  const email = 'persistence@example.test';
  const profile = { fullName: 'Айдана Тестова', phone: '+77000000000' };
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  let code;
  let server;
  let base;

  async function start() {
    server = createAccountServer({
      origin, dbPath, secret: 'test-secret',
      privacyUrl: origin + '/privacy',
      deliver(_email, sentCode) { code = sentCode; }
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = 'http://127.0.0.1:' + server.address().port;
  }

  async function stop() {
    if (!server?.listening) return;
    const closed = once(server, 'close');
    server.close();
    await closed;
  }

  t.after(async () => {
    await stop();
    await unlink(dbPath);
    await rmdir(directory);
  });

  const request = (path, data, cookie) => fetch(base + '/api/account' + path, {
    method: data ? 'POST' : 'GET',
    headers: {
      ...(data ? { 'Content-Type': 'application/json', Origin: origin } : {}),
      ...(cookie ? { Cookie: cookie } : {})
    },
    body: data ? JSON.stringify(data) : undefined
  });

  const signup = { email, consent: true };
  const minute = 60_000;
  await start();
  const initial = await request('/code', signup);
  assert.equal(initial.status, 200);
  const { challenge } = await initial.json();
  now += 10 * minute;
  assert.equal((await request('/verify', { challenge, code })).status, 400);

  const retry = await request('/code', signup);
  assert.equal(retry.status, 200);
  const verified = await request('/verify', { ...await retry.json(), code });
  assert.equal(verified.status, 200);
  const cookie = verified.headers.get('set-cookie').split(';')[0];
  assert.equal((await request('/profile', { ...profile, phone: '123' }, cookie)).status, 400);
  assert.equal((await request('/profile', profile, cookie)).status, 200);

  await stop();
  await start();
  const restored = await (await request('', undefined, cookie)).json();
  assert.equal(restored.email, email);
  assert.deepEqual(restored.profile, profile);

  now += 14 * 24 * 60 * minute;
  const expired = await (await request('', undefined, cookie)).json();
  assert.equal(expired.email, null);
  assert.equal(expired.profile, null);

  const login = await request('/code', signup);
  assert.equal(login.status, 200);
  const signedIn = await request('/verify', { ...await login.json(), code });
  assert.deepEqual(await signedIn.json(), { email, profile });
});
