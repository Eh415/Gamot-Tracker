const ic=d=>`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC={dashboard:ic('<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>'),patients:ic('<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M17 11h5M19.5 8.5v5"/>'),dispense:ic('<path d="M10.5 3.5l10 10a4.2 4.2 0 01-6 6l-10-10a4.2 4.2 0 016-6z"/><path d="M8.5 9.5l6 6"/>'),reports:ic('<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h3"/>'),users:ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),audit:ic('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>')};
const MOON=ic('<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>'),SUN=ic('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
const TITLES={dashboard:'Dashboard',patients:'Patients',patient:'Patient record',dispense:'Dispense medication',reports:'Reports',users:'User accounts',audit:'Audit trail'};
const KEY='pmtms_v1',$=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const T=()=>ymd(new Date()),addD=(s,n)=>{const d=new Date(s+'T00:00');d.setDate(d.getDate()+n);return ymd(d)};
const fmt=s=>s?new Date(s+'T00:00').toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric'}):'–';
const age=s=>{const b=new Date(s),n=new Date();let a=n.getFullYear()-b.getFullYear();if(n<new Date(n.getFullYear(),b.getMonth(),b.getDate()))a--;return isNaN(a)?'':a};
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
let pc='all',ps='all',pf='all',pg=1,db,me=null,view='dashboard',sel=null,tmpImg='',rep={type:'due',from:'',to:'',q:''},pq='';
const L={due:['green','Due / Eligible'],overdue:['red','Overdue'],notdue:['yellow','Not Yet Due'],claimed:['blue','Already Claimed'],expired:['grey','Rx Expired'],done:['grey','Fully Dispensed'],inactive:['grey','Inactive']};
const badge=k=>`<span class="b ${L[k][0]}">${L[k][1]}</span>`;
function toast(t){const e=$('#toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',Math.max(3200,t.length*70))}
function nid(k){db.n[k]=(db.n[k]||0)+1;return {p:'P-',m:'M-',t:'T-',u:'U-',i:'I-'}[k]+String(db.n[k]).padStart(4,'0')}
function log(act,pid,tid,prev,upd,why){db.audit.unshift({at:new Date().toLocaleString(),by:me?me.username:'system',act,pid:pid||'',tid:tid||'',prev:prev||'',upd:upd||'',why:why||''})}
const pt=id=>db.patients.find(p=>p.id===id);
const who=d=>{if(d.byName)return d.byName+(d.byRole?' ('+ROLE[d.byRole]+')':'');const u=db.users.find(x=>x.username===d.by);return u?u.name+' ('+ROLE[u.role]+')':(d.by==='import'?'Imported record':d.by||'\u2013')};
const catOf=p=>p.category||((ix().m.get(p.id)||[]).some(m=>m.total>m.qty)?'Refill':'No-refill');
const fullName=(l,f,m)=>[l.trim(),[f.trim(),m.trim()].filter(Boolean).join(' ')].filter(Boolean).join(', ');
function splitName(p){if(p.last||p.first)return {l:p.last||'',f:p.first||'',m:p.middle||''};const n=(p.name||'').trim();if(n.includes(',')){const a=n.split(','),w=a.slice(1).join(',').trim().split(/\s+/).filter(Boolean);return {l:a[0].trim(),f:w[0]||'',m:w.slice(1).join(' ')}}const w=n.split(/\s+/);return w.length<2?{l:n,f:'',m:''}:{l:w[w.length-1],f:w[0],m:w.slice(1,-1).join(' ')}}
let _ix=null;
function ix(){if(_ix)return _ix;const p=new Map(),d=new Map(),m=new Map(),c=new Map();
 for(const x of db.patients)p.set(x.id,x);
 for(const x of db.meds){let a=m.get(x.pid);if(!a)m.set(x.pid,a=[]);a.push(x)}
 for(const x of db.disp){let a=d.get(x.mid);if(!a)d.set(x.mid,a=[]);a.push(x)}
 for(const [k,a] of d){a.sort((u,v)=>(u.date+u.time).localeCompare(v.date+v.time));c.set(k,a.reduce((s,y)=>s+y.qty,0))}
 return _ix={p,d,m,c}}
const cum=m=>ix().c.get(m.id)||0;
const prog=m=>m.total?cum(m)+'/'+m.total:cum(m)+' released';
function medStatus(m){
 const I=ix(),p=I.p.get(m.pid),ds=I.d.get(m.id)||[],last=ds[ds.length-1],t=T();
 const next=last?last.next:m.start;let k;
 if(!p.active||m.status!=='Active')k='inactive';
 else if(m.exp&&m.exp<t&&!(last&&last.date===t))k='expired';
 else if(last&&last.date===t)k='claimed';
 else if(m.total&&cum(m)>=m.total)k='done';
 else if(t<next)k='notdue';else if(t===next||(!last&&t>=next))k='due';else k='overdue';
 return {m,p,k,last,next}}
let _am=null;const allMeds=()=>_am||(_am=db.meds.map(medStatus));
let _sm=null;
function patStatus(pid){if(!_sm){_sm={};allMeds().forEach(x=>{(_sm[x.p.id]=_sm[x.p.id]||[]).push(x)})}const r=(_sm[pid]||[]).filter(x=>x.k!=='inactive'),o=['overdue','due','expired','notdue','claimed','done'];
 if(!r.length)return 'inactive';return o.find(k=>r.some(x=>x.k===k))}
const can=()=>me&&me.role==='staff';
const canAsst=()=>me&&(me.role==='staff'||me.role==='assistant');
const ROLE={admin:'Administrator',staff:'Pharmacy staff',assistant:'Pharmacy Assistant'};
/* ---------- shell ---------- */
function shell(h){if(window._ntFor!==me){window._ntFor=me;setTimeout(notifLogin,600)}IC.reminders=IC.reports;TITLES.reminders='Reminders';
 const tabs=[['dashboard','Dashboard'],['patients','Patients'],...(canAsst()?[['dispense','Dispense'],['reminders','Reminders']]:[]),['stock','Inventory'],['replenish','Replenishment'],['reports','Reports'],...(me.role==='admin'?[['users','Users'],['audit','Audit trail']]:[])];
 $('#app').innerHTML=`<div class="app"><aside class="np"><div class="brand"><img src="${LOGO}" alt="First Cabuyao Hospital and Medical Center Inc."></div><nav>${tabs.map(([v,n])=>`<a tabindex="0" onkeydown="if(event.key==='Enter')this.click()" class="${view===v||(v==='patients'&&view==='patient')?'on':''}" onclick="go('${v}')">${IC[v]}${n}</a>`).join('')}</nav><div class="fac"><b>First Cabuyao Hospital<br>and Medical Center Inc.</b><span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg><span>KM 44 National Highway Rotonda Purok 5, Brgy. Sala, Cabuyao, Laguna</span></span></div></aside><main id="main" tabindex="-1"><div class="topbar np"><div class="crumb">First Cabuyao Hospital and Medical Center Inc.<span>/</span>Pharmacy<span>/</span><b>${TITLES[view]||''}</b></div><div class="tools">${bell()}<button class="icon" onclick="toggleMode()" title="Switch to ${mode==='dark'?'light':'dark'} mode" aria-label="Switch to ${mode==='dark'?'light':'dark'} mode">${mode==='dark'?SUN:MOON}</button><span class="usr" style="cursor:pointer" tabindex="0" title="Change password" onclick="pwForm()" onkeydown="if(event.key==='Enter')pwForm()"><b>${esc(me.name)}</b><small>${ROLE[me.role]}</small></span><button class="o" onclick="logout()">Sign out</button></div></div><div class="phead"><img src="${LOGO}" alt=""><div><b>First Cabuyao Hospital and Medical Center Inc.</b><span class="ad">KM 44 National Highway Rotonda Purok 5, Brgy. Sala, Cabuyao, Laguna</span><b>Pharmacy Department</b><br>Patient Medication Tracking and Monitoring System<br>Printed ${new Date().toLocaleString()} by ${esc(me.username)}</div></div>${h}<div class="foot np"><div><b>First Cabuyao Hospital and Medical Center Inc.</b><br>KM 44 National Highway Rotonda Purok 5, Brgy. Sala, Cabuyao, Laguna</div><div>Patient Medication Tracking and Monitoring System · Version 1.0<br>Confidential: for authorized pharmacy personnel only. Access is recorded in the audit trail.</div></div></main></div>`}
async function logout(){if(me){log('Logout');save();await Q}await SB.auth.signOut();me=null;db=null;draw()}
function go(v){view=v;window._all=0;draw();window.scrollTo(0,0)}
function openP(id){sel=id;view='patient';draw()}
function tbl(h,rows,click){const N=rows.length,cap=window._all?N:200;if(N>cap)rows=rows.slice(0,cap);return `<div class="scroll"><table><tr class="hd">${h.map(x=>`<th scope="col">${x}</th>`).join('')}</tr>${rows.length?rows.map(r=>`<tr ${click&&r.id?`class="k" tabindex="0" onkeydown="if(event.key==='Enter')${click}('${r.id}')" onclick="${click}('${r.id}')"`:''}>${r.c.map((x,i)=>`<td data-l="${String(h[i]||'').replace(/"/g,'')}">${x}</td>`).join('')}</tr>`).join('')+(N>cap?`<tr class="np"><td colspan="${h.length}" class="mu empty">Showing ${cap} of ${N}. <button class="o" onclick="window._all=1;draw()">Show all</button></td></tr>`:''):`<tr><td colspan="${h.length}" class="mu empty">No records match the current criteria.</td></tr>`}</table></div>`}
addEventListener('beforeprint',()=>{if(!window._all&&document.querySelector('.np td button[onclick*="_all"]')){window._all=1;draw()}});
function draw(){_sm=null;_ix=null;_sx=null;_am=null;
 if(!me){window._ntFor=null;loginView();return}
 const f={dashboard:dash,stock:stockV,replenish:replenV,patients:patients,patient:profile,dispense:dispense,reports:reports,reminders:reminders,users:users,audit:auditV}[view];shell(f())}
