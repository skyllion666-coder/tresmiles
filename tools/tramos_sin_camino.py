#!/usr/bin/env python3
"""Marca en las «Otras subidas» (data/subidas/<cumbre>.json) los tramos SIN CAMINO CONOCIDO: donde no hay ningún sendero, pista, calle ni carretera
de OpenStreetMap a menos de CERCA m (~/tresmiles-fuentes/sendas_osm.json + calles_osm.json) y el mapa de calor (data/calor) tiene menos de PASADAS
pasadas GPS a ±100 m. Ahí la subida no sigue nada real: el cálculo (tools/subidas.py) cruza huecos sin datos por donde le sale más barato
(p. ej. Punta Matosa desde el Collado de San Salvador: monte a través por el bosque y el final, sin nadie).
Se guardan como «sinCamino»: [[d0, d1], …] (metros desde la salida, como «hielo» y «empinado»), tramos de al menos MINIMO m, juntando huecos de menos de 60 m.
La app los pinta aparte y avisa. Uso: python3 tools/tramos_sin_camino.py [cumbre …] [--prueba]"""
import json, math, os, sys
import numpy as np
from PIL import Image
from collections import defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pegar_sendas as PS

ROOT = PS.ROOT; VENT = 10   # casillas de 10 m: nadie a ±100 m (la línea puede ir recta por un glaciar a 50-100 m de las trazas: Aneto)
CERCA, PASADAS, MINIMO, PASO = 25.0, 0.5, 100.0, 10.0   # PASADAS 0,5: ninguna (en el glaciar del Aneto hay solo 1-3: las trazas públicas son pocas)

def indice():
    segs, grid = [], defaultdict(list)
    for f in ('sendas_osm.json', 'calles_osm.json'):
        for w in json.load(open(os.path.join(PS.F, f))):
            g = [PS.xy(*p) for p in w['g']]
            for a, b in zip(g, g[1:]):
                k = len(segs); segs.append((a, b, w['id']))
                for i in range(int(min(a[0], b[0]) // 50), int(max(a[0], b[0]) // 50) + 1):
                    for j in range(int(min(a[1], b[1]) // 50), int(max(a[1], b[1]) // 50) + 1): grid[(i, j)].append(k)
    return segs, grid

def hay_camino(segs, grid, lon, lat):
    p = PS.xy(lon, lat); i0, j0 = int(p[0] // 50), int(p[1] // 50)
    for i in (i0 - 1, i0, i0 + 1):
        for j in (j0 - 1, j0, j0 + 1):
            for k in grid.get((i, j), ()):
                if PS.proyecta(p, segs[k])[1] < CERCA: return True
    return False

def tramos(P, segs, grid, calor):
    pas, (w, s, e, n) = calor; H, W = pas.shape
    malos = []   # (d, malo) cada PASO m
    for a, b in zip(P, P[1:]):
        L = b[3] - a[3]; k = max(1, int(L / PASO))
        for t in range(k):
            lo = a[0] + (b[0] - a[0]) * t / k; la = a[1] + (b[1] - a[1]) * t / k; d = a[3] + L * t / k
            r = int((n - la) / (n - s) * H); c = int((lo - w) / (e - w) * W)
            gps = pas[max(0, r - VENT):r + VENT + 1, max(0, c - VENT):c + VENT + 1].max() if 0 <= r < H and 0 <= c < W else 0
            malos.append((d, gps < PASADAS and not hay_camino(segs, grid, lo, la)))
    out, cur = [], None
    for d, m in malos:
        if m: cur = [d, d] if cur is None else [cur[0], d]
        elif cur: out.append(cur); cur = None
    if cur: out.append(cur)
    j = []
    for t in out:
        if j and t[0] - j[-1][1] < 60: j[-1][1] = t[1]
        else: j.append(list(t))
    return [[round(a), round(min(b + PASO, P[-1][3]))] for a, b in j if b - a >= MINIMO]

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; prueba = '--prueba' in sys.argv
    cumbres = args or sorted(f[:-5] for f in os.listdir(os.path.join(ROOT, 'data/subidas')) if f.endswith('.json') and f != 'index.json')
    idx = json.load(open(os.path.join(ROOT, 'data/calor/index.json'))); C = {}
    segs, grid = indice(); total = con = 0; metros = 0
    for c in cumbres:
        f = os.path.join(ROOT, 'data/subidas', c + '.json'); d = json.load(open(f))
        if d.get('zona') not in idx: continue
        if d['zona'] not in C:
            z = idx[d['zona']]; a = np.array(Image.open(os.path.join(ROOT, z['datos']))).astype(np.float32)
            C[d['zona']] = (a[..., 0] + (a[..., 1] * 256 + a[..., 2]) / 5, z['caja'])   # pasadas por casilla de 10 m (como build_calor)
        for s in d['subidas']:
            t = tramos(s['puntos'], segs, grid, C[d['zona']]); total += 1
            if t: con += 1; metros += sum(b - a for a, b in t); print(f"{s['id']}: {sum(b - a for a, b in t)} m sin camino conocido en {len(t)} tramos {t}", flush=True)
            if t: s['sinCamino'] = t
            else: s.pop('sinCamino', None)
        if not prueba: json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'{con} de {total} subidas con tramos sin camino conocido ({metros / 1000:.0f} km)')

if __name__ == '__main__': main()
