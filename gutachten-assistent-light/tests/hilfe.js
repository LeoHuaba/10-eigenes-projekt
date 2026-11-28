'use strict';
// Testhilfe: Ersatz-Modellserver und App als Kindprozess. Nur für Tests.
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');

// handler(req, body: Buffer, res) – alle Anfragen werden in anfragen[] gesammelt
function starteModellserver(handler) {
  const anfragen = [];
  const server = http.createServer(async (req, res) => {
    const teile = [];
    for await (const t of req) teile.push(t);
    const body = Buffer.concat(teile);
    anfragen.push({ url: req.url, body, headers: req.headers });
    handler(req, body, res);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({
    url: `http://127.0.0.1:${server.address().port}/v1`,
    anfragen,
    schliessen: () => new Promise((f) => server.close(f)),
  })));
}

function freierPort() {
  return new Promise((ok) => { const s = http.createServer().listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); });
}

async function starteApp(umgebung) {
  const port = await freierPort();
  const kind = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { PATH: process.env.PATH, PORT: String(port), EMBED_MODEL: 'kein-embedding', ...umgebung },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  await new Promise((ok, fehl) => {
    kind.stdout.on('data', (d) => { log += d; if (log.includes('läuft')) ok(); });
    kind.on('exit', () => fehl(new Error('App beendet: ' + log)));
  });
  kind.stdout.on('data', (d) => { log += d; });
  return {
    basis: `http://127.0.0.1:${port}`,
    log: () => log,
    stoppen: () => new Promise((ok) => { kind.once('exit', ok); kind.kill(); }),
  };
}

const json = (res, status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

module.exports = { starteModellserver, starteApp, json };
