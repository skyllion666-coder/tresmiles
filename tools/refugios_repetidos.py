#!/usr/bin/env python3
"""Refugios repetidos en data/refugios.json (OpenStreetMap trae a veces el mismo sitio dos veces: un nodo y un edificio, o un refugio y su cabaña).
Dos a menos de DIST m son el mismo sitio si:
  - tienen el mismo nombre → se deja el de más categoría (guardado > libre > cabaña) y se le pasan los datos que le falten (plazas, teléfono…);
  - uno tiene nombre y el otro es genérico («Cabaña o abrigo», «Refugio libre»…) → se deja el que tiene nombre;
  - los dos son genéricos → se deja el de menos categoría («Refugio guardado» sin nombre junto a una «Cabaña o abrigo»: en el sitio no hay
    ningún refugio guardado, es un abrigo; caso de la Besurta, 1.986 m).
Con nombres distintos se dejan los dos (p. ej. el refugio de invierno junto al guardado: «Abri hivernal du lac d'Aubert»).
Uso: python3 tools/refugios_repetidos.py   (también lo llama tools/fetch_refugios.py al final)"""
import json, math, os

DIST = 20
GEN = {'refugio guardado', 'refugio libre', 'cabaña o abrigo', 'vivac'}
RANGO = {'guardado': 2, 'libre': 1, 'cabana': 0}


def quita_repetidos(R):
    d = lambda a, b: math.hypot((a['lon'] - b['lon']) * 111320 * math.cos(math.radians(a['lat'])), (a['lat'] - b['lat']) * 110570)
    fuera = set()
    for i, a in enumerate(R):
        if i in fuera: continue
        for j in range(i + 1, len(R)):
            b = R[j]
            if j in fuera or d(a, b) >= DIST: continue
            na, nb = a['nombre'].lower(), b['nombre'].lower(); ga, gb = na in GEN, nb in GEN
            if na == nb:
                k, q = (i, j) if RANGO[a['tipo']] >= RANGO[b['tipo']] else (j, i)
                for c, v in R[q].items(): R[k].setdefault(c, v)
            elif ga and not gb: k, q = j, i
            elif gb and not ga: k, q = i, j
            elif ga and gb: k, q = (i, j) if RANGO[a['tipo']] <= RANGO[b['tipo']] else (j, i)
            else: continue
            fuera.add(q)
            if q == i: break
    return [r for i, r in enumerate(R) if i not in fuera]


if __name__ == '__main__':
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'refugios.json')
    R = json.load(open(f, encoding='utf-8')); R2 = quita_repetidos(R)
    json.dump(R2, open(f, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
    print(len(R) - len(R2), 'repetidos quitados;', len(R2), 'refugios')
