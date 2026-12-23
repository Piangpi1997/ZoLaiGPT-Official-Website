"""The dictionary's files (app/zomi-*.json) have the first letters of their SHA-256 in their address, so a new version of the app does not load
two megabytes again when they did not change. After building the dictionary again:

  python3 tools/word_files.py          writes the new letters into app/words.js and app/sw.js
  python3 tools/word_files.py --check  only says what does not fit (verify-site.py does this too)"""
import re
import sys
from hashlib import sha256
from pathlib import Path

APP = Path(__file__).resolve().parents[1] / 'app'
PLACES = {'words.js': r"('{name}': ')([0-9a-f]{{8}})(')", 'sw.js': r"(/app/{name}\.json\?v=)([0-9a-f]{{8}})(')"}


def wrong(write=False):
    """→ what does not fit; with [write] it is put right"""
    out = []
    for script, form in PLACES.items():
        text = new = (APP / script).read_text(encoding='utf-8')
        for f in sorted(APP.glob('zomi-*.json')):
            letters = sha256(f.read_bytes()).hexdigest()[:8]
            found = re.findall(form.format(name=f.stem), text)
            if not found and script == 'words.js': out.append(f'{script}: {f.name} is not in its list')
            if any(old != letters for _, old, _ in found): out.append(f'{script}: {f.name} has the letters {letters}; run tools/word_files.py')
            new = re.sub(form.format(name=f.stem), rf'\g<1>{letters}\g<3>', new)
        if write and new != text: (APP / script).write_text(new, encoding='utf-8')
    return out


if __name__ == '__main__':
    found = wrong(write='--check' not in sys.argv)
    print('\n'.join(found) or 'the addresses fit the files')
    raise SystemExit(bool(found) and '--check' in sys.argv)
