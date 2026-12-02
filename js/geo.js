// Geometría del terreno: de lon/lat a metros locales y muestreo de alturas.
// Ejes: x = este, y = arriba, z = sur (el norte es -z). Unidades: metros.
export const EXAG = 1.3; // exageración vertical (se indica en «Acerca de»)

export function makeGeo(meta, store) {
  // el origen del mundo (x=0, z=0) es el centro de la rejilla ORIGINAL (nrows0 filas): al ampliar el mapa hacia el sur, nrows crece pero nada de lo ya
  // calculado (cumbres, ortofotos, rutas) se mueve; la rejilla ocupa ahora z en [zmin, zmax]
  const nrows0 = meta.nrows0 ?? meta.nrows;
  const latC = meta.lat0 - ((nrows0 - 1) * meta.step) / 2;
  const mLat = 111132;
  const mLon = 111320 * Math.cos((latC * Math.PI) / 180);
  const dx = meta.step * mLon;
  const dz = meta.step * mLat;
  const W = (meta.ncols - 1) * dx;
  const D = (meta.nrows - 1) * dz;
  const oz = ((nrows0 - 1) * dz) / 2, zmin = -oz, zmax = D - oz;
  // igual al oeste (tools/build_terrain_oeste.py): x = 0 es el centro de las columnas ORIGINALES (ncols0); iw bloques añadidos a la izquierda
  const iw = meta.iw ?? 0, ox = (((meta.ncols0 ?? meta.ncols) - 1) * dx) / 2 + iw * meta.chunk * dx, xmin = -ox, xmax = W - ox;
  const dentro = (x, z, m = 0) => x >= xmin + m && x <= xmax - m && z >= zmin + m && z <= zmax - m;   // dentro del mapa, a m metros del borde
  const hs = meta.hscale * EXAG;

  const toXZ = (lon, lat) => ({
    x: (lon - meta.lon0) * mLon - ox,
    z: (meta.lat0 - lat) * mLat - oz,
  });

  // altura bilineal en coordenadas locales (m, ya exagerada), con el nivel de detalle que haya cargado en ese punto
  const heightBase = (x, z) => store.sample((x + ox) / dx, (z + oz) / dz) * hs;
  // piezas locales de alta resolución (js/cumbres.js): si una cubre el punto, mandan; si no, el relieve general
  let extra = null, paq = null;   // paq: piezas del paquete de zona (js/paquete.js), que mandan sobre las de cumbre
  const heightAt = (x, z) => { if (paq) { const h = paq(x, z); if (h !== undefined) return h; } if (extra) { const h = extra(x, z); if (h !== undefined) return h; } return heightBase(x, z); };

  // cima real = máximo en un entorno pequeño (la malla de 30 m puede desplazar la cima unas celdas)
  const summitNear = (x, z, radius = 90) => {
    let best = -1, bx = x, bz = z;
    for (let ix = -radius; ix <= radius; ix += dx) for (let iz = -radius; iz <= radius; iz += dz) {
      const h = heightAt(x + ix, z + iz);
      if (h > best) { best = h; bx = x + ix; bz = z + iz; }
    }
    return { x: bx, y: best, z: bz };
  };

  // pie de pared: los senderos (OSM) y los tracks pasan a pocos metros del pie de las paredes y, con el relieve fino (1 m), muchos puntos caen en la cara de la roca
  // (Brecha de Rolando, lado del Taillón). Si a menos de r m hay suelo mucho más bajo Y mucho más alto (más de 12 m), el punto está en una pared: se lleva al punto más bajo
  // de alrededor (el pie). En una cresta (todo más bajo) o en el suelo normal no se toca. Devuelve { x, z, y }.
  const alPie = (x, z, r = 15) => {
    const c = heightAt(x, z); let mn = c, mx = c, bx = x, bz = z;
    { let a0 = c, a1 = c; for (let k = 0; k < 4; k++) { const h = heightAt(x + r * Math.cos(k * 1.5708), z + r * Math.sin(k * 1.5708)); a0 = Math.min(a0, h); a1 = Math.max(a1, h); } if (c - a0 < 6 * EXAG && a1 - c < 6 * EXAG) return { x, z, y: c }; }   // suelo normal: rápido
    for (const rr of [r / 2, r]) for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, px = x + rr * Math.cos(a), pz = z + rr * Math.sin(a), h = heightAt(px, pz);
      if (h < mn) { mn = h; bx = px; bz = pz; } if (h > mx) mx = h;
    }
    const u = 12 * EXAG;
    return c - mn > u && mx - c > u ? { x: bx, z: bz, y: mn } : { x, z, y: c };
  };
  return { alPie, latC, mLat, mLon, dx, dz, W, D, oz, zmin, zmax, ox, xmin, xmax, iw, dentro, hs, toXZ, heightAt, heightBase, setExtra: (f) => { extra = f; }, setPaquete: (f) => { paq = f; }, summitNear };
}
