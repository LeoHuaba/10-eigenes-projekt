// Gutachten-Assistent – Prototyp für den AKKI Hackathon 2026
// Start: node --env-file=.env server.js
// Datenschutz: Befunde und Gutachten werden weder gespeichert noch geloggt.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 3000;
const LLM_URL = (process.env.LLM_URL || 'http://localhost:1235/v1').replace(/\/+$/, '');
const LLM_MODEL = process.env.LLM_MODEL || 'qwen/qwen3.5-9b';
const LLM_API_KEY = process.env.LLM_API_KEY || ''; // optional, nur falls der Modell-Server einen Schlüssel verlangt
// Wie „zufällig“ das Modell formuliert (niedriger = näher an den Unterlagen). Leer = Einstellung des Modell-Servers.
const LLM_TEMPERATURE = process.env.LLM_TEMPERATURE ? Number(process.env.LLM_TEMPERATURE) : null;
// Modell-Server: 'openai' (LM Studio, Bionic, vLLM) oder 'ollama' (z. B. RunPod); leer = automatisch erkennen
const LLM_BACKEND = (process.env.LLM_BACKEND || '').toLowerCase();
// Kontextlänge für Ollama (Ollama schneidet sonst still auf 2.048–4.096 Token ab)
const LLM_KONTEXT = Number(process.env.LLM_KONTEXT) || 65536;
// Nachdenken beim Gutachten: an (Standard) oder aus. Mit qwen3.8:27b über Ollama bricht der Entwurf mit
// Nachdenken nach ca. 21.000 Token ab (Test 28.11.2026); ohne Nachdenken wird er vollständig.
const GUTACHTEN_DENKEN = !/^(aus|nein|false|0)$/i.test(String(process.env.GUTACHTEN_DENKEN || 'an').trim());
// Modell für das Ablesen gescannter PDF-Seiten (muss Bilder verstehen)
const VISION_MODEL = process.env.VISION_MODEL || '';
// Vorgaben (Anweisungen an das Modell) liegen im Ordner grundlagen/. Welche Standard ist, steht in .env.
const GRUNDLAGEN = path.join(__dirname, 'grundlagen');
const VORGABE_STANDARD = path.basename(process.env.VORGABE_DATEI || 'anleitung-orthopaedisches-gutachten.md');
const VORGABE_TITEL = {
  'anleitung-orthopaedisches-gutachten.md': 'Grundlagen der Begutachtung (mit begründetem Bewertungsvorschlag)',
  'gutachten-nach-aktenlage.md': 'Gutachten nach Aktenlage (Fließtext, ohne Bewertung)',
};
const MARKER_LEER = 'NOCH NICHT AUSGEFÜLLT';
const MAX_BODY = 5 * 1024 * 1024; // 5 MB für alle Befunde zusammen
const MAX_AUDIO = 200 * 1024 * 1024; // 200 MB pro Audiodatei

// Spracherkennung (Voxtral). Standard: derselbe lokale Server wie das Sprachmodell.
const STT_URL = (process.env.STT_URL || LLM_URL).replace(/\/+$/, '');
const STT_MODEL = process.env.STT_MODEL || '';
// Höchstdauer einer Transkription (Standard 15 Minuten)
const TRANSKRIPTION_ZEITGRENZE_MS = Number(process.env.TRANSKRIPTION_ZEITGRENZE_MS) || 15 * 60 * 1000;
const AUDIO_FORMATE = ['mp3', 'wav', 'm4a', 'ogg', 'oga', 'opus', 'webm', 'flac', 'mp4', 'aac'];

const { erstelleDocx } = require('./word.js');
const { ANWEISUNG_DATEI, untersuchungsDatum, strukturNachricht } = require('./untersuchung.js');
const { pruefeEntwurf } = require('./pruefung.js');

// Wissensmodule je Körperregion (Ordner literatur/regionen/, aus dem Framework des Teams)
const REGIONEN_ORDNER = path.join(__dirname, 'literatur', 'regionen');
const RECHTSGEBIETE = {
  'guv-mde': 'Gesetzliche Unfallversicherung – MdE',
  'puv-invaliditaet': 'Private Unfallversicherung – Invalidität',
  'sgb9-gdb': 'Schwerbehindertenrecht – GdB',
};
function regionenListe() {
  try {
    return JSON.parse(fs.readFileSync(path.join(REGIONEN_ORDNER, 'regionen.json'), 'utf8')).regionen || [];
  } catch {
    return [];
  }
}
// Lädt nur die Module der gewählten Region (Messregeln immer, Orientierungswerte nur für das gewählte Rechtsgebiet)
function ladeRegionsmodule(kuerzel, rechtsgebiet) {
  const region = regionenListe().find((r) => r.kuerzel === kuerzel);
  if (!region) return { text: '', teile: [] };
  const teile = [];
  if (region.teile.messregeln) teile.push(region.teile.messregeln);
  if (rechtsgebiet && RECHTSGEBIETE[rechtsgebiet] && region.teile[rechtsgebiet]) teile.push(region.teile[rechtsgebiet]);
  const texte = [];
  for (const t of teile) {
    const datei = path.join(REGIONEN_ORDNER, path.normalize(t.datei).replace(/^(\.\.[\/\\])+/, ''));
    if (!datei.startsWith(REGIONEN_ORDNER)) continue;
    try { texte.push(fs.readFileSync(datei, 'utf8').trim()); } catch { /* fehlt */ }
  }
  if (!texte.length) return { text: '', teile: [] };
  const text = '\n\n---\n\n# Zugeschaltete Wissensmodule – Region: ' + region.name + '\n\n' +
    'Die folgenden Module stammen aus dem Framework des Teams und ergänzen die Vorgabe oben; sie ersetzen sie nicht. ' +
    'Abschnittsnummern in den Modulen beziehen sich auf die Gliederung „Gutachten nach Aktenlage“ (13 Abschnitte). ' +
    'Bei einer anderen Gliederung gilt der inhaltlich passende Abschnitt.\n\n' + texte.join('\n\n---\n\n');
  return { text, teile: teile.map((t) => t.titel), region: region.name };
}

