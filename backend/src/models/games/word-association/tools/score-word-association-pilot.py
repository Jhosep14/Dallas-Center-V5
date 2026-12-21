"""Score the Travel & Transport fixture with upstream BGE Small on the CPU."""

import argparse
from decimal import Decimal, ROUND_HALF_UP
import json
from pathlib import Path
import unicodedata

import numpy as np
from onnxruntime import InferenceSession
from tokenizers import Tokenizer

MAP = Path(__file__).resolve().parents[1] / 'docs/word-association/travel-transport-map.json'
MODEL_REVISION = '5c38ec7c405ec4b44b94cc5a9bb96e735b38267a'

ROUND = [
    ('Train', 'accepted'),
    ('passport', 'accepted'),
    ('PASSPORTS!', 'duplicate'),
    ('scenic', 'accepted'),
    ('excursion', 'accepted'),
    ('itinerary', 'accepted'),
    ('ecotourism', 'accepted'),
    ('Lima', 'accepted'),
    ('Peru', 'accepted'),
    ('London', 'place limit'),
    ('depart', 'verb'),
    ('quickly', 'adverb'),
    ('toward', 'preposition'),
    ('broccoli', 'below threshold'),
    ('battery', 'unmapped'),
    ('helicopter', 'accepted'),
    ('trial', 'accepted'),
    ('trial run', 'duplicate'),
    ('trail', 'accepted'),
]

# Original glosses for control words. They are independent of the topic map.
CONTROLS = {
    'depart': ('verb', 'to leave a place to begin a journey'),
    'quickly': ('adverb', 'with speed'),
    'toward': ('preposition', 'in the direction of something'),
    'broccoli': ('noun', 'a green vegetable with dense flowering heads'),
    'battery': ('noun', 'a device that provides electrical power'),
    'violin': ('noun', 'a stringed musical instrument played with a bow'),
    'microscope': ('noun', 'an optical instrument that makes very small objects visible'),
}


def normalize(word):
    return unicodedata.normalize('NFKC', word).strip().casefold().strip('.,!?:;')


def embed(texts, assets):
    tokenizer = Tokenizer.from_file(str(assets / 'tokenizer.json'))
    tokenizer.enable_padding()
    tokens = tokenizer.encode_batch(texts)
    inputs = {
        name: np.array([getattr(token, field) for token in tokens], dtype=np.int64)
        for name, field in (
            ('input_ids', 'ids'),
            ('attention_mask', 'attention_mask'),
            ('token_type_ids', 'type_ids'),
        )
    }
    session = InferenceSession(str(assets / 'model.onnx'), providers=['CPUExecutionProvider'])
    vectors = session.run(['last_hidden_state'], inputs)[0][:, 0, :]
    return vectors / np.linalg.norm(vectors, axis=1, keepdims=True), int(inputs['attention_mask'].sum())


