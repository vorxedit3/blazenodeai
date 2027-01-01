let models=[],sel=new Set(JSON.parse(localStorage.bn_sel||'[]')),cur=null,busy=false,chats=[],ctl=null,me={};
const pane=$('#pane'),col=$('#col'),thread=$('#thread'),shell=$('#shell');
const SUG=['Explain quantum computing like I am 12','Write a Python script to rename files in bulk','Give me a 7-day healthy meal plan','Compare REST and GraphQL with a table','Help me brainstorm startup ideas'];
const mobile=()=>innerWidth<=860;
async function init(){
 try{const{user,settings}=await api('/api/me');if(!user)return location.href='/login';me=user;applyBrand(settings);
  $('#mn').textContent=user.name;$('#me').textContent=user.email;$('#mav').textContent=user.name[0].toUpperCase();if(user.role==='admin')$('#adm').style.display='';
  const h=new Date().getHours(),g=h<5?'Burning the midnight oil':h<12?'Good morning':h<17?'Good afternoon':'Good evening';
  $('#sp').textContent=`${g}, ${user.name.split(' ')[0]}. Ask once - compare the best models side by side.`;
  models=await api('/api/models');sel=new Set([...sel].filter(id=>models.some(m=>m.id===id)));if(!sel.size&&models.length)sel.add(models[0].id);
  $('#sugs').innerHTML=SUG.map(s=>`<div class="sg"><b>↳</b>${esc(s)}</div>`).join('');
  $$('.sg').forEach(d=>d.onclick=()=>{$('#q').value=d.textContent.slice(1);send()});
  if(mobile())shell.classList.add('collapsed');syncBurger();renderSel();renderPop();await loadHist();$('#q').focus()}
 catch(e){if(e.status===401)location.href='/login'}}