/* ---------- login ---------- */
function loginView(){$('#app').innerHTML=`<div class="auth"><section class="auth-brand np"><span class="wm" aria-hidden="true"></span><div class="auth-logo"><img src="${LOGO}" alt="First Cabuyao Hospital and Medical Center Inc."></div><div class="auth-hero"><h1>Pharmacy Medication Tracking and Monitoring System</h1><p class="lead">A secure workspace for refill scheduling, dispensing records and patient medication follow-up.</p><ul class="feat"><li><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg><span>Refill schedules with due, overdue and expiry tracking</span></li><li><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg><span>Complete dispensing history per patient</span></li><li><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg><span>Role-based access with a full audit trail</span></li></ul></div><div class="auth-addr"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg><span><b>First Cabuyao Hospital and Medical Center Inc.</b><br>KM 44 National Highway Rotonda Purok 5, Brgy. Sala, Cabuyao, Laguna</span></div></section><section class="auth-form"><div class="login card"><div class="mlogo"><img src="${LOGO}" alt="First Cabuyao Hospital and Medical Center Inc."></div><h2>Sign in</h2><p class="sub">Enter your credentials to access the pharmacy system.</p><label>Username<input id="lu" autocomplete="username" placeholder="Enter your username"></label><label>Password<span class="pwbox"><input id="lp" type="password" autocomplete="current-password" placeholder="Enter your password" onkeydown="if(event.key==='Enter')doLogin()"><button type="button" class="pwt" onclick="pwTog(this)" aria-label="Show password" aria-pressed="false">Show</button></span></label><button onclick="doLogin()">Sign in</button><p class="auth-note">Authorized personnel only. All access is recorded.</p></div><p class="auth-foot"><span class="maddr">KM 44 National Highway Rotonda Purok 5, Brgy. Sala, Cabuyao, Laguna<br></span>© ${new Date().getFullYear()} First Cabuyao Hospital and Medical Center Inc. All rights reserved.</p><button class="icon np" style="position:fixed;top:16px;right:16px" onclick="toggleMode()" title="Switch theme" aria-label="Switch theme">${mode==='dark'?SUN:MOON}</button></section></div>`}
async function doLogin(){const u=$('#lu').value.trim().toLowerCase(),pw=$('#lp').value;
 if(!u||!pw){toast('Enter your username and password.');return}
 const{data,error}=await SB.auth.signInWithPassword({email:u+'@fchmci.local',password:pw});
 if(error){toast('Authentication failed. Check your username and password.');return}
 if(!await startSession(data.user))return;
 log('Login');save();view='dashboard';draw()}
/* ---------- dashboard ---------- */
function dash(){
 const ps=db.patients.filter(p=>p.active),st=ps.map(p=>patStatus(p.id)),n=k=>st.filter(x=>x===k).length,t=T();
 const served=new Set(db.disp.filter(d=>d.date===t).map(d=>d.pid)).size;
 const up=allMeds().filter(x=>x.k==='notdue'&&x.next<=addD(t,7)).sort((a,b)=>a.next<b.next?-1:a.next>b.next?1:0);
 return `<div class="ph"><div><h2>Dashboard</h2><p class="sub">${new Date().toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'})} · Pharmacy Department overview</p></div><div class="row np">${canAsst()?`<button onclick="regForm()">Register patient</button><button class="o" onclick="go('dispense')">Dispense medication</button>`:''}<button class="o" onclick="go('reports')">View reports</button></div></div><div class="grid">
 <div class="stat"><b>${db.patients.length}</b><span>Registered patients</span></div>
 <div class="stat green"><b>${n('due')}</b><span>Due today</span></div>
 <div class="stat red"><b>${n('overdue')}</b><span>Overdue</span></div>
 <div class="stat yellow"><b>${n('notdue')}</b><span>Not yet due</span></div>
 <div class="stat blue"><b>${served}</b><span>Served today</span></div></div>
 <div class="cols2"><div class="card"><h3 style="margin-top:0">Patient status distribution</h3><div class="bar">${['overdue','due','notdue','claimed','done','expired'].map(k=>n(k)?`<span class="${L[k][0]}" style="flex:${n(k)}" title="${L[k][1]}: ${n(k)}"></span>`:'').join('')}</div><div class="legend">${['overdue','due','notdue','claimed','done','expired'].map(k=>`<span><i class="${L[k][0]}"></i>${L[k][1]} <b>${n(k)}</b></span>`).join('')}</div></div>
 ${(()=>{const mo=[...Array(6)].map((_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-5+i);return ymd(d).slice(0,7)}),c=mo.map(m=>db.disp.filter(x=>x.date.slice(0,7)===m).length),mx=Math.max(1,...c);return `<div class="card"><h3 style="margin-top:0">Medication releases by month</h3><div class="wk">${mo.map((m,i)=>`<div><div class="wc"><span class="wb" style="height:${Math.round(c[i]/mx*100)}%"></span></div><b>${c[i]}</b><small>${new Date(m+'-01T00:00').toLocaleDateString('en-US',{month:'short',year:'2-digit'})}</small></div>`).join('')}</div></div>`})()}</div>
 <div class="card"><h3 style="margin-top:0">Status guide</h3><div class="guide">${[['overdue','The claim date has passed and no release is recorded.'],['due','The claim date has been reached. Verify the prescription before release.'],['notdue','The claim date has not yet been reached.'],['claimed','Medication was released today for the current period.'],['done','The total prescribed quantity has been released.'],['expired','The prescription validity has ended.']].map(([k,t])=>`<div>${badge(k)}<p>${t}</p></div>`).join('')}</div></div>
 ${(()=>{const g={};db.disp.filter(d=>d.date===t).forEach(d=>{const k=d.med+'|'+d.dose;g[k]=g[k]||{m:d.med,s:d.dose,n:0,q:0};g[k].n++;g[k].q+=d.qty});return `<div class="card"><h3 style="margin-top:0">Dispensed today by medication</h3>${tbl(['Medication','Strength','Releases','Total quantity'],Object.values(g).sort((a,b)=>a.m.localeCompare(b.m)).map(x=>({c:[esc(x.m),esc(x.s),x.n,x.q]})))}</div>`})()}
 <div class="card"><h3 style="margin-top:0">Patients needing attention</h3>${tbl(['Patient','Medication','Next claim','Status'],allMeds().filter(x=>x.k==='due'||x.k==='overdue').sort((a,b)=>a.next<b.next?-1:a.next>b.next?1:0).map(x=>({id:x.p.id,c:[esc(x.p.name),esc(x.m.name+' '+x.m.dose),fmt(x.next),badge(x.k)]})),'openP')}</div>
 <div class="card"><h3 style="margin-top:0">Upcoming in the next 7 days</h3>${tbl(['Patient','Medication','Next claim'],up.map(x=>({id:x.p.id,c:[esc(x.p.name),esc(x.m.name),fmt(x.next)]})),'openP')}</div>
 <div class="card"><h3 style="margin-top:0">Recent dispensing</h3>${tbl(['Date','Patient','Medication','Qty','Released by'],db.disp.slice().sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)).slice(0,6).map(d=>({c:[fmt(d.date)+' '+d.time,esc(d.name),esc(d.med),d.qty,esc(who(d))]})))}</div>
 ${stockCard()}<div class="card"><h3 style="margin-top:0">Recently registered</h3>${tbl(['Patient ID','Name','Registered'],db.patients.slice(-5).reverse().map(p=>({id:p.id,c:[p.id,esc(p.name),fmt(p.reg)]})),'openP')}</div>`}
