// Cite links still point to each paper's permanent citation anchor without JS.
(() => {
  if (!window.HTMLDialogElement) return;
  let entries;
  const modal = document.createElement('dialog');
  modal.className = 'citation-modal';
  modal.setAttribute('aria-labelledby', 'cite-title');
  modal.innerHTML = `<div>
    <header><h2 id="cite-title">Cite this paper</h2><button type="button" aria-label="Close citation" autofocus>×</button></header>
    <pre tabindex="0"><code></code></pre>
    <footer><button type="button" aria-live="polite">Copy BibTeX</button><a>Download .bib ↓</a></footer>
  </div>`;
  const code = modal.querySelector('code');
  const copy = modal.querySelector('footer button');
  const download = modal.querySelector('a');
  modal.querySelector('header button').onclick = () => modal.close();
  modal.onclick = e => { if (e.target === modal) modal.close(); };
  modal.onclose = () => {
    URL.revokeObjectURL(download.href);
    modal.remove();
  };
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      copy.textContent = 'Copied';
    } catch {
      getSelection().selectAllChildren(code);
      copy.textContent = 'Selected for copying';
    }
  };
  async function loadEntries() {
    const response = await fetch('/assets/docs/publications.bib');
    if (!response.ok) throw Error('Bibliography unavailable');
    const text = await response.text();
    return text.trim().split(/\n(?=@)/);
  }
  document.addEventListener('click', async e => {
    const link = e.target.closest('a[data-cite]');
    if (!link || e.defaultPrevented || e.button || e.altKey || e.shiftKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    try {
      entries ||= loadEntries();
      const record = (await entries).find(entry => entry.includes('url = {https://umairdanish.com' + link.pathname + '}'));
      if (!record) throw Error('Missing citation');
      if (!link.isConnected || modal.open) return;
      code.textContent = record.trim();
      copy.textContent = 'Copy BibTeX';
      download.href = URL.createObjectURL(new Blob([code.textContent + '\n'], {type: 'application/x-bibtex'}));
      download.download = link.pathname.split('/')[2] + '.bib';
      document.body.append(modal);
      modal.showModal();
    } catch {
      entries = null;
      location.assign(link.href);
    }
  });
})();
