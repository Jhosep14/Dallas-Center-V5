"""Read-only source import. Never reads credentials or existing databases."""
from pathlib import Path
import hashlib, json, os, re, shutil, sqlite3

ROOT = Path(__file__).resolve().parents[2]
GAMES = Path('/Volumes/Briana/Dallas Games V.4')
MVC = Path('/Users/thewanted/Backend Sample - MVC')
if (ROOT/'backend/src/app.ts').exists():
    raise SystemExit('Source capture is a one-time bootstrap. This V5 checkout already exists; use verify_sources.py instead.')
mapping = {}
records = []
def add(source, target):
    mapping[source.resolve()] = ROOT / target

for source in (GAMES/'app').rglob('*'):
    if not source.is_file(): continue
    rel = source.relative_to(GAMES).as_posix()
    target = None
    if rel.startswith('app/api/') and rel.endswith('/route.ts'):
        route=rel[len('app/api/'):-len('/route.ts')]
        if route.startswith('test/'):
            target='backend/src/controllers/exams/' + route[5:].replace('/','-').replace('[','').replace(']','') + '.controller.ts'
        elif route in ['game-content','party-pop/round','word-association/results','word-association/topics','word-association/turbo-preview','browser-image-review','hidden-image-review','developer/strands-audit','developer/audit','developer/users/[userId]/game-history']:
            target='backend/src/controllers/' + route.replace('/','-').replace('[','').replace(']','') + '.controller.ts'
    elif rel=='app/api/game-content/content-registry.ts': target='backend/src/models/games/shared/content-registry.ts'
    elif rel.startswith('app/modules/test/server/'):
        target=rel.replace('app/modules/test/server/','backend/src/models/exams/')
    elif rel.startswith('app/modules/test/'):
        target=rel.replace('app/modules/test/','frontend/src/components/exams/')
    elif rel.startswith('app/modules/games/word-association/server/'):
        target=rel.replace('app/modules/games/word-association/server/','backend/src/models/games/word-association/')
    elif rel=='app/modules/games/party-pop/bank.ts': target='backend/src/models/games/party-pop/bank.ts'
    elif rel.startswith('app/modules/games/'):
        target=rel.replace('app/modules/games/','frontend/src/components/games/').replace('/hidden-vocabulary/','/hidden-words/')
    elif rel.startswith('app/modules/layout/'): target=rel.replace('app/modules/layout/','frontend/src/components/layout/')
    elif rel.startswith('app/modules/bear/'): target=rel.replace('app/modules/bear/','frontend/src/components/home/')
    elif rel.startswith('app/modules/catalog/'): target=rel.replace('app/modules/catalog/','frontend/src/components/games/catalog/')
    elif rel.startswith('app/modules/books/server/'): target=rel.replace('app/modules/books/server/','backend/src/models/books/')
    elif rel.startswith('app/modules/books/data/'): target=rel.replace('app/modules/books/data/','backend/src/models/books/')
    elif rel.startswith('app/modules/books/'): target=rel.replace('app/modules/books/','frontend/src/components/books/')
    elif rel.startswith('app/modules/vocabulary/'): target=rel.replace('app/modules/vocabulary/','frontend/src/components/games/shared/vocabulary/')
    elif rel.startswith('app/modules/browser-image-review/'):
        target=rel.replace('app/modules/browser-image-review/','frontend/src/components/dashboards/console/browser-image-review/')
    elif rel.startswith('app/modules/hidden-image-review/'):
        target=rel.replace('app/modules/hidden-image-review/','frontend/src/components/dashboards/console/hidden-image-review/')
    elif rel.startswith('app/modules/developer/components/') and any(n in source.name for n in ['StrandsAudit','AuditHistory','UserGameHistory']):
        target=rel.replace('app/modules/developer/components/','frontend/src/components/dashboards/console/')
    elif rel=='app/auth/google.ts': target='backend/src/models/auth/google.ts'
    elif rel=='app/auth/audit.ts': target='backend/src/models/audit.model.ts'
    elif rel=='app/auth/types.ts': target='frontend/src/graphql/types.ts'
    elif rel.startswith('app/auth/') and (source.suffix in ['.css','.tsx']):
        target=rel.replace('app/auth/','frontend/src/components/auth/')
    elif rel=='app/i18n.ts': target='frontend/src/i18n/index.ts'
    elif rel=='app/ExamModeProvider.tsx': target='frontend/src/components/exams/ExamModeProvider.tsx'
    elif rel=='app/styles/cx.ts': target='frontend/src/styles/cx.ts'
    elif rel=='app/globals.css': target='frontend/src/styles/globals.css'
    elif rel=='app/home.module.css': target='frontend/src/components/home/home.module.css'
    if target: add(source,target)

# Imports of account/session APIs are replaced by explicit V5 files.
add(GAMES/'app/auth/session.ts','backend/src/models/auth/session.ts')
add(GAMES/'app/modules/developer/assignment-sync.ts','backend/src/models/assignments/sync.ts')
add(GAMES/'db/client.ts','backend/src/db/client.ts')
add(GAMES/'db/schema.ts','backend/src/db/constants.ts')
for source in (GAMES/'content').rglob('*'):
    if not source.is_file(): continue
    rel=source.relative_to(GAMES/'content')
    if rel.parts[0]=='books': target=Path('backend/.local/files/books')/Path(*rel.parts[1:])
    elif rel.parts[0]=='games': target=Path('backend/src/models/games')/rel.stem/'content'/rel.parent.name/(rel.stem+rel.suffix)
    elif rel.parts[0]=='staging' and len(rel.parts)>1 and rel.parts[1]=='browser': target=Path('backend/src/models/games/browser/content/staging')/source.name
    else: target=Path('backend/src/models/games/shared/content')/rel
    add(source,target)
