// Vérification automatique de l'interface dans Chromium (mode essai avec le dossier « sample »).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] || 'shots';
const fs = await import('node:fs');
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const ok = (cond, msg) => { console.log(`${cond ? 'OK ' : 'ÉCHEC'} ${msg}`); if (!cond) process.exitCode = 1; };
const wait = (ms) => page.waitForTimeout(ms);

await page.goto('http://localhost:5173/');
await page.evaluate(() => localStorage.clear());
await page.reload();
await wait(500);
ok(await page.locator('#first-pick').isVisible(), 'écran d\'accueil avec « Choisir un dossier »');
await page.screenshot({ path: `${out}/0-accueil.png` });

await page.click('#first-pick');
await wait(300);
ok(await page.locator('#pick-hint').isVisible(), 'rappel avant la fenêtre de choix du dossier');
await page.click('#pick-hint-go');
await wait(800);
ok(/16 PDF trouvés, sous-dossiers compris/.test(await page.textContent('#toast')), `nombre de PDF annoncé (${(await page.textContent('#toast')).trim()})`);
ok((await page.locator('#tree .row').count()) >= 3, 'arborescence affichée');

await page.locator('#tree .row', { hasText: 'Factures' }).first().click();
await wait(400);
ok(await page.locator('#empty').isVisible(), 'dossier sans PDF direct : message affiché');
await page.check('#recursive');
await wait(1500);
const pos = await page.textContent('#pos');
ok(/\/ \d+/.test(pos), `livre continu de tous les sous-dossiers (${pos.trim()})`);
await page.screenshot({ path: `${out}/1-factures-2pages.png` });

await page.click('[data-mode="1"]');
await wait(600);
ok((await page.locator('#spread .cell').count()) === 1, 'mode 1 page');
await page.keyboard.press('ArrowRight');
await wait(600);
ok((await page.textContent('#pos')).startsWith('2 /'), 'flèche droite : page suivante');
await page.keyboard.press(']');
await wait(600);
ok(!(await page.textContent('#pos')).startsWith('2 /'), 'touche ] : document suivant');
await page.screenshot({ path: `${out}/2-une-page.png` });

await page.click('[data-mode="4"]');
await wait(900);
ok((await page.locator('#spread .cell canvas').count()) === 4, 'mode 4 pages : 4 pages dessinées');
await page.screenshot({ path: `${out}/3-quatre-pages.png` });

await page.selectOption('#sort', 'name-asc');
await wait(1200);
const first = await page.locator('.cell-head .doc-name').first().textContent();
ok(first.length > 0, `tri par nom (premier affiché : ${first})`);

for (const n of ['2025', 'Pro']) { const r = page.locator('#tree .row', { hasText: new RegExp('^.' + n) }).first(); if (!(await page.locator('#tree .row', { hasText: 'EDF' }).count())) await r.locator('.caret').click(); }
await page.locator('#tree .row', { hasText: 'EDF' }).click();
await wait(1200);
const crumbs = await page.locator('#crumbs .crumb').allTextContents();
ok(crumbs.join(' › ') === 'sample › Factures › 2025 › Pro › EDF', `fil d'Ariane : ${crumbs.join(' › ')}`);
await page.click('[data-mode="2"]');
await page.click('#menu-btn');
await page.check('#opt-dark');
await page.keyboard.press('Escape');
await wait(900);
await page.screenshot({ path: `${out}/4-edf-sombre.png` });

// Position mémorisée
await page.keyboard.press('ArrowRight');
await wait(500);
const before = await page.textContent('#pos');
await page.reload();
await wait(1500);
ok((await page.textContent('#pos')) === before, `position retrouvée après relance (${before.trim()})`);

