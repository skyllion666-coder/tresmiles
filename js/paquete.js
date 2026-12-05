// Paquete de zona a máxima calidad (tools/build_paquete.py → data/paquetes/<cumbre>/): piezas de 1 × 1 km a lo largo de las rutas de una cumbre,
// con relieve MDT05 del IGN remuestreado a 2,5 m y ortofoto PNOA a ≈ 25 cm por píxel. Se cargan las piezas más cercanas al punto que se mira y se sueltan las lejanas.
// Entre piezas vecinas no hay fundido (encajan borde con borde); solo en el borde exterior del pasillo se funden con el relieve general y el satélite.
// Debajo de cada pieza cargada el relieve general se recorta con una máscara (terrain.paq); las piezas de cumbre de js/cumbres.js se quitan dentro del paquete.
import * as THREE from 'three';

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// base: carpeta del paquete (app) o función abre(nombre) → Response (paquetes bajados en la web, js/zonasweb.js)
export async function crearPaquete({ scene, geo, terrain, cumbres, veg, base, movil, telefono = movil, alRelieve }) {   // telefono: aunque vaya en calidad alta (app completa), la memoria gráfica es la de un móvil
  const abre = typeof base === 'function' ? base : (n, o) => fetch(`${base}/${n}`, o);
  // la ortofoto: por su dirección o, si viene de la caché de la web, como blob. tam: lado en píxeles (0 = la original, 4096);
  // en el móvil las piezas que no están delante se reducen a 2048 o 1024 px (cada foto de 4096 ocupa ~85 MB de memoria gráfica con sus mipmaps)
  const cargaOrto = (n, tam, listo) => {
    if (!tam && typeof base !== 'function') { new THREE.TextureLoader().load(`${base}/${n}`, listo); return; }
    abre(n).then((r) => (r.ok ? r.blob() : null)).then(async (b) => {
      if (!b) return;
      if (tam) {   // reducida: se decodifica ya al tamaño pedido y se pasa a un lienzo (así la textura se voltea como las demás)
        const bm = await createImageBitmap(b, { resizeWidth: tam, resizeHeight: tam, resizeQuality: 'high' });
        const cv = document.createElement('canvas'); cv.width = cv.height = tam; cv.getContext('2d').drawImage(bm, 0, 0); bm.close?.();
        listo(new THREE.CanvasTexture(cv)); return;
      }
      const u = URL.createObjectURL(b); new THREE.TextureLoader().load(u, (t) => { URL.revokeObjectURL(u); listo(t); }, undefined, () => URL.revokeObjectURL(u));
    }).catch(() => {});
  };
  const idx = await abre('index.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!idx?.piezas?.length) return null;
  const L = idx.lado, MAX = Math.round((movil ? 8 : 14) * (1000 / L) ** 2),   // piezas de 500 m (paquetes nuevos): 4 veces más piezas para la misma zona
    CARGA = movil ? 2200 : 3200, DESCARGA = CARGA + 1200, FUNDE = 90;
  const porCelda = new Map(idx.piezas.map((d) => [`${Math.round(d.x0 / L)}_${Math.round(d.z0 / L)}`, d]));
  const i0 = Math.min(...idx.piezas.map((d) => Math.round(d.x0 / L))), j0 = Math.min(...idx.piezas.map((d) => Math.round(d.z0 / L)));
  const ni = Math.max(...idx.piezas.map((d) => Math.round(d.x0 / L))) - i0 + 1, nj = Math.max(...idx.piezas.map((d) => Math.round(d.z0 / L))) - j0 + 1;
  // máscara: un texel por pieza (1 = cargada: el relieve general no se dibuja ahí)
  const mascara = new Uint8Array(ni * nj * 4), texM = new THREE.DataTexture(mascara, ni, nj, THREE.RGBAFormat);
  texM.magFilter = texM.minFilter = THREE.NearestFilter; texM.needsUpdate = true;
  terrain.paq.uPaq.value = texM; terrain.paq.uPaqB.value.set(i0 * L, j0 * L, (i0 + ni) * L, (j0 + nj) * L);
  const marca = (d, v) => { const k = ((Math.round(d.z0 / L) - j0) * ni + Math.round(d.x0 / L) - i0) * 4; mascara[k] = v ? 255 : 0; texM.needsUpdate = true; };
  const vecina = (d, di, dj) => porCelda.has(`${Math.round(d.x0 / L) + di}_${Math.round(d.z0 / L) + dj}`);
  const piezas = new Map(), cargando = new Set();

  const sample = (p, x, z) => {
    const fx = (x - p.x0) / p.paso, fz = (z - p.z0) / p.paso;
    if (fx < 0 || fz < 0 || fx > p.n - 1 || fz > p.n - 1) return undefined;
    const i = Math.min(p.n - 2, Math.floor(fx)), j = Math.min(p.n - 2, Math.floor(fz)), tx = fx - i, tz = fz - j, H = p.H, n = p.n;
    return (H[j * n + i] * (1 - tx) + H[j * n + i + 1] * tx) * (1 - tz) + (H[(j + 1) * n + i] * (1 - tx) + H[(j + 1) * n + i + 1] * tx) * tz;
  };
  geo.setPaquete((x, z) => { const hd = cumbres.alturaDetalle?.(x, z); if (hd !== undefined) return hd; for (const p of piezas.values()) { const h = sample(p, x, z); if (h !== undefined) return h; } return undefined; });
  cumbres.excluye = (x, z) => [...piezas.values()].some((p) => x > p.x0 - 600 && x < p.x0 + L + 600 && z > p.z0 - 600 && z < p.z0 + L + 600);
  // el detalle de cima (1 m y su modelo de Blender, js/cumbres.js) se apoya en las piezas del paquete, que se recortan debajo (puede caer entre dos)
  const enPieza = (x, z) => [...piezas.values()].find((p) => x >= p.x0 && x <= p.x0 + L && z >= p.z0 && z <= p.z0 + L) ?? null;
  const huecos = new Map();   // cima -> recuadro recortado
  const ponHuecos = (p) => { const hv = p.mat.userData.holes.value; hv.forEach((v) => v.set(1e9, 1e9, 1e9, 1e9)); let k = 0; for (const r of huecos.values()) if (k < 4 && r[0] < p.x0 + L && r[2] > p.x0 && r[1] < p.z0 + L && r[3] > p.z0) hv[k++].set(...r); };
  cumbres.piezaExterna = enPieza;
  cumbres.huecoExterno = (id, r) => { huecos.set(id, r); for (const p of piezas.values()) ponHuecos(p); };
  cumbres.quitaHuecoExterno = (id) => { if (huecos.delete(id)) for (const p of piezas.values()) ponHuecos(p); };
  // árboles: no dentro de las piezas cargadas (la ortofoto de 25 cm ya trae los reales)
  if (veg) veg.excluye = (x, z) => enPieza(x, z) !== null;

  // malla de una pieza con un paso de m celdas del dato (el relieve se guarda a 1 m; se dibuja a 1, 2 o 4 m según la distancia: ver update)
  function malla(p, m) {
    const { H, n, paso, x0, z0, ch } = p, nm = Math.floor((n - 1) / m) + 1;
    const pos = new Float32Array(nm * nm * 3), nor = new Float32Array(nm * nm * 3), uv = new Float32Array(nm * nm * 2);
    const cw = terrain.meta.chunk * geo.dx, cd = terrain.meta.chunk * geo.dz;
    for (let b = 0; b < nm; b++) for (let a = 0; a < nm; a++) {
      const i = a * m, j = b * m, k = b * nm + a, x = x0 + i * paso, z = z0 + j * paso;
      pos[k * 3] = x; pos[k * 3 + 1] = H[j * n + i]; pos[k * 3 + 2] = z;
      const ia = Math.max(0, i - m), ib = Math.min(n - 1, i + m), ja = Math.max(0, j - m), jb = Math.min(n - 1, j + m);
      // en el borde con una vecina, la normal se calcula con el relieve de la vecina (geo.heightAt) para que no se marque la junta
      const hx = ((i - m < 0 ? geo.heightAt(x - m * paso, z) : H[j * n + ia]) - (i + m > n - 1 ? geo.heightAt(x + m * paso, z) : H[j * n + ib])) / (2 * m * paso);
      const hz = ((j - m < 0 ? geo.heightAt(x, z - m * paso) : H[ja * n + i]) - (j + m > n - 1 ? geo.heightAt(x, z + m * paso) : H[jb * n + i])) / (2 * m * paso), il = 1 / Math.hypot(hx, 1, hz);
      nor[k * 3] = hx * il; nor[k * 3 + 1] = il; nor[k * 3 + 2] = hz * il;
      uv[k * 2] = (x - ch.x0) / cw; uv[k * 2 + 1] = 1 - (z - ch.z0) / cd;
    }
    const idx3 = new Uint32Array((nm - 1) * (nm - 1) * 6); let q = 0;
    for (let b = 0; b < nm - 1; b++) for (let a = 0; a < nm - 1; a++) { const v0 = b * nm + a, v1 = v0 + 1, v2 = v0 + nm, v3 = v2 + 1; idx3[q++] = v0; idx3[q++] = v2; idx3[q++] = v1; idx3[q++] = v1; idx3[q++] = v2; idx3[q++] = v3; }
    // faldón: el borde baja 150 m para tapar la rendija con el relieve general cuando la pieza vecina aún no está cargada (allí manda el relieve general, más basto)
    const borde = []; for (let a = 0; a < nm; a++) borde.push(a); for (let b = 1; b < nm; b++) borde.push(b * nm + nm - 1); for (let a = nm - 2; a >= 0; a--) borde.push((nm - 1) * nm + a); for (let b = nm - 2; b >= 1; b--) borde.push(b * nm);
    const nb = borde.length, tot = nm * nm + nb, pos2 = new Float32Array(tot * 3), nor2 = new Float32Array(tot * 3), uv2 = new Float32Array(tot * 2), idx4 = new Uint32Array(idx3.length + nb * 6);
    pos2.set(pos); nor2.set(nor); uv2.set(uv); idx4.set(idx3);
    borde.forEach((v, k) => { const e = nm * nm + k; pos2.set([pos[v * 3], pos[v * 3 + 1] - 150, pos[v * 3 + 2]], e * 3); nor2.set([nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]], e * 3); uv2.set([uv[v * 2], uv[v * 2 + 1]], e * 2); });
    for (let k = 0; k < nb; k++) { const a = borde[k], b = borde[(k + 1) % nb], da = nm * nm + k, db = nm * nm + (k + 1) % nb; idx4.set([a, b, db, a, db, da], idx3.length + k * 6); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos2, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor2, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv2, 2));
    g.setIndex(new THREE.BufferAttribute(idx4, 1)); g.computeBoundingSphere();
    return g;
  }
  // detalle según la distancia al punto que se mira: la pieza de delante a 1 m (2 m en el móvil sin HD), las vecinas a 2 m, las lejanas a 4 m
  let objetivoUlt = null;
  const pasoPara = (d) => {
    const c = objetivoUlt; if (!c) return Math.max(1, Math.round(4 / d.paso));
    const dist = Math.hypot(Math.max(d.x0 - c.x, 0, c.x - d.x0 - L), Math.max(d.z0 - c.z, 0, c.z - d.z0 - L));
    const metros = dist < 250 ? (movil ? 2 : 1) : dist < 1400 ? 2 : 4;
    return Math.max(1, Math.round(metros / d.paso));
  };
  // tamaño de la ortofoto según la distancia (solo en el móvil): la de delante entera, las vecinas a 2048 px, las lejanas a 1024 px
  const tamPara = (d) => {
    const c = objetivoUlt, k = L / 1000; if (!telefono) return 0; if (!c) return 1024 * k;   // k: piezas de 500 m → la mitad de píxeles a la misma resolución
    const dist = Math.hypot(Math.max(d.x0 - c.x, 0, c.x - d.x0 - L), Math.max(d.z0 - c.z, 0, c.z - d.z0 - L));
    return dist < 300 ? 0 : dist < 1200 ? 2048 * k : 1024 * k;
  };
  function ponOrto(p, tex) {
    const { mat, ch, x0, z0, lados } = p, cw = terrain.meta.chunk * geo.dx, cd = terrain.meta.chunk * geo.dz;
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(16, terrain.aniso ?? 8); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.repeat.set(cw / L, cd / L); tex.offset.set((ch.x0 - x0) / L, (L - (ch.z0 - z0) - cd) / L);
    const viejo = p.orto; mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true;
    const u = mat.userData; u.orto.value = 1; u.sat.value = ch.mat.map; u.pbW.value = 350;
    if (idx.og) idx.og.forEach((v, i) => u.og[i].value.set(v[0], v[1], v[2]));   // un solo ajuste de color para todo el paquete (tools/build_paquete.py)
    // el fundido con el satélite solo en los lados sin vecina: los demás lados se llevan lejos
    u.pb.value.set(lados[0] ? x0 : -1e7, lados[2] ? z0 : -1e7, lados[1] ? x0 + L : 1e7, lados[3] ? z0 + L : 1e7);
    p.orto = tex; if (viejo && viejo !== tex) viejo.dispose();
  }
  function pideOrto(p, tam) {   // carga (o cambia de tamaño) la ortofoto de una pieza; la anterior se queda hasta que llega la nueva
    p.tam = tam; p.pidiendo = true;
    cargaOrto(p.d.orto, tam, (tex) => { p.pidiendo = false; if (piezas.get(p.d.id) !== p || p.tam !== tam) { tex.dispose(); return; } ponOrto(p, tex); });
  }
  async function carga(d) {
    cargando.add(d.id);
    try {
      const r = await abre(`${d.id}.bin.gz`); if (!r.ok) return;
      const raw = new Uint16Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      const ch = terrain.chunkEn(d.x0 + L / 2, d.z0 + L / 2); if (!ch || raw.length !== d.n * d.n) return;
      const { n, paso, x0, z0 } = d, H = new Float32Array(n * n), hs = geo.hs;
      // fundido con el relieve general solo hacia los lados sin pieza vecina
      const lados = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => !vecina(d, a, b));
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = x0 + i * paso, z = z0 + j * paso, b = geo.heightBase(x, z), v = raw[j * n + i];
        let borde = 1e9; if (lados[0]) borde = Math.min(borde, i * paso); if (lados[1]) borde = Math.min(borde, (n - 1 - i) * paso); if (lados[2]) borde = Math.min(borde, j * paso); if (lados[3]) borde = Math.min(borde, (n - 1 - j) * paso);
        H[j * n + i] = v ? b + (v * hs - b) * sstep(0, FUNDE, borde) : b;
      }
      const p = { d, H, x0, z0, n, paso, ch, lados, m: pasoPara(d) };
      const g = malla(p, p.m);
      const mat = terrain.crearMaterialPieza(ch, idx.roca ?? 'granito'); mat.side = THREE.DoubleSide;   // idx.roca: tono de las paredes de la zona (conglomerado en Riglos)
      const mesh = new THREE.Mesh(g, mat); mesh.matrixAutoUpdate = false;
      Object.assign(p, { mesh, mat });
      if (!vivo || piezas.size >= MAX + 2) { g.dispose(); mat.dispose(); return; }   // sin sitio, o el paquete se quitó mientras llegaba la pieza
      scene.add(mesh); piezas.set(d.id, p); marca(d, true); ponHuecos(p);
      alRelieve?.({ x0, z0, x1: x0 + L, z1: z0 + L });
      if (d.orto) pideOrto(p, tamPara(d));
    } catch (e) { console.warn('paquete', d.id, e); (window.tresmilesDiag ??= []).push({ paquete: d.id, error: String(e) }); } finally { cargando.delete(d.id); }
  }
  function quita(id) {
    const p = piezas.get(id); if (!p) return;
    scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mat.dispose(); p.orto?.dispose(); piezas.delete(id); marca(p.d, false);
    alRelieve?.({ x0: p.x0, z0: p.z0, x1: p.x0 + L, z1: p.z0 + L });
  }
  let cuenta = 0, vivo = true;
  return {
    // quitar el paquete entero (al alejarse de su zona o al borrarlo): vuelven el relieve general, las piezas de cumbre y los árboles
    quitar() {
      vivo = false;
      for (const id of [...piezas.keys()]) quita(id);
      terrain.paq.uPaqB.value.set(1e9, 1e9, 1e9, 1e9); terrain.paq.uPaq.value = null; texM.dispose();
      geo.setPaquete(null); Object.assign(cumbres, { excluye: null, piezaExterna: null, huecoExterno: null, quitaHuecoExterno: null });
      if (veg) { veg.excluye = null; veg.refrescar({ x0: i0 * L, z0: j0 * L, x1: (i0 + ni) * L, z1: (j0 + nj) * L }); }
    },
    caja: [i0 * L, j0 * L, (i0 + ni) * L, (j0 + nj) * L],
    idx, get cargadas() { return [...piezas.keys()]; }, get cargando() { return [...cargando]; },
    update(cam, objetivo) {
      for (const p of piezas.values()) if (p.orto) p.mat.userData.sat.value = p.ch.mat.map;
      if (++cuenta % 10) return;
      const c = objetivo ?? cam.position, cerca = []; objetivoUlt = { x: c.x, z: c.z };
      for (const p of piezas.values()) {
        const m = pasoPara(p.d); if (m === p.m) continue;
        const g = malla(p, m), viejo = p.mesh.geometry; p.mesh.geometry = g; viejo.dispose(); p.m = m;
        break;   // una por vuelta: rehacer la malla de 1 m cuesta unas décimas de segundo
      }
      if (telefono && ![...piezas.values()].some((p) => p.pidiendo)) {   // ortofoto al tamaño que toca, de una en una (primero la que se ve mejor)
        // primero las que bajan de tamaño (liberan memoria), luego las que suben, la más grande antes
        const px = (t) => t || 4096, baja = (p) => px(p.tam) > px(tamPara(p.d));
        const lista = [...piezas.values()].filter((p) => p.d.orto && tamPara(p.d) !== p.tam).sort((a, b) => (baja(b) - baja(a)) || (px(tamPara(b.d)) - px(tamPara(a.d))));
        if (lista.length) pideOrto(lista[0], tamPara(lista[0].d));
      }
      for (const d of idx.piezas) {   // cerca del punto que se mira o de la cámara (lo que queda delante de ella se ve grande)
        const dist = Math.min(Math.hypot(d.x0 + L / 2 - c.x, d.z0 + L / 2 - c.z), Math.hypot(d.x0 + L / 2 - cam.position.x, d.z0 + L / 2 - cam.position.z) + 300);
        if (piezas.has(d.id)) { if (dist > DESCARGA) quita(d.id); } else if (dist < CARGA && !cargando.has(d.id)) cerca.push([dist, d]);
      }
      cerca.sort((a, b) => a[0] - b[0]);
      // si no queda sitio y hay una pieza más cercana esperando, se suelta la cargada más lejana (si no, se quedan las de donde estaba antes la cámara)
      const distP = (p) => Math.min(Math.hypot(p.x0 + L / 2 - c.x, p.z0 + L / 2 - c.z), Math.hypot(p.x0 + L / 2 - cam.position.x, p.z0 + L / 2 - cam.position.z) + 300);
      for (const [dc, d] of cerca) {
        if (piezas.size + cargando.size >= MAX) {
          const lejos = [...piezas.values()].sort((a, b) => distP(b) - distP(a))[0];
          if (!lejos || distP(lejos) < dc + 200) break;
          quita(lejos.d.id);
        }
        carga(d);
      }
    },
  };
}
