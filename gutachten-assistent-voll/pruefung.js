'use strict';
// Prüfbericht: prüft einen Gutachten-Entwurf im Programm (kein Sprachmodell).
// Übernommen aus Max' Version (kern.js, Framework Teil A7) und an diese App angepasst:
// - Jede Zahl, jedes Datum, jede Uhrzeit, jeder ICD-Code und Neutral-Null-Wert des Entwurfs
//   wird wörtlich in den Unterlagen gesucht.
// - Werte, die nur in den zugeschalteten Orientierungswerten oder der Fachliteratur stehen,
//   gelten als „aus Referenz“ (z. B. ein begründeter Invaliditätsvorschlag).
// - Verweise auf nicht vorhandene Dokumente und Denktext des Modells werden gemeldet.
// Die Prüfung findet nicht alle Fehler und ersetzt nicht die Kontrolle am Original.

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
  if (art === 'Datum') {
    // 7.9.2025 = 07.09.2025: führende Nullen nicht unterscheiden
    const [t, m, j] = wert.split('.');
    return new RegExp(`(?<![\\d])0?${Number(t)}\\.0?${Number(m)}\\.${regexText(j)}(?![\\d])`).test(quelle);
  }
  return quelle.includes(wert);
}

function pruefeEntwurf(entwurf, befunde, { referenzText = '' } = {}) {
  const quellen = befunde.map((b) => normalisiere(b.text));
  const referenz = normalisiere(referenzText);
  const zeilen = String(entwurf).split('\n');
  const warnungen = [];
  const werte = [];

  zeilen.forEach((roh, index) => {
    const zeile = normalisiere(roh);
    const DOK = /\bDok(?:umente?|\.)?\s*\d+(?:\s*(?:,|und|bis|-|–)\s*\d+)*/g;
    const verweise = [];
    for (const m of zeile.matchAll(DOK)) {
      const z = m[0].match(/\d+/g).map(Number);
      // „Dok. 1-3“ / „Dokumente 1 bis 3“: alle Nummern dazwischen
      if (z.length === 2 && /-|–|bis/.test(m[0])) { for (let n = z[0]; n <= z[1] && n - z[0] < 50; n++) verweise.push(n); } else verweise.push(...z);
    }
    for (const n of verweise) {
      if (n < 1 || n > befunde.length) warnungen.push(`Zeile ${index + 1}: Verweis auf „Dok. ${n}“, es gibt aber nur ${befunde.length} Dokument(e).`);
    }
    // Was kein Inhalt ist, ausblenden: Dokumentverweise, Abschnitts-, Überschriften- und Listennummern, Seitenangaben der Literatur.
    let rest = zeile
      .replace(DOK, ' ')
      .replace(/(?:\b(?:Abschnitt|Abschnitte|Abschnitten|Punkt|Regel|Frage|Teil|Kapitel|Auszug|Seite|Seiten|Anlage|Ziffer|Tabelle|Abs\.|Nr\.)|§§?)\s*\d+[a-z]?(?:\.\d+)*(?:\s*(?:,|und|bis|-|–)\s*\d+)*/g, ' ')
      .replace(/\b(?:SGB|AUB)\s*[IVX]+\b|\bAUB\s*\d{2,4}\b/g, ' ')
      .replace(/\bS\.\s*\d+(?:\s*[–-]\s*\d+)?/g, ' ')
      .replace(/^(\s*#{1,6}\s*)\d+(?:\.\d+)*\.?\s/, '$1')
      .replace(/^\s*(?:[-*•]\s*)?\d+(?:\.\d+)*[.)]?\s+/, ' ');
    for (const { art, re } of WERT_MUSTER) {
      rest = rest.replace(re, (wert) => {
        const inDoks = quellen.map((q, i) => (enthaeltWert(q, art, wert) ? i + 1 : 0)).filter(Boolean);
        let status = 'belegt';
        if (inDoks.length === 0) status = referenz && enthaeltWert(referenz, art, wert) ? 'aus Referenz' : 'nicht gefunden';
        else if (verweise.length && !verweise.some((v) => inDoks.includes(v))) status = 'andere Quelle';
        werte.push({ art, wert, zeile: index + 1, kontext: roh.trim().slice(0, 160), status, inDoks, verweise });
        return ' ';
      });
    }
  });

  const zaehle = (re) => (String(entwurf).match(re) || []).length;
  const marker = {
    fehlt: zaehle(/\[FEHLT\b/g),
    unklar: zaehle(/\[UNKLAR\b/g),
    tabellenwert: zaehle(/\[TABELLENWERT PRÜFEN\]/g),
  };

  if (/<\/?think>/i.test(entwurf)) warnungen.push('Der Entwurf enthält Denktext des Modells (<think>).');

  const nichtGefunden = werte.filter((w) => w.status === 'nicht gefunden');
  const andereQuelle = werte.filter((w) => w.status === 'andere Quelle');
  const ausReferenz = werte.filter((w) => w.status === 'aus Referenz');
  return {
    zusammenfassung: {
      werteGeprueft: werte.length,
      werteBelegt: werte.length - nichtGefunden.length - andereQuelle.length - ausReferenz.length,
      werteNichtGefunden: nichtGefunden.length,
      werteAndereQuelle: andereQuelle.length,
      werteAusReferenz: ausReferenz.length,
      warnungen: warnungen.length,
      auffaellig: nichtGefunden.length + andereQuelle.length + warnungen.length > 0,
    },
    nichtGefunden,
    andereQuelle,
    ausReferenz,
    marker,
    warnungen,
    hinweis: 'Automatische Prüfung im Programm. Sie findet nicht alle Fehler und ersetzt nicht die Kontrolle am Original.',
  };
}

module.exports = { pruefeEntwurf, normalisiere };
