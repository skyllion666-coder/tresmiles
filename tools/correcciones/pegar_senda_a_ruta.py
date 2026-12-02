import json,glob,numpy as np,sys
exec(open('comp.py').read().split("cx,cz=")[0])
lon,lat,RAD,DMAX=float(sys.argv[1]),float(sys.argv[2]),float(sys.argv[3]),float(sys.argv[4]); cx,cz=toX(lon,lat)
Q=json.load(open(f'{R}/data/rutas/tallon-goriz.json'))['puntos']; T=np.array([toX(q[0],q[1]) for q in Q])
def proy(x,z):
    A=T[:-1];B=T[1:];AB=B-A;L=(AB**2).sum(1)+1e-9;t=np.clip(((x-A[:,0])*AB[:,0]+(z-A[:,1])*AB[:,1])/L,0,1)
    P=A+AB*t[:,None];d=np.hypot(P[:,0]-x,P[:,1]-z);i=d.argmin();return P[i],d[i]
def dens(V,paso=5):
    out=[V[0]]
    for a,b in zip(V,V[1:]):
        n=max(1,int(np.ceil(np.hypot(b[0]-a[0],b[1]-a[1])/paso))); out+=[(a[0]+(b[0]-a[0])*s/n,a[1]+(b[1]-a[1])*s/n) for s in range(1,n+1)]
    return out
tot=0
for f in sorted(glob.glob(f'{R}/data/sendas/*_*.json')):
    D=json.load(open(f)); cam=False
    for n,l in enumerate(D['l']):
        if not (f.endswith('/-3_1.json') and n in (8,10)): continue
        x,z=l[1],l[2]; V=[(x,z)]
        for k in range(3,len(l),2): x+=l[k]; z+=l[k+1]; V.append((x,z))
        V2=[];mov=0
        for a,b in dens(V):
            if np.hypot(a-cx,b-cz)<RAD:
                p,d=proy(a,b)
                if 0.5<d<DMAX: V2.append((p[0],p[1])); mov+=1; continue
            V2.append((a,b))
        if not mov: continue
        S=[V2[0]]
        for i in range(1,len(V2)-1):
            a,b,c=S[-1],V2[i],V2[i+1]; ab=(c[0]-a[0],c[1]-a[1]); t=np.hypot(*ab) or 1
            if abs(ab[0]*(b[1]-a[1])-ab[1]*(b[0]-a[0]))/t>1.0: S.append(b)
        S.append(V2[-1]); q=[(int(round(a)),int(round(b))) for a,b in S]
        nl=[l[0],q[0][0],q[0][1]]
        for (a,b),(c,d) in zip(q,q[1:]): nl+=[c-a,d-b]
        l[:]=nl; cam=True; tot+=mov; print(f.split('/')[-1],'puntos pegados a la ruta',mov)
    if cam and '--aplica' in sys.argv: json.dump(D,open(f,'w'),separators=(',',':'),ensure_ascii=False)
print('total',tot)
