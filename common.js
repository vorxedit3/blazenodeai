const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
async function api(url,method='GET',body){const r=await fetch(url,{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.error||'Error');e.status=r.status;throw e}return j}
const FLAME='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 0.7c.6 3.2-.7 5.2-2.3 7C9.5 9.5 8 11 8 13.6c0 1.300.5 2.400 1.300 3.200-2-.4-3.800-2.200-3.800-5 0-1.200.3-2.200.8-3.100C3.800 10 2.500 12.400 2.500 15c0 4.700 4 8.300 9.500 8.300s9.500-3.600 9.500-8.300c0-3.800-2.300-6.200-4.200-8.300-1.600-1.800-3.500-3.800-3.800-6z"/></svg>';
function logoHTML(s){return s&&s.logo?`<img class="logo" src="${s.logo}" alt="">`:`<div class="logo">${FLAME}</div>`}
function applyBrand(s){$$('[data-logo]').forEach(e=>e.innerHTML=logoHTML(s));$$('[data-name]').forEach(e=>e.textContent=s.name);
 document.title=document.title.replace('{name}',s.name);
 if(s.logo){let l=$('link[rel=icon]')||document.head.appendChild(Object.assign(document.createElement('link'),{rel:'icon'}));l.href=s.logo}}
const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function avatar(m,size){const st=size?`style="width:${size}px;height:${size}px"`:'';if(m.logo)return `<img class="av" ${st} src="${m.logo}" alt="">`;
 let h=0;for(const c of m.name)h=(h*31+c.charCodeAt(0))%360;return `<div class="av" ${st} style="${size?`width:${size}px;height:${size}px;`:''}background:linear-gradient(135deg,hsl(${h},90%,62%),hsl(${(h+40)%360},90%,50%))">${esc(m.name[0]||'?').toUpperCase()}</div>`}
function md(src){
 const codes=[];
 src=String(src).replace(/```([\w+#.-]*)[^\n]*\n?([\s\S]*?)(```|$)/g,(_,l,c)=>{codes.push({l,c:c.replace(/\n$/,'')});return '\n\u0000'+(codes.length-1)+'\u0000\n'});
 const inl=t=>esc(t).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g,'$1<i>$2</i>').replace(/~~(.+?)~~/g,'<s>$1</s>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
 const L=src.split('\n'),out=[];let i=0,para=[];
 const flush=()=>{if(para.length){out.push('<p>'+para.map(inl).join('<br>')+'</p>');para=[]}};
 const isRow=s=>s.includes('|'),isSep=s=>/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(s);
 const cells=s=>s.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());
 while(i<L.length){const s=L[i];let m;
  if(m=s.match(/^\u0000(\d+)\u0000$/)){flush();const k=codes[+m[1]];out.push(`<div class="cb"><div class="ch"><span>${esc(k.l||'code')}</span><button data-cp>Copy</button></div><pre><code>${esc(k.c)}</code></pre></div>`);i++}
  else if(!s.trim()){flush();i++}
  else if(m=s.match(/^(#{1,6})\s+(.*)$/)){flush();const n=Math.min(m[1].length+1,4);out.push(`<h${n}>${inl(m[2])}</h${n}>`);i++}
  else if(/^\s*([-*_])\1{2,}\s*$/.test(s)){flush();out.push('<hr>');i++}
  else if(/^>\s?/.test(s)){flush();const q=[];while(i<L.length&&/^>\s?/.test(L[i]))q.push(L[i++].replace(/^>\s?/,''));out.push('<blockquote>'+q.map(inl).join('<br>')+'</blockquote>')}
  else if(isRow(s)&&i+1<L.length&&isSep(L[i+1])){flush();const h=cells(s);i+=2;const rows=[];while(i<L.length&&isRow(L[i])&&L[i].trim()){rows.push(cells(L[i]));i++}
   out.push('<div class="tw"><table><thead><tr>'+h.map(x=>`<th>${inl(x)}</th>`).join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>`<td>${inl(x)}</td>`).join('')+'</tr>').join('')+'</tbody></table></div>')}
  else if(/^\s*([-*+]|\d+[.)])\s+/.test(s)){flush();const ord=/^\s*\d/.test(s);const it=[];
   while(i<L.length&&(m=L[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/))){it.push(`<li style="margin-left:${Math.min(Math.floor(m[1].length/2),3)*20}px">${inl(m[3])}</li>`);i++}
   out.push(`<${ord?'ol':'ul'}>${it.join('')}</${ord?'ol':'ul'}>`)}
  else{para.push(s);i++}}
 flush();return out.join('')}
function toast(t){let e=$('.toast');if(!e){e=document.createElement('div');e.className='toast glass';document.body.appendChild(e)}e.textContent=t;e.classList.add('show');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('show'),2600)}
async function logout(){await api('/api/logout','POST');location.href='/'}
function fileToDataURL(file,size=160){return new Promise(res=>{const r=new FileReader();r.onload=()=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');const k=Math.min(1,size/Math.max(i.width,i.height));c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);res(c.toDataURL('image/png'))};i.src=r.result};r.readAsDataURL(file)})}

function syncTheme(){$$('.themebtn,#th').forEach(b=>b.textContent=document.documentElement.dataset.theme==='dark'?'☀':'☾')}
function toggleTheme(){const d=document.documentElement,n=d.dataset.theme==='dark'?'light':'dark';d.dataset.theme=n;localStorage.bn_theme=n;syncTheme()}
document.addEventListener('DOMContentLoaded',()=>{if(!document.body.classList.contains('chat')&&!$('.themebtn')){const b=document.createElement('button');b.className='themebtn';b.title='Toggle theme';b.onclick=toggleTheme;document.body.appendChild(b)}syncTheme()});