/* ---------- patients ---------- */
function patients(){
 const base=db.patients.filter(p=>(p.name+p.id+(p.upsc||'')+(p.source||'')+(p.company||'')).toLowerCase().includes(pq.toLowerCase())&&(ps==='all'||(p.source||'')===ps)&&(pc==='all'||catOf(p)===pc)).map(p=>({p,s:patStatus(p.id)})),o=['overdue','due','expired','notdue','claimed','done','inactive'];
 let r=pf==='all'?base.slice():base.filter(x=>x.s===pf);
 r.sort((a,b)=>o.indexOf(a.s)-o.indexOf(b.s)||a.p.name.localeCompare(b.p.name));
 const tot=r.length,pages=Math.max(1,Math.ceil(tot/25));pg=Math.min(pg,pages);r=r.slice((pg-1)*25,pg*25);
 return `<h2>Patients</h2><p class="sub">Search, filter and open patient medication records.</p><div class="row np"><input style="max-width:240px" placeholder="Search name, ID, UPSC or company" value="${esc(pq)}" ${tot===1?`onkeydown="if(event.key==='Enter')openP('${r[0].p.id}')"`:''} oninput="pq=this.value;pg=1;clearTimeout(window._dt);window._dt=setTimeout(()=>{draw();const i=$('input');i.focus();i.setSelectionRange(pq.length,pq.length)},250)"><select style="max-width:160px" onchange="ps=this.value;pg=1;draw()" aria-label="Filter by source"><option value="all">All sources</option>${[...new Set(db.patients.map(p=>p.source||'').filter(Boolean))].sort().map(o=>`<option ${ps===o?'selected':''}>${esc(o)}</option>`).join('')}</select><select style="max-width:150px" onchange="pc=this.value;pg=1;draw()" aria-label="Filter by category"><option value="all">All categories</option><option ${pc==='Refill'?'selected':''}>Refill</option><option ${pc==='No-refill'?'selected':''}>No-refill</option></select><span class="sp"></span>${can()?'<button class="o" onclick="impOpen()">Import file</button>':''}${canAsst()?'<button onclick="regForm()">Register patient</button>':''}</div><div class="chips np" style="margin-bottom:12px">${[['all','All'],['overdue','Overdue'],['due','Due'],['notdue','Not yet due'],['claimed','Claimed'],['done','Fully dispensed']].map(([k,n])=>`<button class="chip ${pf===k?'on':''}" onclick="pf='${k}';pg=1;draw()">${n} (${k==='all'?base.length:base.filter(x=>x.s===k).length})</button>`).join('')}</div>
 <div class="card">${tbl(['Patient ID','Name','UPSC','Category','Source','Medication status','Next claim','Record'],r.map(({p,s})=>({id:p.id,c:[p.id,esc(p.name),esc(p.upsc||'–'),esc(catOf(p)),esc((p.source||'–')+(p.company?' · '+p.company:'')),badge(s),fmt(((_sm&&_sm[p.id])||[]).filter(x=>x.next&&x.k!=='inactive'&&x.k!=='done').map(x=>x.next).sort()[0]),p.active?'Active':'Deactivated']})),'openP')}<div class="row np" style="margin:12px 0 0"><span class="mu">${tot} patient${tot===1?'':'s'} · page ${pg} of ${pages}</span><span class="sp"></span><button class="o" ${pg<2?'disabled':''} onclick="pg--;draw()">Previous</button><button class="o" ${pg>=pages?'disabled':''} onclick="pg++;draw()">Next</button></div></div>`}
function regForm(){tmpImg='';window._dupOK=false;modal(`<h2>Register patient</h2><h3 class="sec">Patient name</h3><div class="f">
 <label>Last name *<input id="rl" autocomplete="off"></label><label>First name *<input id="rf" autocomplete="off"></label><label>Middle name *<input id="rm" autocomplete="off"></label></div><h3 class="sec">Personal details</h3><div class="f"><label>Date of birth *<input id="rd" type="date" max="${T()}"></label>
 <label>Sex *<select id="rs"><option>F</option><option>M</option></select></label><label>Contact number *<input id="rc" type="tel" autocomplete="off"></label>
 <label>Emergency contact *<input id="re" autocomplete="off"></label><label style="grid-column:1/-1">Complete address *<input id="ra" autocomplete="off" placeholder="House/Unit No., Street, Barangay, City/Municipality, Province"></label></div><h3 class="sec">Program information</h3><div class="f">
 <label>UPSC number *<input id="rup" autocomplete="off"></label><label>Source *<select id="rso" onchange="coPick(this)"><option>Walk-in</option><option>Employee</option><option>Company</option></select></label><label>Company *<select id="rco" disabled><option value="">Select company</option>${cos().map(c=>`<option>${esc(c)}</option>`).join('')}</select></label></div>
 <h3 class="sec">Identification (required)</h3>${idPicker()}<div id="dupn"></div><div class="row" style="margin-top:14px"><button onclick="regSave()">Save patient</button><button class="o" onclick="closeM()">Cancel</button></div>`)}
function idPicker(){return `<label>Patient ID card image<input type="file" accept="image/*" capture="environment" onchange="readImg(this.files[0])"></label><div class="row"><button class="o" onclick="camOpen()">Use camera</button></div><div id="cam"></div><div id="pv">${tmpImg?`<img class="idimg" src="${tmpImg}" alt="ID preview">`:'<span class="mu">No image yet. Capture or upload one, then check the preview.</span>'}</div>`}
function readImg(f){if(!f)return;const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{setImg(i,i.width,i.height);URL.revokeObjectURL(u)};i.onerror=()=>{URL.revokeObjectURL(u);toast('That file could not be read as an image. Try a JPG or PNG.')};i.src=u}
function setImg(src,w,h){const s=Math.min(1,800/Math.max(w,h)),c=document.createElement('canvas');c.width=w*s;c.height=h*s;c.getContext('2d').drawImage(src,0,0,c.width,c.height);tmpImg=c.toDataURL('image/jpeg',.7);$('#pv').innerHTML=`<img class="idimg" src="${tmpImg}" alt="ID preview">`}
async function camOpen(){try{const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});$('#cam').innerHTML='<video id="vd" autoplay playsinline style="max-width:100%;width:320px"></video><div class="row"><button onclick="snap()">Take photo</button></div>';const v=$('#vd');v.srcObject=s;window._s=s}catch(e){toast('Camera is not available here. Use the file picker instead.')}}
function snap(){const v=$('#vd');setImg(v,v.videoWidth,v.videoHeight);window._s.getTracks().forEach(t=>t.stop());$('#cam').innerHTML=''}
function coPick(s){const c=$('#rco');c.disabled=s.value==='Walk-in';if(c.disabled)c.value=''}
function regSave(){const v=i=>$('#'+i).value.trim();
 const need=[['rl','Last name'],['rf','First name'],['rm','Middle name'],['rd','Date of birth'],['rc','Contact number'],['re','Emergency contact'],['ra','Complete address'],['rup','UPSC number']];
 if(v('rso')!=='Walk-in')need.push(['rco','Company']);
 for(const [id,lb] of need)if(!v(id)){toast(lb+' is required.');$('#'+id).focus();return}
 if(!tmpImg){toast('Patient ID card image is required.');return}
 const nm=fullName(v('rl'),v('rf'),v('rm'));
  const dup=db.patients.find(p=>(v('rup')&&p.upsc===v('rup'))||(p.name.toLowerCase()===nm.toLowerCase()&&p.dob===v('rd')));
 if(dup&&!window._dupOK){$('#dupn').innerHTML=`<div class="warn"><span>Possible duplicate: <b>${esc(dup.name)}</b> (${dup.id}).</span><button class="o" onclick="window._dupOK=true;regSave()">Register anyway</button></div>`;return}
 window._dupOK=false;
 const p={id:nid('p'),name:nm,last:v('rl'),first:v('rf'),middle:v('rm'),dob:v('rd'),sex:v('rs'),addr:v('ra'),phone:v('rc'),emerg:v('re'),reg:T(),active:true,upsc:v('rup'),source:v('rso'),company:v('rco'),img:tmpImg,idBy:me.username,idAt:T()};
 db.patients.push(p);log('Patient registered',p.id);save();closeM();openP(p.id);toast('Patient record created: '+p.id)}
