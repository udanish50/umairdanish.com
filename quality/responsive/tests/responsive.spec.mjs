import { test, expect } from '@playwright/test';
import { discoverRoutes, canonicalViewports, fastViewports } from '../routes.mjs';
const routes=discoverRoutes();
const viewports=process.env.RESPONSIVE_FULL==='1'?canonicalViewports:fastViewports;

async function isolateExternalNetwork(page){
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname)||['data:','blob:'].includes(u.protocol)) return route.continue();
  return route.abort();
 });
}

for(const viewport of viewports){
 test.describe(viewport.name,()=>{
  test.use({viewport:{width:viewport.width,height:viewport.height}});
  for(const route of routes){
   test(`${route} reflows without page overflow`,async({page})=>{
    await isolateExternalNetwork(page);
    await page.goto(route,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>document.fonts?.ready).catch(()=>{});

    const report=await page.evaluate(()=>{
      const doc=document.documentElement,body=document.body;
      const viewportWidth=doc.clientWidth;
      const offenders=[];
      for(const el of document.querySelectorAll('body *')){
        const cs=getComputedStyle(el);
        if(cs.position==='fixed'||cs.position==='absolute') continue;
        if(cs.display==='none'||cs.visibility==='hidden') continue;
        const r=el.getBoundingClientRect();
        if(r.width>0 && (r.right>viewportWidth+2 || r.left<-2)){
          const parent=el.parentElement?getComputedStyle(el.parentElement):null;
          if(parent && ['auto','scroll'].includes(parent.overflowX)) continue;
          offenders.push({tag:el.tagName,cls:el.className?.toString().slice(0,90)||'',left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width)});
          if(offenders.length>=8) break;
        }
      }
      const bodyFont=parseFloat(getComputedStyle(body).fontSize);
      const h1=document.querySelector('h1');
      const h1Font=h1?parseFloat(getComputedStyle(h1).fontSize):null;
      return {
        docOverflow:doc.scrollWidth-doc.clientWidth,
        bodyOverflow:body.scrollWidth-body.clientWidth,
        bodyFont,h1Font,offenders,
        literalSlashN:(body.innerText||'').trimStart().startsWith('\\n'),
      };
    });

    expect(report.docOverflow,JSON.stringify(report.offenders,null,2)).toBeLessThanOrEqual(2);
    expect(report.bodyOverflow,JSON.stringify(report.offenders,null,2)).toBeLessThanOrEqual(2);
    expect(report.literalSlashN).toBe(false);
    expect(report.bodyFont).toBeGreaterThanOrEqual(14);
    expect(report.bodyFont).toBeLessThanOrEqual(18.5);
    if(report.h1Font!==null){
      expect(report.h1Font).toBeGreaterThanOrEqual(22);
      expect(report.h1Font).toBeLessThanOrEqual(66);
    }

    const badMedia=await page.evaluate(()=>[...document.querySelectorAll('img,video,canvas,svg')]
      .filter(el=>{const r=el.getBoundingClientRect();return r.width>document.documentElement.clientWidth+2})
      .slice(0,5).map(el=>({tag:el.tagName,cls:el.className?.toString()||'',width:Math.round(el.getBoundingClientRect().width)})));
    expect(badMedia,JSON.stringify(badMedia,null,2)).toEqual([]);

    if(viewport.width<=430){
      const undersized=await page.evaluate(()=>{
        const sel='button,.btn,.button,.hc-btn,.tool-button,.menu-toggle,.hc-menu-toggle,input[type="button"],input[type="submit"]';
        return [...document.querySelectorAll(sel)].filter(el=>{
          const cs=getComputedStyle(el); if(cs.display==='none'||cs.visibility==='hidden') return false;
          const r=el.getBoundingClientRect(); return r.width>0&&r.height>0&&r.height<40;
        }).slice(0,8).map(el=>({tag:el.tagName,cls:el.className?.toString()||'',height:Math.round(el.getBoundingClientRect().height)}));
      });
      expect(undersized,JSON.stringify(undersized,null,2)).toEqual([]);
    }
   });
  }
 });
}

// Verify user journeys in addition to the viewport matrix.
for (const width of [390, 1440]) {
  test(`Portfolio navigation and archive filters at ${width}px`, async ({ page }) => {
    await isolateExternalNetwork(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Search website' }).click();
    const dialog = page.getByRole('dialog', { name: 'Search website' });
    await dialog.getByRole('searchbox').fill('Linear Lens');
    await expect(dialog.locator('a[href="/publications/linear-lens/"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    if (width === 390) await page.getByLabel('Open navigation').click();
    await page.getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('link', { name: 'Publications' }).click();
    const data = await (await page.request.get('/assets/data/publications.json')).json();
    const articles = page.locator('.archive-paper');
    await expect(articles).toHaveCount(data.length);
    await page.getByLabel('Search publications').fill('Linear Lens');
    await expect(articles).toHaveCount(data.filter(p => /linear lens/i.test(p.title)).length);
    await page.getByLabel('Search publications').clear();
    for (const label of ['Journal', 'Conference', 'Accepted']) {
      const filter = page.getByRole('button', { name: label, exact: true });
      await filter.click();
      await expect(filter).toHaveAttribute('aria-pressed', 'true');
      await expect(articles).toHaveCount(data.filter(p => p.type === label || p.status === label).length);
    }
    await page.reload();
    await expect(page.getByRole('button', { name: 'Accepted', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(articles).toHaveCount(data.filter(p => p.status === 'Accepted').length);
  });
}

for (const width of [390, 1440]) {
  test(`Research topics open matching publications at ${width}px`, async ({page}) => {
    await isolateExternalNetwork(page);
    await page.setViewportSize({width, height:900});
    const papers = await (await page.request.get('/assets/data/publications.json')).json();
    await page.goto('/');
    await page.locator('.discipline a').click();
    await expect(page).toHaveURL(/\/research\.html$/);
    const topics = await page.locator('.research-theme').evaluateAll(nodes => nodes.map(n => n.id));
    expect(topics).toHaveLength(4);
    for (const topic of topics) {
      await page.locator(`.area-jumps a[href="#${topic}"]`).click();
      const section = page.locator('#' + topic);
      const expected = papers.filter(p => p.areas?.includes(topic));
      expect(expected.length).toBeGreaterThan(0);
      const links = await section.locator('.method-line a, .representative a').evaluateAll(nodes => nodes.map(n => n.pathname));
      expect(links.length).toBeGreaterThan(3);
      for (const link of links) expect(expected.map(p => '/publications/' + p.slug + '/')).toContain(link);
      await section.locator('.area-link').click();
      await expect(page.locator('#publication-area')).toHaveValue(topic);
      await expect(page.locator('.archive-paper')).toHaveCount(expected.length);
      await page.locator('#publication-code').check();
      await expect(page.locator('.archive-paper')).toHaveCount(expected.filter(p => p.code).length);
      await page.reload();
      await expect(page.locator('#publication-code')).toBeChecked();
      await page.locator('#publication-code').uncheck();
      await page.locator('#publication-area').selectOption('');
      await expect(page.locator('.archive-paper')).toHaveCount(papers.length);
      await page.goto('/research.html');
    }
    await page.locator('.method-line a').first().click();
    await expect(page).toHaveURL(/\/publications\/linear-lens\/$/);
  });
}
