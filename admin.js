const PRESETS={'OpenRouter (free :free models)':'https://openrouter.ai/api/v1','Groq':'https://api.groq.com/openai/v1','Cerebras':'https://api.cerebras.ai/v1','Google Gemini':'https://generativelanguage.googleapis.com/v1beta/openai','NVIDIA NIM':'https://integrate.api.nvidia.com/v1','Hugging Face Router':'https://router.huggingface.co/v1','Mistral':'https://api.mistral.ai/v1','Together AI':'https://api.together.xyz/v1','SambaNova':'https://api.sambanova.ai/v1','GitHub Models':'https://models.inference.ai.azure.com','DeepSeek':'https://api.deepseek.com/v1','OpenAI':'https://api.openai.com/v1','Custom':''};
let tab='ov',settings={};const V=$('#view');
$$('#tabs button').forEach(b=>b.onclick=()=>{$$('#tabs button').forEach(x=>x.classList.toggle('on',x===b));tab=b.dataset.t;render()});
(async()=>{try{const r=await api('/api/me');if(!r.user||r.user.role!=='admin')return location.href='/chat';settings=r.settings;applyBrand(settings);render()}catch{location.href='/login'}})();
const tg=(on,id)=>`<div class="tg ${on?'on':''}" data-tg="${id}"></div>`;
const render=()=>({ov:rOv,prov:rProv,mod:rMod,brand:rBrand,usr:rUsr})[tab]();
async function rProv(){const ps=await api('/api/admin/providers');
 V.innerHTML=`<div class="panel glass"><h3>Add / edit provider</h3><p class="sub">Any OpenAI-compatible endpoint. Multiple API keys (one per line) rotate automatically.</p>
 <div class="grid2"><div><label>Preset</label><select id="pre">${Object.keys(PRESETS).map(k=>`<option>${k}</option>`)}</select></div><div><label>Display name</label><input id="pn"></div></div>
 <label>Base URL</label><input id="pu" placeholder="https://.../v1"><label>API key(s) - leave empty to keep existing</label><textarea id="pk" rows="3" placeholder="sk-...\nsk-..."></textarea>
 <input type="hidden" id="pid"><div style="margin-top:14px"><button class="btn pri" id="ps">Save provider</button></div></div>
 <div class="panel glass"><h3>Providers</h3>${ps.map(p=>`<div class="item"><div class="grow"><b>${esc(p.name)}</b><small>${esc(p.baseUrl)} · ${p.keyCount} key(s)</small></div>${tg(p.enabled,p.id)}
 <button class="btn sm" data-f="${p.id}">Fetch models</button><button class="btn sm" data-e="${p.id}">Edit</button><button class="btn sm danger" data-d="${p.id}">Delete</button></div><div id="d${p.id}"></div>`).join('')||'<p class="sub">No providers yet.</p>'}</div>`;
 $('#pre').onchange=e=>{const k=e.target.value;$('#pu').value=PRESETS[k];if(k!=='Custom')$('#pn').value=k.split(' (')[0]};$('#pre').onchange({target:$('#pre')});
 $('#ps').onclick=async()=>{try{await api('/api/admin/providers','PUT',{id:$('#pid').value||undefined,name:$('#pn').value,baseUrl:$('#pu').value,apiKeys:$('#pk').value,enabled:true});toast('Saved');rProv()}catch(e){toast(e.message)}};
 $$('[data-e]').forEach(b=>b.onclick=()=>{const p=ps.find(x=>x.id===b.dataset.e);$('#pid').value=p.id;$('#pn').value=p.name;$('#pu').value=p.baseUrl;$('#pk').value='';scrollTo({top:0,behavior:'smooth'})});
 $$('[data-d]').forEach(b=>b.onclick=async()=>{if(confirm('Delete provider and its models?')){await api('/api/admin/providers/'+b.dataset.d,'DELETE');rProv()}});
 $$('[data-tg]').forEach(t=>t.onclick=async()=>{const p=ps.find(x=>x.id===t.dataset.tg);await api('/api/admin/providers','PUT',{...p,enabled:!p.enabled});rProv()});
 $$('[data-f]').forEach(b=>b.onclick=()=>discover(b.dataset.f,ps.find(x=>x.id===b.dataset.f)))}
