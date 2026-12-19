"""Repackage pinned ITQAN Arabic CSV exports without changing their text.
Usage: python scripts/import-itqan-tafsir.py /path/to/quran-pm/assets
"""
import csv
import json
from pathlib import Path
import sys

assets = Path(sys.argv[1])
root = Path(__file__).resolve().parents[1]
editions = [
    ('saadi', 'tafsir-alsaadi', '1.0.0', 'رقم السورة', 'رقم الآية', 'المحتوى'),
    ('wajeez', 'al-jami-al-wajeez-tafsir', '1.0.0', 'surah', 'ayah', 'text'),
    ('mokhtasar7', 'al-mokhtasar', '7.1.0', 'surah', 'ayah', 'text'),
]
for key, package, version, surah_key, ayah_key, text_key in editions:
    assert (assets / '.quran-pm' / package).read_text().strip() == version
    with next((assets / package).glob('*.csv')).open() as source:
        rows = list(csv.DictReader(source))
    by_surah = {s: [] for s in range(1, 115)}
    seen = set()
    for row in rows:
        s, a = int(row[surah_key]), int(row[ayah_key])
        assert (s, a) not in seen and row[text_key], (key, s, a)
        seen.add((s, a))
        text = [row[text_key]]
        # Preserve any separately supplied footnotes or connecting commentary.
        for extra in ('الهامش', 'rabt'):
            if row.get(extra):
                text.append(row[extra])
        by_surah[s].append([a, a, text])
    assert len(seen) == 6236 and all(by_surah.values()), (key, len(seen))
    target = root / 'app' / 'tafsir' / key
    target.mkdir(exist_ok=True)
    for s, entries in by_surah.items():
        (target / f'{s}.json').write_text(json.dumps(entries, ensure_ascii=False))
    print(key, len(seen), 'verses')
