const strings = {
  ru: {
    title: 'Аккаунт учителя — Bilim AI',
    accountModes: 'Режим входа и регистрации', signInMode: 'Войти', registerMode: 'Зарегистрироваться',
    signIn: 'Войти', signInHelp: 'Введите email, чтобы получить одноразовый код.',
    adminSignIn: 'Вход в реестр учителей', adminHelp: 'Введите email, которому выдан доступ к реестру.',
    register: 'Регистрация учителя', registerHelp: 'Подтвердите свой email, затем укажите ФИО и номер телефона.',
    finishRegistration: 'Завершите регистрацию',
    registrationHelp: 'Укажите ФИО и номер телефона, чтобы завершить регистрацию.',
    email: 'Email', consent: 'Согласен на обработку данных для входа и ведения профиля.',
    privacy: 'Политика обработки данных', send: 'Получить код',
    checkTitle: 'Проверьте почту', checkHelp: 'Код отправлен на', demoCheck: 'Тестовый код для адреса',
    code: 'Шестизначный код', verify: 'Подтвердить', resend: 'Отправить снова', change: 'Изменить email',
    profile: 'Профиль учителя', login: 'Логин', name: 'ФИО', phone: 'Номер телефона',
    save: 'Сохранить профиль', create: 'Создать аккаунт', logout: 'Выйти', saved: 'Профиль сохранён.', registered: 'Аккаунт создан.',
    limit: 'Подождите перед повторным запросом кода.', delivery: 'Отправка письма пока недоступна.',
    emailError: 'Проверьте email.',
    demoEmailError: 'В пробной версии используйте email, оканчивающийся на .test.',
    codeError: 'Код неверный или истёк. Проверьте его или запросите новый.',
    nameError: 'Укажите ФИО буквами.', phoneError: 'Проверьте номер телефона с кодом страны.',
    consentError: 'Подтвердите согласие на обработку данных.',
    session: 'Войдите снова. Время сеанса истекло.', request: 'Не удалось выполнить запрос. Попробуйте ещё раз.'
  },
  kk: {
    title: 'Мұғалім аккаунты — Bilim AI',
    accountModes: 'Кіру немесе тіркелу режимі', signInMode: 'Кіру', registerMode: 'Тіркелу',
    signIn: 'Кіру', signInHelp: 'Бір реттік код алу үшін email мекенжайыңызды енгізіңіз.',
    adminSignIn: 'Мұғалімдер тізіліміне кіру', adminHelp: 'Тізілімге кіруге рұқсат берілген email мекенжайын енгізіңіз.',
    register: 'Мұғалімді тіркеу', registerHelp: 'Email мекенжайыңызды растаңыз, содан кейін аты-жөніңіз бен телефон нөміріңізді енгізіңіз.',
    finishRegistration: 'Тіркелуді аяқтаңыз',
    registrationHelp: 'Тіркелуді аяқтау үшін аты-жөніңіз бен телефон нөміріңізді енгізіңіз.',
    email: 'Email', consent: 'Кіру және профильді жүргізу үшін деректерімді өңдеуге келісемін.',
    privacy: 'Деректерді өңдеу саясаты', send: 'Код алу',
    checkTitle: 'Поштаңызды тексеріңіз', checkHelp: 'Код мына мекенжайға жіберілді', demoCheck: 'Мына мекенжайға арналған сынақ коды',
    code: 'Алты таңбалы код', verify: 'Растау', resend: 'Қайта жіберу', change: 'Email мекенжайын өзгерту',
    profile: 'Мұғалім профилі', login: 'Логин', name: 'Тегі, аты, әкесінің аты', phone: 'Телефон нөмірі',
    save: 'Профильді сақтау', create: 'Аккаунт ашу', logout: 'Шығу', saved: 'Профиль сақталды.', registered: 'Аккаунт ашылды.',
    limit: 'Кодты қайта сұрамас бұрын біраз күтіңіз.', delivery: 'Хат жіберу уақытша қолжетімсіз.',
    emailError: 'Email мекенжайын тексеріңіз.',
    demoEmailError: 'Сынақ нұсқасында .test деп аяқталатын email мекенжайын енгізіңіз.',
    codeError: 'Код қате немесе мерзімі өткен. Оны тексеріңіз не жаңа код сұраңыз.',
    nameError: 'Аты-жөніңізді әріптермен жазыңыз.', phoneError: 'Телефон нөмірін ел кодымен бірге тексеріңіз.',
    consentError: 'Деректерді өңдеуге келісіміңізді растаңыз.',
    session: 'Сеанс мерзімі аяқталды. Қайта кіріңіз.', request: 'Сұрауды орындау мүмкін болмады. Қайталап көріңіз.'
  }
};

const $ = id => document.getElementById(id);
const accountParams = new URLSearchParams(location.search);
const embedded = window.parent !== window && accountParams.get('view') === 'modal';
const adminLogin = !embedded && accountParams.get('next') === 'admin';
let language = localStorage.getItem('bilim-ai-language') === 'kk' ? 'kk' : 'ru';
let challenge = '';
let email = '';
let statusKey = '';
let busy = false;
let demo = false;
const modeButtons = document.querySelectorAll('[data-mode]');
const actionButtons = document.querySelectorAll('form button, [data-mode], [data-logout]');

