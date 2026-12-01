// Escaladores en las paredes de escalada (Mallos de Riglos y Vadiello a mano; las demás zonas, con tools/escalada_paredes.py): cordadas de dos que suben largo a largo (el primero trepa
// y va pasando la cuerda por los seguros mientras el segundo le asegura; luego el primero monta la reunión y sube el segundo) y al llegar arriba bajan
// en rápel a saltos (o andando, si la vía se baja así). Datos: data/escalada.json (vía, mallo, cara de la pared y descenso).
// La línea de la vía no está dibujada en ningún mapa: se busca en el relieve el tramo más vertical de la cara indicada (rumbo, ±50°) bajo la cima;
// en las agujas con modelo 3D (El Puro de Riglos, js/agujas.js) la pared es la del modelo (se mide con rayos horizontales).
// Clips del montañero: «trepar» (tools/modelos/trepar.py), «rapel», «asegurar» y «reunion» (tools/modelos/cuerda.py), en js/montanero_anim.js.
import * as THREE from 'three';
import { crearEscalador } from './montanero_anim.js?v=9';
import { EXAG } from './geo.js';

const ESC = 8;                          // tamaño de los escaladores (×8; los montañeros de las rutas van ×16: en una pared de 300 m se verían enormes)
const V_TREPA = 0.3 * ESC;              // por la pared: el clip «trepar» sube 0,30 m/s (48 fotogramas, 1,6 s, 0,48 m por ciclo)
const CICLO_T = 0.48 * ESC;
const RAPEL_T = 1.4, SALTO = 1.8 * ESC; // un salto de rápel: 1,4 s (clip «rapel»: 42 fotogramas) y 1,8 m
const LARGO = 42 * EXAG;                // un largo de cuerda, en la pared (exagerada como el relieve)
const CERCA = 5000, PASO = 2;           // se ven a menos de 5 km de la cámara; el perfil de la pared se mide cada 2 m
const D2R = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ROPAS = [
  [{ chaqueta: '#2f7fc1', pantalon: '#2c333b', casco: '#f2c14e' }, { chica: true, chaqueta: '#e8689c', pantalon: '#2b2f3a', casco: '#e9e6dc' }],
  [{ chaqueta: '#3c9a5f', pantalon: '#3a3330', casco: '#d9452b' }, { chaqueta: '#c9962a', pantalon: '#2f3a33', casco: '#2f7fc1' }],
  [{ chica: true, chaqueta: '#7b4fa0', pantalon: '#2c333b', casco: '#f2c14e' }, { chaqueta: '#b8392e', pantalon: '#2c333b', casco: '#e9e6dc' }],
];
const COLOR_CUERDA = ['#ff7b1c', '#2fb7d8', '#c7e23a'];

