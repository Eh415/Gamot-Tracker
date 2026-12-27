/* Smoke tests: run `npm install` then `npm test` inside this folder before deploying a change. */
const { JSDOM } = require('jsdom'), fs = require('fs'), path = require('path'), assert = require('assert');
const S = path.join(__dirname, '..', 'js') + '/';
const dom = new JSDOM('<!DOCTYPE html><body><div id="app"></div><div id="m"></div><div id="toast"></div></body>', { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://x.test/' });
const w = dom.window, mk = () => new Proxy(function () {}, { get: (t, k) => k === 'then' ? undefined : mk(), apply: () => mk() });
w.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({}), signOut: async () => ({}) }, from: () => mk(), storage: mk(), rpc: mk(), functions: mk() }) };
w.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
for (const f of ['config.js', 'assets.js', 'data.js', 'app.js', 'stock.js', 'extra.js']) { const s = w.document.createElement('script'); s.textContent = fs.readFileSync(S + f, 'utf8'); w.document.body.appendChild(s) }
w.eval(`me={id:'1',name:'Admin',username:'admin',role:'staff',active:true};
 db={n:{p:2,m:2,t:2,u:0,i:2},users:[{id:'1',name:'Admin',username:'admin',role:'admin',active:true}],
 patients:[{id:'P-0001',name:'Santos, A',last:'Santos',first:'A',active:true,category:'Refill'}],
 meds:[{id:'M-0001',pid:'P-0001',name:'Amlodipine',dose:'10mg tablet',qty:30,freq:'Once a day',days:30,start:'2026-12-01',total:90,status:'Active',item:'',nostock:false},
       {id:'M-0002',pid:'P-0001',name:'Losartan',dose:'50mg tablet',qty:30,freq:'Once a day',days:30,start:'2026-12-01',total:90,status:'Active',item:'',nostock:true}],
 disp:[],items:[{id:'I-0001',name:'Amlodipine',strength:'10mg tablet',form:'Tablet',unit:'tablets',min:10,max:100,supplier:'S',active:true}],
 moves:[],bal:[{iid:'I-0001',batch:'A',exp:'2099-03-01',qty:5},{iid:'I-0001',batch:'B',exp:'2099-01-01',qty:5},{iid:'I-0001',batch:'OLD',exp:'2001-01-01',qty:50}],
 audit:[],docs:['Dr. A'],companies:[]}`);
let n = 0; const ok = (name, f) => { try { f(); n++; console.log('  ok  ' + name) } catch (e) { console.log('FAIL  ' + name + '\n      ' + e.message); process.exitCode = 1 } };
const ev = c => w.eval(c);
for (const v of ['dashboard', 'patients', 'dispense', 'stock', 'replenish', 'reports']) ok('screen draws: ' + v, () => { ev(`view='${v}';draw()`); assert(ev(`document.querySelector('#app').innerHTML.length`) > 200) });
ok('stock excludes expired batches', () => assert.strictEqual(ev(`sx().get('I-0001').use`), 10));
ok('stock refuses more than is available', () => assert.strictEqual(ev(`stockOk(db.items[0],11)`), false));
ok('dispensing takes the earliest expiry first', () => { ev(`issue(db.items[0],7,{id:'T-9'})`); const m = ev(`JSON.stringify(db.moves.map(v=>[v.batch,v.qty]).sort())`); assert.strictEqual(m, JSON.stringify([['A', -2], ['B', -5]])); assert.strictEqual(ev(`sx().get('I-0001').use`), 3) });
ok('expired stock is never issued', () => assert.strictEqual(ev(`db.moves.some(v=>v.batch==='OLD')`), false));
ok('medication link: explicit, not-tracked and automatic', () => { assert.strictEqual(ev(`itemOf(db.meds[0]).id`), 'I-0001'); assert.strictEqual(ev(`itemOf(db.meds[1])`), null); assert.strictEqual(ev(`itemOf({name:'Amlodipine',dose:'10mg tablet'}).id`), 'I-0001'); assert.strictEqual(ev(`itemOf({name:'Amlodipine',dose:'10 mg'})`), null) });
ok('reserved record numbers are used first', () => { ev(`IDS.p.push('P-0500')`); assert.strictEqual(ev(`nid('p')`), 'P-0500'); assert.strictEqual(ev(`nid('p')`), 'P-0003') });
ok('long tables show 200 rows and a Show all button', () => { const h = ev(`tbl(['A'],Array.from({length:250},()=>({c:['x']})))`); assert(h.includes('Showing 200 of 250')); assert.strictEqual((h.match(/<tr[ >]/g) || []).length, 202) });
ok('a failed save shows the red bar and retry', () => { ev(`SYNCERR='boom';syncBar()`); assert(w.document.getElementById('sync').textContent.includes('boom')); ev(`SYNCERR='';syncBar()`); assert.strictEqual(w.document.getElementById('sync'), null) });
ok('table cells carry labels for the phone card layout', () => assert(ev(`tbl(['Name'],[{c:['x']}])`).includes('data-l="Name"')));
console.log(`\n${n} checks passed` + (process.exitCode ? ', some FAILED' : ''));