def score_round(words, entries, similarities, config):
    seen = set()
    places = 0
    quantum = Decimal(1).scaleb(-config['pointDecimals'])
    for word in words:
        key = normalize(word)
        entry = entries.get(key)
        canonical = entry['word'] if entry else key
        pos = entry['partOfSpeech'] if entry else CONTROLS.get(key, ('unknown', None))[0]
        level = entry['cefr'] if entry else None
        similarity = similarities.get(canonical)
        multiplier = None
        points = Decimal(0)
        if pos in {'verb', 'adverb', 'preposition'}:
            reason = pos
        elif canonical in seen:
            reason = 'duplicate'
        elif similarity is not None and similarity < config['minimumCosine']:
            reason = 'below threshold'
        elif entry is None:
            reason = 'unmapped'
        elif pos == 'place' and places >= config['maxPlacesPerRound']:
            reason = 'place limit'
        else:
            reason = 'accepted'
            seen.add(canonical)
            if pos == 'place':
                places += 1
                multiplier = config['placeMultiplier']
            else:
                multiplier = config['cefrMultipliers'][level]
            points = (Decimal(str(similarity)) * Decimal(str(multiplier))).quantize(quantum, ROUND_HALF_UP)
        yield {
            'word': word,
            'canonical': canonical,
            'level': level,
            'cosine': similarity,
            'multiplier': multiplier,
            'points': points,
            'reason': reason,
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assets', type=Path, help='Directory with model.onnx and tokenizer.json')
    parser.add_argument('--vectorize-seed', type=Path, help='Write Vectorize anchor NDJSON to this path')
    parser.add_argument('--score-cache', type=Path, help='Write precomputed scores for the game to this path')
    args = parser.parse_args()

    data = json.loads(MAP.read_text(encoding='utf-8'))
    config = data['scoring']
    entries = {}
    texts = {}
    for entry in data['entries']:
        word = entry['word']
        assert entry['partOfSpeech'] in {'noun', 'adjective', 'place'}, word
        assert entry['cefr'] in config['cefrMultipliers'] or entry['partOfSpeech'] == 'place', word
        for form in [word, *entry.get('aliases', [])]:
            key = normalize(form)
            assert key not in entries, f'Duplicate surface form {key!r}'
            entries[key] = entry
        texts[word] = f"{word}: {entry['gloss']}"
    texts.update({word: f'{word}: {gloss}' for word, (_, gloss) in CONTROLS.items()})

    vectors, tokens = embed(data['anchors'] + list(texts.values()), args.assets)
    assert vectors.shape == (len(data['anchors']) + len(texts), config['dimensions'])
    assert np.isfinite(vectors).all()
    anchors = vectors[:len(data['anchors'])]
    cosine = (vectors[len(anchors):] @ anchors.T).max(axis=1)
    similarities = dict(zip(texts, map(float, cosine), strict=True))
    assert all(similarities[e['word']] >= config['minimumCosine'] for e in data['entries'])
    assert max(similarities[w] for w in ('microscope', 'violin')) < config['minimumCosine']

    results = list(score_round((word for word, _ in ROUND), entries, similarities, config))
    for row, (_, expected) in zip(results, ROUND, strict=True):
        assert row['reason'] == expected, row
    accepted = [row for row in results if row['reason'] == 'accepted']

    # A repeated city cannot consume the second slot, and a fresh round starts clean.
    place_cases = list(score_round(['Lima', 'lima!', 'Japan'], entries, similarities, config))
    assert [row['reason'] for row in place_cases] == ['accepted', 'duplicate', 'accepted']
    assert next(score_round(['London'], entries, similarities, config))['reason'] == 'accepted'

    if args.score_cache:
        score_entries = []
        for entry in data['entries']:
            row = next(score_round([entry['word']], entries, similarities, config))
            assert row['reason'] == 'accepted', row
            score_entries.append({
                'word': entry['word'],
                'cefr': row['level'],
                'place': entry['partOfSpeech'] == 'place',
                'aliases': entry.get('aliases', []),
                'similarity': round(row['cosine'], 6),
                'multiplier': row['multiplier'],
                'milliPoints': int(row['points'] * 1000),
            })
        args.score_cache.write_text(json.dumps({
            'topicId': data['topicId'],
            'version': data['version'],
            'modelRevision': MODEL_REVISION,
            'maxPlacesPerRound': config['maxPlacesPerRound'],
            'entries': score_entries,
        }, indent=2) + '\n', encoding='utf-8')

    if args.vectorize_seed:
        with args.vectorize_seed.open('w', encoding='utf-8') as out:
            for number, vector in enumerate(anchors, 1):
                out.write(json.dumps({
                    'id': f"{data['topicId']}-v{data['version']}-{number:02}",
                    'namespace': data['topicId'],
                    'values': vector.tolist(),
                    'metadata': {'topicId': data['topicId'], 'version': data['version']},
                }) + '\n')

    print('| Spoken input | CEFR | Cosine | Multiplier | Points | Result |')
    print('| --- | --- | ---: | ---: | ---: | --- |')
    for row in results:
        score = f"{row['cosine']:.4f}" if row['cosine'] is not None else '—'
        multiplier = f"×{row['multiplier']:.2f}" if row['multiplier'] is not None else '—'
        print(f"| {row['word']} | {row['level'] or '—'} | {score} | {multiplier} | {row['points']:.3f} | {row['reason']} |")
    print(f"\n{len(accepted)} unique scored entries · {sum(row['points'] for row in accepted):.3f} points")
    print(f'{len(anchors)} anchor vectors · {len(texts)} candidate vectors · {tokens} input tokens')


if __name__ == '__main__':
    main()
