// Crée un dossier « sample » de fausses factures pour essayer la liseuse.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || 'sample');
fs.rmSync(root, { recursive: true, force: true });

const files = [
  ['Factures/2024/Perso/Mutuelle', 'Mutuelle Santé Plus', ['2024-03-02', '2024-09-14'], 1],
  ['Factures/2025/Pro/EDF', 'EDF Entreprises', ['2025-01-12', '2025-02-11', '2025-03-13', '2025-04-10'], 2],
  ['Factures/2025/Pro/Orange', 'Orange Pro', ['2025-01-05', '2025-02-05', '2025-03-05'], 1],
  ['Factures/2025/Perso/Garage', 'Garage du Centre', ['2025-06-21'], 3],
  ['Factures/2025/Perso', 'Librairie Martin', ['2025-05-02'], 1],
  ['Comptes bancaires/2025/Banque Populaire', 'Banque Populaire', ['2025-01-31', '2025-02-28', '2025-03-31'], 2],
  ['Comptes bancaires/2025/Crédit Agricole', 'Crédit Agricole', ['2025-01-31', '2025-02-28'], 2],
];

let n = 0;
for (const [dir, vendor, dates, pages] of files) {
  for (const date of dates) {
    n++;
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const amount = (37 + ((n * 53.7) % 400)).toFixed(2).replace('.', ',');
    const [y, m, d] = date.split('-');
    for (let p = 1; p <= pages; p++) {
      const landscape = vendor === 'Garage du Centre' && p === 3;
      const page = landscape ? pdf.addPage([842, 595]) : pdf.addPage([595, 842]);
      const { width, height } = page.getSize();
      page.drawRectangle({ x: 0, y: height - 90, width, height: 90, color: rgb(0.12, 0.31, 0.47) });
      page.drawText(vendor, { x: 40, y: height - 55, size: 24, font: bold, color: rgb(1, 1, 1) });
      page.drawText(dir.startsWith('Comptes') ? 'Relevé de compte' : 'Facture', { x: 40, y: height - 130, size: 20, font: bold });
      page.drawText(`Date : ${d}/${m}/${y}`, { x: 40, y: height - 160, size: 13, font });
      page.drawText(`N° ${y}${m}-${String(n).padStart(4, '0')}`, { x: 40, y: height - 180, size: 13, font });
      for (let i = 0; i < 8; i++) {
        page.drawText(`Ligne ${i + 1} — prestation ou opération`, { x: 40, y: height - 240 - i * 26, size: 12, font });
        page.drawText(`${(10 + i * 7.5).toFixed(2).replace('.', ',')} €`, { x: width - 140, y: height - 240 - i * 26, size: 12, font });
      }
      if (p === pages) page.drawText(`Total TTC : ${amount} €`, { x: width - 260, y: 120, size: 16, font: bold });
      page.drawText(`Page ${p} / ${pages}`, { x: width / 2 - 30, y: 40, size: 10, font, color: rgb(0.4, 0.4, 0.4) });
    }
    const folder = path.join(root, dir);
    fs.mkdirSync(folder, { recursive: true });
    const name = dir.startsWith('Comptes') ? `Relevé ${y}-${m}.pdf` : `${vendor} ${y}-${m}-${d}.pdf`;
    const file = path.join(folder, name);
    fs.writeFileSync(file, await pdf.save());
    const t = new Date(`${date}T10:00:00`);
    fs.utimesSync(file, t, t);
  }
}
console.log(`${n} PDF créés dans ${root}`);
