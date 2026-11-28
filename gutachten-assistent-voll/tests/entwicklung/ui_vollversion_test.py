# Nur Entwicklung: Browser-Test der Vollversion (PDF, Prüfbericht, Regionshinweis) mit Playwright
import os, subprocess, time, socket, base64, io
from playwright.sync_api import sync_playwright
from reportlab.pdfgen import canvas
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
def frei():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p

def gemischtes_pdf():
    # Seite 1 mit Textebene, Seite 2 nur Bild (Scan)
    buf = io.BytesIO(); c = canvas.Canvas(buf)
    c.drawString(72, 750, 'Erstbericht vom 07.09.2025: Distorsion OSG rechts, Beweglichkeit 10-0-30.')
    c.drawString(72, 730, 'Weitere Angaben zum Unfallhergang und zur Erstversorgung in der Notaufnahme.')
    c.showPage()
    img = Image.new('RGB', (600, 800), 'white'); ImageDraw.Draw(img).text((50, 50), 'Scan', fill='black')
    ib = io.BytesIO(); img.save(ib, 'PNG'); ib.seek(0)
    from reportlab.lib.utils import ImageReader
    c.drawImage(ImageReader(ib), 0, 0, 595, 842); c.showPage(); c.save()
    return base64.b64encode(buf.getvalue()).decode()

fehler = []
mp, ap = frei(), frei()
m = subprocess.Popen(['node', 'tests/entwicklung/ersatz-modellserver.js'], cwd=ROOT, env={**os.environ, 'PORT': str(mp), 'MIT_VOXTRAL': 'nein'})
a = subprocess.Popen(['node', 'server.js'], cwd=ROOT, stdout=subprocess.DEVNULL, env={'PATH': os.environ['PATH'], 'PORT': str(ap), 'LLM_URL': f'http://127.0.0.1:{mp}/v1', 'LLM_MODEL': 'qwen/qwen3.5-9b', 'EMBED_MODEL': 'kein', 'STT_URL': 'http://127.0.0.1:9/v1'})
time.sleep(1.2)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(); pg.on('pageerror', lambda e: fehler.append(str(e)))
        pg.goto(f'http://127.0.0.1:{ap}'); pg.wait_for_timeout(800)
        # Regionshinweis ohne Region
        assert 'kein Zahlenvorschlag' in pg.inner_text('#regionInfo'), pg.inner_text('#regionInfo')
        print('OK Regionshinweis')
        # PDF: Textseite direkt, Scanseite über das Modell
        pg.evaluate("""(b64) => { const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
          const f = new File([bytes], 'akte.pdf', { type: 'application/pdf' });
          const dt = new DataTransfer(); dt.items.add(f); const i = document.getElementById('dateiwahl'); i.files = dt.files; i.dispatchEvent(new Event('change')); }""", gemischtes_pdf())
        pg.wait_for_selector('.p-text', timeout=20000)
        pg.wait_for_function("document.querySelector('.p-uebernehmen') && !document.querySelector('.p-uebernehmen').disabled", timeout=20000)
        t = pg.input_value('.p-text')
        assert 'Seite 1' in t and 'Erstbericht vom 07.09.2025' in t, t
        assert 'Seite 2' in t and 'Abgelesen: Gescannter Arztbrief' in t, t
        assert t.index('Seite 1') < t.index('Seite 2')
        assert pg.is_disabled('#btnStart'), 'Gutachten darf vor Übernehmen des PDF nicht starten'
        pg.click('.p-uebernehmen'); pg.wait_for_timeout(200)
        assert not pg.is_disabled('#btnStart')
        print('OK PDF Text + Scan')
        # Gutachten (Ersatzserver streamt den Strukturier-Text) und Prüfbericht
        pg.click('#btnStart')
        pg.wait_for_selector('#pruefbericht .p-kennzahl', timeout=20000)
        assert 'Werte' in pg.inner_text('#pruefbericht'), pg.inner_text('#pruefbericht')
        print('OK Prüfbericht')
        b.close()
finally:
    a.terminate(); m.terminate()
assert not fehler, fehler
print('ALLE VOLLVERSION-UI-TESTS OK')
