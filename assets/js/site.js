(() => {
  const toggle = document.querySelector('.hc-menu-toggle');
  const nav = document.querySelector('#primary');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }
  toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  document.addEventListener('click', event => {
    if (!event.target.closest('.mast') || event.target.closest('.mast a')) setMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('.mast')) setMenu(false);
  });
  matchMedia('(max-width:960px)').addEventListener('change', () => setMenu(false));
  document.querySelectorAll('.reveal').forEach(item => item.classList.add('visible'));
  document.querySelectorAll('.copy-text').forEach(button => {
    const label = button.textContent;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
        button.textContent = 'Copied';
        setTimeout(() => { button.textContent = label; }, 1700);
      } catch {
        const code = button.closest('.paper-bib')?.querySelector('code');
        if (code) getSelection().selectAllChildren(code);
        button.textContent = code ? 'Selected for copying' : button.dataset.copy;
        setTimeout(() => { button.textContent = label; }, 2500);
      }
    });
  });

  const finder = document.querySelector('.finder');
  const field = finder.querySelector('input');
  const matches = finder.querySelector('.matches');
  let records;
  function render() {
    const query = field.value.toLowerCase().trim();
    matches.replaceChildren();
    if (!records) return;
    const hits = records.filter(item => !query ||
      [item.title, item.summary, ...item.tags || []].join(' ').toLowerCase().includes(query)
    ).slice(0, 12);
    if (!hits.length) matches.textContent = 'No results. Try a different title or keyword.';
    for (const item of hits) {
      const link = document.createElement('a');
      const kind = document.createElement('small');
      kind.textContent = item.kind;
      link.href = item.url;
      link.append(kind, item.title);
      matches.append(link);
    }
  }
  async function openSearch() {
    setMenu(false);
    finder.showModal();
    field.select();
    if (!records) {
      matches.textContent = 'Loading search…';
      try {
        const response = await fetch('/assets/data/search-index.json');
        if (!response.ok) throw Error();
        records = await response.json();
      } catch {
        matches.textContent = 'Could not load search. Close and reopen to retry.';
        return;
      }
    }
    render();
  }
  document.querySelector('.find-site').addEventListener('click', openSearch);
  field.addEventListener('input', render);
  finder.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      finder.close();
    } else if (event.key === 'Enter' && event.target === field) {
      event.preventDefault();
      matches.querySelector('a')?.click();
    }
  });
  finder.addEventListener('click', event => {
    if (event.target === finder || event.target.closest('a')) finder.close();
  });
  window.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openSearch();
    }
    if (event.key === 'Escape' && !event.defaultPrevented && nav.classList.contains('open')) {
      setMenu(false);
      toggle.focus();
    }
  });
  if ('serviceWorker' in navigator) window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
})();
