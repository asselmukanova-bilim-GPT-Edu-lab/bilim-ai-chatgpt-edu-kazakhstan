const siteBack = document.querySelector('[data-site-back]');

siteBack?.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
      event.shiftKey || event.altKey || history.length <= 1) return;

  const currentEntry = window.navigation?.currentEntry;
  const previousUrl = currentEntry
    ? window.navigation.entries()[currentEntry.index - 1]?.url
    : document.referrer;
  if (!previousUrl) return;

  const siteRoot = new URL('.', siteBack.href);
  const previous = new URL(previousUrl, location.href);
  if (previous.origin !== siteRoot.origin || !previous.pathname.startsWith(siteRoot.pathname)) return;

  const accountPath = new URL('account/', siteRoot).pathname;
  const adminPath = new URL('admin/', siteRoot).pathname;
  if (previous.pathname.startsWith(accountPath) ||
      (location.pathname.startsWith(accountPath) && previous.pathname.startsWith(adminPath))) return;

  event.preventDefault();
  history.back();
});
