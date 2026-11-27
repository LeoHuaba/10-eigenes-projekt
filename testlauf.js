// Testlauf: schickt alle Testfälle aus daten/ durch dieselbe Auswertung wie die App
// und schreibt Entwürfe, Prüfberichte und eine Übersichtstabelle nach ergebnisse/.
// Es wird nichts bewertet – die Spalte „bewertung“ füllt das Medizin-Team.
//
// Aufruf:
//   node --env-file=.env testlauf.js                  alle Fälle in daten/ (ohne Blind-Fälle)
//   node --env-file=.env testlauf.js --wiederholungen 3   jeden Fall 3× (Stabilität)
//   node --env-file=.env testlauf.js --blind          Blind-Fälle (Ordner „blind-…“) mit auswerten
//   node --env-file=.env testlauf.js --fall fall-01   nur einen Fall
//   node --env-file=.env testlauf.js --modell qwen3:4b-instruct --url http://127.0.0.1:11434
//   node --env-file=.env testlauf.js --a6 ja          Zusatzregeln A6 einschalten (nur zum Vergleich)
//
// Ein Testfall ist ein Ordner in daten/ mit den Akten als .md-Dateien (Reihenfolge = Dateiname).

'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const kern = require('./kern');

function argumente() {
  const a = process.argv.slice(2);
  const wert = (name) => { const i = a.indexOf(name); return i >= 0 ? a[i + 1] : undefined; };
  return {
    wiederholungen: Math.max(1, Number(wert('--wiederholungen') || 1)),
    blind: a.includes('--blind'),
    fall: wert('--fall'),
    modell: wert('--modell'),
    url: wert('--url'),
    zusatzA6: wert('--a6'),
  };
}

