#!/usr/bin/env python3
"""Paredes para los escaladores de js/escalada.js en cada zona de escalada (Riglos, Agüero, Vadiello, Rodellar, Alquézar, Olvena, Ventamillo, Ordesa…).
En cada zona (centro y radio) busca en el relieve de la web (~/tresmiles-fuentes/relieve_todo/near_h.bin, la rejilla de 1″ de data/terrain) los escalones
más altos y verticales con roca (cobertura ESA WorldCover de data/terrain/cover: clase 4 roca o suelo desnudo, o al menos sin árboles) y escribe en
data/escalada.json una vía por pared encontrada: el borde de arriba (lat/lon), la cara (rumbo hacia fuera) y la caída. Las vías hechas a mano (las que no
llevan "auto": true) se conservan. Uso: python3 tools/escalada_paredes.py [--ver]"""
import json, os, gzip, math, sys
import numpy as np
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
m = json.load(open(os.path.join(RAIZ, 'data/terrain/meta.json')))
R0, C0, ST, CH = m['nrows'], m['ncols'], m['step'], m['chunk']
H = np.fromfile(os.path.expanduser('~/tresmiles-fuentes/relieve_todo/near_h.bin'), '<u2').reshape(R0, C0).astype(np.float32) * m['hscale']
COB = np.zeros((R0, C0), 'u1')
for j in range(m['ncj']):
    for i in range(m['nci']):
        p = os.path.join(RAIZ, 'data/terrain/cover', f"c_{i - m.get('iw', 0)}_{j}.bin.gz")
        if not os.path.exists(p): continue
        b = np.frombuffer(gzip.decompress(open(p, 'rb').read()), 'u1').reshape(CH, CH); s = COB[j * CH:(j + 1) * CH, i * CH:(i + 1) * CH]; s[:] = b[:s.shape[0], :s.shape[1]]
LATC = m['lat0'] - (R0 - 1) * ST / 2; MLAT = 111132.0; MLON = 111320 * math.cos(math.radians(42.5))

# zonas de escalada (centro aproximado y radio en m); las de Riglos y Vadiello ya tienen vías hechas a mano.
# Sin pared en esta rejilla (01-12-2026): Mallos de Agüero y Peña Montañesa (sus paredes son estrechas: el relieve de 30 m no las dibuja)
ZONAS = [
    ('rodellar', 'Rodellar (Mascún)', 42.2900, -0.0830, 1500),
    ('alquezar', 'Alquézar (río Vero)', 42.1730, 0.0230, 1200),
    ('olvena', 'Congosto de Olvena', 42.1050, 0.2640, 1300),
    ('ventamillo', 'Congosto de Ventamillo', 42.4900, 0.4700, 1500),
    ('montrebei', 'Mont-rebei (lado aragonés)', 42.0850, 0.6800, 1500),
    ('gallinero', 'Ordesa: Gallinero y Cotatuero', 42.6560, -0.0450, 1500, 1),   # Ordesa: dos parejas en total (pedido del usuario: que no se sobrecargue)
    ('tozal', 'Ordesa: Tozal del Mallo y Carriata', 42.6600, -0.0800, 1200, 1),
    ('boca-infierno', 'Boca del Infierno (Hecho)', 42.7800, -0.7480, 1500),
    ('santa-elena', 'Santa Elena (Biescas)', 42.6650, -0.3300, 1200),
    ('escalar', 'El Escalar (Panticosa)', 42.7250, -0.2750, 1200),
    ('foratata', 'Peña Foratata (Sallent)', 42.7880, -0.3456, 1000),
    ('oroel', 'Peña Oroel', 42.5280, -0.5300, 1200),
]
RUMBOS = list(range(0, 360, 15)); PASO = 10.0; MAXD = 420


def alt(r, c):
    r0, c0 = int(r), int(c); fr, fc = r - r0, c - c0
    if r0 < 0 or c0 < 0 or r0 + 1 >= R0 or c0 + 1 >= C0: return np.nan
    return (H[r0, c0] * (1 - fr) * (1 - fc) + H[r0, c0 + 1] * (1 - fr) * fc + H[r0 + 1, c0] * fr * (1 - fc) + H[r0 + 1, c0 + 1] * fr * fc)