for source in (GAMES/'private-exam-assets').rglob('*'):
    if source.is_file(): add(source,Path('backend/.local/files/exams')/source.relative_to(GAMES/'private-exam-assets'))
for source in (GAMES/'public').rglob('*'):
    if source.is_file() and source.name!='.DS_Store': add(source,Path('frontend/public')/source.relative_to(GAMES/'public'))
for source in (GAMES/'extensions/dallas-exam-monitor').rglob('*'):
    if source.is_file(): add(source,Path('extensions/dallas-exam-monitor')/source.relative_to(GAMES/'extensions/dallas-exam-monitor'))
for source in (GAMES/'tools').glob('*'):
    if source.is_file() and source.suffix in ['.py','.mjs']:
        add(source,Path('tools/syllabus' if 'syllabus' in source.name else 'tools/content')/source.name)
for old,new in [('favicon-tabby.png','favicon.png'),('images/eng4us-logo.webp','logo.webp'),('images/eng4us-logo-160.webp','logo-160.webp')]:
    add(MVC/'public'/old,Path('frontend/public/branding')/new)

def resolve(source, spec):
    if not spec.startswith('.'): return None
    base=source.parent/spec
    for p in [base,*[Path(str(base)+e) for e in ['.ts','.tsx','.mjs','.mts','.d.mts','.js','.json']],base/'index.ts',base/'index.tsx']:
        if p.resolve() in mapping: return mapping[p.resolve()]
    return None

for source,target in mapping.items():
    if not source.is_file(): continue
    # Generated V5 implementations replace these files after the import.
    if source.as_posix().endswith(('/app/auth/session.ts','/db/client.ts','/db/schema.ts','/app/modules/developer/assignment-sync.ts')): continue
    target.parent.mkdir(parents=True,exist_ok=True)
    data=source.read_bytes()
    if source.suffix in ['.ts','.tsx','.mjs','.mts','.css','.py']:
        text=data.decode()
        def replace(m):
            dest=resolve(source,m.group(2))
            if not dest:return m.group(0)
            spec=os.path.relpath(dest,target.parent).replace(os.sep,'/')
            if not spec.startswith('.'):spec='./'+spec
            if dest.suffix in ['.ts','.tsx'] and not dest.name.endswith('.d.ts'):spec=spec[:-(len(dest.suffix))]
            return m.group(1)+spec+m.group(3)
        text=re.sub(r"((?:from\s*|import\s*\(|import\s*)[\"'])([^\"']+)([\"'])",replace,text)
        text=text.replace('import "server-only";','').replace("import 'server-only';",'')
        text=text.replace('"developer"','"admin"').replace("'developer'","'admin'")
        if target.parts[-1].endswith('.controller.ts'):
            text=text.replace('from "next/headers"','from "../middleware/request-context"' if target.parent.name=='controllers' else 'from "../../middleware/request-context"')
            text=text.replace('import { NextResponse } from "next/server";','const NextResponse = Response;')
        if 'frontend/src' in target.as_posix():
            text=text.replace('from "./types"','from "../../graphql/types"') if target.parent.name=='auth' else text
        data=text.encode()
    if not target.exists():target.write_bytes(data)
    records.append({'source':str(source),'target':str(target.relative_to(ROOT)),'source_sha256':hashlib.sha256(source.read_bytes()).hexdigest()})

# Give server-only modules independent copies of safe types/rules, not frontend imports.
shared=[('app/modules/vocabulary/vocabulary.types.ts','games/shared/vocabulary.types.ts'),('app/modules/vocabulary/game-eligibility.ts','games/shared/eligibility.ts'),('app/modules/games/shared/points.ts','games/shared/points.ts'),('app/modules/games/shared/assignments.ts','assignments/types.ts'),('app/modules/test/types.ts','exams/types.ts'),('app/modules/books/types/books.types.ts','books/types.ts')]
for old,new in shared:
    p=ROOT/'backend/src/models'/new;p.parent.mkdir(parents=True,exist_ok=True);p.write_text((GAMES/old).read_text().replace('"developer"','"admin"'))
for game in ['party-pop','word-association']:
    for f in (GAMES/'app/modules/games'/game).iterdir():
        if f.is_file() and f.suffix in ['.mjs','.mts','.json'] or f.is_file() and f.name=='topics.ts':
            dest=ROOT/'backend/src/models/games'/game/f.name;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(f,dest)

# Build a local-only baseline from the selected V4 table definitions.
con=sqlite3.connect(':memory:')
for f in sorted((GAMES/'migrations').glob('*.sql')):
    try:con.executescript(f.read_text())
    except sqlite3.Error as exc:raise RuntimeError(f'{f.name}: {exc}')
excluded={'class_codes','user_access','subscriptions','content_controls','dictionary_entries'}
sql=['-- LOCAL V5 baseline. Never apply this fresh-install baseline to an existing production database.','PRAGMA foreign_keys = ON;']
for name,kind,definition in con.execute("SELECT name,type,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END,name"):
    if name in excluded:continue
    if kind=='index':
        table=con.execute('SELECT tbl_name FROM sqlite_master WHERE name=?',(name,)).fetchone()[0]
        if table in excluded:continue
    definition=definition.replace("'student', 'teacher', 'developer'","'visitor', 'student', 'teacher', 'admin'")
    sql.append(definition+';')
p=ROOT/'backend/src/db/migrations/0001_local_baseline.sql';p.parent.mkdir(parents=True,exist_ok=True);p.write_text('\n\n'.join(sql)+'\n')
p=ROOT/'docs/source-map.json';p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(records,indent=2)+'\n')
print(json.dumps({'copied_files':len(records),'source_files_changed':0,'source_databases_read':0,'credentials_copied':0,'local_schema':str(p.relative_to(ROOT))}))