export function crearEscalada({ scene, geo, agujas }) {
  const reducido = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let vias = [];
  fetch(`data/escalada.json?v=${window.WEB_V || 0}`).then((r) => (r.ok ? r.json() : [])).then((j) => {
    vias = j.map((v) => ({ ...v, ...geo.toXZ(v.lon, v.lat), pared: null, medida: -1e9, cordadas_n: v.cordadas ?? 1, cordadas: null }));
  }).catch(() => {});

  // ---- la pared: lista de puntos de la base a lo alto (x, y, z, s = metros por la pared, ang = inclinación) y la normal horizontal hacia fuera
  function hazPared(pts, out, cima, pie) {
    let s = 0; const P = pts.map((p, i) => { if (i) s += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y, p.z - pts[i - 1].z); return { ...p, s }; });
    for (let i = 0; i < P.length; i++) {   // inclinación (suavizada con los vecinos)
      const a = P[Math.max(0, i - 3)], b = P[Math.min(P.length - 1, i + 3)];
      P[i].ang = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z) || 0.01);
    }
    const lat = { x: -out.z, z: out.x };
    return { P, L: s, out, lat, yaw: Math.atan2(-out.x, -out.z), cima, pie };
  }
  function enPared(w, s) {
    const P = w.P; s = clamp(s, 0, w.L); let lo = 0, hi = P.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].s <= s) lo = m; else hi = m; }
    const t = (s - P[lo].s) / ((P[hi].s - P[lo].s) || 1);
    return { x: P[lo].x + (P[hi].x - P[lo].x) * t, y: P[lo].y + (P[hi].y - P[lo].y) * t, z: P[lo].z + (P[hi].z - P[lo].z) * t, ang: P[lo].ang + (P[hi].ang - P[lo].ang) * t };
  }
  function paredRelieve(v) {
    // borde: el punto es el borde de arriba de la pared (tools/escalada_paredes.py), no la cima: se empieza 25 m por detrás y solo se tantea la cara ±15°
    const c = v.borde ? { x: v.x - Math.sin(v.rumbo * D2R) * 25, z: v.z + Math.cos(v.rumbo * D2R) * 25 } : geo.summitNear(v.x, v.z, 45); let mejor = null;
    const ab = v.borde ? 15 : 50, rumbos = []; if (v.rumbo == null) for (let r = 0; r < 360; r += 10) rumbos.push(r); else for (let r = v.rumbo - ab; r <= v.rumbo + ab; r += 5) rumbos.push(r);
    const EMP = v.borde ? 1.25 : 1.43, SIG = v.borde ? 0.75 : 0.84;   // pendiente para empezar y para seguir (alturas exageradas ×1,3): en las del relieve general, más tendidas (la rejilla de 30 m suaviza)
    const N = 220, h = new Float32Array(N + 1);
    for (const r of rumbos) {
      const dx = Math.sin(r * D2R), dz = -Math.cos(r * D2R);
      for (let k = 0; k <= N; k++) h[k] = geo.heightAt(c.x + dx * k * PASO, c.z + dz * k * PASO);
      // el escalón más alto de la cara: empieza con más de 55° y sigue mientras pase de 40°
      for (let i = 0; i < N; i++) {
        if ((h[i] - h[i + 1]) / PASO < EMP) continue;
        let j = i; while (j < N && (h[j] - h[j + 1]) / PASO > SIG) j++;
        const caida = h[i] - h[j], nota = caida - (v.rumbo == null ? 0 : Math.abs(r - v.rumbo) * 0.4);
        if (caida > 60 && (!mejor || nota > mejor.nota)) mejor = { nota, r, i, j, dx, dz, caida, hs: Array.from(h) };
        i = j;
      }
    }
    if (!mejor) return null;
    const { i, j, dx, dz, hs } = mejor, pts = [];
    for (let k = j; k >= i; k--) pts.push({ x: c.x + dx * k * PASO, y: hs[k], z: c.z + dz * k * PASO });
    const ki = Math.max(0, i - 4), kp = Math.min(N, j + 3);
    const cima = { x: c.x + dx * ki * PASO, z: c.z + dz * ki * PASO }; cima.y = geo.heightAt(cima.x, cima.z);
    const pie = { x: c.x + dx * kp * PASO, z: c.z + dz * kp * PASO }; pie.y = geo.heightAt(pie.x, pie.z);
    return hazPared(pts, { x: dx, z: dz }, cima, pie);
  }
  const rayo = new THREE.Raycaster(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
  function paredAguja(v) {
    const a = agujas?.datos?.(v.aguja), obj = agujas?.objeto?.(v.aguja); if (!a || !obj) return null;
    const dx = Math.sin(v.rumbo * D2R), dz = -Math.cos(v.rumbo * D2R), pts = [];
    for (let y = a.base * EXAG + 1; y <= a.cima * EXAG - 2; y += 2) {
      rayo.set(_o.set(a.x + dx * 120, y, a.z + dz * 120), _d.set(-dx, 0, -dz)); rayo.far = 240;
      const hit = rayo.intersectObject(obj, true)[0]; if (hit) pts.push({ x: hit.point.x, y, z: hit.point.z });
    }
    if (pts.length < 10) return null;
    rayo.set(_o.set(a.x, a.cima * EXAG + 60, a.z), _d.set(0, -1, 0)); rayo.far = 200;
    const t = rayo.intersectObject(obj, true)[0], cima = t ? t.point.clone() : { x: a.x, y: a.cima * EXAG, z: a.z };
    const p0 = pts[0], pie = { x: p0.x + dx * 6, z: p0.z + dz * 6 }; pie.y = geo.heightAt(pie.x, pie.z);
    return hazPared(pts, { x: dx, z: dz }, cima, pie);
  }

  // ---- el plan de una cordada (A, el primero; B, el segundo): tramos con su duración; se recorre en bucle
  function plan(w, v) {
    const n = Math.max(1, Math.round(w.L / LARGO)), R = Array.from({ length: n + 1 }, (_, i) => (w.L * i) / n), T = [];
    for (let i = 0; i < n; i++) {
      const a = R[i], b = R[i + 1], dur = (b - a) / V_TREPA;
      T.push({ tipo: 'lidera', a, b, dur }, { tipo: 'monta', a, b, dur: 5 }, { tipo: 'sigue', a, b, dur }, { tipo: 'junta', a: b, b, dur: 4 });
    }
    T.push({ tipo: 'cima', dur: 14 });
    if (v.descenso === 'andando') T.push({ tipo: 'fuera', dur: 70 });
    else {
      const S = [w.L]; while (S[S.length - 1] > 0.5) S.push(Math.max(0, S[S.length - 1] - 1.9 * LARGO));
      for (let j = 0; j + 1 < S.length; j++) {
        const dur = Math.ceil((S[j] - S[j + 1]) / SALTO) * RAPEL_T;
        T.push({ tipo: 'rapelA', a: S[j], b: S[j + 1], dur }, { tipo: 'rapelB', a: S[j], b: S[j + 1], dur }, { tipo: 'recoge', a: S[j], b: S[j + 1], dur: 4 });
      }
      T.push({ tipo: 'pie', dur: 25 });
    }
    let t = 0; for (const x of T) { x.t0 = t; t += x.dur; }
    return { T, total: t };
  }

  // ---- colocar a un escalador
  const _arn = new THREE.Vector3(), _mi = new THREE.Vector3(), _md = new THREE.Vector3();
  function enLaPared(e, w, s, modo, fase, lado = 0, fuera = 0) {
    const p = enPared(w, s), off = 0.25 * ESC + fuera, l = lado * 0.55 * ESC;
    e.group.position.set(p.x + w.out.x * off + w.lat.x * l, p.y, p.z + w.out.z * off + w.lat.z * l); e.group.rotation.y = w.yaw;
    const lean = modo === 'trepar' ? clamp(Math.PI / 3 - p.ang, -0.65, 0.6) : clamp(Math.PI / 2 - p.ang, -0.3, 0.9);   // «trepar» es una pared de 60°; «rapel» y «reunion», vertical
    e.escala(modo, fase, lean);
  }
  function enElSuelo(e, w, punto, modo, lado = 0) {
    const l = lado * 0.6 * ESC, x = punto.x + w.lat.x * l, z = punto.z + w.lat.z * l;
    e.group.position.set(x, punto === w.cima && punto.isVector3 ? punto.y : geo.heightAt(x, z), z); e.group.rotation.y = w.yaw; e.escala(modo, null, 0);
  }
  const salto = (t, a, b) => {   // rápel: dónde va (s) y cuánto se separa de la pared en el salto; los tramos del ciclo, los de tools/modelos/cuerda.py (salto)
    const k = Math.floor(t / RAPEL_T), f = t / RAPEL_T - k, u = sstep(0.38, 0.88, f);
    return { s: Math.max(b, a - (k + u) * SALTO), f, fuera: 0.5 * ESC * Math.sin(Math.PI * clamp((f - 0.38) / 0.5, 0, 1)) };
  };

  // ---- la cuerda: una línea fina (siempre de 1 píxel: también se ve de lejos)
  function hazCuerda(color) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 24), 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, fog: true })); l.frustumCulled = false; l.visible = false; scene.add(l); return l;
  }
  function cuerda(c, lista) {
    const arr = c.geometry.attributes.position.array, n = Math.min(lista.length, 24);
    for (let i = 0; i < n; i++) arr.set([lista[i].x, lista[i].y, lista[i].z], i * 3);
    c.geometry.setDrawRange(0, n); c.geometry.attributes.position.needsUpdate = true; c.visible = n > 1;
  }
  const arnes = (e) => { e.puntos(_arn, _mi, _md); return _arn.clone(); };
  const seguro = (w, s) => { const p = enPared(w, s); return { x: p.x + w.out.x * 0.6, y: p.y, z: p.z + w.out.z * 0.6 }; };
  const seguros = (w, a, b, desde = a) => { const r = []; for (let s = a + 6 * EXAG; s < b - 1; s += 9 * EXAG) if (s > desde) r.push(seguro(w, s)); return r; };

  function anima(v, c, t) {
    const w = v.pared, { T, total } = c.plan; t = ((t + c.desfase * total) % total + total) % total;
    let x = T[0]; for (const y of T) if (t >= y.t0) x = y; else break;
    const u = t - x.t0, A = c.A, B = c.B; let visibles = true;
    switch (x.tipo) {
      case 'lidera': case 'monta': {
        const sA = x.tipo === 'lidera' ? x.a + u * V_TREPA : x.b;
        if (x.tipo === 'lidera') enLaPared(A, w, sA, 'trepar', sA / CICLO_T, 0); else enLaPared(A, w, x.b, 'reunion', null, 1);
        if (x.a < 1) enElSuelo(B, w, w.pie, 'asegurar', -1); else enLaPared(B, w, x.a, 'reunion', null, -1);
        cuerda(c.cuerda, [arnes(B), ...seguros(w, x.a, sA), arnes(A)]);
        break;
      }
      case 'sigue': case 'junta': {
        const sB = x.tipo === 'sigue' ? x.a + u * V_TREPA : x.b;
        enLaPared(A, w, x.b, 'reunion', null, 1);
        if (x.tipo === 'sigue') enLaPared(B, w, sB, 'trepar', sB / CICLO_T + 0.37, 0); else enLaPared(B, w, x.b, 'reunion', null, -1);
        cuerda(c.cuerda, [arnes(A), ...seguros(w, x.a, x.b, sB).reverse(), arnes(B)]);
        break;
      }
      case 'cima':
        enElSuelo(A, w, w.cima, 'idle', 0.8); enElSuelo(B, w, w.cima, 'idle', -0.8);
        cuerda(c.cuerda, [arnes(A), arnes(B)]);
        break;
      case 'rapelA': case 'rapelB': {
        const r = salto(u, x.a, x.b), baja = x.tipo === 'rapelA' ? A : B, espera = x.tipo === 'rapelA' ? B : A;
        enLaPared(baja, w, r.s, 'rapel', r.f, 0, r.fuera);
        const arriba = x.a >= w.L - 0.5, abajo = x.b < 0.5;
        if (x.tipo === 'rapelA') { if (arriba) enElSuelo(espera, w, w.cima, 'idle', -0.8); else enLaPared(espera, w, x.a, 'reunion', null, -1); }
        else if (abajo) enElSuelo(espera, w, w.pie, 'asegurar', 1); else enLaPared(espera, w, x.b, 'reunion', null, 1);
        const ancla = arriba ? { x: w.cima.x, y: w.cima.y + 0.5, z: w.cima.z } : seguro(w, x.a), fin = abajo ? { x: w.pie.x, y: w.pie.y + 0.3, z: w.pie.z } : seguro(w, x.b);
        cuerda(c.cuerda, [ancla, arnes(baja), fin]);
        break;
      }
      case 'recoge': {
        const abajo = x.b < 0.5;
        if (abajo) { enElSuelo(A, w, w.pie, 'asegurar', 1); enElSuelo(B, w, w.pie, 'idle', -1); } else { enLaPared(A, w, x.b, 'reunion', null, 1); enLaPared(B, w, x.b, 'reunion', null, -1); }
        const ancla = x.a >= w.L - 0.5 ? { x: w.cima.x, y: w.cima.y + 0.5, z: w.cima.z } : seguro(w, x.a), k = u / x.dur;   // tiran de la cuerda: el extremo de arriba baja
        const p = enPared(w, x.a - (x.a - x.b) * k);
        cuerda(c.cuerda, k < 0.95 ? [ancla, { x: p.x + w.out.x * 0.6, y: p.y, z: p.z + w.out.z * 0.6 }, arnes(A)] : []);
        break;
      }
      case 'pie':
        enElSuelo(A, w, w.pie, 'idle', 1); enElSuelo(B, w, w.pie, 'idle', -1); cuerda(c.cuerda, []);
        visibles = u < x.dur - 6;   // y se van (para volver a empezar)
        break;
      default:   // fuera: bajan andando por detrás (no se ven)
        visibles = false; cuerda(c.cuerda, []);
    }
    A.group.visible = B.group.visible = visibles; if (!visibles) c.cuerda.visible = false;
  }

  function monta(v) {
    v.cordadas = Array.from({ length: v.cordadas_n }, (_, k) => {
      const ropa = ROPAS[(k + vias.indexOf(v)) % ROPAS.length];
      const mk = (o) => { const e = crearEscalador({ ...o, mochilaTipo: 'pequena', mochilaNo: true }); e.group.scale.setScalar(ESC); e.group.visible = false; scene.add(e.group); return e; };
      return { A: mk(ropa[0]), B: mk(ropa[1]), cuerda: hazCuerda(COLOR_CUERDA[k % COLOR_CUERDA.length]), desfase: (k * 0.47 + vias.indexOf(v) * 0.23) % 1, plan: null };
    });
  }
  function oculta(v) { for (const c of v.cordadas ?? []) { c.A.group.visible = c.B.group.visible = c.cuerda.visible = false; } }

  let reloj = 0;
  return {
    depura: (id) => vias.find((v) => v.id === id),   // pruebas
    get reloj() { return reloj; },
    get vias() { return vias.map((v) => ({ id: v.id, pared: v.pared && { L: v.pared.L, n: v.pared.P.length } })); },
    update(cam, dt) {
      if (reducido || !vias.length) return;
      reloj += Math.min(dt, 0.1);
      for (const v of vias) {
        const d = Math.hypot(v.x - cam.position.x, v.z - cam.position.z);
        if (d > CERCA) { oculta(v); continue; }
        const ahora = performance.now() / 1000;
        if (ahora - v.medida > 5) {   // la pared se mide otra vez cada 5 s (cuando llegan las piezas de relieve fino cambia)
          v.medida = ahora; const w = v.aguja ? paredAguja(v) : paredRelieve(v);
          if (w && (!v.pared || Math.abs(w.L - v.pared.L) > 3 || Math.hypot(w.P[0].x - v.pared.P[0].x, w.P[0].z - v.pared.P[0].z) > 3)) {
            v.pared = w; if (!v.cordadas) monta(v); for (const c of v.cordadas) c.plan = plan(w, v);
          } else if (!w) v.pared = null;
        }
        if (!v.pared || !v.cordadas) { oculta(v); continue; }
        for (const c of v.cordadas) anima(v, c, reloj);
      }
    },
  };
}
