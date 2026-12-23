#!/usr/bin/env python3
"""Nieve MEDIDA en las estaciones automáticas (telenivómetros) del SAIH Ebro, en el Pirineo → data/nieve/estaciones.json

Cada estación lleva:
- la altura de nieve medida (cm), el equivalente en agua (mm) y la fecha del dato (provisional, como la publica la CHE);
- «modelo»: lo que da nuestro propio cálculo en ese punto y ese día. Es el mismo que nieveSuelo() en js/main.js:
  Open-Meteo snow_depth más un balance de 14 días, a la altitud de la estación.

La web compara las dos cosas y corrige el espesor estimado de las cumbres cercanas.
Origen: Confederación Hidrográfica del Ebro, SAIH Ebro (permite reproducir los datos citando el origen).

Uso: python3 tools/nieve_estaciones.py   (lo llama tools/diario.sh)
"""
import json, os, subprocess, sys, time, urllib.request
from datetime import date

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(RAIZ, 'data', 'nieve', 'estaciones.json')
ALTS = os.path.join(RAIZ, 'tools', 'datos', 'estaciones_nieve_alt.json')   # altitud de cada estación (se calcula una vez)
URL = 'https://www.saihebro.com/api/mapa/getDatosMapa?slug=mapa-telenivometros-TN1-pirineos'
UA = {'user-agent': 'Mozilla/5.0 (tresmiles)'}


def baja(url, tries=3):
    for i in range(tries):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40))
        except Exception as e:
            if i == tries - 1: raise
            time.sleep(5 * (i + 1))


def num(v):
    try:
        v = float(str(v).replace(',', '.'))
        return v if v == v else None
    except (TypeError, ValueError):
        return None


def utm_a_grados(pts):
    """UTM 30N (ETRS89, EPSG:25830) → (lat, lon), con cs2cs de PROJ"""
    ent = ''.join(f'{x} {y}\n' for x, y in pts)
    sal = subprocess.run(['cs2cs', '-f', '%.5f', 'EPSG:25830', 'EPSG:4326'], input=ent, capture_output=True, text=True, check=True).stdout.split('\n')
    return [(float(l.split()[0]), float(l.split()[1])) for l in sal if l.strip()]


def modelo(est, dia):
    """el espesor (cm) que calcula la web para ese punto y ese día: max(snow_depth a mediodía, balance de 14 días)"""
    lat = ','.join(f"{e['lat']:.4f}" for e in est); lon = ','.join(f"{e['lon']:.4f}" for e in est)
    alt = ','.join(str(e['alt']) for e in est)
    r = baja(f'https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&elevation={alt}&hourly=snow_depth'
             f'&daily=snowfall_sum,temperature_2m_max&past_days=14&forecast_days=1&timezone=Europe%2FMadrid')
    if isinstance(r, dict): r = [r]
    sal = []
    for e, n in zip(est, r):
        d, h, f = n['daily'], n['hourly'], dia[e['id']]
        b = 0.0
        for i, t in enumerate(d['time']):
            if t > f: break
            b = max(0.0, b - max(0.0, d['temperature_2m_max'][i] or 0) * 0.8 - 0.2) + (d['snowfall_sum'][i] or 0)
        j = h['time'].index(f + 'T12:00') if f + 'T12:00' in h['time'] else -1
        sd = (h['snow_depth'][j] or 0) * 100 if j >= 0 else 0
        sal.append(round(max(b, sd)))
    return sal


def main():
    datos = baja(URL)['DATOS']
    alts = json.load(open(ALTS)) if os.path.exists(ALTS) else {}
    crudo = []
    for x in datos:
        # cada señal trae su valor, su fecha y su calidad (1 = buena). La altura de nieve (NIEVE, cm) se actualiza cada 15 min;
        # el equivalente en agua (NAGUA, mm) llega una vez al día y suele ir 1-2 días por detrás: va con su propia fecha
        sen = {t.get('LS_TIPO_SENAL'): t for t in x.get('TAGS') or [] if str(t.get('LS_CALIDAD')) == '1'}
        nv, ag = sen.get('NIEVE'), sen.get('NAGUA')
        cm = num(nv.get('VALOR')) if nv else None
        if cm is None or x.get('LR_UTM_X') is None: continue
        agua = num(ag.get('VALOR')) if ag else None
        crudo.append({'id': x['CW_REMOTA_TXT'], 'nombre': x['LR_NOMBRE_CORTO'].strip().title(), 'utm': (x['LR_UTM_X'], x['LR_UTM_Y']),
                      'cm': round(cm), 'fecha': nv['ULTIMA_FECHA'][:16].replace(' ', 'T'),
                      **({'agua': round(agua), 'fechaAgua': ag['ULTIMA_FECHA'][:10]} if agua is not None else {})})
    if not crudo: sys.exit('sin datos del SAIH Ebro')
    for e, (lat, lon) in zip(crudo, utm_a_grados([e['utm'] for e in crudo])):
        e['lat'], e['lon'] = round(lat, 5), round(lon, 5); del e['utm']
    falta = [e for e in crudo if e['id'] not in alts]
    if falta:   # altitud del terreno (Copernicus 90 m, Open-Meteo): solo la primera vez
        r = baja('https://api.open-meteo.com/v1/elevation?latitude=' + ','.join(str(e['lat']) for e in falta) + '&longitude=' + ','.join(str(e['lon']) for e in falta))
        for e, a in zip(falta, r['elevation']): alts[e['id']] = round(a)
        json.dump(alts, open(ALTS, 'w'), indent=1, ensure_ascii=False)
    for e in crudo: e['alt'] = alts[e['id']]
    # medidas imposibles o viejas fuera: más de 6 m de nieve, o de hace más de 3 días
    hoy = date.today()
    est = [e for e in crudo if 0 <= e['cm'] <= 600 and (hoy - date.fromisoformat(e['fecha'][:10])).days <= 3]
    for e, m in zip(est, modelo(est, {e['id']: e['fecha'][:10] for e in est})): e['modelo'] = m
    viejo = json.load(open(SALIDA)) if os.path.exists(SALIDA) else {}
    nuevo = {'fuente': 'SAIH Ebro (Confederación Hidrográfica del Ebro), datos provisionales', 'estaciones': est}
    if {k: v for k, v in viejo.items() if k != 'leido'} == nuevo:
        print('estaciones de nieve: sin cambios'); return
    nuevo['leido'] = time.strftime('%Y-%m-%dT%H:%M')
    json.dump(nuevo, open(SALIDA, 'w'), ensure_ascii=False, separators=(',', ':'))
    for e in est: print(f"{e['nombre']:18s} {e['alt']:5d} m  {e['fecha']}  medido {e['cm']:4d} cm · modelo {e['modelo']:4d} cm")


if __name__ == '__main__':
    main()
