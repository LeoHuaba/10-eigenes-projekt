'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { starteModellserver, starteApp, json } = require('./hilfe.js');

const MODELLE = { data: [{ id: 'qwen/qwen3.5-9b' }, { id: 'mistralai/voxtral-mini-3b' }] };

async function mitUmgebung(handler, fn) {
  const modell = await starteModellserver(handler);
  const app = await starteApp({ LLM_URL: modell.url, LLM_MODEL: 'qwen/qwen3.5-9b' });
  try { await fn(app, modell); } finally { await app.stoppen(); await modell.schliessen(); }
}

const audioSenden = (app) => fetch(`${app.basis}/api/transkribieren`, {
  method: 'POST', headers: { 'X-Dateiname': 'aufnahme.wav' }, body: Buffer.alloc(2000),
});

test('Voxtral wird ohne STT_MODEL automatisch erkannt', async () => {
  await mitUmgebung((req, body, res) => {
    if (req.url === '/v1/models') return json(res, 200, MODELLE);
    json(res, 404, {});
  }, async (app) => {
    const s = await fetch(`${app.basis}/api/status`).then((r) => r.json());
    assert.equal(s.sttModell, 'mistralai/voxtral-mini-3b');
    assert.equal(s.sttErreichbar, true);
  });
});

test('Transkription weicht bei 415 auf die Chat-Schnittstelle aus', async () => {
  await mitUmgebung((req, body, res) => {
    if (req.url === '/v1/models') return json(res, 200, MODELLE);
    if (req.url === '/v1/audio/transcriptions') return json(res, 415, { error: { message: 'Unsupported Media Type' } });
    if (req.url === '/v1/chat/completions') return json(res, 200, { choices: [{ message: { content: 'Transkript' } }] });
    json(res, 404, {});
  }, async (app, modell) => {
    const r = await audioSenden(app);
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { text: 'Transkript' });
    const chat = modell.anfragen.find((a) => a.url === '/v1/chat/completions');
    assert.equal(JSON.parse(chat.body).model, 'mistralai/voxtral-mini-3b');
  });
});

test('zu lange Aufnahme ergibt 413 mit verständlicher Meldung', async () => {
  await mitUmgebung((req, body, res) => {
    if (req.url === '/v1/models') return json(res, 200, MODELLE);
    if (req.url === '/v1/audio/transcriptions') return json(res, 415, {});
    if (req.url === '/v1/chat/completions') return json(res, 400, { error: { message: 'The number of tokens to keep from the initial prompt is greater than the context length' } });
    json(res, 404, {});
  }, async (app) => {
    const r = await audioSenden(app);
    assert.equal(r.status, 413);
    assert.match((await r.json()).fehler, /zu lang/);
  });
});

// ---------- Task 3: Strukturieren und gemeinsames Streaming ----------
const fs = require('node:fs');
const path = require('node:path');

function sseAntwort(res, teile) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  for (const t of teile) res.write('data: ' + JSON.stringify({ choices: [t] }) + '\n\n');
  res.end('data: [DONE]\n\n');
}
const ereignisse = async (r) => (await r.text()).split('\n').filter(Boolean).map((z) => JSON.parse(z));
const strukturieren = (app, body) => fetch(`${app.basis}/api/strukturieren`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

test('Strukturieren streamt Text und Ende, mit Anweisung und Datum', async () => {
  await mitUmgebung((req, body, res) => {
    if (req.url === '/v1/models') return json(res, 200, MODELLE);
    if (req.url === '/v1/chat/completions') {
      return sseAntwort(res, [{ delta: { reasoning_content: 'denke' } }, { delta: { content: '## 1. Angaben' } }, { delta: {}, finish_reason: 'stop' }]);
    }
    json(res, 404, {});
  }, async (app, modell) => {
    const r = await strukturieren(app, { transkript: 'Knie rechts null null hundertzwanzig', datum: '20.11.2026' });
    assert.equal(r.status, 200);
    const e = await ereignisse(r);
    assert.ok(e.some((x) => x.art === 'text' && x.d.includes('## 1. Angaben')));
    assert.deepEqual(e.find((x) => x.art === 'ende').grund, 'stop');
    const anfrage = JSON.parse(modell.anfragen.find((a) => a.url === '/v1/chat/completions').body);
    const anweisung = fs.readFileSync(path.join(__dirname, '..', 'grundlagen/hilfen/aktuelle-untersuchung-strukturieren.md'), 'utf8');
    assert.ok(anfrage.messages[0].content.startsWith(anweisung.slice(0, 200)));
    assert.ok(anfrage.messages[1].content.includes('Untersuchungsdatum: 20.11.2026'));
  });
});

test('Strukturieren meldet erschöpften Kontext als Ende mit Grund length', async () => {
  await mitUmgebung((req, body, res) => {
    if (req.url === '/v1/models') return json(res, 200, MODELLE);
    if (req.url === '/v1/chat/completions') return sseAntwort(res, [{ delta: { content: 'Teil' } }, { delta: {}, finish_reason: 'length' }]);
    json(res, 404, {});
  }, async (app) => {
    const e = await ereignisse(await strukturieren(app, { transkript: 'Text', datum: '20.11.2026' }));
    assert.equal(e.find((x) => x.art === 'ende').grund, 'length');
  });
});

test('Strukturieren lehnt leeres Transkript mit 400 ab', async () => {
  await mitUmgebung((req, body, res) => json(res, req.url === '/v1/models' ? 200 : 404, MODELLE), async (app) => {
    const r = await strukturieren(app, { transkript: '   ', datum: '20.11.2026' });
    assert.equal(r.status, 400);
  });
});

test('Gutachten streamt weiterhin Text und Ende', async () => {
  await mitUmgebung((req, body, res) => {
    if (req.url === '/v1/models') return json(res, 200, MODELLE);
    if (req.url === '/v1/chat/completions') return sseAntwort(res, [{ delta: { content: '# Entwurf' } }, { delta: {}, finish_reason: 'stop' }]);
    json(res, 404, {});
  }, async (app) => {
    const r = await fetch(`${app.basis}/api/gutachten`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ befunde: [{ name: 'a.md', text: 'Befund' }] }),
    });
    const e = await ereignisse(r);
    assert.ok(e.some((x) => x.art === 'text' && x.d === '# Entwurf'));
    assert.equal(e.find((x) => x.art === 'ende').grund, 'stop');
  });
});

