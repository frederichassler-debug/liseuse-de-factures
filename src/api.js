// Accès au système : dans l'application, on passe par Tauri ;
// dans un simple navigateur (mode essai), par un petit serveur de démonstration.

const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

let tauri = null;
async function t() {
  if (!tauri) {
    const core = await import('@tauri-apps/api/core');
    const dialog = await import('@tauri-apps/plugin-dialog');
    const win = await import('@tauri-apps/api/window');
    tauri = { invoke: core.invoke, open: dialog.open, win: win.getCurrentWindow() };
  }
  return tauri;
}

async function mock(path, params) {
  const q = new URLSearchParams(params).toString();
  const r = await fetch(`/__mock/${path}?${q}`);
  if (!r.ok) throw new Error(await r.text());
  return r;
}

const mockUpdate = () => JSON.parse(localStorage.getItem('mockUpdate') || '{}');

export const api = {
  isTauri,

  async pickFolders() {
    if (isTauri) {
      const { open } = await t();
      const res = await open({ directory: true, multiple: true, title: 'Choisir un ou plusieurs dossiers' });
      if (!res) return [];
      return Array.isArray(res) ? res : [res];
    }
    const r = await mock('pick', {});
    return r.json();
  },

  async startupFolder() {
    if (isTauri) return (await t()).invoke('startup_folder');
    return null;
  },

  async scanTree(root) {
    if (isTauri) return (await t()).invoke('scan_tree', { root });
    return (await mock('tree', { root })).json();
  },

  async listPdfs(dir, recursive) {
    if (isTauri) return (await t()).invoke('list_pdfs', { dir, recursive });
    return (await mock('list', { dir, recursive })).json();
  },

  /** Contenu du PDF, sous forme d'octets. */
  async readPdf(path) {
    if (isTauri) {
      const buf = await (await t()).invoke('read_pdf', { path });
      return new Uint8Array(buf);
    }
    return new Uint8Array(await (await mock('file', { path })).arrayBuffer());
  },

  async openFile(path) {
    if (isTauri) return (await t()).invoke('open_file', { path });
    console.info('Ouvrir', path);
  },

  async revealFile(path) {
    if (isTauri) return (await t()).invoke('reveal_file', { path });
    console.info('Afficher dans le dossier', path);
  },

  /** Ouvre la fenêtre d'impression du système (imprimante, nombre de copies, PDF…). */
  async print() {
    if (isTauri) return (await t()).invoke('print_window');
    window.print();
  },

  // ----- Données partagées (cœurs, collections, post-it, notes, à traiter) -----

  /** Racine d'iCloud Drive détectée, dossier de repli local et nom de l'ordinateur. */
  async syncDefaults() {
    if (isTauri) return (await t()).invoke('sync_defaults');
    return (await mock('defaults', {})).json();
  },

  /** Contenu des fichiers de tous les appareils (textes JSON). */
  async syncRead(dir) {
    if (isTauri) return (await t()).invoke('sync_read', { dir });
    const all = JSON.parse(localStorage.getItem('mockSync') || '{}');
    return Object.entries(all).filter(([k]) => k.startsWith(dir + '|')).map(([, v]) => v);
  },

  /** Écrit le fichier de cet appareil. */
  async syncWrite(dir, device, content) {
    if (isTauri) return (await t()).invoke('sync_write', { dir, device, content });
    const all = JSON.parse(localStorage.getItem('mockSync') || '{}');
    all[`${dir}|${device}`] = content;
    localStorage.setItem('mockSync', JSON.stringify(all));
  },

  async fingerprint(path) {
    if (isTauri) return (await t()).invoke('file_fingerprint', { path });
    return null;
  },

  /** Cherche où sont passés des PDF marqués qui ont été déplacés ou renommés. */
  async relinkFiles(search, wanted) {
    if (isTauri) return (await t()).invoke('relink_files', { search, wanted });
    return (await mock('relink', { q: JSON.stringify({ search, wanted }) })).json();
  },

  /** Choisit un seul dossier (par exemple le dossier iCloud Drive). */
  async pickFolder(title) {
    if (isTauri) {
      const { open } = await t();
      const res = await open({ directory: true, multiple: false, title });
      return Array.isArray(res) ? res[0] : res;
    }
    return null;
  },

  // ----- Mises à jour automatiques (src/updates.js, src-tauri/src/maj.rs) -----

  /** Version en cours, version précédente disponible et version remplacée au démarrage. */
  async updateInfo() {
    if (isTauri) return (await t()).invoke('update_info');
    return { version: 'essai', previous: null, updated_from: null, ...mockUpdate().info };
  },

  /** Cherche, télécharge et prépare une version plus récente : son numéro, ou null. */
  async updateCheck(asked, dataDir) {
    if (isTauri) return (await t()).invoke('update_check', { asked, dataDir });
    const m = mockUpdate();
    if (m.error) throw new Error(m.error);
    return m.ready || null;
  },

  async updateRestart() {
    if (isTauri) return (await t()).invoke('update_restart');
    window.__mockCalls = [...(window.__mockCalls || []), 'restart'];
  },

  async updateRollback(dataDir) {
    if (isTauri) return (await t()).invoke('update_rollback', { dataDir });
    window.__mockCalls = [...(window.__mockCalls || []), 'rollback'];
  },

  /** Appelle fn juste avant la fermeture de la fenêtre (fn peut être asynchrone). */
  async onClose(fn) {
    if (isTauri) {
      const { win } = await t();
      await win.onCloseRequested(async () => { try { await Promise.race([fn(), new Promise((r) => setTimeout(r, 1500))]); } catch { /* on ferme quand même */ }
        // Sous Windows, installe la nouvelle version si elle est prête.
        try { await tauri.invoke('update_on_close'); } catch { /* ce sera pour la prochaine fois */ }
      });
      return;
    }
    window.addEventListener('pagehide', () => { fn(); });
  },

  async toggleFullscreen() {
    if (isTauri) {
      const { win } = await t();
      await win.setFullscreen(!(await win.isFullscreen()));
      return;
    }
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  },
};
