#!/usr/bin/env python3
"""Rebaja el relieve de las piezas finas (data/terrain/cumbres/<id>.bin.gz) y de un paquete de zona (data/paquetes/<zona>/p_*.bin.gz) en la huella de una
aguja con modelo 3D (js/agujas.js): el LiDAR de suelo deja allí un bulto romo que envuelve y tapa el modelo. Dentro del contorno de la aguja en la cota --nivel
(tools/aguja_lidar.py), ensanchado ×1,15 y --margen metros, la altura pasa a ser como mucho --cota (el modelo baja más y tapa el hueco).
Uso: ~/.venvs/lidar/bin/python tools/aguja_hueco.py <forma.json> --nivel 788 --cota 772 [--margen 3] [--piezas mallo-pison] [--paquete mallo-pison]"""
import argparse, glob, gzip, json, math, os
import numpy as np
from pyproj import Transformer
from shapely.geometry import Polygon
from shapely import contains_xy

ap = argparse.ArgumentParser(); ap.add_argument('forma'); ap.add_argument('--nivel', type=float, required=True); ap.add_argument('--cota', type=float, required=True)
ap.add_argument('--margen', type=float, default=3.0); ap.add_argument('--piezas', nargs='*', default=[]); ap.add_argument('--paquete')
a = ap.parse_args()
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
meta = json.load(open(os.path.join(R, 'data/terrain/meta.json'))); meta['nrows'] = meta.get('nrows0', meta['nrows'])
if meta.get('iw'): meta['lon0'] += meta['iw'] * meta['chunk'] * meta['step']; meta['ncols'] = meta['ncols0']
latC = meta['lat0'] - ((meta['nrows'] - 1) * meta['step']) / 2; mLat = 111132.0; mLon = 111320.0 * math.cos(math.radians(latC))
W = (meta['ncols'] - 1) * meta['step'] * mLon; D = (meta['nrows'] - 1) * meta['step'] * mLat
inv = Transformer.from_crs(25830, 4326, always_xy=True)
def mundo(ux, uy): lon, lat = inv.transform(ux, uy); return (lon - meta['lon0']) * mLon - W / 2, (meta['lat0'] - lat) * mLat - D / 2
F = json.load(open(a.forma)); n = min(F['niveles'], key=lambda q: abs(q['h'] - a.nivel)); px, py = F['centro']['utm']
A = np.linspace(0, 2 * math.pi, 64, endpoint=False)
poly = Polygon([mundo(px + n['cx'] + (r * 1.15 + a.margen) * math.cos(t), py + n['cy'] + (r * 1.15 + a.margen) * math.sin(t)) for r, t in zip(n['r'], A)])
print('huella', round(poly.area), 'm² en la cota', n['h'])
def rebaja(f, x0, z0, nn, paso):
    raw = np.frombuffer(gzip.open(f).read(), '<u2').reshape(nn, nn).copy()
    X, Z = np.meshgrid(x0 + np.arange(nn) * paso, z0 + np.arange(nn) * paso); dentro = contains_xy(poly, X, Z)
    if not dentro.any(): return
    tope = int(a.cota * 10); techo = int((F['cima'] + 1) * 10)
    dentro &= raw <= techo   # lo que pasa de la cima de la aguja es la pared vecina, no la aguja: no se toca
    antes = int(raw[dentro].max()) if dentro.any() else 0; raw[dentro] = np.minimum(raw[dentro], tope)
    gzip.open(f, 'wb', 9).write(raw.tobytes()); print(os.path.relpath(f, R), dentro.sum(), 'celdas; máx', antes / 10, '→', raw[dentro].max() / 10)
idx = json.load(open(os.path.join(R, 'data/terrain/cumbres/index.json')))
for pid in a.piezas: d = idx[pid]; rebaja(os.path.join(R, 'data/terrain/cumbres', f'{pid}.bin.gz'), d['x0'], d['z0'], d['n'], d['paso'])
if a.paquete:
    P = os.path.join(R, 'data/paquetes', a.paquete); I = json.load(open(os.path.join(P, 'index.json')))
    for d in I['piezas']: rebaja(os.path.join(P, f"{d['id']}.bin.gz"), d['x0'], d['z0'], d['n'], d['paso'])