async function discover(id){const box=$('#d'+id);box.innerHTML='<p class="sub" style="margin-top:10px">Loading models...</p>';
 try{const list=await api('/api/admin/providers/'+id+'/discover','POST');
  box.innerHTML=`<div class="panel glass" style="margin-top:10px;padding:14px"><div style="display:flex;gap:10px"><input id="fs${id}" placeholder="Filter (try :free)"><button class="btn sm" id="fa${id}">Select shown</button><button class="btn sm pri" id="fi${id}">Import</button></div><div class="disc" id="fl${id}"></div></div>`;
  const draw=()=>{const f=$('#fs'+id).value.toLowerCase();$('#fl'+id).innerHTML=list.filter(x=>x.modelId.toLowerCase().includes(f)).map(x=>`<label class="o"><input type="checkbox" value="${esc(x.modelId)}" ${x.added?'disabled checked':''}>${esc(x.modelId)}${x.free?'<span class="tag">free</span>':''}${x.added?'<span class="tag">added</span>':''}</label>`).join('')};
  draw();$('#fs'+id).oninput=draw;$('#fa'+id).onclick=()=>$$('#fl'+id+' input:not(:disabled)').forEach(c=>c.checked=true);
  $('#fi'+id).onclick=async()=>{const items=$$('#fl'+id+' input:checked:not(:disabled)').map(c=>({modelId:c.value}));if(!items.length)return toast('Nothing selected');await api('/api/admin/models/bulk','POST',{providerId:id,items});toast(items.length+' models imported');box.innerHTML=''}}
 catch(e){box.innerHTML=`<p class="err">${esc(e.message)}</p>`}}
