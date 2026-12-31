#!/usr/bin/env python3
"""«Nieve ahora»: dónde hay nieve en todo el mapa según el satélite Sentinel-2 (Copernicus, L2A de Earth Search / Element84), para pintarla sobre el relieve.

Para cada punto, la observación sin nubes más reciente de los últimos DIAS días (de cualquier pasada: el satélite pasa cada 2-5 días).
Nieve = clase «nieve» del propio producto L2A (SCL 11) o NDSI > 0,40 con algo de brillo (la nieve en sombra también la ve).
Se lee a 20 m (resolución propia de las bandas SCL y SWIR) en una rejilla FINA (la del relieve × 2: ~11 × 15 m por celda) y de ahí salen:
  data/nieve/f_<i>_<j>.png  un trozo por bloque del relieve (1024 × 1024, gris: fracción de nieve 0–250; 255 = no visto), solo los bloques con nieve;
                            el mapa los carga cerca de la cámara (js/terrain.js) y lejos usa la imagen general
Salida general (rejilla en lon/lat como data/terrain/meta.json, 1,5 veces más gruesa: ~34 × 46 m; la media de 3 × 3 celdas finas):
  data/nieve/nieve.png  R = fracción de nieve (0–250), G = 255 si se ha visto el suelo (sin nubes) en esos días, B = antigüedad de la observación en días
  data/nieve/nieve.json {fecha (la más reciente), hecho (el día del cálculo: la B de nieve.png cuenta los días desde él), desde (la más antigua usada), visto (%), caja [oeste, sur, este, norte], ancho, alto, escenas}
Uso: ~/.venvs/lidar/bin/python tools/nieve_ahora.py [días=20]   (tools/nieve_ahora.sh lo ejecuta cada día y publica si hay imagen nueva)"""
import json, os, sys, urllib.request, warnings, datetime as dt
import numpy as np, rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin
from PIL import Image
warnings.filterwarnings('ignore')
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', AWS_NO_SIGN_REQUEST='YES', GDAL_HTTP_MAX_RETRY='5', GDAL_HTTP_RETRY_DELAY='4', GDAL_CACHEMAX='512')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = os.path.join(ROOT, 'data/nieve'); os.makedirs(OUT, exist_ok=True)
DIAS = int(sys.argv[1]) if len(sys.argv) > 1 else 20
M = json.load(open(os.path.join(ROOT, 'data/terrain/meta.json')))
PASO = M['step'] * 1.5
W, H = int(M['ncols'] / 1.5), int(M['nrows'] / 1.5)
oeste, norte = M['lon0'], M['lat0']; este, sur = oeste + W * PASO, norte - H * PASO
T = from_origin(oeste, norte, PASO, PASO)
PF = M['step'] / 2; WF, HF = W * 3, H * 3; TF = from_origin(oeste, norte, PF, PF)   # rejilla fina: 3 × 3 celdas por cada una de la general
hoy = dt.datetime.utcnow()

def busca():
    q = {'collections': ['sentinel-2-l2a'], 'bbox': [oeste, sur, este, norte], 'limit': 200,
         'datetime': f"{(hoy - dt.timedelta(days=DIAS)).strftime('%Y-%m-%dT00:00:00Z')}/{hoy.strftime('%Y-%m-%dT23:59:59Z')}", 'query': {'eo:cloud_cover': {'lt': 90}}}
    r = urllib.request.urlopen(urllib.request.Request('https://earth-search.aws.element84.com/v1/search', json.dumps(q).encode(), {'Content-Type': 'application/json'}), timeout=90)
    it = json.load(r)['features']
    # misma toma repetida con otro procesado (…_0_L2A, …_1_L2A): la última
    vistos = {}
    for f in it:
        k = f['id'].rsplit('_', 2)[0]
        if k not in vistos or f['id'] > vistos[k]['id']: vistos[k] = f
    return sorted(vistos.values(), key=lambda f: f['properties']['datetime'], reverse=True)   # de la más reciente a la más antigua