/* ---------- patient profile ---------- */
function profile(){
 const p=pt(sel),ms=allMeds().filter(x=>x.p.id===p.id),h=db.disp.filter(d=>d.pid===p.id).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
 return `<div class="row np mu" style="font-size:13px"><a style="cursor:pointer;color:var(--pr)" tabindex="0" onkeydown="if(event.key==='Enter')this.click()" onclick="go('patients')">Patients</a><span>/</span><span>${esc(p.name)}</span></div>
 <div class="card"><div class="row" style="gap:14px"><span class="av">${esc(((q=>(q.f[0]||'')+(q.l[0]||''))(splitName(p))).toUpperCase())}</span><div><div style="font-size:20px;font-weight:600">${esc(p.name)}</div><div class="mu" style="font-size:13px">${p.id}${p.upsc?' · UPSC '+esc(p.upsc):''}</div></div><span class="sp"></span>${badge(patStatus(p.id))}<button class="o np" onclick="patientPrint('${p.id}')">Print patient record</button>${can()?`<button class="o np" onclick="editPt('${p.id}')">Edit details</button>`:''}</div><div class="grid" style="margin:16px 0 4px">${[['Active medications',ms.filter(x=>x.k!=='inactive').length],['Total releases',h.length],['Last release',fmt(h[0]&&h[0].date)],['Earliest next claim',fmt(ms.filter(x=>x.next&&x.k!=='inactive'&&x.k!=='done').map(x=>x.next).sort()[0])]].map(([a,b])=>`<div class="stat"><b style="font-size:18px">${b}</b><span>${a}</span></div>`).join('')}</div>
 <div class="f" style="margin-top:10px">${(s=>`<div><span class="mu">Last name</span><br>${esc(s.l)||'–'}</div><div><span class="mu">First name</span><br>${esc(s.f)||'–'}</div><div><span class="mu">Middle name</span><br>${esc(s.m)||'–'}</div>`)(splitName(p))}<div><span class="mu">Patient ID</span><br>${p.id}</div><div><span class="mu">Category</span><br>${esc(catOf(p))}</div><div><span class="mu">UPSC</span><br>${esc(p.upsc)||'–'}</div><div><span class="mu">Source</span><br>${esc(p.source)||'–'}${p.company?' · '+esc(p.company):''}</div><div><span class="mu">Date of birth</span><br>${p.dob?fmt(p.dob)+' (age '+age(p.dob)+')':'–'}</div><div><span class="mu">Sex</span><br>${p.sex}</div><div><span class="mu">Contact</span><br>${esc(p.phone)}</div><div><span class="mu">Address</span><br>${esc(p.addr)}</div><div><span class="mu">Emergency contact</span><br>${esc(p.emerg)||'–'}</div><div><span class="mu">Registered</span><br>${fmt(p.reg)}</div><div><span class="mu">Record</span><br>${p.active?'Active':'Deactivated'}</div></div>
 <h3>Identification</h3>${p.img?`<img class="idimg" src="${p.img}" alt="Patient ID">`:'<p class="mu">No ID image on file.</p>'}<div class="mu">${p.idAt?'Uploaded '+fmt(p.idAt)+' by '+esc(p.idBy):''}</div>
 ${can()?`<div class="row np" style="margin-top:12px"><button class="o" onclick="idForm('${p.id}')">Replace ID image</button><button class="o" onclick="mergeForm('${p.id}')">Merge duplicate</button><button class="o" onclick="togglePt('${p.id}')">${p.active?'Deactivate':'Reactivate'} patient</button></div>`:''}</div>
 <div class="card"><div class="row"><h3 style="margin:0">Medications</h3><span class="sp"></span>${can()?`<button class="np" onclick="medForm('${p.id}')">Add medication</button>`:''}</div>
 ${tbl(['Medication','Dose','Released / total','Frequency','Prescriber','Rx expires','Last release','Next claim','Status',''],ms.map(x=>({c:[esc(x.m.name)+(x.m.gamot?' <span class="b grey">GAMOT'+(x.m.copay?' · co-pay':'')+'</span>':''),esc(x.m.dose),prog(x.m),esc(x.m.freq),esc(x.m.doc),fmt(x.m.exp),fmt(x.last&&x.last.date),fmt(x.next),badge(x.k),(canAsst()&&x.k!=='inactive'&&x.k!=='done'?`<button class="np" onclick="dispForm('${x.m.id}')">Dispense</button> `:'')+(x.m.rxImg?`<button class="o np" onclick="rxView('${x.m.id}')">View Rx</button> `:'')+(can()?`<button class="o np" onclick="adjForm('${x.m.id}')">Adjust</button><button class="o" onclick="stkLink('${x.m.id}')">Stock item</button>`:'')] })))}</div>
 <div class="card"><h3 style="margin-top:0">Medication history</h3>${tbl(['Transaction','Date and time','Medication','Qty','Next claim','Released by','Remarks'],h.map(d=>({c:[d.id,fmt(d.date)+' '+d.time,esc(d.med+' '+d.dose),d.qty,fmt(d.next),esc(who(d)),esc(d.remarks)]})))}<div class="row np" style="margin-top:10px"><button class="o" onclick="patientPrint('${p.id}')">Print history</button></div></div>`}
function idForm(id){tmpImg='';modal(`<h2>Replace ID image</h2>${idPicker()}<div class="row"><button onclick="idSave('${id}')">Save image</button><button class="o" onclick="closeM()">Cancel</button></div>`)}
function idSave(id){if(!tmpImg){toast('Add an image first.');return}const p=pt(id);p.img=tmpImg;p.idAt=T();p.idBy=me.username;log('ID image replaced',id);save();closeM();draw()}
function impOpen(){modal('<h2>Import patients</h2><p class="mu">Choose the import file made from your YAKAP spreadsheet (yakap_import.json). Sample patients are replaced.</p><input type="file" accept=".json" onchange="impRun(this.files[0])"><div class="row" style="margin-top:12px"><button class="o" onclick="closeM()">Cancel</button></div>')}
function impRun(f){if(!f)return;const r=new FileReader();r.onload=()=>{try{const j=JSON.parse(r.result),pm={},mm={};let a=0,b=0,c=0;
 if(db.patients.every(p=>p.addr==='Pasay City')){db.patients=[];db.meds=[];db.disp=[]}
 j.patients.forEach(x=>{let p=db.patients.find(y=>x.upsc?y.upsc===x.upsc:y.name.toLowerCase()===x.name.toLowerCase());if(!p){p={id:nid('p'),name:x.name,upsc:x.upsc||'',source:x.source,company:x.company||'',dob:'',sex:'',addr:'',phone:'',emerg:'',reg:x.reg||T(),active:true,idType:'',idNo:'',img:''};db.patients.push(p);a++}pm[x.k]=p.id});
 j.meds.forEach(x=>{const m={id:nid('m'),pid:pm[x.pk],name:x.name,generic:'',dose:x.dose,qty:x.qty,freq:'',days:x.days,rx:x.date,exp:'',doc:'',start:x.date,instr:'',total:x.total,status:'Active'};db.meds.push(m);mm[x.k]=m;b++});
 j.disp.forEach(x=>{const m=mm[x.mk],p=pt(m.pid);db.disp.push({id:nid('t'),pid:p.id,mid:m.id,name:p.name,med:m.name,dose:m.dose,qty:x.qty,date:x.date,time:'00:00',next:x.next,by:'import',remarks:x.remarks});c++});
 log('Imported data','','','',a+' patients, '+b+' medications, '+c+' releases');save();closeM();draw();toast('Imported '+a+' patients, '+b+' medications, '+c+' releases.')}catch(e){toast('That file could not be imported.')}};r.readAsText(f)}
function editPt(id){const p=pt(id),s=splitName(p);modal(`<h2>Edit patient details</h2><div class="f"><label>Last name<input id="el" value="${esc(s.l)}"></label><label>First name<input id="ef" value="${esc(s.f)}"></label><label>Middle name<input id="em" value="${esc(s.m)}"></label><label>UPSC number<input id="eu" value="${esc(p.upsc)}"></label><label>Date of birth<input id="ed" type="date" value="${esc(p.dob)}"></label><label>Sex<select id="es"><option value="" ${p.sex?'':'selected'}></option><option ${p.sex==='F'?'selected':''}>F</option><option ${p.sex==='M'?'selected':''}>M</option></select></label><label>Contact number<input id="ec" value="${esc(p.phone)}"></label><label>Emergency contact<input id="ee" value="${esc(p.emerg)}"></label><label>Address<input id="ea" value="${esc(p.addr)}"></label><label>Source<select id="eo">${[...new Set(['Walk-in','Employee','Company','Ayala Alabang','HDJV','Wellness Caravan',p.source||''])].map(o=>`<option ${o===(p.source||'')?'selected':''}>${esc(o)}</option>`).join('')}</select></label><label>Company<input id="ek" value="${esc(p.company)}"></label><label>Patient category<select id="ec2">${['Refill','No-refill'].map(o=>`<option ${o===catOf(p)?'selected':''}>${o}</option>`).join('')}</select></label></div><label>Reason for change (required)<input id="er"></label><div class="row"><button onclick="savePt('${id}')">Save changes</button><button class="o" onclick="closeM()">Cancel</button></div>`)}
function savePt(id){const p=pt(id),v=i=>$('#'+i).value.trim();if(!v('el')||!v('ef')){toast('Last name and first name are required.');return}if(!v('er')){toast('A reason for the change is required.');return}
 const nv={name:fullName(v('el'),v('ef'),v('em')),last:v('el'),first:v('ef'),middle:v('em'),upsc:v('eu'),dob:v('ed'),sex:v('es'),phone:v('ec'),emerg:v('ee'),addr:v('ea'),source:v('eo'),company:v('ek'),category:v('ec2')},ch=Object.keys(nv).filter(k=>!['last','first','middle'].includes(k)&&(p[k]||'')!==nv[k]);
 if(!ch.length){closeM();return}
 log('Patient details updated',id,'',ch.map(k=>k+': '+(p[k]||'–')).join('; '),ch.map(k=>k+': '+(nv[k]||'–')).join('; '),v('er'));Object.assign(p,nv);db.disp.forEach(d=>{if(d.pid===id)d.name=p.name});save();closeM();draw();toast('Patient record updated.')}
function adjForm(mid){const x=medStatus(db.meds.find(m=>m.id===mid));modal(`<h2>Adjust schedule: ${esc(x.m.name)} ${esc(x.m.dose)}</h2><p class="mu">${esc(x.p.name)} · current next claim date ${fmt(x.next)}</p><div class="f"><label>Next claim date<input id="an" type="date" value="${x.next||''}"></label><label>Medication status<select id="as"><option ${x.m.status==='Active'?'selected':''}>Active</option><option ${x.m.status==='Discontinued'?'selected':''}>Discontinued</option></select></label></div><label>Reason for correction (required)<input id="ar"></label><div class="row"><button onclick="adjSave('${mid}')">Save correction</button><button class="o" onclick="closeM()">Cancel</button></div>`)}
function adjSave(mid){const m=db.meds.find(y=>y.id===mid),x=medStatus(m),nd=$('#an').value,st=$('#as').value,rs=$('#ar').value.trim();
 if(!rs){toast('A reason for the correction is required.');return}
 const pv='next claim '+(x.next||'–')+'; status '+m.status;
 if(nd&&nd!==x.next){if(x.last)x.last.next=nd;else m.start=nd}
 m.status=st;log('Schedule corrected',m.pid,x.last?x.last.id:'',pv,'next claim '+(nd||'–')+'; status '+st,rs);save();closeM();draw();toast('Schedule updated.')}