async function rMod(){const ms=await api('/api/admin/models'),ps=await api('/api/admin/providers');
 V.innerHTML=`<div class="panel glass"><h3>Models (${ms.length})</h3><p class="sub">Toggle visibility for users, rename, upload a logo, or test.</p>
 <div style="display:flex;gap:10px;flex-wrap:wrap"><select id="ap" style="max-width:200px">${ps.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`)}</select><input id="am" placeholder="Model ID e.g. meta-llama/llama-3.3-70b-instruct:free" style="flex:1;min-width:220px"><button class="btn pri" id="aa">Add</button></div>
 ${ms.map(m=>`<div class="item"><label style="margin:0;cursor:pointer" title="Upload logo">${avatar(m,40)}<input type="file" accept="image/*" hidden data-lg="${m.id}"></label>
 <div class="grow"><input value="${esc(m.name)}" data-n="${m.id}" style="padding:7px 10px"><small>${esc(m.provider||'?')} · ${esc(m.modelId)}</small><small id="t${m.id}"></small></div>${tg(m.enabled,m.id)}
 <button class="btn sm" data-t="${m.id}">Test</button><button class="btn sm danger" data-x="${m.id}">✕</button></div>`).join('')}</div>`;
 $('#aa').onclick=async()=>{if(!$('#am').value)return;await api('/api/admin/models','POST',{providerId:$('#ap').value,modelId:$('#am').value.trim()});rMod()};
 $$('[data-tg]').forEach(t=>t.onclick=async()=>{const m=ms.find(x=>x.id===t.dataset.tg);await api('/api/admin/models/'+m.id,'PUT',{enabled:!m.enabled});rMod()});
 $$('[data-n]').forEach(i=>i.onchange=async()=>{await api('/api/admin/models/'+i.dataset.n,'PUT',{name:i.value});toast('Renamed')});
 $$('[data-lg]').forEach(i=>i.onchange=async()=>{if(i.files[0]){await api('/api/admin/models/'+i.dataset.lg,'PUT',{logo:await fileToDataURL(i.files[0],96)});rMod()}});
 $$('[data-x]').forEach(b=>b.onclick=async()=>{await api('/api/admin/models/'+b.dataset.x,'DELETE');rMod()});
 $$('[data-t]').forEach(b=>b.onclick=async()=>{const o=$('#t'+b.dataset.t);o.textContent='Testing...';const r=await api('/api/admin/models/'+b.dataset.t+'/test','POST');o.style.color=r.ok?'#6fe79a':'#ff8e8e';o.textContent=r.ok?`✓ ${r.ms}ms - ${r.reply}`:'✗ '+r.error})}
async function rOv(){const s=await api('/api/admin/stats');
 V.innerHTML=`<div class="panel glass"><h3>Overview</h3><p class="sub">Live numbers from your workspace.</p><div class="stats">${[['users','Users'],['chats','Chats'],['messages','Messages'],['providers','Providers'],['modelsOn','Models enabled']].map(([k,l])=>`<div class="stat"><b>${s[k]}</b><span>${l}</span></div>`).join('')}</div></div>
 <div class="panel glass"><h3>Recent chats</h3>${s.recent.map(c=>`<div class="item"><div class="grow"><b>${esc(c.title)}</b><small>${esc(c.user||'?')} · ${new Date(c.updated).toLocaleString()}</small></div></div>`).join('')||'<p class="sub">Nothing yet.</p>'}</div>
 ${s.providers?'':'<div class="panel glass"><h3>Get started</h3><p class="sub">Open the Providers tab, add an endpoint and API key, then fetch and import models.</p></div>'}`}
function rBrand(){V.innerHTML=`<div class="panel glass"><h3>Branding</h3><p class="sub">Shown to users on the landing page, login and chat.</p>
 <div class="logoup"><span id="bl">${logoHTML(settings)}</span><div><label style="margin-top:0">Company logo</label><input type="file" id="lf" accept="image/*"> <button class="btn sm" id="lc" style="margin-top:8px">Remove logo</button></div></div>
 <label>Company name</label><input id="bn" value="${esc(settings.name)}"><label>Landing tagline</label><input id="bt" value="${esc(settings.tagline||'')}">
 <div class="item"><div class="grow"><b>Allow new sign-ups</b><small>Turn off to close registration</small></div><div class="tg ${settings.allowSignup!==false?'on':''}" id="asg"></div></div><div style="margin-top:16px"><button class="btn pri" id="bs">Save branding</button></div></div>`;
 $('#lf').onchange=async e=>{if(e.target.files[0]){settings.logo=await fileToDataURL(e.target.files[0],192);$('#bl').innerHTML=logoHTML(settings)}};
 $('#lc').onclick=()=>{settings.logo='';$('#bl').innerHTML=logoHTML(settings)};
 $('#asg').onclick=()=>{settings.allowSignup=settings.allowSignup===false;$('#asg').classList.toggle('on',settings.allowSignup)};
 $('#bs').onclick=async()=>{settings=await api('/api/admin/settings','PUT',{name:$('#bn').value,tagline:$('#bt').value,logo:settings.logo,allowSignup:settings.allowSignup!==false});applyBrand(settings);toast('Branding saved')}}
async function rUsr(){const us=await api('/api/admin/users');V.innerHTML=`<div class="panel glass"><h3>Users (${us.length})</h3>${us.map(u=>`<div class="item"><div class="grow"><b>${esc(u.name)}</b> <span class="tag">${u.role}</span>${u.banned?'<span class="tag" style="background:rgba(255,80,80,.2);color:#ff8e8e">banned</span>':''}<small>${esc(u.email)}</small></div>
 <button class="btn sm" data-r="${u.id}" data-v="${u.role==='admin'?'user':'admin'}">Make ${u.role==='admin'?'user':'admin'}</button><button class="btn sm" data-b="${u.id}" data-v="${!u.banned}">${u.banned?'Unban':'Ban'}</button><button class="btn sm danger" data-x="${u.id}">Delete</button></div>`).join('')}</div>`;
 const run=async f=>{try{await f();rUsr()}catch(e){toast(e.message)}};
 $$('[data-r]').forEach(b=>b.onclick=()=>run(()=>api('/api/admin/users/'+b.dataset.r,'PUT',{role:b.dataset.v})));
 $$('[data-b]').forEach(b=>b.onclick=()=>run(()=>api('/api/admin/users/'+b.dataset.b,'PUT',{banned:b.dataset.v==='true'})));
 $$('[data-x]').forEach(b=>b.onclick=()=>confirm('Delete user?')&&run(()=>api('/api/admin/users/'+b.dataset.x,'DELETE')))}