def pared(r, c, rumbo):
    """Escalón que empieza en la celda (r, c) hacia `rumbo`: caída, largo horizontal y fracción de roca/sin árboles en él."""
    dx, dz = math.sin(math.radians(rumbo)), -math.cos(math.radians(rumbo))
    dc, dr = dx * PASO / (ST * MLON), dz * PASO / (ST * MLAT)
    h0 = alt(r, c); h1 = alt(r + dr, c + dc)
    if not (h0 - h1 > PASO * 1.0): return None   # empieza a más de 45°
    k = 1; hk = h1
    while k * PASO < MAXD:
        hn = alt(r + dr * (k + 1), c + dc * (k + 1))
        if not (hk - hn > PASO * 0.6): break   # sigue mientras pase de 31° (la rejilla de 30 m suaviza las paredes)
        k += 1; hk = hn
    caida = h0 - hk
    roca = arb = 0
    for q in range(k + 1):
        cl = COB[int(round(r + dr * q)), int(round(c + dc * q))]; roca += cl == 4; arb += cl == 1
    return dict(caida=float(caida), horiz=k * PASO, roca=roca / (k + 1), arbol=arb / (k + 1))


def zona(lat, lon, radio, minc=70, mini=48):
    rc, cc = (m['lat0'] - lat) / ST, (lon - m['lon0']) / ST
    nr, nc = int(radio / (ST * MLAT)), int(radio / (ST * MLON)); cand = []
    for r in range(int(rc) - nr, int(rc) + nr + 1):
        for c in range(int(cc) - nc, int(cc) + nc + 1):
            if ((r - rc) * ST * MLAT) ** 2 + ((c - cc) * ST * MLON) ** 2 > radio ** 2: continue
            for ru in RUMBOS:
                p = pared(r, c, ru)
                if not p or p['caida'] < minc: continue
                inc = math.degrees(math.atan2(p['caida'], p['horiz']))
                if inc < mini or p['arbol'] > 0.5: continue
                nota = p['caida'] * (0.6 + p['roca']) * (1 - p['arbol']) * (inc / 60)
                cand.append(dict(r=r, c=c, rumbo=ru, inc=inc, nota=nota, **p))
    cand.sort(key=lambda x: -x['nota']); elegidas = []
    for x in cand:   # las mejores, separadas al menos 350 m
        if all(((x['r'] - y['r']) * ST * MLAT) ** 2 + ((x['c'] - y['c']) * ST * MLON) ** 2 > 350 ** 2 for y in elegidas): elegidas.append(x)
        if len(elegidas) == 2: break
    return elegidas


if __name__ == '__main__':
    ruta = os.path.join(RAIZ, 'data/escalada.json'); vias = [v for v in json.load(open(ruta)) if not v.get('auto')]
    for zid, nombre, lat, lon, radio, *n in ZONAS:
        ps = (zona(lat, lon, radio) or zona(lat, lon, radio * 1.6, 45, 40))[:n[0] if n else 2]   # sin nada: paredes más bajas o algo menos verticales (la rejilla de 30 m las suaviza)
        if not ps: print(f'{nombre}: sin pared'); continue
        for k, p in enumerate(ps):
            la, lo = m['lat0'] - p['r'] * ST, m['lon0'] + p['c'] * ST
            print(f"{nombre}: {la:.5f},{lo:.5f} cara {p['rumbo']}° caída {p['caida']:.0f} m a {p['inc']:.0f}°, roca {p['roca']:.0%}, árboles {p['arbol']:.0%}")
            vias.append(dict(id=f'{zid}-{k + 1}', zona=nombre, nombre=nombre, lat=round(la, 5), lon=round(lo, 5), rumbo=p['rumbo'], borde=True, descenso='rapel',
                             cordadas=1, auto=True))
    if '--ver' not in sys.argv:
        open(ruta, 'w').write('[\n' + ',\n'.join(json.dumps(e, ensure_ascii=False) for e in vias) + '\n]\n'); print(len(vias), 'vías en', ruta)
