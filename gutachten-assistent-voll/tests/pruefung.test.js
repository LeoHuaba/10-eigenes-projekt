'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pruefeEntwurf } = require('../pruefung.js');

const befunde = [
  { name: 'a.md', text: 'Unfall am 07.09.2025. OSG rechts 10 - 0 - 30.' },
  { name: 'b.md', text: 'Diagnose S82.6 rechts. Kontrolle am 28.10.2025, Umfang 24 cm.' },
];

test('belegter Wert mit passendem Verweis', () => {
  const b = pruefeEntwurf('Kontrolle am 28.10.2025 (Dok. 2).', befunde);
  assert.equal(b.zusammenfassung.werteNichtGefunden, 0);
  assert.equal(b.zusammenfassung.werteBelegt, 1);
});

test('erfundener ICD-Code wird gemeldet', () => {
  const b = pruefeEntwurf('Diagnose: S93.2 rechts.', befunde);
  assert.deepEqual(b.nichtGefunden.map((w) => w.wert), ['S93.2']);
});

test('Neutral-Null-Wert mit anderer Schreibweise gilt als belegt', () => {
  const b = pruefeEntwurf('OSG rechts 10-0-30 (Dok. 1).', befunde);
  assert.equal(b.zusammenfassung.werteNichtGefunden, 0);
});

test('Wert nur in den Orientierungswerten gilt als aus Referenz', () => {
  const b = pruefeEntwurf('Vorschlag: 3/20 Beinwert.', befunde, { referenzText: 'Beinwert bei Bewegungseinschränkung OSG 3/20' });
  assert.equal(b.zusammenfassung.werteNichtGefunden, 0);
  assert.ok(b.ausReferenz.length >= 1);
});

test('Wert aus anderem Dokument als angegeben', () => {
  const b = pruefeEntwurf('Umfang 24 cm (Dok. 1).', befunde);
  assert.equal(b.andereQuelle.length, 1);
});

test('Verweis auf nicht vorhandenes Dokument und Denktext werden gewarnt', () => {
  const b = pruefeEntwurf('Siehe Dok. 5.\n<think>x</think>', befunde);
  assert.ok(b.warnungen.some((w) => /Dok\. 5/.test(w)));
  assert.ok(b.warnungen.some((w) => /Denktext/.test(w)));
});

test('Marker werden gezählt', () => {
  const b = pruefeEntwurf('[FEHLT: Größe] [UNKLAR: Seite] [TABELLENWERT PRÜFEN]', befunde);
  assert.deepEqual(b.marker, { fehlt: 1, unklar: 1, tabellenwert: 1 });
});

test('Final F3: Verweise, Paragraphen, Listen und Datumsformat erzeugen keine Fehlalarme', () => {
  const b = pruefeEntwurf([
    'Siehe Dok. 1 und 2.',
    'Siehe Dokumente 1-2.',
    'Unfall (Dok. 1, Seite 3).',
    'Nach § 56 Abs. 2 SGB VII.',
    'Laut Anlage 2, Ziffer 4, Nr. 5 und Tabelle 3.',
    '- 3. Kontrolle',
    'Unfall am 7.9.2025 (Dok. 1).',
  ].join('\n'), befunde);
  assert.deepEqual(b.nichtGefunden.map((w) => w.wert), []);
});
