// Nur Entwicklung: Ersatz-Modellserver für Browser-Tests. MIT_VOXTRAL=ja|nein, PORT
const http = require('node:http');
const mitVoxtral = process.env.MIT_VOXTRAL !== 'nein';
const json = (res, s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
http.createServer(async (req, res) => {
  const t = []; for await (const c of req) t.push(c);
  if (req.url === '/v1/models') return json(res, 200, { data: [{ id: 'qwen/qwen3.5-9b' }, ...(mitVoxtral ? [{ id: 'mistralai/voxtral-mini-3b' }] : [])] });
  if (req.url === '/v1/audio/transcriptions') return json(res, 415, {});
  if (req.url === '/v1/chat/completions') {
    const j = JSON.parse(Buffer.concat(t));
    if (j.model.includes('voxtral')) return json(res, 200, { choices: [{ message: { content: 'Patientin: Schmerzen außen. Arzt: OSG rechts null null dreißig.' } }] });
    if (j.stream === false && JSON.stringify(j.messages).includes('image_url')) return json(res, 200, { choices: [{ message: { content: 'Abgelesen: Gescannter Arztbrief vom 12.03.2026' } }] });
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const send = (c) => res.write('data: ' + JSON.stringify({ choices: [c] }) + '\n\n');
    send({ delta: { reasoning_content: 'denke' } });
    await new Promise((ok) => setTimeout(ok, Number(process.env.STRUKTUR_VERZOEGERUNG_MS) || 0));
    const ende = process.env.STRUKTUR_ENDE || 'stop';
    if (ende === 'abbruch') { send({ delta: { content: '## 1. Angaben (abgebrochen' } }); return res.socket.destroy(); }
    if (ende === 'length') { send({ delta: { content: '## 1. Angaben (unvollständig' } }); send({ delta: {}, finish_reason: 'length' }); return res.end('data: [DONE]\n\n'); }
    send({ delta: { content: '## 1. Angaben der untersuchten Person\nSchmerzen außen.\n\n## 3. Messwerte\n| OSG | Heben/Senken | 5-0-30 | [fehlt] |' } });
    send({ delta: {}, finish_reason: 'stop' });
    return res.end('data: [DONE]\n\n');
  }
  json(res, 404, {});
}).listen(Number(process.env.PORT));
