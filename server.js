// Gutachten-Assistent – Server für den AKKI-Hackathon-Prototyp.
// Start: node --env-file=.env server.js
//
// - Liefert die Oberfläche aus public/.
// - GET  /api/status     Modell erreichbar? Vorgabe vorhanden?
// - POST /api/gutachten  Entwurf erstellen (Text wird gestreamt)
// - POST /api/pruefen    Entwurf im Programm prüfen (Zahlen, Daten, Gliederung, gesperrte Felder)
//
// Datenschutz: Hochgeladene Texte und Entwürfe werden weder gespeichert noch geloggt.

'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const kern = require('./kern');

const PORT = Number(process.env.PORT || 3000);
const OEFFENTLICH = path.join(__dirname, 'public');
const MAX_BODY_BYTES = 3 * 1024 * 1024;

const TYPEN = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendeJson(res, status, daten) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(daten));
}

function leseKoerper(req) {
  return new Promise((resolve, reject) => {
    const teile = [];
    let groesse = 0;
    req.on('data', (t) => {
      groesse += t.length;
      if (groesse > MAX_BODY_BYTES) {
        reject(new kern.KernFehler('Die Dokumente sind zu groß (höchstens 3 MB zusammen).', 413));
        req.destroy();
        return;
      }
      teile.push(t);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(teile).toString('utf8') || '{}'));
      } catch {
        reject(new kern.KernFehler('Die Anfrage ist ungültig.', 400));
      }
    });
    req.on('error', () => reject(new kern.KernFehler('Die Anfrage wurde unterbrochen.', 400)));
  });
}

async function statisch(req, res) {
  const url = new URL(req.url, 'http://x');
  const datei = path.normalize(path.join(OEFFENTLICH, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
  if (!datei.startsWith(OEFFENTLICH + path.sep)) return sendeJson(res, 404, { fehler: 'Nicht gefunden.' });
  try {
    const inhalt = await fs.readFile(datei);
    res.writeHead(200, { 'Content-Type': TYPEN[path.extname(datei)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(inhalt);
  } catch {
    sendeJson(res, 404, { fehler: 'Nicht gefunden.' });
  }
}

async function status(req, res) {
  const e = kern.einstellungen();
  const [m, vorgabe] = await Promise.all([kern.modellStatus(e), kern.leseVorgabe()]);
  sendeJson(res, 200, {
    modell: e.modell,
    server: kern.serverName(e.url),
    modellErreichbar: m.serverErreichbar && m.modellVorhanden,
    serverErreichbar: m.serverErreichbar,
    vorgabeAusgefuellt: kern.vorgabeAusgefuellt(vorgabe),
    zusatzregelnA6: e.zusatzA6,
    kontextfenster: e.numCtx,
  });
}

async function gutachten(req, res) {
  const daten = await leseKoerper(req);
  const abbruch = new AbortController();
  res.on('close', () => { if (!res.writableEnded) abbruch.abort(); });

  const start = Date.now();
  const strom = kern.erzeugeEntwurf(daten.befunde, { signal: abbruch.signal });
  let begonnen = false;
  try {
    for await (const teil of strom) {
      if (teil.text) {
        if (!begonnen) {
          res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
          begonnen = true;
        }
        res.write(teil.text);
      }
      if (teil.fertig) {
        const s = teil.statistik || {};
        // Nur Kennzahlen ins Log, nie Inhalte.
        console.log(`Entwurf erstellt: ${daten.befunde.length} Dokument(e), ${s.promptTokens ?? '?'} Tokens gelesen, ` +
          `${s.antwortTokens ?? '?'} geschrieben, ${Math.round((Date.now() - start) / 1000)} s` +
          (s.moeglicherweiseAbgeschnitten ? ' – WARNUNG: Kontextfenster voll' : ''));
        if (s.moeglicherweiseAbgeschnitten && begonnen) {
          res.write('\n\n[Warnung des Programms: Das Kontextfenster war voll – die Unterlagen wurden möglicherweise nicht vollständig gelesen.]\n');
        }
      }
    }
    if (!begonnen) throw new kern.KernFehler('Das Modell hat keinen Text geliefert.', 502);
    res.end();
  } catch (f) {
    if (f.name === 'AbortError') return;
    if (!begonnen) throw f;
    // Mitten im Text: deutlich markieren, damit kein halber Entwurf unbemerkt bleibt.
    res.end(`\n\n[Abbruch: ${f instanceof kern.KernFehler ? f.message : 'Die Erstellung wurde unterbrochen.'}]\n`);
  }
}

async function pruefen(req, res) {
  const daten = await leseKoerper(req);
  if (typeof daten.entwurf !== 'string' || !Array.isArray(daten.befunde)) {
    throw new kern.KernFehler('Für die Prüfung fehlen Entwurf oder Dokumente.', 400);
  }
  const vorgabe = await kern.leseVorgabe();
  sendeJson(res, 200, kern.pruefeEntwurf(daten.entwurf, daten.befunde, vorgabe));
}

const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://x');
    if (req.method === 'GET' && pathname === '/api/status') return await status(req, res);
    if (req.method === 'POST' && pathname === '/api/gutachten') return await gutachten(req, res);
    if (req.method === 'POST' && pathname === '/api/pruefen') return await pruefen(req, res);
    if (req.method === 'GET' && !pathname.startsWith('/api/')) return await statisch(req, res);
    sendeJson(res, 404, { fehler: 'Nicht gefunden.' });
  } catch (f) {
    const bekannt = f instanceof kern.KernFehler;
    if (!bekannt) console.error('Interner Fehler:', f.name); // keine Inhalte loggen
    if (res.headersSent) return res.end();
    sendeJson(res, bekannt ? f.status : 500, { fehler: bekannt ? f.message : 'Es ist ein Fehler aufgetreten. Bitte erneut versuchen.' });
  }
});
server.requestTimeout = 0; // Entwürfe können einige Minuten dauern

server.listen(PORT, async () => {
  const e = kern.einstellungen();
  const wlan = Object.values(os.networkInterfaces()).flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => `http://${a.address}:${PORT}`);
  const m = await kern.modellStatus(e);
  console.log('Gutachten-Assistent läuft.');
  console.log(`  Auf diesem Laptop:  http://localhost:${PORT}`);
  if (wlan.length) console.log(`  Im selben WLAN:     ${wlan.join('  ')}`);
  console.log(`  Modell: ${e.modell} auf ${kern.serverName(e.url)} – ` +
    (m.modellVorhanden ? 'erreichbar' : m.serverErreichbar ? 'Server erreichbar, Modell fehlt' : 'NICHT erreichbar'));
  console.log(`  Zusatzregeln A6: ${e.zusatzA6 ? 'an' : 'aus'} · Kontextfenster: ${e.numCtx} Tokens`);
});
