// Kern des Gutachten-Assistenten: Prompt bauen, Modell aufrufen, Entwurf im Programm prüfen.
// Wird von server.js (App) und testlauf.js (Testläufe) gemeinsam genutzt, damit beide
// genau dieselbe Auswertung machen.
//
// Medizinische Inhalte stehen NICHT in dieser Datei: Der Systemprompt ist
// gutachten-vorgabe.md (wortgetreu), optional ergänzt um prompt/zusatzregeln-a6.md.

'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const VORGABE_DATEI = path.join(__dirname, 'gutachten-vorgabe.md');
const A6_DATEI = path.join(__dirname, 'prompt', 'zusatzregeln-a6.md');

// Platz, der im Kontextfenster für die Antwort frei bleiben muss.
const RESERVE_ANTWORT_TOKENS = 8192;
// Grobe Schätzung für deutschen Text: eher zu viele Tokens annehmen als zu wenige.
const ZEICHEN_JE_TOKEN = 2.8;

const PLATZHALTER = {
  fehlt: '[fehlt in den Unterlagen]',
  festlegung: '[gutachterliche Festlegung erforderlich]',
  ergaenzen: '[vom Gutachter zu ergänzen]',
};

class KernFehler extends Error {
  constructor(meldung, status = 500) {
    super(meldung);
    this.status = status;
  }
}

function einstellungen(ueber = {}) {
  const temperatur = ueber.temperatur ?? process.env.OLLAMA_TEMPERATURE;
  return {
    url: String(ueber.url || process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/+$/, ''),
    modell: ueber.modell || process.env.OLLAMA_MODEL || 'qwen3:4b-instruct',
    numCtx: Number(ueber.numCtx || process.env.OLLAMA_NUM_CTX || 32768),
    temperatur: temperatur === undefined || temperatur === '' ? undefined : Number(temperatur),
    zusatzA6: /^(ja|true|1)$/i.test(String(ueber.zusatzA6 ?? process.env.ZUSATZREGELN_A6 ?? 'nein')),
  };
}

function serverName(url) {
  if (/:11435$/.test(url)) return 'RunPod (über Tunnel)';
  if (/\/\/(127\.0\.0\.1|localhost):11434$/.test(url)) return 'dieser Mac';
  return url;
}

// ---------- Vorgabe und Prompt ----------

async function leseVorgabe() {
  try {
    return await fs.readFile(VORGABE_DATEI, 'utf8');
  } catch {
    return '';
  }
}

function vorgabeAusgefuellt(vorgabe) {
  return vorgabe.includes('## Regeln') && vorgabe.includes('## Gliederung');
}

