#!/usr/bin/env python3
"""Subidas que PASAN ANTES POR OTRA CUMBRE MÁS ALTA (app de campo, Campo 97): data/subidas/<pico>.json → data/subidas_cumbres.json
{pasa: {id_subida: [[nombre, altitud], …]}, quita: [id_subida, …]}.
Ejemplo: la subida al Pavots (3095 m) desde la Cabaña de Santa Ana sube al Posets (3369 m) y sigue toda la cresta de Espadas: no es una ruta al Pavots,
es una travesía de cresta. Una subida pasa por una cumbre si va a menos de CERCA m de ella (de data/peaks.json o data/menores.json) antes de los últimos
FIN m y la cumbre es al menos MAS m más alta que la de la ruta (altitudes del mapa, no las del GPS de la traza).
Si la cumbre tiene otras subidas que no pasan por ninguna más alta, estas se quitan (fiable antes que cantidad); si no (a Las Espadas se va siempre
por el Posets), se quedan con el aviso. También se quitan siempre las que cruzan una pared (tools/datos/subidas_pared.json). Uso: python3 tools/subidas_cumbres.py (después de tools/subidas.py)."""
import json, math, glob, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CERCA, FIN, MAS = 40, 150, 30
pk = json.load(open(f'{R}/data/peaks.json'))['picos']
try: pk += [p for p in json.load(open(f'{R}/data/menores.json')).get('picos', [])]
except FileNotFoundError: pass
pk = [p for p in pk if p.get('altitud') and p.get('nombre')]
alt = {}
for p in pk: alt.setdefault(p['id'], p['altitud'])
d = lambda a, b: math.hypot((a[0] - b[0]) * 111320 * math.cos(math.radians(a[1])), (a[1] - b[1]) * 111320)
pasa, quita = {}, []
for f in sorted(glob.glob(f'{R}/data/subidas/*.json')):
    if f.endswith('index.json'): continue
    S = json.load(open(f)); pid = S.get('pico'); sub = S.get('subidas', [])
    for s in sub:
        P = s['puntos']; fin = P[-1]; meta = alt.get(pid, fin[2])
        lar = [0.0]
        for a, b in zip(P, P[1:]): lar.append(lar[-1] + d(a, b))
        vistos = {}
        for p in pk:
            if p['id'] == pid or p['altitud'] < meta + MAS or abs(p['lon'] - fin[0]) > 0.15 or abs(p['lat'] - fin[1]) > 0.1: continue
            i = min(range(len(P)), key=lambda i: d(P[i], (p['lon'], p['lat'])))
            if d(P[i], (p['lon'], p['lat'])) < CERCA and lar[-1] - lar[i] > FIN:
                k = round(p['lon'], 3), round(p['lat'], 3)   # (la misma cumbre en las dos listas)
                if k not in vistos or vistos[k][1] < p['altitud']: vistos[k] = [p['nombre'], p['altitud'], i]
        if vistos: pasa[s['id']] = [v[:2] for v in sorted(vistos.values(), key=lambda v: v[2])]
    limpias = [s for s in sub if s['id'] not in pasa]
    if limpias: quita += [s['id'] for s in sub if s['id'] in pasa]
# y las que cruzan una pared (comprobadas con el LiDAR, tools/datos/subidas_pared.json): fuera siempre, tenga o no otras la cumbre
pared = [i for k, v in json.load(open(f'{R}/tools/datos/subidas_pared.json')).items() if not k.startswith('_') for i in v]
quita += [i for i in pared if i not in quita]
json.dump({'pasa': {k: v for k, v in pasa.items() if k not in quita}, 'quita': quita}, open(f'{R}/data/subidas_cumbres.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(pasa), 'subidas pasan antes por una cumbre más alta:', len(quita), 'se quitan (la cumbre tiene otras),', len(pasa) - len(quita), 'se quedan con aviso')
for k, v in pasa.items(): print(' ', 'QUITA' if k in quita else 'aviso', k, ', '.join(f'{n} {a}' for n, a in v))
