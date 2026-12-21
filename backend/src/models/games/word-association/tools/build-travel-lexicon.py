"""Build the Word Association lookup assets from Open English WordNet 2025 WNDB."""

import argparse
from collections import defaultdict
import json
from pathlib import Path
import re

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('wordnet', type=Path, help='Directory containing data.noun and data.adj')
parser.add_argument('output', type=Path)
args = parser.parse_args()

forms = defaultdict(list)
for pos in ('noun', 'adj'):
    for line in (args.wordnet / f'data.{pos}').read_text(encoding='utf-8').splitlines():
        if not line or not line[0].isdigit():
            continue
        fields, _, raw_gloss = line.partition('|')
        gloss = raw_gloss.split('; "')[0].strip()
        # Keep the embedding input bounded and omit example sentences.
        if not gloss or len(gloss.encode('utf-8')) > 192:
            continue
        data = fields.split()
        for index in range(4, 4 + 2 * int(data[3], 16), 2):
            word = data[index].replace('_', ' ').replace('-', ' ').lower()
            word = re.sub(r'\((?:a|p|ip)\)$', '', word)
            if not re.fullmatch(r"[a-z][a-z']*(?: [a-z][a-z']*){0,2}", word) or not 2 <= len(word) <= 48:
                continue
            if gloss not in forms[word] and len(forms[word]) < 6:
                forms[word].append(gloss)

shards = [{} for _ in range(128)]
for word, glosses in sorted(forms.items()):
    value = 0
    for character in word:
        value = (value * 31 + ord(character)) % 128
    shards[value][word] = glosses

args.output.mkdir(parents=True, exist_ok=True)
for index, shard in enumerate(shards):
    (args.output / f'{index}.json').write_text(json.dumps(shard, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')

print(f'{len(forms)} noun and adjective forms in {len(shards)} lookup files')
