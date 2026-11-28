"""Schneidet die Regions- und Bemessungsmodule wortgetreu aus dem Framework heraus.

Aufruf: python3 framework_zerlegen.py <Framework.md> <Zielordner>
Ergebnis: <Ziel>/<KÜRZEL>/messregeln.md, guv-mde.md, puv-invaliditaet.md, sgb9-gdb.md und <Ziel>/regionen.json
"""
import json
import re
import sys

quelle, ziel = sys.argv[1], sys.argv[2]
L = open(quelle, encoding='utf-8').read().split('\n')
kopf = [(i, len(m.group(1))) for i, l in enumerate(L) if (m := re.match(r'^(#{2,5}) ', l))]


def abschnitt(muster):
    """Ab der Überschrift, die muster trifft, bis zur nächsten Überschrift gleicher oder höherer Ebene."""
    for n, (i, ebene) in enumerate(kopf):
        if re.match(muster, L[i]):
            ende = next((j for j, e in kopf[n + 1:] if e <= ebene), len(L))
            text = '\n'.join(L[i:ende])
            # HTML-Anker entfernen, sonst wortgetreu
            text = re.sub(r'^<a id="[^"]*"></a>\s*$', '', text, flags=re.M).strip() + '\n'
            return text
    return None


REGIONEN = [
    ('SCH', 'Schulter und Oberarm'),
    ('ELL', 'Ellenbogen und Unterarm'),
    ('HAN', 'Handgelenk, Hand und Finger'),
    ('HUE', 'Hüfte und Oberschenkel'),
    ('KNI', 'Knie und Unterschenkel'),
    ('FUS', 'Sprunggelenk, Fuß und Zehen'),
    ('WS', 'Wirbelsäule'),
    ('ALLG', 'Regionübergreifend (Gliedmaßenverluste, Endoprothesen, Nerven, Arthrose u. a.)'),
]
TEILE = [
    ('messregeln', 'Messregeln und Prüfliste (Teil C)', r'^### Modul K-{k} '),
    ('guv-mde', 'Orientierungswerte MdE – gesetzliche Unfallversicherung (R1)', r'^#### R1-MdE-{k} '),
    ('puv-invaliditaet', 'Orientierungswerte Invalidität – private Unfallversicherung (R2)', r'^#### R2-INV-{k} '),
    ('sgb9-gdb', 'Orientierungswerte GdB – Schwerbehindertenrecht (R5)', r'^#### R5-GdB-{k} '),
]

import os
verzeichnis = []
for kuerzel, name in REGIONEN:
    os.makedirs(os.path.join(ziel, kuerzel), exist_ok=True)
    eintrag = {'kuerzel': kuerzel, 'name': name, 'teile': {}}
    for datei, titel, muster in TEILE:
        text = abschnitt(muster.format(k=kuerzel))
        if not text:
            continue
        pfad = os.path.join(ziel, kuerzel, f'{datei}.md')
        open(pfad, 'w', encoding='utf-8').write(text)
        eintrag['teile'][datei] = {'titel': titel, 'datei': f'{kuerzel}/{datei}.md', 'zeichen': len(text)}
    verzeichnis.append(eintrag)

json.dump({
    'quelle': 'Framework Gutachten Agent Lehrbuchabgleich (reports/ im Team-Repository LeoHuaba/10-eigenes-projekt, Stand 27.11.2026)',
    'hinweis': 'Wortgetreue Auszüge. Änderungen nur im Framework vornehmen und danach neu zerlegen.',
    'regionen': verzeichnis,
}, open(os.path.join(ziel, 'regionen.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

for e in verzeichnis:
    print(e['kuerzel'], {k: v['zeichen'] for k, v in e['teile'].items()})
