#!/usr/bin/env python3
"""Peligro de aludes → data/aludes.json, para la ficha de cada cumbre (web) y la lista de rutas (app de campo).

Fuentes (desde el invierno 2026-27 AEMET ya no publica el boletín conjunto en PDF que leía tools/aludes_pdf_viejo.py):
- Pirineo aragonés: boletín de aludes.aragon.es (Gobierno de Aragón y AEMET, plataforma ALBINA), en CAAMLv6:
  https://static-aludes.aragon.es/bulletins/<día>/<día>_ES-AR_<es|en>_CAAMLv6.json
  Trae 20 zonas (ES-AR-01…20) con el nivel, los problemas (orientaciones y cotas) y los textos.
- Cataluña (con el Arán) y Andorra: solo el nivel, del resumen europeo de EAWS:
  https://static.avalanche.report/eaws_bulletins/<día>/<día>.ratings.json
- El lado francés no está en ninguno de los dos: la ficha enlaza al BRA de Météo-France.

El boletín del día D vale del día D-1 a las 17 h al día D a las 17 h. Se guardan los dos que puede haber (el que vale ahora y el
de mañana, si ya ha salido), y la página elige el que vale en ese momento.

Cada cumbre (data/peaks.json + data/menores.json) se asigna a su zona con los contornos de EAWS (tools/datos/aludes_zonas.geojson).
Uso: python3 tools/aludes.py   (lo llama tools/diario.sh)
"""
import json, os, sys, time, urllib.request, urllib.error
from datetime import datetime, timedelta, timezone

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(RAIZ, 'data', 'aludes.json')
ZONAS = os.path.join(RAIZ, 'tools', 'datos', 'aludes_zonas.geojson')
UA = {'user-agent': 'Mozilla/5.0 (tresmiles)'}
NIVEL = {'low': 1, 'moderate': 2, 'considerable': 3, 'high': 4, 'very_high': 5}
LIMITE_EAWS = 0   # en el resumen europeo no viene la cota que separa «alto» y «bajo»


def baja(url):
    try:
        return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40))
    except urllib.error.HTTPError as e:
        if e.code in (403, 404): return None
        raise


def dentro(poly, x, y):
    s = False
    for anillo in poly:   # el primero es el contorno; los demás, agujeros (cada cruce cambia el lado)
        for i in range(len(anillo)):
            (x1, y1), (x2, y2) = anillo[i - 1][:2], anillo[i][:2]
            if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1): s = not s
    return s


def zona_de(zonas, lon, lat):
    for z in zonas:
        g = z['geometry']
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        if any(dentro(p, lon, lat) for p in polys): return z['properties']['id']
    return None


def km_a_zona(zonas, lon, lat):
    """la zona más cercana y a cuántos km está su borde (para las cumbres que quedan justo fuera, en la frontera)"""
    import math
    kx, ky = 111.32 * math.cos(math.radians(lat)), 110.57
    mejor = (None, 1e9)
    for z in zonas:
        g = z['geometry']
        for poly in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]):
            for anillo in poly:
                for i in range(len(anillo)):
                    (x1, y1), (x2, y2) = anillo[i - 1][:2], anillo[i][:2]
                    ax, ay, bx, by = (x1 - lon) * kx, (y1 - lat) * ky, (x2 - lon) * kx, (y2 - lat) * ky
                    dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
                    t = 0 if L == 0 else max(0, min(1, -(ax * dx + ay * dy) / L))
                    d = math.hypot(ax + t * dx, ay + t * dy)
                    if d < mejor[1]: mejor = (z['properties']['id'], d)
    return mejor


def limpia(txt):
    return ' '.join((txt or '').replace('<br/>', ' ').replace('<br>', ' ').split()) or None


