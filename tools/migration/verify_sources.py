from pathlib import Path
import hashlib,json,sys
root=Path(__file__).resolve().parents[2]
rows=json.loads((root/'docs/source-map.json').read_text())
changed=[row['source'] for row in rows if hashlib.sha256(Path(row['source']).read_bytes()).hexdigest()!=row['source_sha256']]
print(f'Checked {len(rows)} original source files; changed: {len(changed)}.')
if changed:
 print('\n'.join(changed));sys.exit(1)
