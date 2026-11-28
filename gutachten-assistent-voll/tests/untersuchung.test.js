'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { untersuchungsDatum, dokumentName, strukturNachricht, ANWEISUNG_DATEI } = require('../untersuchung.js');

const JETZT = new Date('2026-11-27T12:00:00Z');

test('Datum der Audiodatei wird übernommen', () => {
  assert.equal(untersuchungsDatum(Date.UTC(2026, 10, 20, 10), JETZT), '20.11.2026');
});

test('ohne Dateidatum gilt heute', () => {
  assert.equal(untersuchungsDatum(undefined, JETZT), '27.11.2026');
});

test('ungültiges Dateidatum ergibt heute', () => {
  assert.equal(untersuchungsDatum(NaN, JETZT), '27.11.2026');
});

test('Dateidatum in der Zukunft ergibt heute', () => {
  assert.equal(untersuchungsDatum(Date.UTC(2027, 0, 1), JETZT), '27.11.2026');
});

test('Dokumentname hat den festgelegten Wortlaut', () => {
  assert.equal(dokumentName('20.11.2026'), 'Aktuelle Untersuchung vom 20.11.2026 (Diktat, ärztlich geprüft)');
});

test('Nachricht an das Modell enthält Datum und Transkript unverändert', () => {
  const n = strukturNachricht('Knie rechts null null hundertzwanzig', '20.11.2026');
  assert.ok(n.includes('Untersuchungsdatum: 20.11.2026'));
  assert.ok(n.includes('Knie rechts null null hundertzwanzig'));
});

test('Anweisungsdatei liegt im Unterordner grundlagen/hilfen', () => {
  assert.equal(ANWEISUNG_DATEI, 'grundlagen/hilfen/aktuelle-untersuchung-strukturieren.md');
});
