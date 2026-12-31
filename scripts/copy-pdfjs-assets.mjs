// Copie les polices, tables de caractères et modules wasm de pdf.js dans public/,
// pour que l'application les embarque et fonctionne hors ligne.
import fs from 'node:fs';
const src = 'node_modules/pdfjs-dist';
for (const d of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  if (fs.existsSync(`${src}/${d}`)) fs.cpSync(`${src}/${d}`, `public/pdfjs/${d}`, { recursive: true });
}
console.log('Ressources pdf.js copiées dans public/pdfjs');
