// Agujas de roca a escala real (El Puro de Riglos…). El relieve es una malla de alturas (una sola altura por punto) y el LiDAR de suelo las recorta,
// así que una aguja exenta de pocos metros de ancho sale como un bulto. Aquí se pone un modelo 3D hecho con la nube LiDAR completa del PNOA
// (forma, altura e inclinación reales) y la textura de una foto (tools/aguja_lidar.py → models/aguja-<id>.glb, data/agujas.json).
// El modelo va en metros con el origen en su base (x este, y arriba, z sur); se coloca a la altitud real de la base con la misma exageración vertical que el relieve.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXAG } from './geo.js';

export function crearAgujas({ scene, veg }) {
  let lista = null, cuenta = 0;
  const puestas = new Map(), cargando = new Set();
  fetch(`data/agujas.json?v=${window.WEB_V || 0}`).then((r) => (r.ok ? r.json() : [])).then((j) => {
    lista = j;
    if (veg && lista.length) {   // sin árboles al pie de las agujas (radio `libre`, 20 m por defecto): la taparían
      veg.evita = (x, z) => lista.some((a) => Math.hypot(x - a.x, z - a.z) < (a.libre ?? 20));
      for (const a of lista) veg.refrescar({ x0: a.x - 30, z0: a.z - 30, x1: a.x + 30, z1: a.z + 30 });
    }
  }).catch(() => { lista = []; });
  const CARGA = 4000, QUITA = 6000;
  return {
    get puestas() { return [...puestas.keys()]; },
    datos: (id) => lista?.find((a) => a.id === id),   // para js/escalada.js: los escaladores trepan por el modelo
    objeto: (id) => puestas.get(id),
    update(cam) {
      if (!lista?.length || ++cuenta % 20) return;
      for (const a of lista) {
        const d = Math.hypot(a.x - cam.position.x, a.z - cam.position.z);
        if (d < CARGA && !puestas.has(a.id) && !cargando.has(a.id)) {
          cargando.add(a.id);
          new GLTFLoader().load(`${a.modelo}?v=${window.WEB_V || 0}`, (g) => {
            cargando.delete(a.id);
            const o = g.scene;
            o.traverse((c) => {   // la textura viene de una foto al sol: algo de luz propia para que no se ennegrezca en la cara de sombra
              if (!c.isMesh || !c.material?.map) return;
              c.material.emissive?.setRGB(0.07, 0.065, 0.06); c.material.emissiveMap = c.material.map; c.material.color?.setRGB(1.0, 0.93, 0.84); c.material.needsUpdate = true;   // algo más cálida: la luz de la web es más fría que la de la foto
            });
            o.position.set(a.x, a.base * EXAG, a.z); o.scale.set(1, EXAG, 1); o.updateMatrixWorld(true);
            scene.add(o); puestas.set(a.id, o);
          }, undefined, () => cargando.delete(a.id));
        } else if (d > QUITA && puestas.has(a.id)) {
          const o = puestas.get(a.id); scene.remove(o);
          o.traverse((c) => { if (c.isMesh) { c.geometry.dispose(); c.material.map?.dispose(); c.material.dispose(); } });
          puestas.delete(a.id);
        }
      }
    },
  };
}
