#!/usr/bin/env python3
"""Arregla los dos extremos de las «Otras subidas» (data/subidas/<cumbre>.json), que salen del mapa de calor en casillas de 20 m:
- PRINCIPIO: la salida es el punto del pueblo o del aparcamiento de OpenStreetMap (a menudo encima de una casa) y, hasta llegar al primer sendero,
  la línea iba recta entre casillas, por los tejados. Ahora sale de la calle o carretera más cercana (a menos de SALIDA m) y va POR LAS CALLES
  (~/tresmiles-fuentes/calles_osm.json + sendas_osm.json) hasta donde empieza el camino, sin apartarse más de DESVIO m de la línea vieja.
- FINAL: acababa en la casilla con más pasadas cerca de la cima (hasta 100 m de ella). Ahora llega al punto de la cumbre (si está a menos de CIMA m).
Las distancias, el desnivel, max/min y los tramos de hielo y de más de 30° se ajustan. Se marca «extremos» para no repetirlo.
Datos © colaboradores de OpenStreetMap (ODbL). Uso: python3 tools/extremos_subidas.py [cumbre …] [--prueba]"""
import json, math, os, sys
from collections import defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pegar_sendas as PS
import rutas_por_caminos as RC
from gpx2json import dp

ROOT = PS.ROOT; xy, mLon, mLat = PS.xy, PS.mLon, PS.mLat
SALIDA, EN_CAMINO, DESVIO, CIMA = 150.0, 8.0, 80.0, 150.0
DEMS = None

def cota(lon, lat):
    global DEMS
    import rasterio
    if DEMS is None: DEMS = [rasterio.open(os.path.expanduser('~/Tresmiles/data/dem/' + f)) for f in ('Copernicus_DSM_COG_10_N42_00_E000_00_DEM.tif', 'Copernicus_DSM_COG_10_N42_00_W001_00_DEM.tif')]
    for r in DEMS:
        b = r.bounds
        if b.left <= lon < b.right and b.bottom <= lat < b.top:
            row, col = r.index(lon, lat); return float(r.read(1, window=((row, row + 1), (col, col + 1)))[0, 0])