// ---------- Étape 2 : cœurs, collections, post-it, à traiter, notes ----------
await page.click('[data-mode="1"]');
await wait(500);
await page.keyboard.press('h');
await wait(400);
ok(await page.locator('#heart-menu').isVisible(), 'H : menu des collections ouvert');
ok((await page.locator('.cell-head .mk.heart').count()) === 1, 'cœur affiché sur la page (collection « Favoris » créée)');
await page.fill('#heart-new-name', 'Impôts');
await page.press('#heart-new-name', 'Enter');
await wait(300);
ok((await page.locator('#heart-list input:checked').count()) === 2, 'page rangée dans deux collections');
await page.screenshot({ path: `${out}/5-coeur.png` });
await page.keyboard.press('Escape');
await page.locator('#stage').focus();
await page.keyboard.press('j');
await wait(300);
ok((await page.locator('.postit-flag').count()) === 1, 'J : post-it collé');
await page.keyboard.press('ArrowRight');
await wait(500);
await page.keyboard.press('j');
await wait(300);
await page.keyboard.press('t');
await wait(300);
ok(await page.locator('#todo-menu').isVisible(), 'T : menu « À traiter » ouvert');
await page.locator('#todo-actions button', { hasText: 'Payer' }).click();
await page.fill('#todo-due', '2020-01-15');
await page.dispatchEvent('#todo-due', 'change');
await wait(300);
ok((await page.locator('.cell-head .mk.todo.late').count()) === 1, 'page à payer, en retard');
await page.screenshot({ path: `${out}/6-a-traiter.png` });
await page.click('#todo-ok');
await page.locator('#stage').focus();
await page.keyboard.press('n');
await wait(500);
await page.fill('#np-text', 'Payé le 12/01 par virement');
await page.click('#np-pin');
const cv = page.locator('.page-box canvas').first();
const bb = await cv.boundingBox();
await page.mouse.click(bb.x + bb.width * 0.7, bb.y + bb.height * 0.3);
await wait(400);
ok((await page.locator('.page-box .pin').count()) === 1, 'note épinglée posée sur la page');
await page.locator('#np-pins input').first().fill('Montant contesté');
await wait(900);
await page.screenshot({ path: `${out}/7-note.png` });
const side = await page.locator('#marks').innerText();
ok(/Post-it\s*2/.test(side) && /À traiter\s*1/.test(side), `panneau des repères (${side.replace(/\s+/g, ' ').trim()})`);
await page.locator('#marks .row', { hasText: 'Post-it' }).click();
await wait(900);
ok((await page.locator('#spread .cell canvas').count()) === 2, 'post-it : les 2 pages côte à côte');
await page.screenshot({ path: `${out}/8-post-it.png` });
await page.locator('#marks .row', { hasText: 'Impôts' }).click();
await wait(900);
ok((await page.textContent('#pos')).startsWith('1 / 1'), 'collection « Impôts » : 1 page');
await page.locator('#marks .row', { hasText: 'À traiter' }).click();
await wait(900);
ok((await page.locator('#marks .count.alert').count()) === 1, 'bac « À traiter » : compteur rouge (en retard)');
await page.locator('#crumbs button', { hasText: 'Ouvrir dans son dossier' }).click();
await wait(1200);
ok((await page.locator('#crumbs .crumb').last().textContent()) === 'EDF', 'retour à la source : dossier d\u2019origine ouvert');
// Données retrouvées après relance.
await page.reload();
await wait(1500);
ok(/Post-it\s*2/.test(await page.locator('#marks').innerText()), 'repères retrouvés après relance');
// Un autre ordinateur ajoute une collection : elle apparaît ici.
await page.evaluate(() => {
  const all = JSON.parse(localStorage.getItem('mockSync'));
  const key = Object.keys(all)[0];
  const dir = key.split('|')[0];
  all[`${dir}|pc-autre`] = JSON.stringify({ app: 'liseuse-factures', format: 1, device: 'pc-autre', deviceName: 'PC du bureau', heartbeat: Date.now(), closed: false,
    entries: { 'c:garanties': { v: { name: 'Garanties', color: '#3c9a5f', created: Date.now() }, t: Date.now(), d: 'pc-autre' } } });
  localStorage.setItem('mockSync', JSON.stringify(all));
  window.dispatchEvent(new Event('focus'));
});
await wait(800);
ok((await page.locator('#marks .row', { hasText: 'Garanties' }).count()) === 1, 'collection créée sur un autre ordinateur reçue');
await page.click('#menu-btn');
await wait(200);
ok(/PC du bureau/.test(await page.textContent('#sync-info')), 'réglages : l\u2019autre ordinateur est listé');
await page.screenshot({ path: `${out}/9-reglages.png` });
await page.keyboard.press('Escape');