// Fachliteratur als Referenz (Ordner referenz/, durchsucht mit dem lokalen Embedding-Modell)
const REFERENZ_ABSCHNITTE = Number(process.env.REFERENZ_ABSCHNITTE) || 6;
const referenz = require('./referenz.js').erstelle({
  ordner: path.join(__dirname, 'referenz'),
  url: (process.env.EMBED_URL || LLM_URL).replace(/\/+$/, ''),
  modell: process.env.EMBED_MODEL || 'text-embedding-nomic-embed-text-v1.5',
  kopfzeilen: () => llmHeaders(),
});

const INDEX_HTML = path.join(__dirname, 'public', 'index.html');

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function vorgabenListe() {
  let dateien = [];
  try {
    dateien = fs.readdirSync(GRUNDLAGEN).filter((d) => d.toLowerCase().endsWith('.md'));
  } catch { /* Ordner fehlt */ }
  return dateien.map((datei) => ({ datei, titel: VORGABE_TITEL[datei] || datei.replace(/\.md$/i, '') }));
}

function leseVorgabe(datei) {
  // Nur Dateien direkt aus grundlagen/ zulassen
  const name = path.basename(datei || VORGABE_STANDARD);
  if (!vorgabenListe().some((v) => v.datei === name)) return { text: '', ausgefuellt: false, datei: name };
  try {
    const text = fs.readFileSync(path.join(GRUNDLAGEN, name), 'utf8');
    return { text, ausgefuellt: !text.includes(MARKER_LEER), datei: name };
  } catch {
    return { text: '', ausgefuellt: false, datei: name };
  }
}

