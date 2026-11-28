# Nur Entwicklung: Browser-Test des Prüfbereichs "Aktuelle Untersuchung" (Playwright)
import os, subprocess, sys, time, socket
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))

def frei():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p

def starte(mit_voxtral, extra=None):
    mp, ap = frei(), frei()
    m = subprocess.Popen(['node', 'tests/entwicklung/ersatz-modellserver.js'], cwd=ROOT, env={**os.environ, 'PORT': str(mp), 'MIT_VOXTRAL': 'ja' if mit_voxtral else 'nein', **(extra or {})})
    a = subprocess.Popen(['node', 'server.js'], cwd=ROOT, stdout=subprocess.DEVNULL, env={'PATH': os.environ['PATH'], 'PORT': str(ap), 'LLM_URL': f'http://127.0.0.1:{mp}/v1', 'LLM_MODEL': 'qwen/qwen3.5-9b', 'EMBED_MODEL': 'kein'})
    time.sleep(1.2)
    return m, a, f'http://127.0.0.1:{ap}'

def dokumente(pg):
    return pg.eval_on_selector_all('#liste li .info', 'els => els.map(e => e.textContent)')

fehler = []
with sync_playwright() as p:
    b = p.chromium.launch()
    # 1) mit Voxtral: Datum aus Datei, Strukturieren, Übernehmen, kein Duplikat
    m, a, basis = starte(True)
    try:
        pg = b.new_page(); pg.on('pageerror', lambda e: fehler.append(str(e)))
        pg.goto(basis); pg.wait_for_timeout(1000)
        pg.evaluate("""() => { const f = new File([new Uint8Array(2000)], 'aufnahme.wav', { type: 'audio/wav', lastModified: Date.UTC(2026, 10, 20, 10) });
          const dt = new DataTransfer(); dt.items.add(f); const i = document.getElementById('dateiwahl'); i.files = dt.files; i.dispatchEvent(new Event('change')); }""")
        pg.wait_for_selector('.u-datum'); pg.wait_for_function("document.querySelector('.u-transkript') && document.querySelector('.u-transkript').value.includes('null null')")
        assert pg.input_value('.u-datum') == '20.11.2026', pg.input_value('.u-datum')
        assert pg.is_disabled('#btnStart'), 'Gutachten darf vor Übernehmen nicht starten'
        pg.click('.u-strukturieren'); pg.wait_for_function("document.querySelector('.u-struktur').value.includes('5-0-30')")
        pg.click('.u-uebernehmen'); pg.wait_for_timeout(200)
        name = 'Aktuelle Untersuchung vom 20.11.2026 (Diktat, ärztlich geprüft)'
        assert sum(name in d for d in dokumente(pg)) == 1, dokumente(pg)
        assert not pg.is_disabled('#btnStart')
        pg.click('.u-bearbeiten'); pg.click('.u-uebernehmen'); pg.wait_for_timeout(200)
        assert sum(name in d for d in dokumente(pg)) == 1 and len(dokumente(pg)) == 1, dokumente(pg)
        print('OK mit Voxtral')
    finally:
        a.terminate(); m.terminate()
    # 2) ohne Voxtral: Einfügefeld
    m, a, basis = starte(False)
    try:
        pg = b.new_page(); pg.on('pageerror', lambda e: fehler.append(str(e)))
        pg.goto(basis); pg.wait_for_timeout(1000)
        pg.click('#btnEinfuegen'); pg.fill('.u-transkript', 'Diktat aus Bionic: OSG rechts null null dreißig')
        pg.click('.u-strukturieren'); pg.wait_for_function("document.querySelector('.u-struktur').value.includes('5-0-30')")
        pg.click('.u-uebernehmen'); pg.wait_for_timeout(200)
        assert any('Aktuelle Untersuchung vom' in d for d in dokumente(pg)), dokumente(pg)
        print('OK ohne Voxtral (Einfügen)')
    finally:
        a.terminate(); m.terminate()
    def einfuegen_und_strukturieren(pg):
        pg.click('#btnEinfuegen'); pg.fill('.u-transkript', 'OSG rechts null null dreißig')
        pg.click('.u-strukturieren')
        pg.wait_for_function("!document.querySelector('.u-strukturieren').disabled", timeout=10000)
    # 3) Kontext erschöpft und 4) Verbindungsabbruch: Übernehmen gesperrt
    for ende in ['length', 'abbruch']:
        m, a, basis = starte(True, {'STRUKTUR_ENDE': ende})
        try:
            pg = b.new_page(); pg.on('pageerror', lambda e: fehler.append(str(e)))
            pg.goto(basis); pg.wait_for_timeout(1000)
            einfuegen_und_strukturieren(pg)
            assert pg.is_disabled('.u-uebernehmen'), f'Übernehmen muss bei {ende} gesperrt sein'
            assert pg.inner_text('.u-hinweis').strip(), f'Hinweis fehlt bei {ende}'
            print(f'OK Ende {ende}: Übernehmen gesperrt')
        finally:
            a.terminate(); m.terminate()
    # 5) Änderung nach dem Übernehmen sperrt das Gutachten bis zum erneuten Übernehmen
    m, a, basis = starte(True)
    try:
        pg = b.new_page(); pg.on('pageerror', lambda e: fehler.append(str(e)))
        pg.goto(basis); pg.wait_for_timeout(1000)
        einfuegen_und_strukturieren(pg); pg.click('.u-uebernehmen'); pg.wait_for_timeout(200)
        assert not pg.is_disabled('#btnStart')
        pg.click('.u-bearbeiten'); pg.fill('.u-struktur', 'korrigiert: OSG rechts 5-0-35'); pg.wait_for_timeout(200)
        assert pg.is_disabled('#btnStart'), 'nach Änderung ohne Übernehmen darf das Gutachten nicht starten'
        pg.click('.u-uebernehmen'); pg.wait_for_timeout(200)
        assert not pg.is_disabled('#btnStart')
        text = pg.evaluate("dateien[0].text")
        assert '5-0-35' in text, text
        print('OK Änderung nach Übernehmen')
    finally:
        a.terminate(); m.terminate()
    # 6) Neuaufbau der Liste während des Strukturierens
    m, a, basis = starte(True, {'STRUKTUR_VERZOEGERUNG_MS': '1500'})
    try:
        pg = b.new_page(); pg.on('pageerror', lambda e: fehler.append(str(e)))
        pg.goto(basis); pg.wait_for_timeout(1000)
        pg.click('#btnEinfuegen'); pg.fill('.u-transkript', 'OSG rechts null null dreißig')
        pg.click('.u-strukturieren'); pg.wait_for_timeout(300)
        pg.click('#btnPruefen'); pg.wait_for_timeout(300)
        pg.wait_for_function("document.querySelector('.u-struktur').value.includes('5-0-30')", timeout=10000)
        pg.wait_for_timeout(300)
        assert not pg.is_disabled('.u-uebernehmen'), 'Übernehmen nach Neuaufbau noch gesperrt'
        print('OK Neuaufbau während Strukturieren')
    finally:
        a.terminate(); m.terminate()
    b.close()
assert not fehler, fehler
print('ALLE UI-TESTS OK')
