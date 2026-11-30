const dateTime = new Intl.DateTimeFormat('ru-KZ', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Qyzylorda'
});
const formatTotal = new Intl.NumberFormat('ru-KZ');
const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => htmlEntities[character]);
}

function registry({ teachers, total, page, pageCount, demo }) {
  const rows = teachers.map(({ fullName, email, phone, registeredAt }) => `
    <tr><td>${escapeHtml(fullName)}</td><td>${escapeHtml(email)}</td><td>${escapeHtml(phone)}</td>
      <td><time datetime="${new Date(registeredAt).toISOString()}">${dateTime.format(registeredAt)}</time></td></tr>`).join('');
  return `<h1>Реестр учителей</h1>
    ${demo ? '<p class="demo-note">Демо-режим. Здесь отображаются тестовые регистрации этого запуска.</p>' : ''}
    <p class="registry-total">Всего зарегистрировано <strong>${formatTotal.format(total)}</strong></p>
    ${rows ? `<div class="table-scroll" tabindex="0" role="region" aria-label="Зарегистрированные учителя">
      <table>
        <thead><tr><th scope="col">ФИО</th><th scope="col">Email</th><th scope="col">Телефон</th><th scope="col">Дата регистрации (UTC+5)</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>` : '<p class="empty-state">Зарегистрированных учителей пока нет.</p>'}
    ${pageCount > 1 ? `<nav class="pagination" aria-label="Страницы реестра">
      ${page > 1 ? `<a href="?page=${page - 1}">Предыдущая</a>` : ''}
      <span>Страница ${page} из ${pageCount}</span>
      ${page < pageCount ? `<a href="?page=${page + 1}">Следующая</a>` : ''}
    </nav>` : ''}`;
}

export function adminPage(data) {
  const title = data ? 'Реестр учителей' : 'Доступ к реестру ограничен';
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>${title} — Bilim AI</title>
  <link rel="stylesheet" href="/mektep-theme.css">
  <link rel="stylesheet" href="/admin/admin.css">
  <link rel="stylesheet" href="/site-back.css?v=1">
  <script src="/site-back.js" defer></script>
</head>
<body>
  <header>
    <div class="registry-wrap registry-header">
      <a class="site-back" href="/" data-site-back>Назад</a>
      <a href="/" aria-label="Bilim AI — главная"><img src="/assets/bilim-ai-logo-dark.png" alt="Bilim AI" width="1665" height="841"></a>
      <form method="post" action="/admin/logout"><button type="submit">${data ? 'Выйти' : 'Войти под другим email'}</button></form>
    </div>
  </header>
  <main class="registry-wrap">
    ${data ? registry(data) : `<h1>${title}</h1><p>Войдите с email, которому выдан доступ администратора.</p>`}
  </main>
</body>
</html>`;
}
