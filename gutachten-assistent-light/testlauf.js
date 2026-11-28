// Testlauf: schickt alle .md-Dateien eines Testfall-Ordners durch dieselbe Auswertung wie die App
// und speichert den Entwurf in ergebnisse/. Nur fiktive Testdaten verwenden.
//
// Aufruf (App muss laufen):
//   node testlauf.js daten/beispiel-befunde-spg
//   node testlauf.js daten/beispiel-befunde-spg gutachten-nach-aktenlage.md

const fs = require('node:fs');
const path = require('node:path');

const ordner = process.argv[2];
const vorgabe = process.argv[3];
const port = process.env.PORT || 3000;

if (!ordner || !fs.existsSync(ordner)) {
  console.log('Bitte einen Testfall-Ordner angeben, z. B.: node testlauf.js daten/beispiel-befunde-spg');
  process.exit(1);
}
if (path.resolve(ordner).includes(`${path.sep}privat`)) {
  console.log('Der Ordner daten/privat ist für Tests über dieses Skript gesperrt (nur fiktive Testdaten).');
  process.exit(1);
}

(async () => {
  const dateien = fs.readdirSync(ordner).filter((d) => d.toLowerCase().endsWith('.md')).sort();
  const befunde = dateien.map((name) => ({ name, text: fs.readFileSync(path.join(ordner, name), 'utf8') }));
  const status = await fetch(`http://localhost:${port}/api/status`).then((r) => r.json());
  console.log(`Modell: ${status.modell} · Vorgabe: ${vorgabe || status.vorgabeStandard} · ${befunde.length} Dokument(e)`);

  const start = Date.now();
  const uhr = setInterval(() => process.stdout.write(`\rLäuft … ${Math.round((Date.now() - start) / 1000)} s`), 1000);
  const r = await fetch(`http://localhost:${port}/api/gutachten`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ befunde, vorgabe }),
  });
  const roh = await r.text();
  clearInterval(uhr);
  const sekunden = Math.round((Date.now() - start) / 1000);
  if (!r.ok) {
    let fehler = roh;
    try { fehler = JSON.parse(roh).fehler || roh; } catch { /* Rohtext */ }
    console.log(`\nFehler: ${fehler}`);
    process.exit(1);
  }
  // Antwort: eine JSON-Zeile je Ereignis (denkt / text / ende / fehler)
  let text = '';
  let ende = null;
  for (const zeile of roh.split('\n')) {
    if (!zeile.trim()) continue;
    try {
      const e = JSON.parse(zeile);
      if (e.art === 'text') text += e.d;
      else if (e.art === 'ende') ende = e;
      else if (e.art === 'fehler') console.log(`\nHinweis: ${e.text}`);
    } catch { /* unvollständige Zeile */ }
  }
  if (ende && ende.grund === 'length') console.log('\nAchtung: Kontextlänge erschöpft, der Entwurf ist unvollständig.');

  fs.mkdirSync('ergebnisse', { recursive: true });
  const stempel = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const modell = status.modell.replace(/[^a-z0-9.-]+/gi, '_');
  const ziel = path.join('ergebnisse', `${stempel}_${path.basename(ordner)}_${modell}.md`);
  fs.writeFileSync(ziel, `<!-- Modell: ${status.modell} · Kontext: ${status.kontext || 'unbekannt'} · Vorgabe: ${vorgabe || status.vorgabeStandard} · Dauer: ${sekunden} s · Ende: ${ende ? ende.grund : 'unbekannt'} · Nachdenken: ${ende ? ende.denkZeichen : '?'} Zeichen -->\n\n${text}`);
  console.log(`\nFertig nach ${sekunden} Sekunden (${text.length} Zeichen). Gespeichert: ${ziel}`);
})().catch(() => {
  console.log('Die App ist nicht erreichbar. Läuft das Fenster mit „node --env-file=.env server.js“?');
  process.exit(1);
});
