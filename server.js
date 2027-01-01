/* BlazeNodes AI - zero-dependency server (Node 18+) */
'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,PUB=path.join(__dirname,'public'),DB_FILE=path.join(__dirname,'data','db.json');
fs.mkdirSync(path.dirname(DB_FILE),{recursive:true});
const DEF={users:[],sessions:{},providers:[],models:[],chats:[],settings:{name:'BlazeNodes AI',logo:'',tagline:'Ask once. Hear from every model.',allowSignup:true}};
let db=JSON.parse(JSON.stringify(DEF));
if(fs.existsSync(DB_FILE)){try{const j=JSON.parse(fs.readFileSync(DB_FILE,'utf8'));db={...db,...j,settings:{...DEF.settings,...(j.settings||{})}}}
 catch(e){fs.copyFileSync(DB_FILE,DB_FILE+'.corrupt-'+Date.now());console.error('Database was corrupt - backup saved, starting fresh')}}
for(const t of Object.keys(db.sessions))if(Date.now()-db.sessions[t].at>365*864e5)delete db.sessions[t];
let tm;const flush=()=>{try{fs.writeFileSync(DB_FILE+'.tmp',JSON.stringify(db));fs.renameSync(DB_FILE+'.tmp',DB_FILE)}catch(e){console.error('save failed',e.message)}};
const save=()=>{clearTimeout(tm);tm=setTimeout(flush,200)};
['SIGINT','SIGTERM'].forEach(s=>process.on(s,()=>{flush();process.exit(0)}));
process.on('uncaughtException',e=>console.error('uncaught',e));process.on('unhandledRejection',e=>console.error('unhandled',e));

/* helpers */
const uid=()=>crypto.randomBytes(8).toString('hex');
const hash=(p,s=crypto.randomBytes(16).toString('hex'))=>s+':'+crypto.scryptSync(p,s,64).toString('hex');
const check=(p,h)=>{try{const a=Buffer.from(hash(p,h.split(':')[0])),b=Buffer.from(h);return a.length===b.length&&crypto.timingSafeEqual(a,b)}catch{return false}};
const hits=new Map();
function limit(key,max,ms){const n=Date.now(),a=(hits.get(key)||[]).filter(t=>n-t<ms);if(a.length>=max){hits.set(key,a);return false}a.push(n);hits.set(key,a);return true}
setInterval(()=>{const n=Date.now();for(const[k,a]of hits)if(!a.length||n-a[a.length-1]>36e5)hits.delete(k)},6e5).unref();
const ipOf=r=>String(r.headers['x-forwarded-for']||r.socket.remoteAddress||'').split(',')[0].trim();
const cookies=r=>Object.fromEntries((r.headers.cookie||'').split(';').map(c=>c.trim().split('=')).filter(a=>a[0]).map(a=>[a[0],decodeURIComponent(a[1]||'')]));
const pub=u=>({id:u.id,name:u.name,email:u.email,role:u.role});
const pubSettings=()=>({name:db.settings.name,logo:db.settings.logo,tagline:db.settings.tagline,allowSignup:db.settings.allowSignup!==false});
const prov=m=>db.providers.find(p=>p.id===m.providerId);
const keyList=p=>(p.apiKeys||'').split('\n').map(s=>s.trim()).filter(Boolean).sort(()=>Math.random()-.5);
const hdrs=(p,k)=>{const h={'Content-Type':'application/json'};if(k)h.Authorization='Bearer '+k;if(/openrouter/.test(p.baseUrl)){h['HTTP-Referer']='http://localhost';h['X-Title']=db.settings.name}return h};
const errMsg=(j,s)=>{const e=j&&j.error;return(e&&(e.message||(typeof e==='string'?e:JSON.stringify(e))))||(j&&j.message)||('HTTP '+s)};
const endpoint=p=>p.baseUrl.replace(/\/+$/,'');

/* mini router */
const routes=[];
const route=(method,pat,...h)=>{const keys=[];const re=new RegExp('^'+pat.replace(/:(\w+)/g,(_,k)=>{keys.push(k);return'([^/]+)'})+'/?$');routes.push({method,re,keys,h})};
const app={get:(p,...h)=>route('GET',p,...h),post:(p,...h)=>route('POST',p,...h),put:(p,...h)=>route('PUT',p,...h),delete:(p,...h)=>route('DELETE',p,...h)};
function auth(req,res,next){const s=db.sessions[cookies(req).bn_sess];const u=s&&db.users.find(u=>u.id===s.userId);
 if(!u||u.banned)return res.status(401).json({error:'Not signed in'});req.user=u;next()}
