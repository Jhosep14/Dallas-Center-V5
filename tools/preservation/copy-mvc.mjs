import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import postcss from 'postcss';
const source='/Users/thewanted/Backend Sample - MVC';const root=process.cwd();
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const protectedRoots=['frontend/src/views'];
const protectedFiles=[];
function walk(folder){for(const item of fs.readdirSync(folder,{withFileTypes:true})){const file=path.join(folder,item.name);if(item.isDirectory())walk(file);else protectedFiles.push({file:path.relative(root,file),sha256:digest(file)});}}
for(const folder of protectedRoots)walk(path.join(root,folder));for(const file of ['frontend/src/app/page.tsx','frontend/src/styles/globals.css'])protectedFiles.push({file,sha256:digest(file)});
fs.mkdirSync('docs/preservation',{recursive:true});if(!fs.existsSync('docs/preservation/approved-v5-files.json'))fs.writeFileSync('docs/preservation/approved-v5-files.json',JSON.stringify(protectedFiles,null,2));
fs.mkdirSync('frontend/public/mvc',{recursive:true});fs.cpSync(source+'/public/images','frontend/public/mvc/images',{recursive:true});fs.copyFileSync(source+'/public/favicon-tabby.png','frontend/public/mvc/favicon-tabby.png');
const customNames=new Set(JSON.parse(fs.readFileSync('docs/preservation/mvc-class-names.json','utf8')));fs.copyFileSync('docs/preservation/mvc-class-names.json','frontend/src/styles/mvc-class-names.json');
const css=postcss.parse(fs.readFileSync(source+'/public/css/output.css','utf8'));
css.walkRules(rule=>{
 let parent=rule.parent;while(parent){if(parent.type==='atrule'&&/keyframes$/.test(parent.name))return;parent=parent.parent;}
 // Nested Tailwind rules keep their original relative selector under the scoped parent.
 if(rule.selector.includes('&'))return;
 rule.selectors=rule.selectors.map(selector=>{
  selector=selector.replace(/\.([A-Za-z][\w-]*)(?![\w-])/g,(match,name)=>customNames.has(name)?'.mvc-'+name:match);
  if(selector===':root'||selector===':host'||selector==='html'||selector==='body'||selector==='html, :host')return ':where(.mvc-scope)';
  if(selector.startsWith('body > header'))return ':where(.mvc-scope).mvc-header-shell > header'+selector.slice('body > header'.length);
  if(selector.startsWith('html:has('))return ':where(.mvc-scope)'+selector.slice(4);
  return ':where(.mvc-scope) '+selector;
 });
});
const output='/* MVC stylesheet preserved from Backend Sample - MVC/public/css/output.css.\n   Selectors scoped to .mvc-scope; account class names isolated from V5 legacy CSS. */\n'+css.toString();
fs.writeFileSync('frontend/src/styles/mvc-preserved.css',output);
const files=[];function inventory(folder){for(const item of fs.readdirSync(folder,{withFileTypes:true})){const file=path.join(folder,item.name);if(item.isDirectory())inventory(file);else files.push({source:path.relative(root+'/frontend/public/mvc',file),sha256:digest(file)});}}inventory(root+'/frontend/public/mvc');fs.writeFileSync('docs/preservation/mvc-assets.json',JSON.stringify({source,sourceStylesheetSha256:digest(source+'/public/css/output.css'),files},null,2));
console.log(`Copied ${files.length} MVC assets. Preserved ${protectedFiles.length} approved V5 files.`);
