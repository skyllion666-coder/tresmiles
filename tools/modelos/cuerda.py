"""Clips de escalada con cuerda para el montañero (se importa desde montanero_anim.py con el esqueleto ya cargado, igual que trepar.py):
«rapel»: bajando en rápel por una pared vertical, a saltos: los pies en la roca y las piernas casi horizontales, el tronco algo echado atrás, la mano izquierda
  en la cuerda por delante del pecho y la derecha frenando junto a la cadera; mira abajo por encima del hombro derecho. Un ciclo = un salto: se encoge,
  empuja, se separa de la pared (los pies se despegan) y vuelve a apoyarlos. El descenso y la separación los pone la web (js/escalada.js) con las mismas fases.
«asegurar»: de pie al pie de la pared, mirando arriba al compañero, dando cuerda (la mano izquierda sube y baja por la cuerda, la derecha frena).
«reunion»: colgado del arnés en una reunión de la pared, los pies apoyados en la roca, mirando arriba y dando cuerda.
Sistema de cada clip (Blender, el montañero mira hacia -Y, z arriba, metros): en «rapel» y «reunion» la pared es el plano y = 0 y el origen está donde
apoyan los pies; en «asegurar» el origen está en el suelo bajo los pies y la pared queda delante. La IK de dos huesos es la misma de trepar.py."""
import math
from mathutils import Vector, Matrix
from trepar import FPS, marco, perp, giro_propio, rx, ry, rz, suave, clamp

X = Vector((1, 0, 0)); Y = Vector((0, 1, 0)); Z = Vector((0, 0, 1))
fase_en = lambda f, a, b: suave((f - a) / (b - a))


def salto(f):
    """«rapel»: (distancia de la cadera a la pared, separación del pie, bajada del pie) a lo largo del ciclo. Los mismos tramos en js/escalada.js (RAPEL)."""
    if f < 0.2: return 0.80 - 0.18 * fase_en(f, 0.0, 0.2), 0.0, 0.0                 # aterriza y amortigua
    if f < 0.4: return 0.62 + 0.24 * fase_en(f, 0.2, 0.4), 0.0, 0.0                 # empuja
    if f < 0.85:                                                                     # en el aire: los pies se despegan un poco
        u = (f - 0.4) / 0.45; return 0.86 - 0.06 * fase_en(f, 0.4, 0.85), 0.16 * math.sin(math.pi * u), 0.06 * math.sin(math.pi * u)
    return 0.80, 0.0, 0.0


def cuadro(nombre, f, rest_cadera):
    """Postura en la fase f (0-1): cadera (posición, giros del tronco), cuello y cabeza, y para cada mano y pie: objetivo, polo y orientación."""
    s = math.sin(2 * math.pi * f); out = {}
    if nombre == 'rapel':
        d, sep, baja = salto(f)
        cad = Vector((0, d, 0.24 + 0.02 * s))
        out['tronco'] = (-40, -34, -28, -22); out['cuello'] = (rx(30) @ rz(-18), rx(16) @ rz(-28))
        out['pie'] = {sx: (Vector((sx * 0.19, sep, -baja)), Vector((sx * 0.35, 0, 1)), rx(-82) @ rz(sx * 8)) for sx in (1, -1)}
        out['mano'] = {1: (cad + Vector((0.07, -0.30, 0.46)), Vector((0.6, 0.2, -1)), 'cuerda'), -1: (cad + Vector((-0.24, 0.10, -0.06)), Vector((-0.7, 0.4, -0.4)), 'freno')}
    elif nombre == 'reunion':
        cad = Vector((0, 0.58 + 0.015 * s, 0.30))
        out['tronco'] = (-16, -12, -10, -8); out['cuello'] = (rx(-24) @ rz(6 * s), rx(-14))
        out['pie'] = {sx: (Vector((sx * 0.24, 0.0, -0.02 + (0.03 if sx > 0 else 0))), Vector((sx * 0.6, 0, 1)), rx(-80) @ rz(sx * 14)) for sx in (1, -1)}
        tira = 0.5 + 0.5 * math.sin(2 * math.pi * f)   # da cuerda: la izquierda sube por la cuerda mientras la derecha la saca del aparato
        out['mano'] = {1: (cad + Vector((0.06, -0.26, 0.42 + 0.14 * tira)), Vector((0.6, 0.2, -1)), 'cuerda'), -1: (cad + Vector((-0.22, 0.02 + 0.08 * tira, -0.04)), Vector((-0.7, 0.4, -0.4)), 'freno')}
    else:   # asegurar, de pie
        cad = rest_cadera + Vector((0, 0.05, -0.05 + 0.008 * s))
        out['tronco'] = (-4, -8, -12, -16); out['cuello'] = (rx(-38) @ rz(8 * s), rx(-26))
        out['pie'] = {sx: (Vector((sx * 0.14, -0.10 + (0.08 if sx < 0 else 0), 0)), Vector((sx * 0.15, -1, 0)), rz(sx * 12)) for sx in (1, -1)}
        tira = 0.5 + 0.5 * math.sin(2 * math.pi * f)
        out['mano'] = {1: (cad + Vector((0.10, -0.26, 0.52 + 0.16 * tira)), Vector((0.7, 0.2, -1)), 'cuerda'), -1: (cad + Vector((-0.22, -0.02 + 0.10 * tira, -0.02)), Vector((-0.7, 0.4, -0.4)), 'freno')}
    out['cadera'] = cad
    return out


CLIPS = {'rapel': 42, 'reunion': 60, 'asegurar': 60}   # fotogramas del ciclo (a 30 fps)


