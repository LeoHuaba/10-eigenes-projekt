// Hilfsfunktionen für das Audiomodul „Aktuelle Untersuchung“.
// Medizinische Inhalte (die Anweisung zum Strukturieren) stehen NICHT hier,
// sondern in grundlagen/hilfen/aktuelle-untersuchung-strukturieren.md.

'use strict';

const ANWEISUNG_DATEI = 'grundlagen/hilfen/aktuelle-untersuchung-strukturieren.md';

function formatiere(datum) {
  return datum.toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric' });
}

// Datum der Audiodatei, wenn gültig und nicht in der Zukunft; sonst heute.
function untersuchungsDatum(lastModifiedMs, jetzt = new Date()) {
  const ms = Number(lastModifiedMs);
  if (Number.isFinite(ms) && ms > 0 && ms <= jetzt.getTime()) return formatiere(new Date(ms));
  return formatiere(jetzt);
}

function dokumentName(datum) {
  return `Aktuelle Untersuchung vom ${datum} (Diktat, ärztlich geprüft)`;
}

function strukturNachricht(transkript, datum) {
  return `Untersuchungsdatum: ${datum}\n\n=== Transkript der Aufnahme (Gespräch und diktierte Befunde) ===\n\n${transkript.trim()}`;
}

module.exports = { ANWEISUNG_DATEI, untersuchungsDatum, dokumentName, strukturNachricht };