const admin=(req,res,next)=>auth(req,res,()=>req.user.role==='admin'?next():res.status(403).json({error:'Admins only'}));
function startSession(res,u){const t=crypto.randomBytes(32).toString('hex');db.sessions[t]={userId:u.id,at:Date.now()};save();
 res.setHeader('Set-Cookie',`bn_sess=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${365*86400}`)}

/* auth */
app.get('/api/settings',(q,r)=>r.json(pubSettings()));
app.get('/api/me',(req,res)=>{const s=db.sessions[cookies(req).bn_sess];const u=s&&db.users.find(u=>u.id===s.userId);res.json({user:u&&!u.banned?pub(u):null,settings:pubSettings()})});
app.post('/api/signup',(req,res)=>{
 if(!limit('auth:'+ipOf(req),20,9e5))return res.status(429).json({error:'Too many attempts - try again later'});
 const{name,email,password}=req.body||{};
 if(typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email)||email.length>120||typeof password!=='string'||password.length<6||password.length>200)return res.status(400).json({error:'Valid email and a 6+ character password required'});
 if(db.users.length&&db.settings.allowSignup===false)return res.status(403).json({error:'Sign-ups are closed'});
 if(db.users.find(u=>u.email===email.toLowerCase()))return res.status(400).json({error:'Email already registered'});
 const u={id:uid(),name:String(name||email.split('@')[0]).trim().slice(0,40)||'User',email:email.toLowerCase(),pass:hash(password),role:db.users.length?'user':'admin',created:Date.now()};
 db.users.push(u);startSession(res,u);res.json({user:pub(u)})});
app.post('/api/login',(req,res)=>{
 if(!limit('auth:'+ipOf(req),20,9e5))return res.status(429).json({error:'Too many attempts - try again later'});
 const{email,password}=req.body||{};const u=db.users.find(u=>u.email===String(email||'').toLowerCase());
 if(!u||!check(String(password||''),u.pass))return res.status(400).json({error:'Wrong email or password'});
 if(u.banned)return res.status(403).json({error:'Account disabled'});startSession(res,u);res.json({user:pub(u)})});
app.post('/api/logout',(req,res)=>{delete db.sessions[cookies(req).bn_sess];save();res.setHeader('Set-Cookie','bn_sess=; Path=/; Max-Age=0');res.json({ok:true})});

/* model calls (streaming, key rotation, retries) */
app.get('/api/models',auth,(req,res)=>res.json(db.models.filter(m=>m.enabled&&prov(m)&&prov(m).enabled).map(m=>({id:m.id,name:m.name,logo:m.logo,provider:prov(m).name}))));
async function streamModel(m,messages,onDelta,signal){
 const p=prov(m),keys=keyList(p);if(!keys.length)keys.push('');let err='Failed',emitted=false;
 for(const k of keys.slice(0,3)){
  if(signal.aborted)throw new Error('Stopped');
  const mc=new AbortController(),onAbort=()=>mc.abort();signal.addEventListener('abort',onAbort);
  let timer;const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>mc.abort(),60000)};arm();
  try{
   const r=await fetch(endpoint(p)+'/chat/completions',{method:'POST',headers:hdrs(p,k),body:JSON.stringify({model:m.modelId,messages,max_tokens:4096,stream:true}),signal:mc.signal});
   if(!r.ok){const j=await r.json().catch(()=>({}));err=errMsg(j,r.status);if([401,402,403,429,500,502,503].includes(r.status))continue;const fe=new Error(err);fe.fatal=true;throw fe}
   if(!(r.headers.get('content-type')||'').includes('event-stream')){
    const j=await r.json();const c=j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content;
    if(!c)throw Object.assign(new Error(errMsg(j,'empty response')),{fatal:true});emitted=true;onDelta(c);return c}
   const rd=r.body.getReader(),dec=new TextDecoder();let buf='',full='';
   for(;;){const{value,done}=await rd.read();if(done)break;arm();buf+=dec.decode(value,{stream:true});let i;
    while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!line.startsWith('data:'))continue;const d=line.slice(5).trim();if(!d||d==='[DONE]')continue;
     try{const j=JSON.parse(d);if(j.error)throw Object.assign(new Error(errMsg(j,'stream error')),{fatal:true});const t=j.choices&&j.choices[0]&&j.choices[0].delta&&j.choices[0].delta.content;if(t){full+=t;emitted=true;onDelta(t)}}catch(e){if(e.fatal)throw e}}}
   if(!full)throw Object.assign(new Error('Empty response'),{fatal:true});return full}
  catch(e){if(signal.aborted)throw new Error('Stopped');err=mc.signal.aborted?'Timed out':e.message;if(e.fatal||emitted){const fe=new Error(err);fe.fatal=true;throw fe}}
  finally{clearTimeout(timer);signal.removeEventListener('abort',onAbort)}
 }
 throw new Error(err)}
