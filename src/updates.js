// Mises à jour automatiques : recherche au démarrage puis plusieurs fois par
// jour, message quand une version est prête, et retour à la version précédente.
// Le téléchargement, la vérification et l'installation sont faits par l'appli
// (src-tauri/src/maj.rs).
import { api } from './api.js';
import { shared } from './shared.js';

const FIRST_MS = 5000;
const EVERY_MS = 4 * 3600 * 1000;

export async function initUpdates({ $, toast }) {
  const box = $('update-box');
  if (!box || !api.updateInfo) return; // version sans mise à jour intégrée
  let info;
  try { info = await api.updateInfo(); } catch { return; }
  box.hidden = false;
  const text = $('update-info');
  const check = $('update-check');
  const restart = $('update-restart');
  const back = $('update-back');
  let ready = null;
  let busy = false;

  const say = (msg) => { text.textContent = `Version ${info.version}${msg ? ` · ${msg}` : ''}`; };
  const buttons = () => {
    check.hidden = !!ready;
    restart.hidden = !ready;
    back.hidden = !info.previous;
    if (info.previous) back.textContent = `Revenir à la version ${info.previous}`;
    for (const b of [check, restart, back]) b.disabled = busy;
  };
  const during = async (fn) => {
    if (busy) return;
    busy = true; buttons();
    try { await fn(); } finally { busy = false; buttons(); }
  };

  const doRestart = () => during(async () => {
    say('redémarrage…');
    try { await shared.push(); await api.updateRestart(); } catch (e) {
      say('');
      toast(`Mise à jour impossible : ${e?.message || e}`, 7000);
    }
  });

  const look = (asked) => during(async () => {
    if (asked) say('recherche en cours…');
    try {
      const found = await api.updateCheck(asked, shared.info.dataDir);
      if (found && found !== ready) {
        toast(`La version ${found} est prête. Elle sera utilisée au prochain démarrage.`, 15000, { label: 'Redémarrer', fn: doRestart });
      }
      ready = found;
      say(found ? `version ${found} prête, utilisée au prochain démarrage` : 'à jour');
    } catch (e) {
      // Sans connexion par exemple : on réessaiera plus tard, sans déranger.
      if (asked) { say('recherche impossible'); toast(`Recherche de mise à jour impossible : ${e?.message || e}`, 7000); }
    }
  });

  check.onclick = () => look(true);
  restart.onclick = doRestart;
  let armT;
  const disarm = () => { delete back.dataset.armed; buttons(); };
  back.onclick = () => {
    clearTimeout(armT);
    if (!back.dataset.armed) {
      back.dataset.armed = '1';
      back.textContent = `Confirmer : revenir à la ${info.previous}`;
      armT = setTimeout(disarm, 5000);
      return;
    }
    disarm();
    during(async () => {
      say(`retour à la version ${info.previous}…`);
      try { await shared.push(); await api.updateRollback(shared.info.dataDir); } catch (e) {
        say('');
        toast(`Retour impossible : ${e?.message || e}`, 7000);
      }
    });
  };

  say('');
  buttons();
  if (info.updated_from) toast(`La Liseuse est passée de la version ${info.updated_from} à la version ${info.version}.`, 7000);
  setTimeout(() => look(false), FIRST_MS);
  setInterval(() => look(false), EVERY_MS);
}