async function testfaelle(arg) {
  const daten = path.join(__dirname, 'daten');
  const ordner = (await fs.readdir(daten, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const faelle = [];
  for (const name of ordner) {
    if (arg.fall && name !== arg.fall) continue;
    if (name.startsWith('blind-') && !arg.blind && !arg.fall) continue;
    const dateien = (await fs.readdir(path.join(daten, name))).filter((f) => /\.md$/i.test(f) && !/^(QUELLEN|LIESMICH|README)\.md$/i.test(f)).sort();
    if (!dateien.length) continue;
    const befunde = [];
    for (const f of dateien) befunde.push({ name: f, text: await fs.readFile(path.join(daten, name, f), 'utf8') });
    faelle.push({ name, befunde });
  }
  return faelle;
}

function csvZelle(v) {
  const s = v === undefined || v === null ? '' : String(v);
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Fingerabdruck eines Entwurfs für die Stabilitätsprüfung: welche Werte stehen drin?
function werteFingerabdruck(entwurf) {
  const werte = String(entwurf).match(/\b\d{1,3} ?- ?\d{1,3} ?- ?\d{1,3}\b|\b\d{1,2}\.\d{1,2}\.\d{2,4}\b|\b[A-Z]\d{2}(?:\.\d{1,2})?\b/g) || [];
  return [...new Set(werte.map((w) => w.replace(/\s/g, '')))].sort().join(' ');
}

async function main() {
  const arg = argumente();
  const einst = kern.einstellungen({ modell: arg.modell, url: arg.url, zusatzA6: arg.zusatzA6 });
  const vorgabe = await kern.leseVorgabe();
  const faelle = await testfaelle(arg);
  if (!faelle.length) {
    console.log('Keine Testfälle gefunden. Lege je Fall einen Ordner in daten/ an (z. B. daten/fall-02/) mit den Akten als .md-Dateien.');
    process.exit(1);
  }
  const status = await kern.modellStatus(einst);
  if (!status.modellVorhanden) {
    console.log(`Modell ${einst.modell} auf ${kern.serverName(einst.url)} ist nicht erreichbar. Läuft der Server bzw. der Tunnel?`);
    process.exit(1);
  }

  const jetzt = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const stempel = `${jetzt.getFullYear()}-${p(jetzt.getMonth() + 1)}-${p(jetzt.getDate())}_${p(jetzt.getHours())}${p(jetzt.getMinutes())}`;
  const ziel = path.join(__dirname, 'ergebnisse', `lauf-${stempel}`);
  await fs.mkdir(ziel, { recursive: true });

  // Versionsstand festhalten (Framework L-6): welcher Prompt, welches Modell, welche Einstellungen.
  const promptStand = crypto.createHash('sha256').update(vorgabe + (einst.zusatzA6 ? await fs.readFile(path.join(__dirname, 'prompt', 'zusatzregeln-a6.md'), 'utf8') : '')).digest('hex').slice(0, 12);
  const meta = {
    datum: jetzt.toISOString(),
    modell: einst.modell,
    server: kern.serverName(einst.url),
    kontextfenster: einst.numCtx,
    temperatur: einst.temperatur ?? 'Modellstandard',
    zusatzregelnA6: einst.zusatzA6,
    promptStand,
    wiederholungen: arg.wiederholungen,
    faelle: faelle.map((f) => f.name),
  };
  await fs.writeFile(path.join(ziel, 'lauf.json'), JSON.stringify(meta, null, 2));

  console.log(`Testlauf ${stempel}: ${faelle.length} Fall/Fälle × ${arg.wiederholungen}, Modell ${einst.modell} auf ${kern.serverName(einst.url)}, Prompt-Stand ${promptStand}${einst.zusatzA6 ? ' (+A6)' : ''}`);

  const kopf = ['fall', 'lauf', 'modell', 'prompt_stand', 'sekunden', 'tokens_gelesen', 'tokens_geschrieben', 'abschnitte',
    'werte_geprueft', 'werte_nicht_gefunden', 'werte_andere_quelle', 'warnungen', 'platzhalter_fehlt', 'platzhalter_festlegung',
    'widersprueche', 'stabil_wie_lauf_1', 'nicht_gefundene_werte', 'warnungstexte', 'bewertung', 'bemerkung'];
  const zeilen = [kopf.join(';')];

  for (const fall of faelle) {
    let ersterAbdruck = null;
    for (let lauf = 1; lauf <= arg.wiederholungen; lauf++) {
      process.stdout.write(`  ${fall.name} Lauf ${lauf} … `);
      const start = Date.now();
      let ergebnis;
      try {
        ergebnis = await kern.erstelleEntwurf(fall.befunde, { einst });
      } catch (f) {
        console.log(`Fehler: ${f.message}`);
        zeilen.push([fall.name, lauf, einst.modell, promptStand, '', '', '', '', '', '', '', '', '', '', '', '', '', csvZelle(`Fehler: ${f.message}`), '', ''].join(';'));
        continue;
      }
      const sekunden = Math.round((Date.now() - start) / 100) / 10;
      const bericht = kern.pruefeEntwurf(ergebnis.text, fall.befunde, vorgabe);
      const z = bericht.zusammenfassung;
      const abdruck = werteFingerabdruck(ergebnis.text);
      if (lauf === 1) ersterAbdruck = abdruck;
      const datei = `${fall.name}_lauf-${lauf}`;
      await fs.writeFile(path.join(ziel, `${datei}_entwurf.md`),
        `> KI-gestützter Entwurf (Testlauf ${stempel}, ${einst.modell}) – nicht geprüft. Prototyp – nur Testdaten.\n\n${ergebnis.text}\n`);
      await fs.writeFile(path.join(ziel, `${datei}_pruefbericht.json`), JSON.stringify({ statistik: ergebnis.statistik, ...bericht }, null, 2));
      zeilen.push([
        fall.name, lauf, einst.modell, promptStand, sekunden,
        ergebnis.statistik?.promptTokens ?? '', ergebnis.statistik?.antwortTokens ?? '',
        `${z.abschnitteVorhanden}/${z.abschnitteSoll}`, z.werteGeprueft, z.werteNichtGefunden, z.werteAndereQuelle, z.warnungen,
        bericht.platzhalter.fehlt, bericht.platzhalter.festlegung, z.widersprueche,
        lauf === 1 ? '' : abdruck === ersterAbdruck ? 'ja' : 'nein',
        bericht.nichtGefunden.map((w) => `${w.art} ${w.wert} (Z.${w.zeile})`).join(', '),
        bericht.warnungen.join(' | '),
        '', '',
      ].map(csvZelle).join(';'));
      console.log(`${sekunden} s · Abschnitte ${z.abschnitteVorhanden}/${z.abschnitteSoll} · nicht belegt ${z.werteNichtGefunden} · Warnungen ${z.warnungen}`);
    }
  }

  // Semikolon und BOM, damit Excel die Datei auf deutschen Rechnern direkt richtig öffnet.
  await fs.writeFile(path.join(ziel, 'uebersicht.csv'), '﻿' + zeilen.join('\n') + '\n');
  console.log(`Fertig. Ergebnisse in ${path.relative(__dirname, ziel)}/ – Spalte „bewertung“ bitte vom Medizin-Team ausfüllen.`);
}

main().catch((f) => {
  console.error(f instanceof kern.KernFehler ? f.message : 'Der Testlauf ist mit einem Fehler abgebrochen.');
  process.exit(1);
});
