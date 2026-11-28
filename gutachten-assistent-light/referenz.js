// Fachliteratur als Referenz: Abschnitte aus referenz/*.json werden mit dem lokalen
// Embedding-Modell durchsuchbar gemacht. Zu jedem Gutachten werden die passendsten
// Buchstellen (mit Kapitel und Seite) gesucht und dem Modell mitgegeben.
// Alles bleibt auf diesem Rechner. Der Ordner referenz/ steht in .gitignore.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function erstelle({ ordner, url, modell, kopfzeilen }) {
  const zustand = { zustand: 'aus', fortschritt: 0, abschnitte: 0, quellen: [], fehler: '' };
  let abschnitte = []; // { text, kapitel, seite_von, seite_bis, quelle }
  let vektoren = null; // Float32Array, normiert, abschnitte.length × dim
  let dim = 0;
  let laeuftGerade = false;

  async function einbetten(texte) {
    const r = await fetch(`${url}/embeddings`, {
      method: 'POST',
      headers: kopfzeilen(),
      body: JSON.stringify({ model: modell, input: texte }),
      signal: AbortSignal.timeout(120000),
    });
    if (!r.ok) {
      let detail = '';
      try { detail = (await r.json())?.error?.message || ''; } catch { /* keine Details */ }
      throw new Error(`Das Embedding-Modell ${modell} meldet Status ${r.status}${detail ? ' (' + detail.slice(0, 120) + ')' : ''}. Ist es im Modell-Server verfügbar?`);
    }
    const data = await r.json();
    return data.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  }

  function normiere(v) {
    let s = 0;
    for (const x of v) s += x * x;
    const n = Math.sqrt(s) || 1;
    return v.map((x) => x / n);
  }

  async function vorbereiten() {
    if (laeuftGerade) return;
    laeuftGerade = true;
    try {
      let dateien = [];
      try { dateien = fs.readdirSync(ordner).filter((d) => d.endsWith('.json') && !d.endsWith('.meta.json')); } catch { /* kein Ordner */ }
      if (!dateien.length) { Object.assign(zustand, { zustand: 'aus', fehler: '' }); return; }

      abschnitte = [];
      zustand.quellen = [];
      const hash = crypto.createHash('sha1').update(modell);
      for (const d of dateien) {
        const roh = fs.readFileSync(path.join(ordner, d));
        hash.update(roh);
        const inhalt = JSON.parse(roh.toString('utf8'));
        zustand.quellen.push(inhalt.quelle?.kurz || d);
        for (const a of inhalt.abschnitte || []) abschnitte.push({ ...a, quelle: inhalt.quelle?.kurz || d });
      }
      const kennung = hash.digest('hex').slice(0, 16);
      zustand.abschnitte = abschnitte.length;

      // Zwischenspeicher der Vektoren (nur Zahlen, kein Text)
      const cacheBin = path.join(ordner, `.vektoren-${kennung}.bin`);
      const cacheMeta = path.join(ordner, `.vektoren-${kennung}.meta.json`);
      if (fs.existsSync(cacheBin) && fs.existsSync(cacheMeta)) {
        const meta = JSON.parse(fs.readFileSync(cacheMeta, 'utf8'));
        const buf = fs.readFileSync(cacheBin);
        if (meta.anzahl === abschnitte.length && buf.length === meta.anzahl * meta.dim * 4) {
          vektoren = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
          dim = meta.dim;
          Object.assign(zustand, { zustand: 'bereit', fortschritt: 100, fehler: '' });
          console.log(`Referenz bereit (${abschnitte.length} Abschnitte, aus Zwischenspeicher)`);
          return;
        }
      }

      Object.assign(zustand, { zustand: 'laedt', fortschritt: 0, fehler: '' });
      console.log(`Referenz wird vorbereitet (${abschnitte.length} Abschnitte) …`);
      const PAKET = 32;
      let ergebnis = null;
      for (let i = 0; i < abschnitte.length; i += PAKET) {
        const teil = abschnitte.slice(i, i + PAKET).map((a) => `search_document: ${a.kapitel}. ${a.text}`.slice(0, 2400));
        const vs = await einbetten(teil);
        if (!ergebnis) { dim = vs[0].length; ergebnis = new Float32Array(abschnitte.length * dim); }
        vs.forEach((v, k) => ergebnis.set(normiere(v), (i + k) * dim));
        zustand.fortschritt = Math.round(((i + vs.length) / abschnitte.length) * 100);
      }
      vektoren = ergebnis;
      // alte Zwischenspeicher entfernen, neuen schreiben
      for (const d of fs.readdirSync(ordner)) if (d.startsWith('.vektoren-')) { try { fs.unlinkSync(path.join(ordner, d)); } catch { /* egal */ } }
      fs.writeFileSync(cacheBin, Buffer.from(vektoren.buffer));
      fs.writeFileSync(cacheMeta, JSON.stringify({ modell, anzahl: abschnitte.length, dim }));
      Object.assign(zustand, { zustand: 'bereit', fortschritt: 100, fehler: '' });
      console.log('Referenz bereit');
    } catch (e) {
      Object.assign(zustand, { zustand: 'fehler', fehler: e.message || 'Unbekannter Fehler' });
      console.log(`Referenz konnte nicht vorbereitet werden: ${e.message}`);
    } finally {
      laeuftGerade = false;
    }
  }

  // Sucht die passendsten Abschnitte zu den Unterlagen. Ergebnis: [{ text, kapitel, seite_von, seite_bis, quelle, wert }]
  async function suche(unterlagenText, anzahl, zusatzFragen = []) {
    if (zustand.zustand !== 'bereit' || !vektoren || anzahl <= 0) return [];
    // Unterlagen in Fenster teilen, höchstens 24 gleichmäßig verteilt
    const text = unterlagenText.replace(/\s+/g, ' ');
    const fenster = [];
    for (let i = 0; i < text.length; i += 900) fenster.push(text.slice(i, i + 1100));
    const schritt = Math.max(1, Math.ceil(fenster.length / 24));
    const auswahl = fenster.filter((_, i) => i % schritt === 0).slice(0, 24);
    const fragen = (await einbetten([...zusatzFragen, ...auswahl].map((f) => `search_query: ${f}`))).map(normiere);

    const werte = new Float32Array(abschnitte.length);
    for (let a = 0; a < abschnitte.length; a++) {
      let best = -1;
      const o = a * dim;
      for (const q of fragen) {
        let s = 0;
        for (let d = 0; d < dim; d++) s += vektoren[o + d] * q[d];
        if (s > best) best = s;
      }
      werte[a] = best;
    }
    const reihenfolge = [...werte.keys()].sort((x, y) => werte[y] - werte[x]);
    const proKapitel = {};
    const treffer = [];
    for (const a of reihenfolge) {
      const ab = abschnitte[a];
      if ((proKapitel[ab.kapitel] || 0) >= 3) continue;
      proKapitel[ab.kapitel] = (proKapitel[ab.kapitel] || 0) + 1;
      treffer.push({ ...ab, wert: werte[a] });
      if (treffer.length >= anzahl) break;
    }
    // in Buchreihenfolge zurückgeben
    return treffer.sort((x, y) => x.seite_von - y.seite_von);
  }

  return { zustand, vorbereiten, suche };
}

module.exports = { erstelle };