const pdfT=s=>String(s==null||s===''?'-':s).replace(/[\u2013\u2014]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/\u00b7/g,'|');
function pdfDoc(title,sub,land){
 if(!window.jspdf){setStat('The PDF tool could not be loaded. Check the internet connection and reload the page.');return null}
 const d=new window.jspdf.jsPDF({unit:'pt',format:'a4',orientation:land?'landscape':'portrait'}),W=d.internal.pageSize.getWidth();
 d.addImage(LOGO,'PNG',40,28,170,33);d.setFont('helvetica','normal');d.setFontSize(9);d.setTextColor(90);
 d.text('Pharmacy Department',W-40,40,{align:'right'});d.text('Patient Medication Tracking and Monitoring System',W-40,53,{align:'right'});
 d.setDrawColor(11,58,143);d.setLineWidth(1.5);d.line(40,72,W-40,72);
 d.setFont('helvetica','bold');d.setFontSize(15);d.setTextColor(20);d.text(pdfT(title),40,96);
 d.setFont('helvetica','normal');d.setFontSize(9.5);d.setTextColor(90);d.text(pdfT(sub),40,111);return d}
const pdfTbl=(d,y,head,body,extra)=>{d.autoTable(Object.assign({startY:y,head:head?[head.map(pdfT)]:undefined,body:body.map(r=>r.map(pdfT)),styles:{fontSize:8.5,cellPadding:4,overflow:'linebreak'},headStyles:{fillColor:[11,58,143],textColor:255},alternateRowStyles:{fillColor:[240,245,252]},margin:{left:40,right:40,bottom:48}},extra||{}));return d.lastAutoTable.finalY};
const pdfMark=d=>{try{const m=/url\(["']?(data:image\/[^"')]+)["']?\)/.exec(getComputedStyle(document.documentElement).getPropertyValue('--mark')),src=m?m[1]:LOGO;return {src,p:d.getImageProperties(src)}}catch(e){return null}};
function pdfFoot(d){const n=d.internal.getNumberOfPages(),W=d.internal.pageSize.getWidth(),H=d.internal.pageSize.getHeight();const mk=pdfMark(d);for(let i=1;i<=n;i++){d.setPage(i);if(mk){const w=Math.min(W,H)*.6,h=w*mk.p.height/mk.p.width;d.setGState(new d.GState({opacity:.08}));d.addImage(mk.src,'PNG',(W-w)/2,(H-h)/2,w,h);d.setGState(new d.GState({opacity:1}))}d.setFont('helvetica','normal');d.setFontSize(8);d.setTextColor(120);d.text(pdfT('Confidential: for authorized pharmacy personnel only. Printed '+new Date().toLocaleString()+' by '+me.name+' ('+ROLE[me.role]+')'),40,H-24);d.text('Page '+i+' of '+n,W-40,H-24,{align:'right'})}}
function setStat(m){const e=$('#ps');if(e)e.textContent=m;toast(m)}
async function fileSave(data,name,ok){let code='unavailable';
 try{const dl=window.claude&&await window.claude.use('downloads');if(dl){await dl.save({filename:name,data});setStat(ok);return}}catch(e){code=(e&&e.code)||'error';if(code==='declined'){setStat('Save cancelled.');return}}
 try{const w=window.open(URL.createObjectURL(data instanceof Blob?data:new Blob([data])),'_blank');if(w){setStat('Opened in a new tab. Use that tab to print or save.');return}}catch(e){}
 setStat('This view blocked saving the file ('+code+'). Please report this message.')}
function patientPrint(id){modal(`<h2>Print patient record</h2><p class="mu">The PDF includes the patient details, medications and dispensing history. Accept the save prompt, then open the saved file and print it.</p><p id="ps" class="mu" role="status" style="min-height:22px;color:var(--tx)"></p><div class="row"><button onclick="patientPdf('${id}')">Save as PDF</button><button class="o" onclick="closeM()">Cancel</button></div>`)}
function patientPdf(id){try{patientPdf2(id)}catch(e){setStat('PDF error: '+(e&&e.message||e))}}
function patientPdf2(id){setStat('Preparing the PDF...');const p=pt(id),s=splitName(p),ms=allMeds().filter(x=>x.p.id===id),h=db.disp.filter(x=>x.pid===id).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)),d=pdfDoc('Patient Medication Record',p.name+'  |  '+p.id);if(!d)return;
 let y=pdfTbl(d,126,null,[['Patient ID',p.id],['Last name',s.l],['First name',s.f],['Middle name',s.m],['UPSC',p.upsc],['Category',catOf(p)],['Source',[p.source,p.company].filter(Boolean).join(' - ')],['Date of birth',p.dob?fmt(p.dob)+' (age '+age(p.dob)+')':''],['Sex',p.sex],['Contact number',p.phone],['Address',p.addr],['Emergency contact',p.emerg],['Registered',fmt(p.reg)],['Record',p.active?'Active':'Deactivated']],{theme:'plain',styles:{fontSize:9.5,cellPadding:3},columnStyles:{0:{fontStyle:'bold',cellWidth:120,textColor:[90,90,90]}},alternateRowStyles:{}});
 const hd=t=>{if(y>d.internal.pageSize.getHeight()-130){d.addPage();y=30}else y+=22;d.setFont('helvetica','bold');d.setFontSize(11);d.setTextColor(20);d.text(t,40,y);y+=6};
 hd('Medications');y=pdfTbl(d,y,['Medication','Dose','Released / total','Frequency','Prescriber','Last release','Next claim','Status'],ms.map(x=>[x.m.name,x.m.dose,prog(x.m),x.m.freq,x.m.doc,fmt(x.last&&x.last.date),fmt(x.next),L[x.k][1]]));
 hd('Dispensing history');pdfTbl(d,y,['Transaction','Date and time','Medication','Qty','Next claim','Released by','Remarks'],h.map(x=>[x.id,fmt(x.date)+' '+x.time,x.med+' '+x.dose,x.qty,fmt(x.next),who(x),x.remarks]));
 pdfFoot(d);fileSave(d.output('blob'),'Patient-Record-'+p.id+'.pdf','PDF saved. Open it to print.')}