def lee40(href, ov):
    """banda leída a la resolución de un overview (ov = None: la propia), con su transformación y su sistema"""
    with (rasterio.open(href) if ov is None else rasterio.open(href, OVERVIEW_LEVEL=ov)) as ds:
        return ds.read(1), ds.transform, ds.crs

frac = np.zeros((HF, WF), 'uint8'); visto = np.zeros((HF, WF), bool); edad = np.full((HF, WF), 255, 'uint8')   # en la rejilla fina; frac en 0–250
usadas = []
def bandas(f):
    a = f['assets']
    scl, ts, crs = lee40(a['scl']['href'], None)       # 20 m
    g, tg, _ = lee40(a['green']['href'], 0)            # 10 m → overview 0 = 20 m
    s, _, _ = lee40(a['swir16']['href'], None)         # 20 m
    return scl, ts, crs, g, s
# a 20 m cada pasada pesa ~4 veces más: se bajan 6 a la vez (por orden, de la más reciente a la más antigua) y se procesan en ese orden
from concurrent.futures import ThreadPoolExecutor
escenas = busca(); pool = ThreadPoolExecutor(6); futuros = {}
def pide(k):   # como mucho 6 pasadas por delante de la que se procesa (cada una ocupa ~200 MB en memoria)
    for q in range(k, min(k + 6, len(escenas))):
        if q not in futuros: futuros[q] = pool.submit(bandas, escenas[q])
for k, f in enumerate(escenas):
    if visto.mean() > 0.995: break
    pide(k); fu = futuros.pop(k)
    p = f['properties']; fecha = p['datetime'][:10]; a = f['assets']
    try:
        scl, ts, crs, g, s = fu.result(); del fu
    except Exception as e:
        print('  !', f['id'], e); continue
    n = min(scl.shape[0], g.shape[0], s.shape[0]), min(scl.shape[1], g.shape[1], s.shape[1])
    scl, g, s = scl[:n[0], :n[1]], g[:n[0], :n[1]].astype('float32'), s[:n[0], :n[1]].astype('float32')
    off = a['green'].get('raster:bands', [{}])[0].get('offset', 0) or 0
    gr, sr = g * 1e-4 + off, s * 1e-4 + off
    ndsi = (gr - sr) / np.maximum(gr + sr, 1e-3)
    nube = np.isin(scl, (0, 1, 3, 8, 9, 10))               # sin dato, saturado, sombra de nube, nubes, cirros
    nieve = (scl == 11) | ((ndsi > 0.40) & (gr > 0.06) & ~np.isin(scl, (6,)))   # 6 = agua
    obs = np.where(nube, np.nan, nieve.astype('float32'))
    dst = np.full((HF, WF), np.nan, 'float32')
    reproject(obs, dst, src_transform=ts, src_crs=crs, src_nodata=np.nan, dst_transform=TF, dst_crs='EPSG:4326', dst_nodata=np.nan, resampling=Resampling.bilinear)
    del obs, scl, g, s, gr, sr, ndsi, nube, nieve
    nuevo = ~np.isnan(dst) & ~visto
    if not nuevo.any(): continue
    frac[nuevo] = np.round(np.clip(dst[nuevo], 0, 1) * 250).astype('uint8'); visto |= nuevo; del dst
    edad[nuevo] = min(254, (hoy.date() - dt.date.fromisoformat(fecha)).days)
    usadas.append({'id': f['id'], 'fecha': fecha, 'nubes': round(p.get('eo:cloud_cover', 0)), 'px': int(nuevo.sum())})
    print(f"{f['id']:28s} nubes {p.get('eo:cloud_cover', 0):5.1f} %  nuevo {nuevo.mean():6.1%}  visto {visto.mean():6.1%}", flush=True)

for fu in futuros.values(): fu.cancel()
pool.shutdown(wait=False, cancel_futures=True)
if not usadas: sys.exit('sin imágenes')

