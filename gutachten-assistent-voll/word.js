// Wandelt den Gutachten-Entwurf (Markdown) in ein Word-Dokument (.docx) um.
// Ohne Zusatzpakete: Eine .docx-Datei ist ein ZIP-Archiv mit XML-Dateien.

const zlib = require('node:zlib');

// ---------- ZIP ----------
const CRC_TABELLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABELLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(dateien) {
  const teile = [];
  const verzeichnis = [];
  let offset = 0;
  for (const { name, inhalt } of dateien) {
    const daten = Buffer.from(inhalt, 'utf8');
    const gepackt = zlib.deflateRawSync(daten);
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(daten);

    const kopf = Buffer.alloc(30);
    kopf.writeUInt32LE(0x04034b50, 0);
    kopf.writeUInt16LE(20, 4);
    kopf.writeUInt16LE(0x0800, 6); // UTF-8-Dateinamen
    kopf.writeUInt16LE(8, 8); // Deflate
    kopf.writeUInt16LE(0, 10);
    kopf.writeUInt16LE(0x21, 12);
    kopf.writeUInt32LE(crc, 14);
    kopf.writeUInt32LE(gepackt.length, 18);
    kopf.writeUInt32LE(daten.length, 22);
    kopf.writeUInt16LE(nameBuf.length, 26);
    kopf.writeUInt16LE(0, 28);
    teile.push(kopf, nameBuf, gepackt);

    const zentral = Buffer.alloc(46);
    zentral.writeUInt32LE(0x02014b50, 0);
    zentral.writeUInt16LE(20, 4);
    zentral.writeUInt16LE(20, 6);
    zentral.writeUInt16LE(0x0800, 8);
    zentral.writeUInt16LE(8, 10);
    zentral.writeUInt16LE(0, 12);
    zentral.writeUInt16LE(0x21, 14);
    zentral.writeUInt32LE(crc, 16);
    zentral.writeUInt32LE(gepackt.length, 20);
    zentral.writeUInt32LE(daten.length, 24);
    zentral.writeUInt16LE(nameBuf.length, 28);
    zentral.writeUInt32LE(offset, 42);
    verzeichnis.push(zentral, nameBuf);

    offset += kopf.length + nameBuf.length + gepackt.length;
  }
  const verzBuf = Buffer.concat(verzeichnis);
  const ende = Buffer.alloc(22);
  ende.writeUInt32LE(0x06054b50, 0);
  ende.writeUInt16LE(dateien.length, 8);
  ende.writeUInt16LE(dateien.length, 10);
  ende.writeUInt32LE(verzBuf.length, 12);
  ende.writeUInt32LE(offset, 16);
  return Buffer.concat([...teile, verzBuf, ende]);
}

// ---------- Markdown -> WordprocessingML ----------
function xml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Fett (**), kursiv (*), Code (`) als Textläufe
function laeufe(text, basis = '') {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;
  let pos = 0;
  let m;
  // Reihenfolge laut Word-Schema: rFonts, b, i
  const RANG = ['<w:rFonts', '<w:b/', '<w:i/'];
  const ordne = (teile) => teile.filter(Boolean).sort((x, y) => RANG.findIndex((r) => x.startsWith(r)) - RANG.findIndex((r) => y.startsWith(r))).join('');
  const lauf = (t, fmt) => {
    if (!t) return;
    out.push(`<w:r><w:rPr>${ordne([basis, fmt])}</w:rPr><w:t xml:space="preserve">${xml(t)}</w:t></w:r>`);
  };
  while ((m = re.exec(text))) {
    lauf(text.slice(pos, m.index), '');
    const t = m[0];
    if (t.startsWith('**')) lauf(t.slice(2, -2), '<w:b/>');
    else if (t.startsWith('`')) lauf(t.slice(1, -1), '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>');
    else lauf(t.slice(1, -1), '<w:i/>');
    pos = m.index + t.length;
  }
  lauf(text.slice(pos), '');
  return out.join('');
}

function absatz(text, { stil, einzug, basis, abstandNach, blocksatz } = {}) {
  const ppr = [];
  if (stil) ppr.push(`<w:pStyle w:val="${stil}"/>`);
  if (abstandNach !== undefined) ppr.push(`<w:spacing w:after="${abstandNach}"/>`);
  if (einzug) ppr.push(`<w:ind w:left="${einzug}" w:hanging="283"/>`);
  if (blocksatz) ppr.push('<w:jc w:val="both"/>'); // Reihenfolge laut Word-Schema: pStyle, spacing, ind, jc
  return `<w:p>${ppr.length ? `<w:pPr>${ppr.join('')}</w:pPr>` : ''}${laeufe(text, basis)}</w:p>`;
}