function repPdf(){try{repPdf2()}catch(e){setStat('PDF error: '+(e&&e.message||e))}}
function repPdf2(){const [h,r]=window._rep,TT={due:'Patients Due for Medication',overdue:'Overdue Patients',notdue:'Patients Not Yet Due',claimed:'Patients Already Served',patients:'Patient List',dispensing:'Dispensing Transactions',daily:'Daily Dispensing by Medication'},d=pdfDoc(TT[rep.type],'Generated '+new Date().toLocaleString()+' by '+me.name+(rep.from||rep.to?'  |  Period: '+(rep.from||'start')+' to '+(rep.to||'today'):''),h.length>6);if(!d)return;pdfTbl(d,126,h,r);pdfFoot(d);fileSave(d.output('blob'),'Report-'+rep.type+'-'+T()+'.pdf','PDF saved. Open it to print.')}
function repCsv(){const [h,r]=window._rep,q=c=>'"'+String(c).replace(/"/g,'""')+'"';fileSave('\ufeff'+[h,...r].map(x=>x.map(q).join(',')).join('\r\n'),'Report-'+rep.type+'-'+T()+'.csv','CSV saved. It opens in Excel.')}
function repPrint(){window.print();toast('If no print window opened, use Save as PDF and print the saved file.')}
function togglePt(id){const p=pt(id);p.active=!p.active;log(p.active?'Patient reactivated':'Patient deactivated',id);save();draw()}
const GM=`Aluminum+Magnesium hydroxide 200mg+100mg tablet
Aluminum+Magnesium hydroxide 2225mg+200mg in 60ml susp.
Atenolol 50mg tablet
Atorvastatin 10mg tablet
Atorvastatin 20mg tablet
Atorvastatin 40mg tablet
Atorvastatin 80mg tablet
Azithromycin 500mg tablet
Azithromycin 200mg/5ml susp.15ml
*Budesonide+Formoterol 160mcg/4.5mcg/120 doses DPI-with co-pay
Butamirate 50mg tablet
Butamirate 7.5mg/5ml syrup in 120ml
Captopril 25mg tablet
Cefixime 400mg capsule
Cefixime 100mg/5ml suspension in 60ml
Cefuroxime 500mg tablet
Cefuroxime 250mg/5ml suspension in 120ml
Celecoxib 100mg capsule
Celecoxib 200mg capsule
Celecoxib 400mg capsule
Cetirizine 10mg tablet
Cetirizine 2.5mg/ml drops in 10ml
*Cetirizine 5mg/5ml syrup in 30ml – with co-pay
Clindamycin 300mg capsule
Clonidine HCl 75mcg.tablet
Clopidogrel 75mg tablet
Cloxacillin sodium 500mg capsule
Colchicine 500mcg.tablet
Dapagliflozin 10mg film-coated tablet
Diltiazem 60mg tablet
Diphenhydramine HCl 12.5mg/ml syrup in 60ml
Doxycycline (as hyclate) 100mg capsule
*Erythromycin 0.5% ophthalmic ointment in 5g tube- with co-pay
Fenofibrate 200mg capsule
Fenofibrate 160mg capsule
Fluconazole 150mg capsule
Folic acid + Iron ferrous 60mg+400mcg tablet
Gabapentin 100mg capsule
Gabapentin 300mg capsule
Ibuprofen 200mg tablet
Ibuprofen 400mg tablet
Ipratropium+Salbutamol 500mcg/ 2.5mg/ml solution in 2.5ml nebule
Isosorbide mononitrate 30mg modified-release tablet
Isosorbide mononitrate 60mg modified-release tablet
Mebendazole 500mg tablet
Mefenamic acid 250mg capsule
Mefenamic acid 500mg tablet
Metronidazole 500mg tablet
Metronidazole 125mg/5ml suspension in 60ml
Montelukast sodium 10mg tablet
Omeprazole 20mg capsule
Omeprazole 40mg capsule
Tamsulosin 200mcg disintegrating tablet
Tamsulosin 400mcg film-coated tablet
Telmisartan 40mg tablet
Telmisartan 80mg tablet
*Tobramycin 0.3% ophthalmic solution in 5ml bottle- with co-pay
*Tobramycin 0.3% ophthalmic ointment in 3.5g tube -with co-pay
*Tobramycin+dexamethasone 0.3%/0.1% ophthalmic suspension in 5ml- with co-pay
*Tobramycin+dexamethasone 0.3%/0.1% ophthalmic ointment in 3.5g tube- with co-pay
Vitex Negundo (Lagundi) 300mg tablet
Vitex Negundo (Lagundi) 600mg tablet
Vitex Negundo (Lagundi) 300mg/ml syrup in 120ml
Zinc sulfate 10mg/ml drops in 15ml`.split('\n').map(s=>s.trim()).filter(Boolean).map(s=>{const copay=/co-pay/i.test(s);s=s.replace(/^\*/,'').replace(/\s*[–-]?\s*with co-pay/i,'').trim();const w=s.split(' '),i=w.findIndex((t,j)=>j>0&&/^\d/.test(t));return {full:s,name:w.slice(0,i).join(' '),dose:w.slice(i).join(' '),copay}});
function gmFill(v){const g=GM.find(x=>x.full===v);if(!g)return;window._gm=g;$('#mn').value=g.name;mitPick();$('#gst').innerHTML='On the PhilHealth GAMOT list.'+(g.copay?' <b>Co-pay applies.</b>':'')}
const DEF_DOC='Dr. Joel O. Macatula';
const docs=()=>db.docs||(db.docs=[DEF_DOC]);
const docName=s=>{s=s.replace(/\s+/g,' ').trim();return !s?'':/^dr\.?(\s|$)/i.test(s)?s.replace(/^dr\.?\s*/i,'Dr. '):'Dr. '+s};
function docPick(s){const n=$('#mpn');n.hidden=s.value!=='__new';if(!n.hidden)n.focus()}
function medForm(pid){window._gm=null;window._rx='';window._mitM=0;const pc=(pt(pid)||{}).category||'';modal(`<h2>Add medication</h2><div class="f">
 <label style="grid-column:1/-1">Search GAMOT medicines<input id="gs" list="gm" placeholder="Type a name, e.g. Atorvastatin" oninput="gmFill(this.value)"></label><datalist id="gm">${GM.map(g=>`<option value="${esc(g.full)}">`).join('')}</datalist><label>Medication name<input id="mn" oninput="mitPick()"></label>${mitField()}
 <label>Quantity per release<input id="mq" type="number" min="1"></label><label>Frequency of intake<select id="mf"><option>Once a day</option><option>Twice a day</option></select></label>
 <label>Total prescribed qty (e.g. 90)<input id="mt" type="number" min="1"></label><label>Prescription date<input id="mr" type="date" value="${T()}"></label>
 <label>Prescription expiry<input id="me" type="date"></label><label>Prescribing physician<select id="mp" onchange="docPick(this)">${docs().map(d=>`<option>${esc(d)}</option>`).join('')}<option value="__new">+ Add new doctor…</option></select><input id="mpn" placeholder="Dr. Full Name" autocomplete="off" hidden style="margin-top:8px"></label><label>First claim date (from prescription)<input id="ms" type="date" value="${T()}"></label><label style="grid-column:1/-1">Prescription image (optional)<input type="file" accept="image/*" onchange="rxRead(this.files[0])"></label><label>Patient category *<select id="mc"><option value="">Select category</option>${['Refill','No-refill'].map(c=>`<option ${pc===c?'selected':''}>${c}</option>`).join('')}</select></label></div>
 <p id="gst" class="mu">Pick a medicine from the GAMOT list above, or type one that is not covered.</p><label>Instructions<input id="mi"></label><div class="row"><button onclick="medSave('${pid}')">Save medication</button><button class="o" onclick="closeM()">Cancel</button></div>`)}
function medSave(pid){const v=i=>$('#'+i).value.trim();
 if(!v('mc')){toast('Select the patient category (Refill or No-refill).');return}
 const dr=v('mp')==='__new'?docName(v('mpn')):v('mp');
 if(!v('mn')||!(+v('mq')>0)||!dr){toast('Name, quantity per release and prescribing physician are required.');return}
 const mit=$('#mit');if(mit&&!mit.value){toast('Choose the inventory item, or "Not tracked".');return}
 const known=docs().find(d=>d.toLowerCase()===dr.toLowerCase());if(!known)docs().push(dr);
 const hit=!!(window._gm&&window._gm.name===v('mn'));
 const m={id:nid('m'),pid,name:v('mn'),dose:hit?window._gm.dose:'',qty:+v('mq'),freq:v('mf'),rx:v('mr'),exp:v('me'),doc:known||dr,start:v('ms')||T(),instr:v('mi'),total:+v('mt')||0,status:'Active',item:mit&&mit.value!=='__none'?mit.value:'',nostock:!!mit&&mit.value==='__none',rxImg:window._rx||'',gamot:hit,copay:hit&&!!window._gm.copay};
 const pp=pt(pid);if(pp&&pp.category!==v('mc')){log('Patient category changed',pid,'',pp.category||'',v('mc'));pp.category=v('mc')}
 db.meds.push(m);log('Medication added',pid,'',''  ,m.name+' '+m.dose);save();closeM();draw()}
/* ---------- dispensing ---------- */
function dispense(){
 const r=pq?db.patients.filter(p=>p.active&&(p.name+p.id+(p.upsc||'')).toLowerCase().includes(pq.toLowerCase())):[];
 return `<h2>Dispense medication</h2><p class="sub">Find a patient, verify identity and prescription, then record the release.</p><div class="card"><label>Find patient by name or Patient ID<input id="dq" value="${esc(pq)}" oninput="pq=this.value;clearTimeout(window._dt);window._dt=setTimeout(()=>{draw();const i=$('#dq');i.focus();i.setSelectionRange(pq.length,pq.length)},250)"></label>
 <p class="mu">Check the patient’s identity against the ID image, then check the prescription. A Due status does not authorize release by itself.</p>
 ${pq?tbl(['Patient ID','Name','Medication status'],r.map(p=>({id:p.id,c:[p.id,esc(p.name),badge(patStatus(p.id))]})),'openP'):''}</div>`}
function dispForm(mid){const x=medStatus(db.meds.find(m=>m.id===mid)),dq0=x.m.total?Math.max(1,Math.min(x.m.qty,x.m.total-cum(x.m))):x.m.qty,d0=Math.max(1,Math.floor(dq0/(x.m.freq==='Twice a day'?2:1))),early=x.k==='notdue'||x.k==='claimed'||x.k==='expired';
 modal(`<h2>Dispense ${esc(x.m.name)} ${esc(x.m.dose)}</h2><p><b>${esc(x.p.name)}</b> (${x.p.id}) ${badge(x.k)}<br><span class="mu">Last release ${fmt(x.last&&x.last.date)} · next claim ${fmt(x.next)} · released ${prog(x.m)}</span></p>
 ${early?'<p class="b red">This patient is not eligible today. A reason is required to proceed.</p>':''}
 <label>Quantity released<input id="dq2" type="number" min="1" value="${dq0}" oninput="calcNext('${mid}')"></label>${stockNote(x.m)}<label>Supply covers (days)<input id="dd" readonly value="${d0}"></label><label>Next claim date (automatic)<input id="dn" type="date" readonly value="${addD(T(),d0)}"></label><p class="mu" style="margin:-4px 0 12px;font-size:13px">Calculated from the quantity released and the frequency of intake (${esc(x.m.freq||'Once a day')}).</p><label>Remarks${early?' (required)':''}<input id="dr"></label>
 <label>Received by (patient or representative) *<input id="drc" autocomplete="off"></label><p class="mu" style="margin:0 0 10px">Released by: <b>${esc(me.name)}</b> (${ROLE[me.role]})</p><label style="display:flex;gap:8px;align-items:center"><input id="dv" type="checkbox" style="width:auto"> I verified the patient’s identity and the prescription.</label>
 <div class="row"><button onclick="dispSave('${mid}')">Confirm dispensing</button><button class="o" onclick="closeM()">Cancel</button></div>`)}
function calcNext(mid){const m=db.meds.find(y=>y.id===mid),q=+$('#dq2').value||0,d=Math.max(1,Math.floor(q/(m.freq==='Twice a day'?2:1)));$('#dd').value=d;$('#dn').value=addD(T(),d)}
function dispSave(mid){const x=medStatus(db.meds.find(m=>m.id===mid)),early=x.k!=='due'&&x.k!=='overdue',q=+$('#dq2').value,rm=$('#dr').value.trim();
 if(!$('#dv').checked){toast('Verification of patient identity and prescription is required.');return}
 const rc=$('#drc').value.trim();if(!rc){toast('Enter who received the medication.');return}
 if(!(q>0)){toast('Quantity released is required.');return}
 const fin=x.m.total&&cum(x.m)+q>=x.m.total,nd=$('#dn').value;
 if(!fin&&!nd){toast('The next claim date stated on the prescription is required.');return}
 if(nd&&nd<=T()){toast('The next claim date must be later than today.');return}
 if(early&&!rm){toast('A reason is required for release outside the schedule.');return}
 const n=new Date(),d={id:nid('t'),pid:x.p.id,mid,name:x.p.name,med:x.m.name,dose:x.m.dose,qty:q,date:T(),time:n.toTimeString().slice(0,5),next:fin?'':nd,by:me.username,byName:me.name,byRole:me.role,byId:me.id,remarks:rm,recv:rc};
 const it=itemOf(db.meds.find(m=>m.id===d.mid)||{name:d.med,dose:d.dose});if(it&&!stockOk(it,q))return;db.disp.push(d);if(it)issue(it,q,d);log('Medication dispensed',x.p.id,d.id,'',x.m.name+' x'+q,rm);save();closeM();draw();slipOpen(d.id)}
/* ---------- reports ---------- */
function reports(){
 const t=rep.type;let h,rows;const s=x=>x.map(String);
 if(t==='patients'){h=['Patient ID','Name','Age','Contact','Registered','Record'];rows=db.patients.map(p=>s([p.id,p.name,age(p.dob),p.phone,p.reg,p.active?'Active':'Deactivated']))}
 else if(t==='daily'){h=['Date','Medication','Strength','Releases','Total quantity'];const g={};db.disp.filter(d=>(!rep.from||d.date>=rep.from)&&(!rep.to||d.date<=rep.to)&&(!rep.by||d.by===rep.by)).forEach(d=>{const k=d.date+'|'+d.med+'|'+d.dose;g[k]=g[k]||{d:d.date,m:d.med,s:d.dose,n:0,q:0};g[k].n++;g[k].q+=d.qty});rows=Object.values(g).sort((a,b)=>b.d.localeCompare(a.d)||a.m.localeCompare(b.m)).map(x=>s([x.d,x.m,x.s,x.n,x.q]))}
 else if(t==='dispensing'){h=['Transaction','Date','Time','Patient','Medication','Qty','Released by','Next claim'];rows=db.disp.filter(d=>(!rep.from||d.date>=rep.from)&&(!rep.to||d.date<=rep.to)&&(!rep.by||d.by===rep.by)).sort((a,b)=>b.date.localeCompare(a.date)).map(d=>s([d.id,d.date,d.time,d.name,d.med+' '+d.dose,d.qty,who(d),d.next]))}
 else{h=['Patient ID','Patient','Medication','Last release','Next claim','Status'];rows=allMeds().filter(x=>x.k===t).map(x=>s([x.p.id,x.p.name,x.m.name+' '+x.m.dose,x.last?x.last.date:'','' +x.next,L[x.k][1]]))}
 if(rep.q)rows=rows.filter(r=>r.join(' ').toLowerCase().includes(rep.q.toLowerCase()));
 window._rep=[h,rows];
 const opt=[['due','Patients due'],['overdue','Overdue patients'],['notdue','Not yet due'],['claimed','Already served'],['patients','Patient list'],['dispensing','Dispensing transactions'],['daily','Daily dispensing by medication']];
 return `<h2>Reports</h2><p class="sub">Generate, save and share patient and dispensing reports.</p><div class="card np"><div class="f"><label>Report<select onchange="rep.type=this.value;draw()">${opt.map(([v,n])=>`<option value="${v}" ${v===t?'selected':''}>${n}</option>`).join('')}</select></label>
 ${t==='dispensing'||t==='daily'?`<label>From<input type="date" value="${rep.from}" onchange="rep.from=this.value;draw()"></label><label>To<input type="date" value="${rep.to}" onchange="rep.to=this.value;draw()"></label><label>Released by<select onchange="rep.by=this.value;draw()"><option value="">All staff</option>${db.users.map(u=>`<option value="${u.username}" ${rep.by===u.username?'selected':''}>${esc(u.name)}</option>`).join('')}</select></label>`:''}
 <label>Search patient, ID or staff<input value="${esc(rep.q)}" onchange="rep.q=this.value;draw()"></label></div>
 <div class="row"><button onclick="repPdf()">Save as PDF</button><button class="o" onclick="repCsv()">Save as Excel (CSV)</button><button class="o" onclick="copyRep()">Copy for Excel</button></div></div>
 <div class="card"><b>${opt.find(o=>o[0]===t)[1]}</b> · ${rows.length} record${rows.length===1?'':'s'} · generated ${new Date().toLocaleString()} by ${esc(me.username)}${tbl(h,rows.map(r=>({c:r.map(esc)})))}</div>`}
async function copyRep(){const [h,r]=window._rep,tsv=[h,...r].map(x=>x.join('\t')).join('\n');
 try{await navigator.clipboard.writeText(tsv);toast('Copied. Paste into Excel or Google Sheets.')}catch(e){modal(`<h2>Copy this table</h2><textarea rows="12" onfocus="this.select()">${esc(tsv)}</textarea><div class="row"><button onclick="closeM()">Close</button></div>`)}}
/* ---------- users and audit ---------- */
function users(){return `<h2>User accounts</h2><p class="sub">Manage staff accounts and their access roles.</p><div class="row np"><span class="sp"></span><button class="o" onclick="listForm('docs')">Manage doctors</button><button class="o" onclick="listForm('cos')">Manage companies</button><button onclick="userForm()">Add user</button></div><div class="card">${tbl(['Name','Username','Role','Account',''],db.users.map(u=>({c:[esc(u.name),esc(u.username),ROLE[u.role],u.active?'Active':'Deactivated',u.id===me.id?'':`<button class="o" onclick="toggleU('${u.id}')">${u.active?'Deactivate':'Activate'}</button>`]})))}</div>`}
function pwTog(b){const i=b.previousElementSibling,h=i.type==='password';i.type=h?'text':'password';b.textContent=h?'Hide':'Show';b.setAttribute('aria-pressed',h);b.setAttribute('aria-label',h?'Hide password':'Show password')}
function pwForm(){modal(`<h2>Change password</h2><label>Current password<span class="pwbox"><input id="pc" type="password"><button type="button" class="pwt" onclick="pwTog(this)" aria-label="Show password" aria-pressed="false">Show</button></span></label><label>New password (6+ characters)<span class="pwbox"><input id="pn" type="password"><button type="button" class="pwt" onclick="pwTog(this)" aria-label="Show password" aria-pressed="false">Show</button></span></label><label>Confirm new password<span class="pwbox"><input id="pf" type="password"><button type="button" class="pwt" onclick="pwTog(this)" aria-label="Show password" aria-pressed="false">Show</button></span></label><div class="row"><button onclick="pwSave()">Update password</button><button class="o" onclick="closeM()">Cancel</button></div>`)}
async function pwSave(){const n=$('#pn').value;if(n.length<6||n!==$('#pf').value){toast('The new password must be 6+ characters and match the confirmation.');return}
 const c=await SB.auth.signInWithPassword({email:me.username+'@fchmci.local',password:$('#pc').value});
 if(c.error){toast('The current password is incorrect.');return}
 const{error}=await SB.auth.updateUser({password:n});if(error){toast('Could not update the password: '+error.message);return}
 log('Password changed');save();closeM();toast('Password updated.')}
function userForm(){modal(`<h2>Add user</h2><p>New accounts are created in Supabase, so they cannot be added from this screen.</p><ol class="mu" style="font-size:13px;line-height:1.7"><li>Supabase dashboard: <b>Authentication → Users → Add user</b>.</li><li>Email: <b>username@fchmci.local</b>, set a password, tick <b>Auto Confirm User</b>.</li><li>Copy the user's UUID and add a row to the <b>profiles</b> table (name, username, role: admin, staff or assistant).</li></ol><div class="row"><button class="o" onclick="closeM()">Close</button></div>`)}
async function toggleU(id){const u=db.users.find(x=>x.id===id),a=!u.active;const{error}=await SB.from('profiles').update({active:a}).eq('id',id);if(error){toast('Could not update the account: '+error.message);return}u.active=a;log(a?'User activated':'User deactivated','','','',u.username);save();draw()}
function auditV(){return `<h2>Audit trail</h2><p class="sub">A record of important user activity in the system.</p><div class="card">${tbl(['When','User','Activity','Patient','Transaction','Previous','Updated','Reason'],db.audit.slice(0,200).map(a=>({c:[a.at,esc(a.by),esc(a.act),a.pid,a.tid,esc(a.prev),esc(a.upd),esc(a.why)]})))}</div>`}
/* ---------- reminders, Rx, slip, merge, lists ---------- */
function reminders(){const lim=addD(T(),3),r=allMeds().filter(x=>x.next&&(x.k==='due'||x.k==='overdue'||(x.k==='notdue'&&x.next<=lim))).sort((a,b)=>a.next<b.next?-1:a.next>b.next?1:0);
 return `<h2>Refill reminders</h2><p class="sub">Patients who are overdue, due, or due within 3 days.</p><div class="card">${tbl(['Patient','Contact','Medication','Next claim','Status'],r.map(x=>({c:[esc(x.p.name),esc(x.p.phone),esc(x.m.name+' '+x.m.dose),fmt(x.next),badge(x.k)]})))}</div>`}
function rxRead(f){if(!f)return;const r=new FileReader();r.onload=()=>{const i=new Image();i.onload=()=>{const s=Math.min(1,900/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*s;c.height=i.height*s;c.getContext('2d').drawImage(i,0,0,c.width,c.height);window._rx=c.toDataURL('image/jpeg',.7);toast('Prescription image attached.')};i.src=r.result};r.readAsDataURL(f)}
function rxView(mid){const m=db.meds.find(x=>x.id===mid);modal(`<h2>Prescription · ${esc(m.name)}</h2><img class="idimg" style="max-width:100%;max-height:70vh" src="${m.rxImg}" alt="Prescription"><div class="row"><button class="o" onclick="closeM()">Close</button></div>`)}
function slipOpen(id){const d=db.disp.find(x=>x.id===id);modal(`<h2>Dispensing saved</h2><p>Transaction <b>${id}</b> recorded. Next claim: <b>${d.next?fmt(d.next):'course complete'}</b>.</p><div class="row"><button onclick="slipPrint('${id}')">Print dispensing slip</button><button class="o" onclick="closeM()">Close</button></div>`)}
function slipPrint(id){const d=db.disp.find(x=>x.id===id),p=pt(d.pid),f=document.createElement('iframe');f.style.cssText='position:fixed;width:0;height:0;border:0';document.body.appendChild(f);
 f.contentDocument.write(`<style>body{font:14px system-ui,sans-serif;padding:32px}img{height:48px}table{width:100%;border-collapse:collapse;margin:16px 0}td{padding:8px;border-bottom:1px solid #ccc}td:first-child{color:#555;width:38%}.s{display:flex;gap:48px;margin-top:56px}.s div{flex:1;border-top:1px solid #000;padding-top:6px;font-size:12px}</style><img src="${LOGO}"><h2>Dispensing slip</h2><table>${[['Transaction',d.id],['Date and time',fmt(d.date)+' '+d.time],['Patient',p.name+' ('+p.id+')'],['Medication',d.med+' '+d.dose],['Quantity released',d.qty],['Next claim',d.next?fmt(d.next):'Course complete'],['Released by',who(d)],['Received by',d.recv||'']].map(([a,b])=>`<tr><td>${a}</td><td>${esc(String(b))}</td></tr>`).join('')}</table><div class="s"><div>Pharmacist signature</div><div>Received by (signature over printed name)</div></div>`);
 f.contentDocument.close();f.contentWindow.focus();f.contentWindow.print();setTimeout(()=>f.remove(),2e3)}
function mergeForm(id){modal(`<h2>Merge duplicate record</h2><p class="mu">Choose the duplicate. Its medications and dispensing history move to <b>${esc(pt(id).name)}</b>, then the duplicate record is removed. This cannot be undone.</p><label>Duplicate patient<select id="mg2">${db.patients.filter(p=>p.id!==id).sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${p.id}">${esc(p.name)} (${p.id})</option>`).join('')}</select></label><div class="row"><button class="d" onclick="mergeSave('${id}')">Merge records</button><button class="o" onclick="closeM()">Cancel</button></div>`)}
function mergeSave(id){const o=$('#mg2').value;if(!o)return;const dup=pt(o);db.meds.forEach(m=>{if(m.pid===o)m.pid=id});db.disp.forEach(d=>{if(d.pid===o){d.pid=id;d.name=pt(id).name}});db.patients=db.patients.filter(p=>p.id!==o);log('Patients merged',id,'',dup.name+' ('+o+')',pt(id).name);save();closeM();draw();toast('Records merged.')}
const cos=()=>db.companies||(db.companies=['UGB','Toyota']);
const lsGet=k=>k==='docs'?docs():cos();
function listForm(k){const a=lsGet(k);modal(`<h2>Manage ${k==='docs'?'doctors':'companies'}</h2>${a.map((n,i)=>`<div class="row">${esc(n)}<span class="sp"></span><button class="o" onclick="lsRen('${k}',${i})">Rename</button><button class="d" onclick="lsDel('${k}',${i})">Remove</button></div>`).join('')}<div class="row"><input id="lsn" placeholder="New name" autocomplete="off"><button onclick="lsAdd('${k}')">Add</button></div><div class="row"><button class="o" onclick="closeM()">Done</button></div>`)}
function lsAdd(k){const a=lsGet(k);let n=$('#lsn').value.trim();if(k==='docs')n=docName(n);if(!n||a.some(x=>x.toLowerCase()===n.toLowerCase())){toast('Enter a new name that is not already listed.');return}a.push(n);log('List item added','','','',n);save();listForm(k)}
function lsRen(k,i){const a=lsGet(k),o=a[i];let n=prompt('Rename',o);if(!n||!n.trim())return;n=k==='docs'?docName(n):n.trim();a[i]=n;if(k==='docs')db.meds.forEach(m=>{if(m.doc===o)m.doc=n});else db.patients.forEach(p=>{if(p.company===o)p.company=n});log('List item renamed','','',o,n);save();listForm(k)}
function lsDel(k,i){const a=lsGet(k);if(!confirm('Remove "'+a[i]+'" from the list? Existing records keep this name.'))return;log('List item removed','','',a[i],'');a.splice(i,1);save();listForm(k)}
/* ---------- refill alerts ---------- */
const notifs=()=>{const lim=addD(T(),3),o=k=>k==='overdue'?0:k==='due'?1:2;return allMeds().filter(x=>x.next&&(x.k==='overdue'||x.k==='due'||(x.k==='notdue'&&x.next<=lim))).sort((a,b)=>o(a.k)-o(b.k)||a.next.localeCompare(b.next))};
const bell=()=>{const n=notifs().length;return `<button class="icon bell np" onclick="bellOpen()" title="Refill alerts" aria-label="Refill alerts, ${n} pending"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>${n?`<i>${n>99?'99+':n}</i>`:''}</button>`};
function bellOpen(){const a=notifs();modal(`<h2>Refill alerts</h2>${a.length?`<div class="scroll" style="max-height:55vh">${a.slice(0,15).map(x=>`<div class="row" style="padding:10px 14px;margin:0;border-bottom:1px solid var(--ln);cursor:pointer" onclick="closeM();openP('${x.p.id}')"><div><b>${esc(x.p.name)}</b><br><span class="mu">${esc(x.m.name+' '+x.m.dose)} · ${x.k==='overdue'?'was due':'due'} ${fmt(x.next)}</span></div><span class="sp"></span>${badge(x.k)}</div>`).join('')}</div>${a.length>15?`<p class="mu">+ ${a.length-15} more</p>`:''}`:'<p class="mu">No refills are due or overdue.</p>'}<div class="row" style="margin-top:14px">${canAsst()?'<button onclick="closeM();go(\'reminders\')">Open reminders</button>':''}${'Notification' in window&&Notification.permission==='default'?'<button class="o" onclick="Notification.requestPermission().then(()=>{toast(\'Desktop alerts are on.\');closeM()})">Enable desktop alerts</button>':''}<button class="o" onclick="closeM()">Close</button></div>`)}
function notifLogin(){const a=notifs(),o=a.filter(x=>x.k==='overdue').length,d=a.filter(x=>x.k==='due').length;if(!a.length)return;const m=o+' overdue, '+d+' due today, '+(a.length-o-d)+' due soon.';toast('Refill alerts: '+m);if('Notification' in window&&Notification.permission==='granted')new Notification('Refill alerts',{body:m})}
/* ---------- modal ---------- */
function modal(h){$('#m').innerHTML=`<div class="ov" onclick="if(event.target===this)closeM()"><div class="md" role="dialog" aria-modal="true">${h}</div></div>`;const f0=$('#m input:not([type=file]),#m select');if(f0)f0.focus()}
function closeM(){if(window._s){window._s.getTracks().forEach(t=>t.stop());window._s=null}$('#m').innerHTML=''}
let idleT;function bump(){clearTimeout(idleT);if(me)idleT=setTimeout(async()=>{await logout();toast('Session ended after 15 minutes of inactivity.')},9e5)}
['click','keydown','touchstart'].forEach(e=>document.addEventListener(e,bump));
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeM()});
let mode='light';try{mode=localStorage.getItem('pmtms_mode')==='dark'?'dark':'light'}catch(e){}
function setMode(m){mode=m;document.documentElement.setAttribute('data-mode',m);try{localStorage.setItem('pmtms_mode',m)}catch(e){}}
function toggleMode(){setMode(mode==='dark'?'light':'dark');draw()}
(async()=>{setMode(mode);const{data}=await SB.auth.getSession();if(data.session&&await startSession(data.session.user))view='dashboard';draw()})();
