import json,glob,numpy as np,sys
exec(open('sim.py').read().split("def pie")[0])
bx,bz=-11982,9549
def mueve(x,z):
    c=h(x,z)
    for r in range(2,31):
        v=h(x,z+r)
        if c-v>15 and (v-h(x,z+r+2))/2<0.8: return (x,z+r+1,c-v)
    return (x,z,0)
enseg=lambda x,z: bx-470<x<bx+10 and bz-130<z<bz+30
for f in sorted(glob.glob(f'{R}/data/sendas/*_*.json')):
    D=json.load(open(f)); cambio=False
    for l in D['l']:
        x,z=l[1],l[2]; V=[(x,z)]
        for k in range(3,len(l),2): x+=l[k]; z+=l[k+1]; V.append((x,z))
        if not any(enseg(a,b) for a,b in V): continue
        N=[]
        for a,b in V:
            if enseg(a,b):
                na,nb,d=mueve(a,b)
                if d: print(f,'senda',round(a-bx),round(b-bz),'->',round(na-bx),round(nb-bz),'baja',round(d)); cambio=True
                N.append((na,nb))
            else: N.append((a,b))
        if cambio:
            l[1],l[2]=int(round(N[0][0])),int(round(N[0][1])); q=[int(round(N[0][0])),int(round(N[0][1]))]
            for a,b in N[1:]: A,B=int(round(a)),int(round(b)); l[len(l):]=[]; q+= [A,B]
            nl=[l[0],q[0],q[1]]
            for i in range(2,len(q),2): nl+=[q[i]-q[i-2],q[i+1]-q[i-1]]
            l[:]=nl
    if cambio and '--aplica' in sys.argv: json.dump(D,open(f,'w'),separators=(',',':'),ensure_ascii=False)