function reportToSite(type, details = {}) {
  if (embedded) window.parent.postMessage({ type, ...details }, location.origin);
}

if (embedded) {
  document.documentElement.classList.add('account-embedded');
  const layout = document.querySelector('.account-layout');
  const fit = () => reportToSite('bilim-account-size', { height: Math.ceil(layout.getBoundingClientRect().height) });
  new ResizeObserver(fit).observe(layout);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') reportToSite('bilim-account-close');
  });
}

function translate() {
  const copy = strings[language];
  document.documentElement.lang = language;
  document.title = copy.title;
  for (const node of document.querySelectorAll('[data-text]')) node.textContent = copy[node.dataset.text];
  for (const node of document.querySelectorAll('[data-label]')) node.setAttribute('aria-label', copy[node.dataset.label]);
  $('status').textContent = copy[statusKey] || '';
}

function status(key, error = false) {
  statusKey = key;
  $('status').textContent = strings[language][key] || '';
  $('status').dataset.error = String(error);
}

function step(name, focus) {
  for (const key of ['email', 'code', 'profile']) $(key + '-step').hidden = key !== name;
  if (focus) $(focus).focus();
}

function selectMode(next) {
  for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === next));
  $('email-title').dataset.text = next;
  $('email-help').dataset.text = next + 'Help';
  status('');
  translate();
}

function renderProfileForm(isRegistration) {
  $('profile-title').dataset.text = isRegistration ? 'finishRegistration' : 'profile';
  $('profile-submit').dataset.text = isRegistration ? 'create' : 'save';
  $('registration-help').hidden = !isRegistration;
  translate();
}

function profile(data) {
  if (adminLogin) {
    location.replace('/admin/');
    return;
  }
  $('profile-email').textContent = data.email;
  $('full-name').value = data.profile?.fullName || '';
  $('phone').value = data.profile?.phone || '';
  $('code-form').reset();
  $('email-form').reset();
  email = '';
  challenge = '';
  const isRegistration = !data.profile;
  if (isRegistration) selectMode('register');
  renderProfileForm(isRegistration);
  step('profile', isRegistration ? 'full-name' : null);
  if (!isRegistration) reportToSite('bilim-account-session');
}

async function api(path = '', data) {
  const response = await fetch('/api/account' + path, data === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

const errorKeys = { email: 'emailError', code: 'codeError', name: 'nameError', phone: 'phoneError', consent: 'consentError' };

async function run(action) {
  if (busy) return;
  busy = true;
  for (const button of actionButtons) button.disabled = true;
  status('');
  try {
    await action();
  } catch (error) {
    const key = error.message === 'email' && demo ? 'demoEmailError'
      : errorKeys[error.message] || (['limit', 'delivery', 'session'].includes(error.message) ? error.message : 'request');
    if (key === 'session') step('email', 'email');
    status(key, true);
  } finally {
    busy = false;
    for (const button of actionButtons) button.disabled = false;
  }
}

async function requestCode(address) {
  const result = await api('/code', { email: address, language, consent: $('consent').checked });
  email = address;
  challenge = result.challenge;
  $('sent-email').textContent = email;
  $('code').value = '';
  step('code', 'code');
}

for (const button of modeButtons) {
  button.addEventListener('click', () => selectMode(button.dataset.mode));
}
$('email-form').addEventListener('submit', event => {
  event.preventDefault();
  run(() => requestCode($('email').value.trim()));
});
$('code-form').addEventListener('submit', event => {
  event.preventDefault();
  run(async () => profile(await api('/verify', { challenge, code: $('code').value.trim() })));
});
$('resend').addEventListener('click', () => run(() => requestCode(email)));
$('change-email').addEventListener('click', () => {
  challenge = '';
  $('code-form').reset();
  status('');
  step('email', 'email');
});
$('profile-form').addEventListener('submit', event => {
  event.preventDefault();
  run(async () => {
    const isRegistration = $('profile-submit').dataset.text === 'create';
    const data = await api('/profile', { fullName: $('full-name').value, phone: $('phone').value });
    $('full-name').value = data.profile.fullName;
    $('phone').value = data.profile.phone;
    if (isRegistration) renderProfileForm(false);
    status(isRegistration ? 'registered' : 'saved');
    reportToSite('bilim-account-session');
  });
});
$('logout').addEventListener('click', () => run(async () => {
  await api('/logout', {});
  $('profile-form').reset();
  $('profile-email').textContent = '';
  selectMode('signIn');
  step('email', 'email');
  reportToSite('bilim-account-session');
}));

if (adminLogin) {
  $('account-modes').hidden = true;
  $('email-title').dataset.text = 'adminSignIn';
  $('email-help').dataset.text = 'adminHelp';
}
translate();
createLanguageMenu($('language'), nextLanguage => {
  language = nextLanguage;
  localStorage.setItem('bilim-ai-language', language);
  translate();
});
run(async () => {
  const data = await api();
  demo = data.demo;
  if (demo) $('code-step').querySelector('[data-text="checkHelp"]').dataset.text = 'demoCheck';
  if (data.privacyUrl) {
    $('privacy').href = data.privacyUrl;
    $('privacy').hidden = false;
  }
  if (data.email) profile(data);
  translate();
});
