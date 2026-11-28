#!/usr/bin/env python3
"""Malla de una aguja (OBJ con UV) a partir de su forma LiDAR (tools/aguja_lidar.py) y de una textura desenrollada de una foto.
- Anillos de 64 vértices, uno por metro, en las coordenadas de la web (metros; x este, z sur) relativas al pie del eje; y = altitud − base (sin exagerar).
- Por debajo de donde la aguja se junta con la pared vecina (--libre) se prolonga hasta --base con el último anillo libre, algo más ancho (queda bajo el relieve).
- Los surcos entre bolos: donde la textura tiene una franja oscura, el radio se estrecha un poco (forma y textura coinciden).
- La textura se pone dos veces alrededor, la segunda en espejo (sin costura).
Uso: ~/.venvs/lidar/bin/python tools/aguja_malla.py <forma.json> <textura.png> <salida.obj> [--libre 788] [--base 760] [--alto-textura 46] [--surco 0.07]
Imprime x, z (mundo de la web), base y cima para data/agujas.json."""
import argparse, json, math, os
import numpy as np
from PIL import Image
from pyproj import Transformer
from scipy.ndimage import gaussian_filter1d

ap = argparse.ArgumentParser(); ap.add_argument('forma'); ap.add_argument('textura'); ap.add_argument('salida')
ap.add_argument('--libre', type=float, default=788); ap.add_argument('--base', type=float, default=760); ap.add_argument('--alto-textura', type=float, default=46)
ap.add_argument('--surco', type=float, default=0.07); ap.add_argument('--ensancha', type=float, default=0.01)   # por metro, bajo --libre
a = ap.parse_args()
F = json.load(open(a.forma)); niv = [n for n in F['niveles'] if n['h'] >= a.libre]   # de arriba abajo
ult = niv[-1]; h = ult['h'] - 1
while h >= a.base:   # prolongación bajo el relieve
    k = 1 + a.ensancha * (ult['h'] - h); niv.append(dict(h=h, cx=ult['cx'], cy=ult['cy'], r=[v * k for v in ult['r']])); h -= 1
niv = niv[::-1]   # de abajo arriba
base = niv[0]['h']; cima = F['cima']
# surcos: brillo medio por fila de la textura (oscuro = junta entre bolos)
T = np.asarray(Image.open(a.textura).convert('L'), np.float32); fila = T.mean(1); fila = gaussian_filter1d(fila, 3)
fila = (fila - gaussian_filter1d(fila, 60)); fila = np.clip(-fila / (np.abs(fila).max() + 1e-6), 0, 1)   # 0..1, 1 = surco más marcado
top_libre = niv[-1]['h']
def surco(hh):
    v = (cima - hh) / a.alto_textura
    if v < 0 or v > 1: return 0.0
    return float(fila[min(len(fila) - 1, int(v * len(fila)))])
# UTM → lon/lat → mundo de la web (como js/geo.js y tools/build_pieza_lidar.py)
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
meta = json.load(open(os.path.join(R, 'data/terrain/meta.json'))); meta['nrows'] = meta.get('nrows0', meta['nrows'])
if meta.get('iw'): meta['lon0'] += meta['iw'] * meta['chunk'] * meta['step']; meta['ncols'] = meta['ncols0']
latC = meta['lat0'] - ((meta['nrows'] - 1) * meta['step']) / 2; mLat = 111132.0; mLon = 111320.0 * math.cos(math.radians(latC))
W = (meta['ncols'] - 1) * meta['step'] * mLon; D = (meta['nrows'] - 1) * meta['step'] * mLat
inv = Transformer.from_crs(25830, 4326, always_xy=True)
def mundo(ux, uy):
    lon, lat = inv.transform(ux, uy); return (lon - meta['lon0']) * mLon - W / 2, (meta['lat0'] - lat) * mLat - D / 2
px, py = F['centro']['utm']; ox, oz = mundo(px + niv[0]['cx'], py + niv[0]['cy'])
A = np.linspace(0, 2 * math.pi, 64, endpoint=False)
V, VT, FC = [], [], []
for n in niv:
    s = 1 - a.surco * surco(n['h'])
    for q in range(65):   # el vértice 64 repite el 0 con u = 1 (costura de la textura)
        th = A[q % 64]; r = n['r'][q % 64] * s
        wx, wz = mundo(px + n['cx'] + r * math.cos(th), py + n['cy'] + r * math.sin(th))
        V.append((wx - ox, n['h'] - base, wz - oz)); VT.append((q / 64, 1 - (cima - n['h']) / a.alto_textura))
for k in range(len(niv) - 1):
    for q in range(64):
        i0 = k * 65 + q; i1 = i0 + 1; j0 = i0 + 65; j1 = j0 + 1
        FC.append((i0, j0, j1)); FC.append((i0, j1, i1))   # caras hacia fuera (x este, y arriba, z sur; ángulo de este hacia norte)
# tapa: un vértice en la cima sobre el eje del último anillo
n = niv[-1]; wx, wz = mundo(px + n['cx'], py + n['cy']); c = len(V); V.append((wx - ox, cima - base, wz - oz)); VT.append((0.5, 1.0))
k = len(niv) - 1
for q in range(64): FC.append((k * 65 + q, c, k * 65 + q + 1))
with open(a.salida, 'w') as f:
    f.write('# aguja (tools/aguja_malla.py)\n')
    for v in V: f.write(f'v {v[0]:.3f} {v[1]:.3f} {v[2]:.3f}\n')
    for t in VT: f.write(f'vt {t[0]:.5f} {t[1]:.5f}\n')
    for t in FC: f.write('f ' + ' '.join(f'{i + 1}/{i + 1}' for i in t) + '\n')
print(json.dumps(dict(x=round(ox, 2), z=round(oz, 2), base=round(base, 1), cima=cima, vertices=len(V), caras=len(FC))))