function tabelle(zeilen) {
  const zellen = (z) => z.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
  const daten = zeilen.filter((z) => !/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(z)).map(zellen);
  if (!daten.length) return '';
  const spalten = Math.max(...daten.map((r) => r.length));
  const breite = Math.floor(9000 / spalten);
  const rahmen = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`).join('');
  let out = `<w:tbl><w:tblPr><w:tblW w:w="${breite * spalten}" w:type="dxa"/><w:tblBorders>${rahmen}</w:tblBorders><w:tblLayout w:type="fixed"/>` +
    `<w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid>${`<w:gridCol w:w="${breite}"/>`.repeat(spalten)}</w:tblGrid>`;
  daten.forEach((r, i) => {
    out += '<w:tr>';
    for (let k = 0; k < spalten; k++) {
      const schatten = i === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="E8EEF4"/>' : '';
      out += `<w:tc><w:tcPr><w:tcW w:w="${breite}" w:type="dxa"/>${schatten}</w:tcPr>` +
        absatz(r[k] || '', { basis: i === 0 ? '<w:b/>' : '', abstandNach: 0 }) + '</w:tc>';
    }
    out += '</w:tr>';
  });
  return out + '</w:tbl><w:p/>';
}

function koerper(markdown) {
  const zeilen = markdown.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  let imCode = false;
  while (i < zeilen.length) {
    const z = zeilen[i];
    if (/^\s*```/.test(z)) { imCode = !imCode; i++; continue; }
    if (imCode) { out.push(absatz(z, { basis: '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>', abstandNach: 0 })); i++; continue; }
    if (/^\s*\|/.test(z)) {
      const block = [];
      while (i < zeilen.length && /^\s*\|/.test(zeilen[i])) block.push(zeilen[i++]);
      out.push(tabelle(block));
      continue;
    }
    const h = z.match(/^(#{1,6})\s+(.*)$/);
    if (h) { out.push(absatz(h[2].replace(/\*\*/g, ''), { stil: `Heading${Math.min(h[1].length, 3)}` })); i++; continue; }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(z)) { out.push('<w:p/>'); i++; continue; }
    const li = z.match(/^(\s*)[-*+]\s+(?:\[( |x|X)\]\s+)?(.*)$/);
    if (li) {
      const ebene = Math.floor(li[1].replace(/\t/g, '    ').length / 2);
      const zeichen = li[2] === undefined ? '•' : li[2] === ' ' ? '☐' : '☒';
      out.push(absatz(`${zeichen}\t${li[3]}`, { einzug: 567 + ebene * 425, abstandNach: 40 }));
      i++; continue;
    }
    const nr = z.match(/^(\s*)(\d+[.)])\s+(.*)$/);
    if (nr) {
      const ebene = Math.floor(nr[1].length / 2);
      out.push(absatz(`${nr[2]}\t${nr[3]}`, { einzug: 567 + ebene * 425, abstandNach: 40 }));
      i++; continue;
    }
    const zitat = z.match(/^\s*>\s?(.*)$/);
    if (zitat) { out.push(absatz(zitat[1], { stil: 'Hinweis' })); i++; continue; }
    if (z.trim()) {
      // Fließtext: aufeinanderfolgende Zeilen bilden einen Absatz im Blocksatz
      const teile = [z.trim()];
      while (i + 1 < zeilen.length && zeilen[i + 1].trim() && !/^\s*([#|>]|[-*+]\s|\d+[.)]\s|```)/.test(zeilen[i + 1])) teile.push(zeilen[++i].trim());
      out.push(absatz(teile.join(' '), { blocksatz: true }));
    }
    i++;
  }
  return out.join('');
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="de-DE"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="1F4E79"/><w:sz w:val="32"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="1F4E79"/><w:sz w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="160" w:after="60"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:sz w:val="23"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Hinweis"><w:name w:val="Hinweis"/><w:basedOn w:val="Normal"/><w:pPr><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="E6C96B"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="FFF4CE"/><w:ind w:left="170"/></w:pPr><w:rPr><w:sz w:val="20"/></w:rPr></w:style>
</w:styles>`;

function erstelleDocx(markdown, kopfHinweis) {
  const inhalt = (kopfHinweis ? absatz(kopfHinweis, { stil: 'Hinweis' }) : '') + koerper(markdown);
  const fuss = 'Prototyp – nur Testdaten. KI-Entwurf, kein Ersatz für ärztliche Beurteilung.';
  const dokument = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<w:body>${inhalt}<w:sectPr><w:footerReference w:type="default" r:id="rIdFuss"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1134" w:left="1417" w:header="708" w:footer="567" w:gutter="0"/></w:sectPr></w:body>
</w:document>`;
  const fusszeile = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:color w:val="666666"/><w:sz w:val="16"/></w:rPr><w:t xml:space="preserve">${xml(fuss)}  –  Seite </w:t></w:r><w:r><w:rPr><w:color w:val="666666"/><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:color w:val="666666"/><w:sz w:val="16"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:color w:val="666666"/><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
  return zip([
    { name: '[Content_Types].xml', inhalt: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>` },
    { name: '_rels/.rels', inhalt: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>` },
    { name: 'word/_rels/document.xml.rels', inhalt: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStile" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdFuss" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>` },
    { name: 'word/document.xml', inhalt: dokument },
    { name: 'word/styles.xml', inhalt: STYLES },
    { name: 'word/footer1.xml', inhalt: fusszeile },
  ]);
}

module.exports = { erstelleDocx };