def red():
    """grafo de calles + senderos; los caminos que comparten un punto se cruzan ahí"""
    nodos, ady, pts, calle = {}, defaultdict(list), [], set()
    def nid(p):
        k = (round(p[0], 6), round(p[1], 6))
        if k not in nodos: nodos[k] = len(pts); pts.append(xy(*k))
        return nodos[k]
    for f, es_calle in (('sendas_osm.json', False), ('calles_osm.json', True)):
        for w in json.load(open(os.path.join(PS.F, f))):
            x = 3.0 if es_calle and w['h'] in ('primary', 'trunk', 'primary_link') else 1.0   # carreteras grandes: solo si no hay otra forma
            ids = [nid(p) for p in w['g']]
            if es_calle: calle.update(ids)
            for a, b in zip(ids, ids[1:]):
                if a != b: L = math.dist(pts[a], pts[b]) * x; ady[a].append((b, L)); ady[b].append((a, L))
    rej = defaultdict(list)
    for a in ady: x, y = pts[a]; rej[(int(x // 100), int(y // 100))].append(a)
    return pts, ady, rej, calle

def mas_cerca(pts, rej, p, lim, filtro=None):
    r = int(lim // 100) + 1; i0, j0 = int(p[0] // 100), int(p[1] // 100); m = None
    for i in range(i0 - r, i0 + r + 1):
        for j in range(j0 - r, j0 + r + 1):
            for n in rej.get((i, j), ()):
                if filtro is not None and n not in filtro: continue
                d = math.dist(p, pts[n])
                if d < lim and (m is None or d < m[0]): m = (d, n)
    return m

def en_senda(segs, grid, p):
    i0, j0 = int(p[0] // 50), int(p[1] // 50); m = 1e9
    for i in (i0 - 1, i0, i0 + 1):
        for j in (j0 - 1, j0, j0 + 1):
            for k in grid.get((i, j), ()): m = min(m, PS.proyecta(p, segs[k])[1])
    return m

def subida_desnivel(zs):
    sube, ref = 0.0, None
    for z in zs:
        if ref is None: ref = z
        elif z > ref + 3: sube += z - ref; ref = z
        elif z < ref - 3: ref = z
    return sube

def principio(P, G, S):
    """P: puntos [lon,lat,z,d]. Devuelve (puntos nuevos del principio, índice de P donde se engancha) o None"""
    pts, ady, rej, calle = G; segs, grid = S
    # primer punto (densificado a 5 m) que va por un sendero
    T = []
    for k, (a, b) in enumerate(zip(P, P[1:])):
        A, B = xy(a[0], a[1]), xy(b[0], b[1]); n = max(1, math.ceil(math.dist(A, B) / 5))
        for q in range(n): t = q / n; T.append(((A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t), k))
    i = next((q for q, (p, _) in enumerate(T) if en_senda(segs, grid, p) < EN_CAMINO), None)
    if i is None or i * 5 < 25: return None   # ya empieza en un sendero
    k = T[i][1] + 1   # se engancha en el punto P[k] (el siguiente al tramo que toca el sendero)
    ini = mas_cerca(pts, rej, xy(P[0][0], P[0][1]), SALIDA, calle) or mas_cerca(pts, rej, xy(P[0][0], P[0][1]), SALIDA)
    fin = mas_cerca(pts, rej, xy(P[k][0], P[k][1]), 25)
    if not ini or not fin: return None
    viejo = [p for p, _ in T[:i + 1]] + [xy(P[k][0], P[k][1])]
    linea = RC.Linea(viejo)
    RC.PASILLO = 200.0
    r = RC.busca(pts, ady, ini[1], fin[1], linea) if ini[1] != fin[1] else [ini[1]]
    if not r: return None
    camino = [pts[n] for n in r]; Lc = sum(math.dist(a, b) for a, b in zip(camino, camino[1:])); L0 = sum(math.dist(a, b) for a, b in zip(viejo, viejo[1:]))   # largos de verdad (sin el coste de las carreteras)
    dev = max(linea.d(p, 400) for p in camino)
    if dev > DESVIO or Lc > 1.6 * L0 + 150: return None
    keep = dp([(x, y, 0, q) for q, (x, y) in enumerate(camino)], 1.0)
    nuevos = [[x / mLon, y / mLat] for x, y, _, _ in keep]
    return nuevos, k, round(L0), round(Lc), round(ini[0]), round(dev)

def corte(P, cima):
    """el punto de los últimos 300 m de la línea más cercano a la cima: (índice del tramo, punto, distancia); lo que viene después se quita
    (la casilla del mapa de calor podía quedar pasada la cima y la línea volvía hacia atrás)"""
    c = xy(cima[0], cima[1]); m = None
    for j in range(len(P) - 1, 0, -1):
        if P[-1][3] - P[j][3] > 300: break
        A, B = xy(P[j - 1][0], P[j - 1][1]), xy(P[j][0], P[j][1])
        q, d = PS.proyecta(c, (A, B, 0))
        if m is None or d < m[2] - 0.5: m = (j, q, d)
    return m

def rehaz(P, cab, k, cima):
    """P con el principio cambiado (cab + P[k:]) y llevado hasta la cima; z de los puntos nuevos del relieve"""
    if cima:
        j, q, _ = corte(P, cima); A = P[j - 1]; B = P[j]
        L = math.dist(xy(A[0], A[1]), xy(B[0], B[1])) or 1; t = math.dist(xy(A[0], A[1]), q) / L
        P = P[:j] + [[q[0] / mLon, q[1] / mLat, round(A[2] + (B[2] - A[2]) * t, 1), 0]]
    Q = [[lo, la, round(cota(lo, la), 1)] for lo, la in cab] + [p[:3] for p in P[k:]] if cab else [p[:3] for p in P]
    if cima: Q.append([cima[0], cima[1], cima[2]])
    out, d = [], 0.0
    for j, q in enumerate(Q):
        if j: d += math.dist(xy(q[0], q[1]), xy(Q[j - 1][0], Q[j - 1][1]))
        out.append([round(q[0], 6), round(q[1], 6), q[2], round(d)])
    # quitar puntos repetidos
    return [out[0]] + [b for a, b in zip(out, out[1:]) if b[3] - a[3] > 0.3 or b is out[-1]]

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; prueba = '--prueba' in sys.argv
    cumbres = args or sorted(f[:-5] for f in os.listdir(os.path.join(ROOT, 'data/subidas')) if f.endswith('.json') and f != 'index.json')
    men = json.load(open(os.path.join(ROOT, 'data/menores.json'))); men = men['picos'] if isinstance(men, dict) else men
    pk = {p['id']: p for p in json.load(open(os.path.join(ROOT, 'data/peaks.json')))['picos'] + men}
    G = red(); S = PS.indice(); print(len(G[0]), 'nodos de calles y caminos', flush=True)
    n_ini = n_fin = 0
    for c in cumbres:
        f = os.path.join(ROOT, 'data/subidas', c + '.json'); d = json.load(open(f))
        if d.get('extremos') and c not in sys.argv[1:]: continue
        p = pk.get(d['pico'])
        for s in d['subidas']:
            P = s['puntos']; r = principio(P, G, S)
            cab, k = (r[0], r[1]) if r else (None, 0)
            m = corte(P, (p['lon'], p['lat'])) if p else None; dc = m[2] if m else 1e9
            sobra = P[-1][3] - P[m[0] - 1][3] - math.dist(xy(P[m[0] - 1][0], P[m[0] - 1][1]), m[1]) if m else 0   # lo que sigue pasada la cima
            cima = (p['lon'], p['lat'], round(cota(p['lon'], p['lat']), 1))   # altura del relieve, como el resto del perfil (la oficial daba saltos) if dc < CIMA and (dc > 3 or sobra > 5) else None
            if not cab and not cima: continue
            N = rehaz(P, cab, k, cima)
            delta = N[k if not cab else len(cab)][3] - P[k][3] if cab else 0   # cuánto se corre la distancia del resto
            antes, despues = subida_desnivel([q[2] for q in P]), subida_desnivel([q[2] for q in N])
            print(f"{s['id']} ({s.get('desde')}): " + (f'principio {r[2]} → {r[3]} m por calles (salida a {r[4]} m de la vieja, se aparta {r[5]} m)' if cab else 'principio igual')
                  + (f'; final +{dc:.0f} m hasta la cima (sobraban {sobra:.0f} m)' if cima else ''), flush=True)
            n_ini += bool(cab); n_fin += bool(cima)
            if prueba: continue
            s['puntos'] = N; s['distancia'] = N[-1][3]
            s['desnivel'] = max(0, round(s['desnivel'] + despues - antes))
            s['max'] = round(max(q[2] for q in N)); s['min'] = round(min(q[2] for q in N))
            for t in ('hielo', 'empinado'):
                if s.get(t): s[t] = [[max(0, a + delta), max(0, b + delta)] for a, b in s[t]]
        if not prueba: d['extremos'] = True; json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'{n_ini} principios por calles, {n_fin} finales hasta la cima')

if __name__ == '__main__': main()
