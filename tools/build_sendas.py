#!/usr/bin/env python3
"""Capa «Sendas y pistas» (botón del mapa): los caminos de OpenStreetMap (~/tresmiles-fuentes/sendas_osm.json, los mismos de tools/pegar_sendas.py)
en teselas de 5 km en coordenadas del mundo de la web (x este, z sur, metros; tools/build_paquete.py → toXZ), simplificados a 3 m.
Salida: data/sendas/index.json {lado, teselas: ["i_j", …]} y data/sendas/<i>_<j>.json {l: [[tipo, x0, z0, dx, dz, …], …]} (tipo 0 senda, 1 pista, 2 vía ferrata).
Un camino que cruza teselas va entero en la de su primer punto (las teselas se cargan con margen). Datos © colaboradores de OpenStreetMap (ODbL).
Uso de cada camino según el mapa de calor (data/calor/<zona>-datos.png, trazas GPS reales): en OSM hay atajos, variantes viejas y caminos dibujados a ojo
que casi nadie pisa y que, dibujados todos igual, hacían una maraña de triángulos y picos alrededor del camino bueno (Casa de Piedra, Panticosa).
El tipo lleva sumado 3·uso: uso 0 normal, 1 poco usado (se dibuja más tenue), 2 casi nadie (muy tenue y fino). Sin calor alrededor (zona sin trazas o con muy pocas)
el camino se deja normal: no se sabe.
Uso: python3 tools/build_sendas.py"""
import json, math, os, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gpx2json import dp
T = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(T, '..')
src = open(os.path.join(T, 'build_paquete.py')).read().replace("os.path.dirname(os.path.abspath(__file__))", repr(T))
exec(src[src.index('ROOT ='):src.index('def aplana_sombras')])
LADO5 = 5000; TIPO = {'track': 1, 'via_ferrata': 2}
import numpy as np
from PIL import Image
from scipy.ndimage import maximum_filter
_c = open(os.path.join(T, 'build_calor.py')).read(); PUNTOS_PASADA = float(_c.split('PUNTOS_PASADA =')[1].split()[0])
CALOR = []   # (caja, pasadas por píxel con el máximo a ±1 píxel, máximo a ±500 m)
_ix = os.path.join(ROOT, 'data/calor/index.json')
for k, v in (json.load(open(_ix)).items() if os.path.exists(_ix) else []):
    d = np.asarray(Image.open(os.path.join(ROOT, v['datos'])).convert('RGB')).astype(np.float32)
    pas = d[:, :, 0] + (d[:, :, 1] * 256 + d[:, :, 2]) / PUNTOS_PASADA
    CALOR.append((v['caja'], maximum_filter(pas, size=3), maximum_filter(pas, size=101)))
REF_MIN = 5          # pasadas: si a 500 m a la redonda nada llega a esto, hay pocas trazas y no se juzga
def uso(g):
    m, ref, tot = [], 0, 0
    for (a, b), (c, d) in zip(g, g[1:] + [g[-1]]):
        n = max(1, int(math.hypot((c - a) * 81800, (d - b) * 111320) // 10))
        for s_ in range(n):
            lon, lat = a + (c - a) * s_ / n, b + (d - b) * s_ / n; v = None; tot += 1
            for caja, pas, mx in CALOR:
                if not (caja[0] <= lon <= caja[2] and caja[1] <= lat <= caja[3]): continue
                H, W = pas.shape; i = min(H - 1, int((caja[3] - lat) / (caja[3] - caja[1]) * H)); j = min(W - 1, int((lon - caja[0]) / (caja[2] - caja[0]) * W))
                v = max(v or 0, pas[i, j]); ref = max(ref, mx[i, j])
            if v is not None: m.append(v)
    if not m or len(m) < 0.6 * tot or ref < REF_MIN: return 0
    med = float(np.median(m)); f3 = sum(x >= 3 for x in m) / len(m)
    if med < 1.6 and f3 < 0.25: return 2
    if med < 3 and f3 < 0.5: return 1
    return 0
# ATENUAR SOLO SI HAY ALTERNATIVA (Campo 96): atenuar sirve para distinguir el camino bueno de sus variantes; un camino que es el único por allí
#   no se atenúa aunque el calor diga poco. En un glaciar o una pedrera cada uno va por donde ve y las trazas se abren en abanico: sobre la línea caen
#   pocas y el camino salía casi invisible (Aneto: del Portillón Superior al collado de Coronas). Un camino poco usado se queda tenue solo si en al menos
#   la mitad de su largo hay otro MÁS usado a menos de ALT m
ALT, PASO_M = 120, 20
CAM = []   # (w, puntos en metros cada PASO_M, tipo, uso)
for w in json.load(open(os.path.expanduser('~/tresmiles-fuentes/sendas_osm.json'))):
    p = [toXZ(lon, lat) for lon, lat in w['g']]
    p = [q[:2] for q in dp([(x, z, 0) for x, z in p], 3.0)]
    q = [(round(x), round(z)) for x, z in p]
    if len(q) < 2: continue
    t = TIPO.get(w['h'], 0); u = uso(w['g']) if t != 2 else 0
    m = []
    for (a, b), (c, d) in zip(q, q[1:]):
        n = max(1, int(math.hypot(c - a, d - b) // PASO_M))
        m += [(a + (c - a) * k / n, b + (d - b) * k / n) for k in range(n)]
    m.append(q[-1]); CAM.append((q, m, t, u))
REJ = {}   # rejilla de ALT m: (i, j) → [(x, z, uso), …] de todos los caminos
for q, m, t, u in CAM:
    for x, z in m: REJ.setdefault((math.floor(x / ALT), math.floor(z / ALT)), []).append((x, z, u))
def alternativa(m, u):
    si = 0
    for x, z in m:
        i, j = math.floor(x / ALT), math.floor(z / ALT)
        if any(uu < u and (xx - x) ** 2 + (zz - z) ** 2 < ALT * ALT for di in (-1, 0, 1) for dj in (-1, 0, 1) for xx, zz, uu in REJ.get((i + di, j + dj), ())): si += 1
    return si >= 0.5 * len(m)
cuenta = [0, 0, 0]; sueltos = 0
out = {}
for q, m, t, u in CAM:
    if u and not alternativa(m, u): u = 0; sueltos += 1
    cuenta[u] += 1
    lin = [t + 3 * u, q[0][0], q[0][1]]
    for (a, b), (c, d) in zip(q, q[1:]): lin += [c - a, d - b]
    k = f'{math.floor(q[0][0] / LADO5)}_{math.floor(q[0][1] / LADO5)}'
    out.setdefault(k, []).append(lin)
print('poco usados que son el único camino por allí (se dibujan normales):', sueltos)
D = os.path.join(ROOT, 'data/sendas'); shutil.rmtree(D, ignore_errors=True); os.makedirs(D)
for k, l in out.items(): json.dump({'l': l}, open(os.path.join(D, k + '.json'), 'w'), separators=(',', ':'))
json.dump({'lado': LADO5, 'teselas': sorted(out)}, open(os.path.join(D, 'index.json'), 'w'), separators=(',', ':'))
tot = sum(os.path.getsize(os.path.join(D, f)) for f in os.listdir(D))
print('uso: normal', cuenta[0], '· poco', cuenta[1], '· casi nadie', cuenta[2]); print(len(out), 'teselas,', sum(len(l) for l in out.values()), 'caminos,', round(tot / 1e6, 1), 'MB')