def hacer(arm, nombre):
    import bpy
    N = CLIPS[nombre]
    sc = bpy.context.scene; sc.frame_start, sc.frame_end = 0, N; sc.render.fps = FPS
    arm.animation_data_create(); act = bpy.data.actions.new(nombre); arm.animation_data.action = act
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    B = arm.data.bones; R0 = {b.name: b.matrix_local.copy() for b in B}
    rel = {b.name: (R0[b.parent.name].inverted() @ R0[b.name]) if b.parent else R0[b.name] for b in B}
    cab = lambda n: R0[n].to_translation()
    MIEMBRO = {}
    for l, sx in (('L', 1), ('R', -1)):
        for nom, hs, eje in (('mano', ('DEF-upper_arm', 'DEF-forearm', 'DEF-hand'), Vector((0, 0, -sx))), ('pie', ('DEF-thigh', 'DEF-shin', 'DEF-foot'), Vector((1, 0, 0)))):
            a, b, cc = (f'{h}.{l}' for h in hs); y1 = (cab(b) - cab(a)); y2 = (cab(cc) - cab(b))
            MIEMBRO[(nom, sx)] = dict(h=(a, b, cc), L1=y1.length, L2=y2.length, m1=marco(y1.normalized(), perp(eje, y1.normalized())), m2=marco(y2.normalized(), perp(eje, y2.normalized())), y2=y2.normalized(), l=l)
    TALON = cab('DEF-foot.L') - Vector((cab('DEF-toe.L').x, cab('DEF-toe.L').y, 0))
    HUESOS = ['root', 'DEF-hips', 'DEF-spine.001', 'DEF-spine.002', 'DEF-spine.003', 'DEF-neck', 'DEF-head'] + [f'{h}.{l}' for l in 'LR' for h in
              ('DEF-shoulder', 'DEF-upper_arm', 'DEF-forearm', 'DEF-hand', 'DEF-thigh', 'DEF-shin', 'DEF-foot', 'DEF-toe')]
    rest_cadera = cab('DEF-hips'); previo = {}; corto = 0
    for fr in range(N + 1):
        f = (fr % N) / N; W = {}; base = {}; c = cuadro(nombre, f, rest_cadera)

        def pon(n, D, pos=None):
            P = (W[B[n].parent.name] @ rel[n]) if B[n].parent else rel[n]
            M = (D @ R0[n].to_3x3()).to_4x4(); M.translation = pos if pos is not None else P.to_translation()
            W[n] = M; base[n] = P.inverted() @ M
        junta = lambda n: (W[B[n].parent.name] @ rel[n]).to_translation()
        pon('root', Matrix.Identity(3))
        t = c['tronco']; pon('DEF-hips', rx(t[0]), c['cadera'])
        for n, g in zip(('DEF-spine.001', 'DEF-spine.002', 'DEF-spine.003'), t[1:]): pon(n, rx(g))
        pecho = rx(t[3])
        pon('DEF-neck', c['cuello'][0]); pon('DEF-head', c['cuello'][1])
        for (nom, sx), mb in MIEMBRO.items():
            a, b, cc = mb['h']
            if nom == 'mano':
                obj, polo, tipo = c['mano'][sx]
                pon(f'DEF-shoulder.{mb["l"]}', pecho @ ry(-sx * (12 if tipo == 'cuerda' else 0)))
                # agarrando la cuerda: los dedos hacia delante y la palma hacia dentro (la cuerda queda en el puño)
                dedos = (Vector((-sx * 0.25, -1, 0.15)) if tipo == 'cuerda' else Vector((-sx * 0.2, -0.45, -1))).normalized(); palma = perp(Vector((-sx, 0, 0)), dedos)
                D3 = marco(dedos, palma) @ marco(Vector((sx, 0, 0)), Vector((0, 0, -1))).transposed()
                obj = obj - dedos * 0.08
            else:
                toe, polo, D3 = c['pie'][sx]; obj = toe + D3 @ TALON
            J = junta(a); v = obj - J; d = v.length; tope = (mb['L1'] + mb['L2']) * 0.985
            if d > tope: corto += 1; v = v * (tope / d); d = tope; obj = J + v
            dr = v / d; p = perp(polo, dr); x1 = (mb['L1'] ** 2 - mb['L2'] ** 2 + d * d) / (2 * d); h = math.sqrt(max(mb['L1'] ** 2 - x1 * x1, 0.0))
            codo = J + dr * x1 + p * h; eje = p.cross(dr)
            D1 = marco((codo - J).normalized(), eje) @ mb['m1'].transposed(); D2 = marco((obj - codo).normalized(), eje) @ mb['m2'].transposed()
            if nom == 'mano': D2 = D2 @ Matrix.Rotation(0.6 * giro_propio((D2.transposed() @ D3).to_quaternion(), mb['y2']), 3, mb['y2'])
            pon(a, D1); pon(b, D2); pon(cc, D3)
            if nom == 'pie': pon(f'DEF-toe.{mb["l"]}', D3)
        for n in HUESOS:
            pb = arm.pose.bones[n]; q = base[n].to_quaternion()
            if n in previo and q.dot(previo[n]) < 0: q.negate()
            previo[n] = q.copy(); pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=fr)
            if n in ('root', 'DEF-hips'): pb.location = base[n].to_translation(); pb.keyframe_insert('location', frame=fr)
    for fc in act.fcurves:
        for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    print(f'{nombre}: {N} fotogramas; fuera de alcance {corto} veces')
    act.use_fake_user = True
    return act