const callModel=(m,msgs)=>streamModel(m,msgs,()=>{},new AbortController().signal);

/* chats */
app.post('/api/chat',auth,async(req,res)=>{
 if(!limit('chat:'+req.user.id,40,6e4))return res.status(429).json({error:'Slow down - too many requests'});
 const{chatId,prompt,modelIds}=req.body||{};
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>20000||!Array.isArray(modelIds)||!modelIds.length)return res.status(400).json({error:'A prompt and at least one model are required'});
 const ms=[...new Set(modelIds)].slice(0,6).map(id=>db.models.find(m=>m.id===id)).filter(m=>m&&m.enabled&&prov(m)&&prov(m).enabled);
 if(!ms.length)return res.status(400).json({error:'Selected models are unavailable'});
 let chat=db.chats.find(c=>c.id===chatId&&c.userId===req.user.id),isNew=false;
 if(!chat){chat={id:uid(),userId:req.user.id,title:prompt.trim().replace(/\s+/g,' ').slice(0,60),messages:[],updated:Date.now()};isNew=true}
 const past=chat.messages.slice(-16);
 res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no'});
 const ctl=new AbortController();res.on('close',()=>{if(!res.writableEnded)ctl.abort()});
 const send=o=>{if(!res.writableEnded&&!res.destroyed)res.write(JSON.stringify(o)+'\n')};
 send({type:'meta',chatId:chat.id});
 const answers=await Promise.all(ms.map(async m=>{
  const msgs=[{role:'system',content:'You are a helpful assistant inside '+db.settings.name+'. Use clear, well-structured Markdown with short paragraphs.'}];
  for(const x of past){if(x.role==='user')msgs.push({role:'user',content:x.content});else{const a=x.answers.find(a=>a.modelId===m.id&&a.content);if(a)msgs.push({role:'assistant',content:a.content})}}
  msgs.push({role:'user',content:prompt});
  const base={modelId:m.id,name:m.name,logo:m.logo},t0=Date.now();let part='',a;
  try{const content=await streamModel(m,msgs,t=>{part+=t;send({type:'delta',modelId:m.id,text:t})},ctl.signal);a={...base,content,ms:Date.now()-t0}}
  catch(e){const msg=String(e.message).slice(0,300);a=part?{...base,content:part,stopped:true,error:ctl.signal.aborted?undefined:msg,ms:Date.now()-t0}:{...base,error:msg}}
  send({type:'answer',answer:a});return a}));
 if(isNew)db.chats.push(chat);
 chat.messages.push({role:'user',content:prompt},{role:'assistant',answers});chat.updated=Date.now();save();
 send({type:'done'});res.end()});
app.get('/api/chats',auth,(req,res)=>res.json(db.chats.filter(c=>c.userId===req.user.id).sort((a,b)=>b.updated-a.updated).map(c=>({id:c.id,title:c.title,updated:c.updated}))));
app.get('/api/chats/:id',auth,(req,res)=>{const c=db.chats.find(c=>c.id===req.params.id&&c.userId===req.user.id);c?res.json(c):res.status(404).json({error:'Not found'})});
app.put('/api/chats/:id',auth,(req,res)=>{const c=db.chats.find(c=>c.id===req.params.id&&c.userId===req.user.id);if(!c)return res.status(404).json({error:'Not found'});
 const t=String((req.body||{}).title||'').trim().slice(0,80);if(t)c.title=t;save();res.json({ok:true})});
