// Baut aus den Markdown-Dokumenten eines Testfalls eine PDF-Akte (Deckblatt, Inhaltsverzeichnis,
// jedes Dokument auf neuer Seite, Seitenzahlen). Nur für synthetische Testdaten gedacht.
//
// Aufruf:  node werkzeuge/akte-als-pdf.js daten/fall-02-humerus-luxationsfraktur
// Ergebnis: <ordner>/akte-<ordnername>.pdf (und eine .html-Zwischendatei im selben Ordner wird wieder gelöscht)
// Benötigt Google Chrome (wird im Hintergrund zum Drucken als PDF genutzt).

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function inline(s) {
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/„([^“]+)“/g, '„$1“');
}

// Kleiner Markdown-Umwandler: Überschriften, Absätze (Zeilenumbrüche bleiben), Listen, Tabellen, Zitate.
function markdownZuHtml(md) {
  const zeilen = md.replace(/\r/g, '').split('\n');
  const aus = [];
  let i = 0;
  while (i < zeilen.length) {
    const z = zeilen[i];
    let m;
    if (!z.trim()) { i++; continue; }
    if ((m = z.match(/^(#{1,3})\s+(.*)$/))) { aus.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); i++; continue; }
    if (z.startsWith('>')) {
      const teile = [];
      while (i < zeilen.length && zeilen[i].startsWith('>')) teile.push(zeilen[i++].replace(/^>\s?/, ''));
      aus.push(`<div class="fiktiv">${inline(teile.join(' '))}</div>`);
      continue;
    }
    if (z.trim().startsWith('|')) {
      const reihen = [];
      while (i < zeilen.length && zeilen[i].trim().startsWith('|')) reihen.push(zeilen[i++].trim());
      const zellen = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const kopf = zellen(reihen[0]);
      const koerper = reihen.slice(1).filter((r) => !/^\|?\s*:?-{2,}/.test(r)).map(zellen);
      aus.push('<table><thead><tr>' + kopf.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' +
        koerper.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
      continue;
    }
    if (/^(\s*)(- |\d+\. )/.test(z)) {
      const geordnet = /^\s*\d+\. /.test(z);
      const punkte = [];
      while (i < zeilen.length && zeilen[i].trim() && (/^\s*(- |\d+\. )/.test(zeilen[i]) || /^\s{2,}\S/.test(zeilen[i]))) {
        const t = zeilen[i++];
        if (/^\s*(- |\d+\. )/.test(t) && !/^\s{3,}/.test(t)) punkte.push(t.replace(/^\s*(- |\d+\. )/, ''));
        else punkte[punkte.length - 1] += '\n' + t.trim();
      }
      const tag = geordnet ? 'ol' : 'ul';
      aus.push(`<${tag}>` + punkte.map((p) => `<li>${p.split('\n').map(inline).join('<br>')}</li>`).join('') + `</${tag}>`);
      continue;
    }
    const absatz = [];
    while (i < zeilen.length && zeilen[i].trim() && !/^(#{1,3}\s|>|\||\s*- |\s*\d+\. )/.test(zeilen[i])) absatz.push(zeilen[i++]);
    aus.push(`<p>${absatz.map(inline).join('<br>')}</p>`);
  }
  return aus.join('\n');
}

function main() {
  const ordner = path.resolve(process.argv[2] || '');
  if (!process.argv[2] || !fs.existsSync(ordner)) {
    console.log('Aufruf: node werkzeuge/akte-als-pdf.js daten/<fall-ordner>');
    process.exit(1);
  }
  const name = path.basename(ordner);
  const dateien = fs.readdirSync(ordner).filter((f) => /\.md$/i.test(f) && !/^(QUELLEN|README|LIESMICH)\.md$/i.test(f)).sort();
  const dokumente = dateien.map((f, idx) => {
    const text = fs.readFileSync(path.join(ordner, f), 'utf8');
    const titel = (text.match(/^# (.+)$/m) || [])[1] || f;
    const datum = (f.match(/(\d{4})-(\d{2})-(\d{2})/) || []);
    return { nr: idx + 1, datei: f, titel, datum: datum.length ? `${datum[3]}.${datum[2]}.${datum[1]}` : '', html: markdownZuHtml(text) };
  });

  // Anlass fürs Deckblatt aus dem Gutachtenauftrag lesen (erstes Dokument), damit beides immer übereinstimmt.
  const auftrag = dokumente.find((d) => /gutachtenauftrag/i.test(d.datei));
  const anlass = auftrag
    ? `${auftrag.titel.replace(/^Gutachtenauftrag\s*[–-]\s*/, '')} (Auftrag vom ${auftrag.datum})`
    : 'Begutachtung';

  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Testakte ${esc(name)}</title>
<style>
  @page { size: A4; margin: 22mm 20mm 22mm 22mm;
    @top-right { content: "Az. 4711/24-0815 (fiktiv) · Testakte"; font: 8pt Arial, sans-serif; color: #777; }
    @bottom-left { content: "FIKTIV – synthetische Testdaten, AKKI Hackathon 2026"; font: 8pt Arial, sans-serif; color: #b00; }
    @bottom-right { content: "Blatt " counter(page) " von " counter(pages); font: 8pt Arial, sans-serif; color: #555; } }
  body { font: 11.5pt/1.55 Georgia, "Times New Roman", serif; color: #111; }
  .dok { page-break-before: always; }
  .dok-kopf { font: 8.5pt Arial, sans-serif; color: #555; border-bottom: 1px solid #999; padding-bottom: 3px; margin-bottom: 14px; }
  h1 { font: bold 16pt Arial, sans-serif; margin: 6px 0 12px; }
  h2 { font: bold 12.5pt Arial, sans-serif; margin: 18px 0 6px; }
  h3 { font: bold 11.5pt Arial, sans-serif; margin: 14px 0 4px; }
  p { margin: 0 0 9px; }
  ul, ol { margin: 0 0 10px; padding-left: 22px; } li { margin-bottom: 3px; }
  table { border-collapse: collapse; width: 100%; margin: 6px 0 12px; font-size: 10pt; page-break-inside: avoid; }
  th, td { border: 1px solid #888; padding: 4px 6px; text-align: left; vertical-align: top; }
  th { background: #eee; }
  .fiktiv { font: 8.5pt Arial, sans-serif; color: #b00; border: 1px solid #e3a0a0; background: #fff3f3; padding: 4px 8px; margin: 0 0 12px; }
  .deckblatt { text-align: left; }
  .deckblatt h1 { font-size: 22pt; margin-top: 70px; }
  .stempel { display: inline-block; border: 3px solid #b00; color: #b00; font: bold 16pt Arial, sans-serif; padding: 6px 14px; transform: rotate(-4deg); margin: 30px 0; }
  .inhalt td:first-child, .inhalt td:nth-child(3) { white-space: nowrap; }
  table.inhalt { page-break-inside: auto; font-size: 9.5pt; } table.inhalt tr { page-break-inside: avoid; }
  table.inhalt th, table.inhalt td { padding: 2px 6px; }
</style></head><body>
<section class="deckblatt">
  <h1>Verwaltungsakte (Auszug)</h1>
  <p><strong>Berufsgenossenschaft Musterbau (fiktiv)</strong><br>Aktenzeichen 4711/24-0815 (fiktiv)</p>
  <p><strong>Versicherter:</strong> Jürgen Testmann (fiktiv), geb. 14.06.1969<br><strong>Unfalltag:</strong> 18.11.2024<br>
  <strong>Gegenstand:</strong> Arbeitsunfall – Verletzung der rechten Schulter<br><strong>Anlass:</strong> ${inline(anlass)}</p>
  <div class="stempel">FIKTIVE TESTAKTE</div>
  <p class="fiktiv">Alle Personen, Einrichtungen, Aktenzeichen, Daten und Befunde sind frei erfunden. Synthetische Testdaten für den AKKI Hackathon 2026. Medizinisch nicht geprüft – nicht für Lehre oder Behandlung verwenden.</p>
  <h2>Inhaltsverzeichnis</h2>
  <table class="inhalt"><thead><tr><th>Dok.</th><th>Dokument</th><th>Datum</th></tr></thead><tbody>
  ${dokumente.map((d) => `<tr><td>${d.nr}</td><td>${inline(d.titel)}</td><td>${d.datum}</td></tr>`).join('')}
  </tbody></table>
</section>
${dokumente.map((d) => `<section class="dok"><div class="dok-kopf">Dokument ${d.nr} von ${dokumente.length} · ${esc(d.datei)}</div>${d.html}</section>`).join('\n')}
</body></html>`;

  const htmlDatei = path.join(ordner, `akte-${name}.html`);
  const pdfDatei = path.join(ordner, `akte-${name}.pdf`);
  fs.writeFileSync(htmlDatei, html);
  try {
    execFileSync(CHROME, ['--headless', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${pdfDatei}`, `file://${htmlDatei}`],
      { stdio: 'ignore', timeout: 120000 });
  } finally {
    fs.unlinkSync(htmlDatei);
  }
  const seiten = (fs.readFileSync(pdfDatei, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  console.log(`PDF erstellt: ${path.relative(process.cwd(), pdfDatei)} – ${dokumente.length} Dokumente, ${seiten} Seiten`);
}

main();
