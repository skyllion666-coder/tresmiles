import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { makeGeo, EXAG } from './geo.js?v=5';
import { Terrain, NCALOR } from './terrain.js?v=37';
import { crearVegetacion } from './vegetacion.js?v=10';
import { crearCumbres } from './cumbres.js?v=51';
import { crearAgujas } from './agujas.js?v=2';
import { crearEscalada } from './escalada.js?v=2';
import { crearBanderines, leerHechos, guardarHechos } from './banderines.js?v=5';
import { crearTiempo, tipoTiempo } from './tiempo.js?v=8';
import { HeightStore } from './heights.js?v=4';
import { makeSky, Clouds, HORIZON } from './sky.js?v=5';
import { instalaNiebla } from './niebla.js?v=7';
import { crearLagos, crearAves, crearSonido } from './vida.js?v=24';
import { crearFauna } from './fauna.js?v=16';
import { cargarRuta, crearRuta, COLOR_RUTA } from './ruta.js?v=91';
import { crearPanorama } from './panorama.js?v=38';
import { crearPlano } from './plano.js?v=10';
import { crearUbicacion } from './ubicacion.js?v=36';
import { crearSeguridad } from './seguridad.js?v=32';
import { crearPaquete } from './paquete.js?v=11';
import { datoJson, imgRemota } from './datos.js?v=4';
import { iniciaNovedades } from './novedades.js?v=2';
import { crearSendas } from './sendas.js?v=4';
import { crearAyuda } from './ayuda.js?v=2';
import { crearVivacs } from './vivacs.js?v=2';
import { zonasWebPosible, listaWeb, bajaWeb, abreArchivoWeb, borraWeb, fuenteWeb } from './zonasweb.js?v=4';
import { crearRealidad } from './realidad.js?v=33';
import { crearSelector } from './selector.js?v=34';
import { crearGlaciares, COLOR_EPOCA } from './glaciar.js?v=2';
import { t, EN_INGLES } from './i18n.js?v=70';
import { reglaTexto, reglaCampo } from './i18n_reglas.js?v=4';
import { crearGlosario } from './glosario.js?v=6';
import { crearEnciclopedia } from './enciclopedia.js?v=6';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => new Intl.NumberFormat(document.documentElement.lang === 'en' ? 'en-GB' : 'es-ES', { useGrouping: 'always' }).format(n);   // (lang lo pone js/i18n.js, que carga antes)
const km = (m) => new Intl.NumberFormat(EN_INGLES ? 'en-GB' : 'es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(m / 1000);
const json = (u) => datoJson(u);   // rutas, subidas y fuentes: en la app, de la web si hay conexión (js/datos.js)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const wrapPi = (a) => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } } };
// tamaño de la pantalla guardado (se actualiza al cambiar): leer innerWidth/innerHeight después de tocar la página obliga al navegador a recalcular
//   los estilos al momento; en el bucle de cada fotograma pasaba ~47 veces por fotograma (unos 300 ms por fotograma en un móvil normal: 16-12-2026)
let VW = innerWidth, VH = innerHeight;
addEventListener('resize', () => { VW = innerWidth; VH = innerHeight; });
const isMobile = () => VW <= 760;
const EN_APP = /[?&]app=1\b/.test(location.search);   // dentro de la APK (TresmilesApp); sin HD usa la versión de móvil
// en la app, «Calidad alta» (HD) dibuja y carga como en el ordenador (ortofotos grandes de las zonas, relieve, árboles, rocas, cimas a la vez)
const APK_URL = 'https://github.com/skyllion666-coder/tresmiles/releases/latest/download/tresmiles.apk';   // última versión de la app (Release de GitHub; la web no puede alojar archivos de ese tamaño)
const APK_MIN_URL = 'https://github.com/skyllion666-coder/tresmiles/releases/latest/download/tresmiles-minima.apk';   // versión ligera, sin las ortofotos de detalle de las cumbres
const SIN_APK = EN_APP || /iPhone|iPad|iPod/.test(navigator.userAgent);   // dentro de la app o en iPhone no se ofrece
const CALIDAD_ALTA = EN_APP && (store.get('tresmiles-calidad') === 'alta' || /[?&]calidad=alta\b/.test(location.search));   // ?calidad=alta: para probarla

// colores del cielo, la niebla y la luz ambiente según la luz elegida: amanecer, mediodía y atardecer (cambian con suavidad)
const LOOK = [
  { top: '#3a5a8c', mid: '#bfb2c0', hor: '#f3cfae', fog: '#e4cdbb', hemiC: '#ffe6d2', hemiG: '#6c6a70', hemiK: 0.76, glow: '#ffbb80', glowK: 0.36, nube: '#ffe3d6' },
  { top: '#3a6a9e', mid: '#97b8d2', hor: '#d6dde0', fog: '#d6dde0', hemiC: '#f1eee6', hemiG: '#767060', hemiK: 0.70, glow: '#fff4d6', glowK: 0.12, nube: '#ffffff' },
  { top: '#434a82', mid: '#c49aa0', hor: '#f2b88e', fog: '#e0bba6', hemiC: '#ffd8bf', hemiG: '#6a5f5e', hemiK: 0.74, glow: '#ff9a5c', glowK: 0.42, nube: '#ffd3bc' },
  { top: '#08122a', mid: '#16233f', hor: '#2c3a58', fog: '#26314a', hemiC: '#8ea2c8', hemiG: '#1c2130', hemiK: 0.36, glow: '#a8b8ff', glowK: 0.04, nube: '#5a6680' },   // noche
  { top: '#2c6cb8', mid: '#86b8e0', hor: '#dce8f0', fog: '#dce8f0', hemiC: '#ffffff', hemiG: '#8c877a', hemiK: 0.86, glow: '#ffffff', glowK: 0, nube: '#ffffff' },   // «Claro»: cielo limpio, más luz ambiente (sombras suaves)
].map((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, typeof v === 'string' ? new THREE.Color(v) : v])));
const GRIS = { top: new THREE.Color('#7d8a96'), mid: new THREE.Color('#aab3ba'), hor: new THREE.Color('#c3c8cc'), nube: new THREE.Color('#b4bac0'), c: new THREE.Color() };   // cielo cubierto (tiempo real)
const BRUMA = [{ k: 0.80, t: 0.55 }, { k: 0.10, t: 0 }, { k: 0.42, t: 1 }, { k: 0.25, t: 0 }, { k: 0, t: 0, n: 70000, f: 240000 }];   // n, f: la calima lejana (de dónde a dónde; si no, 24 y 100 km); «Claro», casi nada   // fuerza y tinte cálido de la bruma de valle (js/niebla.js) según la luz
const SUN = [
  { id: 'manana', nombre: 'Mañana', az: 105, el: 20, col: '#ffd7a8', k: 1.0 },
  { id: 'mediodia', nombre: 'Mediodía', az: 180, el: 52, col: '#ffe9c8', k: 1.08 },
  { id: 'tarde', nombre: 'Tarde', az: 252, el: 18, col: '#ffbf86', k: 1.0 },
  { id: 'ahora', nombre: 'Hora real', az: 180, el: 40, col: '#ffe9c8', k: 1.0 },   // el sol donde está ahora mismo en el Pirineo (de noche, luz de luna y estrellas)
  { id: 'claro', nombre: 'Claro', az: 315, el: 45, col: '#fffaf2', k: 1.0 },   // para estudiar el terreno: luz del noroeste como el mapa plano y los mapas de papel, sin nubes, bruma ni tiempo
];

