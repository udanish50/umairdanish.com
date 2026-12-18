(() => {
  const list=document.getElementById('publication-list'); if(!list) return;
  const search=document.getElementById('publication-search');
  const count=document.getElementById('publication-count');
  const sort=document.getElementById('publication-sort');
  let pubs=[],filter='all',live=[];
  const params = new URLSearchParams(location.search);
  const area = document.getElementById('publication-area');
  const code = document.getElementById('publication-code');
  area.value = params.get('area') || '';
  if (area.selectedIndex < 0) area.value = '';
  code.checked = params.get('resource') === 'code';
  const preset = params.get('status') || params.get('type');
  const buttons = [...document.querySelectorAll('.filter-chip')];
  if (buttons.some(b => b.dataset.filter === preset)) filter = preset;
  const norm=s=>(s||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim();
  const similarity=(a,b)=>{const A=new Set(norm(a).split(' ').filter(Boolean)),B=new Set(norm(b).split(' ').filter(Boolean));let n=0;A.forEach(x=>B.has(x)&&n++);return n/Math.max(1,A.size,B.size)};
  function citations(p){if(p.scholar_citation_id){const a=live.find(x=>x.citation_id===p.scholar_citation_id);return a?Number(a.citations)||0:null}let exact=live.find(x=>norm(x.title)===norm(p.title)); if(exact) return Number(exact.citations)||0; let best=null,s=0; for(const x of live){const z=similarity(x.title,p.title);if(z>s){s=z;best=x}} return s>=.85?(Number(best?.citations)||0):null}
  function esc(s){return (s??'').toString().replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
  function reactionStrip(p){return `<div class="v143-reaction-strip" data-reader-reactions data-paper-slug="${esc(p.slug)}" aria-label="Reader response for ${esc(p.title)}"><div class="v143-reaction-actions" role="group" aria-label="React to this publication"><button class="v143-reaction" type="button" data-reaction="insightful" aria-pressed="false" title="Mark as insightful"><span aria-hidden="true">💡</span><span>Insightful</span><strong data-reaction-count="insightful">0</strong></button><button class="v143-reaction" type="button" data-reaction="useful" aria-pressed="false" title="Mark as useful"><span aria-hidden="true">👍</span><span>Useful</span><strong data-reaction-count="useful">0</strong></button><button class="v143-reaction" type="button" data-reaction="appreciated" aria-pressed="false" title="Show appreciation"><span aria-hidden="true">♥</span><span>Appreciate</span><strong data-reaction-count="appreciated">0</strong></button></div><span class="v146-reaction-status" data-reaction-status aria-live="polite"></span></div>`}
  function card(p) {
    const c = citations(p);
    const url = '/publications/' + p.slug + '/';
    const accepted = p.status === 'Accepted';
    const resources = [
      p.link && `<a href="${esc(p.link)}" target="_blank" rel="noopener">Paper ↗</a>`,
      p.pdf && `<a href="${esc(p.pdf)}" target="_blank" rel="noopener">PDF ↓</a>`,
      p.code && `<a href="${esc(p.code)}" target="_blank" rel="noopener">Code ↗</a>`,
      `<a href="${url}#citation" data-cite>Cite</a>`,
      `<a href="${url}" aria-label="Details for ${esc(p.title)}">Details →</a>`
    ].filter(Boolean).join('');
    return `<article class="archive-paper">
      <div class="archive-year">${p.year}</div>
      <div class="archive-main">
        <div class="archive-meta">
          <span class="archive-status${accepted ? ' accepted' : ''}">${accepted ? 'Accepted' : esc(p.type)}</span>
          <span>${esc(p.short_venue || p.venue)}</span>
          ${p.award ? `<span class="award-pill">${esc(p.award)}</span>` : ''}
        </div>
        <h2><a href="${url}">${esc(p.title)}</a></h2>
        <p>${esc(p.authors)}</p>
        <details class="responses"><summary>Reader reactions</summary>${reactionStrip(p)}</details>
      </div>
      <div class="archive-side">
        ${c === null ? '' : `<span class="cite-pill" data-scholar-citations data-title="${esc(p.title)}" data-citations="${c}">Cited by ${c}</span>`}
        <div class="archive-resources">${resources}</div>
      </div>
    </article>`;
  }
  const selection = ['hypernetworks-learnable-kernels', 'physics-guided-memory-network', 'kolmogorov-arnold-recurrent-network', 'glips', 'traceable-kan-malware'];
  function rank(p) {
    const index = selection.indexOf(p.slug);
    return index === -1 ? selection.length : index;
  }
  function render(){
    buttons.forEach(button => {
      const active = button.dataset.filter === filter;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const terms = norm(search.value).split(' ');
    const arr = pubs.filter(p => {
      if (area.value && !p.areas?.includes(area.value)) return false;
      if (code.checked && !p.code) return false;
      if (filter !== 'all' && (filter === 'Accepted' ? p.status : p.type) !== filter) return false;
      const text = [p.title, p.short_name, p.authors, p.venue, p.short_venue, p.details, p.topic, p.status, p.year].join(' ');
      const searchable = norm(text);
      return terms.every(term => searchable.includes(term));
    });
    const newest = (a,b) => b.year - a.year;
    const popular = (a,b) => citations(b) - citations(a);
    const orders = {
      newest,
      oldest: (a,b) => a.year - b.year,
      citations: (a,b) => popular(a,b) || newest(a,b),
      impact: (a,b) => rank(a) - rank(b) || newest(a,b) || popular(a,b)
    };
    arr.sort(orders[sort.value] || newest);
    list.innerHTML = arr.map(card).join('') || '<p>No publications match. Try a different search or filter.</p>';
    if (count) count.textContent = `${arr.length} publication${arr.length===1?'':'s'}`;
    dispatchEvent(new CustomEvent('publications:rendered',{detail:{count:arr.length}}));
  }
  Promise.all([fetch('/assets/data/publications.json').then(r=>r.json()),fetch('/assets/data/scholar-metrics.json?v='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}))]).then(([p,s])=>{pubs=p;live=s.articles||[];render()});
  function updateFilters() {
    const url = new URL(location.href);
    for (const key of ['type', 'status', 'area', 'resource']) url.searchParams.delete(key);
    if (filter !== 'all') url.searchParams.set(filter === 'Accepted' ? 'status' : 'type', filter);
    if (area.value) url.searchParams.set('area', area.value);
    if (code.checked) url.searchParams.set('resource', 'code');
    history.replaceState(null, '', url);
    render();
  }
  search.addEventListener('input', render);
  sort.addEventListener('change', render);
  area.addEventListener('change', updateFilters);
  code.addEventListener('change', updateFilters);
  buttons.forEach(button => button.addEventListener('click', () => {
    filter = button.dataset.filter;
    updateFilters();
  }));
  addEventListener('scholar:loaded',e=>{live=e.detail.articles||[];render()});
})();
