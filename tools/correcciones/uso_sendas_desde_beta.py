import json, glob, os, sys
M = os.path.expanduser('~/tresmiles/data/sendas'); B = os.path.expanduser('~/tresmiles-beta/data/sendas')
por_ini, por_todo = {}, {}
for f in glob.glob(B + '/*_*.json'):
    for l in json.load(open(f))['l']:
        u = l[0] // 3
        por_todo[(l[0] % 3, *l[1:])] = u if not isinstance(l[1], float) else u
        por_ini.setdefault((l[0] % 3, l[1], l[2]), set()).add(u)
cuenta = {'igual': 0, 'inicio': 0, 'sin': 0, 'ya': 0}; usos = [0, 0, 0]
escribe = '--escribe' in sys.argv
for f in sorted(glob.glob(M + '/*_*.json')):
    D = json.load(open(f)); cambio = False
    for l in D['l']:
        if l[0] > 2: cuenta['ya'] += 1; continue
        k = (l[0], *l[1:])
        if k in por_todo: u = por_todo[k]; cuenta['igual'] += 1
        elif len(por_ini.get((l[0], l[1], l[2]), ())) == 1: u = next(iter(por_ini[(l[0], l[1], l[2])])); cuenta['inicio'] += 1
        else: u = 0; cuenta['sin'] += 1
        usos[u] += 1
        if u: l[0] += 3 * u; cambio = True
    if escribe and cambio: json.dump(D, open(f, 'w'), separators=(',', ':'))
print(cuenta, 'uso normal/poco/casi nadie:', usos)
