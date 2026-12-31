// Termine une version : quand les paquets Windows et Mac sont tous les deux
// dans la Release brouillon, écrit latest.json (lu par la Liseuse pour se
// mettre à jour) dans le dossier donné.
// Usage : node scripts/publier.mjs <dossier des fichiers .sig> <version> <dépôt> <noms des fichiers, un par argument>
import fs from 'node:fs';
import path from 'node:path';

const [dir, version, repo, ...names] = process.argv.slice(2);
const find = (end) => names.find((n) => n.endsWith(end));
const need = { windows: '-setup.exe', mac: '.app.tar.gz', dmg: '.dmg' };
const missing = Object.entries(need).filter(([, end]) => !find(end)).map(([k]) => k);
if (missing.length) {
  console.log(`Version ${version} incomplète, pas encore publiée. Manque : ${missing.join(', ')}`);
  process.exit(0);
}
const entry = (end) => {
  const name = find(end);
  if (!name.includes(version)) throw new Error(`${name} n'est pas de la version ${version}`);
  const signature = fs.readFileSync(path.join(dir, `${name}.sig`), 'utf8').trim();
  if (!signature) throw new Error(`Signature vide pour ${name}`);
  return { signature, url: `https://github.com/${repo}/releases/download/v${version}/${name}` };
};
const mac = entry(need.mac);
const latest = {
  version,
  pub_date: new Date().toISOString(),
  platforms: { 'windows-x86_64': entry(need.windows), 'darwin-aarch64': mac, 'darwin-x86_64': mac },
};
fs.writeFileSync(path.join(dir, 'latest.json'), JSON.stringify(latest, null, 2));
console.log(`latest.json prêt pour la version ${version}`);
