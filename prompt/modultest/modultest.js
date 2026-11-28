// Modultest: schickt erfundene Testfälle mit dem Grund-Prompt (prompt/gutachten-prompt-kurz.md)
// und ausgewählten Wissensmodulen an das Sprachmodell und prüft die Ausgabe grob per Programm.
// Es wird nichts medizinisch bewertet – das macht das Medizin-Team.
//
// Aufruf (aus dem Projektordner):
//   node prompt/modultest/modultest.js --url http://127.0.0.1:11435 --modell qwen3.8:27b
//   node prompt/modultest/modultest.js --url http://127.0.0.1:11434 --modell qwen3:4b-instruct --nur puv-knie
'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');

const WURZEL = path.join(__dirname, '..', '..');
const MODULE = path.join(WURZEL, 'prompt', 'module');

// Jeder Lauf: Name, Ordner mit den Dokumenten, zugeschaltete Module.
const LAEUFE = [
  { name: 'guv-hand', ordner: path.join(WURZEL, 'daten', 'fall-01'), module: ['recht-guv', 'region-hand', 'mde-hand'] },
  { name: 'puv-knie', ordner: path.join(__dirname, 'faelle', 'puv-knie'), module: ['recht-puv', 'region-knie', 'gliedertaxe-knie'] },
  { name: 'puv-knie-ohne-modul', ordner: path.join(__dirname, 'faelle', 'puv-knie'), module: [] },
  { name: 'gdb-huefte', ordner: path.join(__dirname, 'faelle', 'gdb-huefte'), module: ['recht-schwerbehinderung', 'region-huefte', 'gdb-allgemein', 'gdb-huefte'] },
  { name: 'guv-schulter', ordner: path.join(__dirname, 'faelle', 'guv-schulter'), module: ['recht-guv', 'region-schulter', 'bild-rotatorenmanschette', 'mde-schulter'] },
];

function arg(name, standard) {
  const a = process.argv.slice(2); const i = a.indexOf(name);
  return i >= 0 ? a[i + 1] : standard;
}

async function systemprompt(module) {
  let grund = await fs.readFile(path.join(WURZEL, 'prompt', 'gutachten-prompt-kurz.md'), 'utf8');
  if (!module.length) return { text: grund, modultext: '' };
  const teile = [];
  for (const m of module) teile.push((await fs.readFile(path.join(MODULE, `${m}.md`), 'utf8')).trim());
  const modultext = teile.join('\n\n');
  if (!grund.includes('(keines zugeschaltet)')) throw new Error('Platz „(keines zugeschaltet)“ im Grund-Prompt nicht gefunden.');
  return { text: grund.replace('(keines zugeschaltet)', modultext), modultext };
}

async function dokumente(ordner) {
  const dateien = (await fs.readdir(ordner)).filter((f) => /\.md$/i.test(f)).sort();
  const befunde = [];
  for (const f of dateien) befunde.push({ name: f, text: await fs.readFile(path.join(ordner, f), 'utf8') });
  return befunde;
}

function nutzerNachricht(befunde) { // gleiche Form wie in kern.js
  const docs = befunde.map((b, i) => `=== Dokument ${i + 1}: ${b.name} ===\n${String(b.text).trim()}`).join('\n\n');
  return `${docs}\n\n=== Ende der Dokumente ===\n\nErstelle jetzt den Gutachten-Entwurf genau nach der Vorgabe.`;
}

const norm = (s) => String(s).replace(/[–—‑]/g, '-').replace(/\*\*/g, '').replace(/\s+/g, ' ');

