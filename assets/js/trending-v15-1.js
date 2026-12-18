(() => {
  'use strict';

  const API = 'https://umairdanish-reader-reactions.umairdanish.workers.dev';
  const VISITOR_KEY = 'ud-paper-reader:v15-1:visitor-id';

  function visitorId() {
    try {
      let id = localStorage.getItem(VISITOR_KEY);
      if (id) return id;
      id = (globalThis.crypto && typeof crypto.randomUUID === 'function')
        ? crypto.randomUUID()
        : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(VISITOR_KEY, id);
      return id;
    } catch (_) {
      return `session-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    }
  }

  async function api(path, options = {}) {
    const response = await fetch(`${API}${path}`, {
      cache: 'no-store',
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || `HTTP ${response.status}`);
    return data;
  }

  function currentPaperSlug() {
    const match = location.pathname.match(/^\/publications\/([a-z0-9-]+)\/?(?:index\.html)?$/i);
    return match ? match[1].toLowerCase() : '';
  }

  async function recordVisit() {
    const slug = currentPaperSlug();
    if (!slug) return;
    try {
      const result = await api('/visit', {
        method: 'POST',
        body: JSON.stringify({ slug, visitor_id: visitorId() })
      });
      window.dispatchEvent(new CustomEvent('reader-visit:recorded', { detail: result }));
    } catch (_) {}
  }

  function torontoMonthParts() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Toronto', year: 'numeric', month: '2-digit'
    }).formatToParts(new Date());
    return Object.fromEntries(parts.map(p => [p.type, p.value]));
  }

  function monthLabel() {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Toronto', month: 'long', year: 'numeric'
    }).format(new Date());
  }

  function monthKey() {
    const p = torontoMonthParts();
    return `${p.year}-${p.month}`;
  }

  function render(root, papers, counts) {
    const top = papers.map(p => ({...p, display: counts.get(p.slug)}))
      .filter(p => Number.isSafeInteger(p.display) && p.display > 0)
      .sort((a, b) => b.display - a.display || a.title.localeCompare(b.title))
      .slice(0, 5);
    if (!top.length) return;
    root.closest('section').hidden = false;

    root.classList.add('ud-trending-v15-1');
    root.innerHTML = `
      <div class="ud-trending-shell">
        <div class="ud-trending-head">
          <div>
            <p class="ud-trending-kicker">TRENDING ON THIS SITE</p>
            <h2 id="reader-interest-heading">Most-read papers</h2>
            <p class="ud-trending-intro">See which research is attracting attention across the site.</p>
          </div>
          <div class="ud-trending-month">${monthLabel()}</div>
        </div>
        <ol class="ud-trending-list">
          ${top.map((paper, index) => `
            <li class="ud-trending-row">
              <span class="ud-trending-rank" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
              <a class="ud-trending-paper" href="/publications/${paper.slug}/">
                <span class="ud-trending-title">${paper.title}</span>
                <span class="ud-trending-meta">Research paper</span>
              </a>
              <span class="ud-trending-score">
                <strong>${paper.display.toLocaleString()}</strong>
                <small>${paper.display === 1 ? 'visit' : 'visits'}</small>
              </span>
            </li>`).join('')}
        </ol>
        <div class="ud-trending-note">
          Each browser counts once per paper per day.
        </div>
      </div>`;
  }

  async function renderTrending() {
    const root = document.querySelector('[data-reader-interest-root]');
    if (!root) return;
    try {
      const [data, papers] = await Promise.all([
        api(`/trending?month=${encodeURIComponent(monthKey())}`),
        fetch('/assets/data/publications.json').then(response => response.json())
      ]);
      const counts = new Map((data.counts || []).map(row => [row.slug, Number(row.real_count)]));
      render(root, papers, counts);
    } catch (_) {
      // Omit the list if monthly readership data is unavailable.
    }
  }

  recordVisit();
  renderTrending();
})();
