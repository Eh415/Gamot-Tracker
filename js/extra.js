/* Reserved record numbers, fresh stock check before dispensing, account management, backup. */
const IDS = { p: [], m: [], t: [], i: [] };
async function wantId(k) { try { if (IDS[k].length) return; const { data, error } = await SB.rpc('next_id', { kind: k }); if (error) throw error; if (data) IDS[k].push(data) } catch (e) { console.warn('Could not reserve a number:', e.message || e) } }

/* Reload stock balances just before checking them, so two people never work from old counts. */
async function refreshStock() {
 try {
  await Q; if (SYNCERR) return;
  const { data, error } = await SB.from('stock_balance').select('*'); if (error) throw error;
  db.bal = data.map(b => ({ iid: b.item_id, batch: b.batch_no || '', exp: b.expiry || '', qty: b.on_hand }));
  for (const v of db.moves) delete v._s; _sx = null;
 } catch (e) { console.warn('Stock refresh failed:', e.message || e) }
}
async function dispSave(mid) { if (window._dsb) return; window._dsb = 1; try { await refreshStock(); dispSave2(mid) } finally { window._dsb = 0 } }

/* Accounts are created by a Supabase Edge Function (admin-users) that holds the service key on the server. */
const ADMIN_FN = 'smooth-task'; /* the function's slug in Supabase > Edge Functions (its URL ends /functions/v1/smooth-task) */
async function adminCall(body) {
 const { data, error } = await SB.functions.invoke(ADMIN_FN, { body });
 if (error) { let m = error.message; try { const j = await error.context.json(); if (j.error) m = j.error } catch (e) {} throw new Error(m) }
 if (data && data.error) throw new Error(data.error);
 return data;
}
const pwIn = id => `<span class="pwbox"><input id="${id}" type="password" autocomplete="new-password"><button type="button" class="pwt" onclick="pwTog(this)" aria-label="Show password" aria-pressed="false">Show</button></span>`;
function userForm() {
 modal(`<h2>Add user</h2><div class="f"><label>Full name *<input id="un"></label><label>Username * (letters, numbers, . _ -)<input id="uu" autocapitalize="none" autocomplete="off"></label><label>Role<select id="ur"><option value="staff">Pharmacy staff</option><option value="assistant">Assistant (dispensing only)</option><option value="admin">Administrator</option></select></label><label>Temporary password * (8+ characters)${pwIn('up')}</label></div><p class="mu" style="font-size:13px">Tell the person to change it after first sign-in using Change password.</p><div class="row"><button id="ub" onclick="userSave()">Create account</button><button class="o" onclick="closeM()">Cancel</button></div>`);
}
async function userSave() {
 const v = k => $('#' + k).value.trim(), b = { action: 'create', name: v('un'), username: v('uu').toLowerCase(), role: v('ur'), password: $('#up').value };
 if (!b.name || !b.username || !b.password) { toast('Name, username and password are required.'); return }
 if (b.password.length < 8) { toast('The password must be at least 8 characters.'); return }
 if (db.users.some(u => u.username === b.username)) { toast('That username is already taken.'); return }
 $('#ub').disabled = true;
 try { const r = await adminCall(b); db.users.push({ id: r.id, name: b.name, username: b.username, role: b.role, active: true }); log('User created', '', '', '', b.username + ' (' + b.role + ')'); save(); closeM(); draw(); toast('Account created. Share the temporary password privately.') }
 catch (e) { $('#ub').disabled = false; toast('Could not create the account: ' + e.message) }
}
function userPw(id) {
 const u = db.users.find(x => x.id === id);
 modal(`<h2>Reset password</h2><p class="mu">${esc(u.name)} (${esc(u.username)})</p><label>New temporary password * (8+ characters)${pwIn('rp')}</label><div class="row" style="margin-top:14px"><button id="rb2" onclick="userPwSave('${id}')">Reset password</button><button class="o" onclick="closeM()">Cancel</button></div>`);
}
async function userPwSave(id) {
 const u = db.users.find(x => x.id === id), p = $('#rp').value;
 if (p.length < 8) { toast('The password must be at least 8 characters.'); return }
 $('#rb2').disabled = true;
 try { await adminCall({ action: 'reset', username: u.username, password: p }); log('Password reset', '', '', '', u.username); save(); closeM(); toast('Password reset. Share it privately.') }
 catch (e) { $('#rb2').disabled = false; toast('Could not reset the password: ' + e.message) }
}

/* Full data export (administrators). Patient and prescription photos are files in Supabase storage and are not included. */
async function backupDl() {
 if (!me || me.role !== 'admin') return;
 toast('Preparing the backup. This can take a minute…');
 try {
  const o = { exported_at: new Date().toISOString(), exported_by: me.username, tables: {} };
  for (const t of ['patients', 'meds', 'disp', 'stock_items', 'stock_moves', 'profiles', 'audit']) o.tables[t] = await fetchAll(t);
  const l = await SB.from('lists').select('*'); if (l.error) throw l.error; o.tables.lists = l.data;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' }));
  a.download = 'fchmci-backup-' + T() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4);
  log('Backup downloaded'); save(); toast('Backup downloaded. It contains patient records: store it securely.');
 } catch (e) { toast('Backup failed: ' + (e.message || e)) }
}