# ---- cota de nieve por orientación (mejora del 01-12-2026): con lo que sí se ve, a qué altitud empieza la nieve en cada cara (8 orientaciones) de cada
# bloque del relieve (~12 × 16 km); con eso se rellenan los puntos tapados por las nubes todos estos días y el bosque (bajo los árboles el satélite no ve
# la nieve). Lo rellenado se marca como estimado (edad 254 en la imagen general): la ficha lo dice así.
def cotas_y_relleno():
    global frac, visto, edad
    raw = os.path.expanduser('~/tresmiles-fuentes/relieve_todo/near_h.bin')
    if not os.path.exists(raw): print('sin relieve: no se rellena'); return np.zeros_like(visto), {}
    R0, C0 = M['nrows'], M['ncols']
    dem = np.fromfile(raw, '<u2').reshape(R0, C0).astype('float32') * M['hscale']
    gy, gx = np.gradient(dem, M['step'] * 111132, M['step'] * 111320 * np.cos(np.radians(42.5)))
    asp = ((np.degrees(np.arctan2(-gx, gy)) + 360 + 22.5) // 45 % 8).astype('uint8')   # 0 N, 1 NE … hacia donde mira la ladera (baja)
    cov = np.zeros((R0, C0), 'u1'); CHc = M['chunk']; import gzip
    for j in range(M['ncj']):
        for i in range(M['nci']):
            f = os.path.join(ROOT, 'data/terrain/cover', f"c_{i - M.get('iw', 0)}_{j}.bin.gz")
            if os.path.exists(f):
                bb = np.frombuffer(gzip.decompress(open(f, 'rb').read()), 'u1').reshape(CHc, CHc); sub = cov[j * CHc:(j + 1) * CHc, i * CHc:(i + 1) * CHc]; sub[:] = bb[:sub.shape[0], :sub.shape[1]]
    up = lambda a: np.repeat(np.repeat(a, 2, 0), 2, 1)[:HF, :WF]
    h2, a2, c2 = up(dem), up(asp), up(cov)
    if h2.shape != (HF, WF): h2, a2, c2 = (np.pad(x, ((0, HF - x.shape[0]), (0, WF - x.shape[1])), mode='edge') for x in (h2, a2, c2))
    del dem, gy, gx, asp, cov
    est = np.zeros((HF, WF), bool); cotas = {}; B = CHc * 2
    for j in range(M['ncj']):
        for i in range(M['nci']):
            sl = (slice(j * B, (j + 1) * B), slice(i * B, (i + 1) * B))
            h, a, cl, fr, vi = h2[sl], a2[sl], c2[sl], frac[sl], visto[sl]
            libre = vi & (cl != 1) & (cl != 6) & (cl != 0)   # visto, sin árboles ni agua
            def cota(m):
                hh, ss = h[m], fr[m] > 125
                if hh.size < 400 or ss.mean() < 0.02: return None
                bandas = np.arange(np.floor(hh.min() / 100) * 100, hh.max() + 100, 100); fb = []
                for b0 in bandas:
                    k = (hh >= b0) & (hh < b0 + 100)
                    fb.append(ss[k].mean() if k.sum() >= 25 else np.nan)
                fb = np.array(fb)
                for q in range(len(bandas)):   # la banda más baja desde la que, hacia arriba, casi todo tiene nieve
                    resto = fb[q:][~np.isnan(fb[q:])]
                    if resto.size and not np.isnan(fb[q]) and fb[q] >= 0.5 and resto.mean() >= 0.6:
                        # si es la banda más baja con datos, la nieve llega hasta el fondo de los valles: la cota está ahí o más abajo (el Balaitús, 01-12-2026)
                        fondo[0] = bool(np.isnan(fb[:q]).all()) and bandas[q] <= piso + 100   # y cerca de lo más bajo de TODO el bloque (no solo de lo que no es bosque)
                        return float(bandas[q])
                return None
            fondo = [False]; piso = np.floor(np.percentile(h, 0.5) / 100) * 100
            general = cota(libre)
            if general is None: continue
            k0 = f"{i - M.get('iw', 0)}_{j}"; cotas[k0] = {'todas': general}; fg = fondo[0]; abajo = ['todas'] if fg else []
            for o in range(8):
                fondo[0] = fg; co = cota(libre & (a == o)); fondo[0] = fg if co is None else fondo[0]; co = general if co is None else co; cotas[k0][o] = co
                if fondo[0]: abajo.append(o)
                sobre = (a == o) & (h >= co + 50)
                hueco = ~vi & (a == o); bosque = vi & (cl == 1) & (fr < 125) & sobre
                fr[hueco] = np.where(h[hueco] >= co, 200, 0); vi[hueco] = True; est[sl][hueco] = True
                fr[bosque] = 150; est[sl][bosque] = True
            if abajo: cotas[k0]['fondo'] = abajo   # caras en las que la nieve llega hasta lo más bajo del bloque
    print('relleno por cota de nieve:', f'{est.mean():.1%}', 'de la rejilla;', len(cotas), 'bloques con cota')
    return est, cotas
estimado, cotas = cotas_y_relleno()
# trozos finos por bloque del relieve (como data/terrain/cover: c_<i - iw>_<j>), solo los que tienen algo de nieve vista
CH = M['chunk']; finos = []
for f in os.listdir(OUT):
    if f.startswith('f_') and f.endswith('.png'): os.remove(os.path.join(OUT, f))
for j in range(M['ncj']):
    for i in range(M['nci']):
        sl = (slice(j * CH * 2, (j + 1) * CH * 2), slice(i * CH * 2, (i + 1) * CH * 2))
        fr, vi = frac[sl], visto[sl]
        if not (vi & (fr > 60)).any(): continue
        b = np.full((CH * 2, CH * 2), 255, 'uint8'); b[:fr.shape[0], :fr.shape[1]] = np.where(vi, fr, 255)
        k = f"{i - M.get('iw', 0)}_{j}"; Image.fromarray(b, 'L').save(os.path.join(OUT, f'f_{k}.png'), optimize=True); finos.append(k)
# la imagen general: media de 3 × 3 celdas finas (solo las vistas)
vv = visto.reshape(H, 3, W, 3).sum(axis=(1, 3)); ff = (frac.astype('float32') * visto).reshape(H, 3, W, 3).sum(axis=(1, 3))
ed = edad.reshape(H, 3, W, 3).min(axis=(1, 3)); ed = np.where(estimado.reshape(H, 3, W, 3).all(axis=(1, 3)), 254, ed)   # 254: estimado por la cota de nieve
fracF, vistoF = frac, visto
frac = np.where(vv > 0, ff / np.maximum(vv, 1) / 250, 0).astype('float32'); visto = vv > 0; edad = ed
img = np.dstack([np.round(frac * 250).astype('uint8'), np.where(visto, 255, 0).astype('uint8'), edad])
Image.fromarray(img, 'RGB').save(os.path.join(OUT, 'nieve.png'), optimize=True)
fechas = sorted(u['fecha'] for u in usadas)
# la fecha principal: el día que más mapa aporta, sumando todas sus escenas (la más reciente no siempre: puede ser una pasada casi toda nublada).
# La web enseña «hasta el …» con «ultima»; «fecha» queda como dato.
pordia = {}
for u in usadas: pordia[u['fecha']] = pordia.get(u['fecha'], 0) + u['px']
principal = max(pordia, key=pordia.get)
json.dump({'fecha': principal, 'ultima': fechas[-1], 'hecho': hoy.date().isoformat(), 'desde': fechas[0], 'visto': round(float(visto.mean()) * 100, 1),
           'caja': [round(oeste, 7), round(sur, 7), round(este, 7), round(norte, 7)], 'ancho': W, 'alto': H,
           'escenas': usadas, 'finos': finos, 'estimado': round(float(estimado.mean()) * 100, 1), 'cotas': {k: {str(o): ([str(x) for x in v] if o == 'fondo' else None if v is None else int(v)) for o, v in d.items()} for k, d in cotas.items()}, 'fuente': 'Copernicus Sentinel-2 (ESA), procesado por Tresmiles'},
          open(os.path.join(OUT, 'nieve.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('nieve', f'{(frac * visto).sum() / visto.sum():.1%}', 'del suelo visto;', 'visto', f'{visto.mean():.1%}', fechas[0], '→', fechas[-1],
      os.path.getsize(os.path.join(OUT, 'nieve.png')) // 1024, 'KB')