app.delete('/api/chats/:id',auth,(req,res)=>{db.chats=db.chats.filter(c=>!(c.id===req.params.id&&c.userId===req.user.id));save();res.json({ok:true})});

/* admin */
const maskP=p=>({id:p.id,name:p.name,baseUrl:p.baseUrl,enabled:p.enabled,keyCount:(p.apiKeys||'').split('\n').filter(s=>s.trim()).length});
app.get('/api/admin/stats',admin,(q,r)=>r.json({users:db.users.length,chats:db.chats.length,messages:db.chats.reduce((n,c)=>n+c.messages.length,0),providers:db.providers.length,models:db.models.length,modelsOn:db.models.filter(m=>m.enabled).length,
 recent:db.chats.slice().sort((a,b)=>b.updated-a.updated).slice(0,6).map(c=>({title:c.title,updated:c.updated,user:(db.users.find(u=>u.id===c.userId)||{}).name}))}));
app.get('/api/admin/providers',admin,(q,r)=>r.json(db.providers.map(maskP)));
app.put('/api/admin/providers',admin,(req,res)=>{const b=req.body||{};if(!b.name||!/^https?:\/\//.test(b.baseUrl||''))return res.status(400).json({error:'Name and a valid base URL (https://...) are required'});
 let p=db.providers.find(p=>p.id===b.id);if(!p){p={id:uid(),apiKeys:''};db.providers.push(p)}
 p.name=String(b.name).slice(0,40);p.baseUrl=b.baseUrl.trim();p.enabled=b.enabled!==false;if(b.apiKeys&&b.apiKeys.trim())p.apiKeys=b.apiKeys;save();res.json(maskP(p))});
app.delete('/api/admin/providers/:id',admin,(req,res)=>{db.providers=db.providers.filter(p=>p.id!==req.params.id);db.models=db.models.filter(m=>m.providerId!==req.params.id);save();res.json({ok:true})});
app.post('/api/admin/providers/:id/discover',admin,async(req,res)=>{const p=db.providers.find(p=>p.id===req.params.id);if(!p)return res.status(404).json({error:'Not found'});
 try{const k=keyList(p)[0];const r=await fetch(endpoint(p)+'/models',{headers:k?{Authorization:'Bearer '+k}:{},signal:AbortSignal.timeout(30000)});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(errMsg(j,r.status));
  const arr=Array.isArray(j)?j:(j.data||j.models||[]);
  res.json(arr.map(x=>typeof x==='string'?x:(x.id||x.name)).filter(Boolean).slice(0,800).map(id=>({modelId:id,free:/:free$/.test(id),added:db.models.some(m=>m.providerId===p.id&&m.modelId===id)})))}
 catch(e){res.status(400).json({error:e.message})}});
app.get('/api/admin/models',admin,(q,r)=>r.json(db.models.map(m=>({...m,provider:(prov(m)||{}).name}))));
app.post('/api/admin/models/bulk',admin,(req,res)=>{const{providerId,items}=req.body||{};if(!db.providers.find(p=>p.id===providerId))return res.status(400).json({error:'Bad provider'});
 for(const i of items||[])if(i&&i.modelId&&!db.models.some(m=>m.providerId===providerId&&m.modelId===i.modelId))db.models.push({id:uid(),providerId,modelId:i.modelId,name:i.name||i.modelId.split('/').pop().replace(/:free$/,''),logo:'',enabled:true});
 save();res.json({ok:true})});
app.post('/api/admin/models',admin,(req,res)=>{const b=req.body||{};if(!b.providerId||!b.modelId)return res.status(400).json({error:'providerId and modelId required'});
 db.models.push({id:uid(),providerId:b.providerId,modelId:b.modelId,name:b.name||b.modelId.split('/').pop(),logo:'',enabled:true});save();res.json({ok:true})});
app.put('/api/admin/models/:id',admin,(req,res)=>{const m=db.models.find(m=>m.id===req.params.id);if(!m)return res.status(404).json({error:'Not found'});
 for(const k of['name','logo','enabled','modelId'])if(k in req.body)m[k]=req.body[k];save();res.json({ok:true})});
app.delete('/api/admin/models/:id',admin,(req,res)=>{db.models=db.models.filter(m=>m.id!==req.params.id);save();res.json({ok:true})});
app.post('/api/admin/models/:id/test',admin,async(req,res)=>{const m=db.models.find(m=>m.id===req.params.id);if(!m)return res.status(404).json({error:'Not found'});
 try{const t=Date.now(),c=await callModel(m,[{role:'user',content:'Say hi in 5 words.'}]);res.json({ok:true,reply:c.slice(0,120),ms:Date.now()-t})}catch(e){res.json({ok:false,error:e.message})}});
app.put('/api/admin/settings',admin,(req,res)=>{const b=req.body||{},s=db.settings;
 if(typeof b.name==='string'&&b.name.trim())s.name=b.name.trim().slice(0,40);if(typeof b.tagline==='string')s.tagline=b.tagline.slice(0,200);
 if(typeof b.logo==='string')s.logo=b.logo;if(typeof b.allowSignup==='boolean')s.allowSignup=b.allowSignup;save();res.json(pubSettings())});
app.get('/api/admin/users',admin,(q,r)=>r.json(db.users.map(u=>({...pub(u),banned:!!u.banned,created:u.created}))));
app.put('/api/admin/users/:id',admin,(req,res)=>{const u=db.users.find(u=>u.id===req.params.id);if(!u)return res.status(404).json({error:'Not found'});
 if(u.id===req.user.id)return res.status(400).json({error:"You can't change your own account"});
 if('role'in req.body)u.role=req.body.role==='admin'?'admin':'user';if('banned'in req.body)u.banned=!!req.body.banned;save();res.json({ok:true})});
app.delete('/api/admin/users/:id',admin,(req,res)=>{if(req.params.id===req.user.id)return res.status(400).json({error:"You can't delete yourself"});
 db.users=db.users.filter(u=>u.id!==req.params.id);db.chats=db.chats.filter(c=>c.userId!==req.params.id);save();res.json({ok:true})});

/* server + static files */
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.webp':'image/webp','.woff2':'font/woff2'};
function serveStatic(req,res,pathname){
 let p=path.normalize(path.join(PUB,pathname==='/'?'index.html':pathname));
 if(!p.startsWith(PUB))return res.writeHead(403).end('Forbidden');
 if(!path.extname(p)&&fs.existsSync(p+'.html'))p+='.html';
 fs.stat(p,(e,st)=>{if(e||!st.isFile()){res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});return res.end('<body style="font-family:sans-serif;background:#0a0a0c;color:#eee;display:grid;place-items:center;height:100vh"><div><h1>404</h1><a style="color:#ffc21a" href="/">Back home</a></div>')}
  res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream','Cache-Control':'no-cache'});fs.createReadStream(p).pipe(res)})}
http.createServer((req,res)=>{
 res.status=n=>{res.statusCode=n;return res};
 res.json=o=>{if(!res.headersSent)res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(o))};
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');res.setHeader('X-Frame-Options','SAMEORIGIN');
 let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://x').pathname)}catch{return res.writeHead(400).end()}
 if(!pathname.startsWith('/api/')){if(req.method!=='GET'&&req.method!=='HEAD')return res.writeHead(405).end();return serveStatic(req,res,pathname)}
 const chunks=[];let size=0,dead=false;
 req.on('data',c=>{size+=c.length;if(size>12e6&&!dead){dead=true;res.status(413).json({error:'Payload too large'});req.destroy()}else if(!dead)chunks.push(c)});
 req.on('end',async()=>{if(dead)return;
  try{req.body=chunks.length?JSON.parse(Buffer.concat(chunks).toString()):{}}catch{return res.status(400).json({error:'Invalid JSON'})}
  const r=routes.find(r=>r.method===req.method&&r.re.test(pathname));
  if(!r)return res.status(404).json({error:'Not found'});
  const mt=pathname.match(r.re);req.params={};r.keys.forEach((k,i)=>req.params[k]=mt[i+1]);
  let i=0;const next=async()=>{const h=r.h[i++];if(h)try{await h(req,res,next)}catch(e){console.error(e);if(!res.headersSent)res.status(500).json({error:'Server error'});else res.end()}};
  next()})
}).listen(PORT,()=>console.log(`\n  BlazeNodes AI running -> http://localhost:${PORT}\n  First account you sign up becomes the admin.\n`));
