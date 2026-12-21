from pathlib import Path
import re,sqlite3,json,hashlib
root=Path(__file__).resolve().parents[2]
folder=root/'backend/src/db/migrations'
text='\n'.join(p.read_text() for p in sorted(folder.glob('*.sql')))
tables=set(re.findall(r'CREATE TABLE(?: IF NOT EXISTS)?\s+["`]?([\w]+)',text,re.I))
indexes=set(re.findall(r'CREATE (?:UNIQUE )?INDEX(?: IF NOT EXISTS)?\s+["`]?([\w]+)',text,re.I))
names=tables|indexes
# Change identifiers outside quoted SQL strings; values and column names retain their meaning.
parts=re.split(r"('(?:''|[^'])*')",text)
for index in range(0,len(parts),2):parts[index]=re.sub(r'\b[A-Za-z_][\w]*\b',lambda match:'v5_'+match.group() if match.group() in names else match.group(),parts[index])
result=''.join(parts)
result=result.replace('started_at TEXT NOT NULL\n);\n\nCREATE TABLE v5_users', 'started_at TEXT NOT NULL, legacy_history INTEGER NOT NULL DEFAULT 0\n);\n\nCREATE TABLE v5_users')
result=result.replace('v5_usage_events(subject_type,subject_id,lima_day,game_code);','v5_usage_events(subject_type,subject_id,lima_day,game_code) WHERE legacy_history=0;')
result=result.replace("'browser','processing-information'))","'browser','processing-information','party-pop','word-association'))")
result+='\nCREATE TABLE IF NOT EXISTS v5_schema_migrations(name TEXT PRIMARY KEY,applied_at TEXT NOT NULL);\n'
connection=sqlite3.connect(':memory:');connection.executescript(result);fk=connection.execute('PRAGMA foreign_key_check').fetchall();assert not fk
out=root/'docs/connections';out.mkdir(parents=True,exist_ok=True)
(out/'PROPOSED-V5-SCHEMA.sql').write_text('-- PROPOSAL ONLY. Has not been executed on a live database.\n-- Adds V5 tables; does not rename, alter, drop or update original tables.\n'+result)
manifest={'namespace':'v5_','tables':['v5_'+name for name in sorted(tables)]+['v5_schema_migrations'],'indexCount':len(indexes),'verifiedInEmptySQLite':True,'sha256':hashlib.sha256(result.encode()).hexdigest(),'liveApplied':False}
(out/'schema-plan.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps({'newTables':len(manifest['tables']),'newIndexes':len(indexes),'localSyntaxCheck':'passed','liveChanges':0}))