function syncBurger(){const c=shell.classList.contains('collapsed');$('#op').style.display=c&&!mobile()?'':'none';$('#bg2').style.display=mobile()?'':'none'}
function grp(t){const n=new Date(),d=new Date(t),days=Math.round((new Date(n.getFullYear(),n.getMonth(),n.getDate())-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);return days<1?'Today':days<2?'Yesterday':days<8?'Previous 7 days':'Older'}
async function loadHist(){chats=await api('/api/chats');drawHist()}
function drawHist(){const f=$('#sf').value.toLowerCase(),g={};chats.filter(c=>c.title.toLowerCase().includes(f)).forEach(c=>(g[grp(c.updated)]=g[grp(c.updated)]||[]).push(c));
 $('#sess').innerHTML=Object.keys(g).map(k=>`<div class="sec">${k}</div>`+g[k].map(c=>`<div class="si ${c.id===cur?'on':''}" data-id="${c.id}" title="Double-click to rename"><span>${esc(c.title)}</span><i data-del="${c.id}" title="Delete">✕</i></div>`).join('')).join('')||'<div class="sec">No chats yet</div>';
 $$('.si').forEach(e=>{e.onclick=ev=>ev.target.dataset.del?delChat(ev.target.dataset.del):openChat(e.dataset.id);e.ondblclick=()=>renameChat(e.dataset.id)})}
async function renameChat(id){const c=chats.find(c=>c.id===id),t=prompt('Rename chat',c.title);if(t&&t.trim()){await api('/api/chats/'+id,'PUT',{title:t});if(id===cur)$('#ttl').textContent=t.trim();loadHist()}}
async function delChat(id){if(!confirm('Delete this chat?'))return;await api('/api/chats/'+id,'DELETE');if(cur===id)newChat();loadHist()}
function newChat(){if(busy)return;cur=null;col.innerHTML='';pane.classList.add('empty');$('#ttl').textContent='';$('#ex').style.display='none';drawHist();$('#q').focus();if(mobile())shell.classList.add('collapsed')}
async function openChat(id){if(busy)return;const c=await api('/api/chats/'+id);cur=id;col.innerHTML='';pane.classList.remove('empty');$('#ttl').textContent=c.title;$('#ex').style.display='';
 for(let i=0;i<c.messages.length;i+=2)if(c.messages[i+1])col.appendChild(turnEl(c.messages[i].content,c.messages[i+1].answers));
 drawHist();thread.scrollTop=thread.scrollHeight;if(mobile())shell.classList.add('collapsed')}
$('#ex').onclick=async()=>{const c=await api('/api/chats/'+cur);let t=`# ${c.title}\n\n`;
 for(let i=0;i<c.messages.length;i+=2){t+=`## You\n\n${c.messages[i].content}\n\n`;((c.messages[i+1]||{}).answers||[]).forEach(a=>t+=`### ${a.name}\n\n${a.content||('_'+(a.error||'no answer')+'_')}\n\n`)}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/markdown'}));a.download=c.title.replace(/[^\w]+/g,'-').slice(0,40)+'.md';a.click();toast('Chat exported')};
const down=()=>thread.scrollTo({top:thread.scrollHeight,behavior:'smooth'});
const near=()=>thread.scrollHeight-thread.scrollTop-thread.clientHeight<340;
thread.addEventListener('scroll',()=>$('#jump').classList.toggle('show',!near()&&!pane.classList.contains('empty')));$('#jump').onclick=down;
const fmtMs=ms=>ms>=1000?(ms/1000).toFixed(1)+'s':ms+'ms';
function status(a){return a.error&&!a.content?['bad','Failed']:a.stopped?['bad','Stopped']:['',a.ms?'Finished · '+fmtMs(a.ms):'Finished']}
function cardHTML(a,i,q){const[cl,tx]=status(a);return `<article class="ac glass" data-i="${i}" data-mid="${a.modelId}" data-q="${esc(q)}"><div class="h">${avatar({name:a.name,logo:a.logo},26)}<span>${esc(a.name)}</span><small class="${cl}">${tx}</small></div>
 <div class="body" data-raw="${esc(a.content||'')}">${a.content?md(a.content):''}${a.error?`<div class="errn">⚠ ${esc(a.error)}</div>`:''}</div>
 <div class="acts"><button data-copy>⧉ Copy</button><button data-retry>↻ Retry</button></div></article>`}
function cardEl(a,i,q){const d=document.createElement('div');d.innerHTML=cardHTML(a,i,q);return d.firstElementChild}
function tabsHTML(l){return l.length>1?`<div class="tabsm"><button class="tm on" data-k="all">◫ All · ${l.length}</button>${l.map((a,i)=>`<button class="tm" data-k="${i}">${avatar({name:a.name,logo:a.logo},20)}${esc(a.name)}</button>`).join('')}</div>`:''}
function turnEl(q,answers){const t=document.createElement('div');t.className='turn';t.innerHTML=`<div class="qb">${esc(q)}</div>${tabsHTML(answers)}<div class="ans"></div>`;answers.forEach((a,i)=>$('.ans',t).appendChild(cardEl(a,i,q)));return t}
thread.onclick=e=>{const t=e.target.closest('.tm');
 if(t){const turn=t.closest('.turn'),k=t.dataset.k;$$('.tm',turn).forEach(x=>x.classList.toggle('on',x===t));$$('.ac',turn).forEach(c=>c.style.display=(k==='all'||c.dataset.i===k)?'':'none');return}
 const cp=e.target.closest('[data-cp]');if(cp){navigator.clipboard.writeText($('code',cp.closest('.cb')).textContent);cp.textContent='Copied';setTimeout(()=>cp.textContent='Copy',1400);return}
 const c=e.target.closest('[data-copy]');if(c){navigator.clipboard.writeText($('.body',c.closest('.ac')).dataset.raw);return toast('Copied to clipboard')}
 const r=e.target.closest('[data-retry]');if(r){const ac=r.closest('.ac');ask(ac.dataset.q,[ac.dataset.mid])}};
function skel(m){return `<article class="ac glass ld" data-i="" data-mid="${m.id}"><div class="h">${avatar(m,26)}<span>${esc(m.name)}</span><small class="wait">Connecting</small></div><div class="think"><i></i><i></i><i></i></div><div class="bar"></div><div class="bar" style="width:82%"></div><div class="bar" style="width:64%"></div></article>`}
function setBusy(b){busy=b;pane.classList.toggle('busy',b);$('#send').classList.toggle('stop',b);$('#send').title=b?'Stop generating':'Send'}
async function ask(q,ids){
 if(busy||!q)return;if(!ids.length)return toast('Pick at least one model');
 setBusy(true);pane.classList.remove('empty');if(!cur)$('#ttl').textContent=q.slice(0,60);
 const ms=ids.map(id=>models.find(m=>m.id===id)).filter(Boolean);ids=ms.map(m=>m.id);
 const t=document.createElement('div');t.className='turn';t.innerHTML=`<div class="qb">${esc(q)}</div>${tabsHTML(ms)}<div class="ans">${ms.map(skel).join('')}</div>`;col.appendChild(t);down();
 const live={},card=i=>$$('.ac',t)[i];
 const swap=(i,el)=>{const o=card(i);if(o){el.style.display=o.style.display;o.replaceWith(el)}};
 ctl=new AbortController();
 try{const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chatId:cur,prompt:q,modelIds:ids}),signal:ctl.signal});
  if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error(j.error||'Error '+r.status)}
  const rd=r.body.getReader(),dec=new TextDecoder(),fresh=!cur;let buf='';
  for(;;){const{value,done}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});let k;
   while((k=buf.indexOf('\n'))>=0){const line=buf.slice(0,k);buf=buf.slice(k+1);if(!line.trim())continue;let ev;try{ev=JSON.parse(line)}catch{continue}
    if(ev.type==='meta'){cur=ev.chatId;$('#ex').style.display=''}
    else if(ev.type==='delta'){const i=ids.indexOf(ev.modelId);let L=live[ev.modelId];
     if(!L){const m=ms[i],el=cardEl({modelId:m.id,name:m.name,logo:m.logo,content:''},i,q),s=$('.h small',el);s.className='wait';s.textContent='Writing';swap(i,el);L=live[ev.modelId]={el,body:$('.body',el),buf:'',raf:0};L.body.classList.add('cursor')}
     L.buf+=ev.text;if(!L.raf)L.raf=requestAnimationFrame(()=>{L.raf=0;L.body.innerHTML=md(L.buf);if(near())thread.scrollTop=thread.scrollHeight})}
    else if(ev.type==='answer'){const i=ids.indexOf(ev.answer.modelId),L=live[ev.answer.modelId];if(L&&L.raf)cancelAnimationFrame(L.raf);
     const el=cardEl(ev.answer,i,q);const o=L?L.el:card(i);if(o){el.style.display=o.style.display;o.replaceWith(el)}}}}
  if(fresh)await loadHist();else drawHist()}
 catch(e){
  if(e.name==='AbortError'){ms.forEach((m,i)=>{const L=live[m.id];if(L){if(L.raf)cancelAnimationFrame(L.raf);L.body.innerHTML=md(L.buf);L.body.classList.remove('cursor');const s=$('.h small',L.el);s.className='bad';s.textContent='Stopped'}
    else{const o=card(i);if(o&&o.classList.contains('ld'))swap(i,cardEl({modelId:m.id,name:m.name,logo:m.logo,error:'Stopped'},i,q))}});loadHist()}
  else{$('.ans',t).innerHTML=`<div class="ac glass"><div class="body"><div class="errn">⚠ ${esc(e.message)}</div></div></div>`}}
 ctl=null;setBusy(false);$('#q').focus()}
