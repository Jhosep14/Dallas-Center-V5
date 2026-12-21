from pathlib import Path
import re,json,os
r=Path(__file__).resolve().parents[2]
g=Path('/Volumes/Briana/Dallas Games V.4')
rows=[]
core=[('/api/auth/session','GET','session'),('/api/auth/login','POST','login'),('/api/auth/signup','POST','signup'),('/api/auth/logout','POST','logout'),('/api/profile','GET','profile'),('/api/profile','PUT','saveProfile'),('/api/onboarding','GET','profile'),('/api/onboarding','POST','onboarding'),('/api/settings/password','POST','password'),('/api/courses','GET','courses'),('/api/books','GET','books'),('/api/classroom','GET','classroom'),('/api/admin/reference','GET','classReference'),('/api/admin/classes','POST','saveClass'),('/api/admin/enroll','POST','enroll'),('/api/admin/schedule','POST','schedule'),('/api/classwork','GET','work'),('/api/classwork','POST','saveWork'),('/api/classwork','PATCH','editWork'),('/api/classwork/participate','POST','studentPost'),('/api/users','GET','users'),('/api/users','POST','createUser'),('/api/users','PATCH','updateUser'),('/api/assignments','GET','assignmentData'),('/api/game-assignments','GET','studentAssignments'),('/api/assignments','POST','saveAssignment'),('/api/assignment-groups','POST','saveAssignmentGroup'),('/api/usage/start','POST','usage'),('/api/progress','POST','progress'),('/api/progress','GET','readProgress'),('/api/learning','GET','learning'),('/api/learning/level','POST','learnerLevel'),('/api/contact','POST','contact'),('/api/capabilities','GET','capabilities')]
core_modules={'readProgress':'games','session': 'auth', 'login': 'auth', 'signup': 'auth', 'logout': 'auth', 'capabilities': 'auth', 'users': 'users', 'createUser': 'users', 'updateUser': 'users', 'profile': 'settings', 'saveProfile': 'settings', 'password': 'settings', 'onboarding': 'onboarding', 'courses': 'courses', 'classReference': 'courses', 'saveClass': 'courses', 'enroll': 'courses', 'schedule': 'schedules', 'classroom': 'classroom', 'work': 'classwork', 'saveWork': 'classwork', 'editWork': 'classwork', 'studentPost': 'classwork', 'assignmentData': 'assignments', 'saveAssignment': 'assignments', 'saveAssignmentGroup': 'assignments', 'studentAssignments': 'assignments', 'usage': 'games', 'progress': 'games', 'learning': 'learning', 'learnerLevel': 'learning', 'contact': 'contact', 'books': 'books'}
for path,method,handler in core:rows.append({'path':path,'method':method,'handler':handler,'module':core_modules[handler],'target':f'backend/src/controllers/{core_modules[handler]}.controller.ts'})
manifest=json.loads((r/'docs/source-map.json').read_text())
for row in manifest:
 if not row.get('target'):continue
 source=Path(row['source']);target=Path(row['target'])
 if '/app/api/' not in str(source) or not str(target).endswith('.controller.ts'):continue
 path='/api/'+str(source).split('/app/api/')[1].removesuffix('/route.ts')
 text=(r/target).read_text()
 for method in re.findall(r'export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)',text):rows.append({'path':path,'method':method,'handler':method,'module':target.stem,'target':str(target)})
for i,row in enumerate(rows):row['field']=('read' if row['method']=='GET' else 'write')+''.join(x[:1].upper()+x[1:] for x in re.findall(r'[A-Za-z0-9]+',row['path'][5:]))+('' if row['method']=='GET' else row['method'].title())
# Deduplicate same paths/source aliases.
rows=list({(x['path'],x['method']):x for x in rows}.values())
p=r/'backend/src/routes/operations.ts';p.parent.mkdir(parents=True,exist_ok=True)
imports=[]
mods={}
for row in rows:
 if row['module'] not in mods:
  name='m'+str(len(mods));mods[row['module']]=name
  spec=os.path.relpath((r/row['target']).with_suffix(''),p.parent).replace(os.sep,'/')
  imports.append(f"import * as {name} from '{spec}';")
items=[]
for row in rows:
 mod=mods[row['module']]
 items.append('{path:'+json.dumps(row['path'])+',method:'+json.dumps(row['method'])+',field:'+json.dumps(row['field'])+',handler:'+mod+'.'+row['handler']+'}')
p.write_text('\n'.join(imports)+'\nexport const operations = [\n'+',\n'.join(items)+'\n];\n')
frontend=[{k:x[k] for k in ['path','method','field']} for x in rows]
p=r/'frontend/src/graphql/operations.ts';p.parent.mkdir(parents=True,exist_ok=True);p.write_text('// Generated named operations from the backend route registry.\nexport const operations='+json.dumps(frontend,indent=2)+' as const;\n')
print('Named GraphQL operations:',len(rows))