function leseRoh(req, max = MAX_BODY) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > max) {
        reject(new Error('zu_gross'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function leseBody(req, max = MAX_BODY) {
  return (await leseRoh(req, max)).toString('utf8');
}

function llmHeaders() {
  const h = { 'Content-Type': 'application/json' };
  if (LLM_API_KEY) h.Authorization = `Bearer ${LLM_API_KEY}`;
  return h;
}

async function modellListe(url) {
  try {
    const r = await fetch(`${url}/models`, { headers: llmHeaders(), signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const data = await r.json();
    return Array.isArray(data.data) ? data.data.map((m) => m.id) : null;
  } catch {
    return null;
  }
}

// ---------- Modell-Server: OpenAI-Schnittstelle oder Ollama ----------
const LLM_ORIGIN = (() => { try { return new URL(LLM_URL).origin; } catch { return LLM_URL; } })();
let backendCache = null;
async function backendArt() {
  if (LLM_BACKEND === 'ollama' || LLM_BACKEND === 'openai') return LLM_BACKEND;
  if (backendCache && Date.now() - backendCache.zeit < 30000) return backendCache.art;
  // Standard-Port von Ollama: ohne Nachfrage als Ollama behandeln
  if (/:11434$/.test(LLM_ORIGIN)) return 'ollama';
  let art = 'openai';
  let sicher = false;
  try {
    const r = await fetch(`${LLM_ORIGIN}/api/version`, { headers: llmHeaders(), signal: AbortSignal.timeout(5000) });
    if (r.ok) { const v = await r.json().catch(() => null); if (v && typeof v.version === 'string') art = 'ollama'; sicher = true; }
    else if (r.status === 404) sicher = true; // Server antwortet, kennt die Adresse aber nicht: kein Ollama
  } catch { /* nicht erreichbar */ }
  // Nur eindeutige Ergebnisse zwischenspeichern; nach einem Fehlschlag beim nächsten Mal erneut fragen
  if (sicher) backendCache = { art, zeit: Date.now() };
  return art;
}

// Baut die Anfrage für den jeweiligen Modell-Server.
// messages: content als Text oder als Liste [{type:'text',text},{type:'image_url',image_url:{url:'data:…'}}]
async function modellAnfrage(messages, { denken = true, stream = true, modell = LLM_MODEL } = {}) {
  const art = await backendArt();
  if (art === 'ollama') {
    const nachrichten = messages.map((m) => {
      if (typeof m.content === 'string') return m;
      const text = m.content.filter((t) => t.type === 'text').map((t) => t.text).join('\n');
      const images = m.content.filter((t) => t.type === 'image_url').map((t) => String(t.image_url.url).replace(/^data:[^,]*,/, ''));
      return { role: m.role, content: text, ...(images.length ? { images } : {}) };
    });
    return {
      art,
      url: `${LLM_ORIGIN}/api/chat`,
      body: {
        model: modell,
        stream,
        messages: nachrichten,
        ...(denken ? {} : { think: false }),
        options: { num_ctx: LLM_KONTEXT, ...(LLM_TEMPERATURE !== null ? { temperature: LLM_TEMPERATURE } : {}) },
      },
    };
  }
  return {
    art,
    url: `${LLM_URL}/chat/completions`,
    body: {
      model: modell,
      stream,
      ...(LLM_TEMPERATURE !== null ? { temperature: LLM_TEMPERATURE } : {}),
      ...(denken ? {} : { reasoning_effort: 'none' }),
      messages,
    },
  };
}

// Schickt die Anfrage; lehnt Ollama „think“ für ein Modell ohne Denkmodus ab, wird ohne wiederholt
async function sendeModellAnfrage(anfrage, signal) {
  const senden = (body) => fetch(anfrage.url, { method: 'POST', headers: llmHeaders(), signal, body: JSON.stringify(body) });
  let r = await senden(anfrage.body);
  if (!r.ok && anfrage.art === 'ollama' && 'think' in anfrage.body) {
    let f = '';
    try { f = String((await r.clone().json())?.error || ''); } catch { /* keine Details */ }
    if (/think/i.test(f)) { const { think, ...ohne } = anfrage.body; r = await senden(ohne); }
  }
  return r;
}

// Fehlertext aus einer Fehlerantwort (OpenAI: {error:{message}}, Ollama/LM Studio: {error:"…"})
async function fehlerDetail(r) {
  try { const f = (await r.json())?.error; return typeof f === 'string' ? f : f?.message || ''; } catch { return ''; }
}

// Entfernt Denktext: vollständige <think>…</think>, alles vor einem einzelnen </think>, ein offenes <think>… am Ende
function ohneDenktext(text) {
  let t = String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '');
  if (t.includes('</think>')) t = t.slice(t.lastIndexOf('</think>') + 8);
  return t.replace(/<think>[\s\S]*$/, '').trim();
}

// Ganze Antwort auf einmal (für Hilfsschritte wie das Ablesen einer PDF-Seite)
async function fragModell(messages, { denken = false, modell = LLM_MODEL, signal } = {}) {
  const anfrage = await modellAnfrage(messages, { denken, stream: false, modell });
  const r = await sendeModellAnfrage(anfrage, signal);
  if (!r.ok) { const d = await fehlerDetail(r); const e = new Error(d || `Status ${r.status}`); e.status = r.status; throw e; }
  const data = await r.json();
  const text = anfrage.art === 'ollama' ? data.message?.content : data.choices?.[0]?.message?.content;
  return ohneDenktext(text);
}

// Kontextlänge des geladenen Modells (LM Studio / Bionic: /api/v0/models/<id>), falls der Server sie verrät
async function kontextLaenge() {
  if (await backendArt() === 'ollama') return LLM_KONTEXT;
  try {
    const basis = LLM_URL.replace(/\/v1$/, '');
    const r = await fetch(`${basis}/api/v0/models/${encodeURIComponent(LLM_MODEL).replace(/%2F/g, '/')}`, { headers: llmHeaders(), signal: AbortSignal.timeout(3000) });
    if (!r.ok) return null;
    const m = await r.json();
    return m.state === 'loaded' && Number(m.loaded_context_length) > 0 ? Number(m.loaded_context_length) : null;
  } catch {
    return null;
  }
}

// Grobe, eher vorsichtige Schätzung: deutscher Fachtext ≈ 3 Zeichen pro Token
const schaetzeToken = (text) => Math.ceil(text.length / 3);
// Mindestplatz für Nachdenken und Antwort des Modells
const RESERVE_TOKEN = 4000;

// Eigener Spracherkennungs-Server (z. B. whisper.cpp) unter STT_URL, getrennt vom Modell-Server
const EIGENE_STT = STT_URL !== LLM_URL;

// Spracherkennungs-Modell: STT_MODEL aus .env; sonst bei eigenem Server „whisper“,
// sonst das erste Modell mit „voxtral“ im Namen
async function sttModellErmitteln(liste) {
  if (STT_MODEL) return STT_MODEL;
  if (EIGENE_STT) return 'whisper';
  const ids = liste === undefined ? await modellListe(STT_URL) : liste;
  return (ids || []).find((id) => /voxtral/i.test(id)) || '';
}

// Antwortet der eigene Spracherkennungs-Server überhaupt? (whisper.cpp hat keine Modellliste)
async function sttServerAntwortet() {
  try {
    const r = await fetch(new URL(STT_URL).origin + '/', { signal: AbortSignal.timeout(3000) });
    await r.arrayBuffer();
    return true;
  } catch {
    return false;
  }
}

async function status(res) {
  const vorgabe = leseVorgabe();
  const llm = await modellListe(LLM_URL);
  const stt = STT_URL === LLM_URL ? llm : await modellListe(STT_URL);
  const sttModell = await sttModellErmitteln(stt);
  sendJson(res, 200, {
    modell: LLM_MODEL,
    modellErreichbar: !!llm && (llm.includes(LLM_MODEL) || llm.includes(`${LLM_MODEL}:latest`)),
    backend: await backendArt(),
    sttModell: sttModell || null,
    sttErreichbar: !!sttModell && (stt ? stt.includes(sttModell) : EIGENE_STT && await sttServerAntwortet()),
    vorgabeAusgefuellt: vorgabe.ausgefuellt,
    kontext: await kontextLaenge(),
    referenz: referenz.zustand,
    regionen: regionenListe().map((r) => ({
      kuerzel: r.kuerzel,
      name: r.name,
      teile: Object.fromEntries(Object.entries(r.teile).map(([k, v]) => [k, { titel: v.titel, token: schaetzeToken('x'.repeat(v.zeichen)) }])),
    })),
    rechtsgebiete: RECHTSGEBIETE,
    vorgabeStandard: VORGABE_STANDARD,
    vorgaben: vorgabenListe().map((v) => ({ ...v, ausgefuellt: leseVorgabe(v.datei).ausgefuellt })),
  });
}

// Formular per node:http senden – ohne die 5-Minuten-Grenze von fetch
async function sendeFormular(adresse, form, kopf, signal) {
  const verpackt = new Response(form);
  const body = Buffer.from(await verpackt.arrayBuffer());
  const ziel = new URL(adresse);
  const modul = ziel.protocol === 'https:' ? require('node:https') : require('node:http');
  return new Promise((ok, fehl) => {
    const anfrage = modul.request(ziel, {
      method: 'POST',
      signal,
      headers: { ...kopf, 'Content-Type': verpackt.headers.get('content-type'), 'Content-Length': body.length },
    }, (antwort) => {
      const teile = [];
      antwort.on('data', (t) => teile.push(t));
      antwort.on('end', () => ok({ status: antwort.statusCode, text: Buffer.concat(teile).toString('utf8') }));
      antwort.on('error', fehl);
    });
    anfrage.on('error', fehl);
    anfrage.end(body);
  });
}

// ---------- Audio-Transkription ----------
async function transkribiere(req, res) {
  const sttModell = await sttModellErmitteln();
  if (!sttModell) {
    return sendJson(res, 409, { fehler: 'Keine Spracherkennung gefunden. Bitte im Modell-Server ein Voxtral-Modell laden (oder STT_MODEL in .env eintragen).' });
  }
  const name = decodeURIComponent(req.headers['x-dateiname'] || 'aufnahme.wav');
  const endung = (name.split('.').pop() || '').toLowerCase();
  if (!AUDIO_FORMATE.includes(endung)) {
    return sendJson(res, 400, { fehler: `Dieses Audioformat wird nicht unterstützt (.${endung}).` });
  }
  let audio;
  try {
    audio = await leseRoh(req, MAX_AUDIO);
  } catch (e) {
    return sendJson(res, e.message === 'zu_gross' ? 413 : 400, {
      fehler: e.message === 'zu_gross' ? 'Die Audiodatei ist zu groß (höchstens 200 MB).' : 'Ungültige Anfrage.',
    });
  }
  // Nur Größe loggen, nie Inhalte oder Dateinamen
  console.log(`Transkription angefordert (${Math.round(audio.length / 1024)} KB)`);

  const abbruch = new AbortController();
  res.on('close', () => { if (!res.writableEnded) abbruch.abort(); });
  let zeitUeberschritten = false;
  const zeitgrenze = setTimeout(() => { zeitUeberschritten = true; abbruch.abort(); }, TRANSKRIPTION_ZEITGRENZE_MS);
  const zeitFehler = () => sendJson(res, 504, { fehler: 'Die Spracherkennung hat zu lange gebraucht: Die Aufnahme ist zu lang oder der Rechner zu langsam. Bitte die Aufnahme kürzen oder das Transkript einfügen.' });
  res.on('finish', () => clearTimeout(zeitgrenze));
  const kopf = {};
  if (LLM_API_KEY) kopf.Authorization = `Bearer ${LLM_API_KEY}`;

  // Weg 1: OpenAI-kompatible Transkriptions-Schnittstelle
  // (über node:http statt fetch: fetch bricht ab, wenn die Antwort länger als 5 Minuten dauert)
  try {
    const form = new FormData();
    form.append('file', new Blob([audio]), `aufnahme.${endung}`);
    form.append('model', sttModell);
    form.append('language', 'de');
    form.append('response_format', 'json');
    const r = await sendeFormular(`${STT_URL}/audio/transcriptions`, form, kopf, abbruch.signal);
    let data = null;
    try { data = JSON.parse(r.text); } catch { /* keine JSON-Antwort */ }
    if (r.status >= 200 && r.status < 300 && data && typeof data.text === 'string') {
      return sendJson(res, 200, { text: data.text.trim() });
    }
    console.log(`Transkriptions-Schnittstelle meldet Status ${r.status}`);
    if (EIGENE_STT) {
      const grund = typeof data?.error === 'string' ? data.error : data?.error?.message || `Status ${r.status}`;
      return sendJson(res, 502, { fehler: `Die Spracherkennung meldet einen Fehler: ${grund}` });
    }
  } catch {
    if (abbruch.signal.aborted) return zeitUeberschritten ? zeitFehler() : undefined;
    if (EIGENE_STT) return sendJson(res, 502, { fehler: `Die Spracherkennung unter ${STT_URL} ist nicht erreichbar. Läuft das Whisper-Fenster?` });
  }

  // Weg 2: Audio über die Chat-Schnittstelle (so sprechen manche Server Voxtral an)
  try {
    const r = await fetch(`${STT_URL}/chat/completions`, {
      method: 'POST',
      headers: { ...kopf, 'Content-Type': 'application/json' },
      signal: abbruch.signal,
      body: JSON.stringify({
        model: sttModell,
        temperature: 0,
        messages: [{
          role: 'user',
          content: [
            { type: 'input_audio', input_audio: { data: audio.toString('base64'), format: endung } },
            { type: 'text', text: 'Transkribiere diese Aufnahme wortgetreu auf Deutsch. Gib nur das Transkript aus, ohne Kommentar.' },
          ],
        }],
      }),
    });
    if (!r.ok) {
      let detail = '';
      try { const f = (await r.json())?.error; detail = typeof f === 'string' ? f : f?.message || ''; } catch { /* keine Details */ }
      console.log(`Spracherkennung meldet Fehler (Status ${r.status})`);
      if (/image_url/i.test(detail)) {
        return sendJson(res, 502, { fehler: 'Der Modell-Server (LM Studio) nimmt keine Audiodaten an. Bitte die eigene Spracherkennung (Whisper) starten und STT_URL in der .env eintragen – siehe ANLEITUNG, Abschnitt 1b.' });
      }
      if (/context|token/i.test(detail)) {
        return sendJson(res, 413, { fehler: 'Die Aufnahme ist zu lang für die Spracherkennung (ca. 30 Minuten). Bitte kürzen oder in Teilen hochladen.' });
      }
      return sendJson(res, 502, { fehler: `Die Spracherkennung meldet einen Fehler (Status ${r.status}). Ist ${sttModell} geladen?` });
    }
    const data = await r.json();
    const text = data.choices?.[0]?.message?.content;
    if (!text) return sendJson(res, 502, { fehler: 'Die Spracherkennung hat keinen Text geliefert.' });
    return sendJson(res, 200, { text: String(text).trim() });
  } catch {
    if (abbruch.signal.aborted) return zeitUeberschritten ? zeitFehler() : undefined;
    return sendJson(res, 502, { fehler: `Die Spracherkennung unter ${STT_URL} ist nicht erreichbar.` });
  }
}

// ---------- Word-Ausgabe ----------
async function word(req, res) {
  let text;
  try {
    text = JSON.parse(await leseBody(req)).text;
  } catch {
    return sendJson(res, 400, { fehler: 'Ungültige Anfrage.' });
  }
  if (typeof text !== 'string' || !text.trim()) return sendJson(res, 400, { fehler: 'Es gibt noch keinen Entwurf.' });
  const datum = new Date().toLocaleDateString('de-DE');
  const hinweis = `**KI-Entwurf vom ${datum}** – erstellt mit dem Gutachten-Assistenten (Prototyp, AKKI Hackathon 2026). ` +
    'Nicht geprüft. Kein Ersatz für ärztliche Beurteilung. Alle Angaben sind mit den Originalunterlagen abzugleichen.';
  const docx = erstelleDocx(text, hinweis);
  res.writeHead(200, {
    'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'Content-Disposition': `attachment; filename="gutachten-entwurf-${new Date().toISOString().slice(0, 10)}.docx"`,
    'Cache-Control': 'no-store',
  });
  res.end(docx);
}

// Schickt messages an das Sprachmodell und reicht die Antwort als Ereignisse (eine JSON-Zeile je Ereignis) weiter:
// {art:'denkt', zeichen} · {art:'text', d} · {art:'ende', grund} · {art:'fehler', text}; vorab = Ereignisse vor dem Text
async function streameModell(res, messages, { logName, vorab = [], denken = true }) {
  const abbruch = new AbortController();
  res.on('close', () => { if (!res.writableEnded) abbruch.abort(); });

  let antwort;
  let anfrage;
  try {
    anfrage = await modellAnfrage(messages, { denken, stream: true });
    antwort = await sendeModellAnfrage(anfrage, abbruch.signal);
  } catch {
    if (abbruch.signal.aborted) return;
    return sendJson(res, 502, { fehler: `Das Modell unter ${LLM_URL} ist nicht erreichbar. Läuft der Modell-Server?` });
  }
  if (!antwort.ok || !antwort.body) {
    const detail = await fehlerDetail(antwort);
    console.log(`Modell-Server meldet Fehler (Status ${antwort.status})`);
    const kontextFehler = /context|token/i.test(detail);
    return sendJson(res, 502, {
      fehler: kontextFehler
        ? 'Die Unterlagen sind zu lang für die eingestellte Kontextlänge des Modells. Bitte das Modell mit größerer Kontextlänge laden (z. B. 65.536).'
        : `Der Modell-Server meldet einen Fehler (Status ${antwort.status}). Ist ${LLM_MODEL} geladen?`,
    });
  }

  // Antwort Stück für Stück als Ereignisse (eine JSON-Zeile je Ereignis) an den Browser weiterreichen:
  // {art:'denkt', zeichen} · {art:'text', d} · {art:'ende', grund} · {art:'fehler', text}
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' });
  let textEnde = ''; // letzte Zeichen des Textes, um ein Ende mitten im Satz zu erkennen
  const sende = (o) => {
    if (o.art === 'text') textEnde = (textEnde + o.d).slice(-200);
    res.write(JSON.stringify(o) + '\n');
  };
  for (const o of vorab) sende(o);
  const decoder = new TextDecoder();
  let puffer = '';
  let denkZeichen = 0;
  let letzteDenkMeldung = 0;
  let imThink = false; // falls das Modell sein Nachdenken als <think>…</think> in den Text schreibt
  let grund = null;
  let textZeichen = 0;
  const denkt = (n) => {
    denkZeichen += n;
    const jetzt = Date.now();
    if (jetzt - letzteDenkMeldung > 700) { letzteDenkMeldung = jetzt; sende({ art: 'denkt', zeichen: denkZeichen }); }
  };
  let vorlauf = '';
  let denkVorbei = false; // Text vor der ersten Ausgabe: könnte Denktext ohne öffnendes <think> sein
  const text = (t) => {
    let rest = t;
    if (textZeichen === 0 && !imThink && !denkVorbei) {
      vorlauf += rest;
      const e = vorlauf.indexOf('</think>');
      if (e !== -1) { denkt(e); rest = vorlauf.slice(e + 8); vorlauf = ''; denkVorbei = true; }
      else if (vorlauf.length < 400 && !vorlauf.includes('<think>')) return; // noch abwarten
      else { rest = vorlauf; vorlauf = ''; denkVorbei = true; }
    }
    while (rest) {
      if (imThink) {
        const e = rest.indexOf('</think>');
        if (e === -1) { denkt(rest.length); return; }
        denkt(e); rest = rest.slice(e + 8); imThink = false;
      } else {
        const a = rest.indexOf('<think>');
        const stueck = a === -1 ? rest : rest.slice(0, a);
        if (stueck && (textZeichen > 0 || stueck.trim())) { textZeichen += stueck.length; sende({ art: 'text', d: textZeichen === stueck.length ? stueck.replace(/^\s+/, '') : stueck }); }
        if (a === -1) return;
        rest = rest.slice(a + 7); imThink = true;
      }
    }
  };
  try {
    for await (const chunk of antwort.body) {
      puffer += decoder.decode(chunk, { stream: true });
      const zeilen = puffer.split('\n');
      puffer = zeilen.pop();
      for (const zeile of zeilen) {
        const t = zeile.trim();
        if (anfrage.art === 'ollama') {
          // Ollama: eine JSON-Zeile je Stück {message:{content, thinking}, done, done_reason}
          if (!t) continue;
          let teil;
          try { teil = JSON.parse(t); } catch { continue; }
          if (teil.error) { sende({ art: 'fehler', text: /context|token/i.test(String(teil.error)) ? 'Die Kontextlänge des Modells reicht nicht aus (LLM_KONTEXT erhöhen).' : 'Der Modell-Server hat die Antwort mit einem Fehler beendet.' }); continue; }
          if (teil.message?.thinking) denkt(teil.message.thinking.length);
          if (teil.message?.content) text(teil.message.content);
          if (teil.done) grund = teil.done_reason || 'stop';
          continue;
        }
        if (!t.startsWith('data:')) continue;
        const daten = t.slice(5).trim();
        if (daten === '[DONE]') continue;
        let teil;
        try { teil = JSON.parse(daten); } catch { continue; }
        if (teil.error) {
          const m = String(teil.error.message || teil.error);
          sende({ art: 'fehler', text: /context|token/i.test(m) ? 'Die Kontextlänge des Modells reicht nicht aus. Bitte das Modell mit größerer Kontextlänge laden (z. B. 65.536).' : 'Der Modell-Server hat die Antwort mit einem Fehler beendet.' });
          continue;
        }
        const wahl = teil.choices?.[0];
        if (!wahl) continue;
        const delta = wahl.delta || {};
        const denken = delta.reasoning_content || delta.reasoning;
        if (denken) denkt(denken.length);
        if (delta.content) text(delta.content);
        if (wahl.finish_reason) grund = wahl.finish_reason;
      }
    }
  } catch {
    // Abbruch durch Nutzer oder Verbindungsfehler
  }
  if (vorlauf) { const v = vorlauf; vorlauf = ''; denkVorbei = true; text(v); }
  // Manche Modelle (z. B. qwen3.8:27b in Ollama) beenden sehr lange Antworten nach ca. 21.000 erzeugten Token
  // ohne Hinweis mitten im Satz („stop“). Endet der Text nicht mit einem Satz-/Tabellen-/Klammerende, warnen.
  const mittenImSatz = grund === 'stop' && textZeichen > 500 && !/[.!?…)\]"“”*|:]\s*$/.test(textEnde);
  if (!res.writableEnded && !res.destroyed) {
    sende({ art: 'ende', grund: grund || 'unbekannt', textZeichen, denkZeichen, mittenImSatz });
    res.end();
  }
  console.log(`${logName} beendet (Grund: ${grund || 'unbekannt'}, ${textZeichen} Zeichen Text${mittenImSatz ? ', endet mitten im Satz' : ''})`);
}

// ---------- Aktuelle Untersuchung strukturieren ----------
async function strukturiere(req, res) {
  let transkript;
  let datum;
  try {
    const body = JSON.parse(await leseBody(req));
    transkript = typeof body.transkript === 'string' ? body.transkript : '';
    datum = typeof body.datum === 'string' && body.datum.trim() ? body.datum.trim() : untersuchungsDatum(undefined);
  } catch {
    return sendJson(res, 400, { fehler: 'Ungültige Anfrage.' });
  }
  if (!transkript.trim()) return sendJson(res, 400, { fehler: 'Es gibt noch kein Transkript zum Strukturieren.' });
  let anweisung;
  try {
    anweisung = fs.readFileSync(path.join(__dirname, ANWEISUNG_DATEI), 'utf8');
  } catch {
    return sendJson(res, 409, { fehler: `Die Anweisung ${ANWEISUNG_DATEI} fehlt.` });
  }
  console.log(`Strukturieren angefordert (${transkript.length} Zeichen)`);
  return streameModell(res, [
    { role: 'system', content: anweisung },
    { role: 'user', content: strukturNachricht(transkript, datum) },
  ], { logName: 'Strukturieren', denken: false });
}

async function gutachten(req, res) {
  let befunde;
  let vorgabeWahl;
  let mitReferenz = false;
  let regionWahl = '';
  let rechtsgebietWahl = '';
  try {
    const body = JSON.parse(await leseBody(req));
    befunde = body.befunde;
    vorgabeWahl = typeof body.vorgabe === 'string' ? body.vorgabe : undefined;
    mitReferenz = body.referenz === true;
    regionWahl = typeof body.region === 'string' ? body.region : '';
    rechtsgebietWahl = typeof body.rechtsgebiet === 'string' ? body.rechtsgebiet : '';
  } catch (e) {
    return sendJson(res, e.message === 'zu_gross' ? 413 : 400, {
      fehler: e.message === 'zu_gross' ? 'Die Dateien sind zusammen zu groß (höchstens 5 MB).' : 'Ungültige Anfrage.',
    });
  }
  if (!Array.isArray(befunde) || befunde.length === 0 ||
      !befunde.every((b) => b && typeof b.name === 'string' && typeof b.text === 'string')) {
    return sendJson(res, 400, { fehler: 'Bitte mindestens eine Befund-Datei hochladen.' });
  }

  const vorgabe = leseVorgabe(vorgabeWahl);
  if (!vorgabe.ausgefuellt) {
    return sendJson(res, 409, {
      fehler: `Die Vorgabe ${vorgabe.datei} fehlt im Ordner grundlagen/ oder ist noch nicht ausgefüllt.`,
    });
  }

  const dokumente = befunde
    .map((b, i) => `=== Dokument ${i + 1}: ${b.name} ===\n\n${b.text.trim()}`)
    .join('\n\n');

  // Wissensmodule der gewählten Körperregion hinter die Vorgabe hängen
  const module = ladeRegionsmodule(regionWahl, rechtsgebietWahl);
  const systemText = vorgabe.text + module.text;

  // Passt alles in den Kontext des Modells? (nur prüfbar, wenn das Modell geladen ist)
  const kontext = await kontextLaenge();
  let benoetigt = schaetzeToken(systemText) + schaetzeToken(dokumente);

  // Passende Stellen aus der Fachliteratur suchen und anhängen, soweit Platz ist
  let stellen = [];
  let referenzText = '';
  let referenzHinweis = '';
  if (mitReferenz) {
    if (referenz.zustand.zustand !== 'bereit') {
      referenzHinweis = 'Die Fachliteratur war noch nicht bereit und wurde nicht einbezogen.';
    } else {
      try {
        stellen = await referenz.suche(dokumente, REFERENZ_ABSCHNITTE, module.region ? [`Begutachtung ${module.region}`] : []);
        const baue = (liste) => liste.length ? '\n\n=== Referenzliteratur (nicht Teil der Unterlagen zum Fall) ===\n' +
          'Die folgenden Auszüge stammen aus der Fachliteratur, nicht aus den Unterlagen der untersuchten Person. ' +
          'Wenn du dich darauf stützt, nenne die Quelle mit Seite, z. B. (Breuer et al., S. 60).\n\n' +
          liste.map((st, i) => `--- Auszug ${i + 1}: ${st.quelle}, Kapitel „${st.kapitel}“, S. ${st.seite_von}${st.seite_bis !== st.seite_von ? '–' + st.seite_bis : ''} ---\n${st.text}`).join('\n\n') : '';
        // bei knappem Kontext Auszüge weglassen, bis es passt
        while (stellen.length && kontext && benoetigt + schaetzeToken(baue(stellen)) + RESERVE_TOKEN > kontext) stellen.pop();
        referenzText = baue(stellen);
        if (!stellen.length) referenzHinweis = 'Für die Fachliteratur war im Kontext des Modells kein Platz mehr.';
      } catch (e) {
        referenzHinweis = 'Die Fachliteratur konnte nicht durchsucht werden (Embedding-Modell nicht erreichbar).';
        stellen = [];
      }
    }
    benoetigt += schaetzeToken(referenzText);
  }
  if (kontext && benoetigt + RESERVE_TOKEN > kontext) {
    return sendJson(res, 413, {
      fehler: `Die Unterlagen sind zu lang für die eingestellte Kontextlänge des Modells (${kontext.toLocaleString('de-DE')} Token, ` +
        `benötigt werden geschätzt über ${(benoetigt + RESERVE_TOKEN).toLocaleString('de-DE')}). Bitte das Modell im Modell-Server mit größerer ` +
        'Kontextlänge laden (z. B. 65.536) oder weniger bzw. kürzere Dokumente verwenden.',
    });
  }

  // Nur Anzahl und Größe loggen, niemals Inhalte oder Dateinamen
  console.log(`Gutachten angefordert (${befunde.length} Dokument(e), ca. ${benoetigt} Token, Vorgabe: ${vorgabe.datei}, Region: ${regionWahl || '–'}, Rechtsgebiet: ${rechtsgebietWahl || '–'}, Referenzstellen: ${stellen.length})`);

  const vorab = [];
  if (module.teile.length) vorab.push({ art: 'module', region: module.region, teile: module.teile });
  if (mitReferenz) {
    vorab.push({
      art: 'referenz',
      hinweis: referenzHinweis,
      stellen: stellen.map((st) => ({ quelle: st.quelle, kapitel: st.kapitel, seite_von: st.seite_von, seite_bis: st.seite_bis })),
    });
  }
  return streameModell(res, [
    { role: 'system', content: systemText },
    { role: 'user', content: dokumente + referenzText },
  ], { logName: 'Gutachten', vorab, denken: GUTACHTEN_DENKEN });
}

// ---------- PDF: gescannte Seite mit dem Bild-Sprach-Modell ablesen ----------
const PDF_ANWEISUNG = 'grundlagen/hilfen/pdf-seite-ablesen.md';
const MAX_BILD = 15 * 1024 * 1024;
async function pdfSeite(req, res) {
  let bild;
  let seite;
  try {
    const body = JSON.parse(await leseBody(req, MAX_BILD));
    bild = typeof body.bild === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(body.bild) ? body.bild : '';
    seite = Number(body.seite) || 0;
  } catch (e) {
    return sendJson(res, e.message === 'zu_gross' ? 413 : 400, { fehler: e.message === 'zu_gross' ? 'Die Seite ist als Bild zu groß.' : 'Ungültige Anfrage.' });
  }
  if (!bild) return sendJson(res, 400, { fehler: 'Es fehlt das Bild der Seite.' });
  let anweisung;
  try { anweisung = fs.readFileSync(path.join(__dirname, PDF_ANWEISUNG), 'utf8'); } catch { return sendJson(res, 409, { fehler: `Die Anweisung ${PDF_ANWEISUNG} fehlt.` }); }
  console.log(`PDF-Seite ${seite} wird abgelesen (${Math.round(bild.length / 1024)} KB)`);
  const abbruch = new AbortController();
  res.on('close', () => { if (!res.writableEnded) abbruch.abort(); });
  try {
    const text = await fragModell([
      { role: 'system', content: anweisung },
      { role: 'user', content: [{ type: 'text', text: `Seite ${seite || ''}`.trim() }, { type: 'image_url', image_url: { url: bild } }] },
    ], { denken: false, modell: VISION_MODEL || LLM_MODEL, signal: abbruch.signal });
    return sendJson(res, 200, { text });
  } catch (e) {
    if (abbruch.signal.aborted) return undefined;
    const m = String(e.message || '');
    const hinweis = /image|vision|multimodal/i.test(m)
      ? `Das Modell ${VISION_MODEL || LLM_MODEL} kann keine Bilder lesen. Bitte ein Bild-Sprach-Modell laden oder VISION_MODEL in der .env setzen.`
      : e.status ? `Der Modell-Server meldet einen Fehler (Status ${e.status}).` : `Das Modell unter ${LLM_URL} ist nicht erreichbar.`;
    return sendJson(res, 502, { fehler: hinweis });
  }
}

// pdf.js (Mozilla, Apache-2.0) als statische Dateien
const VENDOR = path.join(__dirname, 'public', 'vendor');
function vendorDatei(res, name) {
  const datei = path.join(VENDOR, path.basename(name));
  if (!/^[\w.-]+\.mjs$/.test(path.basename(name)) || !fs.existsSync(datei)) return sendJson(res, 404, { fehler: 'Nicht gefunden.' });
  res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'max-age=86400' });
  fs.createReadStream(datei).pipe(res);
}

// ---------- Prüfbericht (Programmprüfung, aus Max' Version) ----------
async function pruefen(req, res) {
  let daten;
  try { daten = JSON.parse(await leseBody(req)); } catch { return sendJson(res, 400, { fehler: 'Ungültige Anfrage.' }); }
  const befunde = Array.isArray(daten.befunde) ? daten.befunde.filter((b) => b && typeof b.text === 'string') : [];
  if (typeof daten.entwurf !== 'string' || !daten.entwurf.trim() || !befunde.length) {
    return sendJson(res, 400, { fehler: 'Für den Prüfbericht fehlen Entwurf oder Unterlagen.' });
  }
  const module = ladeRegionsmodule(typeof daten.region === 'string' ? daten.region : '', typeof daten.rechtsgebiet === 'string' ? daten.rechtsgebiet : '');
  sendJson(res, 200, pruefeEntwurf(daten.entwurf, befunde, { referenzText: module.text }));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return fs.createReadStream(INDEX_HTML).pipe(res);
    }
    if (req.method === 'GET' && url.pathname === '/api/status') return await status(res);
    if (req.method === 'POST' && url.pathname === '/api/gutachten') return await gutachten(req, res);
    if (req.method === 'POST' && url.pathname === '/api/transkribieren') return await transkribiere(req, res);
    if (req.method === 'POST' && url.pathname === '/api/strukturieren') return await strukturiere(req, res);
    if (req.method === 'POST' && url.pathname === '/api/word') return await word(req, res);
    if (req.method === 'POST' && url.pathname === '/api/pruefen') return await pruefen(req, res);
    if (req.method === 'POST' && url.pathname === '/api/pdf-seite') return await pdfSeite(req, res);
    if (req.method === 'GET' && url.pathname.startsWith('/vendor/')) {
      const name = decodeURIComponent(url.pathname.slice(8));
      if (name.includes('/') || name.includes('\\') || name.includes('..')) return sendJson(res, 404, { fehler: 'Nicht gefunden.' });
      return vendorDatei(res, name);
    }
    if (req.method === 'POST' && url.pathname === '/api/referenz/vorbereiten') {
      referenz.vorbereiten();
      return sendJson(res, 202, { ok: true });
    }
    sendJson(res, 404, { fehler: 'Nicht gefunden.' });
  } catch {
    if (!res.headersSent) sendJson(res, 500, { fehler: 'Interner Fehler.' });
    else res.end();
  }
});

// Nur auf diesem Rechner erreichbar
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Gutachten-Assistent läuft: http://localhost:${PORT}`);
  console.log(`Modell: ${LLM_MODEL} unter ${LLM_URL}`);
  console.log(`Spracherkennung: ${STT_MODEL || (EIGENE_STT ? 'whisper' : '(automatisch: Voxtral)')} unter ${STT_URL}`);
  console.log(`Nachdenken beim Gutachten: ${GUTACHTEN_DENKEN ? 'an' : 'aus'} (GUTACHTEN_DENKEN)`);
  referenz.vorbereiten();
});