// ---------- Zoom et loupe ----------
await page.locator('#stage').focus();
await page.keyboard.press('1');
await wait(700);
const box = page.locator('.page-box canvas').first();
const edges = () => page.evaluate(() => {
  const w = document.querySelector('.page-wrap'), b = w.querySelector('.page-box');
  const keep = [w.scrollLeft, w.scrollTop];
  w.scrollTo(0, 0);
  const a = w.getBoundingClientRect(), c = b.getBoundingClientRect();
  const start = c.left >= a.left && c.top >= a.top;
  w.scrollTo(1e6, 1e6);
  const d = b.getBoundingClientRect();
  const end = d.right <= a.right + 1 && d.bottom <= a.bottom + 1;
  w.scrollTo(...keep);
  return start && end;
});
const z0 = await box.boundingBox();
const pt = { x: z0.x + z0.width * 0.45, y: z0.y + z0.height * 0.25 };
await page.mouse.dblclick(pt.x, pt.y);
await wait(700);
let z1 = await box.boundingBox();
ok(Math.abs(z1.width / z0.width - 2.5) < 0.02, 'double-clic : page agrandie 2,5 fois');
ok(Math.abs((pt.x - z1.x) / z1.width - 0.45) < 0.01 && Math.abs((pt.y - z1.y) / z1.height - 0.25) < 0.01, 'double-clic : l\u2019endroit visé reste sous la souris');
ok(await edges(), 'page agrandie : les quatre bords restent accessibles');
ok(await box.evaluate((c) => Math.abs(c.width - c.clientWidth * devicePixelRatio) < 3), 'page agrandie redessinée nettement');
await page.screenshot({ path: `${out}/10-double-clic.png` });
const posZ = await page.textContent('#pos');
await page.mouse.wheel(200, 0);
await wait(400);
ok((await page.textContent('#pos')) === posZ, 'page agrandie : le glissement horizontal ne tourne pas la page');
await page.mouse.dblclick(pt.x, pt.y);
await wait(500);
ok(Math.abs((await box.boundingBox()).width - z0.width) < 2, 'second double-clic : taille normale');
await page.evaluate(([x, y]) => {
  const t = document.querySelector('.page-box canvas');
  for (const [type, scale] of [['gesturestart', 1], ['gesturechange', 1.5], ['gesturechange', 2], ['gestureend', 2]]) {
    const ev = new Event(type, { bubbles: true, cancelable: true });
    t.dispatchEvent(Object.assign(ev, { scale, clientX: x, clientY: y }));
  }
}, [pt.x, pt.y]);
await wait(500);
ok(Math.abs((await box.boundingBox()).width / z0.width - 2) < 0.02, 'pincement Mac (simulé) : zoom 2 fois');
await page.keyboard.press('0');
await page.click('#fit');
await wait(600);
await page.keyboard.press('+');
await wait(500);
ok(await edges(), 'pleine largeur + zoom : les bords restent accessibles');
await page.click('#fit');
await wait(600);
await page.locator('#stage').focus();
await page.keyboard.press('l');
await page.mouse.move(pt.x + 5, pt.y + 5);
await wait(900);
ok(await page.locator('#loupe').isVisible(), 'L : loupe affichée sous la souris');
ok(Math.abs((await box.boundingBox()).width - z0.width) < 2, 'loupe : le zoom de la page ne change pas');
await page.screenshot({ path: `${out}/11-loupe.png` });
await page.mouse.move(5, 5);
ok(!(await page.locator('#loupe').isVisible()), 'loupe cachée hors de la page');
await page.keyboard.press('Escape');
ok(!(await page.locator('#loupe-btn').getAttribute('class')).includes(' on'), 'Échap : loupe rangée');

// ---------- Mises à jour automatiques (simulées) ----------
const restartWith = async (u) => {
  await page.evaluate((v) => localStorage.setItem('mockUpdate', JSON.stringify(v)), u);
  await page.reload();
  await wait(1500);
};
const calls = () => page.evaluate(() => window.__mockCalls || []);
await restartWith({ info: { version: '0.3.1', previous: '0.3.0', updated_from: '0.3.0' }, ready: '0.3.2' });
ok(/passée de la version 0\.3\.0 à la version 0\.3\.1/.test(await page.textContent('#toast')), 'annonce de la mise à jour faite');
await wait(4500);
ok(/version 0\.3\.2 est prête/.test(await page.textContent('#toast')), 'nouvelle version trouvée toute seule');
await page.click('#menu-btn');
ok(await page.locator('#update-restart').isVisible() && !(await page.locator('#update-check').isVisible()), 'réglages : bouton « Redémarrer maintenant »');
await page.screenshot({ path: `${out}/12-mise-a-jour.png` });
await page.click('#update-back');
ok((await calls()).length === 0, 'retour en arrière : confirmation demandée');
await page.click('#update-back');
await wait(400);
ok((await calls()).join() === 'rollback', 'retour en arrière lancé après confirmation');
await page.click('#update-restart');
await wait(400);
ok((await calls()).join() === 'rollback,restart', 'redémarrage lancé');
await restartWith({ info: { version: '0.3.2' }, error: 'pas de connexion' });
await wait(4500);
ok(!(await page.locator('#toast').isVisible()), 'sans connexion : aucun message au démarrage');
await page.click('#menu-btn');
ok(!(await page.locator('#update-back').isVisible()), 'pas de version précédente : pas de bouton de retour');
await page.click('#update-check');
await wait(300);
ok(/pas de connexion/.test(await page.textContent('#toast')), 'recherche demandée : l\'erreur est affichée');

ok(errors.length === 0, `aucune erreur dans la console${errors.length ? ' : ' + errors.join(' | ') : ''}`);
await browser.close();
