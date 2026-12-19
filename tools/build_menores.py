#!/usr/bin/env python3
"""Picos de 2.000 a 3.000 m con nombre (OpenStreetMap, data/picos_osm.json) dentro del relieve cargado y de Aragón o en su límite,
con una ficha sencilla (sin ruta). Escribe data/menores.json. La zona de cada pico es la del macizo o comarca más cercana (aproximada).
Límite de Aragón: OpenStreetMap vía Nominatim (tools/datos/aragon.geojson). Datos © colaboradores de OpenStreetMap (ODbL).
Uso: python3 tools/build_menores.py"""
import json, math, os, re, unicodedata
from shapely.geometry import shape, Point

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
D = lambda *p: os.path.join(ROOT, *p)
ARAGON = shape(json.load(open(D('tools', 'datos', 'aragon.geojson')))['features'][0]['geometry'])
FRANCIA = next(shape(f['geometry']) for f in json.load(open(os.path.expanduser('~/Tresmiles/data/vector/ne_10m_admin_0_countries.geojson')))['features'] if f['properties'].get('ADM0_A3') == 'FRA')
meta = json.load(open(D('data', 'terrain', 'meta.json')))
lon0, lat0 = meta['lon0'], meta['lat0']
lon1, lat1 = lon0 + (meta['ncols'] - 1) * meta['step'], lat0 - (meta['nrows'] - 1) * meta['step']
KX, KY = 111.2 * math.cos(math.radians(42.75)), 111.2   # km por grado
km = lambda a, b, c, d: math.hypot((a - c) * KX, (b - d) * KY)

data = json.load(open(D('data', 'peaks.json')))
# zonas: los macizos de los tresmiles (su centro) y otras sierras de menos de 3.000 m
ZONAS_NUEVAS = [
    {'id': 'z-anayet', 'nombre': 'Collarada–Telera–Anayet', 'c': (-0.44, 42.72)},
    {'id': 'z-tendenera', 'nombre': 'Tendeñera–Sobrepuerto', 'c': (-0.18, 42.66)},
    {'id': 'z-sobrarbe', 'nombre': 'Bielsa–Escuaín', 'c': (0.05, 42.60)},
    {'id': 'z-chistau', 'nombre': 'Valle de Chistau', 'c': (0.25, 42.57)},
    {'id': 'z-cerler', 'nombre': 'Cerler–Castanesa', 'c': (0.58, 42.59)},
    {'id': 'z-guara', 'nombre': 'Sierra de Guara', 'c': (-0.18, 42.25)},
    {'id': 'z-exteriores', 'nombre': 'Sierras Exteriores', 'c': (-0.47, 42.31)},
    # ampliación al oeste (tools/build_terrain_oeste.py, 28-11-2026)
    {'id': 'z-riglos', 'nombre': 'Mallos de Riglos y Agüero', 'c': (-0.75, 42.36)},
    {'id': 'z-jacetania', 'nombre': 'Canal de Berdún y San Juan de la Peña', 'c': (-0.70, 42.50)},
    {'id': 'z-hecho', 'nombre': 'Valles de Hecho y Ansó', 'c': (-0.70, 42.84)},
]
# Sierra de Guara y Sierras Exteriores (28-10-2026): aquí la lista baja hasta los 1.000 m (lon0, lon1, lat0, lat1); fuera de esta caja sigue en 2.000 m
GUARA = (-0.82, 0.12, 41.99, 42.40)   # 28-11-2026: hasta -0,82 (Riglos, Agüero, Loarre)
enGuara = lambda lo, la: GUARA[0] <= lo <= GUARA[1] and GUARA[2] <= la <= GUARA[3]
# al sur de la Jacetania (San Juan de la Peña, sierras sobre la Canal de Berdún), solo en la franja del oeste: desde 1.200 m
JACETANIA = (-0.82, -0.53, 42.40, 42.56)
enJacetania = lambda lo, la: JACETANIA[0] <= lo <= JACETANIA[1] and JACETANIA[2] <= la <= JACETANIA[3]
# los mallos de Riglos y Agüero: casi todos bajan de 1.000 m, pero son lo más conocido de la zona (nombres de OSM con altitud; sin las vías de escalada)
MALLOS = {'Mallo Bentuso', 'Mallo Magdalena', 'Mallo Colorado', 'Mallo Tornillo', 'Mallo de la Canal', 'Mallo Arcaz', 'Mallo del Agua', 'Mallo Capaz',
          'El Firé', 'O Pisoné/Mallo Pisón', 'Mallo Frechín', 'Mallo Gómez Laguna', 'Mallo Tornillito', 'La Visera', 'El Puro', 'Mallos de Leonar',
          'Peña Sola', 'Peña Salinero', 'Peña Don Justo', 'Pared de los Buitres'}
umbral = lambda n, lo, la: 600 if n in MALLOS else 1000 if enGuara(lo, la) else 1200 if enJacetania(lo, la) else 2000
centros = {}
for m in data['macizos']:
    ps = [p for p in data['picos'] if p['macizo'] == m['id']]
    centros[m['id']] = (sum(p['lon'] for p in ps) / len(ps), sum(p['lat'] for p in ps) / len(ps))
