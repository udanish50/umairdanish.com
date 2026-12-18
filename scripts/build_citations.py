"""Generate the download and per-paper BibTeX from the publication archive."""
from html import escape
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
BIB = ROOT / 'assets/docs/publications.bib'


def bib_entry(paper, key):
    journal = paper['type'] == 'Journal'
    kind = 'article' if journal else 'inproceedings'
    authors = re.split(r', (?:and )?| and ', paper['authors'])
    fields = {
        'author': ' and '.join(authors),
        'title': '{' + paper['title'] + '}',
        'journal' if journal else 'booktitle': paper['venue'],
        'year': str(paper['year']),
    }
    for name, pattern in [('volume', r'Vol\. (\d+)'), ('number', r'No\. (\d+)'),
                          ('pages', r'pp\. (\d+[-–]\d+)'), ('eid', r'Article (\d+)')]:
        match = re.search(pattern, paper['details'])
        if match:
            fields[name] = re.sub('[-–]', '--', match.group(1))
    if paper.get('doi'):
        fields['doi'] = paper['doi']
    if paper['status'] == 'Accepted':
        fields['note'] = re.split(r'[;·,]', paper['details'])[0].strip()
        if fields['note'].startswith('Accepted July'):
            fields['note'] = 'Accepted for publication'
    fields['url'] = 'https://umairdanish.com/publications/' + paper['slug'] + '/'
    values = ',\n'.join('  ' + k + ' = {' + v.replace('&', r'\&') + '}' for k, v in fields.items())
    return f'@{kind}{{{key},\n{values}\n}}'


def main():
    papers = json.loads((ROOT / 'assets/data/publications.json').read_text())
    # Preserve the keys used by readers of previous downloads.
    old = BIB.read_text() if BIB.exists() else ''
    keys = {}
    for record in re.split(r'(?m)(?=^@)', old):
        key = re.search(r'@\w+\{([^,]+),', record)
        title = re.search(r'title = \{(.+)\}', record)
        if key and title:
            keys[title[1].strip('{}')] = key[1]
    entries = []
    for paper in papers:
        key = keys.get(paper['title'], paper['slug'] + '-' + str(paper['year']))
        entry = bib_entry(paper, key)
        entries.append(entry)
        page = ROOT / 'publications' / paper['slug'] / 'index.html'
        safe = escape(entry)
        block = f'''<div id="citation" class="paper-bib">
  <div><h2>BibTeX</h2><button class="copy-text" type="button" data-copy="{safe}" aria-live="polite">Copy BibTeX</button></div>
  <pre tabindex="0"><code>{safe}</code></pre>
</div>'''
        source, count = re.subn(r'<div id="citation"(?: class="paper-bib">.*?</pre>\s*|>)</div>',
                                lambda _: block, page.read_text(), flags=re.S)
        if count != 1:
            raise ValueError(f'Expected one citation block in {page}')
        page.write_text(source)
    BIB.write_text('\n\n'.join(entries) + '\n')


if __name__ == '__main__':
    main()