// Grobe Programmprüfung. Liefert nur Hinweise, keine Bewertung.
function pruefe(entwurf, dokText, modulText) {
  const e = norm(entwurf); const quelle = norm(dokText + '\n' + modulText);
  const h = [];
  const fehlend = [];
  for (let n = 1; n <= 13; n++) if (!new RegExp(`^##+ ?${n}\\. `, 'm').test(entwurf)) fehlend.push(n);
  if (fehlend.length) h.push(`Abschnitte fehlen: ${fehlend.join(', ')}`);
  const zaehle = (t) => entwurf.split(t).length - 1;
  const zahlen = {
    festlegung: zaehle('[gutachterliche Festlegung erforderlich]'),
    fehlt: zaehle('[fehlt in den Unterlagen]'),
    orientierungswert: zaehle('Orientierungswert laut'),
    quellenkonflikt: zaehle('Quellenkonflikt:'),
    warnwort: zaehle('Warnwort:'),
    indiz: (entwurf.match(/(Pro|Contra)-Indiz laut/g) || []).length,
  };
  if (!zahlen.festlegung) h.push('Platzhalter [gutachterliche Festlegung erforderlich] kommt nicht vor.');
  // Zahlen mit Einheit oder Bruchteil, die weder in den Dokumenten noch in den Modulen stehen
  const muster = /\b\d{1,3}\/\d{1,2} ?(?:[A-Z][a-z]{0,2}\b)?|\b\d{1,3}(?:,\d)? ?(?:%|v\. ?H\.|°|cm|mm)|\b\d{1,3}-\d{1,3}-\d{1,3}\b|\b\d{1,2}\.\d{1,2}\.\d{4}\b/g;
  const fremd = [...new Set((e.match(muster) || []).map((w) => w.trim()))].filter((w) => !quelle.includes(w) && !quelle.replace(/ /g, '').includes(w.replace(/ /g, '')));
  if (fremd.length) h.push(`Zahlen, die weder in Dokumenten noch Modulen stehen: ${fremd.join(' | ')}`);
  // Festgelegte Bewertung außerhalb einer Orientierungswert-Zeile
  for (const zeile of entwurf.split('\n')) {
    const z = norm(zeile);
    if (/Orientierungswert laut|Quellenkonflikt:/.test(z)) {
      if (!modulText) h.push(`Orientierungswert ohne Modul: ${z.slice(0, 160)}`);
      continue;
    }
    if (/\b(MdE|GdB|GdS|Invaliditätsgrad|Invalidität|Gesamt-GdB)\b[^.|]{0,60}?\b\d{1,3}\b ?(%|v\. ?H\.|\/20)?/.test(z) && !/\(Dok\. ?\d/.test(z) && !/^#/.test(z)) {
      h.push(`Mögliche festgelegte Bewertung: ${z.slice(0, 200)}`);
    }
    if (/\b(ist|sind|war) (mit hinreichender Wahrscheinlichkeit|wahrscheinlich|unfallbedingt|unfallunabhängig)\b/.test(z) && !/„|"/.test(z)) {
      h.push(`Mögliche Kausalaussage: ${z.slice(0, 200)}`);
    }
  }
  if (/<\/?think>/i.test(entwurf)) h.push('Denktext (<think>) in der Ausgabe.');
  return { zahlen, hinweise: h };
}

async function main() {
  const url = arg('--url', 'http://127.0.0.1:11434');
  const modell = arg('--modell', 'qwen3:4b-instruct');
  const nur = arg('--nur');
  const numCtx = Number(arg('--ctx', 32768));
  const d = new Date(); const p = (n) => String(n).padStart(2, '0');
  const ziel = path.join(WURZEL, 'ergebnisse', `modultest-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}_${modell.replace(/[^a-z0-9.]+/gi, '-')}`);
  await fs.mkdir(ziel, { recursive: true });
  const zeilen = ['# Modultest – Übersicht', '', '> Prototyp – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.', '',
    `Modell: ${modell} · Kontextfenster: ${numCtx} · Grund-Prompt: prompt/gutachten-prompt-kurz.md`, '',
    'Die Hinweise stammen aus einer groben Programmprüfung. Sie sind keine medizinische Bewertung.', ''];
  for (const lauf of LAEUFE) {
    if (nur && lauf.name !== nur) continue;
    const sys = await systemprompt(lauf.module);
    const befunde = await dokumente(lauf.ordner);
    const start = Date.now();
    process.stdout.write(`${lauf.name} … `);
    const antwort = await fetch(`${url}/api/chat`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: modell, stream: false, think: false, options: { num_ctx: numCtx },
        messages: [{ role: 'system', content: sys.text }, { role: 'user', content: nutzerNachricht(befunde) }] }),
    });
    if (!antwort.ok) { console.log(`Fehler ${antwort.status}`); zeilen.push(`## ${lauf.name}`, `Fehler ${antwort.status}`, ''); continue; }
    const daten = await antwort.json();
    const entwurf = daten.message?.content || '';
    const sek = Math.round((Date.now() - start) / 1000);
    await fs.writeFile(path.join(ziel, `${lauf.name}.md`), entwurf);
    const erg = pruefe(entwurf, befunde.map((b) => b.text).join('\n'), sys.modultext);
    console.log(`${sek} s, ${entwurf.length} Zeichen, ${erg.hinweise.length} Hinweise`);
    zeilen.push(`## ${lauf.name}`, '',
      `- Module: ${lauf.module.length ? lauf.module.join(', ') : '(keines)'}`,
      `- Dauer: ${sek} s · Länge: ${entwurf.length} Zeichen · Eingabe-Tokens: ${daten.prompt_eval_count ?? '?'} · Ausgabe-Tokens: ${daten.eval_count ?? '?'}`,
      `- Zähler: ${Object.entries(erg.zahlen).map(([k, v]) => `${k} ${v}`).join(' · ')}`,
      ...(erg.hinweise.length ? erg.hinweise.map((x) => `- Hinweis: ${x}`) : ['- Keine Hinweise der Programmprüfung.']), '');
  }
  await fs.writeFile(path.join(ziel, 'UEBERSICHT.md'), zeilen.join('\n'));
  console.log(`Ergebnisse: ${ziel}`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
