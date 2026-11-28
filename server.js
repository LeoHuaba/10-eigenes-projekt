// Gutachten-Assistent – Server für den AKKI-Hackathon-Prototyp.
// Start: node --env-file=.env server.js
//
// - Liefert die Oberfläche aus public/.
// - GET  /api/status     Modell erreichbar? Vorgabe vorhanden?
// - POST /api/gutachten  Entwurf erstellen (Text wird gestreamt)
// - POST /api/pruefen    Entwurf im Programm prüfen (Zahlen, Daten, Gliederung, gesperrte Felder)
// - POST /api/diktat     Tonaufnahme an Whisper (Sprache zu Text) weiterreichen, Umschrift zurückgeben
//
// Datenschutz: Hochgeladene Texte, Tonaufnahmen und Entwürfe werden weder gespeichert noch geloggt.

'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const kern = require('./kern');

const PORT = Number(process.env.PORT || 3000);
const OEFFENTLICH = path.join(__dirname, 'public');
const MAX_BODY_BYTES = 3 * 1024 * 1024;
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
// Whisper-Server (auf RunPod über den SSH-Tunnel): siehe runpod/whisper_server.py
const WHISPER_URL = String(process.env.WHISPER_URL || 'http://127.0.0.1:11436').replace(/\/+$/, '');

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

async function whisperStatus() {
  try {
    const r = await fetch(`${WHISPER_URL}/status`, { signal: AbortSignal.timeout(3000) });
    const d = await r.json();
    return { verfuegbar: d.bereit === true, modell: d.modell || '' };
  } catch {
    return { verfuegbar: false, modell: '' };
  }
}

async function status(req, res) {
  const e = kern.einstellungen();
  const [m, vorgabe, w] = await Promise.all([kern.modellStatus(e), kern.leseVorgabe(), whisperStatus()]);
  sendeJson(res, 200, {
    diktatVerfuegbar: w.verfuegbar,
    diktatModell: w.modell,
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

// Tonaufnahme als Rohdaten lesen (nur im Arbeitsspeicher, wird nicht gespeichert).
function leseAudio(req) {
  return new Promise((resolve, reject) => {
    const teile = [];
    let groesse = 0;
    req.on('data', (t) => {
      groesse += t.length;
      if (groesse > MAX_AUDIO_BYTES) {
        reject(new kern.KernFehler('Die Aufnahme ist zu groß (höchstens 25 MB, etwa 20 Minuten).', 413));
        req.destroy();
        return;
      }
      teile.push(t);
    });
    req.on('end', () => resolve(Buffer.concat(teile)));
    req.on('error', () => reject(new kern.KernFehler('Die Aufnahme wurde unterbrochen.', 400)));
  });
}

async function diktat(req, res) {
  const audio = await leseAudio(req);
  if (!audio.length) throw new kern.KernFehler('Die Aufnahme ist leer.', 400);
  let antwort;
  try {
    antwort = await fetch(`${WHISPER_URL}/transkribieren`, {
      method: 'POST',
      headers: { 'Content-Type': req.headers['content-type'] || 'application/octet-stream' },
      body: audio,
      signal: AbortSignal.timeout(10 * 60 * 1000),
    });
  } catch {
    throw new kern.KernFehler('Die Spracherkennung ist nicht erreichbar. Läuft der RunPod-Pod und der Tunnel (Port 11436)?', 502);
  }
  let d = {};
  try { d = await antwort.json(); } catch {}
  if (!antwort.ok) throw new kern.KernFehler(d.fehler || 'Die Spracherkennung ist fehlgeschlagen.', 502);
  // Nur Kennzahlen ins Log, nie Inhalte.
  console.log(`Diktat umgeschrieben: ${d.audioSekunden ?? '?'} s Aufnahme in ${d.rechenSekunden ?? '?'} s`);
  sendeJson(res, 200, { text: d.text || '', audioSekunden: d.audioSekunden, rechenSekunden: d.rechenSekunden, modell: d.modell });
}

// Einfacher Passwortschutz (Basic Auth) für den Zugriff im WLAN.
// Aktiv, sobald APP_PASSWORT in der .env gesetzt ist. Benutzername: APP_BENUTZER (Standard "team").
const APP_BENUTZER = process.env.APP_BENUTZER || 'team';
const APP_PASSWORT = process.env.APP_PASSWORT || '';

function gleich(a, b) {
  const x = crypto.createHash('sha256').update(a).digest();
  const y = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(x, y);
}

function zugangErlaubt(req) {
  if (!APP_PASSWORT) return true;
  const kopf = req.headers.authorization || '';
  if (!kopf.startsWith('Basic ')) return false;
  const text = Buffer.from(kopf.slice(6), 'base64').toString('utf8');
  const trenner = text.indexOf(':');
  if (trenner < 0) return false;
  const benutzerOk = gleich(text.slice(0, trenner), APP_BENUTZER);
  const passwortOk = gleich(text.slice(trenner + 1), APP_PASSWORT);
  return benutzerOk && passwortOk;
}

const server = http.createServer(async (req, res) => {
  if (!zugangErlaubt(req)) {
    res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Gutachten-Assistent", charset="UTF-8"', 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Bitte mit Benutzername und Passwort anmelden.');
  }
  try {
    const { pathname } = new URL(req.url, 'http://x');
    if (req.method === 'GET' && pathname === '/api/status') return await status(req, res);
    if (req.method === 'POST' && pathname === '/api/gutachten') return await gutachten(req, res);
    if (req.method === 'POST' && pathname === '/api/pruefen') return await pruefen(req, res);
    if (req.method === 'POST' && pathname === '/api/diktat') return await diktat(req, res);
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

// HOST=127.0.0.1 begrenzt den Server auf diesen Rechner (z. B. für Tests ohne Passwort); Standard: alle Netzwerke.
server.listen(PORT, process.env.HOST || undefined, async () => {
  const e = kern.einstellungen();
  const nurLokal = /^(127\.|localhost$|::1$)/.test(process.env.HOST || '');
  const wlan = nurLokal ? [] : Object.values(os.networkInterfaces()).flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => `http://${a.address}:${PORT}`);
  const m = await kern.modellStatus(e);
  console.log('Gutachten-Assistent läuft.');
  console.log(`  Auf diesem Laptop:  http://localhost:${PORT}`);
  if (wlan.length) console.log(`  Im selben WLAN:     ${wlan.join('  ')}`);
  console.log(`  Modell: ${e.modell} auf ${kern.serverName(e.url)} – ` +
    (m.modellVorhanden ? 'erreichbar' : m.serverErreichbar ? 'Server erreichbar, Modell fehlt' : 'NICHT erreichbar'));
  if (nurLokal) console.log('  Nur auf diesem Rechner erreichbar (HOST=' + process.env.HOST + ')');
  console.log(APP_PASSWORT ? `  Passwortschutz: an (Benutzer "${APP_BENUTZER}")`
    : nurLokal ? '  Passwortschutz: aus (nur lokal erreichbar)' : '  Passwortschutz: AUS – jeder im WLAN hat Zugriff (APP_PASSWORT in .env setzen)');
  console.log(`  Zusatzregeln A6: ${e.zusatzA6 ? 'an' : 'aus'} · Kontextfenster: ${e.numCtx} Tokens`);
});
