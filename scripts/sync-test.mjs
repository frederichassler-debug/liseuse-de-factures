// Vérifie la fusion des données partagées entre deux ordinateurs (node scripts/sync-test.mjs).
import { Table, newer } from '../src/sync.js';

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK ' : 'ÉCHEC'} ${msg}`); if (!cond) fails++; };

// Le Mac et le PC modifient la même collection en même temps, chacun de son côté.
const mac = new Table('mac');
const pc = new Table('pc');
mac.set('c:impots', { name: 'Impôts' }, 1000);
pc.merge(mac.toJSON());
mac.set('m:impots|ic:Factures/a.pdf#1', { page: 1 }, 2000);
pc.set('m:impots|ic:Factures/b.pdf#2', { page: 2 }, 2000);
pc.set('c:impots', { name: 'Impôts 2025' }, 2500);
const a = new Table('x'); a.merge(mac.toJSON()); a.merge(pc.toJSON());
const b = new Table('y'); b.merge(pc.toJSON()); b.merge(mac.toJSON());
ok(a.get('m:impots|ic:Factures/a.pdf#1') && a.get('m:impots|ic:Factures/b.pdf#2'), 'les pages ajoutées des deux côtés sont toutes gardées');
ok(a.get('c:impots').name === 'Impôts 2025', 'le dernier renommage l\u2019emporte');
ok(JSON.stringify([...a.list()].sort()) === JSON.stringify([...b.list()].sort()), 'même résultat quel que soit l\u2019ordre de fusion');

// Suppression sur un ordinateur, propagée à l'autre.
mac.merge(pc.toJSON());
mac.delete('m:impots|ic:Factures/b.pdf#2', 3000);
pc.merge(mac.toJSON());
ok(pc.get('m:impots|ic:Factures/b.pdf#2') === undefined, 'une page retirée sur le Mac disparaît aussi sur le PC');

// Horloge du PC en retard : un geste fait APRÈS avoir reçu les changements l'emporte quand même.
const late = new Table('pc');
late.merge(mac.toJSON());
late.set('m:impots|ic:Factures/b.pdf#2', { page: 2 }, 10); // horloge très en retard
mac.merge(late.toJSON());
ok(!!mac.get('m:impots|ic:Factures/b.pdf#2'), 'horloge en retard : le dernier geste gagne');

// Égalité d'horodatage départagée par l'appareil, de la même façon partout.
ok(newer({ t: 5, d: 'b' }, { t: 5, d: 'a' }) && !newer({ t: 5, d: 'a' }, { t: 5, d: 'b' }), 'égalité départagée');

// Les suppressions très anciennes sont oubliées.
const old = new Table('z');
old.set('k', 1, 1000); old.delete('k', 2000); old.prune(2000 + 200 * 86400000);
ok(!old.entries.has('k'), 'suppressions anciennes oubliées');

if (fails) process.exit(1);
