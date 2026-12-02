#!/usr/bin/env python3
"""Abre en el relieve las brechas y pasos estrechos que el relieve de 30 m cierra con una cresta falsa (Brecha de Rolando…).

El relieve general (near_h.bin, celdas de 1″ ≈ 30 m) no distingue un paso de ~40 m de ancho entre dos paredes: lo deja cerrado y las rutas (y las sendas)
pasan por encima de la pared. Cada ruta de data/rutas lleva la altitud que midió el GPS (punto[2]): donde el relieve queda más de UMBRAL m por encima de lo
que es normal en ese tramo (sesgo de fondo = mediana de ±60 puntos), se baja el relieve alrededor del punto hasta el nivel del track más un margen, con paredes
que suben a ~65° (cuña en V). Solo baja, nunca sube. Diferencias de más de TOPE m se ignoran (error del track, no una brecha).

Uso: tools/abrir_pasos.py --prueba   (cuenta, sin tocar nada)
     tools/abrir_pasos.py --comprueba (¿regenerar los bloques actuales da los mismos archivos?)
     tools/abrir_pasos.py            (aplica: copia de near_h.bin en ~/tresmiles-fuentes/relieve_todo/near_h_antes_pasos.bin, reescribe los bloques tocados,
                                      overview.bin y sube meta.v / meta.vb)
Hay que subir también el ?v= de los datos y publicar. Se puede repetir sin problema (parte siempre de la copia «antes»)."""
import json, glob, os, sys, shutil, numpy as np
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = f'{RAIZ}/data/terrain'; SRC = os.path.expanduser('~/tresmiles-fuentes/relieve_todo')
M = json.load(open(f'{T}/meta.json')); CH = M['chunk']; hs = M['hscale']; R, C = M['nrows'], M['ncols']; IW = M.get('iw', 0)
UMBRAL, TOPE, MARGEN, R_M, PEND = 25.0, 100.0, 4.0, 90.0, 1.2
PASO_X = M['step'] * 111320 * np.cos(np.radians(42.5)); PASO_Z = M['step'] * 111132
ANTES = f'{SRC}/near_h_antes_pasos.bin'


def nivel(h, i, j, s):
    n = CH // s
    cc = np.clip(i * CH + np.arange(-1, n + 2) * s, 0, C - 1); rr = np.clip(j * CH + np.arange(-1, n + 2) * s, 0, R - 1)
    return h[np.ix_(rr, cc)].astype('<u2')


def talla(h):
    """devuelve (nueva rejilla, resumen por ruta)"""
    obj = h.astype('float32').copy(); res = []
    rr, cc = int(R_M / PASO_Z) + 1, int(R_M / PASO_X) + 1
    for f in sorted(glob.glob(f'{RAIZ}/data/rutas/*.json')):
        try: P = np.array(json.load(open(f))['puntos'], float)
        except Exception: continue
        if len(P) < 20 or P.shape[1] < 3: continue
        e = np.where(P[:, 2] > 0, P[:, 2], np.nan); n = len(P)
        col = np.rint((P[:, 0] - M['lon0']) / M['step']).astype(int); fil = np.rint((M['lat0'] - P[:, 1]) / M['step']).astype(int)
        if (col < 3).any() or (col >= C - 3).any() or (fil < 3).any() or (fil >= R - 3).any(): continue
        b = h[fil, col].astype('float32') * hs
        ok = np.array([bool(not np.isnan(e[i]) and abs(e[i] - np.nanmedian(e[max(0, i - 4):i + 5])) < 25) for i in range(n)])
        dev = np.where(ok, b - e, np.nan); tocados = 0; mx = 0.0
        for i in range(n):
            if np.isnan(dev[i]): continue
            w = dev[max(0, i - 60):i + 61]; w = w[~np.isnan(w)]
            if len(w) < 10: continue
            m = np.median(w); ex = dev[i] - m - UMBRAL
            if ex <= 0 or dev[i] - m > TOPE: continue
            objetivo = e[i] + m + MARGEN; tocados += 1; mx = max(mx, dev[i] - m)
            x0 = (P[i, 0] - M['lon0']) / M['step']; y0 = (M['lat0'] - P[i, 1]) / M['step']   # posición fraccionaria en celdas
            for r in range(fil[i] - rr, fil[i] + rr + 1):
                for c in range(col[i] - cc, col[i] + cc + 1):
                    if not (0 <= r < R and 0 <= c < C): continue
                    d = np.hypot((c - x0) * PASO_X, (r - y0) * PASO_Z)
                    if d > R_M: continue
                    v = (objetivo + PEND * d) / hs
                    if v < obj[r, c]: obj[r, c] = v
        if tocados: res.append((os.path.basename(f)[:-5], tocados, round(mx)))
    return np.rint(obj).astype('<u2'), res


def main():
    fich = f'{SRC}/near_h_antes_pasos.bin' if os.path.exists(ANTES) else f'{SRC}/near_h.bin'
    h = np.fromfile(fich, '<u2').reshape(R, C)
    if '--comprueba' in sys.argv:
        mal = 0
        for j in range(M['ncj']):
            for i in range(M['nci']):
                for s in (4, 2, 1):
                    a = nivel(h, i, j, s).tobytes(); b = open(f'{T}/h/c_{i - IW}_{j}_{s}.bin', 'rb').read()
                    if a != b: mal += 1; print('distinto', i - IW, j, s)
        ov = b''.join(nivel(h, i, j, 8).tobytes() for j in range(M['ncj']) for i in range(M['nci']))
        print('overview', 'igual' if ov == open(f'{T}/overview.bin', 'rb').read() else 'DISTINTO', '· bloques distintos:', mal); return
    nuevo, res = talla(h)
    d = (h.astype('int32') - nuevo.astype('int32')) * hs
    print(f'rutas con pasos abiertos: {len(res)} · celdas bajadas: {(d > 0.5).sum()} · bajada máxima: {d.max():.0f} m')
    for r in sorted(res, key=lambda r: -r[1])[:15]: print('  ', r)
    if '--prueba' in sys.argv: return
    if not os.path.exists(ANTES): shutil.copy(f'{SRC}/near_h.bin', ANTES)
    nuevo.tofile(f'{SRC}/near_h.bin')
    cambio = np.argwhere(nuevo != h); bloques = {(min(c // CH, M['nci'] - 1), min(r // CH, M['ncj'] - 1)) for r, c in cambio}
    # un cambio en el borde de un bloque (margen de 1 muestra) también está en el vecino
    ext = set(bloques)
    for r, c in cambio:
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                rr_, cc_ = r + dr * 8, c + dc * 8
                if 0 <= rr_ < R and 0 <= cc_ < C: ext.add((min(cc_ // CH, M['nci'] - 1), min(rr_ // CH, M['ncj'] - 1)))
    for i, j in sorted(ext):
        for s in (4, 2, 1): open(f'{T}/h/c_{i - IW}_{j}_{s}.bin', 'wb').write(nivel(nuevo, i, j, s).tobytes())
    with open(f'{T}/overview.bin', 'wb') as fo:
        for j in range(M['ncj']):
            for i in range(M['nci']): fo.write(nivel(nuevo, i, j, 8).tobytes())
    M['v'] = M.get('v', 1) + 1; vb = set(M.get('vb', [])) | {f'{i - IW}_{j}' for i, j in ext}; M['vb'] = sorted(vb)
    json.dump(M, open(f'{T}/meta.json', 'w'), indent=1)
    print('bloques reescritos:', len(ext), '· meta.v =', M['v'])


main()
