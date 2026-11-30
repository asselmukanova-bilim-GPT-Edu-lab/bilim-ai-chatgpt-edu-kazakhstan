function createLanguageMenu(placeholder, onChange) {
  if (!placeholder) return;

  const picker = document.createElement('details');
  picker.className = 'language-picker';
  picker.innerHTML = `<summary>
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>
    <span></span>
    <svg class="language-chevron" aria-hidden="true" width="11" height="7" viewBox="0 0 12 8" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m2 2 4 4 4-4"/></svg>
  </summary><ul class="language-options"></ul>`;

  const trigger = picker.querySelector('summary');
  const current = trigger.querySelector('span');
  const options = picker.querySelector('ul');
  const names = { ru: 'Русский', kk: 'Қазақша' };
  for (const [code, label] of Object.entries(names)) {
    const item = document.createElement('li');
    const locale = code === 'kk' ? 'kk-KZ' : 'ru-RU';
    item.innerHTML = `<button type="button" lang="${locale}" data-locale="${code}">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m3 8 3 3 7-7"/></svg>
      <span>${label}</span>
    </button>`;
    options.append(item);
  }

  function reflectLanguage() {
    const active = document.documentElement.lang === 'kk' ? 'kk' : 'ru';
    current.textContent = names[active];
    trigger.setAttribute('aria-label', active === 'kk' ? 'Сайт тілі: Қазақша' : 'Язык сайта: Русский');
    for (const button of options.querySelectorAll('button')) {
      if (button.dataset.locale === active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
  }

  options.addEventListener('click', event => {
    const selected = event.target.closest('button');
    if (!selected) return;
    if (selected.dataset.locale !== document.documentElement.lang) onChange(selected.dataset.locale);
    reflectLanguage();
    picker.open = false;
    trigger.focus();
  });
  picker.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !picker.open) return;
    event.preventDefault();
    picker.open = false;
    trigger.focus();
  });
  document.addEventListener('click', event => {
    if (!picker.contains(event.target)) picker.open = false;
  });

  reflectLanguage();
  placeholder.replaceWith(picker);
}
