/* Supabase data layer: loads the database into memory (db) and syncs changes back. */
const SB = supabase.createClient(SB_URL, SB_KEY, { auth: { storage: window.sessionStorage } });
const MAP = {
 patients: { id:'id', name:'name', last:'last_name', first:'first_name', middle:'middle_name', dob:'dob', sex:'sex', addr:'address', phone:'phone', emerg:'emergency', reg:'registered', active:'active', upsc:'upsc', source:'source', company:'company', category:'category', imgPath:'id_image_path', idBy:'id_by', idAt:'id_at' },
 meds: { id:'id', pid:'pid', name:'name', dose:'dose', qty:'qty', freq:'freq', days:'days', rx:'rx', exp:'exp', doc:'doctor', start:'start', instr:'instr', total:'total', status:'status', gamot:'gamot', copay:'copay', rxPath:'rx_image_path', item:'item_id', nostock:'no_stock' },
 disp: { id:'id', pid:'pid', mid:'mid', name:'name', med:'med', dose:'dose', qty:'qty', date:'date', time:'time', next:'next', remarks:'remarks', recv:'recv', by:'by_username', byName:'by_name', byRole:'by_role', byId:'by_id' },
 items: { id:'id', name:'name', strength:'strength', form:'form', unit:'unit', min:'min_level', max:'max_level', supplier:'supplier', active:'active' },
 moves: { id:'id', iid:'item_id', type:'type', qty:'qty', batch:'batch_no', exp:'expiry', date:'date', ref:'ref', remarks:'remarks', by:'by_username', byId:'by_id' }
};
const NUM = new Set(['qty','days','total','min_level','max_level']), BOOL = new Set(['active','gamot','copay','no_stock']);
const fromRow = (t, r) => { const o = {}; for (const [k, c] of Object.entries(MAP[t])) { const v = r[c]; o[k] = v == null ? (NUM.has(c) ? 0 : BOOL.has(c) ? false : '') : v } return o };
const toRow = (t, o) => {
 const r = {}; for (const [k, c] of Object.entries(MAP[t])) { const v = o[k]; r[c] = v === '' || v === undefined ? null : v }
 for (const c of BOOL) if (c in r && r[c] == null) r[c] = false;
 if (t === 'patients') r.registered = r.registered || T();
 if (t === 'meds') r.status = r.status || 'Active';
 if (t === 'disp') { r.by_id = r.by_id || me.id; r.date = r.date || T() }
 if (t === 'moves') { r.by_id = r.by_id || me.id; r.date = r.date || T() }
 return r;
};
/* Reads a whole table: the first page reports the row count, then the remaining pages load in parallel. */
async function fetchAll(t) {
 const P = 1000, q = f => { const b = f === 0 ? SB.from(t).select('*', { count: 'exact' }) : SB.from(t).select('*'); return b.order('id').range(f, f + P - 1) };
 const r0 = await q(0); if (r0.error) throw r0.error;
 let a = r0.data; const n = r0.count || a.length, offs = [];
 for (let f = P; f < n; f += P) offs.push(f);
 for (let i = 0; i < offs.length; i += 6) { const pg = await Promise.all(offs.slice(i, i + 6).map(async f => { const r = await q(f); if (r.error) throw r.error; return r.data })); for (const d of pg) a = a.concat(d) }
 return a;
}

let SNAP = {};
async function loadAll() {
 const adm = me.role === 'admin';
 const [pa, md, di, it, mv, bl, li, us, au] = await Promise.all([fetchAll('patients'), fetchAll('meds'), fetchAll('disp'), fetchAll('stock_items'), SB.from('stock_moves').select('*').order('at', { ascending: false }).limit(300), SB.from('stock_balance').select('*'), SB.from('lists').select('*'), SB.from('profiles').select('*'), adm ? SB.from('audit').select('*').order('id', { ascending: false }).limit(500) : { data: [] }]);
 for (const x of [li, us, au, mv, bl]) if (x.error) throw x.error;
 db = {
  n: {}, users: us.data.map(u => ({ id: u.id, name: u.name, username: u.username, role: u.role, active: u.active })),
  patients: pa.map(r => fromRow('patients', r)), meds: md.map(r => fromRow('meds', r)), disp: di.map(r => fromRow('disp', r)),
  items: it.map(r => fromRow('items', r)), moves: mv.data.map(r => fromRow('moves', r)), bal: bl.data.map(b => ({ iid: b.item_id, batch: b.batch_no || '', exp: b.expiry || '', qty: b.on_hand })),
  audit: au.data.map(a => ({ at: new Date(a.at).toLocaleString(), by: a.by_username, act: a.act, pid: a.pid || '', tid: a.tid || '', prev: a.prev || '', upd: a.upd || '', why: a.why || '', sy: true })),
  docs: li.data.filter(x => x.kind === 'doctor').map(x => x.name), companies: li.data.filter(x => x.kind === 'company').map(x => x.name)
 };
 const mx = a => a.reduce((m, x) => Math.max(m, parseInt(String(x.id).slice(2)) || 0), 0);
 db.n = { p: mx(db.patients), m: mx(db.meds), t: mx(db.disp), u: 0, i: mx(db.items) };
 SNAP = { lists: { docs: [...db.docs], companies: [...db.companies] } };
 for (const t of ['patients', 'meds', 'disp', 'items', 'moves']) SNAP[t] = new Map(db[t].map(o => [o.id, JSON.stringify(toRow(t, o))]));
 signImgs().then(() => { if (view === 'patient') draw() }).catch(console.error); /* photo links sign in the background */
}
async function signImgs() {
 const it = [...db.patients.filter(p => p.imgPath).map(p => [p, 'img', 'imgPath']), ...db.meds.filter(m => m.rxPath).map(m => [m, 'rxImg', 'rxPath'])];
 if (!it.length) return;
 const { data } = await SB.storage.from('patient-docs').createSignedUrls(it.map(i => i[0][i[2]]), 28800);
 (data || []).forEach((s, i) => { if (s.signedUrl) it[i][0][it[i][1]] = s.signedUrl });
}
async function pushImg(o, f, pf, dir) {
 const v = o[f]; if (!v || !v.startsWith('data:') || o._up === v) return;
 const b = await (await fetch(v)).blob(), path = dir + '/' + o.id + '.jpg';
 const { error } = await SB.storage.from('patient-docs').upload(path, b, { upsert: true, contentType: b.type });
 if (error) throw error; o[pf] = path; o._up = v;
}

