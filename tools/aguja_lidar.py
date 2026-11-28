#!/usr/bin/env python3
"""Forma real de una aguja de roca exenta a partir de la nube LiDAR completa del PNOA (IGN, CC BY 4.0), para un modelo 3D a escala real (js/agujas.js).
El relieve de la web es una malla de alturas hecha con el modelo de SUELO del LiDAR, que recorta las agujas (El Puro: 781 m en el MDT, 831 m en la nube).
Aquí: ráster de 0,5 m con la altura máxima de los puntos de roca (clases 1 y 2; sin vegetación ni ruido), y en cada metro de altura el contorno de la aguja
visto desde su eje (radio en 64 direcciones), separado de la pared vecina. Salida: <salida>.json {base, cima, centro (UTM y mundo de la web), niveles: [{h, cx, cy, r[64]}]}
que tools/aguja_blender.py convierte en malla con la textura de una foto.
Uso: ~/.venvs/lidar/bin/python tools/aguja_lidar.py <tesela.laz> <lon> <lat> <salida.json> [--dx -3 --dy -5.5 --rcima 4] [--desde 770] [--radio 9]"""
import argparse, json, math, os
import numpy as np, laspy
from pyproj import Transformer
from scipy.ndimage import label, binary_fill_holes, binary_dilation, gaussian_filter1d, maximum_filter

ap = argparse.ArgumentParser(); ap.add_argument('laz'); ap.add_argument('lon', type=float); ap.add_argument('lat', type=float); ap.add_argument('salida')
ap.add_argument('--desde', type=float, default=None); ap.add_argument('--radio', type=float, default=30.0); ap.add_argument('--busca', type=float, default=25.0)
ap.add_argument('--dx', type=float, default=0.0); ap.add_argument('--dy', type=float, default=0.0); ap.add_argument('--rcima', type=float, default=4.0); ap.add_argument('--crece', type=int, default=1)   # celdas de 0,5 m que puede ensancharse por metro de bajada   # dónde buscar la cima: metros al este y al norte del punto dado
a = ap.parse_args()
las = laspy.read(a.laz); x, y, z, c = np.asarray(las.x), np.asarray(las.y), np.asarray(las.z), np.asarray(las.classification)
px, py = Transformer.from_crs(4326, 25830, always_xy=True).transform(a.lon, a.lat)
R, P = a.busca, 0.5; N = int(2 * R / P)
m = (np.abs(x - px) < R) & (np.abs(y - py) < R) & np.isin(c, [1, 2])
gx = ((x[m] - px + R) / P).astype(int).clip(0, N - 1); gy = ((y[m] - py + R) / P).astype(int).clip(0, N - 1)
G = np.full((N, N), -1e9); np.maximum.at(G, (gy, gx), z[m])   # fila = norte creciente
vac = G < -1e8; G2 = maximum_filter(np.where(vac, -1e9, G), size=3); G = np.where(vac, G2, G)   # rellena huecos sueltos con el máximo vecino
# cima: el máximo local más cercano al punto dado
j, i = np.unravel_index(np.argmax(np.where(np.hypot((np.arange(N)[None, :] - N / 2) * P - a.dx, (np.arange(N)[:, None] - N / 2) * P - a.dy) < a.rcima, G, -1e9)), G.shape)
cima = float(G[j, i]); print('cima', round(cima, 1), 'm en', round((i - N / 2) * P, 1), round((j - N / 2) * P, 1))
niveles, h, ref, prev = [], math.floor(cima) - 0.5, None, None
desde = a.desde if a.desde is not None else cima - 70
A = np.linspace(0, 2 * math.pi, 64, endpoint=False)
while h >= desde:
    lab, n = label(G >= h); k = lab[j, i]
    if not k: break
    comp = binary_fill_holes(lab == k)
    if prev is not None: comp &= binary_dilation(prev, iterations=a.crece)   # hacia abajo crece poco a poco: no salta a la pared vecina al juntarse con ella
    prev = comp; ys, xs = np.nonzero(comp)
    cx, cy = (xs.mean() - N / 2) * P, (ys.mean() - N / 2) * P
    if ref is not None: cx, cy = 0.7 * ref['cx'] + 0.3 * cx, 0.7 * ref['cy'] + 0.3 * cy   # eje suave (si se junta con la pared, el centroide se iría hacia ella)
    dx, dy = (xs - N / 2) * P - cx, (ys - N / 2) * P - cy; ang = np.arctan2(dy, dx) % (2 * math.pi); dist = np.hypot(dx, dy) + P / 2
    r = np.zeros(64)
    for q in range(64):
        s = np.abs(((ang - A[q] + math.pi) % (2 * math.pi)) - math.pi) < (2 * math.pi / 64)
        r[q] = dist[s].max() if s.any() else 0
    r = np.minimum(r, a.radio)
    r = np.maximum(r, 1.0)
    niveles.append(dict(h=round(h, 2), cx=round(cx, 2), cy=round(cy, 2), r=[round(v, 2) for v in r])); ref = dict(cx=cx, cy=cy, r=r); h -= 1.0
# suavizado vertical de radios y eje
Rm = gaussian_filter1d(np.array([n['r'] for n in niveles]), 0.8, axis=0); Rm = gaussian_filter1d(Rm, 1.0, axis=1, mode='wrap')
for n, r in zip(niveles, Rm): n['r'] = [round(float(v), 2) for v in r]
cen = dict(utm=[round(px, 2), round(py, 2)], lon=a.lon, lat=a.lat)
json.dump(dict(cima=round(cima, 1), base=niveles[-1]['h'], centro=cen, niveles=niveles), open(a.salida, 'w'))
for n in niveles[::5]: print(n['h'], 'radio medio', round(float(np.mean(n['r'])), 1), 'máx', round(max(n['r']), 1), 'eje', n['cx'], n['cy'])
