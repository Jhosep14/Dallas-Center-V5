"""Run local BGE inference or export the Word Association Vectorize seed."""

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import numpy as np
from onnxruntime import InferenceSession, SessionOptions
from tokenizers import Tokenizer

ROOT = Path(__file__).resolve().parents[6] / "frontend"
REFERENCES = json.loads((ROOT / 'app/modules/games/word-association/travel-references.json').read_text())
TOPIC_REFERENCES = json.loads((ROOT / 'app/modules/games/word-association/topic-references.json').read_text())

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('model_dir', type=Path, help='Pinned BGE model.onnx and tokenizer.json')
parser.add_argument('--seed', type=Path, help='Write Vectorize NDJSON and exit')
parser.add_argument('--new-topics-only', action='store_true', help='Omit Travel vectors from an expansion seed')
args = parser.parse_args()
if args.new_topics_only and not args.seed:
    parser.error('--new-topics-only requires --seed')

tokenizer = Tokenizer.from_file(str(args.model_dir / 'tokenizer.json'))
tokenizer.enable_padding()
tokenizer.enable_truncation(max_length=512)
options = SessionOptions()
options.intra_op_num_threads = 2
session = InferenceSession(str(args.model_dir / 'model.onnx'), sess_options=options, providers=['CPUExecutionProvider'])


def embed(texts):
    tokens = tokenizer.encode_batch(texts)
    inputs = {
        name: np.array([getattr(token, field) for token in tokens], dtype=np.int64)
        for name, field in (
            ('input_ids', 'ids'),
            ('attention_mask', 'attention_mask'),
            ('token_type_ids', 'type_ids'),
        )
    }
    vectors = session.run(['last_hidden_state'], inputs)[0][:, 0, :]
    return (vectors / np.linalg.norm(vectors, axis=1, keepdims=True)).tolist()


reference_groups = {
    'travel': [(f"{REFERENCES['version']}-{group}-{i}", text)
               for group in ('travel', 'other') for i, text in enumerate(REFERENCES[group], 1)],
    **{
        topic: [(f"{TOPIC_REFERENCES['version']}-{topic}-{group}-{i}", text)
                for group in ('positive', 'negative') for i, text in enumerate(refs[group], 1)]
        for topic, refs in TOPIC_REFERENCES['topics'].items()
    },
}
anchors = {
    topic: embed([text for _, text in group]) for topic, group in reference_groups.items()
    if topic != 'travel' or not args.new_topics_only
}
if args.seed:
    with args.seed.open('w', encoding='utf-8') as seed:
        for topic, vectors in anchors.items():
            for (ref_id, _), values in zip(reference_groups[topic], vectors, strict=True):
                seed.write(json.dumps({'id': ref_id, 'values': values, 'metadata': {'topic': topic}}) + '\n')
    raise SystemExit(0)


class PreviewHandler(BaseHTTPRequestHandler):
    def respond_json(self, payload):
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == '/references':
            topic = parse_qs(url.query).get('topic', ['travel'])[0]
            if topic in anchors:
                self.respond_json(json.dumps(anchors[topic]).encode())
            else:
                self.send_error(404)
            return
        for folder in ('lexicon-2025', 'english-evidence-v1'):
            prefix = f'/assets/word-association/{folder}/'
            filename = self.path.removeprefix(prefix)
            if self.path.startswith(prefix) and filename.endswith('.json') and filename[:-5].isdigit():
                file = ROOT / 'public' / prefix.strip('/') / filename
                if file.is_file():
                    self.respond_json(file.read_bytes())
                    return
        self.send_error(404)

    def do_POST(self):
        if self.path != '/embed':
            self.send_error(404)
            return
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 1 <= size <= 65_536:
                raise ValueError()
            texts = json.loads(self.rfile.read(size))
            if not isinstance(texts, list) or not 1 <= len(texts) <= 40:
                raise ValueError()
            if not all(isinstance(text, str) and 1 <= len(text.encode()) <= 1500 for text in texts):
                raise ValueError()
        except (ValueError, UnicodeError):
            self.send_error(400)
            return
        self.respond_json(json.dumps(embed(texts)).encode())


class PreviewServer(ThreadingHTTPServer):
    request_queue_size = 64


with PreviewServer(('127.0.0.1', 8767), PreviewHandler) as server:
    print('BGE preview ready on 127.0.0.1:8767', flush=True)
    server.serve_forever()
