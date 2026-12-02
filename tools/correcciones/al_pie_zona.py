import json,glob,numpy as np,sys
exec(open('sim.py').read().split("def pie")[0])
lon,lat,RAD=float(sys.argv[1]),float(sys.argv[2]),float(sys.argv[3]); cx,cz=toX(lon,lat)
DIRS=[(np.cos(a),np.sin(a)) for a in np.linspace(0,2*np.pi,24,endpoint=False)]
def pie(x,z):
    c=h(x,z)
    if np.isnan(c): return x,z,0
    best=None
    for ux,uz in DIRS:
        if c-h(x+ux*10,z+uz*10)<12: continue          # sin pared (caída de más de 12 m en 10 m) en esta dirección
        for r in range(2,31):
            v=h(x+ux*r,z+uz*r)
            if np.isnan(v): break
            if (v-h(x+ux*(r+2),z+uz*(r+2)))/2<0.6:     # el pie: donde la pendiente ya es suave
                if best is None or r<best[0]: best=(r,x+ux*(r+1),z+uz*(r+1),c-v)
                break
    if best is None: return x,z,0
    # ¿de verdad está en una pared? hace falta suelo llano o subida a menos de 4 m en otra dirección (si no, es una cresta)
    return best[1],best[2],best[3]
def dens(V,paso=5):
    out=[V[0]]
    for a,b in zip(V,V[1:]):
        n=max(1,int(np.ceil(np.hypot(b[0]-a[0],b[1]-a[1])/paso)))
        out+= [(a[0]+(b[0]-a[0])*s/n,a[1]+(b[1]-a[1])*s/n) for s in range(1,n+1)]
    return out
dentro=lambda x,z: np.hypot(x-cx,z-cz)<RAD
tot=0
for f in sorted(glob.glob(f'{R}/data/sendas/*_*.json')):
    D=json.load(open(f)); cam=False
    for l in D['l']:
        x,z=l[1],l[2]; V=[(x,z)]
        for k in range(3,len(l),2): x+=l[k]; z+=l[k+1]; V.append((x,z))
        if not any(dentro(a,b) for a,b in dens(V,10)): continue
        V2=[]; mov=0
        for a,b in dens(V,5):
            if dentro(a,b):
                na,nb,d=pie(a,b)
                if d: mov+=1
                V2.append((na,nb))
            else: V2.append((a,b))
        if not mov: continue
        # quitar puntos casi alineados (≤1 m) para no inflar el archivo
        S=[V2[0]]
        for i in range(1,len(V2)-1):
            a,b,c=S[-1],V2[i],V2[i+1]
            ab=np.subtract(c,a); t=np.hypot(*ab) or 1
            if abs(ab[0]*(b[1]-a[1])-ab[1]*(b[0]-a[0]))/t>1.0: S.append(b)
        S.append(V2[-1])
        q=[(int(round(a)),int(round(b))) for a,b in S]
        nl=[l[0],q[0][0],q[0][1]]
        for (a,b),(c,d) in zip(q,q[1:]): nl+=[c-a,d-b]
        l[:]=nl; cam=True; tot+=mov; print(f.split('/')[-1],'línea: puntos movidos',mov)
    if cam and '--aplica' in sys.argv: json.dump(D,open(f,'w'),separators=(',',':'),ensure_ascii=False)
print('total',tot)
