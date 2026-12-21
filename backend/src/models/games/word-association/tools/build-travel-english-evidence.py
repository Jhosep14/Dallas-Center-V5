"""Build compact English spelling and word-class evidence for open Travel scoring."""

import argparse
from collections import defaultdict
import json
from pathlib import Path
import re

from wordfreq import get_frequency_dict

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('wordnet', type=Path, help='Open English WordNet 2025 WNDB directory')
parser.add_argument('output', type=Path)
args = parser.parse_args()

word_classes = defaultdict(set)
for part in ('noun', 'adj', 'verb', 'adv'):
    for line in (args.wordnet / f'index.{part}').read_text(encoding='utf-8').splitlines():
        if line and not line[0].isspace():
            word = line.split()[0].lower()
            if re.fullmatch(r"[a-z][a-z']{1,47}", word):
                word_classes[word].add(part)

english = get_frequency_dict('en', 'best')
comparison = [get_frequency_dict(lang, 'best') for lang in ('es', 'fr', 'pt', 'it', 'de')]
shards = [{'english': [], 'excluded': []} for _ in range(128)]
for word in sorted(english.keys() | word_classes.keys()):
    if not re.fullmatch(r"[a-z][a-z']{1,47}", word):
        continue
    classes = word_classes[word]
    if classes and classes <= {'verb', 'adv'}:
        group = 'excluded'
    elif classes & {'noun', 'adj'} or (
        english.get(word, 0) >= 10 ** -7.2
        and english[word] >= 4.5 * max(corpus.get(word, 0) for corpus in comparison)
    ):
        group = 'english'
    else:
        continue
    shard = 0
    for character in word:
        shard = (shard * 31 + ord(character)) % 128
    shards[shard][group].append(word)

args.output.mkdir(parents=True, exist_ok=True)
for index, shard in enumerate(shards):
    (args.output / f'{index}.json').write_text(json.dumps(shard, separators=(',', ':')) + '\n', encoding='utf-8')
print(f'{sum(len(shard["english"]) for shard in shards)} English forms')