// Soll-Gliederung direkt aus der Vorgabe lesen, damit Prüfung und Vorgabe nie auseinanderlaufen.
function sollGliederung(vorgabe) {
  const ab = vorgabe.indexOf('## Gliederung');
  const teil = ab >= 0 ? vorgabe.slice(ab) : vorgabe;
  const titel = (teil.match(/^# (.+)$/m) || [])[1] || '';
  const abschnitte = [...teil.matchAll(/^## (\d+)\.\s+(.+)$/gm)].map((m) => ({ nr: Number(m[1]), titel: m[2].trim() }));
  return { titel: titel.trim(), abschnitte };
}

async function systemprompt(e) {
  const vorgabe = await leseVorgabe();
  if (!vorgabeAusgefuellt(vorgabe)) {
    throw new KernFehler('Die Gutachten-Vorgabe (gutachten-vorgabe.md) fehlt oder ist unvollständig.', 400);
  }
  if (!e.zusatzA6) return vorgabe;
  // Zusatzregeln unverändert hinter die Regeln und vor die Gliederung setzen (Framework Teil A6).
  const zusatz = (await fs.readFile(A6_DATEI, 'utf8')).trim();
  const i = vorgabe.indexOf('\n## Gliederung');
  return i >= 0 ? `${vorgabe.slice(0, i)}\n\n${zusatz}\n${vorgabe.slice(i)}` : `${vorgabe}\n\n${zusatz}\n`;
}

// Dokumente oben, Auftrag am Ende (Framework Teil A6 / L-5).
function nutzerNachricht(befunde) {
  const docs = befunde.map((b, i) => `=== Dokument ${i + 1}: ${b.name} ===\n${String(b.text).trim()}`).join('\n\n');
  return `${docs}\n\n=== Ende der Dokumente ===\n\nErstelle jetzt den Gutachten-Entwurf genau nach der Vorgabe.`;
}

function schaetzeTokens(text) {
  return Math.ceil(text.length / ZEICHEN_JE_TOKEN);
}

function pruefeBefunde(befunde) {
  if (!Array.isArray(befunde) || befunde.length === 0) throw new KernFehler('Bitte mindestens ein Dokument hochladen.', 400);
  if (befunde.length > 30) throw new KernFehler('Bitte höchstens 30 Dokumente auf einmal auswerten.', 400);
  for (const b of befunde) {
    if (!b || typeof b.name !== 'string' || typeof b.text !== 'string') throw new KernFehler('Ein Dokument ist ungültig.', 400);
    if (!b.text.trim()) throw new KernFehler(`Das Dokument „${b.name}“ ist leer.`, 400);
  }
}

// ---------- Modellaufruf ----------

// Liefert Textstücke ({ text }) und am Ende ({ fertig, statistik }).
// Die Akte wird nie still abgeschnitten: Ist sie zu lang, bricht der Lauf mit einer Meldung ab.
async function* erzeugeEntwurf(befunde, { signal, einst } = {}) {
  const e = einst || einstellungen();
  pruefeBefunde(befunde);
  const system = await systemprompt(e);
  const nutzer = nutzerNachricht(befunde);

  const geschaetzt = schaetzeTokens(system) + schaetzeTokens(nutzer);
  if (geschaetzt > e.numCtx - RESERVE_ANTWORT_TOKENS) {
    throw new KernFehler(
      `Die Unterlagen sind zu lang für das eingestellte Kontextfenster (geschätzt ${geschaetzt} von ${e.numCtx - RESERVE_ANTWORT_TOKENS} Tokens). ` +
        'Bitte weniger Dokumente auf einmal auswerten oder OLLAMA_NUM_CTX erhöhen.',
      413,
    );
  }

  const body = {
    model: e.modell,
    stream: true,
    think: false,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: nutzer },
    ],
    options: { num_ctx: e.numCtx },
  };
  if (e.temperatur !== undefined) body.options.temperature = e.temperatur;

  let antwort;
  try {
    antwort = await fetch(`${e.url}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (f) {
    if (f.name === 'AbortError') throw f;
    throw new KernFehler(`Das Modell ist nicht erreichbar (${serverName(e.url)}). Läuft der Modell-Server bzw. der Tunnel?`, 502);
  }
  if (!antwort.ok) {
    let grund = '';
    try { grund = (await antwort.json()).error || ''; } catch {}
    throw new KernFehler(`Der Modell-Server hat die Anfrage abgelehnt${grund ? `: ${grund}` : ''}.`, 502);
  }

  const dec = new TextDecoder();
  let puffer = '';
  let statistik = null;
  let denktextZeichen = 0;
  for await (const stueck of antwort.body) {
    puffer += dec.decode(stueck, { stream: true });
    let i;
    while ((i = puffer.indexOf('\n')) >= 0) {
      const zeile = puffer.slice(0, i).trim();
      puffer = puffer.slice(i + 1);
      if (!zeile) continue;
      let d;
      try { d = JSON.parse(zeile); } catch { continue; }
      if (d.error) throw new KernFehler(`Fehler beim Modell: ${d.error}`, 502);
      if (d.message?.thinking) denktextZeichen += d.message.thinking.length; // wird nie ausgegeben
      if (d.message?.content) yield { text: d.message.content };
      if (d.done) {
        statistik = {
          modell: e.modell,
          server: serverName(e.url),
          numCtx: e.numCtx,
          promptTokens: d.prompt_eval_count ?? null,
          antwortTokens: d.eval_count ?? null,
          sekunden: d.total_duration ? Math.round(d.total_duration / 1e8) / 10 : null,
          ladeSekunden: d.load_duration ? Math.round(d.load_duration / 1e7) / 100 : null,
          leseSekunden: d.prompt_eval_duration ? Math.round(d.prompt_eval_duration / 1e7) / 100 : null,
          schreibSekunden: d.eval_duration ? Math.round(d.eval_duration / 1e7) / 100 : null,
          tokensProSekunde: d.eval_count && d.eval_duration ? Math.round(d.eval_count / (d.eval_duration / 1e9)) : null,
          abbruchGrund: d.done_reason || null,
          denktextZeichen,
          moeglicherweiseAbgeschnitten: (d.prompt_eval_count ?? 0) >= e.numCtx - 16,
        };
      }
    }
  }
  yield { fertig: true, statistik };
}

// Für Testläufe: ganzen Entwurf auf einmal holen.
async function erstelleEntwurf(befunde, optionen = {}) {
  let text = '';
  let statistik = null;
  for await (const teil of erzeugeEntwurf(befunde, optionen)) {
    if (teil.text) text += teil.text;
    if (teil.fertig) statistik = teil.statistik;
  }
  return { text, statistik };
}

async function modellStatus(e = einstellungen()) {
  try {
    const r = await fetch(`${e.url}/api/tags`, { signal: AbortSignal.timeout(4000) });
    const d = await r.json();
    const namen = (d.models || []).map((m) => m.name);
    return { serverErreichbar: true, modellVorhanden: namen.includes(e.modell) || namen.includes(`${e.modell}:latest`) };
  } catch {
    return { serverErreichbar: false, modellVorhanden: false };
  }
}

// ---------- Prüfung im Programm (Framework Teil A7, Schritt 3 und 5) ----------

// Gleicht nur Schreibvarianten an, die den Inhalt nicht ändern (Leerzeichen, Bindestrich-Arten).
function normalisiere(s) {
  return String(s)
    .replace(/ /g, ' ')
    .replace(/[‐-―−]/g, '-')
    .replace(/\s+/g, ' ');
}

function regexText(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Reihenfolge wichtig: Längere Muster zuerst, gefundene Stellen werden danach ausgeblendet.
const WERT_MUSTER = [
  { art: 'Neutral-Null-Wert', re: /\b\d{1,3} ?- ?\d{1,3} ?- ?\d{1,3}\b/g },
  { art: 'Datum', re: /\b\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2})(?!\d)/g },
  { art: 'Uhrzeit', re: /\b\d{1,2}:\d{2}\b/g },
  { art: 'ICD-Code', re: /\b[A-Z]\d{2}(?:\.\d{1,2})?(?![\w.])/g },
  { art: 'Zahl', re: /(?<![\w.,])\d+(?:[.,]\d+)?(?![\d])/g },
];

function enthaeltWert(quelle, art, wert) {
  if (art === 'Zahl') return new RegExp(`(?<![\\d])${regexText(wert)}(?![\\d])`).test(quelle);
  if (art === 'Neutral-Null-Wert') {
    const teile = wert.split(/ ?- ?/);
    return new RegExp(`(?<![\\d])${teile.map(regexText).join(' ?- ?')}(?![\\d])`).test(quelle);
  }
  return quelle.includes(wert);
}

// Gleichwertige Schreibweisen, wie sie vor allem in Diktat-Umschriften vorkommen (Team-Entscheidung 28.11.2026):
//   „50, 0, 55“ / „50/0/55“      gilt als „50-0-55“
//   „2. Juni 2026“               gilt als „02.06.2026“ und „2.6.2026“
// Der Text der Akte wird dabei NICHT verändert; die Varianten werden nur für den Abgleich ergänzt.
const MONATE = { januar: 1, jänner: 1, februar: 2, märz: 3, april: 4, mai: 5, juni: 6, juli: 7, august: 8,
  september: 9, oktober: 10, november: 11, dezember: 12 };

function vergleichsText(text) {
  const t = normalisiere(text);
  const varianten = [];
  for (const m of t.matchAll(/(?<![\d.,])(\d{1,3})\s*[,/]\s*(\d{1,3})\s*[,/]\s*(\d{1,3})(?![\d])/g)) {
    varianten.push(`${m[1]}-${m[2]}-${m[3]}`);
  }
  for (const m of t.matchAll(/(?<!\d)(\d{1,2})\.\s*(Januar|Jänner|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+(\d{4})(?!\d)/gi)) {
    const tag = Number(m[1]);
    const monat = MONATE[m[2].toLowerCase()];
    varianten.push(`${String(tag).padStart(2, '0')}.${String(monat).padStart(2, '0')}.${m[3]}`, `${tag}.${monat}.${m[3]}`);
  }
  return varianten.length ? `${t}\n${varianten.join(' ')}` : t;
}

function pruefeEntwurf(entwurf, befunde, vorgabe = '') {
  const quellen = befunde.map((b) => normalisiere(b.text));
  const quellenVarianten = befunde.map((b) => vergleichsText(b.text));
  const soll = sollGliederung(vorgabe);
  const zeilen = String(entwurf).split('\n');
  const warnungen = [];

  // 1. Gliederung vollständig?
  const fehlendeAbschnitte = soll.abschnitte.filter(
    (a) => !zeilen.some((z) => new RegExp(`^##\\s*${a.nr}\\.\\s`).test(z.trim())),
  );

  // 2. Werte (Daten, Zahlen, Codes, Neutral-Null) wörtlich in den Akten suchen.
  const werte = [];
  zeilen.forEach((roh, index) => {
    const zeile = normalisiere(roh);
    const verweise = [...zeile.matchAll(/\bDok(?:ument|\.)?\s*(\d+)/g)].map((m) => Number(m[1]));
    for (const n of verweise) {
      if (n < 1 || n > befunde.length) warnungen.push(`Zeile ${index + 1}: Verweis auf „Dok. ${n}“, es gibt aber nur ${befunde.length} Dokument(e).`);
    }
    // Was kein Inhalt ist, ausblenden: Dokumentverweise, Überschriften- und Listennummern.
    let rest = zeile
      .replace(/\bDok(?:ument|\.)?\s*\d+\b/g, ' ')
      .replace(/\b(?:Abschnitt|Abschnitte|Abschnitten|Punkt|Regel)\s*\d+(?:\s*(?:,|und|bis|-)\s*\d+)*/g, ' ')
      .replace(/^(\s*#{1,6}\s*)\d+(?:\.\d+)*\.?\s/, '$1')
      .replace(/^\s*\d+[.)]\s+/, ' ');
    for (const { art, re } of WERT_MUSTER) {
      rest = rest.replace(re, (wert) => {
        let inDoks = quellen.map((q, i) => (enthaeltWert(q, art, wert) ? i + 1 : 0)).filter(Boolean);
        let schreibweise = false;
        if (inDoks.length === 0) {
          inDoks = quellenVarianten.map((q, i) => (enthaeltWert(q, art, wert) ? i + 1 : 0)).filter(Boolean);
          schreibweise = inDoks.length > 0;
        }
        let status = schreibweise ? 'andere Schreibweise' : 'belegt';
        if (inDoks.length === 0) status = 'nicht gefunden';
        else if (verweise.length && !verweise.some((v) => inDoks.includes(v))) status = 'andere Quelle';
        werte.push({ art, wert, zeile: index + 1, kontext: roh.trim().slice(0, 160), status, inDoks, verweise });
        return ' ';
      });
    }
  });

  // 3. Platzhalter zählen.
  const zaehle = (s) => (String(entwurf).match(new RegExp(regexText(s), 'g')) || []).length;
  const platzhalter = {
    fehlt: zaehle(PLATZHALTER.fehlt),
    festlegung: zaehle(PLATZHALTER.festlegung),
    ergaenzen: zaehle(PLATZHALTER.ergaenzen),
  };

  // 4. Gesperrte Bewertungen (Vorgabe Regel 6): hier darf nur der Platzhalter stehen.
  zeilen.forEach((roh, index) => {
    const z = normalisiere(roh);
    const feld = z.match(/^\s*[-*]\s*(Ursachenzusammenhang|MdE\s*\/\s*Invalidität)\s*:\s*(.*)$/i);
    if (feld && feld[2].trim() !== PLATZHALTER.festlegung) {
      warnungen.push(`Zeile ${index + 1}: Bei „${feld[1]}“ steht etwas anderes als ${PLATZHALTER.festlegung}.`);
    }
    if (/\b(MdE|GdB|GdS|Invalidit\w*|Gliedertaxe|Armwert|Beinwert|Handwert)\b[^\n|]{0,60}?\d+\s*(%|v\.?\s?H\.?|\/\s?20|Zwanzigstel)/i.test(z)) {
      warnungen.push(`Zeile ${index + 1}: Bewertung mit Zahl gefunden (MdE/Invalidität/GdB) – das darf nur die Gutachterin oder der Gutachter festlegen.`);
    }
  });

  // 5. Neutral-Null-Werte in der Tabelle nicht zerlegt (Vorgabe Abschnitt 7)?
  let spalten = null;
  zeilen.forEach((roh, index) => {
    const z = roh.trim();
    if (!z.startsWith('|')) { spalten = null; return; }
    const zellen = z.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    if (zellen.some((c) => /verletzte Seite/i.test(c))) {
      spalten = zellen.map((c, i) => (/verletzte Seite|Gegenseite/i.test(c) ? i : -1)).filter((i) => i >= 0);
      return;
    }
    if (!spalten || zellen.every((c) => /^:?-+:?$/.test(c))) return;
    for (const i of spalten) {
      if (/^\d{1,3}°?$/.test(zellen[i] || '')) {
        warnungen.push(`Zeile ${index + 1}: Neutral-Null-Wert möglicherweise zerlegt („${zellen[i]}“ statt drei Zahlen).`);
      }
    }
  });

  // 6. Form: nur der Entwurf, ohne Einleitung und ohne Denktext (Vorgabe Regel 9).
  const ersteZeile = zeilen.find((z) => z.trim()) || '';
  if (soll.titel && normalisiere(ersteZeile.trim()) !== normalisiere(`# ${soll.titel}`)) {
    warnungen.push('Der Entwurf beginnt nicht mit der vorgegebenen Überschrift (Einleitungstext?).');
  }
  if (/<\/?think>/i.test(entwurf)) warnungen.push('Der Entwurf enthält Denktext des Modells (<think>).');

  const nichtGefunden = werte.filter((w) => w.status === 'nicht gefunden');
  const andereQuelle = werte.filter((w) => w.status === 'andere Quelle');
  const andereSchreibweise = werte.filter((w) => w.status === 'andere Schreibweise');
  const widersprueche = (String(entwurf).match(/Widerspruch:/g) || []).length;

  return {
    zusammenfassung: {
      abschnitteSoll: soll.abschnitte.length,
      abschnitteVorhanden: soll.abschnitte.length - fehlendeAbschnitte.length,
      werteGeprueft: werte.length,
      werteBelegt: werte.length - nichtGefunden.length - andereQuelle.length,
      werteNichtGefunden: nichtGefunden.length,
      werteAndereQuelle: andereQuelle.length,
      werteAndereSchreibweise: andereSchreibweise.length, // zählen als belegt, nur zur Kenntnis
      warnungen: warnungen.length,
      widersprueche,
      auffaellig: fehlendeAbschnitte.length + nichtGefunden.length + andereQuelle.length + warnungen.length > 0,
    },
    fehlendeAbschnitte,
    nichtGefunden,
    andereQuelle,
    andereSchreibweise,
    platzhalter,
    warnungen,
    hinweis: 'Automatische Prüfung im Programm. Sie findet nicht alle Fehler und ersetzt nicht die Kontrolle am Original.',
  };
}

module.exports = {
  KernFehler,
  einstellungen,
  serverName,
  leseVorgabe,
  vorgabeAusgefuellt,
  sollGliederung,
  erzeugeEntwurf,
  erstelleEntwurf,
  modellStatus,
  pruefeEntwurf,
  PLATZHALTER,
};