function send(){const q=$('#q').value.trim();if(!q)return;$('#q').value='';$('#q').style.height='auto';ask(q,[...sel])}
function renderSel(){const ms=[...sel].map(id=>models.find(m=>m.id===id)).filter(Boolean);
 $('#stk').innerHTML=ms.slice(0,4).map(m=>avatar(m)).join('');$('#mlab').textContent=ms.length?(ms.length===1?ms[0].name:ms.length+' models'):'Choose models';
 localStorage.bn_sel=JSON.stringify([...sel]);$('#cnt').textContent=ms.length+' of 6 selected'}
function renderPop(){const f=$('#ms').value.toLowerCase(),g={};models.filter(m=>(m.name+m.provider).toLowerCase().includes(f)).forEach(m=>(g[m.provider]=g[m.provider]||[]).push(m));
 $('#ml').innerHTML=Object.keys(g).map(p=>`<h6>${esc(p)}</h6>`+g[p].map(m=>`<div class="mo ${sel.has(m.id)?'on':''}" data-id="${m.id}">${avatar(m,32)}<div><b>${esc(m.name)}</b><small>${esc(m.provider)}</small></div><span class="tgl"></span></div>`).join('')).join('')||'<div style="padding:18px;color:var(--mut);text-align:center">No models available yet</div>';
 $$('.mo').forEach(o=>o.onclick=()=>{const id=o.dataset.id;if(sel.has(id))sel.delete(id);else{if(sel.size>=6)return toast('Max 6 models');sel.add(id)}renderSel();renderPop()})}
$('#mb').onclick=e=>{e.stopPropagation();$('#mp').classList.toggle('open')};
$('#mp').onclick=e=>e.stopPropagation();document.addEventListener('click',()=>$('#mp').classList.remove('open'));
$('#ms').oninput=renderPop;$('#clr').onclick=()=>{sel.clear();renderSel();renderPop()};
$('#send').onclick=()=>busy?(ctl&&ctl.abort()):send();
$('#new').onclick=newChat;$('#sf').oninput=drawHist;
$('#cl').onclick=()=>{shell.classList.add('collapsed');syncBurger()};$('#op').onclick=()=>{shell.classList.remove('collapsed');syncBurger()};
$('#bg2').onclick=()=>shell.classList.toggle('collapsed');
$('#q').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!busy)send()}};
$('#q').oninput=e=>{e.target.style.height='auto';e.target.style.height=Math.min(e.target.scrollHeight,200)+'px'};
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();newChat()}else if(e.key==='Escape'){if(busy&&ctl)ctl.abort();$('#mp').classList.remove('open')}else if(e.key==='/'&&!['TEXTAREA','INPUT'].includes(document.activeElement.tagName)){e.preventDefault();$('#q').focus()}});
pane.addEventListener('mousemove',e=>{const r=pane.getBoundingClientRect();pane.style.setProperty('--mx',(e.clientX-r.left)+'px');pane.style.setProperty('--my',(e.clientY-r.top)+'px')});
addEventListener('resize',syncBurger);
init();
