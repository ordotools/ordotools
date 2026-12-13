/* ---------- saving ----------
   The plan lives in data/state.json. Served by web/server/server.py, Save writes that
   file for everyone (editors only); opened any other way, Save downloads it so it can
   be committed by hand. Fields starting with _ are working values and are not saved. */
function cleanState(){ return JSON.parse(JSON.stringify(S, (k, v) => k.charAt(0) === '_' ? undefined : v)); }
async function save(){
  if (!saver || ui.saving) return;
  ui.saving = true; render();
  const d = new Date();
  const stamp = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  S.history.push({ at: stamp, text: dirty.slice(0, 6).join('; ') + (dirty.length > 6 ? '; and ' + (dirty.length - 6) + ' more' : '') });
  if (S.history.length > 40) S.history = S.history.slice(-40);
  try {
    const clean = cleanState();
    if (saver.server) await saver.state.save('dashboard', clean);
    else await saver.downloads.save({ filename: 'state.json', data: new Blob([JSON.stringify(clean) + '\n'], { type: 'application/json' }) });
    dirty = []; ui.saving = false; ui.saveMsg = saver.server ? '' : 'Downloaded: replace web/dashboard/data/state.json with it and commit'; render();
  }
  catch (err) {
    S.history.pop(); ui.saving = false;
    const c = err && err.code;
    ui.saveMsg = (c === 'not_writer' || c === 'not_signed_in') ? 'You can view this plan but not save it' : 'Save failed (' + ((err && (err.message || c)) || 'unknown error') + '); try again';
    if (c === 'not_writer') saver.canEdit = false;
    render();
  }
}

window.addEventListener('hashchange', () => { const id = (location.hash || '').slice(1); if (TABS.some(t => t[0] === id)) setTab(id); });
render();
(async () => {
  try {
    const server = (await ordo.mode()) === 'server';
    const [state, downloads, user] = await Promise.all([ordo.use('state'), ordo.use('downloads'), ordo.use('user')]);
    let canEdit = true; if (server) { try { canEdit = await user.canEdit(); } catch (e) {} }
    saver = { server, state, downloads, canEdit };
  } catch (e) { saver = null; }
  render();
})();