async function boot() {
  const [data, fotos, meta, menores] = await Promise.all([json('data/peaks.json'), json('data/fotos.json'), json('data/terrain/meta.json'), json('data/menores.json').catch(() => ({ zonas: [], picos: [] }))]);
  // picos de 2.000 a 3.000 m (ficha sencilla, sin ruta): se suman a la lista con su zona; el filtro «capa» decide cuáles se ven
  data.picos.push(...menores.picos); data.macizos.push(...menores.zonas); window.Carga?.paso(1);
  Object.assign(fotos, menores.fotos ?? {});   // sus fotos (pequeñas, WebP) vienen en el mismo archivo
  const relieve = new HeightStore(meta, 'data/terrain'); await relieve.init();   // vista general ligera; el detalle se pide por zonas
  $('#load-text').textContent = t('Preparando el mapa…'); window.Carga?.paso(2);

  // — motor —
  const canvas = $('#gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  canvas.addEventListener('webglcontextlost', () => (window.tresmilesDiag ??= []).push({ f: 'contexto WebGL perdido (memoria gráfica)', ok: false }));
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  instalaNiebla();   // niebla de valle (antes de crear ningún material)
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HORIZON, 24000, 100000);
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 60, 260000);
  const sky = makeSky(); scene.add(sky);
  // estrellas de la luz «Hora real» de noche (se apagan con el cielo cubierto); acompañan a la cámara como la cúpula
  const estrellas = (() => {
    const n = 2200, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, y = 0.04 + Math.random() * 0.96, r = Math.sqrt(1 - y * y); p.set([Math.cos(a) * r * 150000, y * 150000, Math.sin(a) * r * 150000], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const o = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    o.renderOrder = -9; o.frustumCulled = false; o.visible = false; return o;
  })();
  scene.add(estrellas);
  renderer.setClearColor(HORIZON);
  const hemi = new THREE.HemisphereLight(0xe6eef6, 0x6d7466, 0.78 * Math.PI);
  const sun = new THREE.DirectionalLight(0xffffff, 0.62 * Math.PI);
  scene.add(hemi, sun);

  const geo = makeGeo(meta, relieve);
  const terrain = new Terrain({ scene, meta, store: relieve, geo, renderer, base: 'data/terrain', movil: EN_APP ? !CALIDAD_ALTA : isMobile() || matchMedia('(pointer: coarse)').matches });
  const glaciares = crearGlaciares({ scene, geo });   // «El glaciar en el tiempo» (más abajo, pintaGlaciar)
  let glaciarSel = null, glaciarAnio = null, glaciarT = null;
  // datos que cambian cada día (nieve, aludes): en la app, los de la web (los de dentro de la APK se quedan viejos): Cloudflare, si no GitHub Pages, y si no (sin cobertura) los de la APK
  const NIEVE_BASES = EN_APP ? ['https://tresmiles.pages.dev/', 'https://skyllion666-coder.github.io/tresmiles/', ''] : [''];
  const nieveSat = { meta: null, img: null, carga: null, on: false };   // «Nieve ahora» (data/nieve): datos del satélite, cargados al abrir una ficha o encender la capa
  const glaciarFecha = Object.assign(document.createElement('div'), { className: 'glaciar-fecha' }); glaciarFecha.setAttribute('aria-hidden', 'true'); document.body.append(glaciarFecha);   // el año en grande sobre el 3D mientras corre ▶
  const banderines = crearBanderines({ scene, geo });
  const veg = crearVegetacion({ scene, geo, meta, terrain, movil: terrain.movil });
  let reajustaRutas = null;   // se define cuando ya existen las rutas (más abajo): una zona puede cargarse antes
  const cumbres = crearCumbres({ scene, geo, terrain, movil: terrain.movil, archivosM: terrain.movil, alCargar: (r) => veg.refrescar(r), alRelieve: (z) => reajustaRutas?.(z), fijo: () => S.active });
  const agujas = crearAgujas({ scene, veg });   // agujas de roca a escala real con modelo 3D (El Puro de Riglos): el relieve no puede dibujarlas
  const escalada = crearEscalada({ scene, geo, agujas });   // cordadas escalando y bajando en rápel en las paredes (Riglos, Vadiello, Ordesa, Rodellar, Alquézar, Olvena…)
  // paquete de zona a máxima calidad (js/paquete.js; de momento con ?paquete=<cumbre>, p. ej. ?paquete=balaitus)
  // — paquetes de zona a máxima calidad (js/paquete.js): en la app, los descargados en «Mis zonas» (window.TresmilesApp) o los que lleve dentro
  //   (data/paquetes/instalados.json, apps de prueba); en la web, solo con ?paquete=<id>. Se activa el de la zona que se mira (a menos de 3 km de su recuadro)
  //   y se quita al alejarse: un paquete a la vez —
  const APP_PAQ = EN_APP ? window.TresmilesApp ?? null : null;
  let paquete = null, paqActivo = null, paqCambiando = false, paqInstalados = [];
  const paqCajas = new Map();   // id -> recuadro (de su index.json)
  const paqWeb = (id) => (!EN_APP && listaWeb()[id] != null ? fuenteWeb(id) : null);
  async function leePaquetes() {
    let l = [];
    const forzado = new URLSearchParams(location.search).get('paquete');
    if (forzado) l = [forzado.replace(/[^a-z0-9-]/g, '')];
    else if (APP_PAQ) { try { l = JSON.parse(APP_PAQ.instalados()); } catch { l = []; } }
    if (!forzado && EN_APP) l = [...new Set([...l, ...(await fetch('data/paquetes/instalados.json').then((r) => (r.ok ? r.json() : [])).catch(() => []))])];
    if (!forzado && !EN_APP && zonasWebPosible()) l = Object.keys(listaWeb());   // en la web: los bajados desde la ficha (js/zonasweb.js)
    for (const id of l) if (!paqCajas.has(id)) {
      const ix = await (paqWeb(id) ? paqWeb(id)('index.json') : fetch(`data/paquetes/${id}/index.json`, { cache: 'no-cache' })).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (ix?.piezas?.length) paqCajas.set(id, ix.caja ?? [Math.min(...ix.piezas.map((q) => q.x0)), Math.min(...ix.piezas.map((q) => q.z0)), Math.max(...ix.piezas.map((q) => q.x0)) + ix.lado, Math.max(...ix.piezas.map((q) => q.z0)) + ix.lado]);
    }
    paqInstalados = l.filter((id) => paqCajas.has(id));
  }
  async function eligePaquete() {
    if (paqCambiando) return;
    const tg = controls.target, lejos = (c) => Math.hypot(Math.max(c[0] - tg.x, 0, tg.x - c[2]), Math.max(c[1] - tg.z, 0, tg.z - c[3]));
    const mejor = paqInstalados.map((id) => ({ id, d: lejos(paqCajas.get(id)) })).filter((o) => o.d < 3000).sort((a, b) => a.d - b.d)[0]?.id ?? null;
    if (mejor === paqActivo && (!mejor || paquete)) return;
    paqCambiando = true;
    try {
      if (paquete) { paquete.quitar(); paquete = null; }
      paqActivo = mejor;
      (window.tresmilesDiag ??= []).push({ paqueteActivo: mejor });
      if (mejor) paquete = await crearPaquete({ scene, geo, terrain, cumbres, veg, base: paqWeb(mejor) ?? `data/paquetes/${mejor}`, movil: terrain.movil, telefono: EN_APP || isMobile() || matchMedia('(pointer: coarse)').matches, alRelieve: (z) => { veg.refrescar(z); reajustaRutas?.(z); lagos?.rehacerZona(z); } });
    } finally { paqCambiando = false; }
  }
  leePaquetes().then(() => setInterval(() => eligePaquete().catch(() => {}), 1500));   // (las primeras vueltas pueden llegar antes de que existan los controles de la cámara)
  const clouds = new Clouds(scene, geo);
  const lagos = await crearLagos({ scene, geo, url: 'data/lagos.json', meta }).catch((e) => { console.warn('lagos', e); return null; });
  window.Carga?.paso(3);
  const sonido = crearSonido();
  const tiempo = crearTiempo({ scene, geo, movil: isMobile(), reducido: reduced, sonido, clima: terrain.clima });   // el tiempo real en la cumbre abierta (lluvia, nieve, tormenta, nubes, niebla, viento)

  // — cumbres activas (dentro del terreno cargado) —
  const params = new URLSearchParams(location.search);
  const activos = params.has('todos') ? data.picos.map((p) => p.id) : [...data.activos, ...menores.picos.map((p) => p.id)];
  if (EN_INGLES) {   // contenido de las fichas en inglés (data/textos_en.json: frase en español → inglés); lo que no esté se queda en español
    const tx = await json('data/textos_en.json').catch(() => ({})), tr = (s) => (typeof s === 'string' && tx[s]) || s;
    for (const p of data.picos) {
      for (const k of ['descripcion', 'ruta', 'curiosidad', 'pie', 'acceso', 'desnivel', 'grado', 'otras', 'epoca', 'situacion', 'cerca']) if (p[k]) {
        const r = tr(p[k]); p[k] = r !== p[k] ? r : ['descripcion', 'ruta'].includes(k) ? reglaTexto(p[k], t) : reglaCampo(k, p[k]);   // traducción guardada o, si no hay, regla de molde fijo (js/i18n_reglas.js)
      }
      if (p.fotoCima?.pie) p.fotoCima.pie = tr(p.fotoCima.pie);
      if (p.info?.texto) { const r = tr(p.info.texto); if (r !== p.info.texto) { p.info.texto = r; p.info.alIngles = true; } }
      if (p.enlace?.texto) p.enlace.texto = reglaCampo('enlace', p.enlace.texto.replace(/^Ver la ruta en Wikiloc: (.*), de ([^,]+)$/, 'See the route on Wikiloc: $1, by $2'));
    }
    window.tresmilesTextos = tx;   // también para los hitos de las rutas
  }
  for (const m of data.macizos) m.nombre = t(m.nombre);   // nombres de macizos y dificultades ya en el idioma de la web (también los usa el selector)
  for (const d of data.dificultades) d.nombre = t(d.nombre);
  const macizoName = Object.fromEntries(data.macizos.map((m) => [m.id, m.nombre]));
  const difName = Object.fromEntries(data.dificultades.map((d) => [d.id, d.nombre]));
  const difN = { moderada: 1, alta: 2, 'muy-alta': 3 };
  // todas las cumbres del proyecto; solo las `activo` tienen ficha, ruta y hitos (el resto sale como «Próximamente»)
  const peaks = data.picos.map((p) => {
    const q = geo.toXZ(p.lon, p.lat);
    return { ...p, q, activo: activos.includes(p.id), inside: geo.dentro(q.x, q.z, 800), w: { x: q.x, y: p.altitud * geo.hs / meta.hscale - 40, z: q.z } };
  }).filter((p) => p.inside).sort((a, b) => b.altitud - a.altitud);
  const byId = Object.fromEntries(peaks.map((p) => [p.id, p]));
  const activas = new Set(peaks.filter((p) => p.activo).map((p) => p.id));
  const bal = peaks.find((p) => p.id === 'balaitus');
  const aves = bal && !reduced ? crearAves({ scene, geo, centro: { x: bal.w.x, z: bal.w.z } }) : null;
  const pDef = byId.perdido || bal;
  const fauna = pDef && !reduced ? crearFauna({ scene, geo, centro: { x: pDef.w.x, z: pDef.w.z }, camera, sol: sun.position, lagos }) : null;

  // recorridos: los datos se leen al arrancar; el dibujo sobre el relieve se crea al abrir el pico, cuando ya hay alturas finas
  const rutas = {}, rutaDatos = {};
  reajustaRutas = (z) => { for (const lista of Object.values(rutas)) for (const r of lista) r.reajusta(z); sendas.reajusta(z); vivacs3d?.reajusta(); };
  // — «Sendas y pistas»: todos los caminos de OpenStreetMap sobre el relieve (js/sendas.js); botón que la pone y la quita —
  const sendas = crearSendas({ scene, geo });
  // — ayuda de manejo y «Acerca de» con pestañas (js/ayuda.js) —
  const ayuda = crearAyuda({ EN_APP, store, dialogo: $('#about'), cuerpo: $('#about-body'), rellenar: () => {
    buildAbout();
    if (EN_APP) $('#about-body').insertAdjacentHTML('beforeend', diagnosticoApp());
    else $('#about-body').insertAdjacentHTML('beforeend', `<p class="ruta-credito" id="about-ver">Web v${esc(String(window.WEB_V || '?'))}</p>`);   // la versión, para saber si ya ha llegado la última
  } });
  { const b = document.createElement('button'); b.type = 'button'; b.className = 'textbtn'; b.id = 'btn-ayuda'; b.setAttribute('aria-label', ayuda.L('Ayuda: cómo se usa', 'Help: how to use it'));
    b.innerHTML = `<span class="ay-q" aria-hidden="true">?</span><span class="ay-q-t">${ayuda.L('Ayuda', 'Help')}</span>`;
    $('header.top').appendChild(b); b.addEventListener('click', () => ayuda.abrir('uso')); }   // arriba a la izquierda, debajo de «Ver introducción»
  let vivacs3d = null;
  // leyenda de las líneas (abajo a la izquierda) y nombre de la otra subida sobre su línea
  const leyenda = document.createElement('div'); leyenda.className = 'leyenda-lineas is-hidden'; leyenda.setAttribute('aria-hidden', 'true'); document.body.appendChild(leyenda);
  leyenda.title = EN_INGLES ? 'What the lines and colours mean' : 'Qué significa cada línea y color'; leyenda.addEventListener('click', () => ayuda.abrir('uso', 'lineas'));
  const etqSub = document.createElement('span'); etqSub.className = 'linea-etq is-hidden'; document.body.appendChild(etqSub);
  let leyendaTxt = '', leyendaT = 0, leyendaHasta = 0; const vEtq = new THREE.Vector3();
  // la leyenda ya no tapa el mapa: sale pegada al botón de sendas (a su izquierda), unos segundos, la primera vez que aparece cada tipo de línea, al encender las sendas
  // o al tocar la «i» del botón; luego se esconde sola
  function muestraLeyenda(ms = 6000) {
    const r = $('#btn-sendas')?.getBoundingClientRect();
    const libre = r && r.width && (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('#btn-sendas'));   // con la ficha abierta el botón queda tapado
    leyenda.style.left = 'auto'; leyenda.classList.remove('al-lado');
    if (libre) { leyenda.style.right = `${Math.round(innerWidth - r.left + 10)}px`; leyenda.style.top = `${Math.round(r.top)}px`; }
    else { leyenda.style.right = '12px'; leyenda.style.top = `${Math.round(Math.min(innerHeight * 0.3, 190))}px`; }
    leyendaHasta = performance.now() + ms; leyendaT = 0;
  }
  const leyendaVista = (() => { try { return new Set(JSON.parse(store.get('tresmiles-ley-vista') || '[]')); } catch { return new Set(); } })();
  function leyendaLineas() {
    const conRuta = S.mode === 'explore' && Object.values(rutas).some((l) => l.some((r) => r.visible)), et = subidaMesh?.userData.etq;
    if (et) {
      vEtq.set(et.x, geo.heightAt(et.x, et.z) + 30, et.z).project(camera);
      const ok = vEtq.z < 1 && Math.abs(vEtq.x) < 0.95 && Math.abs(vEtq.y) < 0.95;
      etqSub.classList.toggle('is-hidden', !ok);
      if (ok) { etqSub.textContent = et.texto; etqSub.style.setProperty('--c', et.color); etqSub.style.transform = `translate3d(${((vEtq.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-vEtq.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px, 0)`; }
    } else etqSub.classList.add('is-hidden');
    const now = performance.now(); if (now - leyendaT < 300) return; leyendaT = now;
    const L = ayuda.L, exp = S.mode === 'explore', verde = calor.on ? ' l-verde' : '';
    const txt = (conRuta ? `<span><i class="l-sub${verde}"></i>${t('subida')}</span><span><i class="l-baj${verde}"></i>${t('bajada')}</span>` : '') + (et ? `<span><i class="l-otra" style="--c:${et.color}"></i>${esc(et.texto)}</span>` : '')
      + (exp && sendas.activa ? `<span><b><i class="l-senda"></i>${L('senda', 'path')}</b><b><i class="l-pista"></i>${L('pista', 'track')}</b><b><i class="l-ferrata"></i>${L('ferrata', 'via ferrata')}</b></span>` : '')
      + (exp && calor.on ? `<span><i class="l-calor"></i>${L('pocas → muchas personas', 'few → many people')}</span>` : '')
      + (exp && nieveSat.on ? `<span><i class="l-nieve"></i>${L('nieve (satélite)', 'snow (satellite)')}</span>` : '');
    if (txt !== leyendaTxt) {
      leyendaTxt = txt; leyenda.innerHTML = txt;
      const nuevos = ['l-sub', 'l-senda', 'l-calor', 'l-nieve', 'l-otra'].filter((k) => txt.includes(k) && !leyendaVista.has(k));
      if (nuevos.length) { nuevos.forEach((k) => leyendaVista.add(k)); store.set('tresmiles-ley-vista', JSON.stringify([...leyendaVista])); muestraLeyenda(7000); }
    }
    leyenda.classList.toggle('is-hidden', !txt || now > leyendaHasta);
  }
  {
    const b = $('#btn-sendas');
    const pon = (v) => { sendas.poner(v); b.setAttribute('aria-pressed', v); store.set('tresmiles-sendas', v ? '1' : '0'); };
    b.insertAdjacentHTML('beforeend', `<span class="tool-i" role="button" tabindex="0" aria-label="${EN_INGLES ? 'What the lines mean' : 'Qué significa cada línea'}" hidden>i</span>`);
    const bi = b.querySelector('.tool-i'); bi.addEventListener('click', (e) => { e.stopPropagation(); muestraLeyenda(8000); });
    b.addEventListener('click', () => { sonido.fx('toque'); pon(!sendas.activa); bi.hidden = !sendas.activa; if (sendas.activa) { muestraLeyenda(6000); ayuda.primeraVez('sendas'); } b.classList.add('show-tip'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show-tip'), 1600); });
    if (store.get('tresmiles-sendas') === '1') { pon(true); bi.hidden = false; }
  }
  const leeRutas = async (p) => { for (const rid of p.rutas ?? []) {
    try {
      const ruta = await cargarRuta(rid);
      if ((!ruta.fuenteUrl && !ruta.propia) || !ruta.autor) {   // propia: track del autor de la web (no está en Wikiloc)
        console.warn(`Ruta ${rid} sin autor o sin enlace a su ficha: no se muestra`); continue; }
      (rutaDatos[p.id] ??= []).push(ruta);
    } catch { /* sin ruta en esta copia */ }
  } };
  for (const p of peaks) if (p.activo && !p.menor) await leeRutas(p);   // las de las cumbres menores (trazadas con OSM) se leen al abrirlas
  const rutasDe = (id) => rutas[id] ?? [];
  fauna?.setAmenazas(() => { const out = []; if (S.active) for (const r of rutasDe(S.active)) if (r.visible) { const ps = r.posiciones(); for (const q of ps.equipo) out.push(q); out.push(ps.solo); } return out; });   // los rebecos se alejan de los montañeros
  let rutaOn = true;

  // etiquetas de ibones (solo con la cámara cerca)
  const lagoEls = [];
  const añadirLagos = (nuevos) => { for (const l of nuevos) { const el = document.createElement('span'); el.className = 'lago is-hidden'; el.textContent = l.nombre; $('#pins').appendChild(el); lagoEls.push({ l, el }); } };
  // etiquetas de pueblos y aldeas (OpenStreetMap): los grandes se ven de más lejos, las aldeas solo de cerca
  const puebloEls = [], pueblosLista = [];
  json('data/pueblos.json').then((lista) => {
    pueblosLista.push(...lista);
    for (const [nombre, lon, lat, tipo, pob] of lista) {
      const q = geo.toXZ(lon, lat);
      if (!geo.dentro(q.x, q.z)) continue;
      const grande = tipo === 'village' && pob >= 500, el = document.createElement('span');
      el.className = `pueblo ${grande ? 'pueblo-grande' : tipo === 'hamlet' ? 'pueblo-aldea' : ''} is-hidden`; el.textContent = nombre; $('#pins').appendChild(el);
      puebloEls.push({ x: q.x, z: q.z, lim: grande ? 42000 : tipo === 'hamlet' ? 9000 : 22000, el });
    }
  }).catch(() => {});
  let lugaresLista = [];
  // nombres de barrancos, gargantas y otros lugares conocidos (data/lugares.json, sin ficha; hoy solo la Sierra de Guara): se ven de cerca
  json('data/lugares.json').then((lista) => {
    lugaresLista = lista;
    for (const [nombre, lon, lat] of lista) {
      const q = geo.toXZ(lon, lat);
      if (!geo.dentro(q.x, q.z)) continue;
      const el = document.createElement('span'); el.className = 'pueblo pueblo-lugar is-hidden'; el.textContent = nombre; $('#pins').appendChild(el);
      puebloEls.push({ x: q.x, z: q.z, lim: 11000, el });
    }
  }).catch(() => {});
  // al llegar las alturas de un bloque se dibujan sus ibones y se afina la posición de sus cumbres
  relieve.onLevel((i, j, nivel) => {
    if (nivel > 2) return;
    if (lagos) añadirLagos(lagos.construirBloque(i, j));
    const CH = meta.chunk;
    for (const p of peaks) {
      const pi = Math.min(meta.nci - 1, Math.floor((p.q.x + geo.ox) / geo.dx / CH)), pj = Math.min(meta.ncj - 1, Math.floor((p.q.z + geo.oz) / geo.dz / CH));
      if (pi === i && pj === j) p.w = geo.summitNear(p.q.x, p.q.z, nivel === 1 ? 90 : 160);
    }
  });

  // — controles —
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.09, screenSpacePanning: false, zoomToCursor: true, minDistance: 500, maxDistance: 90000, maxPolarAngle: 1.4, rotateSpeed: 0.6, zoomSpeed: 0.9, enabled: false });
  controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
  // con el dedo (móvil/tableta) el mapa se movía demasiado deprisa: arrastre, giro y zoom algo más lentos para poder afinar
  const TACTIL = matchMedia('(pointer: coarse)').matches;
  const VEL = TACTIL ? { pan: 0.65, rot: 0.42, zoom: 0.65 } : { pan: 1, rot: 0.6, zoom: 0.9 };
  if (TACTIL) Object.assign(controls, { panSpeed: VEL.pan, rotateSpeed: VEL.rot, zoomSpeed: VEL.zoom, dampingFactor: 0.14 });   // algo menos de inercia con el dedo: el mapa se para antes al soltar
  // cerca del suelo todo va más despacio: la velocidad de arrastre, giro y zoom baja con la altura de la cámara sobre el relieve
  // (a 3 km o más, la de siempre; a 300 m, alrededor de un tercio), con un cambio suave para que no dé saltos
  let kVel = 1;
  function ajustaVelocidad(dt) {
    const h = camera.position.y - geo.heightAt(camera.position.x, camera.position.z), dT = camera.position.distanceTo(controls.target);
    const obj = clamp(Math.min(h, dT) / 3000, 0.3, 1);
    kVel += (obj - kVel) * Math.min(1, dt * 4);
    controls.panSpeed = VEL.pan * kVel; controls.rotateSpeed = VEL.rot * (0.45 + 0.55 * kVel); controls.zoomSpeed = VEL.zoom * (0.6 + 0.4 * kVel);
  }
  controls.addEventListener('start', () => { callaHasta = 0; });   // el usuario mueve el mapa: ya pueden salir los nombres cercanos que quepan

  const S = { mode: 'intro', active: null, flight: null, shift: { x: 0, y: 0 }, shiftTo: { x: 0, y: 0 }, sun: 0, look: { to: LOOK[0], hemiK: 0.74, glowK: 1, ini: false }, bruma: { k: 0.8, t: 0.55, n: 24000, f: 100000, to: BRUMA[0] }, plegada: false, sheetH: null, vuelo: null, hovered: null, filters: { macizo: new Set(), dif: new Set(), alt: 3000, hecho: null }, capa: ['tres', 'menos', 'todos'].includes(store.get('capa')) ? store.get('capa') : 'tres' };
  // capa: qué cumbres se ven en el mapa y en los selectores (tresmiles, las de menos de 3.000 o todas)
  const enCapa = (p) => S.capa === 'todos' || (S.capa === 'menos') === !!p.menor;

  // — estados de cámara —
  const hq = geo.toXZ(-0.05, 42.79);
  const HOME = { t: new THREE.Vector3(hq.x, 1400, hq.z), theta: 0.1, phi: 0.66, r: 70000 };
  const camState = () => {
    const o = camera.position.clone().sub(controls.target); const r = o.length();
    return { t: controls.target.clone(), r, phi: Math.acos(clamp(o.y / r, -1, 1)), theta: Math.atan2(o.x, o.z) };
  };
  const applyState = (s) => {
    const sp = Math.sin(s.phi);
    camera.position.set(s.t.x + s.r * sp * Math.sin(s.theta), s.t.y + s.r * Math.cos(s.phi), s.t.z + s.r * sp * Math.cos(s.theta));
    const g = geo.heightAt(camera.position.x, camera.position.z) + (S.detalle ? 22 : 140);
    if (camera.position.y < g) camera.position.y = g;
    controls.target.copy(s.t); camera.lookAt(s.t);
  };
  const peakState = (p, plegada = S.plegada) => {
    const R = rutaOn ? rutasDe(p.id)[0] : null;
    if (R) {
      // con ruta: se encuadra todo el recorrido, no solo la cumbre
      const x = lerp(p.w.x, R.centro.x, 0.6), z = lerp(p.w.z, R.centro.z, 0.6);
      return { t: new THREE.Vector3(x, p.w.y - 900, z), theta: p.vista?.theta ?? -0.42, phi: 0.95, r: clamp(R.extension * (isMobile() ? (plegada ? 1.9 : 3.2) : plegada ? 1.15 : 1.5), 4300, 18000) };
    }
    return { t: new THREE.Vector3(p.w.x, p.w.y - 60, p.w.z), theta: p.vista?.theta ?? -0.42, phi: p.vista?.phi ?? 1.17, r: p.vista?.r ?? 4300 };
  };
  const sheetH = () => S.sheetH ?? Math.min(innerHeight * 0.66, 620);
  const viewShift = () => (isMobile() ? { x: 0, y: S.plegada ? 30 : sheetH() / 2 } : { x: S.plegada ? 0 : Math.min(460, innerWidth) / 2, y: 0 });

  function flyTo(state, { dur, shift = { x: 0, y: 0 }, instant = false } = {}) {
    S.shiftTo = shift;
    controls.enabled = false;
    if (instant || reduced) { applyState(state); S.shift = { ...shift }; S.flight = null; finishFlight(); return Promise.resolve(); }
    const a = camState();
    const hd = Math.hypot(a.t.x - state.t.x, a.t.z - state.t.z);
    const d = dur ?? clamp(1.6 + hd / 9000 + Math.abs(Math.log(a.r / state.r)) * 0.5, 1.8, 4.6);
    return new Promise((res) => { S.flight = { a, b: state, k: 0, d, arc: Math.min(0.7, hd / 32000), done: res }; });
  }
  function finishFlight() {
    if (S.mode !== 'intro') { controls.enabled = true; controls.update(); }
  }
  function tickFlight(dt) {
    const F = S.flight; F.k = Math.min(1, F.k + dt / F.d);
    const e = ease(F.k), { a, b } = F;
    const r = Math.exp(lerp(Math.log(a.r), Math.log(b.r), e)) * (1 + F.arc * Math.sin(Math.PI * e));
    applyState({ t: a.t.clone().lerp(b.t, e), theta: a.theta + wrapPi(b.theta - a.theta) * e, phi: lerp(a.phi, b.phi, e), r });
    if (F.k >= 1) { S.flight = null; finishFlight(); F.done(); }
  }

  // — marcadores —
  const pinsEl = $('#pins');
  const pinEls = new Map();
  for (const p of peaks) {
    const b = document.createElement('button');
    b.className = `pin is-hidden${p.activo ? '' : ' pin-prox'}${p.clase && p.clase !== 'principal' ? ' pin-sec' : ''}${p.menor ? ' pin-menor' : ''}`; b.type = 'button'; b.dataset.id = p.id;
    b.setAttribute('aria-label', t(p.activo ? '{n}, {a} metros. Abrir ficha' : '{n}, {a} metros. Próximamente', { n: p.nombre, a: fmt(p.altitud) }));
    b.innerHTML = `<span class="pin-label">${esc(p.nombre)}<i>${fmt(p.altitud)} m${p.activo ? '' : ' · Próximamente'}</i></span><span class="pin-stem" aria-hidden="true"></span>`;
    b.addEventListener('click', () => (p.activo ? openPeak(p.id) : verPrevia(p)));
    if (p.foto && !p.menor) b.dataset.mini = `img/mini/${p.id}.webp?f=${p.foto}`;   // miniatura de la ficha dentro del círculo (se carga al acercarse)
    pinsEl.appendChild(b); pinEls.set(p.id, b);
  }
  const tmp = new THREE.Vector3();

  // — tocar cualquier punto del mapa: dice el pico con nombre más cercano (OpenStreetMap, se descarga la primera vez) —
  let picosOSM = null, picoSel = null, picoTimer = 0;
  const picoEl = document.createElement('div'); picoEl.className = 'pico-osm is-hidden'; picoEl.hidden = true; $('#pins').appendChild(picoEl);
  const cargaPicos = () => (picosOSM ??= json('data/picos_osm.json').then((l) => l.map(([nombre, lon, lat, ele]) => ({ nombre, ele, ...geo.toXZ(lon, lat) }))).catch(() => []));
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function puntoDelRelieve(cx, cy) {
    ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, d = ray.ray.direction; let t = 0, prev = 0;
    for (let i = 0; i < 2600; i++) {
      t += Math.max(30, t * 0.012);
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (!geo.dentro(x, z)) return null;
      if (y < geo.heightAt(x, z)) { let a = prev, b = t; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (o.y + d.y * m < geo.heightAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return { x: o.x + d.x * b, z: o.z + d.z * b }; }
      prev = t;
    }
    return null;
  }
  const calor = { leer: async () => null, on: false };   // capa «Por dónde pasa la gente» (se rellena más abajo): trazas y tipo de vía en un punto
  // con estos datos no se puede saber cuántas personas son (los puntos de las trazas privadas llegan sueltos): se dice el nivel y, en pequeño, las cifras reales
  const NIVEL_CALOR = ['Muy poco frecuentado: una o dos trazas, puede ser alguien que se perdió', 'Poco frecuentado', 'Frecuentado', 'Paso muy frecuentado'];
  const textoCalor = (c) => !c ? '' : `<b>${t(NIVEL_CALOR[c.nivel])}${c.via ? ` · ${t(c.via)}` : ''}</b><small class="pico-calor">${t('{t} trazas completas y {p} puntos sueltos (GPS de OpenStreetMap)', { t: fmt(c.trazas), p: fmt(c.puntos) })}</small>`;
  async function nombrePico(cx, cy) {
    const pt = puntoDelRelieve(cx, cy); if (!pt) return;
    const cal = await calor.leer(pt.x, pt.z);
    if (cal) {   // con la capa encendida, el toque sobre un camino dice cuánta gente pasa (en el punto tocado, no en el pico)
      clearTimeout(picoTimer); picoSel = { x: pt.x, y: geo.heightAt(pt.x, pt.z), z: pt.z };
      picoEl.innerHTML = textoCalor(cal); picoEl.hidden = false; picoEl.classList.remove('is-hidden');
      picoTimer = setTimeout(() => { picoSel = null; picoEl.hidden = true; }, 7000); return;
    }
    const lista = await cargaPicos(); if (!lista.length) return;
    const dist = Math.hypot(pt.x - camera.position.x, pt.z - camera.position.z);
    const radio = clamp(dist * 0.05, 500, 1800);   // cuanto más lejos está la cámara, más margen al tocar
    let mejor = null, md = 1e18;
    for (const p of lista) { const d = Math.hypot(p.x - pt.x, p.z - pt.z) - (p.ele ? (p.ele - 2000) / 40 : 0); if (d < md && Math.hypot(p.x - pt.x, p.z - pt.z) < radio) { md = d; mejor = p; } }
    clearTimeout(picoTimer);
    if (!mejor) { picoSel = null; picoEl.hidden = true; return; }
    const y = geo.heightAt(mejor.x, mejor.z);
    picoSel = { x: mejor.x, y, z: mejor.z };
    picoEl.innerHTML = `<b>${esc(mejor.nombre)}</b><i>${mejor.ele ? `${fmt(mejor.ele)} m` : t('altitud sin datos')}</i>`;
    picoEl.hidden = false; picoEl.classList.remove('is-hidden');
    picoTimer = setTimeout(() => { picoSel = null; picoEl.hidden = true; }, 7000);
  }
  let toque = null;
  canvas.addEventListener('pointerdown', (e) => { toque = { x: e.clientX, y: e.clientY, t: performance.now() }; if (picoSel) { picoSel = null; picoEl.hidden = true; } });
  canvas.addEventListener('pointerup', (e) => {
    if (!toque || S.mode !== 'explore' || S.vuelo || S.flight) { toque = null; return; }
    const mov = Math.hypot(e.clientX - toque.x, e.clientY - toque.y), dur = performance.now() - toque.t; toque = null;
    if (mov < 7 && dur < 450) nombrePico(e.clientX, e.clientY);
  });
  function occluded(pt) {
    const c = camera.position;
    for (let i = 1; i <= 26; i++) {
      const t = i / 27;
      const x = lerp(c.x, pt.x, t), y = lerp(c.y, pt.y, t), z = lerp(c.z, pt.z, t);
      if (geo.heightAt(x, z) > y + 14) return true;
    }
    return false;
  }
  let cimaCerca = null;   // cumbre con detalle propio a menos de 450 m de la cámara: su marcador se eleva y se aclara para dejar ver la cima
  function updatePins() {
    const W = VW, H = VH; const cimaPrev = cimaCerca; cimaCerca = null;
    obstaculos.length = 0; pinAct = null; candPicos.length = 0;
    if (picoSel) {   // pico que se ha tocado en el mapa
      tmp.set(picoSel.x, picoSel.y + 10, picoSel.z); tmp.project(camera);
      const ok = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
      picoEl.classList.toggle('is-hidden', !ok);
      if (ok) picoEl.style.transform = `translate3d(${((tmp.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-tmp.y * 0.5 + 0.5) * H).toFixed(1)}px, 0)`;
    }
    for (const p of peaks) {
      const el = pinEls.get(p.id);
      tmp.set(p.w.x, p.w.y + 25, p.w.z);
      const dist = camera.position.distanceTo(tmp);
      // fuera de la capa elegida no se ven; las de menos de 3.000 solo de cerca (para no llenar el mapa de puntos)
      if (S.active !== p.id && (!enCapa(p) || (p.menor && dist > 22000))) { if (!el._fuera) { el._fuera = true; el.classList.add('is-hidden'); el.classList.remove('show-label'); el._lv = false; } continue; }
      el._fuera = false;
      const wp = p._wDet || p.w;   // con detalle de cima cerca, el punto es el máximo real de la pieza fina (el del relieve general queda en la ladera)
      tmp.set(wp.x, wp.y + 3, wp.z); tmp.project(camera);   // punto de la cumbre; el círculo se dibuja LIFT píxeles más arriba, unido por un hilo fino
      // con la cámara pegada a una cima con detalle, los marcadores de las demás cumbres (flotan sobre el relieve) se ocultan: parecían delante de la cima
      const show = !(cimaPrev && p.w !== cimaPrev) && S.mode === 'explore' && tmp.z < 1 && Math.abs(tmp.x) < 1.08 && Math.abs(tmp.y) < 1.08 && !occluded({ x: p.w.x, y: p.w.y + 25, z: p.w.z });
      el.classList.toggle('is-hidden', !show);
      if (!show) continue;
      const det = dist < 450 && cumbres.detalle.includes(p.id);
      // de cerca, el punto va al ancla de la cima (el vértice o la torre del modelo de Blender; sin modelo, el máximo del relieve fino) y su altura se lee cada vez:
      // si luego se carga un relieve más fino (paquete de zona, HD), el punto no se queda flotando en el aire (desde abajo parecía señalar la cresta de detrás)
      if (det) { cimaCerca = p.w; if (!p._wDet) { const fi = cumbres.ficha()?.[p.id], e = fi?.elementos?.find((x) => x.ancla) ?? fi?.elementos?.[0] ?? fi?.ancla; p._wDet = e ? { x: e.x, y: 0, z: e.z } : geo.summitNear(p.w.x, p.w.z, 70); } p._wDet.y = geo.heightAt(p._wDet.x, p._wDet.z); } else if (p._wDet && dist > 600) p._wDet = null;
      if (dist < 3000) p.w.y = geo.heightAt(p.w.x, p.w.z);   // lo mismo con el punto de siempre al acercarse
      // el círculo se eleva poco a poco al acercarse (de 34/38 px a 2.250 u hasta el máximo a 450 u): con la cámara cerca deja ver la cima, y de lejos no se pega al relieve
      const base = isMobile() ? 38 : 34, tope = cumbres.ficha()?.[p.id] ? (isMobile() ? 160 : 140) : (isMobile() ? 76 : 66);
      const otra = !!S.active && S.active !== p.id;   // con una cumbre abierta, solo ella sube del todo: las demás se quedan a ras para no llenar el cielo de globos
      let LIFT = p.menor ? 0 : otra ? base : det ? tope : base + (tope - base) * Math.pow(1 - Math.min(1, Math.max(0, (dist - 450) / 1800)), 2);
      if (!p.menor) {   // y sin meterse bajo el título: si el círculo cae sobre la cabecera, sube solo hasta donde cabe
        const cab = uiRects.find((u) => u.cab && u.w > 120), pyPunto = (-tmp.y * 0.5 + 0.5) * H, pxPunto = (tmp.x * 0.5 + 0.5) * W;
        if (cab && pxPunto > cab.x - 24 && pxPunto < cab.x + cab.w + 24) LIFT = Math.max(base, Math.min(LIFT, pyPunto - (cab.y + cab.h + 26)));
      }
      // ruta absoluta: la variable CSS se resuelve desde css/
      if (el.dataset.mini && dist < 38000) { el.style.setProperty('--foto', `url("${new URL(el.dataset.mini, location.href).href}")`); el.classList.add('con-foto'); delete el.dataset.mini; }
      el.classList.toggle('pin-alto', det); el.classList.toggle('pin-muycerca', det && dist < 230); el.classList.toggle('pin-pegado', det && dist < 150);   // pegado a la cima: el marcador casi desaparece para no tapar la cruz o el pilar
      if (!p.menor && Math.abs((el._lift || 0) - LIFT) > 1) { el._lift = LIFT; el.style.setProperty('--lift', LIFT.toFixed(1) + 'px'); }   // el hilo mide lo mismo que la elevación
      el.style.transform = `translate3d(${((tmp.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-tmp.y * 0.5 + 0.5) * H - LIFT).toFixed(1)}px, 0)`;
      { const px = (tmp.x * 0.5 + 0.5) * W, py = (-tmp.y * 0.5 + 0.5) * H - LIFT;
        const lb = el.firstElementChild, act = S.active === p.id;
        if (act) pinAct = { el, lb, px, py, id: p.id };   // su marcador y su etiqueta se colocan después (colocaEtiquetaActiva)
        else {
          const obs = { x: px - 22, y: py - 22, w: 44, h: 44 }; obstaculos.push(obs);
          if (el._cl) { lb.style.cssText = ''; el._cl = false; }   // deja de ser la cumbre abierta: etiqueta a su sitio de siempre
          if (lb && p.activo && (!p.menor || dist < 5000)) candPicos.push({ el, lb, px, py, dist, obs, menor: p.menor });   // su nombre solo sale si hay hueco (etiquetasPicos)
        } }
      if (S.active === p.id) { el.classList.remove('pin-agr'); el._agr = false; }
      el.classList.toggle('is-active', S.active === p.id);
      el.classList.toggle('is-other', !!S.active && S.active !== p.id && p.activo);
      el.classList.toggle('show-label', S.active === p.id || (!S.active && !!el._lv));   // los demás nombres los decide etiquetasPicos
      el.classList.toggle('is-dim', !passes(p));
      { const k = S.active === p.id ? 1 : Math.min(1, Math.max(0.72, 1.25 - dist / 36000)); if (Math.abs((el._k ?? 1) - k) > 0.02) { el._k = k; el.style.setProperty('--k', k.toFixed(2)); } }   // el círculo se hace algo más pequeño cuanto más lejos está la cámara
    }
  }

  // círculos amontonados: de cada grupo a menos de ~22 px (30 para volver a mostrarlo, sin parpadeos) solo se queda el más cercano a la cámara; la cumbre abierta siempre se queda
  function agrupaPines() {
    const keep = pinAct ? [{ px: pinAct.px, py: pinAct.py }] : [];
    for (const c of candPicos.filter((q) => !q.menor).sort((a, b) => a.dist - b.dist)) {
      const r = c.el._agr ? 30 : 22, choca = keep.some((k) => Math.hypot(k.px - c.px, k.py - c.py) < r);
      if (choca !== !!c.el._agr) { c.el._agr = choca; c.el.classList.toggle('pin-agr', choca); }
      if (!choca) keep.push(c);
    }
    // con una cumbre abierta solo las 6 más cercanas se ven con normalidad; el resto, tenues
    const otras = candPicos.filter((q) => !q.menor && !q.el._agr).sort((a, b) => a.dist - b.dist);
    otras.forEach((c, k) => { const t = !!S.active && k >= 6; if (t !== !!c.el._ten) { c.el._ten = t; c.el.classList.toggle('pin-tenue', t); } });
  }

  // — etiqueta de la cumbre abierta: va al lado del marcador (derecha, izquierda, debajo o encima), en un hueco libre —
  const candPicos = []; let callaHasta = 0;
  let pinAct = null; const labAct = { id: null, lado: null, cnt: 0, x: 0, y: 0 };
  // — nombres de las demás cumbres: ocultos por defecto; solo salen unos pocos, cerca de la cámara y si caben sin pisar nada —
  function etiquetasPicos() {
    const W = VW, H = VH;
    const hay = !S.active && S.mode === 'explore' && !S.vuelo && performance.now() > callaHasta;   // al cerrar la ficha, el terreno queda despejado hasta que el usuario lo mueva
    const LIM = 7000, MAX = isMobile() ? 2 : 4;
    let n = 0;
    const lista = hay ? candPicos.filter((c) => c.dist < LIM).sort((a, b) => (a.menor ? 1 : 0) - (b.menor ? 1 : 0) || a.dist - b.dist) : [];
    for (const c of candPicos) if (!lista.includes(c)) { c.el._lv = false; c.el._n = 0; c.el.classList.remove('show-label'); }
    for (const c of lista) {
      const el = c.el;
      if (el._lk !== 'n' || el._lwW !== W) { el._lk = 'n'; el._lwW = W; el._lw = c.lb.offsetWidth; el._lh = c.lb.offsetHeight; }
      const b = { x: c.px - el._lw / 2, y: c.py + 21, w: el._lw, h: el._lh };
      let cabe = n < MAX && b.x > 6 && b.x + b.w < W - 6 && b.y > 6 && b.y + b.h < H - 6;
      if (cabe) for (const u of uiRects) if (hayChoque(b, u, 6)) { cabe = false; break; }
      if (cabe) for (const q of obstaculos) if (q !== c.obs && hayChoque(b, q, 3)) { cabe = false; break; }
      if (!!el._lv !== cabe) { el._n = (el._n || 0) + 1; if (el._n > (cabe ? 10 : 3)) { el._lv = cabe; el._n = 0; } } else el._n = 0;   // sin parpadeos: salir pide 10 fotogramas seguidos con hueco; ocultarse, solo 3 (nunca se queda pisando a otra)
      el.classList.toggle('show-label', !!el._lv);
      if (el._lv) { n++; obstaculos.push(b); }
    }
  }
  const rutaPts = new WeakMap();
  const puntosRuta = (r) => { let a = rutaPts.get(r); if (!a) { a = []; const n = Math.min(160, Math.max(40, Math.round(r.ruta.distancia / 120))); for (let i = 0; i <= n; i++) a.push(r.en(r.ruta.distancia * i / n).pos); rutaPts.set(r, a); } return a; };
  const rtmp = new THREE.Vector3();
  function colocaEtiquetaActiva(dt) {
    const P = pinAct; if (!P || !P.lb) return;
    const W = VW, H = VH, { el, lb, px, py } = P;
    const clave = P.id + '|' + W;
    if (el._lc !== clave) { el._lc = clave; lb.style.cssText = ''; el._lw = lb.offsetWidth; el._lh = lb.offsetHeight; }   // medida con su estilo de cumbre abierta
    const w = el._lw, h = el._lh, gap = 26;
    // recorrido dibujado, en pantalla (segmentos sueltos)
    const seg = [];
    for (const r of rutasDe(P.id)) if (r.visible) {
      let prev = null;
      for (const q of puntosRuta(r)) { rtmp.copy(q).project(camera); const cur = rtmp.z < 1 ? { x: (rtmp.x * 0.5 + 0.5) * W, y: (-rtmp.y * 0.5 + 0.5) * H } : null; if (prev && cur) seg.push([prev, cur]); prev = cur; }
    }
    const cajas = {
      derecha: { x: px + gap, y: py - h / 2 }, izquierda: { x: px - gap - w, y: py - h / 2 },
      debajo: { x: px - w / 2, y: py + gap }, encima: { x: px - w / 2, y: py - gap - h },
      encimaDer: { x: px + 16, y: py - gap - h }, encimaIzq: { x: px - 16 - w, y: py - gap - h },
      debajoDer: { x: px + 16, y: py + gap }, debajoIzq: { x: px - 16 - w, y: py + gap },
    };
    const orden = (px < W / 2 ? ['derecha', 'izquierda'] : ['izquierda', 'derecha']).concat(['encima', 'debajo'], px < W / 2 ? ['encimaDer', 'debajoDer', 'encimaIzq', 'debajoIzq'] : ['encimaIzq', 'debajoIzq', 'encimaDer', 'debajoDer']);
    const roce = (b) => {   // 0 = hueco libre
      let n = 0;
      if (b.x < 6 || b.x + w > W - 6 || b.y < 6 || b.y + h > H - 6) n += 12;   // el texto entero siempre dentro de la pantalla
      const bb = { x: b.x, y: b.y, w, h };
      for (const u of uiRects) if (hayChoque(bb, u, 6)) n += u.cab ? 30 : 6;   // el título pesa mucho más: la etiqueta no se pone encima de «Tresmiles»
      for (const q of obstaculos) if (hayChoque(bb, q, 3)) n += 2;
      for (const [a, c] of seg) {   // ¿cruza la ruta naranja?
        const L = Math.hypot(c.x - a.x, c.y - a.y), k = Math.max(1, Math.ceil(L / 10));
        for (let i = 0; i <= k; i++) { const x = a.x + (c.x - a.x) * i / k, y = a.y + (c.y - a.y) * i / k; if (x > b.x - 4 && x < b.x + w + 4 && y > b.y - 4 && y < b.y + h + 4) { n += 1; break; } }
      }
      return n;
    };
    let mejor = null, mn = 1e9;
    const pun = {}; for (const lado of orden) { pun[lado] = roce(cajas[lado]); if (pun[lado] < mn) { mn = pun[lado]; mejor = lado; } }
    if (labAct.id !== P.id) { labAct.id = P.id; labAct.lado = mejor; labAct.cnt = 0; labAct.x = null; }
    else if (pun[labAct.lado] > 0 && mejor !== labAct.lado && pun[mejor] < pun[labAct.lado]) { if (++labAct.cnt > 12) { labAct.lado = mejor; labAct.cnt = 0; } }   // solo cambia de lado si el actual lleva un rato molestando
    else labAct.cnt = 0;
    const b = cajas[labAct.lado];
    const mitad = el.offsetWidth / 2;   // la caja del marcador mide 30 o 44 px según el puntero
    const tx = b.x - (px - mitad), ty = b.y - (py - mitad);
    if (labAct.x == null) { labAct.x = tx; labAct.y = ty; }
    else { const k = 1 - Math.exp(-Math.min(dt, 0.05) * 10); labAct.x += (tx - labAct.x) * k; labAct.y += (ty - labAct.y) * k; }
    lb.style.left = '0'; lb.style.top = '0'; lb.style.transform = `translate3d(${labAct.x.toFixed(1)}px, ${labAct.y.toFixed(1)}px, 0)`;
    el._cl = true;
    obstaculos.push({ x: px - 22, y: py - 22, w: 44, h: 44 }, { x: px - mitad + labAct.x, y: py - mitad + labAct.y, w, h });   // marcador y etiqueta: ocupados para los nombres geográficos
  }

  // hitos de la ruta y refugios (coordenadas de OpenStreetMap)
  const TIPO_HITO = Object.fromEntries(Object.entries({ refugio: 'Refugio', paso: 'Paso', vivac: 'Vivac', cima: 'Cima', ibon: 'Ibón', barranco: 'Barranco', lugar: 'Lugar' }).map(([k, v]) => [k, t(v)]));
  TIPO_HITO.foto = EN_INGLES ? 'Photo' : 'Foto';   // foto mandada por la gente (aquí y no en i18n.js, para no subir la versión de todos sus importadores)
  const fotosHitos = await json('data/fotos_hitos.json').catch(() => ({}));
  let hitoTimer = 0;
  const hitosDatos = await json('data/hitos.json').catch(() => []);
  // aportaciones de la gente (apartado «Colabora», tools/aportacion.py): fotos y comentarios para la ficha; las fotos con GPS salen además
  // en el mapa 3D de su cima como hito «Foto» (icono de cámara), con la foto al pulsarlo
  const aportes = await json('data/aportaciones.json').catch(() => ({}));
  const aportesFotos = aportes.fotos ?? [], aportesComent = aportes.comentarios ?? [];
  for (const a of aportesFotos) {
    fotosHitos[a.id] = { autor: a.autor, w: a.w, h: a.h, ruta: `img/aportes/${a.id}.jpg`, titulo: `${byId[a.cima]?.nombre ?? a.cima}: ${EN_INGLES ? 'photo from a climber' : 'foto de montañero'}` };
    if (a.lat != null) hitosDatos.push({ tipo: 'foto', nombre: a.autor, lat: a.lat, lon: a.lon, picos: [a.cima], foto: a.id, pie: a.pie, nota: a.pie });
  }
  // textos de los hitos en inglés (solo al mostrarlos: el nombre en español se usa para reconocer pasos y cimas); la coletilla de la altitud del GPS va aparte
  const trH = (s) => {
    if (!EN_INGLES || typeof s !== 'string') return s;
    const tx = window.tresmilesTextos || {}, m = /^(.*?)\s*Altitud del GPS del track: ([\d.]+) m\.$/.exec(s);
    if (!m) return tx[s] || s;
    const base = m[1] ? (tx[m[1]] || m[1]) + ' ' : '';
    return `${base}GPS altitude from the track: ${m[2].replace('.', ',')} m.`;
  };
  window.Carga?.paso(4);
  const hitos = [], refugios = [];
  const PIEDRAS = `<svg viewBox="0 0 24 24" aria-hidden="true"><g class="piedras"><ellipse cx="12" cy="4.6" rx="3" ry="2.2"/><ellipse cx="18.2" cy="7.6" rx="2.6" ry="2.2"/><ellipse cx="19.6" cy="14" rx="2.4" ry="2.4"/><ellipse cx="16.4" cy="19.4" rx="2.8" ry="2.1"/><ellipse cx="7.4" cy="19.2" rx="2.6" ry="2.2"/><ellipse cx="4.4" cy="13.4" rx="2.4" ry="2.5"/><ellipse cx="5.9" cy="7.4" rx="2.6" ry="2.1"/></g></svg>`;
  const CASITA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="pared" d="M5.5 11v9h13v-9"/><path class="tejado" d="M2.5 12 12 3.5l9.5 8.5-2 2L12 7.6 4.5 14z"/><path class="puerta" d="M10.4 20v-4.6h3.2V20"/></svg>`;
  const CAMARA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="cuerpo" d="M3 8.2h4.2l1.6-2.6h6.4l1.6 2.6H21v11H3z"/><circle class="lente" cx="12" cy="13.6" r="3.6"/></svg>`;
  const kmTexto = (o, id) => { const R = rutasDe(id)[0], ps = R ? R.pasos(o.x, o.z) : []; return ps.length ? t(' · km {k} del recorrido', { k: ps.map((c) => km(c.dist)).join(t(' y ')) }) : ''; };
  // los hitos de un pico se crean al abrirlo (cuando ya hay alturas finas bajo ellos)
  const normNombre = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\b(cima|del|de|la|las|los|el|pico|pic|punta|tuca|gran|pequeno)\b/g, '').replace(/[^a-z0-9]/g, '');
  function crearHitosDe(picoId) {
    for (const h of hitosDatos) {
      const picos = h.picos ?? [h.pico ?? 'balaitus'];
      if (!picos.includes(picoId) || h._hecho) continue;
      const q = geo.toXZ(h.lon, h.lat);
      if (!geo.dentro(q.x, q.z, 800)) continue;
      h._hecho = true;
      const casita = h.tipo === 'refugio';   // un refugio de la ruta se dibuja con la misma casita que los refugios del mapa (si no, al abrir la ruta la casita «desaparecía» detrás del rombo)
      const el = document.createElement('span'); el.className = `hito hito-${h.tipo}${h.inicio ? ' hito-inicio' : ''}${casita ? ' refugio-osm' : ''} is-hidden`;
      el.innerHTML = `<button type="button" class="hito-btn" aria-expanded="false" aria-label="${esc(h.tipo === 'foto' ? `${TIPO_HITO.foto}: ${h.nombre}` : trH(h.nombre))}">${casita ? CASITA : h.tipo === 'foto' ? CAMARA : '<i></i>'}</button><b>${esc(trH(h.nombre))}<em>${esc(TIPO_HITO[h.tipo] ?? '')}</em>${fotoHito(h)}</b>`;
      if (h.foto && fotosHitos[h.foto]) { el.classList.add('con-foto'); if (fotosHitos[h.foto].w / fotosHitos[h.foto].h > 2.5) el.classList.add('pano'); }
      el.title = trH(h.nota); $('#pins').appendChild(el);
      el.querySelector('.hito-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        const abrir = !el.classList.contains('is-open');
        closeHitos(); if (abrir) { el.classList.add('is-open'); e.currentTarget.setAttribute('aria-expanded', 'true'); if (el.classList.contains('con-foto')) hitoTimer = setTimeout(closeHitos, 15000); }
      });
      // el hito «Cima» que lleva el nombre de la cumbre se coloca en el punto de la cumbre (si no, el relieve fino los separa y salen dos marcadores y dos nombres)
      let hx = q.x, hz = q.z, hy = geo.heightAt(q.x, q.z) + 12, fusion = null;
      if (h.tipo === 'cima') { const nh = normNombre(h.nombre), pc = peaks.find((p) => picos.includes(p.id) && p.w && normNombre(p.nombre) === nh && Math.hypot(p.q.x - q.x, p.q.z - q.z) < 250); if (pc) { hx = pc.w.x; hz = pc.w.z; hy = pc.w.y + 12; fusion = pc; } }
      hitos.push({ fusion: fusion ? fusion.id : null, h, el, picos, kms: {}, tipoTxt: h.inicio ? t('Inicio del recorrido') : (TIPO_HITO[h.tipo] ?? ''), last: null, x: hx, y: hy, z: hz });
    }
  }
  function figCima(p) {
    const c = p.fotoCima, f = c && fotosHitos[c.foto]; if (!f) return '';
    return `<figure class="fig-cima"><img src="${esc(f.ruta ?? `img/hitos/${c.foto}.jpg`)}" width="${f.w}" height="${f.h}" alt="${esc(c.pie)}" loading="lazy"><figcaption>${esc(c.pie)} ${t('Foto:')} ${esc(f.autor)}.</figcaption></figure>`;
  }
  function fotoHito(h) {
    const f = fotosHitos[h.foto]; if (!f) return '';
    return `${h.pie ? `<p class="hito-pie">${esc(trH(h.pie))}</p>` : ''}<img src="${esc(f.ruta ?? `img/hitos/${h.foto}.jpg`)}"${imgRemota(f.ruta ?? '')} width="${f.w}" height="${f.h}" alt="${esc(trH(h.nombre))}" loading="lazy"${f.pos ? ` style="object-position:${esc(f.pos)}"` : ''}><small>${t('Foto:')} ${esc(f.autor)}${f.licencia ? `, <a href="${esc(f.licencia_url || f.pagina)}" target="_blank" rel="noopener">${esc(f.licencia.replace('Public domain', t('Dominio público')))}</a>` : ''}${f.pagina ? `, ${t('vía')} <a href="${esc(f.pagina)}" target="_blank" rel="noopener">${esc(t(f.fuente || 'Wikimedia Commons'))}</a>` : ''}</small>`;
  }
  function closeHitos() { clearTimeout(hitoTimer); for (const o of [...hitos, ...refugios]) { o.el.classList.remove('is-open'); o.el.querySelector('.hito-btn').setAttribute('aria-expanded', 'false'); } }
  addEventListener('pointerdown', (e) => { if (!e.target.closest?.('.hito')) closeHitos(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeHitos(); });
  const hitoTmp = new THREE.Vector3();
  function updateHitos() {
    const W = VW, H = VH;
    for (const o of hitos) {
      hitoTmp.set(o.x, o.y, o.z);
      const dist = camera.position.distanceTo(hitoTmp);
      // solo los hitos de la cumbre abierta (o compartidos con ella)
      let show = S.mode === 'explore' && !!S.active && o.picos.includes(S.active) && dist < 15000;
      if (show && o.fusion && o.fusion === S.active) show = false;   // el hito «Cima» de la cumbre abierta ya lo representa su círculo
      if (show && cimaCerca && Math.hypot(o.x - cimaCerca.x, o.z - cimaCerca.z) < 60) show = false;   // de cerca, el rombo de la cima no tapa los objetos de la cumbre
      if (show && o.last !== S.active) { o.last = S.active; o.kms[S.active] ??= kmTexto(o, S.active); o.el.querySelector('em').textContent = o.tipoTxt + (o.h.inicio ? '' : o.kms[S.active]); }
      if (show) { hitoTmp.project(camera); show = hitoTmp.z < 1 && Math.abs(hitoTmp.x) < 1.05 && Math.abs(hitoTmp.y) < 1.05 && !occluded({ x: o.x, y: o.y + 10, z: o.z }); }
      if (show && pinAct && Math.hypot((hitoTmp.x * 0.5 + 0.5) * W - pinAct.px, (-hitoTmp.y * 0.5 + 0.5) * H - pinAct.py) < 44) show = false;   // no se pega al círculo de la cumbre abierta
      o.el.classList.toggle('is-hidden', !show);
      if (!show) o.el.classList.remove('is-open');
      if (show) o.el.classList.toggle('abajo', (-hitoTmp.y * 0.5 + 0.5) * H < (o.el.classList.contains('con-foto') ? 340 : 90));
      if (show) o.el.style.transform = `translate3d(${((hitoTmp.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-hitoTmp.y * 0.5 + 0.5) * H).toFixed(1)}px, 0)`;
      if (show) obstaculos.push({ x: (hitoTmp.x * 0.5 + 0.5) * W - 14, y: (-hitoTmp.y * 0.5 + 0.5) * H - 14, w: 28, h: 28 });
    }
  }

  // — refugios de OpenStreetMap (data/refugios.json, tools/fetch_refugios.py): casita (tejado rojo, guardado; gris, libre) con su ficha (altitud, plazas, teléfono, web).
  //   Los guardados se ven hasta 20 km y con el nombre a menos de 16 km; los libres, hasta 8 km y con el nombre a menos de 4 km; las cabañas y abrigos (casita marrón, más pequeña), hasta 5 km y con el nombre a menos de 2,5 km. Si dos nombres se pisan, se queda el primero (guardados antes) —
  const refugiosDatos = await json('data/refugios.json').catch(() => []);
  const datoRef = (r) => [r.plazas ? `<small>${t('{n} plazas', { n: r.plazas })}${r.gestor ? ` · ${esc(r.gestor)}` : ''}</small>` : r.gestor ? `<small>${esc(r.gestor)}</small>` : '',
    r.tel ? `<small><a href="tel:${esc(r.tel.replace(/[^\d+]/g, ''))}">${esc(r.tel)}</a></small>` : '', r.web ? `<small><a href="${esc(r.web)}" target="_blank" rel="noopener">${t('Web del refugio')} ↗</a></small>` : ''].join('');
  const ORDEN_REF = { guardado: 0, libre: 1, cabana: 2 }, tipoRef = (r) => r.tipo ?? (r.guardado ? 'guardado' : 'libre');
  for (const r of [...refugiosDatos].sort((a, b) => ORDEN_REF[tipoRef(a)] - ORDEN_REF[tipoRef(b)])) {
    const q = geo.toXZ(r.lon, r.lat); if (!geo.dentro(q.x, q.z, 300)) continue;
    const vivac = /^viva[cq]$/i.test(r.nombre.trim()) || r.clase === 'vivac';   // parapeto de piedras sin techo (OSM los marca como refugio)
    const el = document.createElement('span'); el.className = `hito hito-refugio refugio-osm${r.guardado ? '' : ' refugio-libre'}${tipoRef(r) === 'cabana' ? ' refugio-cabana' : ''}${vivac ? ' refugio-vivac' : ''} is-hidden`;
    el.innerHTML = vivac ? `<button type="button" class="hito-btn" aria-expanded="false" aria-label="${t('Vivac')}">${PIEDRAS}</button><span class="ref-nombre">${t('Vivac')}</span><b>${t('Vivac')}<em>${t('Parapeto de piedras, sin techo')} · ${fmt(r.alt)} m</em></b>`
      : `<button type="button" class="hito-btn" aria-expanded="false" aria-label="${esc(r.nombre)}">${CASITA}</button><span class="ref-nombre">${esc(/^(Refugio guardado|Refugio libre|Cabaña o abrigo)$/.test(r.nombre) ? t(r.nombre) : r.nombre.replace(/^(Refugio|Refugi|Refuge|Cabaña|Abrigo|Borda|Caseta) (de |del |d'|dera |deth |de la |de los |de las )?/i, ''))}</span><b>${esc(r.nombre)}<em>${t({ guardado: 'Refugio guardado', libre: 'Refugio libre', cabana: 'Cabaña o abrigo' }[tipoRef(r)])} · ${fmt(r.alt)} m</em>${datoRef(r)}</b>`;
    el.querySelector('.hito-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      const abrir = !el.classList.contains('is-open');
      closeHitos(); if (abrir) { el.classList.add('is-open'); e.currentTarget.setAttribute('aria-expanded', 'true'); }
    });
    $('#pins').appendChild(el);
    refugios.push({ r, el, vivac, x: q.x, z: q.z, lim: { guardado: 20000, libre: 8000, cabana: 5000 }[tipoRef(r)], limNombre: { guardado: 16000, libre: 4000, cabana: 2500 }[tipoRef(r)] });
  }
  vivacs3d = crearVivacs({ scene, geo, puntos: refugios.filter((o) => o.vivac) });
  // — fuentes y manantiales de OpenStreetMap (data/fuentes.json, tools/fetch_fuentes.py): gota azul (la de manantial, más clara), hasta 3 km; el nombre, a menos de 1,2 km —
  const fuentesDatos = await json('data/fuentes.json').catch(() => []);
  const GOTA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="gota" d="M12 2.5C9 7 5.5 10.6 5.5 14.6a6.5 6.5 0 0 0 13 0C18.5 10.6 15 7 12 2.5z"/><path class="brillo" d="M9.2 14.2a3 3 0 0 0 2.4 3.3"/></svg>`;
  const textoFuente = (f) => [t(f.tipo === 'manantial' ? 'Manantial' : 'Fuente'), `${fmt(f.alt)} m`, f.potable === true ? t('agua potable') : f.potable === false ? t('no potable') : '', f.temporal ? t('se puede secar') : ''].filter(Boolean).join(' · ');
  for (const f of fuentesDatos) {
    const q = geo.toXZ(f.lon, f.lat); if (!geo.dentro(q.x, q.z, 300)) continue;
    const el = document.createElement('span'); el.className = `hito hito-refugio refugio-osm refugio-fuente${f.tipo === 'manantial' ? ' fuente-manantial' : ''}${f.potable === false ? ' fuente-no' : ''} is-hidden`;
    const nom = f.nombre || t(f.tipo === 'manantial' ? 'Manantial' : 'Fuente');
    el.innerHTML = `<button type="button" class="hito-btn" aria-expanded="false" aria-label="${esc(nom)}">${GOTA}</button><span class="ref-nombre">${esc(f.nombre || '')}</span><b>${esc(nom)}<em>${textoFuente(f)}</em><small>${t('Según OpenStreetMap: puede estar seca o no ser potable; si dudas, potabiliza el agua.')}</small></b>`;
    el.querySelector('.hito-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      const abrir = !el.classList.contains('is-open');
      closeHitos(); if (abrir) { el.classList.add('is-open'); e.currentTarget.setAttribute('aria-expanded', 'true'); }
    });
    $('#pins').appendChild(el);
    refugios.push({ r: f, el, x: q.x, z: q.z, lim: 3000, limNombre: f.nombre ? 1200 : 0 });
  }
  // agua para la ficha: las fuentes a menos de 150 m de la ruta de ejemplo, con el km y la altitud (y cuál es la última antes de la cima);
  // sin ruta, las 4 más cercanas a la cumbre a menos de 3 km
  function aguaCerca(p) {
    const r = rutasDe(p.id)[0]?.ruta, dm = (f, lon, lat) => Math.hypot((f.lon - lon) * geo.mLon, (f.lat - lat) * geo.mLat);
    if (r?.puntos?.length) {
      const P = r.puntos; let im = 0; P.forEach((q, i) => { if (q[2] > P[im][2]) im = i; });
      const lon0 = Math.min(...P.map((q) => q[0])) - 0.003, lon1 = Math.max(...P.map((q) => q[0])) + 0.003, lat0 = Math.min(...P.map((q) => q[1])) - 0.002, lat1 = Math.max(...P.map((q) => q[1])) + 0.002;
      const l = [];
      for (const f of fuentesDatos) {
        if (f.lon < lon0 || f.lon > lon1 || f.lat < lat0 || f.lat > lat1 || f.potable === false) continue;
        let best = 1e9, k = 0; P.forEach((q, i) => { const d = dm(f, q[0], q[1]); if (d < best) { best = d; k = i; } });
        if (best < 150 && k <= im) l.push({ f, km: P[k][3] / 1000, d: best });
      }
      if (!l.length) return `<h3>${t('Agua')}</h3><p class="ruta-credito">${t('En OpenStreetMap no hay ninguna fuente junto a la subida: lleva toda el agua desde el inicio.')}</p>`;
      l.sort((a, b) => a.km - b.km);
      const ult = l[l.length - 1];
      return `<h3>${t('Agua en la subida')}</h3><ul class="refugios fuentes">${l.slice(-6).map((o) => `<li><b>${esc(o.f.nombre || t(o.f.tipo === 'manantial' ? 'Manantial' : 'Fuente'))}</b><span>${t('km {k}', { k: o.km.toFixed(1).replace('.', ',') })} · ${textoFuente(o.f)}${o.d > 40 ? ` · ${t('a {m} m del camino', { m: Math.round(o.d / 10) * 10 })}` : ''}</span></li>`).join('')}</ul>
        <p class="ruta-credito">${t('Última fuente antes de la cima: {n}, a {a} m (quedan {d} m de desnivel).', { n: esc(ult.f.nombre || t(ult.f.tipo === 'manantial' ? 'Manantial' : 'Fuente').toLowerCase()), a: fmt(ult.f.alt), d: fmt(Math.max(0, P[im][2] - ult.f.alt)) })} ${t('Según OpenStreetMap: puede estar seca o no ser potable; si dudas, potabiliza el agua.')}</p>`;
    }
    const l = fuentesDatos.filter((f) => f.potable !== false).map((f) => ({ f, d: dm(f, p.lon, p.lat) })).filter((o) => o.d < 3000).sort((a, b) => a.d - b.d).slice(0, 4);
    if (!l.length) return '';
    return `<h3>${t('Agua cerca')}</h3><ul class="refugios fuentes">${l.map((o) => `<li><b>${esc(o.f.nombre || t(o.f.tipo === 'manantial' ? 'Manantial' : 'Fuente'))}</b><span>${textoFuente(o.f)} · ${t('a {d} km en línea recta', { d: km(o.d) })}</span></li>`).join('')}</ul>
      <p class="ruta-credito">${t('Según OpenStreetMap: puede estar seca o no ser potable; si dudas, potabiliza el agua.')}</p>`;
  }
  function updateRefugios() {
    const W = VW, H = VH;
    const deRuta = hitos.filter((o) => o.h.tipo === 'refugio' && !o.el.classList.contains('is-hidden'));   // el hito de la ruta ya lo enseña (con su foto)
    const nombres = [];
    for (const o of refugios) {
      let show = S.mode === 'explore' && Math.hypot(camera.position.x - o.x, camera.position.z - o.z) < o.lim;
      if (show) { hitoTmp.set(o.x, geo.heightAt(o.x, o.z) + (o.vivac && camera.position.distanceTo(controls.target) < 1500 ? 3 : 12), o.z); show = camera.position.distanceTo(hitoTmp) < o.lim && !deRuta.some((h) => Math.hypot(h.x - o.x, h.z - o.z) < 250); }
      if (show) { hitoTmp.project(camera); show = hitoTmp.z < 1 && Math.abs(hitoTmp.x) < 1.05 && Math.abs(hitoTmp.y) < 1.05 && !occluded({ x: o.x, y: geo.heightAt(o.x, o.z) + 22, z: o.z }); }
      if (show && pinAct && Math.hypot((hitoTmp.x * 0.5 + 0.5) * W - pinAct.px, (-hitoTmp.y * 0.5 + 0.5) * H - pinAct.py) < 44) show = false;
      o.el.classList.toggle('is-hidden', !show);
      if (!show) { o.el.classList.remove('is-open'); continue; }
      const px = (hitoTmp.x * 0.5 + 0.5) * W, py = (-hitoTmp.y * 0.5 + 0.5) * H;
      o.el.classList.toggle('abajo', py < 130);
      o.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      obstaculos.push({ x: px - 14, y: py - 14, w: 28, h: 28 });
      // nombre: de cerca y si no pisa otro (unos 7 px por letra)
      const an = (o.nombreAncho ??= Math.min(170, 14 + o.el.querySelector('.ref-nombre').textContent.length * 6.6)), caja = { x: px - an / 2, y: py + 2, w: an, h: 16 };
      const conNombre = camera.position.distanceTo(hitoTmp.set(o.x, geo.heightAt(o.x, o.z) + 12, o.z)) < o.limNombre && !nombres.some((c) => c.x < caja.x + caja.w && caja.x < c.x + c.w && c.y < caja.y + caja.h && caja.y < c.y + c.h);
      o.el.classList.toggle('con-nombre', conNombre); if (conNombre) nombres.push(caja);
    }
  }
  // refugios cercanos a una cumbre, para la ficha: los guardados a menos de 10 km y los libres a menos de 5 km (los 4 más cerca)
  // peligro de aludes: boletín diario del Pirineo aragonés de aludes.aragon.es (Gobierno de Aragón y AEMET, CAAMLv6), leído por tools/aludes.py
  // → data/aludes.json: los partes que valen ahora y mañana, y la zona del boletín de cada cumbre («~zona»: en la frontera, la zona aragonesa más cercana)
  function aludesHTML(p) {
    if (p.altitud < 2000) return '';
    return `<h3>${t('Peligro de aludes')}</h3><div class="aludes-hoy" data-id="${esc(p.id)}"></div><p>${t('Con nieve, consulta antes de salir el boletín de peligro de aludes del Pirineo aragonés: se publica cada día a las 17 h en temporada (de diciembre a mayo). Si hay nieve, el peligro de aludes existe siempre.')}</p>
      <p class="enlace-ruta"><a href="https://aludes.aragon.es/" target="_blank" rel="noopener">${t('Boletín de peligro de aludes del Pirineo aragonés')} ↗</a></p>
      <p class="ruta-credito"><a href="https://aludes.aragon.es/escala-de-peligro/" target="_blank" rel="noopener">${t('Escala europea de peligro de aludes')}</a>: ${t('1 débil, 2 limitado, 3 notable, 4 fuerte, 5 muy fuerte.')}</p>`;
  }
  // el nivel de hoy, de data/aludes.json; en la app, el de la web
  let aludesCarga = null;
  const cargaAludes = () => (aludesCarga ??= (async () => {
    for (const b of NIEVE_BASES) {
      try { const r = await fetch(`${b}data/aludes.json?h=${Math.floor(Date.now() / 36e5)}`, { cache: 'no-cache', signal: AbortSignal.timeout?.(10000) }); if (r.ok) return await r.json(); } catch {}
    }
    setTimeout(() => { aludesCarga = null; }, 60e3);   // sin conexión: se vuelve a intentar al minuto
    return null;
  })());
  const COLOR_ALUD = ['', '#c8e66e', '#ffe14d', '#ff9f2e', '#e8402f', '#7a1f1a'];
  const NOMBRE_ALUD = ['', 'Débil', 'Limitado', 'Notable', 'Fuerte', 'Muy fuerte'];
  const PROBLEMA_ALUD = { new_snow: 'Nieve reciente', wind_slab: 'Placas de viento', persistent_weak_layers: 'Capas débiles persistentes', wet_snow: 'Nieve húmeda', gliding_snow: 'Deslizamientos basales', cornices: 'Cornisas', no_distinct_avalanche_problem: 'Sin problema evidente', favourable_situation: 'Situación favorable' };
  const CARA_ES = { N: 'N', NE: 'NE', E: 'E', SE: 'SE', S: 'S', SW: 'SO', W: 'O', NW: 'NO' };
  // el parte que vale en este momento para una zona (y el de mañana, si ya ha salido)
  function parteAlud(d, zona, cuando = Date.now()) {
    return (d?.partes ?? []).find((x) => x.regiones?.[zona] && Date.parse(x.desde) <= cuando && cuando < Date.parse(x.hasta)) ?? null;
  }
  const horaAlud = (iso) => new Date(iso).toLocaleString(EN_INGLES ? 'en-GB' : 'es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  async function pintaAludes(p) {
    if (!fichaBody.querySelector('.aludes-hoy')) return;
    const d = await cargaAludes(), h = fichaBody.querySelector('.aludes-hoy'); if (S.active !== p.id || !h) return;   // (se busca otra vez: la ficha se puede haber vuelto a pintar mientras llegaba)
    const zid = d?.cumbres?.[p.id]; if (!zid) return;
    const frontera = zid.startsWith('~'), zona = zid.replace('~', ''), pa = parteAlud(d, zona); if (!pa) return;   // sin boletín en vigor: queda el enlace
    const z = pa.regiones[zona], nom = d.nombres?.[zona] ?? zona, man = parteAlud(d, zona, Date.parse(pa.hasta) + 60e3)?.regiones?.[zona];
    const caras = (a) => (!a?.length ? '' : a.length >= 8 ? t('todas las caras') : t('caras {c}', { c: [...a].sort((x, y) => Object.keys(CARA_ES).indexOf(x) - Object.keys(CARA_ES).indexOf(y)).map((c) => (EN_INGLES ? c : CARA_ES[c] ?? c)).join(', ') }));
    const prob = (z.prob ?? []).map((x) => { const c = [caras(x.asp), x.min ? t('por encima de {h} m', { h: fmt(x.min) }) : '', x.max ? t('por debajo de {h} m', { h: fmt(x.max) }) : ''].filter(Boolean).join(', ');
      return t(PROBLEMA_ALUD[x.t] ?? x.t).toLowerCase() + (c ? ` (${c})` : ''); });
    const tx = pa.textos?.[z.tx], resumen = tx ? (EN_INGLES ? tx.en ?? tx.es : tx.es) : null;
    h.innerHTML = `<div class="alud-nivel" style="--c:${COLOR_ALUD[z.n]}"><b>${z.n}</b><span>${t(NOMBRE_ALUD[z.n])}<small>${t('{m}, hasta el {f}', { m: esc(nom), f: horaAlud(pa.hasta) })}</small></span></div>
      ${z.alto ? `<p>${t('Por encima de {h} m: {a} ({na}); por debajo: {b} ({nb}).', { h: fmt(z.limite), a: z.alto, na: t(NOMBRE_ALUD[z.alto]).toLowerCase(), b: z.bajo, nb: t(NOMBRE_ALUD[z.bajo]).toLowerCase() })}</p>` : ''}
      ${prob.length ? `<p>${t('Problemas')}: ${prob.join('; ')}.</p>` : ''}${resumen ? `<p>${esc(resumen)}</p>` : ''}
      ${man ? `<p>${t('Para mañana: {n} ({nn}).', { n: man.n, nn: t(NOMBRE_ALUD[man.n]).toLowerCase() })}</p>` : ''}
      ${frontera ? `<p>${t('La cumbre está en la frontera: es el parte de la zona aragonesa más cercana. La cara francesa la cubre el boletín de Météo-France.')} <a href="https://meteofrance.com/meteo-montagne/pyrenees" target="_blank" rel="noopener">Météo-France ↗</a></p>` : ''}
      <p class="ruta-credito">${t('Boletín de {o}, datos abiertos.', { o: '<a href="https://aludes.aragon.es/" target="_blank" rel="noopener">aludes.aragon.es (Gobierno de Aragón y AEMET)</a>' })}</p>`;
  }
  function refugiosCerca(p) {
    const d = (r) => Math.hypot((r.lon - p.lon) * geo.mLon, (r.lat - p.lat) * geo.mLat);
    const l = refugiosDatos.filter((r) => r.tipo !== 'cabana').map((r) => ({ r, d: d(r) })).filter((o) => o.d < (o.r.guardado ? 10000 : 5000)).sort((a, b) => a.d - b.d).slice(0, 4);
    if (!l.length) return '';
    return `<h3>Refugios cercanos</h3><ul class="refugios">${l.map(({ r, d }) => `<li><b>${esc(r.nombre)}</b><span>${t(r.guardado ? 'Guardado' : 'Libre')} · ${fmt(r.alt)} m · ${t('a {d} km en línea recta', { d: km(d) })}${r.plazas ? ` · ${t('{n} plazas', { n: r.plazas })}` : ''}</span>${r.tel || r.web ? `<span>${r.tel ? `<a href="tel:${esc(r.tel.replace(/[^\d+]/g, ''))}">${esc(r.tel)}</a>` : ''}${r.tel && r.web ? ' · ' : ''}${r.web ? `<a href="${esc(r.web)}" target="_blank" rel="noopener">${t('web')} ↗</a>` : ''}</span>` : ''}</li>`).join('')}</ul>
      <p class="ruta-credito">${t('Refugios de')} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> (ODbL). ${t('Los guardados suelen pedir reserva: confirma fechas y plazas con el refugio antes de ir.')}</p>`;
  }

  // — el tiempo en la cima: previsión de Open-Meteo (gratis, sin clave) en el punto de la cumbre, con la temperatura corregida a su altitud; se pide al abrir la ficha y se guarda 30 min —
  const CIELO = { 0: ['☀️', 'Despejado'], 1: ['🌤️', 'Casi despejado'], 2: ['⛅', 'Nubes y claros'], 3: ['☁️', 'Cubierto'], 45: ['🌫️', 'Niebla'], 48: ['🌫️', 'Niebla con escarcha'],
    51: ['🌦️', 'Llovizna'], 53: ['🌦️', 'Llovizna'], 55: ['🌧️', 'Llovizna intensa'], 56: ['🌧️', 'Llovizna helada'], 57: ['🌧️', 'Llovizna helada'], 61: ['🌧️', 'Lluvia débil'], 63: ['🌧️', 'Lluvia'], 65: ['🌧️', 'Lluvia fuerte'],
    66: ['🌧️', 'Lluvia helada'], 67: ['🌧️', 'Lluvia helada'], 71: ['🌨️', 'Nieve débil'], 73: ['🌨️', 'Nieve'], 75: ['❄️', 'Nieve fuerte'], 77: ['🌨️', 'Granizo menudo'], 80: ['🌦️', 'Chubascos'], 81: ['🌧️', 'Chubascos'],
    82: ['🌧️', 'Chubascos fuertes'], 85: ['🌨️', 'Chubascos de nieve'], 86: ['❄️', 'Chubascos de nieve fuertes'], 95: ['⛈️', 'Tormenta'], 96: ['⛈️', 'Tormenta con granizo'], 99: ['⛈️', 'Tormenta con granizo'] };
  const meteoCache = new Map();
  const rumbo = (g) => (EN_INGLES ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] : ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'])[Math.round(((g ?? 0) % 360) / 45) % 8];
  const tiempoEnMapa = () => store.get('tresmiles-tiempo-mapa') !== '0';
  // lo que se ve en el mapa con el tiempo de ahora («nieve, nubes y viento del NO»)
  function notaMapa(c, cuando) {
    const w = tipoTiempo(c.weather_code, c.temperature_2m, c.precipitation), l = [];
    if (w.tormenta) l.push(t('tormenta con rayos')); else if (w.aguanieve) l.push(t('aguanieve')); else if (w.lluvia) l.push(t(w.lluvia < 0.35 ? 'lluvia débil' : w.lluvia < 0.75 ? 'lluvia' : 'lluvia fuerte')); else if (w.nieve) l.push(t(w.nieve < 0.35 ? 'nieve débil' : w.nieve < 0.75 ? 'nieve' : 'nevada fuerte'));
    if (w.niebla) l.push(t('niebla en la cima'));
    if (!w.niebla) l.push((c.cloud_cover ?? 0) < 20 ? t('sol') : (c.cloud_cover ?? 0) < 70 ? t('algunas nubes') : t('cielo cubierto'));
    if ((c.wind_gusts_10m ?? 0) >= 30) l.push(t('viento del {d}', { d: rumbo(c.wind_direction_10m) }));
    return cuando ? t('En el mapa, {d}: {l}.', { d: cuando, l: l.join(', ') }) : t('En el mapa: {l}.', { l: l.join(', ') });
  }
  // ?tiempo=llovizna|lluvia|diluvio|aguanieve|nieve|nevada|tormenta|niebla|nubes|sol: fuerza ese tiempo en la cumbre abierta, para probarlo sin esperar a que llueva de verdad
  const FORZADO = { llovizna: [51, 8, 100, 0.3], lluvia: [63, 8, 100, 3], diluvio: [65, 8, 100, 12], nieve: [73, -4, 100, 2, 2000], aguanieve: [63, 2, 100, 4, 2600], nevada: [75, -6, 100, 8, 1700], tormenta: [95, 9, 100, 10], niebla: [45, 2, 100, 0], nubes: [3, 5, 100, 0], sol: [0, 5, 0, 0] }[params.get('tiempo')];
  const forzar = (d) => !FORZADO || !d ? d : { ...d, current: { ...d.current, weather_code: FORZADO[0], temperature_2m: FORZADO[1], apparent_temperature: FORZADO[1] - 4, cloud_cover: FORZADO[2], precipitation: FORZADO[3], isocero: FORZADO[4], nieveCm: FORZADO[4] ? 30 : 0, wind_speed_10m: 25, wind_gusts_10m: 45, wind_direction_10m: 315 } };
  // nieve en el suelo en la cumbre (cm) el día «fecha»: la mayor entre el espesor del modelo y un balance propio de los últimos 14 días
  // (lo que nieva se suma; cada día con máxima sobre 0 °C funde ~0,8 cm por grado, y 0,2 cm de sublimación). Sin datos → null (se pinta como antes)
  function nieveSuelo(n, fecha) {
    const d = n?.daily, h = n?.hourly; if (!d?.time) return null;
    let b = 0;
    for (let i = 0; i < d.time.length && d.time[i] <= fecha; i++) b = Math.max(0, b - Math.max(0, d.temperature_2m_max[i] ?? 0) * 0.8 - 0.2) + (d.snowfall_sum[i] ?? 0);
    const j = h?.time?.indexOf(fecha + 'T12:00'), sd = j >= 0 ? (h.snow_depth[j] ?? 0) * 100 : 0;
    return Math.round(Math.max(b, sd));
  }
  function aplicaTiempo(p, d) {
    const on = !!d && tiempoEnMapa() && S.active === p?.id;
    tiempo.set(on ? d : null, p); banderines.setViento(on ? d.current.wind_gusts_10m ?? 0 : 0);
  }
  // previsión de un día (0 = ahora): el parte diario llevado al formato de «current» para verlo en el mapa
  let diaSel = { id: null, i: 0 };
  function vistaDia(dat, i) {
    if (!i || !dat?.daily) return dat;
    const d = dat.daily, k = d.weather_code[i];
    return { ...dat, current: { time: d.time[i] + 'T12:00', weather_code: k, temperature_2m: (d.temperature_2m_max[i] + d.temperature_2m_min[i]) / 2, apparent_temperature: d.temperature_2m_min[i],
      cloud_cover: d.cloud_cover_mean?.[i] ?? (k >= 3 ? 90 : k >= 1 ? 40 : 5), precipitation: (d.precipitation_sum[i] ?? 0) / 8, wind_gusts_10m: d.wind_gusts_10m_max[i], wind_speed_10m: (d.wind_gusts_10m_max[i] ?? 0) * 0.6, wind_direction_10m: d.wind_direction_10m_dominant?.[i] ?? 270 } };
  }
  async function pintaMeteo(p) {
    const caja = fichaBody.querySelector('.meteo'); if (!caja) return;
    let m = meteoCache.get(p.id);
    if (!m || Date.now() - m.t > 30 * 60e3) {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&elevation=${p.altitud}&current=temperature_2m,precipitation,apparent_temperature,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m&hourly=freezing_level_height&daily=weather_code,cloud_cover_mean,wind_direction_10m_dominant,temperature_2m_max,temperature_2m_min,wind_gusts_10m_max,precipitation_sum&timezone=Europe%2FMadrid&forecast_days=4`;
      const un = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&elevation=${p.altitud}&hourly=snow_depth&daily=snowfall_sum,temperature_2m_max&past_days=14&forecast_days=4&timezone=Europe%2FMadrid`;
      try {
        const [r, rn] = await Promise.all([fetch(u), fetch(un).catch(() => null)]); if (!r.ok) throw new Error(r.status);
        m = { t: Date.now(), d: await r.json(), n: rn?.ok ? await rn.json().catch(() => null) : null }; meteoCache.set(p.id, m);
        if (m.n) pintaNieve(p);   // «Nieve ahora» añade el espesor del modelo
      }
      catch { if (fichaBody.contains(caja)) caja.innerHTML = `<p class="ruta-credito">${t('No se ha podido cargar la previsión (hace falta conexión).')}</p>`; aplicaTiempo(p, null); return; }
    }
    if (!fichaBody.contains(caja) || S.active !== p.id) return;
    if (diaSel.id !== p.id) diaSel = { id: p.id, i: 0 };
    const dat = forzar(m.d), vis0 = vistaDia(dat, diaSel.i);
    // la corrección con las estaciones de nieve, sin hacer esperar al tiempo: si aún no han llegado, se vuelve a pintar cuando lleguen
    if (!estNieve) cargaEstaciones().then((L) => { if (L.length && S.active === p.id && fichaBody.contains(caja)) pintaMeteo(p); });
    const fac = factorNieve(estacionesCerca(p, estNieve));
    const nCm = vis0.current.nieveCm ?? corrige(nieveSuelo(m.n, (vis0.current.time ?? '').slice(0, 10)), fac);
    const vis = { ...vis0, current: { ...vis0.current, nieveCm: nCm } }; m.vis = vis; aplicaTiempo(p, vis);   // m.vis: lo que se ve en el mapa (para la casilla «Ver este tiempo en el mapa»)
    const { current: c, daily: d, hourly: h } = dat, cielo = (k) => CIELO[k] ?? ['·', ''];
    const iso = (dia) => { const v = h.time.map((x, i) => [x, h.freezing_level_height[i]]).filter(([x]) => x.startsWith(dia) && +x.slice(11, 13) >= 10 && +x.slice(11, 13) <= 16).map(([, v]) => v); return v.length ? Math.round(v.reduce((a, b) => a + b) / v.length / 50) * 50 : null; };
    const dia = (s, i) => i === 0 ? t('Hoy') : i === 1 ? (EN_INGLES ? 'Tomorrow' : 'Mañana') : new Date(s + 'T12:00').toLocaleDateString(EN_INGLES ? 'en-GB' : 'es-ES', { weekday: 'short' }).replace('.', '');
    const r0 = (v) => Math.round(v);
    caja.innerHTML = `<div class="meteo-ahora"><span class="meteo-ic" aria-hidden="true">${cielo(c.weather_code)[0]}</span><div><b>${r0(c.temperature_2m)} °C</b><span>${t(cielo(c.weather_code)[1])} · ${t('sensación {n} °C', { n: r0(c.apparent_temperature) })}</span><span>${t('Viento del {d}, {v} km/h, rachas de {r}', { d: rumbo(c.wind_direction_10m), v: r0(c.wind_speed_10m), r: r0(c.wind_gusts_10m) })}</span>${nCm != null ? `<span>${nCm >= 1 ? t(fac ? 'Nieve en el suelo (estimada y corregida con las estaciones de nieve cercanas): {n} cm' : 'Nieve en el suelo (estimada): {n} cm', { n: nCm }) : t('Sin nieve en el suelo (estimada)')}</span>` : ''}</div></div>
      <label class="meteo-mapa"><input type="checkbox" data-act="tiempo-mapa"${tiempoEnMapa() ? ' checked' : ''}><span>${t('Ver este tiempo en el mapa')}</span></label><p class="meteo-nota">${notaMapa(vis.current, diaSel.i ? (diaSel.i === 1 ? dia(d.time[1], 1).toLowerCase() : new Date(d.time[diaSel.i] + 'T12:00').toLocaleDateString(EN_INGLES ? 'en-GB' : 'es-ES', { weekday: 'long' })) : null)}</p>
      <ol class="meteo-dias">${d.time.map((s, i) => `<li><button type="button" class="meteo-dia" data-dia="${i}" aria-pressed="${i === diaSel.i}" title="${t('Ver ese día en el mapa')}"><span>${dia(s, i)}</span><i aria-hidden="true">${cielo(d.weather_code[i])[0]}</i><b>${r0(d.temperature_2m_max[i])}° <small>${r0(d.temperature_2m_min[i])}°</small></b><span title="${t('Rachas máximas')}">💨 ${r0(d.wind_gusts_10m_max[i])}</span>${d.precipitation_sum[i] >= 0.5 ? `<span>💧 ${r0(d.precipitation_sum[i])} mm</span>` : ''}${iso(s) != null ? `<span title="${t('Cota de nieve aproximada: isocero a mediodía')}">${t('isocero')} ${fmt(iso(s))} m</span>` : ''}</button></li>`).join('')}</ol>
      <p class="ruta-credito">${t('Previsión de')} <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0) ${t('para el punto de la cumbre, con la temperatura calculada a {a} m. Viento en km/h; la «isocero» es la altura a la que el aire está a 0 °C a mediodía. Es orientativa: en montaña el tiempo cambia rápido; consulta también la predicción de montaña de AEMET.', { a: fmt(p.altitud) })}</p>`;
  }

  // — nombres geográficos (ibones y pueblos): se reparten para que no se pisen entre ellos ni con marcadores, brújula o controles —
  const etiquetas = [], obstaculos = [];
  let uiRects = [], uiT = 0;
  const hayChoque = (a, b, m) => a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y;
  function distribuyeEtiquetas(dt) {
    const W = VW, H = VH;
    if (!etiquetas.length) return;
    if (--uiT <= 0) {   // rectángulos de la interfaz fija (se refrescan de vez en cuando)
      uiT = 30; uiRects = [];
      for (const el of document.querySelectorAll('#compass, #tools, #dock, #ficha, #filters, #vuelo-hud, #brand, #btn-about, #btn-ayuda, #btn-reintro, #giro-izq, #giro-der')) {
        const r = el.getBoundingClientRect(); if (!(r.width && r.height && r.right > 0 && r.left < W)) continue;
        const m = el.id === 'brand' ? [14, 6, 14, 14] : el.id === 'btn-about' || el.id === 'btn-ayuda' || el.id === 'btn-reintro' ? [6, 4, 6, 6] : [0, 0, 0, 0];   // el encabezado deja un margen: nada de nombres encima ni justo debajo
        uiRects.push({ x: r.left - m[0], y: r.top - m[1], w: r.width + m[0] + m[2], h: r.height + m[1] + m[3], cab: el.id === 'brand' || el.id === 'btn-about' || el.id === 'btn-ayuda' || el.id === 'btn-reintro' });
      }
    }
    const cajas = [];   // ocupado: etiquetas ya colocadas, etiqueta de la cumbre abierta y obstáculos
    etiquetas.sort((a, b) => b.prio - a.prio);
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 9);
    for (const e of etiquetas) {
      const o = e.o, el = e.el;
      if (o.w == null || o.mw !== W) { o.w = el.offsetWidth; o.h = el.offsetHeight; o.mw = W; }   // medida (se rehace si cambia el ancho)
      const w = o.w, h = o.h, gap = 2;
      if (!o.cand || o.cw !== w + ':' + h) {   // posiciones posibles, de menor a mayor desplazamiento
        const c = [[0, 0]];
        for (const ring of [1, 2, 3]) {
          const dy = ring * (h + gap);
          c.push([0, dy], [0, -dy], [w * 0.5 + 6, 0], [-(w * 0.5 + 6), 0], [w * 0.3, dy], [-w * 0.3, dy], [w * 0.3, -dy], [-w * 0.3, -dy]);
        }
        c.sort((a, b) => (Math.abs(a[0]) * 0.7 + Math.abs(a[1]) * 1.4) - (Math.abs(b[0]) * 0.7 + Math.abs(b[1]) * 1.4));
        o.cand = c; o.cw = w + ':' + h;
      }
      const libre = ([dx, dy]) => {
        const b = { x: e.sx + dx - w / 2, y: e.sy + e.top + dy, w, h };
        if (dx || dy) { if (b.x < 2 || b.x + w > W - 2 || b.y < 2 || b.y + h > H - 2) return null; }   // la posición propia puede quedar cortada por el borde, como antes
        for (const u of uiRects) if (hayChoque(b, u, 4)) return null;
        for (const q of obstaculos) if (hayChoque(b, q, 1)) return null;
        for (const q of cajas) if (hayChoque(b, q, 3)) return null;
        return b;
      };
      // se prefiere la posición que ya tenía (evita saltos); si no sirve, la más cercana que quede libre
      let pos = null, box = null;
      if (o.slot != null && (box = libre(o.cand[o.slot]))) pos = o.slot;
      else for (let i = 0; i < o.cand.length; i++) if ((box = libre(o.cand[i]))) { pos = i; break; }
      const quiere = pos != null;
      if (quiere) { cajas.push(box); o.slot = pos; }
      // histéresis: un cambio de visible/oculto necesita varios fotogramas seguidos
      if (o.vis == null) o.vis = quiere;
      if (quiere !== o.vis) { o.cnt = (o.cnt || 0) + 1; if (o.cnt > 10) { o.vis = quiere; o.cnt = 0; } } else o.cnt = 0;
      const objetivo = quiere ? o.cand[pos] : o.cand[o.slot ?? 0] || [0, 0];
      if (o.ox == null) { o.ox = objetivo[0]; o.oy = objetivo[1]; }
      o.ox += (objetivo[0] - o.ox) * k; o.oy += (objetivo[1] - o.oy) * k;
      if (e.top === -4) {   // pueblo: si su nombre no cabe, queda solo el punto; si el punto cae bajo el logotipo, se oculta entero
        const bajoCab = uiRects.some((u) => u.cab && e.sx > u.x && e.sx < u.x + u.w && e.sy > u.y && e.sy < u.y + u.h);
        el.classList.toggle('is-hidden', bajoCab); el.classList.toggle('sin-nombre', !o.vis);
      } else el.classList.toggle('is-hidden', !o.vis);
      el.style.transform = `translate3d(${(e.sx + o.ox).toFixed(1)}px, ${(e.sy + o.oy).toFixed(1)}px, 0)`;
      if (e.top === -4) { el.style.setProperty('--ox', o.ox.toFixed(1)); el.style.setProperty('--oy', o.oy.toFixed(1)); }   // el punto del pueblo no se mueve con su nombre
    }
    etiquetas.length = 0;
  }

  const puebloTmp = new THREE.Vector3();
  function updatePueblos() {
    const W = VW, H = VH;
    for (const o of puebloEls) {
      puebloTmp.set(o.x, 0, o.z);
      let show = S.mode === 'explore' && Math.hypot(camera.position.x - o.x, camera.position.z - o.z) < o.lim;
      if (show) { puebloTmp.y = geo.heightAt(o.x, o.z) + 6; show = camera.position.distanceTo(puebloTmp) < o.lim; }
      if (show) { puebloTmp.project(camera); show = puebloTmp.z < 1 && Math.abs(puebloTmp.x) < 1.05 && Math.abs(puebloTmp.y) < 1.05 && !occluded({ x: o.x, y: geo.heightAt(o.x, o.z) + 10, z: o.z }); }
      if (show) etiquetas.push({ o, el: o.el, sx: (puebloTmp.x * 0.5 + 0.5) * W, sy: (-puebloTmp.y * 0.5 + 0.5) * H, prio: o.lim, top: -4 });
      else { o.el.classList.add('is-hidden'); o.vis = null; o.ox = null; }
    }
  }

  const lagoTmp = new THREE.Vector3();
  function updateLagos() {
    const W = VW, H = VH;
    let cerca = Infinity;
    for (const { l, el } of lagoEls) {
      lagoTmp.set(l.x, l.y, l.z);
      const dist = camera.position.distanceTo(lagoTmp);
      cerca = Math.min(cerca, dist);
      const lim = 4000 + Math.sqrt(l.area) * 28;
      let show = S.mode === 'explore' && dist < lim;
      if (show) { lagoTmp.project(camera); show = lagoTmp.z < 1 && Math.abs(lagoTmp.x) < 1.05 && Math.abs(lagoTmp.y) < 1.05 && !occluded({ x: l.x, y: l.y + 8, z: l.z }); }
      if (show) etiquetas.push({ o: l, el, sx: (lagoTmp.x * 0.5 + 0.5) * W, sy: (-lagoTmp.y * 0.5 + 0.5) * H, prio: 1e5 + l.area, top: -8 });
      else { el.classList.add('is-hidden'); l.vis = null; l.ox = null; }
    }
    return cerca;
  }

  // — filtros —
  const hechos = leerHechos();
  const passes = (p) => enCapa(p) && (!S.filters.hecho || (S.filters.hecho === 'si') === hechos.has(p.id)) && (!S.filters.macizo.size || S.filters.macizo.has(p.macizo)) && (!S.filters.dif.size || S.filters.dif.has(p.dificultad)) && (p.menor || p.altitud >= S.filters.alt);
  const visiblePeaks = () => peaks.filter((p) => p.activo && passes(p));   // solo las activas (navegación anterior/siguiente)
  function buildFilters() {
    if (activas.size < 2) return;
    $('#btn-filters').hidden = false;
    const mac = [...new Set(data.picos.map((p) => p.macizo))];
    $('#f-macizo').innerHTML = mac.map((m) => `<button type="button" class="chip" aria-pressed="false" data-k="macizo" data-v="${m}">${esc(macizoName[m])}</button>`).join('');
    $('#f-dif').innerHTML = data.dificultades.map((d) => `<button type="button" class="chip" aria-pressed="false" data-k="dif" data-v="${d.id}">${esc(d.nombre)}</button>`).join('');
    $('#filters').addEventListener('click', (e) => {
      const c = e.target.closest('.chip'); if (!c) return;
      if (c.dataset.k === 'hecho') { const on = c.getAttribute('aria-pressed') !== 'true'; document.querySelectorAll('#f-hecho .chip').forEach((b) => b.setAttribute('aria-pressed', 'false')); c.setAttribute('aria-pressed', on); S.filters.hecho = on ? c.dataset.v : null; refreshLists(); return; }
      const set = S.filters[c.dataset.k], on = c.getAttribute('aria-pressed') !== 'true';
      c.setAttribute('aria-pressed', on); on ? set.add(c.dataset.v) : set.delete(c.dataset.v); refreshLists();
    });
    $('#f-alt').addEventListener('input', (e) => { S.filters.alt = +e.target.value; $('#f-alt-out').textContent = `${fmt(S.filters.alt)} m`; refreshLists(); });
    $('#f-reset').addEventListener('click', () => {
      S.filters.macizo.clear(); S.filters.dif.clear(); S.filters.hecho = null; S.filters.alt = 3000; $('#f-alt').value = 3000; $('#f-alt-out').textContent = '3.000 m';
      document.querySelectorAll('#filters .chip').forEach((c) => c.setAttribute('aria-pressed', 'false')); refreshLists();
    });
    $('#btn-filters').addEventListener('click', () => {
      const open = $('#filters').hidden; sonido.fx(open ? 'abrir' : 'cerrar'); $('#filters').hidden = !open; $('#btn-filters').setAttribute('aria-expanded', open);
    });
  }

  // — capa (tresmiles / menos de 3.000 / todas): la comparten los dos selectores y el mapa; se recuerda en el dispositivo —
  let introSel = null;   // selector de la pantalla de inicio (se crea más abajo)
  const capaSel = { get: () => S.capa, set: (v) => { S.capa = v; store.set('capa', v); sonido.fx('toque'); refreshLists(); } };

  // — selector inferior —
  const listEl = $('#picker'), listBtn = $('#btn-list');
  const kmAlCentro = (p) => Math.hypot(p.q.x - controls.target.x, p.q.z - controls.target.z) / 1000;   // distancia (km) de la cumbre al punto del mapa que se está mirando
  const hayFiltros = () => !!(S.filters.hecho || S.filters.macizo.size || S.filters.dif.size || S.filters.alt > 3000);
  // zonas descargadas en este navegador (solo en la web; la app tiene «Mis zonas»): salen arriba en los dos buscadores, para ir a ellas o borrarlas
  let catZ = [];   // el catálogo de zonas (data/paquetes.json), cuando llegue
  const zonasSel = !EN_APP && zonasWebPosible() ? {
    lista: () => { const l = listaWeb(); return catZ.filter((z) => l[z.id] != null).map((z) => ({ id: z.id, nombre: z.nombre, mb: z.mb, vieja: l[z.id] < z.version })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')); },
    tiene: (pid) => { const l = listaWeb(); return catZ.some((z) => z.cumbre === pid && l[z.id] != null); },
    borrar: async (id) => {
      const z = catZ.find((c) => c.id === id); if (!z || !confirm(t('¿Borrar el paquete {n}? Se libera su espacio ({m} MB); lo puedes volver a descargar cuando quieras.', { n: z.nombre, m: z.mb }))) return;
      if (paqActivo === id) { paquete?.quitar(); paquete = null; paqActivo = null; }
      await borraWeb(id); paqCajas.delete(id); await leePaquetes(); refreshLists(); pintaAvisoZonas();
      if (S.active) pintaZona(byId[S.active]).catch(() => {});
    },
  } : null;
  // ir a una zona: a su cumbre si está dentro de la zona y tiene ficha; si no (zonas de ibones), al centro de la zona
  function irAZona(id, desdeInicio) {
    const z = catZ.find((c) => c.id === id); if (!z) return;
    const p = byId[z.cumbre], c = z.caja, dentro = p && (!c || (p.q.x >= c[0] && p.q.x <= c[2] && p.q.z >= c[1] && p.q.z <= c[3]));
    if (p?.activo && dentro) { if (desdeInicio) irDesdeInicio(p.id); else openPeak(p.id); return; }
    if (!c) return;
    aExplorar(); closeFicha(); const x = (c[0] + c[2]) / 2, zz = (c[1] + c[3]) / 2;
    flyTo({ t: new THREE.Vector3(x, geo.heightAt(x, zz), zz), theta: -0.45, phi: 1.0, r: Math.max(6000, Math.hypot(c[2] - c[0], c[3] - c[1]) * 1.2) }, { shift: { x: 0, y: 0 } });
  }
  // en la portada, bajo «Elegir cumbre»: cuántas zonas hay descargadas (al tocarlo se abre el buscador, con ellas arriba)
  function pintaAvisoZonas() {
    const el = $('#intro-zonas'); if (!el) return;
    const n = zonasSel?.lista().length ?? 0; el.hidden = !n;
    if (n) el.textContent = n === 1 ? t('Tienes 1 zona descargada') : t('Tienes {n} zonas descargadas', { n });
  }
  $('#intro-zonas')?.addEventListener('click', () => $('#btn-elegir')?.click());
  const selMapa = crearSelector(listEl, {
    picos: peaks, macizos: data.macizos, activa: () => S.active, hecho: (id) => hechos.has(id), pasa: passes, filtrado: hayFiltros, capa: capaSel, cercania: kmAlCentro,
    quitarFiltros: () => $('#f-reset').click(), elegir: (id) => { setList(false); openPeak(id); },
    zonas: zonasSel, irZona: (id) => { setList(false); irAZona(id, false); },
  });
  function refreshLists() {
    if (!listEl.hidden) selMapa.pinta();
    if (!$('#intro-picos').hidden) introSel?.pinta();
    const fc = $('#f-count'); if (fc) fc.textContent = t('{n} de {t} cumbres', { n: peaks.filter(passes).length, t: peaks.length });
    $('#dock-label').textContent = S.active ? byId[S.active].nombre : activas.size === 1 ? t('Explorar el {n}', { n: peaks.find((p) => p.activo).nombre }) : t('Explorar las cumbres');
  }
  const setList = (open) => {
    listEl.hidden = !open; listBtn.setAttribute('aria-expanded', open); document.body.classList.toggle('selector-abierto', open);
    if (open) {
      // en el escritorio el desplegable sale centrado sobre la barra (que se desplaza cuando la ficha está abierta)
      if (!isMobile()) { const r = $('#dock').getBoundingClientRect(), w = listEl.offsetWidth / 2 + 20; listEl.style.left = `${clamp(r.left + r.width / 2, w, innerWidth - w)}px`; } else listEl.style.left = '';
      selMapa.alAbrir(); if (matchMedia('(hover: hover)').matches) selMapa.input.focus();
    }
  };
  listBtn.addEventListener('click', () => { sonido.fx(listEl.hidden ? 'abrir' : 'cerrar'); setList(listEl.hidden); });
  selMapa.cerrar.addEventListener('click', () => { sonido.fx('cerrar'); setList(false); });
  selMapa.input.addEventListener('keydown', (e) => { if (e.key === 'Escape') setList(false); });
  document.addEventListener('pointerdown', (e) => { if (!listEl.hidden && !e.target.closest('#dock, #picker')) setList(false); });
  // el panel de filtros se cierra al tocar fuera, al abrir una cumbre o el selector
  const cierraFiltros = () => { $('#filters').hidden = true; $('#btn-filters').setAttribute('aria-expanded', 'false'); };
  document.addEventListener('pointerdown', (e) => { if (!$('#filters').hidden && !e.target.closest('#filters, #btn-filters')) cierraFiltros(); });
  listBtn.addEventListener('click', cierraFiltros);

  // — ficha —
  const fichaEl = $('#ficha'), fichaBody = $('#ficha-body');
  const glosario = crearGlosario({ enIngles: EN_INGLES, cerrar: EN_INGLES ? 'Close' : 'Cerrar', todas: (id) => palabras.abrir(id) }); glosario.escucha(fichaBody);   // palabras de montaña con su definición al tocarlas
  // «Palabras de la montaña» (js/enciclopedia.js): todo el glosario, con ejemplos del mapa que llevan a la cumbre o al lugar
  const aExplorar = () => { if (S.mode !== 'explore') { S.mode = 'explore'; document.body.classList.add('is-ready'); $('#intro').classList.add('is-out'); } };
  const palabras = crearEnciclopedia({
    enIngles: EN_INGLES, cumbres: () => peaks.filter((p) => p.activo).map((p) => ({ id: p.id, nombre: p.nombre, altitud: p.altitud, zona: macizoName[p.macizo] })), lugares: () => lugaresLista,
    abrirCumbre: (id) => { aExplorar(); openPeak(id); },
    verLugar: (lon, lat, nombre) => {
      aExplorar(); closeFicha(); const q = geo.toXZ(lon, lat);
      flyTo({ t: new THREE.Vector3(q.x, geo.heightAt(q.x, q.z), q.z), theta: -0.45, phi: 1.0, r: 6000 }, { shift: { x: 0, y: 0 } });
      avisoCarga(nombre); clearTimeout(verPrevia.t); verPrevia.t = setTimeout(() => avisoCarga(null), 2600);
    },
  });
  // pestañas de la ficha (no en las fichas sencillas): se recuerda la elegida al pasar a otra cumbre
  const FICHA_TABS = [['resumen', 'Resumen'], ['rutas', 'Rutas'], ['terreno', 'Terreno'], ['naturaleza', 'Naturaleza'], ['historia', 'Historia']];
  let fichaTab = 'resumen';
  // una pestaña sin nada dentro (cumbre sin datos de terreno o de naturaleza) se oculta; si era la elegida, vuelve a «Resumen»
  function muestraTabVacia() {
    for (const k of ['terreno', 'naturaleza']) {
      const sec = fichaBody.querySelector(`.ft[data-tab="${k}"]`), b = fichaBody.querySelector(`[data-ftab="${k}"]`);
      if (!sec || !b) continue;
      const vacia = ![...sec.children].some((x) => x.innerHTML.trim());
      b.hidden = vacia; if (vacia && fichaTab === k) muestraTab('resumen');
    }
  }
  function muestraTab(k) {
    const b = fichaBody.querySelector(`[data-ftab="${k}"]`); if (b?.hidden) k = 'resumen';
    fichaTab = k;
    fichaBody.querySelectorAll('[data-ftab]').forEach((x) => x.setAttribute('aria-selected', x.dataset.ftab === k));
    const conTabs = !!fichaBody.querySelector('.ficha-tabs');
    fichaBody.querySelectorAll('.ft').forEach((x) => x.classList.toggle('on', !conTabs || x.dataset.tab === k));
  }
  function fichaHTML(p) {
    const f = fotos[p.foto], n = difN[p.dificultad];
    const vis = visiblePeaks(), i = vis.findIndex((x) => x.id === p.id);
    const nav = vis.length > 1 && i >= 0
      ? `<div class="nav2"><button type="button" data-go="${vis[(i - 1 + vis.length) % vis.length].id}">← Anterior</button><button type="button" data-go="${vis[(i + 1) % vis.length].id}">Siguiente →</button></div>` : '';
    const foto = f
      ? `<figure><img src="${f.ruta ?? `img/peaks/${p.foto}.jpg`}"${f.pos ? ` style="object-position:${esc(f.pos)}"` : ''} width="${f.w}" height="${f.h}" alt="${esc(p.nombre)}: ${esc(p.pie)}" decoding="async" onerror="this.parentNode.classList.add('sin-foto')">
        <figcaption>${esc(p.pie)} ${t('Foto:')} ${esc(f.autor)}${f.licencia ? `, <a href="${esc(f.licencia_url)}" target="_blank" rel="noopener">${esc(f.licencia)}</a>` : ''}${f.pagina ? `, ${t('vía')} <a href="${esc(f.pagina)}" target="_blank" rel="noopener">${esc(t(f.fuente || 'Wikimedia Commons'))}</a>` : ''}.</figcaption></figure>`
      : p.menor ? '' : '<figure class="sin-foto" aria-hidden="true"></figure>';   // ficha sencilla sin foto: sin marco   // sin imagen: marco con la silueta de una montaña
    return `
      ${foto}
      <h2>${esc(p.nombre)}</h2>${p.alias ? `<p class="alias">${esc(p.alias)}</p>` : ''}
      <div class="alt"><strong>${fmt(p.altitud)}</strong><span>m</span></div>${p.otras ? `<p class="otras">${/^otras/i.test(p.otras) ? '' : '<b>Otras cifras</b> '}${esc(p.otras)}</p>` : ''}
      ${p.activo ? `<div class="hecho-box"><button type="button" class="btn-hecho" data-act="hecho" aria-pressed="${hechos.has(p.id)}">${hechos.has(p.id) ? '<i aria-hidden="true"></i>Subido · banderín puesto' : `<i aria-hidden="true"></i>${textoSubir(p)}`}</button><span class="hecho-cuenta">${resumenHechos(p)}</span></div>` : ''}
      <p class="lede gl-txt">${esc(p.descripcion)}</p>
      <dl class="stats">
        <div><dt>${p.menor ? 'Zona' : 'Macizo'}</dt><dd>${esc(macizoName[p.macizo])}</dd></div>
        <div><dt>Situación</dt><dd>${p.situacion ? esc(p.situacion) : p.frontera ? 'Frontera Aragón–Francia' : 'Aragón'}</dd></div>
        ${p.clase && p.clase !== 'principal' ? `<div><dt>Clase</dt><dd>${p.clase === 'discutida' ? 'Cima discutida' : 'Cima secundaria'}</dd></div>` : ''}
        ${p.cerca ? `<div class="wide"><dt>Pueblo más cercano</dt><dd>${esc(p.cerca)}</dd></div>` : ''}
        ${p.acceso ? `<div class="wide"><dt>Valle o pueblo de acceso</dt><dd>${esc(p.acceso)}</dd></div>` : ''}
        ${p.desnivel ? `<div><dt>Desnivel</dt><dd>${esc(p.desnivel)}</dd></div>` : ''}
        ${n ? `<div><dt>Dificultad</dt><dd><span class="dif" data-n="${n}"><i><b></b><b></b><b></b></i>${esc(difName[p.dificultad])}</span><br><small>${esc(p.grado)}</small></dd></div>` : ''}
        ${p.epoca ? `<div class="wide"><dt>Mejor época</dt><dd>${esc(p.epoca)}</dd></div>` : ''}
      </dl>
      <p class="panorama-acc"><button type="button" class="btn-ruta btn-suave" data-act="panorama">Ver el panorama desde la cima</button> <button type="button" class="btn-ruta btn-suave" data-act="compartir">Compartir</button>${(cumbres.ficha()?.[p.id]?.modelo || cumbres.ficha()?.[p.id]?.ancla) ? ' <button type="button" class="btn-ruta btn-suave" data-act="cerca">Ver la cima de cerca</button>' : ''}</p>
      <div class="hd-hueco"></div>
      <nav class="ficha-tabs" role="tablist">${FICHA_TABS.map(([k, n]) => `<button type="button" role="tab" data-ftab="${k}" aria-selected="${k === fichaTab}"${k === 'historia' && !p.curiosidad && !p.info ? ' hidden' : ''}>${t(n)}</button>`).join('')}</nav>
      <section class="ft" data-tab="resumen">
      <h3>El tiempo en la cumbre</h3><div class="meteo" aria-live="polite"><p class="ruta-credito">Cargando la previsión…</p></div>
      ${figCima(p)}
      ${aportesHTML(p)}
      ${colaboraHTML(p)}
      </section>
      <section class="ft" data-tab="rutas">
      ${p.ruta ? `<h3>${/^(Esta (cima|cumbre) aparece en la ruta|This summit appears on the route)/.test(p.ruta) ? 'En una ruta de Wikiloc' : 'Ruta normal'}</h3><p class="ruta gl-txt">${esc(p.ruta)}</p>` : ''}
      ${rutaHTML(p)}
      ${rutasDe(p.id)[0] ? accesoRuta(rutasDe(p.id)[0].ruta) : p.acceso ? `<h3>${t('Cómo llegar')}</h3><p><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.acceso + ', Huesca')}" target="_blank" rel="noopener">${t('Cómo llegar en coche a {l}', { l: esc(p.acceso) })} ↗</a></p>` : ''}
      <div class="subidas-hueco"></div>
      <div class="zona-hueco"></div>
      <div class="nieve-hueco"></div>
      ${p.menor && !p.altitud ? '' : aludesHTML(p)}
      ${p.enlace && !rutasDe(p.id).some((r) => r.ruta.fuenteUrl === p.enlace.url) ? `<p class="enlace-ruta"><a href="${esc(p.enlace.url)}" target="_blank" rel="noopener">${esc(p.enlace.texto)} ↗</a></p>` : ''}
      ${refugiosCerca(p)}
      ${aguaCerca(p)}
      </section>
      <section class="ft" data-tab="terreno">
      <div class="terreno-hueco"></div>
      <div class="glaciar-hueco"></div>
      </section>
      <section class="ft" data-tab="naturaleza">
      <div class="natura-hueco"></div>
      </section>
      <section class="ft" data-tab="historia">
      <div class="historia-hueco"></div>
      ${p.curiosidad ? `<h3>Curiosidad</h3><p class="gl-txt">${esc(p.curiosidad)}</p>` : ''}
      ${p.info ? `<h3>Información</h3><p class="gl-txt">${esc(p.info.texto)}</p><p class="ruta-credito">${t(p.info.alIngles ? 'Texto traducido al inglés de Wikipedia en {l}' : p.info.traducido ? 'Texto traducido al castellano de Wikipedia en {l}' : 'Texto de Wikipedia en {l}', { l: t({ an: 'aragonés', ca: 'catalán', es: 'castellano' }[p.info.idioma]) })}, ${t('artículo')} «<a href="${esc(p.info.url)}" target="_blank" rel="noopener">${esc(p.info.titulo)}</a>», ${t('licencia CC BY-SA 4.0. Sus autores están en el historial del artículo.')}</p>` : ''}
      </section>
      ${p.menor ? `<div class="aviso"><b>Información orientativa.</b> Nombre, altitud y posición proceden de OpenStreetMap y pueden variar según la fuente. Antes de salir, consulta una guía o un mapa actual y la previsión del tiempo: la montaña implica riesgo.</div>` : `<div class="aviso"><b>Información orientativa.</b> Las cifras proceden de guías y fichas de ruta y varían según la fuente. Antes de salir, contrasta con una guía actual, el estado de la ruta y la previsión del tiempo: la alta montaña implica riesgo.</div>`}${nav}`;
  }
  // colaborar: abre el correo con el asunto y una plantilla ya puestos (foto, comentario, nombre con el que sale y permiso para publicar).
  // La dirección se arma aquí para que no esté entera en el código; los textos en inglés van aquí mismo para no tocar i18n.js (y todos sus importadores).
  const CORREO = ['tresmilespirineo', 'gmail.com'].join('@');
  // lo que ha mandado la gente para esta cima (data/aportaciones.json): sus fotos y «Lo que dicen los montañeros», del más reciente al más antiguo y siempre con la fecha
  const fechaAporte = (s) => { const [a, m] = s.split('-').map(Number); return m ? new Date(a, m - 1, 15).toLocaleDateString(EN_INGLES ? 'en-GB' : 'es-ES', { month: 'long', year: 'numeric' }) : String(a); };
  const trA = (s) => (EN_INGLES && window.tresmilesTextos?.[s]) || s;
  function aportesHTML(p) {
    const en = EN_INGLES, fs = aportesFotos.filter((a) => a.cima === p.id), cs = aportesComent.filter((c) => c.cima === p.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
    let h = '';
    const fotoAp = (a) => `<figure class="fig-cima fig-aporte"><img src="img/aportes/${esc(a.id)}.jpg"${imgRemota(`img/aportes/${a.id}.jpg`)} width="${a.w}" height="${a.h}" alt="${esc(trA(a.pie))}" loading="lazy">
      <figcaption>${esc(trA(a.pie))} ${t('Foto:')} ${esc(a.autor)}, ${fechaAporte(a.fecha)}.${a.lat != null ? ` ${en ? 'It has its GPS position: on the map it is the camera icon.' : 'Lleva su posición GPS: en el mapa es el icono de la cámara.'}` : ''}</figcaption></figure>`;
    const mias = fs.filter((a) => a.propia), otras = fs.filter((a) => !a.propia);   // propia: fotos del autor de la web (más fotos de la cima); las demás, de quien las manda
    if (mias.length) h += `<h3>${en ? 'More summit photos' : 'Más fotos de la cima'}</h3>${mias.map(fotoAp).join('')}`;
    if (otras.length) h += `<h3>${en ? 'Photos from climbers' : 'Fotos de montañeros'}</h3>${otras.map(fotoAp).join('')}`;
    if (cs.length) h += `<h3>${en ? 'What climbers say' : 'Lo que dicen los montañeros'}</h3><ul class="comentarios">${cs.map((c) => `<li><p>${esc(trA(c.texto))}</p><small>${esc(c.autor)} · ${fechaAporte(c.fecha)}</small></li>`).join('')}</ul>
      <p class="ruta-credito">${en ? 'Mountains change: check the date of each comment. Comments are translated from Spanish; they are reviewed before being published.' : 'La montaña cambia: mira la fecha de cada comentario. Se revisan antes de publicarlos.'}</p>`;
    return h;
  }
  function colaboraHTML(p) {
    const en = EN_INGLES, nom = `${p.nombre}${p.altitud ? ` (${p.altitud} m)` : ''}`;
    const asunto = `${en ? 'Photo or comment' : 'Foto o comentario'}: ${p.nombre} [${p.id}]`;
    const cuerpo = en
      ? `Summit: ${nom}\n\nName or nickname to show on the website:\nIs the photo yours? (yes/no):\nDate of the photo or the climb:\nComment about the summit (optional):\n\n— Attach the photo as a file, the original if possible: it keeps the GPS position (WhatsApp removes it).\n— No people's faces, please.\n— By sending it you agree that it is published on the Tresmiles website with your name or nickname. If you ever want it removed, write to us and it will be removed.`
      : `Cima: ${nom}\n\nNombre o apodo con el que quieres salir en la web:\n¿La foto es tuya? (sí/no):\nFecha de la foto o de la subida:\nComentario sobre la cima (opcional):\n\n— Adjunta la foto como archivo, mejor la original: así conserva la posición GPS (WhatsApp la borra).\n— Sin caras de personas, por favor.\n— Al enviarla aceptas que se publique en la web Tresmiles con tu nombre o apodo. Si algún día quieres que la quitemos, escríbenos y se quita.`;
    const url = `mailto:${CORREO}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
    return `<h3>${en ? 'Contribute' : 'Colabora'}</h3>
      <p>${en ? 'Do you have a photo of this summit, or something to tell about the climb? Send it to us by email: we review it and publish it with your name.' : '¿Tienes una foto de esta cima o algo que contar de la subida? Mándanoslo por correo: lo revisamos y lo publicamos con tu nombre.'}</p>
      <p class="enlace-ruta colabora"><a href="${esc(url)}">${en ? 'Send a photo or comment' : 'Mandar foto o comentario'} ✉</a></p>
      <p class="ruta-credito">${en ? 'Better the original photo, with its GPS position. No faces. If you ask us to remove it, it is removed.' : 'Mejor la foto original, con su posición GPS. Sin caras. Si nos pides que la quitemos, se quita.'} · ${CORREO}</p>`;
  }
  // tiempos de marcha (método MIDE: 4 km/h en llano, 400 m/h subiendo, 600 m/h bajando; el mayor más la mitad del menor), sin paradas
  function tramoMIDE(pts) {
    let sube = 0, baja = 0, ref = pts[0][2]; for (const q of pts) { if (q[2] > ref + 15) { sube += q[2] - ref; ref = q[2]; } else if (q[2] < ref - 15) { baja += ref - q[2]; ref = q[2]; } }   // histéresis de 15 m: filtra el ruido del GPS
    const th = Math.abs(pts[pts.length - 1][3] - pts[0][3]) / 4000, tv = sube / 400 + baja / 600;
    return Math.max(th, tv) + Math.min(th, tv) / 2;
  }
  const horas = (h) => { const m = Math.round(h * 60 / 15) * 15; return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
  function tiemposRuta(r) {
    const P = r.puntos; let im = 0; P.forEach((q, i) => { if (q[2] > P[im][2]) im = i; });
    const subida = tramoMIDE(P.slice(0, im + 1)), resto = P.slice(im);
    const bajada = resto.length > 1 && resto[resto.length - 1][3] - P[im][3] > 400 ? tramoMIDE(resto) : tramoMIDE(P.slice(0, im + 1).reverse().map((q) => [q[0], q[1], q[2], P[im][3] - q[3]]));
    return { subida, bajada };
  }
  // acceso al inicio de la ruta: enlaces para llegar en coche, refugio de salida y autobuses de temporada conocidos
  const BUSES = [
    { lat: 42.679, lon: 0.650, r: 3500, txt: 'En verano, la pista de los Llanos del Hospital a La Besurta se cierra a los coches y hay autobús desde Benasque y los Llanos del Hospital. Consulta fechas y horarios en el Ayuntamiento de Benasque.' },
    { lat: 42.649, lon: -0.06, r: 9000, txt: 'En Semana Santa, verano y puentes, la carretera a la Pradera de Ordesa se cierra a los coches y hay autobús desde Torla. Consulta fechas y horarios en el Parque Nacional de Ordesa y Monte Perdido.' },
  ];
  function accesoRuta(r) {
    const [lon, lat, z] = r.puntos[0], dm = (a, b) => Math.hypot((a.lon - lon) * geo.mLon, (a.lat - lat) * geo.mLat);
    const ref = refugiosDatos.filter((h) => h.guardado).map((h) => ({ h, d: dm(h) })).sort((a, b) => a.d - b.d)[0];
    const bus = BUSES.find((b) => dm(b) < b.r);
    return `<h3>${t('Cómo llegar al inicio')}</h3>
      <p>${ref && ref.d < 350 ? t('La ruta empieza en el {n} ({a} m), al que se llega a pie.', { n: esc(ref.h.nombre), a: fmt(z) }) : t('La ruta empieza a {a} m de altitud.', { a: fmt(z) })}
      <a href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}" target="_blank" rel="noopener">${t('Cómo llegar en coche')} ↗</a> · <a href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=15/${lat}/${lon}" target="_blank" rel="noopener">${t('Ver en OpenStreetMap')} ↗</a></p>
      ${bus ? `<p class="acceso-bus">🚌 ${t(bus.txt)}</p>` : ''}`;
  }
  function rutaHTML(p) {
    const r = rutasDe(p.id)[0]?.ruta; if (!r) return '';
    return `<h3>Recorrido en el mapa</h3>
      <p class="ruta-nombre">${esc(r.nombre)}</p>
      <div class="ruta-datos"><span><b>${km(r.distancia)} km</b>distancia</span><span><b>+${fmt(r.desnivel)} m</b>desnivel acumulado</span><span><b>${fmt(r.max)} m</b>punto más alto</span></div>
      ${(() => { const tm = tiemposRuta(r); return `<div class="ruta-datos ruta-tiempos"><span><b>≈ ${horas(tm.subida)}</b>${t('subida')}</span><span><b>≈ ${horas(tm.bajada)}</b>${t('bajada')}</span><span><b>≈ ${horas(tm.subida + tm.bajada)}</b>${t('en total, sin paradas')}</span></div><p class="ruta-credito">${t('Tiempos estimados con el método MIDE (4 km/h en llano, 400 m/h de subida y 600 m/h de bajada). Varían mucho con la forma física, la nieve y el tiempo.')}</p><p class="ruta-sentido">${t(tm.bajada && r.distancia - r.puntos.reduce((m, q) => (q[2] > m[2] ? q : m))[3] > 400 ? 'Sentido de la marcha: lo marcan las flechas blancas de la línea; la subida va en el color vivo y la bajada, más oscura.' : 'Sentido de la marcha: lo marcan las flechas blancas de la línea, hacia la cima (se baja por el mismo camino).')}</p>`; })()}
      <details class="perfil-det" ${store.get('perfil-oculto') === '1' ? '' : 'open'}><summary>Perfil de altura</summary>${rutasDe(p.id)[0].perfil()}</details>
      <div class="ruta-acciones">
        <button type="button" class="btn-ruta" data-act="plegar">Ver el recorrido a pantalla completa</button>
        <button type="button" class="btn-ruta" data-act="vuelo">Volar por la ruta</button>
        <button type="button" class="btn-ruta btn-suave" id="btn-ruta" aria-pressed="${rutaOn}">${rutaOn ? 'Ocultar la ruta del mapa' : 'Mostrar la ruta en el mapa'}</button>
      </div>
      ${p.id === 'aneto' ? `<h3>Paso de Mahoma</h3><p class="ruta-credito">Vista opcional de detalle de la arista entre la antecima y la cumbre. Relieve: MDT05 del IGN; los bloques de granito son una aproximación visual.</p><div class="ruta-acciones"><button type="button" class="btn-ruta" data-act="vista" data-vista="antecima">Ver desde la antecima</button><button type="button" class="btn-ruta" data-act="vista" data-vista="lateral">Ver desde un lateral</button></div>` : ''}
      ${r.propia ? `<p class="enlace-ruta"><a href="${esc(r.gpx)}" download>Descargar el GPX ↓</a></p>
      <p class="ruta-credito">${t('Track de {a}, autor de Tresmiles, ajustado a los senderos. Es orientativo y no sustituye a un GPS ni a un mapa.', { a: esc(r.autor) })}${r.añadido ? ' ' + t('El último tramo hasta la cima no está en el track: se ha añadido.') : ''}</p>`
      : r.osm ? `<p class="enlace-ruta"><a href="${esc(r.gpx)}" download>Descargar el GPX ↓</a></p>
      <p class="ruta-credito">Recorrido trazado por los senderos de <a href="${esc(r.autorUrl)}" target="_blank" rel="noopener">© OpenStreetMap</a> (licencia ODbL), con altitudes del modelo Copernicus GLO-30. Es orientativo y no sustituye a un GPS ni a un mapa: comprueba el estado de los caminos antes de salir.</p>`
      : `<p class="enlace-ruta"><a href="${esc(r.fuenteUrl)}" target="_blank" rel="noopener">Descargar el GPX y ver la ruta completa en Wikiloc ↗</a></p>
      <p class="ruta-credito">${t('Basada en la ruta de {a} (Wikiloc), corregida por Tresmiles para seguir los senderos. El track original, para descargar, está en su ficha de Wikiloc. Es orientativa y no sustituye a un GPS ni a un mapa.', { a: `<a href="${esc(r.autorUrl)}" target="_blank" rel="noopener">${esc(r.autor)}</a>` })}</p>`}`;
  }
  // — «Otras subidas»: variantes por donde sube la gente, sacadas del mapa de calor (tools/subidas.py → data/subidas/<cumbre>.json) —
  // al tocar una se dibuja en el mapa en morado (una cada vez); son orientativas: la dificultad real hay que mirarla en una guía
  let subidasIdx = null, subidaMesh = null, subidaAct = null;
  const NIVEL_SUBIDA = ['Muy poco frecuentada', 'Poco frecuentada', 'Frecuentada', 'Muy frecuentada'];
  const COLORES_SUB = ['#5aa9ff', '#b98cff', '#3fd1c0', '#ff7fb0'];   // nunca naranja: el naranja es solo de la ruta principal
  function lineaSubida(puntos, color) {
    const pts = puntos.map(([lon, lat]) => { const q = geo.toXZ(lon, lat); return new THREE.Vector3(q.x, geo.heightAt(q.x, q.z) + 18, q.z); });
    const geom = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), Math.min(1500, pts.length * 6), 11, 5, false);
    const mat = new THREE.MeshBasicMaterial({ color, fog: true, transparent: true, opacity: 0.85, depthWrite: false });
    mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ctr = position - normal * 11.0; float dd = distance((modelMatrix * vec4(ctr, 1.0)).xyz, cameraPosition);
      transformed = ctr + normal * clamp(dd * 0.0013, 0.22, 11.0) * 0.75; transformed.y += clamp(dd * 0.0035, 5.0, 24.0) - 18.0;`); };   // fina de cerca y visible de lejos, como la ruta
    mat.customProgramCacheKey = () => 'subida-fina';
    const m = new THREE.Mesh(geom, mat); m.renderOrder = 3; m.frustumCulled = false; return m;
  }
  function subidaSel(sub) {
    if (subidaMesh) { scene.remove(subidaMesh); subidaMesh.geometry.dispose(); subidaMesh.material.dispose(); subidaMesh = null; }
    subidaAct = sub?.id ?? null;
    for (const b of fichaBody.querySelectorAll('.subida[data-id]')) b.setAttribute('aria-pressed', b.dataset.id === subidaAct);
    if (!sub) return;
    const ix = Math.max(0, pintaSubidas.datos?.subidas.indexOf(sub) ?? 0), color = COLORES_SUB[ix % COLORES_SUB.length];
    subidaMesh = lineaSubida(sub.puntos, color); scene.add(subidaMesh);
    { const m = sub.puntos[Math.floor(sub.puntos.length * 0.45)], q = geo.toXZ(m[0], m[1]); subidaMesh.userData.etq = { x: q.x, z: q.z, texto: t('Desde {d}', { d: sub.desde }), color }; }
    // la cámara enseña la subida entera
    const xs = sub.puntos.map(([lon, lat]) => geo.toXZ(lon, lat)), x0 = Math.min(...xs.map((q) => q.x)), x1 = Math.max(...xs.map((q) => q.x)), z0 = Math.min(...xs.map((q) => q.z)), z1 = Math.max(...xs.map((q) => q.z));
    const c = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2); c.y = geo.heightAt(c.x, c.z);
    const a = camState(); flyTo({ t: c, theta: a.theta, phi: 0.9, r: clamp(Math.hypot(x1 - x0, z1 - z0) * 1.3, 3000, 20000) }, { shift: viewShift() });
  }
  async function pintaSubidas(p) {
    const hueco = fichaBody.querySelector('.subidas-hueco'); if (!hueco) return;
    subidasIdx ??= json('data/subidas/index.json').then((l) => new Set(l)).catch(() => new Set());
    if (!(await subidasIdx).has(p.id)) return;
    // fuera las que pasan antes por otra cumbre más alta si la cumbre tiene otras; si no, con aviso (tools/subidas_cumbres.py; p. ej. el Pavots por el Posets)
    const d0 = await json(`data/subidas/${p.id}.json`).catch(() => null);
    const cumb = await (pintaSubidas.cumb ??= json('data/subidas_cumbres.json').catch(() => ({ pasa: {}, quita: [] })));
    const d = d0 && { ...d0, subidas: (d0.subidas ?? []).filter((s) => !cumb.quita.includes(s.id)) };
    if (!d?.subidas?.length || S.active !== p.id) return;
    pintaSubidas.datos = d;
    const r0 = rutasDe(p.id)[0]?.ruta?.puntos?.[0];
    hueco.innerHTML = `<h3>${t('Otras subidas')}</h3>
      <p class="ruta-credito">${t('Por dónde sube la gente, según las trazas GPS públicas de OpenStreetMap. Toca una para verla en el mapa.')}</p>
      <ul class="subidas">${d.subidas.map((s) => {
        const ej = r0 && Math.hypot((s.puntos[0][0] - r0[0]) * geo.mLon, (s.puntos[0][1] - r0[1]) * geo.mLat) < 800;
        return `<li><button type="button" class="subida" data-act="subida" data-id="${s.id}" aria-pressed="false" style="--c:${COLORES_SUB[d.subidas.indexOf(s) % COLORES_SUB.length]}">
          <b>${t('Desde {d}', { d: esc(s.desde) })}</b>${s.por.length ? `<small>${t('por {l}', { l: s.por.map(esc).join(', ') })}</small>` : ''}
          <span class="subida-datos">${km(s.distancia)} km · +${fmt(s.desnivel)} m · ≈ ${horas(tramoMIDE(s.puntos))} ${t('de subida')} · ${t(NIVEL_SUBIDA[s.nivel])}${ej ? ` · ${t('como la ruta de ejemplo')}` : ''}</span>
          ${(cumb.pasa[s.id] ?? []).map(([n, a]) => `<span class="subida-aviso">⚠ ${t('Pasa antes por {c} ({a} m)', { c: esc(n), a: fmt(Math.round(a)) })}</span>`).join('')}
          ${s.hielo.length ? `<span class="subida-aviso">❄ ${t('Pasa por hielo o nieve: crampones y piolet')}</span>` : ''}
          ${s.empinado.length ? `<span class="subida-aviso">⚠ ${t('Tramo muy empinado (más de 30°): puede haber trepada')}</span>` : ''}
        </button></li>`; }).join('')}</ul>
      <p class="ruta-credito">${t('Calculadas automáticamente: son orientativas, no reseñas. Una variante poco frecuentada puede ser una bajada de emergencia o de alguien que se perdió. Antes de ir, consulta una guía.')} <a href="${esc(d.autorUrl)}" target="_blank" rel="noopener">© OpenStreetMap</a></p>`;
  }
  function pintaRuta(id, { animar = true } = {}) {
    for (const [rid, lista] of Object.entries(rutas)) for (const r of lista) r.mostrar(rid === id && rutaOn, { animar });
  }
  fichaBody.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]');
    if (act?.dataset.act === 'plegar') { plegar(true); return; }
    if (act?.dataset.act === 'zonas') { abreZonas(); return; }
    if ((act?.dataset.act === 'zona-web' || act?.dataset.act === 'zona-app') && act.dataset.z === 'bajar') cuentaEvento('tresmiles-hd-clic');
    if (act?.dataset.act === 'zona-web') { zonaWeb(act.dataset.z, act.dataset.id); return; }
    if (act?.dataset.act === 'zona-app') { zonaApp(act.dataset.z, act.dataset.id); return; }
    if (act?.dataset.act === 'glaciar') { eligeGlaciar(act.dataset.id, act.dataset.anio); return; }
    if (act?.dataset.act === 'glaciar-play') { reproduceGlaciar(); return; }
    if (act?.dataset.act === 'subida') { const sub = pintaSubidas.datos?.subidas.find((x) => x.id === act.dataset.id); subidaSel(subidaAct === sub?.id ? null : sub); return; }
    if (act?.dataset.act === 'vuelo') { iniciarVuelo(); return; }
    if (act?.dataset.act === 'panorama') { panorama.abrir(byId[S.active]); return; }
    if (act?.dataset.act === 'compartir') { compartirCumbre(byId[S.active], act); return; }
    if (act?.dataset.act === 'vista') { vistaMahoma(act.dataset.vista); return; }
    if (act?.dataset.act === 'cerca') { vistaCima(S.active); return; }
    if (act?.dataset.act === 'hecho') { marcaHecho(S.active); return; }
    const b = e.target.closest('#btn-ruta'); if (!b) return;
    rutaOn = !rutaOn; b.setAttribute('aria-pressed', rutaOn); b.textContent = rutaOn ? 'Ocultar la ruta del mapa' : 'Mostrar la ruta en el mapa';
    pintaRuta(S.active);
  });
  fichaBody.addEventListener('change', (e) => {
    if (e.target.dataset?.act === 'nieve-mapa') { sonido.fx('toque'); nieveSat.pon?.(e.target.checked); return; }
    if (e.target.dataset?.act !== 'tiempo-mapa') return;
    store.set('tresmiles-tiempo-mapa', e.target.checked ? '1' : '0'); sonido.fx('toque'); if (e.target.checked) salDeClaro();
    const p = byId[S.active], m = p && meteoCache.get(p.id); aplicaTiempo(p, m?.vis ?? null);   // el mismo tiempo que pintó la ficha, con su nieve en el suelo
  });
  fichaBody.addEventListener('click', (e) => {   // tocar un día de la previsión: el mapa muestra ese día
    const b = e.target.closest('[data-dia]'), p = byId[S.active]; if (!b || !p) return;
    diaSel = { id: p.id, i: +b.dataset.dia }; sonido.fx('toque'); salDeClaro(); pintaMeteo(p);
  });
  // — ficha plegable (ver el recorrido con el mapa libre) —
  const tab = $('#ficha-tab'), foldBtn = $('#ficha-fold');
  const aplicaAltura = () => { fichaEl.style.height = !S.plegada && S.sheetH && isMobile() ? `${S.sheetH}px` : ''; };
  function plegar(v, { fly = true } = {}) {
    const p = byId[S.active]; if (!p || S.plegada === v) return;
    if (v === false) pararVuelo(false);
    S.plegada = v;
    document.body.classList.toggle('ficha-plegada', v); fichaEl.classList.toggle('is-folded', v);
    tab.hidden = !v || isMobile(); $('#ficha-tab-name').textContent = p.nombre;
    foldBtn.setAttribute('aria-label', v ? 'Abrir la ficha' : 'Recoger la ficha para ver el recorrido');
    fichaEl.setAttribute('aria-hidden', 'false'); aplicaAltura();
    if (fly && !glaciarSel) flyTo(peakState(p), { shift: viewShift() });   // con un glaciar elegido la cámara se queda en él
    else S.shiftTo = viewShift();
  }
  foldBtn.addEventListener('click', () => { sonido.fx(S.plegada ? 'abrir' : 'cerrar'); plegar(!S.plegada); });
  tab.addEventListener('click', () => { sonido.fx('abrir'); plegar(false); });
  // móvil: arrastrar el asa o la cabecera para subir/bajar la hoja; un toque en la barra plegada la abre
  let arr = null;
  const alturas = () => [54, innerHeight * 0.4, Math.min(innerHeight * 0.66, 620), innerHeight * 0.9];
  for (const el of [fichaEl.querySelector('.ficha-grip'), fichaEl.querySelector('.ficha-head')]) {
    el.addEventListener('pointerdown', (e) => {
      if (!isMobile() || e.target.closest('button')) return;
      arr = { y0: e.clientY, h0: S.plegada ? 54 : fichaEl.getBoundingClientRect().height, moved: false };
      el.setPointerCapture?.(e.pointerId); fichaEl.style.transition = 'none';
    });
    el.addEventListener('pointermove', (e) => {
      if (!arr) return;
      if (Math.abs(e.clientY - arr.y0) > 6) arr.moved = true;
      if (!arr.moved) return;
      const h = clamp(arr.h0 + (arr.y0 - e.clientY), 54, innerHeight * 0.92);
      fichaEl.style.height = `${h}px`; S.sheetH = Math.max(h, 54); S.shiftTo = { x: 0, y: h / 2 };
    });
    const fin = () => {
      if (!arr) return; const a = arr; arr = null; fichaEl.style.transition = '';
      if (!a.moved) { if (S.plegada) plegar(false); return; }
      const h = parseFloat(fichaEl.style.height) || a.h0;
      const snap = alturas().reduce((m, v) => (Math.abs(v - h) < Math.abs(m - h) ? v : m));
      if (snap <= 54) { S.sheetH = null; plegar(true); return; }
      S.sheetH = snap; const estabaPlegada = S.plegada;
      if (estabaPlegada) plegar(false, { fly: false });
      aplicaAltura(); S.shiftTo = viewShift();
      if (estabaPlegada && byId[S.active]) flyTo(peakState(byId[S.active]), { shift: viewShift() });
    };
    el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
  }

  fichaBody.addEventListener('toggle', (e) => { if (e.target.classList?.contains('perfil-det')) store.set('perfil-oculto', e.target.open ? '0' : '1'); }, true);   // el perfil se puede ocultar y se recuerda
  const realidad = EN_APP ? crearRealidad({ esc, abrirFicha: (id) => { panorama.cerrar(); openPeak(id); } }) : null;   // modo cámara (solo en la app)
  // mapa plano (2D): caminos, curvas de nivel y pendientes; mientras está abierto, el 3D no se dibuja
  const plano = crearPlano({ geo, meta, store: relieve, peaks, json, refugios: () => refugiosDatos, fuentes: () => fuentesDatos, pueblos: () => pueblosLista,
    abrirFicha: (id) => openPeak(id), alAbrir: () => { S.plano = true; }, alCerrar: (v) => { S.plano = false; last = performance.now(); if (v?.cambiado) vistaDesdePlano(v); } });
  // al volver del 2D, el 3D queda como el plano: el punto que estaba en el centro de lo que se ve, a la misma escala y con el mismo rumbo (la inclinación, la de antes)
  function vistaDesdePlano(v) {
    if (S.vuelo) pararVuelo(false); S.flight = null;
    const p = geo.toXZ(v.lon, v.lat), s = camState();
    const mpx = 156543.03 * Math.cos(v.lat * Math.PI / 180) / 2 ** v.zoom;
    const r = clamp(mpx * innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))), 30, controls.maxDistance);
    const t = new THREE.Vector3(p.x, geo.heightAt(p.x, p.z), p.z), th = -v.rumbo * Math.PI / 180, sp = Math.sin(s.phi);
    camera.position.set(t.x + r * sp * Math.sin(th), t.y + r * Math.cos(s.phi), t.z + r * sp * Math.cos(th));
    camera.position.y = Math.max(camera.position.y, geo.heightAt(camera.position.x, camera.position.z) + 15);
    controls.target.copy(t); camera.lookAt(t); controls.update();
  }
  // el mapa plano se abre en el punto del relieve que hay en el centro de la pantalla, a la misma escala que se ve en 3D (ahí)
  $('#btn-plano').addEventListener('click', () => {
    const cx = innerWidth / 2 - S.shift.x, cy = innerHeight / 2 - S.shift.y;   // el centro de lo que se ve (con la ficha abierta, la vista está desplazada)
    const pt = puntoDelRelieve(cx, cy) ?? { x: controls.target.x, z: controls.target.z };
    const d = camera.position.distanceTo(new THREE.Vector3(pt.x, geo.heightAt(pt.x, pt.z), pt.z));
    const mpx = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / innerHeight;   // metros por píxel en ese punto
    const z = Math.max(9, Math.min(20, Math.log2(156543.03 * Math.cos(42.7 * Math.PI / 180) / Math.max(0.01, mpx))));
    const p = S.active ? byId[S.active] : null;   // con una cumbre abierta se dibuja su ruta, pero sin mover el mapa
    // y en el mismo sitio de la pantalla, girado como el 3D (camState().theta: hacia dónde está la cámara vista desde el punto; el rumbo es el contrario)
    plano.abrir({ centro: pt, zoom: z, pico: p, encuadra: false, pantalla: { x: cx, y: cy }, rumbo: -camState().theta * 180 / Math.PI });
    ayuda.primeraVez('plano');
  });
  const panorama = crearPanorama({ geo, meta, store: relieve, peaks, abrir: (id) => openPeak(id), esc, camara: realidad ? (res) => realidad.abrir(res) : null,
    nieve: async () => { const m = await cargaNieve(); return m && nieveSat.img ? { img: nieveSat.img, fecha: fechaCorta(m.ultima) } : null; } });   // nieve del satélite para colorear el panorama
  // — perfil de altura interactivo: un punto recorre la ruta en el mapa —
  let perfilT = 0;
  const sobrePerfil = (e) => {
    const svg = e.target.closest?.('.perfil'); if (!svg) return;
    const R = rutasDe(S.active)[0]; if (!R) return;
    clearTimeout(perfilT);
    const d = R.distanciaEn(svg, e.clientX); R.marcarPerfil(svg, d); R.cursor(d);
    if (e.type === 'pointerdown' && e.pointerType !== 'mouse') svg.setPointerCapture?.(e.pointerId);
  };
  const sueltaPerfil = (e) => {
    const svg = e.target.closest?.('.perfil'); if (!svg) return;
    const R = rutasDe(S.active)[0]; if (!R) return;
    const quita = () => { R.marcarPerfil(svg, null); R.cursor(null); };
    if (e.pointerType === 'mouse') quita(); else perfilT = setTimeout(quita, 2500);
  };
  fichaBody.addEventListener('pointerdown', sobrePerfil);
  fichaBody.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) sobrePerfil(e); });
  // con ratón, el montañero se queda mientras el puntero esté sobre el perfil; con el dedo, 2,5 s tras soltar
  fichaBody.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') sueltaPerfil(e); });
  fichaBody.addEventListener('pointercancel', sueltaPerfil);
  fichaBody.addEventListener('pointerout', (e) => { if (e.relatedTarget?.closest?.('.perfil')) return; sueltaPerfil(e); });

  // — vuelo por la ruta —
  const hud = $('#vuelo-hud'), btnVuelo = $('#btn-vuelo');
  function iniciarVuelo() {
    const R = rutasDe(S.active)[0]; if (!R) return;
    if (!rutaOn) { rutaOn = true; pintaRuta(S.active, { animar: false }); const b = $('#btn-ruta'); if (b) { b.setAttribute('aria-pressed', 'true'); b.textContent = 'Ocultar la ruta del mapa'; } }
    else R.mostrar(true, { animar: false });
    if (!S.plegada) plegar(true, { fly: false });
    S.flight = null; controls.enabled = false; S.shiftTo = viewShift();
    S.vuelo = { R, d: 0, vel: R.ruta.distancia / 25, pos: camera.position.clone(), look: controls.target.clone(), dir: null, fin: 0 };
    hud.hidden = false; btnVuelo.setAttribute('aria-pressed', 'true');
  }
  function pararVuelo(volver = true) {
    const V = S.vuelo; if (!V) return;
    S.vuelo = null; V.R.cursor(null); hud.hidden = true; btnVuelo.setAttribute('aria-pressed', 'false');
    controls.enabled = true; controls.update();
    const p = byId[S.active]; if (volver && p) flyTo(peakState(p), { shift: viewShift() });
  }
  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _l = new THREE.Vector3();
  function tickVuelo(dt) {
    const V = S.vuelo, R = V.R, total = R.ruta.distancia;
    if (V.d >= total) { V.fin += dt; if (V.fin > 3) pararVuelo(true); return; }
    V.d = Math.min(total, V.d + V.vel * dt);
    const a = R.en(V.d), b = R.en(V.d + 700);
    _v.copy(b.pos).sub(a.pos); _v.y = 0;
    if (_v.lengthSq() < 1) { if (!V.dir) _v.set(0, 0, -1); else _v.copy(V.dir); }
    _v.normalize(); V.dir = V.dir ? V.dir.lerp(_v, 1 - Math.exp(-dt * 1.4)).normalize() : _v.clone();
    _w.copy(a.pos).addScaledVector(V.dir, -800); _w.y = Math.max(a.pos.y + 400, geo.heightAt(_w.x, _w.z) + 260);
    const k = 1 - Math.exp(-dt * 4);
    V.pos.lerp(_w, k); _l.copy(b.pos); _l.y -= 150; V.look.lerp(_l, k);
    camera.position.copy(V.pos); controls.target.copy(V.look); camera.lookAt(V.look);
    R.cursor(V.d);
    $('#vuelo-txt').textContent = `${(V.d / 1000).toFixed(1).replace('.', ',')} km · ${fmt(Math.round(a.ele))} m`;
  }
  btnVuelo.addEventListener('click', () => { sonido.fx(S.vuelo ? 'desactivar' : 'activar'); S.vuelo ? pararVuelo(true) : iniciarVuelo(); });
  $('#vuelo-stop').addEventListener('click', () => { sonido.fx('desactivar'); pararVuelo(true); });
  canvas.addEventListener('pointerdown', () => { if (S.vuelo) pararVuelo(false); });

  // — carga por zonas: las alturas finas, la ruta y los hitos de un pico se preparan al abrirlo —
  let openTok = 0;
  const preparados = new Map(), zonaCarga = $('#zona-carga');
  const avisoCarga = (txt) => { zonaCarga.textContent = txt ?? ''; zonaCarga.hidden = !txt; };
  // «Compartir» de la ficha: enlace a c/<id> (página fija con la vista previa de la cumbre para WhatsApp, Telegram…; tools/compartir.py), que lleva a ?directo#<id>.
  // En el móvil abre el menú de compartir; si no hay, copia el enlace. Desde la app se comparte la web de Cloudflare.
  async function compartirCumbre(p, boton) {
    if (!p) return;
    const base = EN_APP || !/^https?:$/.test(location.protocol) ? 'https://tresmiles.pages.dev/' : new URL('.', location.href).href;
    const url = `${base}c/${p.id}${EN_INGLES ? '?lang=en' : ''}`;
    const titulo = `${p.nombre} (${fmt(p.altitud)} m)`;
    try { if (navigator.share) { await navigator.share({ title: titulo, text: `${titulo} · ${t('Los tresmiles del Pirineo aragonés en 3D')}`, url }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); } catch { prompt(t('Copia este enlace'), url); return; }
    const txt = boton.textContent; boton.textContent = t('Enlace copiado'); setTimeout(() => { boton.textContent = txt; }, 2000);
  }
  function cargarZona(p) {
    if (!preparados.has(p.id)) preparados.set(p.id, (async () => {
      if (p.menor && !rutaDatos[p.id]) await leeRutas(p);
      const datos = rutaDatos[p.id] ?? [];
      const pts = [p.q]; for (const r of datos) for (const q of r.puntos) pts.push(geo.toXZ(q[0], q[1]));
      await terrain.asegurar(pts, 1);
      p.w = geo.summitNear(p.q.x, p.q.z);   // la cumbre se fija con el relieve general; las rutas ya se apoyan en la pieza de alta resolución
      await cumbres.carga(p.id);
      for (const r of datos) (rutas[p.id] ??= []).push(crearRuta({ scene, geo, ruta: r }));
      { const dif = hitosDatos.filter((h) => h.tipo === 'paso' && (h.picos ?? [h.pico]).includes(p.id) && /funambul|regleta|gato|onso|acrob|clave|cadenas/i.test(h.nombre)).map((h) => geo.toXZ(h.lon, h.lat)); if (dif.length) for (const r of rutas[p.id] ?? []) r.setPasosHito(dif); }   // pasos difíciles con nombre: postura de funambulista
      { const tre = hitosDatos.filter((h) => h.tipo === 'paso' && (h.picos ?? [h.pico]).includes(p.id) && /trepad|chimenea|grado (I|II|III)\b|cadenas|acrob/i.test(`${h.nombre} ${h.nota ?? ''}`)).map((h) => geo.toXZ(h.lon, h.lat)); if (tre.length) for (const r of rutas[p.id] ?? []) r.setTrepadas(tre); }   // pasos de trepada: suben con manos y pies
      { const fi = await cumbres.fichaListo; const cfg = fi?.aneto?.tramo; if (cfg) for (const r of rutas[p.id] ?? []) r.setPaso({ ...cfg, cresta: fi.aneto.cresta }); }   // tramo especial (Paso de Mahoma): se detecta si el recorrido pasa por la arista
      crearHitosDe(p.id);
    })());
    return preparados.get(p.id);
  }
  // cumbre sin ficha todavía: se puede ver la zona (vista previa) y sale «Próximamente»
  function verPrevia(p) {
    if (S.mode !== 'explore') return;
    closeFicha();
    flyTo({ t: new THREE.Vector3(p.w.x, p.w.y - 300, p.w.z), theta: -0.45, phi: 1.0, r: 15000 }, { shift: { x: 0, y: 0 } });
    avisoCarga(t('{n}: próximamente', { n: p.nombre })); clearTimeout(verPrevia.t); verPrevia.t = setTimeout(() => avisoCarga(null), 2600);
  }
  // qué cumbres mira la gente: evento anónimo «tresmiles-cumbre-<id>» en GoatCounter, una vez por cumbre y visita (sessionStorage); tools/visitas.py hace el top
  const cumbresContadas = new Set();
  function cuentaCumbre(p) {
    if (cumbresContadas.has(p.id)) return; cumbresContadas.add(p.id);
    try { const k = 'tresmiles-cumbres-vistas', v = JSON.parse(sessionStorage.getItem(k) || '[]'); if (v.includes(p.id)) return; v.push(p.id); sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento: vale con el Set */ }
    let n = 0; const enviar = () => { if (window.goatcounter?.count) window.goatcounter.count({ path: `tresmiles-cumbre-${p.id}`, title: `Tresmiles: ${p.nombre}`, event: true }); else if (n++ < 30) setTimeout(enviar, 1000); };
    enviar();
  }
  async function openPeak(id, { instant = false, hash = true } = {}) {
    const p = byId[id]; if (!p || !p.activo) return;
    pararVuelo(false); setList(false); if (S.detalle) { S.detalle = false; controls.minDistance = 500; }
    const tok = ++openTok, t = setTimeout(() => avisoCarga('Cargando la zona…'), 300);
    try { await cargarZona(p); } finally { clearTimeout(t); avisoCarga(null); }
    if (tok !== openTok) return;
    if (S.active !== id) sonido.fx(S.active ? 'seleccion' : 'ficha');   // ficha cerrada: soplo + nota; cambio de cumbre: solo el clic
    S.active = id; fauna?.setCentro(p.w.x, p.w.z, p.w.y);
    if (S.plegada) { S.plegada = false; document.body.classList.remove('ficha-plegada'); fichaEl.classList.remove('is-folded'); tab.hidden = true; aplicaAltura(); }
    const conRuta = !!rutasDe(id)[0]; fichaEl.classList.toggle('con-ruta', conRuta); btnVuelo.hidden = !conRuta;
    fichaBody.innerHTML = fichaHTML(p); muestraTab(fichaTab); fichaBody.scrollTop = 0; glosario.marca(fichaBody); cuentaCumbre(p);
    tiempo.set(null); pintaMeteo(p);
    subidaSel(null); pintaSubidas(p); pintaZona(p); glaciarSel = null; glaciares.quitar(); pintaGlaciar(p); pintaNieve(p); pintaAludes(p); pintaTerreno(p); pintaNaturaleza(p);
    $('#ficha-macizo').textContent = macizoName[p.macizo];
    fichaEl.classList.add('is-open'); fichaEl.setAttribute('aria-hidden', 'false'); document.body.classList.add('ficha-open');
    hideHints(); refreshLists();
    fichaEl.focus({ preventScroll: true });
    pintaRuta(null);
    await flyTo(peakState(p), { shift: viewShift(), instant });
    if (S.active === id) pintaRuta(id, { animar: !instant });
    terrain.update(camera, 8);
  }
  // — tresmiles subidos: banderín de Aragón en la cima, aro dorado en el marcador y contador —
  const totalActivas = (menor = false) => peaks.filter((p) => p.activo && !!p.menor === menor).length;
  const textoSubir = (p) => (p?.menor ? 'He subido esta cumbre' : 'He subido este tresmil');
  function resumenHechos(p = null) {
    const menor = !!p?.menor, n = [...hechos].filter((id) => byId[id]?.activo && !!byId[id].menor === menor).length;
    return t(menor ? '{n} de {t} cumbres de menos de 3.000 m subidas' : '{n} de {t} tresmiles subidos', { n, t: totalActivas(menor) });
  }
  function pintaHechos() {
    for (const p of peaks) pinEls.get(p.id)?.classList.toggle('is-hecho', hechos.has(p.id));
    const c = $('#hechos-cuenta'); if (c) c.textContent = resumenHechos();
  }
  function marcaHecho(id) {
    const p = byId[id]; if (!p) return;
    if (hechos.has(id)) { hechos.delete(id); banderines.quita(id); sonido.fx('desactivar'); }
    else { hechos.add(id); banderines.pone(p, true); sonido.fx('activar'); }
    guardarHechos(hechos); pintaHechos();
    const b = fichaBody.querySelector('.btn-hecho');
    if (b) { const on = hechos.has(id); b.setAttribute('aria-pressed', on); b.innerHTML = `<i aria-hidden="true"></i>${on ? 'Subido · banderín puesto' : textoSubir(p)}`; fichaBody.querySelector('.hecho-cuenta').textContent = resumenHechos(p); }
    refreshLists();
  }
  // copia de seguridad: exportar e importar la lista en un archivo
  $('#hechos-exportar')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ app: 'tresmiles', hechos: [...hechos] }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mis-tresmiles.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  $('#hechos-importar')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); const ids = (j.hechos ?? j).filter((id) => byId[id]); for (const id of ids) { hechos.add(id); banderines.pone(byId[id], false); } guardarHechos(hechos); pintaHechos(); refreshLists(); avisoCarga(t('{n} tresmiles importados', { n: ids.length })); setTimeout(() => avisoCarga(null), 2200); }
    catch { avisoCarga('Ese archivo no es una copia de tus tresmiles'); setTimeout(() => avisoCarga(null), 2600); }
    e.target.value = '';
  });
  for (const id of hechos) if (byId[id]) banderines.pone(byId[id], false);
  pintaHechos();

  // vista opcional de detalle del Paso de Mahoma: la cámara se acerca con el vuelo de siempre y el usuario conserva el control
  // vista de cerca de una cima con modelo de Blender (vértice, torre de piedras…): la cámara baja a unas decenas de metros, de frente al modelo, y el usuario conserva el control
  async function vistaCima(id) {
    if (!id) return;
    await cumbres.carga(id); const d = cumbres.ficha()?.[id], e = d?.elementos?.find((x) => x.ancla) ?? d?.elementos?.[0] ?? d?.ancla; if (!e) return;   // sin modelo de Blender: el punto más alto del relieve fino (detalles.json «ancla»)
    pararVuelo(false); if (!S.plegada) plegar(true, { fly: false });
    S.detalle = true; controls.minDistance = 20;
    if (S.sun !== 1) setSun(1);   // luz de mediodía: neutra y alta, deja ver el color de la roca (la de mañana y tarde la tiñe de naranja)
    const Se = e.escala ?? d.escalaModelo ?? 1, t = new THREE.Vector3(e.x, geo.heightAt(e.x, e.z) + 1.3 * Se, e.z);
    // el frente del modelo (−Y en Blender) mira hacia +Z, girado `giro`; si desde ahí la cámara quedaría dentro del relieve, se gira hasta ver despejado
    const r = Math.max(45, 7.5 * Se), phi = 1.2, holgura = (th) => { let m = Infinity; for (let k = 1; k <= 10; k++) { const f = k / 10, x = t.x + r * Math.sin(phi) * Math.sin(th) * f, z = t.z + r * Math.sin(phi) * Math.cos(th) * f; m = Math.min(m, t.y + r * Math.cos(phi) * f - geo.heightAt(x, z)); } return m; };
    let theta = e.giro ?? 0;
    if (holgura(theta) < 6) theta = [1, -1, 2, -2, 3, -3, 4].map((k) => theta + (k * Math.PI) / 4).reduce((a, b) => (holgura(b) > holgura(a) ? b : a));
    flyTo({ t, r, phi, theta }, { dur: 3.2, shift: { x: 0, y: 0 } });
  }
  async function vistaMahoma(cual) {
    if (S.active !== 'aneto') return;
    await cumbres.carga('aneto'); const d = cumbres.ficha()?.aneto; if (!d) return;
    pararVuelo(false); if (!S.plegada) plegar(true, { fly: false });
    S.detalle = true; controls.minDistance = 20;
    const A = d.antecima, B = d.cruz, L = Math.hypot(B.x - A.x, B.z - A.z), u = { x: (B.x - A.x) / L, z: (B.z - A.z) / L };
    let v = { x: u.z, z: -u.x }; if (v.x < 0) v = { x: -v.x, z: -v.z };   // perpendicular, hacia el este
    const gy = (x, z) => geo.heightAt(x, z), mid = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 };
    let t, c;
    if (cual === 'antecima') { t = new THREE.Vector3(A.x + u.x * 24, 0, A.z + u.z * 24); t.y = gy(t.x, t.z) + 3; c = new THREE.Vector3(A.x - u.x * 30, 0, A.z - u.z * 30); c.y = gy(c.x, c.z) + 20; }
    else { t = new THREE.Vector3(mid.x, 0, mid.z); t.y = gy(t.x, t.z); c = new THREE.Vector3(mid.x + v.x * 80, 0, mid.z + v.z * 80); c.y = Math.max(gy(c.x, c.z) + 22, t.y + 28); }
    const o = c.clone().sub(t), r = o.length();
    flyTo({ t, r, phi: Math.min(1.35, Math.acos(clamp(o.y / r, -1, 1))), theta: Math.atan2(o.x, o.z) }, { dur: 3.2, shift: { x: 0, y: 0 } });
  }
  function closeFicha({ fly = false } = {}) {
    subidaSel(null);
    if (!S.active) return;
    S.detalle = false; controls.minDistance = 500;
    const was = S.active; glaciarStop(); glaciarSel = null; glaciares.quitar(); sonido.fx('cerrar'); tiempo.set(null); banderines.setViento(0); callaHasta = performance.now() + 8000; pararVuelo(false); S.active = null; pintaRuta(null);
    S.plegada = false; document.body.classList.remove('ficha-plegada'); fichaEl.classList.remove('is-folded'); tab.hidden = true; btnVuelo.hidden = true; aplicaAltura();
    fichaEl.classList.remove('is-open'); fichaEl.setAttribute('aria-hidden', 'true'); document.body.classList.remove('ficha-open');
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);   // solo si hay #cumbre que quitar (?directo): si no, se borraba el estado de la entrada «de guarda» y el primer «atrás» después de cerrar con la X no hacía nada
    S.shiftTo = { x: 0, y: 0 }; refreshLists();
    pinEls.get(was)?.focus({ preventScroll: true, focusVisible: false });   // el foco vuelve al marcador sin aro ni nombre para quien usa ratón o dedo
    if (fly) goHome();
  }
  fichaBody.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) openPeak(b.dataset.go); });
  fichaBody.addEventListener('click', (e) => { const b = e.target.closest('[data-ftab]'); if (!b) return; muestraTab(b.dataset.ftab); const nav = fichaBody.querySelector('.ficha-tabs'); if (nav && fichaBody.scrollTop > nav.offsetTop) fichaBody.scrollTop = nav.offsetTop; });
  $('#ficha-close').addEventListener('click', () => closeFicha());
  // — cerrar lo que esté abierto, de arriba abajo: Esc en el ordenador y el botón «atrás» del móvil (antes «atrás» sacaba de la web o cerraba la app) —
  const segPanel = () => document.getElementById('seg-panel');
  const algoAbierto = () => plano.abierto() || !!realidad?.abierto() || panorama.abierto() || $('#about').open || palabras.abierto() || document.getElementById('zonas')?.open || (segPanel() && !segPanel().hidden) || S.vuelo || !listEl.hidden || !$('#filters').hidden || !!S.active;
  function cierraUno() {
    if (realidad?.abierto()) { realidad.cerrar(); return true; }   // la cámara, encima del panorama
    if (panorama.enCompleta()) { panorama.salCompleta(); return true; }   // el panorama va encima de todo: primero sale de la pantalla completa, luego se cierra
    if (panorama.abierto()) { panorama.cerrar(); return true; }
    if (plano.abierto()) { plano.cerrar(); return true; }   // el mapa plano: «atrás» vuelve al 3D
    if (document.getElementById('zonas')?.open) { document.getElementById('zonas').close(); return true; }
    if (palabras.abierto()) { palabras.cerrar(); return true; }
    if ($('#about').open) { $('#about').close(); return true; }
    if (segPanel() && !segPanel().hidden) { segPanel().querySelector('.seg-cerrar')?.click(); return true; }
    if (S.vuelo) { pararVuelo(true); return true; }
    if (!listEl.hidden) { setList(false); return true; }
    if (!$('#filters').hidden) { cierraFiltros(); return true; }
    if (S.active) { closeFicha(); return true; }
    return false;
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape') cierraUno(); });
  // historial: mientras haya algo abierto hay una entrada «de guarda»; «atrás» la gasta y cierra una cosa (si queda algo abierto, se vuelve a poner)
  let guarda = false, ignoraPop = false;
  addEventListener('popstate', () => { if (ignoraPop) { ignoraPop = false; return; } if (guarda) { guarda = false; cierraUno(); } });
  setInterval(() => {
    const abierto = algoAbierto();
    if (abierto && !guarda) { history.pushState({ tresmiles: 1 }, '', location.href); guarda = true; }
    else if (!abierto && guarda && history.state?.tresmiles) { guarda = false; ignoraPop = true; history.back(); }   // se cerró con el dedo: se quita la guarda
  }, 300);
  $('#filters-cerrar').addEventListener('click', () => { sonido.fx('cerrar'); cierraFiltros(); });
  const goHome = () => { glaciarStop(); glaciarSel = null; glaciares.quitar(); tiempo.set(null); banderines.setViento(0); S.detalle = false; controls.minDistance = 500; pararVuelo(false); S.active = null; if (pDef) fauna?.setCentro(pDef.w.x, pDef.w.z); pintaRuta(null); btnVuelo.hidden = true; refreshLists(); return flyTo(HOME, { shift: { x: 0, y: 0 } }); };
  $('#btn-home').addEventListener('click', () => { if (S.mode === 'explore') { sonido.fx('inicio'); closeFicha(); goHome(); } });
  $('#brand').addEventListener('click', (e) => { e.preventDefault(); if (S.mode === 'explore') { sonido.fx('inicio'); closeFicha(); goHome(); } });

  // — luz —
  // posición del sol ahora en el centro del mapa (fórmulas de baja precisión del Almanaque Náutico; sobra para la luz): acimut desde el norte y elevación, en grados
  const horaPrueba = () => { const d = new Date(), h = params.get('hora'); if (h != null) d.setHours(+h, 0, 0); return d; };   // ?hora=22: probar la luz «Hora real» a otra hora
  function solAhora(d = horaPrueba(), lat = 42.6, lon = 0.3) {
    const rad = Math.PI / 180, n = d.getTime() / 864e5 - 10957.5, g = ((357.528 + 0.9856003 * n) % 360) * rad;
    const lam = ((280.46 + 0.9856474 * n) % 360 + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, eps = (23.439 - 4e-7 * n) * rad;
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    const H = ((280.46061837 + 360.98564736629 * n + lon) * rad - ra), la = lat * rad;
    const el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
    const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
    return { el: el / rad, az: ((az / rad) % 360 + 360) % 360 };
  }
  // la luz «Hora real»: de día, el sol real (con su color según lo alto que esté) y el aspecto de mañana, mediodía o tarde; de noche, luna fría y estrellas
  function solReal() {
    const { el, az } = solAhora(), noche = el < -5, s = SUN[3];
    if (noche) Object.assign(s, { az: (az + 180) % 360, el: 38, col: '#a9b9dd', k: 0.32 });
    else Object.assign(s, { az, el: Math.max(7, el), col: el < 10 ? '#ffbf86' : el < 25 ? '#ffd7a8' : '#ffe9c8', k: el < 2 ? 0.7 : 1.0 });
    return noche ? 3 : el < 16 ? (az < 180 ? 0 : 2) : 1;
  }
  function setSun(i) {
    S.sun = i;
    const vista = i === 3 ? solReal() : i; S.noche = vista === 3; S.claro = i === 4; tiempo.despejado = S.claro;
    const s = SUN[i], az = (s.az * Math.PI) / 180, el = (s.el * Math.PI) / 180;
    sun.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(1000);
    lagos?.setSol(sun.position, s.col);
    S.look.to = LOOK[vista]; sky.material.uniforms.uSunDir.value.copy(sun.position).normalize();
    S.bruma.to = BRUMA[vista];   // mar de nubes por la mañana, calima suave a mediodía, bruma dorada por la tarde
    sun.color.set(s.col); S.solK = s.k * 0.62 * Math.PI * (s.el < 30 ? 1.25 : 1); sun.intensity = S.solK;
    $('#light-name').textContent = s.nombre; $('#btn-light').setAttribute('aria-label', t('Cambiar la luz: {n}', { n: t(s.nombre).toLowerCase() }));
  }
  $('#btn-light').addEventListener('click', (e) => {
    sonido.fx('toque');
    setSun((S.sun + 1) % SUN.length); store.set('tresmiles-luz', String(S.sun)); const b = e.currentTarget; b.classList.add('show-tip'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show-tip'), 1600);
  });
  setSun(+(store.get('tresmiles-luz') ?? 3) % SUN.length || 0);   // por defecto, la hora real
  // la luz «Claro» quita nubes, lluvia y nieve: si se pide ver el tiempo de un día en el mapa, se pasa a la de mediodía (si no, no se vería nada)
  function salDeClaro() { if (S.sun !== 4) return; setSun(1); store.set('tresmiles-luz', '1'); const b = $('#btn-light'); b.classList.add('show-tip'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show-tip'), 2200); }
  setInterval(() => { if (S.sun === 3) setSun(3); }, 60e3);

  // — «Por dónde pasa la gente»: mapa de calor de las trazas GPS públicas de OpenStreetMap (tools/build_calor.py), pintado sobre el relieve por zonas —
  // ayuda a ver los caminos más pisados (por ejemplo, para volver a una senda conocida si te sales de la ruta); no dice si un paso es seguro.
  // Cada PNG lleva en rojo la densidad (log de las trazas) y en verde el tipo de vía de OSM (carretera / pista): las carreteras se dicen, no se quitan.
  fetch(`data/calor/index.json?dv=${window.DATOS_V || 0}`).then((r) => (r.ok ? r.json() : null)).then((idx) => {
    // hay más zonas (≈50) que texturas en el sombreado (NCALOR): se cargan solo las más cercanas al punto que se mira, como el relieve, y se sueltan las lejanas
    const zonas = Object.values(idx ?? {}); if (!zonas.length) return;
    const b = $('#btn-calor'); b.hidden = false;
    const K = terrain.clima, lienzo = document.createElement('canvas'), cx = lienzo.getContext('2d', { willReadFrequently: true }); lienzo.width = lienzo.height = 9;
    zonas.forEach((z) => { const [w, s, e, n] = z.caja, a = geo.toXZ(w, n), c = geo.toXZ(e, s); z.b = [a.x, a.z, c.x, c.z]; z.datos_png = z.datos; z.datos = null; });
    let on = false, tf = null, tReparto = 0;
    const ranura = Array(NCALOR).fill(null);   // zona que ocupa cada textura del sombreado
    const cargaZona = (z) => (z.cargando ??= new Promise((res) => {
      const img = new Image(); img.onload = () => { z.tx = new THREE.Texture(img); z.tx.colorSpace = THREE.NoColorSpace; z.tx.needsUpdate = true; z.img = img; res(); }; img.onerror = () => res();
      img.src = `${z.png}?dv=${window.DATOS_V || 0}`;
    }));
    const lejos = (z, x, y) => Math.hypot(Math.max(z.b[0] - x, 0, x - z.b[2]), Math.max(z.b[1] - y, 0, y - z.b[3]));   // del punto al recuadro (0 si está dentro)
    async function reparto() {
      const tg = controls.target, cerca = zonas.map((z) => ({ z, d: lejos(z, tg.x, tg.z) })).filter((o) => o.d < 30000).sort((a, b) => a.d - b.d).slice(0, NCALOR).map((o) => o.z);
      await Promise.all(cerca.map(cargaZona));
      for (let i = 0; i < NCALOR; i++) if (ranura[i] && !cerca.includes(ranura[i])) ranura[i] = null;
      for (const z of cerca) if (z.tx && !ranura.includes(z)) ranura[ranura.indexOf(null)] = z;
      ranura.forEach((z, i) => { K.uCalor.value[i] = z?.tx ?? null; if (z) K.uCalorB.value[i].set(...z.b); else K.uCalorB.value[i].set(1e9, 1e9, 1e9, 1e9); });
      // memoria: se sueltan las texturas de zonas a más de 60 km
      for (const z of zonas) if (z.tx && !ranura.includes(z) && lejos(z, tg.x, tg.z) > 60000) { z.tx.dispose(); z.tx = z.img = null; z.cargando = null; }
    }
    setInterval(() => { if (on && performance.now() - tReparto > 1500) { tReparto = performance.now(); reparto(); } }, 500);
    const carga = () => reparto();
    // lo que hay en un punto (±40 m, el dedo no es preciso), de <zona>-datos.png (se carga al primer toque): trazas completas (las públicas; el máximo,
    // porque cada una ya cuenta una vez por píxel) y puntos sueltos de trazas privadas (la suma); el tipo de vía, del PNG de la capa
    const px9 = (img, u, v) => { cx.clearRect(0, 0, 9, 9); cx.drawImage(img, u, v, 9, 9, 0, 0, 9, 9); return cx.getImageData(0, 0, 9, 9).data; };
    calor.leer = async (x, z0) => {
      if (!on) return null;
      for (const z of zonas) {
        const [x0, zz0, x1, zz1] = z.b; if (!z.img || x < x0 || x > x1 || z0 < zz0 || z0 > zz1) continue;
        z.datos ??= new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = `${z.datos_png}?dv=${window.DATOS_V || 0}`; });
        const dat = await z.datos; if (!dat) return null;
        const u = Math.round((x - x0) / (x1 - x0) * dat.width) - 4, v = Math.round((z0 - zz0) / (zz1 - zz0) * dat.height) - 4;
        const d = px9(dat, u, v); let trazas = 0, puntos = 0;
        for (let k = 0; k < d.length; k += 4) { trazas = Math.max(trazas, d[k]); puntos += d[k + 1] * 256 + d[k + 2]; }
        if (!trazas && puntos < 3) return null;
        const c = px9(z.img, u, v); let g = 0, r = 0; for (let k = 0; k < c.length; k += 4) if (c[k] > r) { r = c[k]; g = c[k + 1]; }
        const pasadas = trazas + puntos / 40;   // a pie, un GPS deja varias decenas de puntos al cruzar 90 m
        return { trazas, puntos, nivel: pasadas >= 40 ? 3 : pasadas >= 10 ? 2 : pasadas >= 2.5 ? 1 : 0, via: g > 190 ? 'carretera' : g > 64 ? 'pista' : null };
      }
      return null;
    };
    const fundido = (to) => { cancelAnimationFrame(tf); const v0 = K.uCalorK.value, t0 = performance.now(); const paso = (t) => { const k = Math.min(1, (t - t0) / 600); K.uCalorK.value = v0 + (to - v0) * k; COLOR_RUTA.actual.lerpColors(COLOR_RUTA.naranja, COLOR_RUTA.verde, K.uCalorK.value); if (k < 1) tf = requestAnimationFrame(paso); }; tf = requestAnimationFrame(paso); };
    const pon = async (v) => {
      on = calor.on = v; b.setAttribute('aria-pressed', on); store.set('tresmiles-calor', on ? '1' : '0');
      if (on) await carga();
      if (on !== v) return;
      fundido(on ? 1 : 0);
    };
    b.addEventListener('click', () => { sonido.fx('toque'); pon(!on); if (on) ayuda.primeraVez('calor'); b.classList.add('show-tip'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show-tip'), 1600); });
    if (store.get('tresmiles-calor') === '1') pon(true);
  }).catch(() => {});

  // — «Nieve ahora»: dónde hay nieve según el satélite Sentinel-2 (tools/nieve_ahora.py, cada día): capa sobre el relieve y sección en la ficha —
  const nieveJson = async () => {
    for (const b of NIEVE_BASES) {
      try { const r = await fetch(`${b}data/nieve/nieve.json?dv=${window.DATOS_V || 0}`, { cache: 'no-cache', signal: AbortSignal.timeout?.(6000) }); if (r.ok) return { base: b, m: await r.json() }; } catch {}
    }
    return null;
  };
  const cargaNieve = () => (nieveSat.carga ??= nieveJson().then((o) => new Promise((res) => {
    if (!o) return res(null);
    const { base, m } = o;
    const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => {
      nieveSat.meta = m; nieveSat.img = img;
      const tx = new THREE.Texture(img); tx.colorSpace = THREE.NoColorSpace; tx.flipY = false; tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true;
      const [w, sur, e, n] = m.caja, a = geo.toXZ(w, n), c = geo.toXZ(e, sur);
      terrain.clima.uNieve.value = tx; terrain.clima.uNieveB.value.set(a.x, a.z, c.x, c.z); res(m);
      if (m.finos?.length) terrain.nieveFina = { base, f: m.ultima, lista: new Set(m.finos) };   // trozos finos (20 m) por bloque: terrain.js los carga cerca
    };
    img.onerror = () => res(null); img.src = `${base}data/nieve/nieve.png?f=${m.ultima}`;   // la imagen cambia con la fecha (la caché no la repite)
  })).catch(() => null));
  {
    const b = $('#btn-nieve'); let tf = null;
    const fundido = (to) => { cancelAnimationFrame(tf); const K = terrain.clima.uNieveK, v0 = K.value, t0 = performance.now(); const paso = (t) => { const k = Math.min(1, (t - t0) / 700); K.value = v0 + (to - v0) * k; if (k < 1) tf = requestAnimationFrame(paso); }; tf = requestAnimationFrame(paso); };
    nieveSat.pon = async (v) => {
      nieveSat.on = v; b.setAttribute('aria-pressed', v); store.set('tresmiles-nieve', v ? '1' : '0');
      if (v && !(await cargaNieve())) { nieveSat.on = false; b.setAttribute('aria-pressed', false); return; }
      if (nieveSat.on !== v) return;
      $('#nieve-tip').textContent = v && nieveSat.meta ? t('Nieve ahora · satélite hasta el {f}', { f: fechaCorta(nieveSat.meta.ultima) }) : t('Nieve ahora (satélite)');
      fundido(v ? 1 : 0);
      fichaBody.querySelectorAll('[data-act="nieve-mapa"]').forEach((c) => { c.checked = v; });
    };
    b.addEventListener('click', () => { sonido.fx('toque'); if (!nieveSat.on) ayuda.primeraVez('nieve'); nieveSat.pon(!nieveSat.on); b.classList.add('show-tip'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show-tip'), 2200); });
    fetch(`data/nieve/nieve.json?dv=${window.DATOS_V || 0}`, { method: 'HEAD', cache: 'no-cache' }).then((r) => { if (r.ok || EN_APP) { b.hidden = false; if (store.get('tresmiles-nieve') === '1') nieveSat.pon(true); } }).catch(() => { if (EN_APP) b.hidden = false; });
  }
  function fechaCorta(f) { return new Date(f + 'T12:00').toLocaleDateString(EN_INGLES ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'long' }); }
  // lee la máscara alrededor de un punto: [{x, z, r (fracción de nieve 0–1), visto, edad (días)}] cada ~35-45 m dentro de «radio» metros
  const lienzoNieve = document.createElement('canvas'), cxNieve = lienzoNieve.getContext('2d', { willReadFrequently: true });
  function nieveAlrededor(lon, lat, radio) {
    const m = nieveSat.meta, img = nieveSat.img; if (!m || !img) return null;
    const [w, sur, e, n] = m.caja, dLon = radio / (111320 * Math.cos((lat * Math.PI) / 180)), dLat = radio / 111132;
    const u0 = Math.floor(((lon - dLon - w) / (e - w)) * m.ancho), u1 = Math.ceil(((lon + dLon - w) / (e - w)) * m.ancho);
    const v0 = Math.floor(((n - lat - dLat) / (n - sur)) * m.alto), v1 = Math.ceil(((n - lat + dLat) / (n - sur)) * m.alto);
    if (u1 < 0 || v1 < 0 || u0 >= m.ancho || v0 >= m.alto) return null;
    const W = u1 - u0 + 1, H = v1 - v0 + 1; lienzoNieve.width = W; lienzoNieve.height = H;
    cxNieve.clearRect(0, 0, W, H); cxNieve.drawImage(img, u0, v0, W, H, 0, 0, W, H);
    const d = cxNieve.getImageData(0, 0, W, H).data, out = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const lo = w + ((u0 + i + 0.5) / m.ancho) * (e - w), la = n - ((v0 + j + 0.5) / m.alto) * (n - sur);
      const k = (j * W + i) * 4, q = geo.toXZ(lo, la), c = geo.toXZ(lon, lat);
      if (Math.hypot(q.x - c.x, q.z - c.z) > radio) continue;
      out.push({ x: q.x, z: q.z, r: d[k] / 250, visto: d[k + 1] > 127, edad: d[k + 2] });
    }
    return out;
  }
  // lector directo de la máscara en un recuadro lon/lat: (lon, lat) → {r, visto, edad} del píxel
  function nieveCaja(w0, s0, e0, n0) {
    const m = nieveSat.meta, img = nieveSat.img; if (!m || !img) return null;
    const [w, sur, e, n] = m.caja, px = (lon) => Math.floor(((lon - w) / (e - w)) * m.ancho), py = (lat) => Math.floor(((n - lat) / (n - sur)) * m.alto);
    const u0 = Math.max(0, px(w0) - 1), u1 = Math.min(m.ancho - 1, px(e0) + 1), v0 = Math.max(0, py(n0) - 1), v1 = Math.min(m.alto - 1, py(s0) + 1);
    if (u1 < u0 || v1 < v0) return null;
    const W = u1 - u0 + 1, H = v1 - v0 + 1; lienzoNieve.width = W; lienzoNieve.height = H; cxNieve.drawImage(img, u0, v0, W, H, 0, 0, W, H);
    const d = cxNieve.getImageData(0, 0, W, H).data;
    return (lon, lat) => { const i = px(lon) - u0, j = py(lat) - v0; if (i < 0 || j < 0 || i >= W || j >= H) return null; const k = (j * W + i) * 4; return { r: d[k] / 250, visto: d[k + 1] > 127, edad: d[k + 2] }; };
  }
  // cota de nieve de la zona por caras (tools/nieve_ahora.py: bloque del relieve de ~12 × 16 km), si se ha podido calcular; si no, ''
  function cotaZona(p, m) {
    const M = terrain.meta, bi = Math.floor((p.lon - M.lon0) / M.step / M.chunk) - (M.iw ?? 0), bj = Math.floor((M.lat0 - p.lat) / M.step / M.chunk), co = m.cotas?.[`${bi}_${bj}`];
    if (!co || co['0'] == null || co['4'] == null) return '';
    const f = (h) => Number(h).toLocaleString(EN_INGLES ? 'en' : 'es');
    // «fondo»: en esas caras la nieve llega hasta lo más bajo del bloque (el fondo de los valles): no se sabe dónde empieza, solo que es ahí o más abajo
    const fn = co.fondo?.includes('0'), fs = co.fondo?.includes('4');
    if (fn && fs) return t('En la zona hay nieve hasta el fondo de los valles (unos {h} m) en todas las caras.', { h: f(Math.min(co['0'], co['4'])) });
    if (fn) return t('En la zona hay nieve hasta el fondo de los valles (unos {n} m) en las caras norte; en las sur empieza hacia los {s} m.', { n: f(co['0']), s: f(co['4']) });
    return co['0'] === co['4'] ? t('En la zona la nieve empieza hacia los {h} m en todas las caras.', { h: f(co['0']) }) : t('En la zona la nieve empieza hacia los {n} m en las caras norte y los {s} m en las sur.', { n: f(co['0']), s: f(co['4']) });
  }
  // — nieve MEDIDA: estaciones automáticas del SAIH Ebro (tools/nieve_estaciones.py → data/nieve/estaciones.json, dos veces al día) —
  // cada estación trae lo medido (cm) y lo que da nuestro cálculo (nieveSuelo) en ese punto: así se sabe cuánto se equivoca el modelo en la zona
  let estNieveP = null, estNieve = null;   // estNieve: la lista ya cargada (para pintar sin esperar)
  const cargaEstaciones = () => (estNieveP ??= (async () => {
    for (const b of NIEVE_BASES) {
      try { const r = await fetch(`${b}data/nieve/estaciones.json?h=${Math.floor(Date.now() / 36e5)}`, { cache: 'no-cache', signal: AbortSignal.timeout?.(10000) }); if (r.ok) return (estNieve = (await r.json()).estaciones ?? []); } catch {}
    }
    setTimeout(() => { estNieveP = null; }, 60e3);   // sin conexión o muy lenta: se vuelve a intentar al minuto (no se queda vacía para siempre)
    return [];
  })());
  const kmEntre = (la1, lo1, la2, lo2) => { const R = Math.PI / 180; return 6371 * Math.hypot((lo2 - lo1) * R * Math.cos((la1 + la2) / 2 * R), (la2 - la1) * R); };
  // estaciones a menos de 20 km de la cumbre, la más cercana primero, con medida de los 3 últimos días
  const estacionesCerca = (p, L) => (L || []).map((e) => ({ ...e, km: kmEntre(p.lat, p.lon, e.lat, e.lon) }))
    .filter((e) => e.km <= 20 && Date.now() - Date.parse(e.fecha) < 3.5 * 864e5).sort((a, b) => a.km - b.km);
  // cuánto hay que multiplicar el espesor del modelo: medido / modelo en esas estaciones, media geométrica con más peso la más cercana (1/d²).
  // Cada estación cuenta entre ×0,5 y ×2 (un sensor raro no dispara la cumbre); sin estaciones con modelo ≥ 10 cm, sin corrección
  function factorNieve(cerca) {
    const v = cerca.filter((e) => e.modelo >= 10); if (!v.length) return null;
    let s = 0, w = 0; for (const e of v) { const k = 1 / Math.max(1, e.km) ** 2; s += k * Math.log(Math.min(2, Math.max(0.5, Math.max(1, e.cm) / e.modelo))); w += k; }
    return Math.exp(s / w);
  }
  const corrige = (cm, f) => (cm == null || !f ? cm : Math.round(cm * f));
  const cuandoMedida = (f) => { const d = Math.round((Date.parse(new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' })) - Date.parse(f.slice(0, 10))) / 864e5);
    return d <= 0 ? t('hoy') : d === 1 ? t('ayer') : t('el {f}', { f: fechaCorta(f.slice(0, 10)) }); };
  async function pintaNieve(p) {
    const hueco = fichaBody.querySelector('.nieve-hueco'); if (!hueco || !p) return;
    const m = await cargaNieve(); if (!m || S.active !== p.id) { hueco.innerHTML = ''; return; }
    const cima = nieveAlrededor(p.lon, p.lat, 90), zona = nieveAlrededor(p.lon, p.lat, 2500);
    if (!cima?.length || !zona?.length) { hueco.innerHTML = ''; return; }
    const vistos = cima.filter((c) => c.visto);
    let txt;
    if (!vistos.length) txt = t('Las nubes no han dejado ver la cumbre en los últimos {d} días.', { d: 20 });
    else {
      const f = vistos.reduce((a, c) => a + c.r, 0) / vistos.length, edad = Math.min(...vistos.map((c) => c.edad));
      txt = t(f > 0.5 ? 'La cumbre tiene nieve.' : f > 0.12 ? 'Hay manchas de nieve en la cumbre.' : 'La cumbre está sin nieve.') + ' ' +
        (edad >= 254 ? t('(estimado: las nubes no la han dejado ver; según la cota de nieve de la zona en su cara)') : t(edad <= 1 ? '(visto ayer u hoy)' : '(visto hace {d} días)', { d: edad }));
      // desde qué altitud hay nieve alrededor (2,5 km): el 10 % más bajo de los puntos con nieve, por encima de las manchas sueltas
      const alt = zona.filter((c) => c.visto && c.r > 0.5).map((c) => geo.heightAt(c.x, c.z) / EXAG).sort((a, b) => a - b);
      if (cotaZona(p, m)) txt += ' ' + cotaZona(p, m);
      else if (alt.length > 6) txt += ' ' + t('Alrededor hay nieve desde unos {h} m (en las caras norte suele bajar más).', { h: Math.round(alt[Math.floor(alt.length * 0.1)] / 50) * 50 });
      else if (f <= 0.12) txt += ' ' + t('Tampoco hay nieve alrededor.');
    }
    // espesor en la cima hoy (modelo de Open-Meteo y balance de 14 días, el mismo que el del tiempo de la ficha): el satélite ve si hay nieve, no cuánta
    const cerca = estacionesCerca(p, await cargaEstaciones()), fac = factorNieve(cerca); if (S.active !== p.id) return;
    const mt = meteoCache.get(p.id), cm = corrige(mt?.n ? nieveSuelo(mt.n, new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' })) : null, fac);
    if (cm != null) txt += ' ' + (cm >= 3 ? t(fac ? 'Espesor calculado en la cima: unos {c} cm (modelo meteorológico corregido con lo que miden las estaciones de nieve cercanas; orientativo: el viento la acumula en unos sitios y la barre en otros).' : 'Espesor calculado en la cima: unos {c} cm (modelo meteorológico, orientativo: el viento la acumula en unos sitios y la barre en otros).', { c: cm < 20 ? Math.round(cm) : Math.round(cm / 5) * 5 }) : t('El modelo meteorológico no calcula nieve acumulada en la cima.'));
    const e0 = cerca[0];
    if (e0) txt += ' ' + t('Medido {d} en la estación de nieve de {n} ({a} m, a {k} km): {c} cm.', { d: cuandoMedida(e0.fecha), n: e0.nombre, a: fmt(e0.alt), k: Math.round(e0.km), c: e0.cm });
    // por la ruta: el primer punto de la subida con nieve
    const ruta = rutasDe(p.id)[0]?.ruta?.puntos;
    if (ruta?.length && vistos.length) {
      let top = 0; ruta.forEach((q, i) => { if (q[2] > ruta[top][2]) top = i; });
      const sube = ruta.slice(0, top + 1), lect = nieveCaja(Math.min(...sube.map((q) => q[0])), Math.min(...sube.map((q) => q[1])), Math.max(...sube.map((q) => q[0])), Math.max(...sube.map((q) => q[1])));
      if (lect) for (let i = 0; i <= top; i += Math.max(1, Math.floor(top / 600))) {
        const c = lect(ruta[i][0], ruta[i][1]);
        if (c?.visto && c.r > 0.5) { txt += ' ' + t('La ruta pisa nieve desde unos {h} m, a {k} km del inicio.', { h: Math.round(ruta[i][2] / 50) * 50, k: (ruta[i][3] / 1000).toLocaleString(EN_INGLES ? 'en' : 'es', { maximumFractionDigits: 1 }) }); break; }
      }
    }
    (fichaBody.querySelector('.nieve-hueco') ?? hueco).innerHTML = `<h3>${t('Nieve ahora')}</h3><p>${txt}</p>
      <label class="meteo-mapa"><input type="checkbox" data-act="nieve-mapa"${nieveSat.on ? ' checked' : ''}><span>${t('Ver la nieve en el mapa')}</span></label>
      <p class="ruta-credito">${t('Satélite Sentinel-2 de Copernicus: para cada punto, la última imagen sin nubes (la más reciente, del {f}). Ve si hay nieve, no cómo está: puede estar dura o helada; con nieve, crampones y piolet.', { f: fechaCorta(m.ultima) })}</p>${e0 ? `<p class="ruta-credito">${t('Estaciones de nieve: {o}, datos provisionales.', { o: '<a href="https://www.saihebro.com/tiempo-real/mapa-telenivometros-TN1-pirineos" target="_blank" rel="noopener">SAIH Ebro (Confederación Hidrográfica del Ebro)</a>' })}</p>` : ''}`;
  }

  if (!SIN_APK) { $('#descarga-app').hidden = false; $('#descarga-minima').hidden = false; }   // enlace de la portada para bajar la app
  iniciaNovedades({ t, EN_INGLES, store, EN_APP, SIN_APK, APK_URL, APK_MIN_URL, datoJson: json });   // versión de la app y aviso de versión nueva (js/novedades.js, data/app.json)

  // — contador de visitas (solo en la web): el total de GoatCounter, si la cuenta permite el contador público (Ajustes → «Allow adding visitor counts») —
  // la cuenta es compartida (Bolsa de Horas en «/», otras webs…): se cuenta «/tresmiles» (todas las visitas desde el 24-10-2026) (sin «start», GoatCounter solo da los últimos 7 días)
  // más VISITAS_ANTES, las de Tresmiles anteriores, que GoatCounter guardó como páginas sueltas («/tresmiles/?intro=», «/?intro=», «/tresmiles/?r=…»)
  const VISITAS_ANTES = 141;   // filtro «Tresmiles» del panel el 24-10-2026: 151 en total, menos las 10 que ya estaban en «/tresmiles»
  if (!EN_APP) fetch('https://skyllion.goatcounter.com/counter/%2Ftresmiles.json?start=2026-10-01').then((r) => (r.ok ? r.json() : null)).then((d) => {
    const n = Number(String(d?.count ?? '').replace(/\D/g, '') || 0) + VISITAS_ANTES; if (!n) return;
    // desde 1.000: «1K», «1,2K», «12K» (redondeado hacia abajo, nunca más de las que hay); el número exacto en el title
    const fmt = (x, d = 0) => new Intl.NumberFormat(EN_INGLES ? 'en-GB' : 'es-ES', { maximumFractionDigits: d }).format(x);
    const corto = n < 1000 ? fmt(n) : n < 10000 ? fmt(Math.floor(n / 100) / 10, 1) + 'K' : fmt(Math.floor(n / 1000)) + 'K';
    const el = $('#visitas'); el.textContent = t('{n} visitas', { n: corto }); el.title = t('Visitas a la web (GoatCounter, sin cookies)') + (n >= 1000 ? ' · ' + fmt(n) : ''); el.hidden = false;
  }).catch(() => {});

  // — «Dónde estoy» (solo en la app): GPS y brújula (js/ubicacion.js) —
  if (EN_APP) { const b = $('#btn-ubicacion'); b.hidden = false; b.addEventListener('click', () => ayuda.primeraVez('ubicacion')); crearUbicacion({ scene, geo, controls, camState, applyState, flyTo, boton: b, botonPanorama: $('#btn-pan-aqui'), abrePanorama: (x, z) => panorama.abrir({ id: null, nombre: t('tu posición'), q: { x, z } }, { desdeAqui: true, brujula: true }), picos: peaks.filter((p) => !p.menor), picoAbierto: () => (S.active ? byId[S.active] : null) }); }

  // — «Mis zonas» (solo en la app): catálogo de paquetes de zona (data/paquetes.json, tools/publicar_paquete.py), descargar con wifi, ver y borrar —
  // en la app el catálogo de dentro de la APK se queda viejo: con conexión se lee el de la web (Cloudflare y, si falla —fútbol—, GitHub Pages; las dos dan CORS *)
  const catRemoto = (u) => fetch(u, { cache: 'no-cache', signal: AbortSignal.timeout?.(6000) }).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((d) => (Array.isArray(d) && d.length ? d : Promise.reject('vacío')));
  const catalogoZonas = (EN_APP ? catRemoto('https://tresmiles.pages.dev/data/paquetes.json').catch(() => catRemoto('https://skyllion666-coder.github.io/tresmiles/data/paquetes.json')) : Promise.reject())
    .catch(() => json('data/paquetes.json')).catch(() => []);
  catalogoZonas.then((c) => { catZ = c; refreshLists(); pintaAvisoZonas(); });
  const zonasDlg = document.createElement('dialog'); zonasDlg.id = 'zonas'; document.body.appendChild(zonasDlg);
  const avance = {};   // id -> { pct, estado }
  // la lista sale ordenada desde donde se mira: primero la zona de la cumbre abierta, luego las más cercanas al centro del mapa; con buscador por nombre
  const sinTildes = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let zonasFiltro = '';
  function filtraZonas() {
    const q = sinTildes(zonasFiltro.trim()); let n = 0;
    for (const li of zonasDlg.querySelectorAll('.zonas-lista li')) { const si = !q || li.dataset.n.includes(q); li.hidden = !si; n += si; }
    const v = zonasDlg.querySelector('.zonas-vacio'); if (v) v.hidden = n > 0;
  }
  async function pintaZonas() {
    const cat = await catalogoZonas, inst = APP_PAQ ? JSON.parse(APP_PAQ.instalados()) : [], libre = APP_PAQ ? APP_PAQ.libreMB() : 0;
    const ref = S.active ? byId[S.active] : null, aqui = ref ? zonaDe(ref, cat) : null, tg = controls.target;
    const dist = (z) => (z.caja ? Math.hypot(Math.max(z.caja[0] - tg.x, 0, tg.x - z.caja[2]), Math.max(z.caja[1] - tg.z, 0, tg.z - z.caja[3])) : 1e12);
    const orden = cat.map((z) => ({ z, d: dist(z) })).sort((a, b) => (b.z === aqui) - (a.z === aqui) || a.d - b.d);
    const donde = ({ z, d }) => (z === aqui ? t('La de la cumbre que estás mirando') : d < 500 ? t('Donde estás mirando') : d < 1e11 ? t('A {k} km de donde miras', { k: Math.round(d / 1000) }) : '');
    const caja = zonasDlg.querySelector('.zonas-caja'), scroll = caja?.scrollTop ?? 0;
    zonasDlg.innerHTML = `<div class="zonas-caja"><button type="button" class="seg-cerrar" data-z="cerrar" aria-label="${t('Cerrar')}">×</button>
      <h2>${t('Mis zonas')}</h2>
      <p class="zonas-intro">${t('Paquetes de alta calidad para llevar sin cobertura: ortofoto de 25 cm y relieve fino a lo largo de las rutas. Descárgalos con wifi antes de la excursión y bórralos al volver.')}</p>
      <input type="search" class="zonas-buscar" placeholder="${t('Buscar una zona…')}" value="${esc(zonasFiltro)}" aria-label="${t('Buscar una zona…')}">
      <p class="zonas-vacio" hidden>${t('Ninguna zona con ese nombre.')}</p>
      <ul class="zonas-lista">${orden.map((o) => { const z = o.z;
        const a = avance[z.id], tiene = inst.includes(z.id), v = tiene ? APP_PAQ.version(z.id) : 0;
        const estado = a && /^(descargando|descomprimiendo)/.test(a.estado) ? `<div class="zona-barra"><i style="width:${a.pct}%"></i></div><small>${t(a.estado === 'descomprimiendo' ? 'Preparando…' : 'Descargando… {p} %', { p: a.pct })}</small> <button type="button" class="zona-btn" data-z="cancelar">${t('Cancelar')}</button>`
          : tiene ? `<small class="zona-ok">✓ ${t('Descargado')}${v && v < z.version ? ` · ${t('hay una versión nueva')}` : ''}</small> <button type="button" class="zona-btn" data-z="ver" data-id="${z.id}">${t('Ver en el mapa')}</button> ${v && v < z.version ? `<button type="button" class="zona-btn" data-z="bajar" data-id="${z.id}">${t('Actualizar')}</button> ` : ''}<button type="button" class="zona-btn zona-borrar" data-z="borrar" data-id="${z.id}">${t('Borrar')}</button>`
          : `${a?.estado?.startsWith('error') ? `<small class="zona-error">${esc(a.estado)}</small> ` : ''}<button type="button" class="zona-btn zona-bajar" data-z="bajar" data-id="${z.id}">${t('Descargar · {m} MB', { m: z.mb })}</button>`;
        const dd = donde(o);
        return `<li data-n="${esc(sinTildes(z.nombre))}"${z === aqui ? ' class="zona-aqui"' : ''}><b>${esc(z.nombre)}</b>${dd ? `<small class="zona-dist">${dd}</small>` : ''}<span>${esc(z.detalle)}</span>${estado}</li>`; }).join('')}</ul>
      ${APP_PAQ ? `<p class="seg-nota">${t('Espacio libre en el móvil: {m} MB.', { m: new Intl.NumberFormat('es-ES').format(libre) })}</p>` : ''}</div>`;
    filtraZonas(); const c2 = zonasDlg.querySelector('.zonas-caja'); if (c2) c2.scrollTop = scroll;
  }
  const abreZonas = async () => { zonasFiltro = ''; await pintaZonas(); const c = zonasDlg.querySelector('.zonas-caja'); if (c) c.scrollTop = 0; if (!zonasDlg.open) zonasDlg.showModal(); };
  zonasDlg.addEventListener('input', (e) => { if (e.target.classList.contains('zonas-buscar')) { zonasFiltro = e.target.value; filtraZonas(); } });
  // descarga en la app (desde «Mis zonas» o directamente desde la ficha de la cumbre)
  function bajarApp(z) {
    if (!z || !APP_PAQ) return false;
    if (APP_PAQ.libreMB() < z.mb * 2 + 50) { alert(t('No hay espacio suficiente en el móvil para este paquete.')); return false; }
    if (!APP_PAQ.wifi() && !confirm(t('No estás conectado por wifi. ¿Descargar {m} MB con los datos del móvil?', { m: z.mb }))) return false;
    avance[z.id] = { pct: 0, estado: 'descargando' }; APP_PAQ.descarga(z.id, z.url, z.version); return true;
  }
  async function zonaApp(accion, id) {
    const z = (await catalogoZonas).find((c) => c.id === id);
    if (accion === 'bajar') bajarApp(z); else if (accion === 'cancelar') APP_PAQ?.cancela();
    if (S.active) pintaZona(byId[S.active]);
  }
  zonasDlg.addEventListener('click', async (e) => {
    if (e.target === zonasDlg) { zonasDlg.close(); return; }
    const b = e.target.closest('[data-z]'); if (!b) return;
    const cat = await catalogoZonas, z = cat.find((c) => c.id === b.dataset.id);
    if (b.dataset.z === 'cerrar') zonasDlg.close();
    else if (b.dataset.z === 'cancelar') APP_PAQ?.cancela();
    else if (b.dataset.z === 'borrar' && z && confirm(t('¿Borrar el paquete {n}? Se libera su espacio ({m} MB); lo puedes volver a descargar cuando quieras.', { n: z.nombre, m: z.mb }))) {
      if (paqActivo === z.id) { paquete?.quitar(); paquete = null; paqActivo = null; }
      APP_PAQ.borra(z.id); paqCajas.delete(z.id); await leePaquetes(); pintaZonas();
    } else if (b.dataset.z === 'bajar' && z && APP_PAQ) {
      if (bajarApp(z)) pintaZonas();
    } else if (b.dataset.z === 'ver' && z) { zonasDlg.close(); openPeak(z.cumbre); }
  });
  window.tresmilesPaqProgreso = async (id, pct, estado) => {
    avance[id] = { pct, estado };
    if (estado === 'listo') { delete avance[id]; paqCajas.delete(id); await leePaquetes(); sonido.fx('activar'); }
    if (zonasDlg.open && (estado !== 'descargando' || pct % 2 === 0)) pintaZonas();
    if (S.active) pintaZona(byId[S.active]);
  };
  // — «El terreno» (data/terreno.json, tools/prominencia.py + tools/ficha_terreno.py): prominencia, collado clave, cima madre, caras y la ruta normal —
  const RUMBO8 = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
  const rumbo8 = (az) => t(RUMBO8[Math.round(az / 45) % 8]);
  const mayus = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  // las cumbres de menos de 3.000 m llevan su propio archivo (data/terreno_menores.json, tools/… --menores): solo se pide al abrir una
  const terrenoDatos = {};
  const cargaTerreno = (menor) => (terrenoDatos[!!menor] ??= fetch(`data/terreno${menor ? '_menores' : ''}.json?dv=${window.DATOS_V || 0}`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const enlaceCima = (id, nombre) => (id && byId[id] ? `<button type="button" class="enlace-cima" data-go="${id}">${esc(byId[id].nombre)}</button>` : esc(nombre ?? ''));
  async function pintaTerreno(p) {
    const hueco = fichaBody.querySelector('.terreno-hueco'); if (!hueco || !p) return;
    const d = await cargaTerreno(p.menor); if (!d || S.active !== p.id) { if (!d) muestraTabVacia(); return; }
    const o = d.cumbres[p.id]; if (!o) { hueco.innerHTML = ''; muestraTabVacia(); return; }
    const filas = [];
    const ref = o.ref ? ` <small>${t('(otra fuente: {m} m)', { m: fmt(o.ref.prom) })}</small>` : '';
    if (o.masAlta) filas.push([t('Prominencia'), `${t('Es la cima más alta de los Pirineos: no hay terreno más alto al que bajar.')}${o.ref ? ` <small>${t('Prominencia publicada: {m} m, contando hasta el collado que la separa de montañas más altas, muy lejos de aquí.', { m: fmt(o.ref.prom) })}</small>` : ''}`]);
    else if (o.fiable === 'no') filas.push([t('Prominencia'), `${t('Sobresale poco: con nuestro relieve de 30 m no se distingue de {c}.', { c: enlaceCima(o.con) })}${o.ref ? ` <small>${t('Otra fuente le da {m} m.', { m: fmt(o.ref.prom) })}</small>` : ''}`]);
    else if (o.prom != null) {
      filas.push([t('Prominencia'), o.fiable === 'baja' ? `${t('Pequeña: unos {m} m (cifra poco precisa)', { m: fmt(o.prom) })}${ref}` : o.fiable === 'media' ? `${t('Unos {m} m', { m: fmt(Math.round(o.prom / 5) * 5) })}${ref}` : `≈ ${fmt(Math.round(o.prom / 5) * 5)} m${ref}`]);
      filas.push([t('Collado clave'), o.colNombre ? `${esc(o.colNombre)}, ${fmt(o.colOsm ?? o.col)} m` : t('Sin nombre en el mapa, a unos {m} m', { m: fmt(Math.round(o.col / 5) * 5) })]);
      if (o.madre || o.madreNombre) filas.push([t('Cima más alta a la que lleva'), `${enlaceCima(o.madre, o.madreNombre)}${o.madreAlt ? `, ${fmt(o.madreAlt)} m` : ''}${o.madreKm ? ` · ${t('a {d} km', { d: km(o.madreKm * 1000) })}` : ''}`]);
    }
    if (o.dependen?.length) filas.push([t('Cimas que dependen de esta'), o.dependen.slice(0, 10).map((id) => enlaceCima(id)).join(' · ')]);
    const cs = [...(o.caras ?? [])].sort((a, b) => b.caida - a.caida);
    if (cs.length) {
      const ab = cs[0], te = cs[cs.length - 1];
      filas.push([t('Cara más abrupta'), t('{r}: baja {c} m en los primeros 500 m (≈ {g}°)', { r: mayus(rumbo8(ab.az)), c: fmt(ab.caida), g: ab.grados })]);
      const rt = mayus(rumbo8(te.az));
      filas.push([t('Cara más tendida'), te.caida < -10 ? t('{r}: no baja: el terreno sigue subiendo {c} m en los primeros 500 m (la cima es un resalte de una ladera más alta)', { r: rt, c: fmt(-te.caida) })
        : te.caida <= 10 ? t('{r}: casi llano en los primeros 500 m', { r: rt }) : t('{r}: baja {c} m en los primeros 500 m (≈ {g}°)', { r: rt, c: fmt(te.caida), g: te.grados })]);
    }
    const gc = o.geo || (o.geoRuta?.length ? { fuente: 'geode' } : null);
    if (gc?.desc) {
      const desc = EN_INGLES ? (gc.descEn ?? gc.desc) : gc.desc;
      const donde = gc.m ? (gc.cubierta ? t('En la cima el mapa marca {c}; la roca más cercana, a {m} m:', { c: esc(EN_INGLES ? (gc.cubiertaEn ?? gc.cubierta) : gc.cubierta.toLowerCase()), m: gc.m }) : t('A {m} m de la cima, en el lado aragonés (el mapa del IGME no cubre Francia):', { m: gc.m })) : '';
      filas.push([t('Roca de la cima'), `${donde ? `<small class="antes">${donde}</small>` : ''}<span class="gl-txt">${esc(desc)}</span>${gc.edad ? `<small>${esc(EN_INGLES ? gc.edad.en : gc.edad.es)}</small>` : ''}`]);
    }
    if (o.geoRuta?.length) filas.push([t('Rocas que pisa la subida'), `<span class="gl-txt">${o.geoRuta.map((r) => `${esc(mayus(EN_INGLES ? r.en : r.es))} ${r.pc} %`).join(' · ')}</span>`]);
    const rn = o.rutaNormal;
    if (rn) {
      const partes = [t('Llega a la cima por el lado {r}.', { r: rumbo8(rn.llega) })];
      if (rn.umbria >= 5 && rn.solana >= 5) partes.push(t('El {u} % de la subida va por laderas que miran al norte (umbría: la nieve y el hielo aguantan más) y el {s} % por laderas que miran al sur (solana).', { u: rn.umbria, s: rn.solana }));
      else if (rn.umbria >= 5) partes.push(t('El {u} % de la subida va por laderas que miran al norte (umbría: la nieve y el hielo aguantan más).', { u: rn.umbria }));
      else if (rn.solana >= 5) partes.push(t('Casi no pisa umbría: el {s} % de la subida va por laderas que miran al sur (solana).', { s: rn.solana }));
      if (rn.collados?.length) partes.push(t('Pasa por: {l}.', { l: rn.collados.map((c) => `${esc(c.nombre)}${c.ele ? ` (${fmt(c.ele)} m)` : ''}`).join(' · ') }));
      filas.push([t('La ruta de ejemplo'), partes.join(' ')]);
    }
    hueco.innerHTML = `<h3>${t('El terreno')}</h3>
      <dl class="stats terreno">${filas.map(([a, b]) => `<div class="wide"><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <p class="ruta-credito">${t('La prominencia es lo que hay que bajar desde la cima para poder subir a otra más alta; el punto más bajo de ese paso es el collado clave. Calculado con nuestro relieve (Copernicus GLO-30 y MDT05 del IGN, malla de unos 30 m): las cifras son aproximadas, de unos ±20 m. Nombres de los collados: © OpenStreetMap.')}${o.ref ? ` ${t('Otra fuente: {f}.', { f: `<a href="${esc(d.fuentes.ref.url)}" target="_blank" rel="noopener">${esc(d.fuentes.ref.texto)}</a>` })}` : ''}${gc ? ` ${t('Geología: {f}, en el punto de la cima; la subida, un punto cada 400 m.', { f: gc.fuente === 'magna' ? `<a href="${esc(d.fuentes.magna.url.replace('{h}', gc.hoja))}" target="_blank" rel="noopener">${esc(d.fuentes.magna.texto.replace('{h}', gc.hoja))}</a>` : `<a href="${esc(d.fuentes.geode.url)}" target="_blank" rel="noopener">${esc(d.fuentes.geode.texto)}</a>` }).replace('400 m', p.menor ? '600 m' : '400 m')}` : ''}</p>`;
    glosario.marca(hueco);
  }

  // — «Naturaleza» (data/naturaleza.json, tools/fauna_gbif.py + tools/ficha_naturaleza.py): por dónde pasa la subida (ESA WorldCover) y especies observadas cerca (GBIF) —
  const naturaDatos = {};
  const cargaNatura = (menor) => (naturaDatos[!!menor] ??= fetch(`data/naturaleza${menor ? '_menores' : ''}.json?dv=${window.DATOS_V || 0}`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const COBERTURA = { bosque: 'Bosque', matorral: 'Matorral', pasto: 'Pasto', roca: 'Roca y pedregal', nieve: 'Nieve y hielo', agua: 'Agua' };
  const GRUPOS_NAT = [['aves', 'Aves'], ['mamiferos', 'Mamíferos'], ['mariposas', 'Mariposas y polillas'], ['reptiles', 'Reptiles'], ['anfibios', 'Anfibios'], ['plantas', 'Plantas']];
  const LENGUA_WP = { es: 'castellano', en: 'inglés', fr: 'francés' };
  function pintaHistoria(h) {
    const hueco = fichaBody.querySelector('.historia-hueco'); if (!hueco) return;
    if (!h) { hueco.innerHTML = ''; return; }
    const orden = EN_INGLES ? ['en', 'fr', 'es'] : ['es', 'fr', 'en'];
    hueco.innerHTML = `<h3>${t('Primera ascensión')}</h3><ul class="historia">${orden.filter((l) => h.fuentes[l]).map((l) => `<li><p>${esc(h.fuentes[l].t)}</p><small>${t('Según Wikipedia en {l}', { l: t(LENGUA_WP[l]) })}, «<a href="https://${l}.wikipedia.org/wiki/${encodeURIComponent(h.fuentes[l].art.replace(/ /g, '_'))}" target="_blank" rel="noopener">${esc(h.fuentes[l].art)}</a>»</small></li>`).join('')}</ul>
      ${h.difieren ? `<p class="ruta-credito">${t('Las fuentes no coinciden: se muestran todas tal como las dan.')}</p>` : ''}`;
    const b = fichaBody.querySelector('[data-ftab="historia"]'); if (b) b.hidden = false;
  }
  async function pintaNaturaleza(p) {
    const hueco = fichaBody.querySelector('.natura-hueco'); if (!hueco || !p) return;
    const d = await cargaNatura(p.menor); if (!d || S.active !== p.id) { if (!d) muestraTabVacia(); return; }
    const o = d.cumbres[p.id]; if (!o || (!o.total && !o.ruta)) { hueco.innerHTML = ''; muestraTabVacia(); return; }
    const filas = [];
    if (o.ruta) filas.push([t('Por dónde pasa la subida'), `<span class="gl-txt">${Object.entries(o.ruta.pc).map(([k, v]) => `${t(COBERTURA[k])} ${v} %`).join(' · ')}</span>${o.ruta.bosqueHasta ? `<small>${t('En esta ruta, el bosque llega hasta unos {a} m.', { a: fmt(Math.round(o.ruta.bosqueHasta / 10) * 10) })}</small>` : ''}`]);
    for (const [k, nom] of GRUPOS_NAT) {
      if (!o[k]?.length) continue;
      filas.push([t(nom), o[k].map((x) => { const comun = EN_INGLES ? x.en : x.es; return `<a href="https://www.gbif.org/species/${x.key}" target="_blank" rel="noopener">${comun ? `${esc(comun)} <i>(${esc(x.c)})</i>` : `<i>${esc(x.c)}</i>`}</a>`; }).join(' · ')]);
    }
    pintaHistoria(o.historia);
    hueco.innerHTML = `<h3>${t('Naturaleza')}</h3>
      <dl class="stats terreno natura">${filas.map(([a, b]) => `<div class="wide"><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <p class="ruta-credito">${o.total ? t('Especies con más observaciones a menos de unos 2 km de la cima ({n} registros en total), según {g}. Que una especie salga aquí no quiere decir que la vayas a ver: depende de la época, la hora y la suerte.', { n: fmt(o.total), g: `<a href="${esc(d.fuentes.gbif.url)}" target="_blank" rel="noopener">GBIF.org</a>` }) : t('Nadie ha registrado observaciones en GBIF a menos de unos 2 km de esta cima.')}${o.ruta ? ` ${t('Cobertura del suelo: {f}.', { f: `<a href="${esc(d.fuentes.cover.url)}" target="_blank" rel="noopener">${esc(d.fuentes.cover.texto)}</a>` })}` : ''}</p>`;
    glosario.marca(hueco);
  }

  // — «El glaciar en el tiempo» (js/glaciar.js, data/glaciares.json): en la ficha de las cumbres a menos de 2,5 km de un glaciar —
  const fmtHa = (h) => h.toLocaleString(EN_INGLES ? 'en' : 'es', { maximumFractionDigits: 1 });
  function glaciarStop() { clearInterval(glaciarT); glaciarT = null; glaciarFecha.classList.remove('on'); fichaBody.querySelector('[data-act="glaciar-play"]')?.setAttribute('aria-pressed', 'false'); }
  const escLon = (dlon) => dlon * Math.cos(42.7 * Math.PI / 180);
  const sinAcento = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const mismoNombre = (g, p) => sinAcento(p.nombre).includes(sinAcento(g.nombre).replace(/ (e|w|upper|lower|central)$/, '').replace(/^monte perdido$/, 'perdido')) || (g.id.startsWith('monte-perdido') && /perdido/i.test(p.nombre));
  async function pintaGlaciar(p) {
    const hueco = fichaBody.querySelector('.glaciar-hueco'); if (!hueco || !p) return;
    const d = await glaciares.cargar(); if (!d || S.active !== p.id) return;
    const cerca = d.glaciares.filter((g) => g.cumbres.includes(p.id) && Object.keys(g.epocas).length > 1)
      .map((g) => ({ g, k: Math.hypot(escLon(g.lon - p.lon), g.lat - p.lat) - (mismoNombre(g, p) ? 1 : 0) })).sort((x, y) => x.k - y.k).map((x) => x.g).slice(0, 4);   // el que lleva el nombre de la cumbre, primero
    const gl = cerca.find((g) => g.id === glaciarSel) ?? null;
    if (!cerca.length) { hueco.innerHTML = ''; return; }
    const anios = gl ? Object.keys(gl.epocas) : [], a0 = anios[0], a1 = anios[anios.length - 1];
    hueco.innerHTML = `<h3>${t('El glaciar en el tiempo')}</h3>
      <p class="ruta-credito">${t('Cómo ha menguado el hielo: elige un glaciar y una época. El relleno blanco es el hielo de ese año; las líneas de colores, el borde en los demás años.')}</p>
      <div class="ruta-acciones glaciar-lista">${cerca.map((g) => `<button type="button" class="btn-ruta btn-suave" data-act="glaciar" data-id="${g.id}" aria-pressed="${g.id === glaciarSel}">${t('Glaciar {n}', { n: esc(g.nombre) })}</button>`).join(' ')}</div>
      ${gl ? `<div class="glaciar-anios" role="group" aria-label="${t('Época')}">${anios.map((a) => `<button type="button" class="glaciar-anio${gl.sat?.[a] ? ' sat' : ''}" data-act="glaciar" data-id="${gl.id}" data-anio="${a}" aria-pressed="${a === glaciarAnio}" style="--c:${COLOR_EPOCA[a] ?? '#fff'}"${gl.sat?.[a] ? ` title="${t('Estimación por satélite (Sentinel-2, {f})', { f: gl.sat[a] })}"` : ''}>${a}<small>${gl.sat?.[a] ? '≈ ' : ''}${fmtHa(gl.ha[a])} ha</small></button>`).join('')}
        <button type="button" class="glaciar-anio glaciar-play" data-act="glaciar-play" aria-pressed="${!!glaciarT}" aria-label="${t('Ver la secuencia')}">▶</button></div>
        <p class="glaciar-resumen">${t('De {a0} a {a1} ha perdido el {pc} % de su superficie: de {h0} a {h1} hectáreas.', { a0, a1, pc: Math.round((1 - gl.ha[a1] / gl.ha[a0]) * 100), h0: fmtHa(gl.ha[a0]), h1: (gl.sat?.[a1] ? '≈ ' : '') + fmtHa(gl.ha[a1]) })}</p>
        ${gl.sat ? `<p class="ruta-credito">${t('Los años con ≈ ({a}) son una estimación propia con imágenes del satélite Sentinel-2 de final de verano: aún no hay contornos científicos publicados. Comprobada con los contornos de 2020 y con la medición del IPE-CSIC de 2025, el error es de un ±10 %. Los veranos que acabaron con nieve del invierno sobre el hielo (2024) no se pueden medir así y no salen.', { a: Object.keys(gl.sat).join(', ') })}</p>` : ''}` : ''}
      <p class="ruta-credito">${t('Contornos')}: ${d.fuentes.map((f) => `${esc(f.epoca)}, <a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.texto)}</a>`).join('; ')}.</p>`;
  }
  async function eligeGlaciar(id, anio) {
    const d = await glaciares.cargar(), gl = d?.glaciares.find((g) => g.id === id); if (!gl) return;
    const nuevo = glaciarSel !== id || !anio; glaciarSel = id;   // tocar el nombre del glaciar siempre lleva la cámara a él (aunque ya estuviera elegido)
    glaciarStop();   // elegir un año a mano para la secuencia (y quita el año grande)
    if (!anio) anio = Object.keys(gl.epocas).at(-1);
    glaciarAnio = String(anio); glaciares.mostrar(gl, glaciarAnio); sonido.fx('toque');
    if (nuevo) {   // acercar la cámara al glaciar
      // en el móvil la hoja baja al 40 % de la pantalla (si estaba más alta o plegada): el glaciar queda a la vista arriba y los años, a mano en la hoja
      if (isMobile()) {
        const h = innerHeight * 0.4;
        if (S.plegada) plegar(false, { fly: false });
        if (sheetH() > h + 1) { S.sheetH = h; aplicaAltura(); }
        S.shiftTo = viewShift();
        requestAnimationFrame(() => fichaBody.querySelector('.glaciar-hueco')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
      }
      // la cámara, del lado del glaciar mirando hacia la cumbre: así se ve la ladera helada de frente (casi todos están en la cara norte)
      const c = glaciares.caja(gl), pk = byId[S.active]?.w, dx = pk ? c.x - pk.x : 0, dz = pk ? c.z - pk.z : 1;
      flyTo({ t: new THREE.Vector3(c.x, c.y - 40, c.z), theta: Math.hypot(dx, dz) > 50 ? Math.atan2(dx, dz) : camState().theta, phi: 0.9, r: clamp(c.r * 4.2, 1600, 5200) }, { shift: viewShift() });
    }
    if (S.active) pintaGlaciar(byId[S.active]);
  }
  async function reproduceGlaciar() {
    if (glaciarT) { glaciarStop(); return; }
    const d = await glaciares.cargar(), gl = d?.glaciares.find((g) => g.id === glaciarSel); if (!gl) return;
    const anios = Object.keys(gl.epocas); let i = 0;
    const paso = () => { glaciarAnio = anios[i]; glaciares.mostrar(gl, glaciarAnio);
      glaciarFecha.style.setProperty('--c', COLOR_EPOCA[glaciarAnio] ?? '#fff'); glaciarFecha.innerHTML = `<b>${glaciarAnio}</b><span>${esc(gl.nombre)} · ${gl.sat?.[glaciarAnio] ? '≈ ' : ''}${fmtHa(gl.ha[glaciarAnio])} ha${gl.sat?.[glaciarAnio] ? ` · ${t('satélite')}` : ''}</span>`; glaciarFecha.classList.add('on');
      if (S.active) pintaGlaciar(byId[S.active]); i = (i + 1) % anios.length; };
    glaciarT = setInterval(paso, 1400); paso();
  }
  // en la ficha de una cumbre con paquete: botón a «Mis zonas»
  // en la web (sin la app): bajar el paquete de la zona aquí mismo, se guarda en el navegador y se carga solo al acercarse
  const avWeb = {};   // id -> { pct, ctl } mientras baja, o { error }
  async function zonaWeb(accion, id) {
    const z = (await catalogoZonas).find((c) => c.id === id); if (!z) return;
    if (accion === 'bajar') {
      if (avWeb[id]?.ctl) return;
      const conx = navigator.connection; if (conx?.type === 'cellular' && !confirm(t('No estás conectado por wifi. ¿Descargar {m} MB con los datos del móvil?', { m: z.mb }))) return;
      const ctl = new AbortController(); avWeb[id] = { pct: 0, ctl }; repinta();
      try {
        await bajaWeb(z, (pct) => { avWeb[id].pct = pct; if (pct % 2 === 0) repinta(); }, ctl.signal);
        delete avWeb[id]; paqCajas.delete(id); await leePaquetes(); sonido.fx('activar'); eligePaquete().catch(() => {});
      } catch (e) { avWeb[id] = ctl.signal.aborted ? undefined : e.bloqueo || e instanceof TypeError ? { manual: true } : { error: t('No se ha podido descargar: {e}', { e: String(e.message || e) }) }; if (!avWeb[id]) delete avWeb[id]; }
      repinta();
    } else if (accion === 'archivo') {   // el .zip bajado a mano desde GitHub: se elige y se guarda en el navegador
      if (avWeb[id]?.ctl) return;
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.zip,application/zip';
      inp.addEventListener('change', async () => {
        const f = inp.files?.[0]; if (!f) return;
        avWeb[id] = { pct: 99, ctl: new AbortController() }; repinta();
        try { await abreArchivoWeb(z, f); delete avWeb[id]; paqCajas.delete(id); await leePaquetes(); sonido.fx('activar'); eligePaquete().catch(() => {}); }
        catch (e) { avWeb[id] = { error: t('No se ha podido abrir el archivo: {e}', { e: String(e.message || e) }) }; }
        repinta();
      });
      inp.click();
    } else if (accion === 'cancelar') avWeb[id]?.ctl?.abort();
    else if (accion === 'borrar' && confirm(t('¿Borrar el paquete {n}? Se libera su espacio ({m} MB); lo puedes volver a descargar cuando quieras.', { n: z.nombre, m: z.mb }))) {
      if (paqActivo === id) { paquete?.quitar(); paquete = null; paqActivo = null; }
      await borraWeb(id); paqCajas.delete(id); await leePaquetes(); repinta();
    }
    function repinta() { if (S.active) pintaZona(byId[S.active]); }
  }
  // el paquete de la cumbre o, si no tiene, el de otra cumbre cuyo recuadro la cubre (Peña Roya de Tendeñera → Peña Sabocos)
  const zonaDe = (p, cat) => cat.find((c) => c.cumbre === p.id) ?? ((q) => (q ? cat.find((c) => c.caja && q.x >= c.caja[0] && q.x < c.caja[2] && q.z >= c.caja[1] && q.z < c.caja[3]) : null))(p.w ?? p.q);
  const otraZona = (p, z) => (z.cumbre !== p.id ? `<p class="ruta-credito">${t('Esta cumbre está dentro de la zona de {n}.', { n: esc(z.nombre) })}</p>` : '');
  // aviso destacado en la primera pestaña de la ficha: «Ver esta cima en 3D de alta calidad» (el mismo botón y la misma descarga que en la pestaña de rutas)
  function hdTarjeta(z, tiene, baja, pct, error, app) {
    const hd = fichaBody.querySelector('.hd-hueco'); if (!hd) return;
    const act = app ? 'zona-app' : 'zona-web';
    hd.innerHTML = `<div class="hd-card${tiene ? ' hd-ok' : ''}"><span class="hd-ic" aria-hidden="true">▲</span><div class="hd-txt">`
      + (baja ? `<b>${t(pct >= 99 ? 'Preparando…' : 'Descargando… {p} %', { p: pct })}</b><div class="zona-barra"><i style="width:${pct}%"></i></div>`
        : tiene ? `<b>${t('Esta zona ya está en alta calidad')}</b><small>${t('Relieve LiDAR de 1 m y ortofoto de 25 cm: acércate a la cumbre.')}</small>`
        : `<b>${t('Ver esta cima en 3D de alta calidad')}</b><small>${t('Relieve de 1 m y foto aérea de 25 cm · {m} MB, se guarda en tu dispositivo y es opcional.', { m: z.mb })}</small>${error ? ` <small class="zona-error">${esc(error)}</small>` : ''}`)
      + `</div>${baja ? `<button type="button" class="btn-ruta btn-suave" data-act="${act}" data-z="cancelar" data-id="${z.id}">${t('Cancelar')}</button>` : tiene ? '' : `<button type="button" class="btn-ruta btn-hd" data-act="${act}" data-z="bajar" data-id="${z.id}">${t('Ver en HD')}</button>`}</div>`;
    // zona ya bajada: «Borrar» para liberar el espacio (en la web, directo; en la app, «Mis zonas», donde se borran los paquetes)
    if (tiene && !baja) hd.querySelector('.hd-card').insertAdjacentHTML('beforeend', app ? `<button type="button" class="btn-ruta btn-suave" data-act="zonas">${t('Mis zonas')}</button>` : `<button type="button" class="btn-ruta btn-suave" data-act="zona-web" data-z="borrar" data-id="${z.id}">${t('Borrar')}</button>`);
  }
  function cuentaEvento(nombre) {
    let n = 0; const enviar = () => { if (window.goatcounter?.count) window.goatcounter.count({ path: nombre, title: 'Tresmiles: ' + nombre.replace('tresmiles-', ''), event: true }); else if (n++ < 30) setTimeout(enviar, 1000); };
    enviar();
  }
  async function pintaZona(p) {
    { const h = fichaBody.querySelector('.hd-hueco'); if (h) h.innerHTML = ''; }   // sin paquete en esta zona: sin aviso
    const hueco = fichaBody.querySelector('.zona-hueco'); if (!hueco || !p) return;
    if (!APP_PAQ) {
      if (EN_APP || !zonasWebPosible()) return;
      const z = zonaDe(p, await catalogoZonas); if (!z || S.active !== p.id) { hueco.innerHTML = ''; return; }
      const tiene = paqInstalados.includes(z.id), a = avWeb[z.id], vieja = tiene && listaWeb()[z.id] < z.version;
      if (a?.manual && !tiene) {   // la descarga directa no responde (Cloudflare bloqueado durante el fútbol): bajarlo de GitHub y abrirlo
        const en = EN_INGLES;
        hueco.innerHTML = `<h3>${t('Zona en alta calidad')}</h3>${otraZona(p, z)}
        <div class="zona-pasos"><p class="ruta-credito">${en ? 'The direct download is not responding right now (in Spain, during football matches internet providers block part of the web). Do it in two steps:' : 'Ahora mismo la descarga directa no responde (en España, durante el fútbol, las operadoras bloquean parte de internet). Hazlo en dos pasos:'}</p>
          <ol><li><a class="btn-ruta" href="${esc(z.url)}" download>${en ? `Download ${esc(z.id)}.zip · ${z.mb} MB` : `Descargar ${esc(z.id)}.zip · ${z.mb} MB`}</a><small>${en ? 'It downloads from GitHub, like any file. Wait until it finishes.' : 'Se baja de GitHub, como cualquier archivo. Espera a que termine.'}</small></li>
          <li><button type="button" class="btn-ruta" data-act="zona-web" data-z="archivo" data-id="${z.id}">${en ? 'Open the downloaded file' : 'Abrir el archivo descargado'}</button><small>${en ? 'Choose it in Downloads: it is saved in the browser and loads by itself.' : 'Elígelo en Descargas: se guarda en el navegador y se carga solo.'}</small></li></ol>
          <button type="button" class="btn-ruta btn-suave" data-act="zona-web" data-z="bajar" data-id="${z.id}">${en ? 'Try the direct download again' : 'Probar otra vez la descarga directa'}</button></div>`;
        return;
      }
      hdTarjeta(z, tiene, !!a?.ctl, a?.pct ?? 0, a?.error, false);
      hueco.innerHTML = `<h3>${t('Zona en alta calidad')}</h3>${otraZona(p, z)}
        <p class="ruta-credito">${tiene ? t('Tienes esta zona guardada en el navegador: el relieve LiDAR de 1 m y la ortofoto de 25 cm se cargan solos al acercarte.') : t('Relieve LiDAR de 1 m y ortofoto de 25 cm a lo largo de las rutas, para ver la zona como es antes de subir ({m} MB; se guarda en el navegador).', { m: z.mb })}</p>
        <div class="ruta-acciones">${a?.ctl ? `<div class="zona-barra"><i style="width:${a.pct}%"></i></div><small>${t(a.pct >= 99 ? 'Preparando…' : 'Descargando… {p} %', { p: a.pct })}</small> <button type="button" class="btn-ruta btn-suave" data-act="zona-web" data-z="cancelar" data-id="${z.id}">${t('Cancelar')}</button>`
          : tiene ? `${vieja ? `<button type="button" class="btn-ruta btn-suave" data-act="zona-web" data-z="bajar" data-id="${z.id}">${t('Actualizar')}</button> ` : ''}<button type="button" class="btn-ruta btn-suave" data-act="zona-web" data-z="borrar" data-id="${z.id}">${t('Borrar')}</button>`
          : `${a?.error ? `<small class="zona-error">${esc(a.error)}</small> ` : ''}<button type="button" class="btn-ruta" data-act="zona-web" data-z="bajar" data-id="${z.id}">${t('Ver la zona en alta calidad · {m} MB', { m: z.mb })}</button>`}</div>
        ${!tiene && !a?.ctl ? `<p class="ruta-credito zona-manual">${t('¿No se descarga? Baja el archivo {a} y luego ábrelo aquí:', { a: `<a href="${esc(z.url)}" download>${esc(z.id)}.zip</a>` })} <button type="button" class="btn-ruta btn-suave" data-act="zona-web" data-z="archivo" data-id="${z.id}">${t('Abrir el .zip descargado')}</button></p>` : ''}`;
      return;
    }
    const z = zonaDe(p, await catalogoZonas); if (!z || S.active !== p.id) { hueco.innerHTML = ''; return; }
    const tiene = paqInstalados.includes(z.id), a = avance[z.id], baja = a && /^(descargando|descomprimiendo)/.test(a.estado);
    hdTarjeta(z, tiene, !!baja, a?.pct ?? 0, a?.estado?.startsWith('error') ? a.estado : '', true);
    hueco.innerHTML = `<h3>${t('Zona en alta calidad')}</h3>${otraZona(p, z)}<p class="ruta-credito">${tiene ? t('Tienes descargado el paquete de esta zona: se carga solo al acercarte.') : t('Hay un paquete de esta zona con ortofoto de 25 cm y relieve fino para llevar sin cobertura ({m} MB).', { m: z.mb })}</p>
      <div class="ruta-acciones">${baja ? `<div class="zona-barra"><i style="width:${a.pct}%"></i></div><small>${t(a.estado === 'descomprimiendo' ? 'Preparando…' : 'Descargando… {p} %', { p: a.pct })}</small> <button type="button" class="btn-ruta btn-suave" data-act="zona-app" data-z="cancelar" data-id="${z.id}">${t('Cancelar')}</button>`
        : tiene ? `<button type="button" class="btn-ruta btn-suave" data-act="zonas">${t('Mis zonas')}</button>`
        : `${a?.estado?.startsWith('error') ? `<small class="zona-error">${esc(a.estado)}</small> ` : ''}<button type="button" class="btn-ruta" data-act="zona-app" data-z="bajar" data-id="${z.id}">${t('Descargar la zona en alta calidad · {m} MB', { m: z.mb })}</button> <button type="button" class="btn-ruta btn-suave" data-act="zonas">${t('Mis zonas')}</button>`}</div>`;
  }

  // — «Seguridad» (solo en la app): enviar mi posición y si llego antes de que anochezca (js/seguridad.js) —
  if (EN_APP) crearSeguridad({ geo, boton: $('#btn-seguridad'), solAhora, tramoMIDE, rutaAbierta: () => (S.active ? rutasDe(S.active)[0]?.ruta : null),
    lugares: () => [...refugiosDatos.filter((r) => !/^(Refugio guardado|Refugio libre|Cabaña o abrigo)$/.test(r.nombre)).map((r) => ({ nombre: r.nombre, lon: r.lon, lat: r.lat })),
      ...peaks.filter((p) => p.nombre && p.lon != null).map((p) => ({ nombre: p.nombre, lon: p.lon, lat: p.lat })),
      ...pueblosLista.map(([nombre, lon, lat]) => ({ nombre, lon, lat, pueblo: true }))] });

  // — calidad (solo en la app): «HD» dibuja como en el ordenador; se guarda y recarga, porque el terreno se prepara al arrancar —
  if (EN_APP) {
    const btnCal = $('#btn-calidad'); btnCal.hidden = false;
    btnCal.setAttribute('aria-pressed', CALIDAD_ALTA); btnCal.setAttribute('aria-label', t('Calidad alta: {n}', { n: t(CALIDAD_ALTA ? 'activada' : 'desactivada') }));
    btnCal.addEventListener('click', () => {
      if (!confirm(t(CALIDAD_ALTA ? '¿Volver a la calidad normal? (gasta menos batería; la app se recarga)' : '¿Activar la calidad alta? Se ve como en el ordenador, pero el móvil trabaja más y gasta más batería. La app se recarga.'))) return;
      store.set('tresmiles-calidad', CALIDAD_ALTA ? 'normal' : 'alta'); location.reload();
    });
  }

  // — sonido (activo desde el inicio; si el navegador lo bloquea, arranca con el primer toque) —
  // — pantalla completa (navegadores que la permiten; no en la APK, que ya va a pantalla completa, ni abierta desde la pantalla de inicio) —
  { const b = $('#btn-pantalla'), d = document, el = d.documentElement;
    const pide = el.requestFullscreen ? (o) => el.requestFullscreen(o) : el.webkitRequestFullscreen ? () => el.webkitRequestFullscreen() : null;
    const sale = d.exitFullscreen ? () => d.exitFullscreen() : d.webkitExitFullscreen ? () => d.webkitExitFullscreen() : null;
    const activa = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
    const instalada = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
    if (b && pide && sale && (d.fullscreenEnabled || d.webkitFullscreenEnabled) && !EN_APP && !instalada) {
      b.hidden = false;
      const pinta = () => { const on = activa(); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa'); };
      b.addEventListener('click', () => { try { const r = activa() ? sale() : pide({ navigationUI: 'hide' }); r?.catch?.(() => {}); } catch (e) {} });
      d.addEventListener('fullscreenchange', pinta); d.addEventListener('webkitfullscreenchange', pinta); pinta();
    } }
  const btnSound = $('#btn-sound');
  const pintaSonido = () => { btnSound.setAttribute('aria-pressed', sonido.on); btnSound.setAttribute('aria-label', sonido.on ? 'Silenciar el sonido y los efectos' : 'Activar el sonido y los efectos'); btnSound.classList.toggle('is-on', sonido.on); };
  btnSound.addEventListener('click', async () => { if (sonido.on) sonido.fx('desactivar'); await sonido.set(!sonido.on); if (sonido.on) setTimeout(() => sonido.fx('activar'), 250); store.set('sonido', sonido.on ? '1' : '0'); pintaSonido(); });
  pintaSonido();
  if (store.get('sonido') !== '0') { sonido.set(true); pintaSonido(); }   // suena desde el principio; el botón lo silencia y se recuerda

  // — llamada del quebrantahuesos: al azar cada 40–90 s si hay alguno a la vista, y con más probabilidad cuando uno se acerca a la cámara —
  let detPrev = false, proxLlamada = performance.now() + 20000, ceBajo = new Set();
  const _vAve = new THREE.Vector3();
  function llamadasAve(now) {
    if (!fauna?.aves.length || !sonido.on || document.hidden || S.mode !== 'explore' || now - sonido.msUltimaLlamada < 15000) return;
    let mejor = null, dm = 1e9;
    for (const a of fauna.aves) {
      if (!a.g.visible || a.esp !== 'quebrantahuesos') continue;   // la llamada grabada es la del quebrantahuesos
      const d = camera.position.distanceTo(a.g.position);
      if (d < dm) { dm = d; mejor = a; }
      const cerca = d < 1300;   // se acaba de acercar: oportunidad de oírlo (la mitad de las veces)
      if (cerca && !ceBajo.has(a)) { ceBajo.add(a); if (Math.random() < 0.5) proxLlamada = Math.min(proxLlamada, now); }
      else if (!cerca && d > 1800) ceBajo.delete(a);
    }
    if (!mejor || now < proxLlamada || dm > 15000) return;
    _vAve.copy(mejor.g.position).project(camera);
    if (sonido.llamada(dm, _vAve.z < 1 ? _vAve.x : 0)) proxLlamada = now + 40000 + Math.random() * 50000;
  }

  // — flechas de giro: un toque gira la vista 1,5° alrededor del punto que se mira; mantenerla pulsada gira sin parar (10–15°/s) —
  const giro = { dir: 0, resta: 0, sostenido: false, t: null };
  for (const [id, dir] of [['#giro-izq', 1], ['#giro-der', -1]]) {
    const b = $(id);
    b.addEventListener('pointerdown', (e) => {
      if (S.mode !== 'explore' || S.flight || S.vuelo) return;
      e.preventDefault(); b.setPointerCapture?.(e.pointerId); b.classList.add('is-on'); callaHasta = 0;
      giro.dir = dir; giro.resta = 0; giro.sostenido = false; giro.vt = 0;
      clearTimeout(giro.t); giro.t = setTimeout(() => { giro.sostenido = true; }, 450);
    });
    const suelta = () => {
      if (!b.classList.contains('is-on')) return; b.classList.remove('is-on'); clearTimeout(giro.t);
      if (!giro.sostenido) { giro.resta = 1.5 * Math.PI / 180; sonido.fx('toque'); } else giro.dir = 0;   // toque corto: 1,5°
      giro.sostenido = false;
    };
    b.addEventListener('contextmenu', (e) => e.preventDefault());   // tablets: la pulsación larga abría el menú del navegador (Volver, Descargar…) y cortaba el giro
    b.addEventListener('pointerup', suelta); b.addEventListener('pointercancel', suelta); b.addEventListener('lostpointercapture', suelta);
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); giro.dir = dir; giro.resta = Math.PI / 180; } });
  }
  // las flechas nunca encima de la columna de botones: con la ficha plegada en el móvil (y más botones en la app) la columna sube hasta ellas;
  // --giro-max es la altura máxima del centro de las flechas (las dos a la misma, para que sigan simétricas)
  const ajustaGiro = () => {
    const t = $('#tools').getBoundingClientRect(); if (!t.height) return;
    document.documentElement.style.setProperty('--giro-max', `${Math.max(60, Math.round(t.top - 32))}px`);
    requestAnimationFrame(() => { if (!leyenda.style.right) leyenda.classList.toggle('al-lado', $('#giro-izq').getBoundingClientRect().top < 210); });   // pantallas bajas: la leyenda, a la derecha de la flecha de girar
  };
  new ResizeObserver(ajustaGiro).observe($('#tools')); addEventListener('resize', ajustaGiro);
  $('#tools').addEventListener('transitionend', ajustaGiro); new MutationObserver(ajustaGiro).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  ajustaGiro();
  const _ejeY = new THREE.Vector3(0, 1, 0), _off = new THREE.Vector3();
  function aplicaGiro(dt) {
    if (!giro.dir) return;
    if (S.flight || S.vuelo || S.mode !== 'explore') { giro.dir = 0; giro.resta = 0; return; }
    let a;
    if (giro.sostenido) { giro.vt = Math.min(1, (giro.vt ?? 0) + dt * 2.2); a = (0.17 + 0.1 * kVel) * giro.vt * dt; }   // 10–15°/s según la altura, arrancando poco a poco
    else if (giro.resta > 0) { a = Math.min(giro.resta, Math.max(0.1 * dt, giro.resta * Math.min(1, dt * 4))); giro.resta -= a; if (giro.resta <= 1e-4) { giro.resta = 0; giro.dir = 0; } }
    else return;
    _off.subVectors(camera.position, controls.target).applyAxisAngle(_ejeY, giro.dir * a);
    camera.position.copy(controls.target).add(_off); camera.lookAt(controls.target); controls.update();
  }

  // — brújula —
  const needle = $('#needle');
  $('#compass').addEventListener('click', () => { if (S.mode !== 'explore') return; const s = camState(); flyTo({ ...s, theta: 0 }, { dur: 1.0, shift: S.shiftTo }); });

  // — tutorial —
  const hMove = $('#hint-move'), hZoom = $('#hint-zoom'), hTap = $('#hint-tap'); let hintTimer = [];
  if (EN_INGLES) hTap.innerHTML = '<b>Tap a summit<br>to see its route</b><span class="rule"></span><small>Lost? The “?” button at the top explains everything</small>';
  function showHints() {
    if (store.get('tresmiles-tutorial')) return;
    hMove.classList.add('is-on'); hintTimer.push(setTimeout(() => { hMove.classList.remove('is-on'); hZoom.classList.add('is-on'); }, 6500),
      setTimeout(() => { hZoom.classList.remove('is-on'); hTap.classList.add('is-on'); }, 13000), setTimeout(hideHints, 19500));
    const nextStep = () => { hMove.classList.remove('is-on'); hintTimer.push(setTimeout(() => hZoom.classList.add('is-on'), 500)); canvas.removeEventListener('pointerdown', nextStep); };
    canvas.addEventListener('pointerdown', nextStep, { once: true });
    canvas.addEventListener('wheel', () => { if (hTap.classList.contains('is-on')) return; hintTimer.forEach(clearTimeout); hintTimer = [setTimeout(hideHints, 6500)]; hMove.classList.remove('is-on'); hZoom.classList.remove('is-on'); hTap.classList.add('is-on'); }, { once: true, passive: true });
  }
  function hideHints() { hintTimer.forEach(clearTimeout); hintTimer = []; hMove.classList.remove('is-on'); hZoom.classList.remove('is-on'); hTap.classList.remove('is-on'); store.set('tresmiles-tutorial', '1'); }

  // — acerca de —
  const about = $('#about');
  about.addEventListener('click', (e) => { if (e.target.closest('#abre-zonas')) { about.close(); abreZonas(); } if (e.target.closest('#abre-palabras')) { about.close(); palabras.abrir(); } });
  const botonPalabras = () => `<p><button type="button" class="btn-ruta btn-suave" id="abre-palabras">${EN_INGLES ? 'Mountain words' : 'Palabras de la montaña'}</button> <small>${EN_INGLES ? 'What glera, faja, tozal or rimaya mean, with examples on the map' : 'Qué es una glera, una faja, un tozal o una rimaya, con ejemplos en el mapa'}</small></p>`;
  function buildAbout() {
    const todas = peaks.map((p) => ({ p, f: fotos[p.foto] })).filter((u) => u.f), usadas = todas.filter((u) => !u.p.menor), menoresUsadas = todas.filter((u) => u.p.menor);
    const credFoto = (nombre, f) => {
      const fuente = f.fuente && f.fuente !== 'Wikimedia Commons' ? f.fuente : (f.archivo || 'Wikimedia Commons');
      const lic = f.licencia ? `, <a href="${esc(f.licencia_url || f.pagina)}" target="_blank" rel="noopener">${esc(f.licencia.replace('Public domain', 'Dominio público'))}</a>` : '';
      return `${esc(nombre)}: ${esc(f.autor)}${lic}${f.pagina ? `, vía <a href="${esc(f.pagina)}" target="_blank" rel="noopener">${esc(fuente)}</a>` : `, vía ${esc(fuente)}`}.`;
    };
    if (EN_INGLES) {   // «Acerca de» en inglés: mismo contenido y créditos (los nombres de fotos, autores y fuentes no se traducen)
      const credEN = (nombre, f) => {
        const fuente = f.fuente && f.fuente !== 'Wikimedia Commons' ? t(f.fuente) : (f.archivo || 'Wikimedia Commons');
        const lic = f.licencia ? `, <a href="${esc(f.licencia_url || f.pagina)}" target="_blank" rel="noopener">${esc(f.licencia)}</a>` : '';
        return `${esc(nombre)}: ${esc(f.autor)}${lic}${f.pagina ? `, via <a href="${esc(f.pagina)}" target="_blank" rel="noopener">${esc(fuente)}</a>` : `, via ${esc(fuente)}`}.`;
      };
      $('#about-body').innerHTML = `
      <h2>The 3,000ers of the Aragonese Pyrenees</h2>
      <p class="firma">Created by SKYLLION (FRANK)</p>
      ${botonPalabras()}
      ${APP_PAQ ? `<p><button type="button" class="btn-ruta btn-suave" id="abre-zonas">My areas</button> <small>High-quality packs to carry without coverage</small></p>` : ''}
      ${SIN_APK ? '' : `<h3>Android app</h3><p>The same website on your phone, <b>working without coverage</b> (about 510 MB), with features only the app has: <b>Where am I</b> (GPS and compass, with north up or the map turning with you), <b>SOS</b> (send your position by WhatsApp or SMS or to 112, and whether you will get down before dark), <b>Which mountains can I see</b> from your position and the <b>Camera</b> with the mountain names on top. <a href="${APK_URL}">Download the app</a> (or the <a href="${APK_MIN_URL}">light version</a>, 210 MB, without the detailed aerial photos of the summits, for phones with little space). When you open the file, Android asks for permission to install apps from outside Play Store: give it to your browser. New versions install over the old one.</p>`}
      <p>A 3D explorer of the summits above 3,000 metres in the Aragonese Pyrenees and along its border with France. It already includes ${totalActivas()} 3,000ers: about ${peaks.filter((p) => p.activo && !p.basica && !p.menor).length} with an example route, waypoints and photographs, and the rest with basic info (name, altitude, massif and location). It also has ${totalActivas(true)} summits between 2,000 and 3,000 m with simple info (name, altitude and position from OpenStreetMap, no route), shown by choosing “Below 3,000” or “All” in the selector.</p>
      <p><i>The summit descriptions and routes are still in Spanish: they are being translated.</i></p>
      <h3>Summits and routes</h3>
      <ul><li>Official altitudes and names: Order VMV/914/2020 (BOA no. 192) of the Government of Aragon, checked against tresmiles.es (CC0), Buyse (1993) and UIAA (1995).</li>
      <li>Routes, elevation gains and difficulties: our own summary based on public guides and route descriptions (Rutas Pirineos, Xiruca, Hiking Iberia, SummitPost, Wikiloc). The figures are for guidance only and vary by source.</li></ul>
      <h3>Terrain and imagery</h3>
      <ul><li>Terrain: Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA. Shown with a ×1.3 vertical exaggeration.</li>
      <li>Summits with their own detail (Aneto, Posets, Monte Perdido, Maladeta, Vignemale and others): the summit terrain comes from the IGN MDT05 (interpolated to 1 m) and the position from OpenStreetMap and the IGN Geodetic Network descriptions. The summit models (crosses, survey pillars, cairns, signs and rocks) were modelled in Blender from photographs of each summit; they are at the scale of the hikers, so they look much larger than in reality. The rock type is a visual approximation.</li>
      <li>Mahoma Pass (Aneto): the ridge and the summit cross are placed using the axis of the pass and the cross from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL) and the IGN MDT05 interpolated to 1.5 m. The granite fractures and blocks are a visual (procedural) approximation, not a survey. The cross (about 32 m in the model) and the hikers (about 21 m) are greatly enlarged, while keeping the proportion cross ≈ 1.5 times a hiker. The postures on the ridge and the rope are a graphic animation, not a simulation.</li>
      <li>Summit terrain detail: MDT05 (5 m) from the <a href="https://www.ign.es" target="_blank" rel="noopener">Spanish National Geographic Institute</a>, CC BY 4.0 © Instituto Geográfico Nacional de España, resampled to 6 m (12 m on phones) around each summit with info. On the summit of the Gran Facha, on the border, where the MDT05 has no data: RGE ALTI from the <a href="https://geoservices.ign.fr" target="_blank" rel="noopener">French IGN</a> (Géoplateforme, Licence Ouverte Etalab 2.0). PNOA orthophotos (25–50 cm, CC BY 4.0, © Instituto Geográfico Nacional de España) over the summit areas.</li>
      <li>Land cover (where there is forest, grassland or rock): <a href="https://esa-worldcover.org" target="_blank" rel="noopener">ESA WorldCover 2021</a> (10 m, CC BY 4.0), © ESA WorldCover project / Contains modified Copernicus Sentinel data. Trees are placed where that map shows woodland; their exact position, type and size are a visual approximation, not a forest inventory. The rock detail (strata, fractures, scree) is a procedural texture, not a geological survey.</li>
      <li>Satellite imagery: Sentinel-2 cloudless 2016 by <a href="https://s2maps.eu" target="_blank" rel="noopener">EOX IT Services GmbH</a> (CC BY 4.0), with modified Copernicus Sentinel data.</li>
      <li>Huts (position, altitude, beds, phone and website): © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors (ODbL). Summit weather forecast: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0), requested live when a summit is opened.</li>
      <li>Outlines and names of the tarns, names and positions of villages, and positions of huts and waypoints: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors (ODbL). Birds and ambient sound (wind, water and birdsong): our own animation and synthesis; the birds are an illustration, not real tracking. The bearded vulture, griffon vulture, cinereous vulture, Egyptian vulture (March to September) and the 3D chamois are our own Blender models. Bearded vulture call: recording by the “adalaves” channel on <a href="https://www.youtube.com/watch?v=FwhmelnlDUs" target="_blank" rel="noopener">YouTube</a>. Background music: our own composition with VSCO-2 Community Edition instruments (CC0).</li></ul>
      <h3>Summit photographs</h3>
      <p>Each photo is shown with its author’s name and a link to its source page (Wikimedia Commons, Wikiloc, Mendikat or others). Photos from Wikiloc and Mendikat are used with the author’s name and a link to their page; if you are the author and would rather it were removed, let us know and it will be taken down.</p>
      <ul>${usadas.map(({ p, f }) => `<li>${credEN(p.nombre, f)}</li>`).join('')}</ul>
      ${menoresUsadas.length ? `<details class="creditos-menores"><summary>Summits from 2,000 to 3,000 m (${menoresUsadas.length} photos)</summary><ul>${menoresUsadas.map(({ p, f }) => `<li>${credEN(p.nombre, f)}</li>`).join('')}</ul></details>` : ''}
      <h3>Routes and waypoints</h3>
      <ul>${Object.values(rutaDatos).flat().map((r) => r.propia ? `<li>${esc(r.nombre)}: track by ${esc(r.autor)}, author of Tresmiles.</li>` : r.osm ? `<li>${esc(r.nombre)}: route traced on the paths of <a href="${esc(r.autorUrl)}" target="_blank" rel="noopener">© OpenStreetMap contributors</a> (ODbL).</li>` : `<li>${esc(r.nombre)}: based on the track by <a href="${esc(r.autorUrl)}" target="_blank" rel="noopener">${esc(r.autor)}</a> on Wikiloc, corrected by Tresmiles to follow the paths; the original, to download, is on <a href="${esc(r.fuenteUrl)}" target="_blank" rel="noopener">its page</a>.</li>`).join('')}
      <li>The route waypoints come from the points marked on their authors’ tracks (Wikiloc).</li></ul>
      <h3>Waypoint photographs</h3>
      <ul>${Object.entries(fotosHitos).map(([k, f]) => `<li>${esc(f.titulo ?? hitosDatos.find((h) => h.foto === k)?.nombre ?? (peaks.find((p) => p.fotoCima?.foto === k) ? `Summit: ${peaks.find((p) => p.fotoCima?.foto === k).nombre}` : k))}: ${esc(f.autor)}${f.licencia ? `, <a href="${esc(f.licencia_url || f.pagina)}" target="_blank" rel="noopener">${esc(f.licencia)}</a>` : ''}${f.pagina ? `, via <a href="${esc(f.pagina)}" target="_blank" rel="noopener">${esc(t(f.fuente || 'Wikimedia Commons'))}</a>` : ''}.</li>`).join('')}</ul>
      <h3>3D models and animations</h3>
      <ul><li>Hiker animations (walking, jogging, running, crouching, tripping and rolling): <a href="https://quaternius.com" target="_blank" rel="noopener">Universal Animation Library</a> by Quaternius, CC0 (public domain). The mannequin was dressed and equipped in Blender (our own clothes, backpack, helmet and poles); the woman hiker is our own variant of the same mannequin.</li>
      <li>All other models (summits, wildlife, birds, huts and objects): modelled in Blender for this website from reference photographs.</li></ul>
      <h3>Fonts and software</h3>
      <ul><li>Cormorant Garamond and Barlow, SIL OFL 1.1 licence. three.js, MIT licence. Blender (GPL) for the models.</li></ul>
      <h3>Website addresses</h3>
      <p><a href="https://tresmiles.pages.dev/">tresmiles.pages.dev</a> and, as a backup, <a href="https://skyllion666-coder.github.io/tresmiles/">skyllion666-coder.github.io/tresmiles</a> (the same website). In Spain, some Cloudflare addresses are blocked during football matches at weekends: if the first one does not load, use the second.</p>
      <h3>Visits</h3>
      <p>This website uses <a href="https://www.goatcounter.com" target="_blank" rel="noopener">GoatCounter</a>, a visit counter without cookies that stores no personal data and does not follow you around other websites: it only counts how many times each page is opened. Your browser also keeps a note of how many times you have come in (only that number, on your own device), and the counter only receives the range («first time», «2», «3-5»…), never who you are. It also counts how many times each summit is opened, to know which ones people look at most (only the total for each summit).</p>
      <h3>Where people go</h3>
      <p>The footprints button lights up the places where people have passed with a GPS: faint orange for a few traces and yellow for many. Roads are shown in greyish blue and dirt tracks in sand, because many people also record GPS in the car. Tap a path to see whether it is very busy, used, rarely or very rarely used, with the real figures below: full traces (those people upload as public) and loose points (from private ones, which arrive mixed up, so the number of people cannot be known); while it is on, the example route turns green. It is made from the public GPS traces that people upload to <a href="https://www.openstreetmap.org/traces" target="_blank" rel="noopener">© OpenStreetMap</a>: the brighter, the more traces. It helps you spot the most trodden paths, for example to get back to a known trail if you leave your route. <b>It does not say whether a passage is safe</b>: there are traces across glaciers, snowfields and gullies, and from people who also got lost. A faint glow can be a single person.</p>
      <h3>Safety</h3>
      <p>This website does not replace a guidebook, a conditions report or experience in high mountains. Always check the forecast and the state of the route before setting out.</p>`;
      return;
    }
    $('#about-body').innerHTML = `
      <h2>Tresmiles del Pirineo aragonés</h2>
      <p class="firma">Creado por SKYLLION (FRANK)</p>
      ${botonPalabras()}
      ${APP_PAQ ? `<p><button type="button" class="btn-ruta btn-suave" id="abre-zonas">${t('Mis zonas')}</button> <small>${t('Paquetes de alta calidad para llevar sin cobertura')}</small></p>` : ''}
      ${SIN_APK ? '' : `<h3>App para Android</h3><p>La misma web dentro del móvil y <b>sin necesidad de cobertura</b> (unos 510 MB), con funciones que solo tiene la app: <b>Dónde estoy</b> (GPS y brújula, con el norte arriba o con el mapa girando contigo), <b>SOS</b> (enviar tu posición por WhatsApp o SMS o al 112, y si llegas abajo antes de que anochezca), <b>Qué montañas veo</b> desde tu posición y la <b>Cámara</b> con los nombres de las montañas encima. <a href="${APK_URL}">Descargar la app</a> (o la <a href="${APK_MIN_URL}">versión ligera</a>, 210 MB, sin las ortofotos de detalle de las cumbres, para móviles con poco espacio). Al abrir el archivo, Android pide permiso para instalar apps de fuera de Play Store: dáselo al navegador. Las versiones nuevas se instalan encima.</p>`}
      <p>Explorador 3D de las cumbres que superan los 3.000 metros en el Pirineo aragonés y su frontera. Incluye ya ${totalActivas()} tresmiles: unas ${peaks.filter((p) => p.activo && !p.basica && !p.menor).length} con ruta de ejemplo, hitos y fotografías, y el resto con una ficha básica (nombre, altitud, macizo y situación). Además, ${totalActivas(true)} cumbres de 2.000 a 3.000 m con una ficha sencilla (nombre, altitud y posición de OpenStreetMap, sin ruta), que se ven eligiendo «Menos de 3.000» o «Todas» en el selector.</p>
      <h3>Cumbres y rutas</h3>
      <ul><li>Altitudes y nombres oficiales: Orden VMV/914/2020 (BOA n.º 192) del Gobierno de Aragón, contrastadas con tresmiles.es (CC0), Buyse (1993) y UIAA (1995).</li>
      <li>Gracias a la colaboración de Santi (<a href="https://es.wikiloc.com/wikiloc/user.do?id=232557" target="_blank" rel="noopener">Santialpino</a>) por las rutas.</li>
      <li>Rutas, desniveles y dificultades: resumen propio a partir de guías y fichas públicas (Rutas Pirineos, Xiruca, Hiking Iberia, SummitPost, Wikiloc). Son cifras orientativas: varían según la fuente.</li></ul>
      <h3>Relieve e imagen</h3>
      <ul><li>Relieve: Copernicus DEM GLO-30, © DLR e.V. 2010-2014 y © Airbus Defence and Space GmbH 2014-2018, proporcionado por la Unión Europea y la ESA. Se muestra con una exageración vertical de ×1,3.</li>
      <li>Cimas con detalle propio (Aneto, Posets, Monte Perdido, Maladeta y Vignemale): el relieve de la cima sale del MDT05 del IGN (1 m interpolado) y su posición, de OpenStreetMap y de las reseñas de la Red Geodésica del IGN. Solo el Aneto muestra un elemento artificial (la cruz, confirmada en OpenStreetMap). En el Posets, el pilar roto del vértice (con su funda pintada «POSETS 3369», los hierros de la armadura y una cinta) se ha modelado en Blender a partir de fotografías de la cima y de la reseña del IGN; la roca de la cima, más oscura y en bloques angulosos, imita esas fotos. En el Monte Perdido, el pilar roto del vértice, el mojón de piedras y el buzón de cumbre con sus siluetas se han modelado en Blender a partir de fotografías de la cima (medidas del pilar según la reseña del IGN; el resto, estimado); están a la escala de los montañeros, por lo que el pilar se ha separado del mojón para que no se solapen. El tipo de roca (granito en Aneto, Maladeta y Posets; caliza en Monte Perdido) es una aproximación visual.</li>
      <li>Paso de Mahoma (Aneto): la arista y la cruz de cumbre se sitúan con el eje del paso y la cruz de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL) y el MDT05 del IGN interpolado a 1,5 m. Las fracturas y bloques de granito son una aproximación visual (procedural), no una medición. La cruz (unos 32 m en el modelo) y los montañeros (unos 21 m) están muy exagerados de tamaño, aunque guardan la proporción cruz ≈ 1,5 veces un montañero. Las posturas en la arista (agachados, manos en la roca, a cuatro apoyos) y la cuerda son una animación gráfica, no una simulación.</li>
      <li>Detalle del relieve en las cumbres: MDT05 (5 m) del <a href="https://www.ign.es" target="_blank" rel="noopener">Instituto Geográfico Nacional</a>, CC BY 4.0 © Instituto Geográfico Nacional de España, remuestreado a 6 m (12 m en móvil) en torno a cada cumbre con ficha. En la cima de la Gran Facha, en la frontera, donde el MDT05 no tiene dato: RGE ALTI del <a href="https://geoservices.ign.fr" target="_blank" rel="noopener">IGN de Francia</a> (Géoplateforme, Licence Ouverte Etalab 2.0). Ortofotografía del PNOA (25–50 cm, CC BY 4.0, © Instituto Geográfico Nacional de España) sobre la cima del Monte Perdido y del Aneto.</li>
      <li>Cobertura del suelo (dónde hay bosque, pradera o roca): <a href="https://esa-worldcover.org" target="_blank" rel="noopener">ESA WorldCover 2021</a> (10 m, CC BY 4.0), © ESA WorldCover project / Contains modified Copernicus Sentinel data. Los árboles se colocan donde ese mapa marca arbolado; su posición exacta, tipo (conífera o frondosa, según altitud y orientación) y tamaño son una aproximación visual, no un inventario forestal. El detalle de la roca (estratos, fracturas, canchales) es una textura procedural, no un levantamiento geológico.</li>
      <li>Imagen de satélite: Sentinel-2 cloudless 2016 de <a href="https://s2maps.eu" target="_blank" rel="noopener">EOX IT Services GmbH</a> (CC BY 4.0), con datos modificados de Copernicus Sentinel.</li>
      <li>Refugios (posición, altitud, plazas, teléfono y web): © colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL). Previsión del tiempo en las cumbres: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0), pedida en directo al abrir cada cumbre.</li>
      <li>Contornos y nombres de los ibones, nombres y posición de pueblos y aldeas, y posición de refugios y hitos: © colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL). Aves y sonido ambiente (viento, agua y cantos): animación y síntesis propias; las aves son una ilustración, no seguimiento real. El quebrantahuesos, el buitre leonado, el buitre negro, el alimoche (de marzo a septiembre) y el rebeco 3D son modelos propios hechos con Blender. Llamada del quebrantahuesos: grabación del canal «adalaves» en <a href="https://www.youtube.com/watch?v=FwhmelnlDUs" target="_blank" rel="noopener">YouTube</a>. Música de fondo: composición propia con instrumentos de VSCO-2 Community Edition (CC0).</li></ul>
      <h3>Fotografías de las cumbres</h3>
      <p>Cada foto se muestra con el nombre de su autor y un enlace a la página de origen (Wikimedia Commons, Wikiloc, Mendikat u otras). Las fotos de Wikiloc y Mendikat se usan con el nombre de su autor y el enlace a su ficha; si eres su autor y prefieres que se quite, dínoslo y se retirará.</p>
      <ul>${usadas.map(({ p, f }) => `<li>${credFoto(p.nombre, f)}</li>`).join('')}</ul>
      ${menoresUsadas.length ? `<details class="creditos-menores"><summary>Cumbres de menos de 3.000 m (${menoresUsadas.length} fotos)</summary><ul>${menoresUsadas.map(({ p, f }) => `<li>${credFoto(p.nombre, f)}</li>`).join('')}</ul></details>` : ''}
      <h3>Recorrido y hitos</h3>
      <ul>${Object.values(rutaDatos).flat().map((r) => r.propia ? `<li>${esc(r.nombre)}: track de ${esc(r.autor)}, autor de Tresmiles.</li>` : r.osm ? `<li>${esc(r.nombre)}: recorrido trazado por los senderos de <a href="${esc(r.autorUrl)}" target="_blank" rel="noopener">© colaboradores de OpenStreetMap</a> (ODbL).</li>` : `<li>${esc(r.nombre)}: basada en el track de <a href="${esc(r.autorUrl)}" target="_blank" rel="noopener">${esc(r.autor)}</a> en Wikiloc, corregida por Tresmiles para seguir los senderos; el original, para descargar, está en <a href="${esc(r.fuenteUrl)}" target="_blank" rel="noopener">su ficha</a>.</li>`).join('')}
      <li>Los hitos del recorrido salen de los puntos marcados en los tracks de sus autores (Wikiloc).</li></ul>
      <h3>Fotografías de los hitos</h3>
      <ul>${Object.entries(fotosHitos).map(([k, f]) => `<li>${esc(f.titulo ?? hitosDatos.find((h) => h.foto === k)?.nombre ?? (peaks.find((p) => p.fotoCima?.foto === k) ? `Cima: ${peaks.find((p) => p.fotoCima?.foto === k).nombre}` : k))}: ${esc(f.autor)}${f.licencia ? `, <a href="${esc(f.licencia_url || f.pagina)}" target="_blank" rel="noopener">${esc(f.licencia.replace('Public domain', 'Dominio público'))}</a>` : ''}${f.pagina ? `, vía <a href="${esc(f.pagina)}" target="_blank" rel="noopener">${esc(f.fuente || 'Wikimedia Commons')}</a>` : ''}.</li>`).join('')}</ul>
      <h3>Modelos 3D y animaciones</h3>
      <ul><li>Animaciones de los montañeros (andar, trotar, correr, agacharse, tropezar y rodar): <a href="https://quaternius.com" target="_blank" rel="noopener">Universal Animation Library</a> de Quaternius, CC0 (dominio público). El maniquí se ha vestido y equipado en Blender (ropa, mochila, casco y bastones propios); la montañera es una variante propia del mismo maniquí, con otra silueta, pelo y coleta.</li>
      <li>Resto de modelos (cimas, fauna, aves, refugios y objetos): modelados en Blender para esta web a partir de fotografías de referencia.</li></ul>
      <h3>Tipografías y software</h3>
      <ul><li>Cormorant Garamond y Barlow, licencia SIL OFL 1.1. three.js, licencia MIT. Blender (GPL) para los modelos.</li></ul>
      <h3>Direcciones de la web</h3>
      <p><a href="https://tresmiles.pages.dev/">tresmiles.pages.dev</a> y, de reserva, <a href="https://skyllion666-coder.github.io/tresmiles/">skyllion666-coder.github.io/tresmiles</a> (la misma web). En España, algunos fines de semana se bloquean direcciones de Cloudflare durante el fútbol: si la primera no carga, usa la segunda.</p>
      <h3>Visitas</h3>
      <p>Esta web usa <a href="https://www.goatcounter.com" target="_blank" rel="noopener">GoatCounter</a>, un contador de visitas sin cookies que no guarda datos personales ni te sigue por otras webs: solo cuenta cuántas veces se abre cada página. Además, tu navegador apunta cuántas veces has entrado (solo ese número, en tu propio dispositivo), y al contador le llega solo el tramo («primera vez», «2», «3-5»…), nunca quién eres. También cuenta cuántas veces se abre cada cumbre, para saber cuáles se miran más (solo el total de cada una).</p>
      <h3>Por dónde pasa la gente</h3>
      <p>El botón de las huellas ilumina los sitios por donde ha pasado gente con GPS: naranja tenue si son pocas trazas y amarillo si son muchas. Las carreteras se ven en azul grisáceo y las pistas en color arena, porque mucha gente graba el GPS también en el coche. Tocando un camino dice si es un paso muy frecuentado, frecuentado, poco o muy poco, con las cifras reales debajo: trazas completas (las que la gente sube como públicas) y puntos sueltos (de las privadas, que llegan mezclados y no permiten saber cuántas personas son), y mientras está encendido, la ruta de ejemplo se pinta en verde. Está hecho con las trazas GPS públicas que la gente sube a <a href="https://www.openstreetmap.org/traces" target="_blank" rel="noopener">© OpenStreetMap</a>: cuanto más brilla, más trazas. Sirve para ver los caminos más pisados, por ejemplo para volver a una senda conocida si te sales de la ruta. <b>No dice si un paso es seguro</b>: hay trazas por glaciares, neveros y canales, y de gente que también se perdió. Un brillo débil puede ser una sola persona.</p>
      <h3>Seguridad</h3>
      <p>Esta web no sustituye a una guía, a un parte de condiciones ni a la experiencia en alta montaña. Consulta siempre la previsión y el estado de la ruta antes de salir.</p>`;
  }
  buildAbout();

  // pantalla de inicio: elegir una cumbre por zonas (las activas, primero; las demás, «Próximamente»)
  function irDesdeInicio(id) {
    if (store.get('sonido') !== '0') { sonido.set(true); pintaSonido(); }
    S.mode = 'explore'; document.body.classList.add('is-ready'); $('#intro').classList.add('is-out');
    openPeak(id); ayuda.bienvenida();
  }
  (function buildIntro() {
    const lista = $('#intro-picos'), btn = $('#btn-elegir');
    const sel = introSel = crearSelector(lista, { picos: peaks, macizos: data.macizos, hecho: (id) => hechos.has(id), pasa: enCapa, capa: capaSel, cercania: kmAlCentro, elegir: (id) => { abre(false); irDesdeInicio(id); }, zonas: zonasSel, irZona: (id) => { abre(false); irAZona(id, true); } });
    // en el escritorio el desplegable se ajusta al espacio real: se abre hacia el lado con más sitio y se desplaza por dentro (en el móvil es una hoja a pantalla casi completa)
    const ajusta = () => {
      if (lista.hidden || isMobile()) { lista.style.maxHeight = ''; return; }
      const r = btn.getBoundingClientRect(), vh = window.innerHeight, abajo = vh - r.bottom - 20, arriba = r.top - 96;   // 96 px: deja libre la cabecera con el logo
      const sube = abajo < 300 && arriba > abajo;
      lista.classList.toggle('arriba', sube);
      lista.style.maxHeight = Math.max(180, Math.min(sube ? arriba : abajo, vh * 0.7)) + 'px';
    };
    const abre = (v) => { lista.hidden = !v; btn.setAttribute('aria-expanded', v); document.body.classList.toggle('selector-abierto', v); if (v) { sel.alAbrir(); ajusta(); if (matchMedia('(hover: hover)').matches) sel.input.focus(); } };
    window.addEventListener('resize', ajusta);
    btn.addEventListener('click', () => abre(lista.hidden));
    sel.cerrar.addEventListener('click', () => abre(false));
    sel.input.addEventListener('keydown', (e) => { if (e.key === 'Escape') abre(false); });
    lista.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); abre(false); btn.focus(); } });
    document.addEventListener('pointerdown', (e) => { if (!lista.hidden && !e.target.closest('#intro-elegir')) abre(false); });
  })();
  // — diagnóstico (solo en la app): qué ortofotos se cargaron y qué admite la tarjeta gráfica del móvil, para revisar fallos a distancia —
  function diagnosticoApp() {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const ev = (window.tresmilesDiag || []).slice(-12).reverse().map((e) => `<li>${e.ok ? '✓' : '✗'} ${esc(e.f)}${e.px ? ` (${e.px})` : ''}${e.ms != null ? ` · ${e.ms} ms` : ''}</li>`).join('') || '<li>Aún no se ha cargado ninguna foto de zona: abre una cumbre y vuelve aquí.</li>';
    return `<h3>Diagnóstico de la app</h3><ul class="diag">
      <li>Web v${esc(String(window.WEB_V || '?'))} · calidad ${CALIDAD_ALTA ? 'alta (HD)' : 'normal'} · dibujo ${terrain.movil ? 'móvil' : 'ordenador'}</li>
      <li>Tarjeta gráfica: ${esc(String(gpu))} · imagen máx. ${renderer.capabilities.maxTextureSize} px · pantalla ${innerWidth}×${innerHeight} ×${devicePixelRatio}${navigator.deviceMemory ? ` · memoria ${navigator.deviceMemory} GB` : ''}</li>
      <li>Texturas en memoria: ${renderer.info.memory.textures} · geometrías: ${renderer.info.memory.geometries}</li></ul>
      <p class="ruta-credito">Últimas fotos aéreas (✓ cargada, ✗ fallo):</p><ul class="diag">${ev}</ul>`;
  }
  $('#btn-about').addEventListener('click', () => ayuda.abrir());   // la última pestaña que se miró (o «El proyecto»)
  about.addEventListener('click', (e) => { if (e.target === about) about.close(); });

  // — arranque —
  buildFilters(); refreshLists();
  const introState = (p) => ({ t: new THREE.Vector3(p.w.x, 1900, p.w.z + 1500), theta: -0.4, phi: 1.04, r: 26000 });
  const focusPeak = peaks.find((p) => p.id === 'balaitus') ?? peaks[0];
  applyState(introState(focusPeak));
  await terrain.ready;
  window.Carga?.paso(5);
  terrain.settle(camera);

  function startExplore() {
    S.mode = 'explore'; document.body.classList.add('is-ready'); $('#intro').classList.add('is-out');
    flyTo(HOME, { dur: 4.2 }).then(() => ayuda.bienvenida()).then(() => { if (!S.active) showHints(); });
  }
  $('#btn-start').addEventListener('click', () => { if (store.get('sonido') !== '0') { sonido.set(true); pintaSonido(); } startExplore(); });

  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    if (S.active) S.shiftTo = viewShift();
  });
  addEventListener('hashchange', () => { if (!new URLSearchParams(location.search).has('directo')) return; const id = location.hash.slice(1); if (byId[id] && S.mode === 'explore' && S.active !== id) openPeak(id, { hash: false }); });

  // enlace directo a una cumbre (solo con ?directo#id): se salta la introducción. Sin ?directo se ignora el # para que
  // recargar o restaurar la pestaña nunca abra una ficha sola.
  const direct = new URLSearchParams(location.search).has('directo') ? byId[location.hash.slice(1)] : null;
  if (!direct && location.hash) history.replaceState(null, '', location.pathname + location.search);
  if (direct) { S.mode = 'explore'; document.body.classList.add('is-ready'); $('#intro').classList.add('is-out'); await openPeak(direct.id, { instant: true, hash: false }); }

  // — bucle —
  let last = performance.now(), orbit = 0;
  let zoomTxt = ''; const zoomInd = $('#zoom-ind') ?? document.createElement('span');
  function frame(now) {
    if (S.plano) { last = now; requestAnimationFrame(frame); return; }   // con el mapa plano abierto, el 3D descansa (batería y móviles lentos)
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    { // colores del cielo, la niebla y la luz ambiente hacia los de la luz elegida (el primer fotograma, de golpe)
      const L = S.look, T = L.to, kc = L.ini ? 1 - Math.exp(-dt * 1.1) : 1, u = sky.material.uniforms; L.ini = true;
      // con el tiempo real nublado, el cielo, la niebla y las nubes tiran a gris y el sol pierde fuerza; el relámpago lo ilumina todo un instante
      const o = tiempo.cubierto, gk = o * 0.75, fl = tiempo.destello;
      u.uTop.value.lerp(GRIS.c.copy(T.top).lerp(GRIS.top, gk), kc); u.uMid.value.lerp(GRIS.c.copy(T.mid).lerp(GRIS.mid, gk), kc); u.uHor.value.lerp(GRIS.c.copy(T.hor).lerp(GRIS.hor, gk), kc); u.uGlow.value.lerp(T.glow, kc);
      L.glowK += (T.glowK * (1 - o) - L.glowK) * kc; u.uGlowK.value = L.glowK;
      scene.fog.color.lerp(GRIS.c.copy(T.fog).lerp(GRIS.hor, gk), kc); renderer.setClearColor(scene.fog.color);
      hemi.color.lerp(T.hemiC, kc); hemi.groundColor.lerp(T.hemiG, kc); L.hemiK += (T.hemiK - L.hemiK) * kc; hemi.intensity = L.hemiK * Math.PI * (1 + 0.12 * o + 1.6 * fl);
      if (S.solK) sun.intensity = S.solK * (1 - 0.6 * o) + fl * 2.5;
      clouds?.setTinte(GRIS.c.copy(T.nube).lerp(GRIS.nube, gk), kc);
    }
    { const b = S.bruma, kk = 1 - Math.exp(-dt * 0.9); b.k += (b.to.k - b.k) * kk; b.t += (b.to.t - b.t) * kk; b.n += ((b.to.n ?? 24000) - b.n) * kk; b.f += ((b.to.f ?? 100000) - b.f) * kk; scene.fog.near = Math.round(b.n) + Math.min(0.995, b.k); scene.fog.far = Math.round(b.f) + Math.min(0.995, b.t); }   // la bruma cambia suavemente al cambiar la luz
    if (S.vuelo) tickVuelo(dt);
    else if (S.flight) tickFlight(dt);
    else if (S.mode === 'intro') {
      if (!reduced) { orbit += dt * 0.03; const s = introState(focusPeak); s.theta += orbit; applyState(s); }
    } else {
      // dentro de un paquete de zona (relieve de 1 m y foto de 25 cm) la cámara puede bajar hasta unas decenas de metros; fuera, lo de siempre (500 m)
      const tg = controls.target, enHD = !!paquete?.idx?.piezas?.some((d) => tg.x > d.x0 - 300 && tg.x < d.x0 + paquete.idx.lado + 300 && tg.z > d.z0 - 300 && tg.z < d.z0 + paquete.idx.lado + 300);
      if (!S.detalle) controls.minDistance = enHD ? 30 : 500;
      controls.update();
      const t = controls.target;
      t.x = clamp(t.x, geo.xmin + 600, geo.xmax - 600); t.z = clamp(t.z, geo.zmin + 600, geo.zmax - 600);
      t.y += (geo.heightAt(t.x, t.z) - t.y) * 0.08;
      const g = geo.heightAt(camera.position.x, camera.position.z) + (S.detalle || enHD ? 15 : 120);
      if (camera.position.y < g) camera.position.y = g;
      // cuánto se acerca el mapa: la distancia de la cámara al punto que se mira, en la cabecera (semitransparente)
      const dz = camera.position.distanceTo(t), txt = (dz < 1000 ? `${Math.round(dz / 10) * 10} m` : `${(dz / 1000).toFixed(dz < 10000 ? 1 : 0).replace('.', ',')} km`) + (enHD ? ' · HD' : '');
      if (txt !== zoomTxt) { zoomTxt = txt; zoomInd.textContent = txt; }
    }
    // desplazamiento del encuadre para que la cumbre quede a la vista junto a la ficha
    const k = 1 - Math.exp(-dt * 6);
    S.shift.x += (S.shiftTo.x - S.shift.x) * k; S.shift.y += (S.shiftTo.y - S.shift.y) * k;
    if (Math.abs(S.shift.x) + Math.abs(S.shift.y) > 0.5) camera.setViewOffset(innerWidth, innerHeight, S.shift.x, S.shift.y, innerWidth, innerHeight);
    else if (camera.view?.enabled) camera.clearViewOffset();
    { const sobre = camera.position.y - geo.heightAt(camera.position.x, camera.position.z), cerca = S.detalle ? 8 : sobre < 150 ? Math.max(3, Math.min(60, Math.round(sobre * 0.4))) : 60; if (camera.near !== cerca) { camera.near = cerca; camera.updateProjectionMatrix(); } }   // en las vistas de cerca (cima, Paso de Mahoma) el recorte cercano de 60 m cortaba los modelos; con la cámara baja (paquete, hasta 15 m del suelo), el recorte baja con ella: si no, se comía el suelo de delante y se veía el cielo
    camera.updateMatrixWorld();
    sky.position.copy(camera.position); estrellas.position.copy(camera.position);   // la cúpula del cielo acompaña a la cámara (con el mapa grande, parte quedaba más allá del plano lejano)
    { const m = estrellas.material, ob = S.noche ? 0.85 * (1 - tiempo.cubierto) : 0; m.opacity += (ob - m.opacity) * Math.min(1, dt * 0.8); estrellas.visible = m.opacity > 0.01; }
    terrain.update(camera); cumbres.update(camera); agujas.update(camera); paquete?.update(camera, controls.target); veg.update(camera); banderines.update(camera, now / 1000);
    clouds.update(dt, camera, !reduced && !S.claro);
    tiempo.update(dt, camera, renderer.domElement.height);
    updatePins();
    const tt = now / 1000;
    lagos?.update(tt); aves?.update(tt); fauna?.update(tt, dt); escalada.update(camera, dt);
    for (const l of Object.values(rutas)) for (const r of l) { r.update(dt); r.escalar(camera.position); }
    sendas.update(controls.target, camera); vivacs3d?.update(controls.target, camera); leyendaLineas();
    etiquetas.length = 0;
    const cerca = updateLagos(); updateHitos(); updateRefugios(); updatePueblos(); colocaEtiquetaActiva(dt); agrupaPines(); etiquetasPicos(); distribuyeEtiquetas(dt);
    if (S.detalle && !S.flight && controls.target.distanceTo(camera.position) > 700) { S.detalle = false; controls.minDistance = 500; }   // el usuario se ha alejado: vuelven los límites de siempre
    if (!!S.detalle !== detPrev) { detPrev = !!S.detalle; for (const l of Object.values(rutas)) for (const r of l) r.delgada?.(detPrev); }
    ajustaVelocidad(dt); aplicaGiro(dt);
    llamadasAve(now);
    sonido.update(camera.position.y - geo.heightAt(camera.position.x, camera.position.z), cerca);
    const az = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
    needle.style.transform = `rotate(${az}rad)`;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  await window.Carga?.fin();   // el 100 % se ve un instante antes de abrir el mapa
  document.body.classList.remove('is-loading');
  window.tresmiles = { plano, tiempo, scene, geo, veg, cumbres, agujas, escalada, nombrePico, puntoDelRelieve, openPeak, startExplore, goHome, camera, controls, terrain, S, peaks, flyTo, closeFicha, aves, fauna, lagos, sonido, rutas, panorama };
}

boot().catch((err) => {
  console.error(err);
  const t = $('#load-text'); if (t) t.textContent = 'No se ha podido iniciar el mapa 3D. Comprueba que tu navegador admite WebGL.';
});
