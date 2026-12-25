"""The web app opens fast because it knows its files beforehand:

- app/index.html tells the browser at once every script the start page needs (modulepreload), so they come together and not one after the other;
- app/sw.js keeps all scripts and styles of a version on the phone (FILES).

After a script was added, taken away, or is imported in another place:

  python3 tools/app_files.py          writes both lists
  python3 tools/app_files.py --check  only says what does not fit (verify-site.py does this too)"""
import re
import sys
from pathlib import Path

APP = Path(__file__).resolve().parents[1] / 'app'
IMPORT = re.compile(r"^\s*(?:(?:import|export)\b[^;'(]*?\bfrom|import)\s*'([^']+)'", re.M)


def start_files():
    """→ (ours, other people's): everything app.js imports, and what that imports, in the order in which it is met"""
    ours, others, todo = [], [], ['app.js']
    while todo:
        f = todo.pop(0)
        if f in ours: continue
        ours.append(f)
        for name in IMPORT.findall((APP / f).read_text(encoding='utf-8')):
            if name.startswith('./'): todo.append(name[2:].split('?')[0])
            elif name.startswith('https:') and name not in others: others.append(name)
    return ours, others


def wrong(write=False):
    """→ what does not fit; with [write] it is put right"""
    out = []
    page, worker = APP / 'index.html', APP / 'sw.js'
    html, sw = page.read_text(encoding='utf-8'), worker.read_text(encoding='utf-8')
    version = re.search(r"VERSION = 'zgapp-v(\d+)'", sw).group(1)
    ours, others = start_files()
    lines = [f'<link rel="modulepreload" href="{u}" crossorigin>' for u in others] + [f'<link rel="modulepreload" href="/app/{f}?v={version}" fetchpriority="low">' for f in ours if f != 'app.js']
    block = '<!-- start files: tools/app_files.py -->\n' + '\n'.join(lines) + '\n<!-- /start files -->'
    new = re.sub(r'<!-- start files: tools/app_files\.py -->.*?<!-- /start files -->', lambda _: block, html, flags=re.S)
    if '<!-- start files' not in html: out.append('index.html: the place for the start files is missing')
    if new != html:
        out.append('index.html: the list of start files is old; run tools/app_files.py')
        if write: page.write_text(new, encoding='utf-8')
    files = [f for f in ours] + sorted(f.name for f in APP.iterdir() if f.suffix in ('.js', '.css') and f.name != 'sw.js' and f.name not in ours)
    new = re.sub(r'^const FILES = \[.*?\];$', lambda _: 'const FILES = [' + ', '.join(f"'{f}'" for f in files) + '];', sw, flags=re.M)
    if new != sw:
        out.append('sw.js: the list of files is old; run tools/app_files.py')
        if write: worker.write_text(new, encoding='utf-8')
    return out


if __name__ == '__main__':
    problems = wrong(write='--check' not in sys.argv)
    print('\n'.join(problems) if problems else 'the lists of files fit')
    if '--check' in sys.argv and problems: sys.exit(1)
