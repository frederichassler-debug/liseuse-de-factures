import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

// Serveur de démonstration pour essayer l'interface dans un navigateur,
// sans l'application : il expose le dossier d'exemple (MOCK_ROOT).
function mockBackend() {
  const root = path.resolve(process.env.MOCK_ROOT || 'sample');
  const isPdf = (n) => n.toLowerCase().endsWith('.pdf') && !n.startsWith('.');
  const tree = (dir) => {
    const node = { name: path.basename(dir), path: dir, pdf_count: 0, total_pdf_count: 0, children: [] };
    const ents = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    for (const e of ents) {
      if (e.name.startsWith('.')) continue;
      if (e.isDirectory()) node.children.push(tree(path.join(dir, e.name)));
      else if (isPdf(e.name)) node.pdf_count++;
    }
    node.total_pdf_count = node.pdf_count + node.children.reduce((s, c) => s + c.total_pdf_count, 0);
    return node;
  };
  const list = (dir, rec, out = []) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (rec) list(p, rec, out); }
      else if (isPdf(e.name)) {
        const st = fs.statSync(p);
        out.push({ path: p, name: e.name, dir, mtime: st.mtimeMs, size: st.size, cloud: false });
      }
    }
    return out;
  };
  const inside = (p) => path.resolve(p).startsWith(root);
  return {
    name: 'mock-backend',
    configureServer(server) {
      server.middlewares.use('/__mock', (req, res) => {
        const url = new URL(req.url, 'http://x');
        const q = Object.fromEntries(url.searchParams);
        try {
          if (url.pathname === '/pick') return res.end(JSON.stringify([root]));
          if (url.pathname === '/defaults') return res.end(JSON.stringify({ icloud_root: path.dirname(root), local_dir: '/local', device_name: 'Navigateur' }));
          if (url.pathname === '/relink') {
            // Version simplifiée pour les essais : même nom et même taille, un seul candidat.
            const { search, wanted } = JSON.parse(q.q);
            const all = search.filter((d) => fs.existsSync(d)).flatMap((d) => list(d, true));
            const out = [];
            for (const w of wanted) {
              if (fs.existsSync(w.path)) continue;
              const m = all.filter((f) => f.name.toLowerCase() === w.name.toLowerCase() && f.size === w.size);
              if (m.length === 1) out.push({ id: w.id, path: m[0].path, name: m[0].name });
            }
            return res.end(JSON.stringify(out));
          }
          if (!inside(q.root || q.dir || q.path)) throw new Error('hors du dossier d\'exemple');
          if (url.pathname === '/tree') return res.end(JSON.stringify(tree(q.root)));
          if (url.pathname === '/list') return res.end(JSON.stringify(list(q.dir, q.recursive === 'true')));
          if (url.pathname === '/file') { res.setHeader('Content-Type', 'application/pdf'); return res.end(fs.readFileSync(q.path)); }
          res.statusCode = 404; res.end('inconnu');
        } catch (e) { res.statusCode = 500; res.end(String(e.message)); }
      });
    },
  };
}

export default defineConfig({
  plugins: [mockBackend()],
  clearScreen: false,
  server: { port: 5173, strictPort: true, watch: { ignored: ['**/src-tauri/**', '**/sample/**'] } },
  build: { target: ['es2021', 'safari15'], chunkSizeWarningLimit: 3000 },
});
