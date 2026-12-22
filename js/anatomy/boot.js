/* Loads the anatomy scene when it is about to be needed: the models are built while a quiet scene is on screen. */
const section = document.getElementById('anatomy');
let active = false, loading = null;
const world = () => new Promise((ok, no) => { if (document.body.classList.contains('no-webgl')) return no(new Error('no WebGL')); if (window.FEISAR_WORLD) return ok(window.FEISAR_WORLD); addEventListener('feisar:model-ready', () => window.FEISAR_WORLD ? ok(window.FEISAR_WORLD) : no(new Error('craft model missing')), { once: true }); });
// a new version of the site replaces these files: a page opened before it asks for ones that are gone. One reload, once, gets the new set
const stale = e => { console.warn('anatomy:', e.message); let first = false; try { first = !sessionStorage.getItem('feisar:stale'); sessionStorage.setItem('feisar:stale', 1); } catch { /* storage closed: no reload */ }
  if (first && active && navigator.onLine) return location.reload(); loading = null; if (active) section.classList.add('no-3d'); };
const load = () => loading ??= Promise.all([world().catch(e => { console.warn('anatomy:', e.message); return null; }), import('./index.js')]).then(([w, { Anatomy }]) => { const a = window.FEISAR_ANATOMY = new Anatomy(section, w); if (w) return a; a.active = active; return a.flatten(); }).then(a => { try { sessionStorage.removeItem('feisar:stale'); } catch { /* fine */ } return a; }, stale);
const enter = below => { active = true; load().then(a => { if (active) a?.enter(below); }); }, order = [...document.querySelectorAll('.scene')];
section.addEventListener('scene:enter', e => enter((e.detail?.from ?? -1) > order.indexOf(section)));
if (section.classList.contains('is-active')) enter(false);      // the page opened on this scene before this file had loaded
section.addEventListener('scene:leave', () => { active = false; window.FEISAR_ANATOMY?.leave(); });
for (const id of ['federation', 'fleet', 'spec', 'pilots']) document.getElementById(id)?.addEventListener('scene:enter', () => setTimeout(() => load().then(a => a?.prepare()), 1400));
// fetch the files early, while the first scene is still on screen: they are small, and a later deployment cannot take them away
addEventListener('feisar:start', () => setTimeout(() => import('./index.js').catch(() => {}), 5000), { once: true });
