"""Validate the shipped reader data and README assets with Python 3."""
import json
import re
import struct
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load(name):
    return json.loads((ROOT / 'data' / name).read_text(encoding='utf-8'))


def check(condition, message):
    if not condition:
        raise ValueError(message)


def main():
    catalog = load('catalog.json')
    expected_volumes = set(range(1, 13)) | set(range(23, 131))
    volume_counts = Counter(row['volume'] for row in catalog)
    missing = sorted(expected_volumes - volume_counts.keys())
    duplicates = sorted(volume for volume, count in volume_counts.items() if count > 1)
    unexpected = sorted(volume_counts.keys() - expected_volumes)
    check(
        not (missing or duplicates or unexpected),
        f'catalog volumes: missing {missing}, duplicate {duplicates}, unexpected {unexpected}',
    )
    index = load('indexes.json')
    sections = {}
    for row in catalog:
        v = row['volume']
        book = load(f'volumes/{v}.json')
        check(all(book[k] == row[k] for k in ('volume', 'category', 'title')), f'volume {v}')
        check(len(book['sections']) == row['sections'], f'section count for {v}')
        for i, sec in enumerate(book['sections']):
            check(sec['text'] and sec['route'], f'empty text or route at {v}/{i}')
            for lon, lat, name in sec['route']:
                check(-180 <= lon <= 180 and -90 <= lat <= 90 and name, f'bad stop at {v}/{i}')
            check((v, i) not in sections, f'duplicate section {v}/{i}')
            sections[v, i] = sec

    def verify(item):
        key = (item['v'], item['s'])
        sec = sections[key]
        check(sec['year'] == item['year'] and sec['head'] == item['head'], f'stale index at {key}')
        return key

    timeline = index['timeline']
    check(len(timeline) == len(sections) and {verify(t) for t in timeline} == set(sections), 'timeline coverage')
    for reg in index['regions']:
        actual = {verify(t) for t in reg['items']}
        expected = {verify(t) for t in timeline if reg['id'] in t['regions']}
        check(actual == expected and len(actual) == reg['count'], reg['id'])
    for person in index['people']:
        hits = {verify(t) for t in person['hits']}
        check(len(hits) == person['secCount'], person['name'])
    for edge in index['relations']:
        check(edge['from'] != edge['to'] and edge['cluster'] and edge['type'], edge)
    for lang in ('README.md', 'README_EN.md'):
        body = (ROOT / lang).read_text(encoding='utf-8')
        for link in re.findall(r'\]\(([^)]+)\)', body):
            if not link.startswith(('http:', 'https:', '#')):
                check((ROOT / link).is_file(), link)
        for name in ('reading', 'jiangdong', 'relationships'):
            file = f'docs/screenshots/{name}.webp'
            check(re.search(r'!\[[^]]+\]\(' + re.escape(file) + r'\)', body), (lang, file))
            with (ROOT / file).open('rb') as stream:
                header = stream.read(30)
            check(header[:4] == b'RIFF' and header[8:12] == b'WEBP', file)
            if header[12:16] == b'VP8 ':
                w, h = struct.unpack('<HH', header[26:30])
                w, h = w & 16383, h & 16383
            elif header[12:16] == b'VP8X':
                w = int.from_bytes(header[24:27], 'little') + 1
                h = int.from_bytes(header[27:30], 'little') + 1
            else:
                check(header[12:16] == b'VP8L' and header[20] == 47, file)
                size = int.from_bytes(header[21:25], 'little')
                w, h = (size & 16383) + 1, ((size >> 14) & 16383) + 1
            check(w >= 1920 and h >= 1080, file)
        demo = 'docs/screenshots/follow.webp'
        check(f']({demo})' in body and b'ANIM' in (ROOT / demo).read_bytes(), demo)
    print(f'OK: {len(catalog)} volumes, {len(sections)} sections, '
          f'{len(index["people"])} people, {len(index["regions"])} regions, '
          f'{len(index["relations"])} relations, 3 screenshots, 2 READMEs')


if __name__ == '__main__':
    main()