def aragon(dia):
    """las zonas de Aragón del boletín del día «dia» (o None si no ha salido)"""
    es = baja(f'https://static-aludes.aragon.es/bulletins/{dia}/{dia}_ES-AR_es_CAAMLv6.json')
    if not es: return None
    en = baja(f'https://static-aludes.aragon.es/bulletins/{dia}/{dia}_ES-AR_en_CAAMLv6.json') or {}
    en_por_id = {b['bulletinID']: b for b in en.get('bulletins', [])}
    regiones, textos, nombres, desde, hasta, pub = {}, [], {}, None, None, None
    for b in es['bulletins']:
        vt = b['validTime']; desde = min(desde or vt['startTime'], vt['startTime']); hasta = max(hasta or vt['endTime'], vt['endTime'])
        pub = max(pub or b['publicationTime'], b['publicationTime'])
        dr = [r for r in b.get('dangerRatings', []) if r.get('mainValue') in NIVEL]
        if not dr: continue
        alto = [NIVEL[r['mainValue']] for r in dr if r.get('elevation', {}).get('lowerBound')]
        bajo = [NIVEL[r['mainValue']] for r in dr if r.get('elevation', {}).get('upperBound')]
        lim = next((r['elevation'].get('lowerBound') or r['elevation'].get('upperBound') for r in dr if r.get('elevation')), None)
        z = {'n': max(NIVEL[r['mainValue']] for r in dr)}
        if alto and bajo and max(alto) != max(bajo): z.update(alto=max(alto), bajo=max(bajo), limite=int(lim) if str(lim).isdigit() else lim)
        z['prob'] = [{k: v for k, v in (('t', p['problemType']), ('asp', p.get('aspects')),
                      ('min', int(p['elevation']['lowerBound']) if str(p.get('elevation', {}).get('lowerBound', '')).isdigit() else None),
                      ('max', int(p['elevation']['upperBound']) if str(p.get('elevation', {}).get('upperBound', '')).isdigit() else None)) if v}
                     for p in b.get('avalancheProblems', [])]
        e = en_por_id.get(b['bulletinID'], {})
        textos.append({'es': limpia(b.get('avalancheActivity', {}).get('highlights')), 'en': limpia(e.get('avalancheActivity', {}).get('highlights')),
                       'manto_es': limpia(b.get('snowpackStructure', {}).get('comment'))})
        z['tx'] = len(textos) - 1
        for r in b.get('regions', []):
            regiones[r['regionID']] = z; nombres[r['regionID']] = r['name'].strip()
    return {'desde': desde, 'hasta': hasta, 'publicado': pub, 'regiones': regiones, 'textos': textos}, nombres


def eaws(dia, prefijos=('ES-CT', 'AD')):
    """el nivel de Cataluña y Andorra del resumen europeo del día «dia» (D-1 17 h → D 17 h, hora de Madrid)"""
    r = baja(f'https://static.avalanche.report/eaws_bulletins/{dia}/{dia}.ratings.json')
    if not r: return None
    m = r.get('maxDangerRatings', {})
    reg = {}
    for k, v in m.items():
        if ':' in k or not k.startswith(prefijos) or not isinstance(v, int) or not 1 <= v <= 5: continue
        z = {'n': v}
        a, b = m.get(k + ':high'), m.get(k + ':low')
        if isinstance(a, int) and isinstance(b, int) and a != b: z.update(alto=a, bajo=b)
        reg[k] = z
    if not reg: return None
    d = datetime.fromisoformat(dia)
    ini = (d - timedelta(days=1)).replace(hour=16, tzinfo=timezone.utc)   # 17 h de Madrid en invierno
    return {'desde': ini.isoformat().replace('+00:00', 'Z'), 'hasta': (ini + timedelta(days=1)).isoformat().replace('+00:00', 'Z'), 'regiones': reg}


def main():
    zonas = json.load(open(ZONAS))['features']
    ahora = datetime.now(timezone.utc)
    dias = [(ahora + timedelta(days=k)).date().isoformat() for k in (0, 1)]   # el que vale ahora y el de mañana
    partes, nombres = [], {}
    for dia in dias:
        a = aragon(dia)
        if a: partes.append({'fuente': 'ES-AR', 'dia': dia, **a[0]}); nombres.update(a[1])
        e = eaws(dia)
        if e: partes.append({'fuente': 'EAWS', 'dia': dia, **e})
    # quitar lo que ya ha caducado
    partes = [p for p in partes if datetime.fromisoformat(p['hasta'].replace('Z', '+00:00')) > ahora]
    # cada cumbre, en su zona (los contornos no cambian: se recalcula siempre, son 1.200 puntos)
    picos = json.load(open(os.path.join(RAIZ, 'data', 'peaks.json')))['picos']
    try: picos += json.load(open(os.path.join(RAIZ, 'data', 'menores.json'))).get('picos', [])
    except FileNotFoundError: pass
    cumbres = {}
    for p in picos:
        if p.get('lat') is None: continue
        z = zona_de(zonas, p['lon'], p['lat'])
        if z: cumbres[p['id']] = z; continue
        z, d = km_a_zona(zonas, p['lon'], p['lat'])
        if z and d <= 1.5: cumbres[p['id']] = '~' + z   # «~»: fuera de la zona por poco (en la frontera): la ficha lo dice
    nuevo = {'temporada': bool(partes), 'partes': partes, 'nombres': nombres, 'cumbres': cumbres}
    viejo = {}
    if os.path.exists(SALIDA):
        try: viejo = json.load(open(SALIDA))
        except Exception: pass
    viejo.pop('leido', None)
    if viejo == nuevo:
        print('aludes: sin cambios'); return
    nuevo['leido'] = time.strftime('%Y-%m-%dT%H:%M')
    json.dump(nuevo, open(SALIDA, 'w'), ensure_ascii=False, separators=(',', ':'))
    for p in partes:
        niv = {}
        for z in p['regiones'].values(): niv[z['n']] = niv.get(z['n'], 0) + 1
        print(p['fuente'], p['dia'], p['desde'], '→', p['hasta'], 'zonas por nivel:', dict(sorted(niv.items())))
    print('cumbres con zona:', len(cumbres), 'de', len(picos))


if __name__ == '__main__':
    main()