for z in ZONAS_NUEVAS: centros[z['id']] = z['c']
nombreZona = {**{m['id']: m['nombre'] for m in data['macizos']}, **{z['id']: z['nombre'] for z in ZONAS_NUEVAS}}

pueblos = [(n, lo, la) for n, lo, la, tipo, pob in json.load(open(D('data', 'pueblos.json'))) if (tipo in ('village', 'town') or (tipo == 'hamlet' and enGuara(lo, la))) and ARAGON.contains(Point(lo, la))]   # en Guara las aldeas cuentan: casi no hay otra cosa cerca
fmt = lambda n: f'{n:,}'.replace(',', '.')
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()).strip('-')

# ids fijos: una cumbre conserva su id aunque lleguen otras con el mismo nombre (tools/datos/ids_menores.json: «nombre|lat|lon» → id); las nuevas toman el siguiente libre
RIDS = D('tools', 'datos', 'ids_menores.json')
fijos = json.load(open(RIDS, encoding='utf-8')) if os.path.exists(RIDS) else {}
ids = {p['id'] for p in data['picos']} | set(fijos.values())
# la misma cumbre con otro nombre en OSM (se queda la otra entrada): Pico de l'Aguila = Pico del Águila; Gratal = Tozal de Gratal
DUPLICADOS = {("Pico de l'Aguila", 1611), ('Gratal', 1543), ('Table des Trois Rois', 2421), ('Achar de Forca', 2390), ('la Atalaya', 1533), ("Alto d'a Portaza", 2377), ('Turbón', 2491)}   # 30-11: el Turbón estaba dos veces (se queda «el-turbon»)   # 28-11: Mesa de los Tres Reyes, Peña Forca, La Atalaya, Portaza (ver NOTAS: renombres a mano en menores.json)
out, vistos = [], []
for nombre, lon, lat, alt in json.load(open(D('data', 'picos_osm.json'))):
    if not (umbral(nombre, lon, lat) <= alt < 3000 and lon0 + 0.01 < lon < lon1 - 0.01 and lat1 + 0.01 < lat < lat0 - 0.01): continue
    pt = Point(lon, lat)
    limite = ARAGON.boundary.distance(pt) * KX * 1000   # m
    if not ARAGON.contains(pt) and limite > 300: continue
    if any(km(lon, lat, p['lon'], p['lat']) < 0.1 for p in data['picos']): continue   # ya es un tresmil del inventario
    if any(n == nombre and km(lon, lat, a, b) < 0.6 for n, a, b in vistos): continue   # repetido
    if (nombre, alt) in DUPLICADOS: continue
    vistos.append((nombre, lon, lat))
    frontera = limite < 300 and FRANCIA.distance(pt) * KX < 1.5
    situacion = 'Frontera Aragón–Francia' if frontera else ('Límite de Aragón' if limite < 300 else 'Aragón')
    zona = min(centros, key=lambda k: km(lon, lat, *centros[k]))
    pn, plo, pla = min(pueblos, key=lambda q: km(lon, lat, q[1], q[2]))
    dist = km(lon, lat, plo, pla)
    clave = f'{nombre}|{lat:.4f}|{lon:.4f}'
    if clave in fijos: pid = fijos[clave]
    else:
        pid = base = slug(nombre) or 'pico'
        k = 2
        while pid in ids: pid = f'{base}-{k}'; k += 1
        ids.add(pid); fijos[clave] = pid
    lugar = 'en la frontera entre Aragón y Francia' if frontera else ('en el límite de Aragón' if limite < 300 else 'en territorio aragonés')
    out.append({
        'id': pid, 'nombre': nombre, 'altitud': alt, 'lat': lat, 'lon': lon, 'macizo': zona, 'frontera': frontera, 'situacion': situacion,
        'cerca': f'{pn} ({fmt(round(dist))} km en línea recta)' if dist >= 1 else pn,
        'descripcion': f'Cumbre de {fmt(alt)} m de la zona {nombreZona[zona]}, {lugar}. Es una ficha sencilla: sin ruta ni recorrido en el mapa. Nombre, altitud y posición de OpenStreetMap.',
        'menor': True,
    })
# datos calculados (sin inventar nada): puesto en su zona, vecina más alta (con distancia y rumbo) y desnivel sobre el pueblo más cercano (Copernicus GLO-30)
import rasterio
DEMS = [rasterio.open(os.path.expanduser('~/Tresmiles/data/dem/' + f)) for f in ('Copernicus_DSM_COG_10_N42_00_E000_00_DEM.tif', 'Copernicus_DSM_COG_10_N42_00_W001_00_DEM.tif')]
def cota(lon, lat):
    for r in DEMS:
        b = r.bounds
        if b.left <= lon < b.right and b.bottom <= lat < b.top:
            row, col = r.index(lon, lat); w = r.read(1, window=((row - 1, row + 2), (col - 1, col + 2))); return float(w.mean())
RUMBOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste']
todos = [(q['nombre'], q['lon'], q['lat'], q['altitud']) for q in data['picos']] + [(q['nombre'], q['lon'], q['lat'], q['altitud']) for q in out]
for p in out:
    pares = []
    mates = sorted([q for q in out if q['macizo'] == p['macizo']], key=lambda q: -q['altitud'])
    puesto = next(i for i, q in enumerate(mates) if q['id'] == p['id']) + 1
    if len(mates) >= 8 and puesto <= 10: pares.append(f"Es la {puesto}.ª más alta de las {len(mates)} cumbres de esta lista en la zona {nombreZona[p['macizo']]}.")
    vec = [(km(p['lon'], p['lat'], lo, la), n, a) for n, lo, la, a in todos if a > p['altitud'] and n != p['nombre']]
    if vec:
        d, n, a = min(vec)
        lo, la = next((lo, la) for nn, lo, la, aa in todos if nn == n and aa == a)
        ang = math.degrees(math.atan2((lo - p['lon']) * KX, (la - p['lat']) * KY)) % 360
        if d <= 6: pares.append(f"Su vecina más alta es {n} ({fmt(a)} m), a {str(round(d, 1)).replace('.', ',')} km al {RUMBOS[int((ang + 22.5) // 45) % 8]}.")
    pn = p['cerca'].split(' (')[0]
    pu = next((q for q in pueblos if q[0] == pn), None)
    if pu and km(p['lon'], p['lat'], pu[1], pu[2]) <= 8:
        cp = cota(pu[1], pu[2])
        if cp and p['altitud'] - cp >= 300: pares.append(f"Se alza unos {fmt(round((p['altitud'] - cp) / 50) * 50)} m sobre {pn}.")
    p['descripcion'] = p['descripcion'].replace('Es una ficha sencilla: sin ruta ni recorrido en el mapa. Nombre, altitud y posición de OpenStreetMap.', ' '.join(pares) + (' ' if pares else '') + 'Ficha sencilla: sin ruta ni recorrido en el mapa. Nombre, altitud y posición de OpenStreetMap.')
# texto de Wikipedia (tools/datos/wikipedia_menores.json): solo las cumbres cuya altitud en el artículo coincide con la nuestra
wp = json.load(open(D('tools', 'datos', 'wikipedia_menores.json'))) if os.path.exists(D('tools', 'datos', 'wikipedia_menores.json')) else {}
for p in out:
    if p['id'] in wp: p['info'] = wp[p['id']]
# notas de ruta (tools/datos/notas_menores.json): desnivel, ruta y enlace a la ruta de Wikiloc de la que sale la foto
nr = D('tools', 'datos', 'notas_menores.json')
notas = json.load(open(nr)) if os.path.exists(nr) else {}
for p in out:
    if p['id'] in notas: p.update(notas[p['id']])
    if p.get('ruta'): p['descripcion'] = p['descripcion'].replace('Ficha sencilla: sin ruta ni recorrido en el mapa.', 'Con la ruta normal descrita abajo; sin recorrido dibujado en el mapa.')
# fotos pequeñas (tools/fotos_menores.py): la clave en `fotos` es «m-<id>» para no chocar con las de los tresmiles
ruta_fotos = D('tools', 'datos', 'fotos_menores.json')
fotos = json.load(open(ruta_fotos)) if os.path.exists(ruta_fotos) else {}
for p in out:
    if p['id'] in fotos: p['foto'] = 'm-' + p['id']; p['pie'] = fotos[p['id']].get('pie') or f"{p['nombre']}."
# otros nombres comprobados (se buscan en el selector y salen bajo el nombre en la ficha)
OTROS = {'tuca-dels-tatats': 'Pico de Estatás (ruta de Pelopin en Wikiloc, cumbre a 5 m del nodo de OSM)'}
for p in out:
    if p['id'] in OTROS: p['alias'] = 'También «' + OTROS[p['id']].split(' (')[0] + '»'; p['nombres'] = OTROS[p['id']].split(' (')[0] + ' · Pico Estatás'
json.dump(fijos, open(RIDS, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
out.sort(key=lambda p: -p['altitud'])
# cimas cuyo punto de OSM no está en lo más alto del relieve LiDAR (tools/datos/cimas_lidar.json, 19-12-2026): se ponen en la cima de verdad
_cl = D('tools', 'datos', 'cimas_lidar.json')
if os.path.exists(_cl):
    _cl = json.load(open(_cl, encoding='utf-8'))['cimas']
    for p in out:
        if p['id'] in _cl: p['lon'], p['lat'] = _cl[p['id']]['lon'], _cl[p['id']]['lat']
json.dump({'fotos': {'m-' + k: v for k, v in fotos.items() if any(p['id'] == k for p in out)}, 'zonas': [{'id': z['id'], 'nombre': z['nombre']} for z in ZONAS_NUEVAS if any(p['macizo'] == z['id'] for p in out)], 'picos': out},
          open(D('data', 'menores.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'picos (2.000–3.000 m, y 1.000–3.000 m en Guara);', sum('foto' in p for p in out), 'con foto;', sum(p['frontera'] for p in out), 'en la frontera con Francia;', os.path.getsize(D('data', 'menores.json')) // 1024, 'KB')