// ---------- Final review: Zeitgrenze der Transkription ----------
test('Zeitgrenze der Transkription ergibt 504 statt Hängen', async () => {
  const modell = await starteModellserver((req, body, res) => {
    if (req.url === '/v1/models') return json(res, 200, MODELLE);
    if (req.url === '/v1/audio/transcriptions') return json(res, 415, {});
    // Chat antwortet nie
  });
  const app = await starteApp({ LLM_URL: modell.url, LLM_MODEL: 'qwen/qwen3.5-9b', TRANSKRIPTION_ZEITGRENZE_MS: '500' });
  try {
    const r = await fetch(`${app.basis}/api/transkribieren`, {
      method: 'POST', headers: { 'X-Dateiname': 'aufnahme.wav' }, body: Buffer.alloc(2000), signal: AbortSignal.timeout(5000),
    });
    assert.equal(r.status, 504);
    assert.match((await r.json()).fehler, /zu lang|zu langsam/);
  } finally {
    await app.stoppen();
    modell.schliessen();
  }
});

// ---------- Weg B: eigene Spracherkennung (whisper.cpp) neben LM Studio ----------
async function mitWhisper(whisperHandler, fn, extra = {}) {
  const llm = await starteModellserver((req, body, res) => {
    if (req.url === '/v1/models') return json(res, 200, { data: [{ id: 'qwen/qwen3.5-9b' }] });
    json(res, 404, {});
  });
  const whisper = await starteModellserver(whisperHandler);
  const app = await starteApp({ LLM_URL: llm.url, LLM_MODEL: 'qwen/qwen3.5-9b', STT_URL: whisper.url, ...extra });
  try { await fn(app, whisper); } finally { await app.stoppen(); await whisper.schliessen(); await llm.schliessen(); }
}
const whisperServer = (req, body, res) => {
  if (req.url === '/' && req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<html>whisper.cpp server</html>'); }
  if (req.url === '/v1/audio/transcriptions' && req.method === 'POST') return json(res, 200, { text: ' Patientin berichtet Schmerzen. ' });
  json(res, 404, { error: 'not found' });
};

test('eigene Spracherkennung ohne Modellliste (whisper-server) gilt als erreichbar', async () => {
  await mitWhisper(whisperServer, async (app) => {
    const s = await fetch(`${app.basis}/api/status`).then((r) => r.json());
    assert.equal(s.sttModell, 'whisper');
    assert.equal(s.sttErreichbar, true);
  });
});

test('Transkription über whisper-server liefert Text, Sprache Deutsch', async () => {
  await mitWhisper(whisperServer, async (app, whisper) => {
    const r = await audioSenden(app);
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { text: 'Patientin berichtet Schmerzen.' });
    const anfrage = whisper.anfragen.find((a) => a.url === '/v1/audio/transcriptions');
    assert.match(anfrage.body.toString('latin1'), /name="language"\r\n\r\nde/);
  });
});

test('Modell-Server ohne Audio-Unterstützung (LM Studio) ergibt verständliche Meldung', async () => {
  await mitUmgebung((req, body, res) => {
    if (req.url === '/v1/models') return json(res, 200, MODELLE);
    if (req.url === '/v1/audio/transcriptions') return json(res, 415, { error: { message: "Unsupported Media Type. POST requests must use 'application/json'" } });
    if (req.url === '/v1/chat/completions') return json(res, 400, { error: "Invalid 'content': 'content' objects must have a 'type' field that is either 'text' or 'image_url'." });
    json(res, 404, {});
  }, async (app) => {
    const r = await audioSenden(app);
    assert.equal(r.status, 502);
    assert.match((await r.json()).fehler, /nimmt keine Audiodaten an/);
  });
});

test('eigene Spracherkennung: Fehlertext wird durchgereicht, keine Chat-Anfrage', async () => {
  await mitWhisper((req, body, res) => {
    if (req.url === '/' && req.method === 'GET') { res.writeHead(200); return res.end('ok'); }
    if (req.url === '/v1/audio/transcriptions') return json(res, 500, { error: 'Transkription fehlgeschlagen (Details im Whisper-Fenster)' });
    json(res, 404, { error: 'not found' });
  }, async (app, whisper) => {
    const r = await audioSenden(app);
    assert.equal(r.status, 502);
    assert.match((await r.json()).fehler, /Details im Whisper-Fenster/);
    assert.equal(whisper.anfragen.some((a) => a.url === '/v1/chat/completions'), false);
  });
});