/* save() is called after every change; it sends only what changed, in order. */
let Q = Promise.resolve(), PEND = 0;
let SYNCERR = '', NOWARN = false;
function syncBar() {
 let b = document.getElementById('sync');
 if (!SYNCERR) { if (b) b.remove(); return }
 if (!b) { b = document.createElement('div'); b.id = 'sync'; b.className = 'np'; b.setAttribute('role', 'alert'); document.body.prepend(b) }
 b.innerHTML = '<b>Changes not saved.</b><span>' + esc(SYNCERR) + '</span><button class="o" onclick="save()">Retry</button><button class="o" onclick="if(confirm(\'Discard every unsaved change and reload?\')){NOWARN=true;location.reload()}">Discard and reload</button>';
}
function save() { _ix = null; _sx = null; _am = null; PEND++; Q = Q.then(doSync).then(() => { SYNCERR = ''; syncBar() }).catch(e => { console.error(e); SYNCERR = e.message || String(e); syncBar(); toast('Could not save to the server: ' + SYNCERR) }).finally(() => PEND--) }
addEventListener('beforeunload', e => { if ((PEND > 0 || SYNCERR) && !NOWARN) { e.preventDefault(); e.returnValue = '' } });
async function doSync() {
 if (!me || !db) return;
 const del = [];
 for (const t of ['items', 'moves', 'patients', 'meds', 'disp']) { /* stock first: if it is refused, the dispense is not saved */
  const sn = SNAP[t], ins = [], ups = [], seen = new Set();
  for (const o of db[t]) {
   seen.add(o.id);
   if (t === 'patients') await pushImg(o, 'img', 'imgPath', 'ids');
   if (t === 'meds') await pushImg(o, 'rxImg', 'rxPath', 'rx');
   const r = toRow(t, o), s = JSON.stringify(r), p = sn.get(o.id);
   if (p === undefined) ins.push([o.id, r, s]); else if (p !== s) ups.push([o.id, r, s]);
  }
  for (const id of sn.keys()) if (!seen.has(id)) del.push([t, id]);
  if (ins.length) { const { error } = await SB.from(t).insert(ins.map(x => x[1])); if (error) throw error; ins.forEach(x => sn.set(x[0], x[2])) }
  if (ups.length) { const { error } = await SB.from(t).upsert(ups.map(x => x[1])); if (error) throw error; ups.forEach(x => sn.set(x[0], x[2])) }
 }
 for (const [t, id] of del) { const { error } = await SB.from(t).delete().eq('id', id); if (error) throw error; SNAP[t].delete(id) }
 for (const [k, kind] of [['docs', 'doctor'], ['companies', 'company']]) {
  const cur = db[k], prev = SNAP.lists[k], add = cur.filter(n => !prev.includes(n)), rem = prev.filter(n => !cur.includes(n));
  if (add.length) { const { error } = await SB.from('lists').insert(add.map(name => ({ kind, name }))); if (error) throw error }
  for (const name of rem) { const { error } = await SB.from('lists').delete().eq('kind', kind).eq('name', name); if (error) throw error }
  SNAP.lists[k] = [...cur];
 }
 const nw = db.audit.filter(a => !a.sy && a.by === me.username);
 if (nw.length) {
  const { error } = await SB.from('audit').insert(nw.slice().reverse().map(a => ({ by_username: a.by, act: a.act, pid: a.pid || null, tid: a.tid || null, prev: a.prev || null, upd: a.upd || null, why: a.why || null })));
  if (error) throw error; nw.forEach(a => a.sy = true);
 }
}

/* sign-in: the app keeps username login by mapping it to username@fchmci.local */
async function startSession(user) {
 const { data: pr, error } = await SB.from('profiles').select('*').eq('id', user.id).maybeSingle();
 if (error || !pr || !pr.active) { await SB.auth.signOut(); toast(error ? 'Could not load your account.' : 'This account has no access or was deactivated. Contact the administrator.'); return false }
 me = { id: pr.id, name: pr.name, username: pr.username, role: pr.role, active: true };
 try { await loadAll() } catch (e) { console.error(e); await SB.auth.signOut(); me = null; toast('Could not load data: ' + (e.message || e)); return false }
 return true;
}
