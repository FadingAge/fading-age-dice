# Schneidet einzelne Schläge aus den Würfelaufnahmen von Kenney (Casino Audio 1.1, CC0) und packt sie als WAV in klang.json
import sys,glob,json,base64,struct,numpy as np
sys.path.insert(0,'/tmp/ton'); from onset import einsaetze; from an import lade
from scipy.signal import resample_poly
A='/tmp/ton/bgs/plugins/tabletop-sounds/assets/'; SR=44100; ZR=29400
def koerner(muster,lang,abst,mitoff):
    out=[]
    for p in sorted(glob.glob(A+muster)):
        x=lade(p); o,d=einsaetze(x); o=list(o)+[len(x)]
        for a,b in zip(o,o[1:]):
            # Anfang genau auf den Einsatz legen: 3 ms vor dem steilsten Punkt
            s=max(0,a-int(.004*SR)); w=x[s:min(b-int(.004*SR),s+int(lang*SR))].copy()
            if len(w)<abst*SR: continue
            f=int(min(.03,len(w)/SR*.35)*SR); w[-f:]*=np.linspace(1,0,f)**1.5; r=int(.0015*SR); w[:r]*=np.linspace(0,1,r)
            pk=np.abs(w).max(); 
            rau=np.sqrt(np.convolve(x**2,np.ones(441)/441,'valid')).min()
            if pk<.018 or pk<rau*14 or np.abs(w).argmax()>.02*SR: continue
            out.append((p.split('/')[-1],float(pk),w))
    return out
def pack(k):
    r=[]
    for n,pk,w in k:
        y=resample_poly(w,2,3); y=y/np.abs(y).max()*.92; b=(y*32767).astype('<i2').tobytes()
        h=b'RIFF'+struct.pack('<I',36+len(b))+b'WAVEfmt '+struct.pack('<IHHIIHH',16,1,1,ZR,ZR*2,2,16)+b'data'+struct.pack('<I',len(b)); r.append(base64.b64encode(h+b).decode())
    return r
holz=koerner('di*-throw-*.ogg',.17,.03,0); klick=koerner('dice-shake-*.ogg',.05,.016,0)
import numpy as np
def info(n,k):
    print(n,len(k),'Länge ms',[round(len(w)/44.1) for _,_,w in k][:40]); print('  Pegel',[round(p,2) for _,p,_ in k][:40])
info('holz',holz); info('klick',klick)
# kräftige und leichte Schläge trennen
holz.sort(key=lambda e:-e[1]); st=holz[:len(holz)*45//100]; le=holz[len(holz)*45//100:]; klick.sort(key=lambda e:-e[1]); klick=klick[:26]
alt=json.load(open('src/sounds.json')); neu={'stark':pack(st),'leicht':pack(le),'klick':pack(klick),'filz':alt['s']['felt'],'metall':alt['h']['metal'],'holzklick':alt['h']['wood']}
json.dump(neu,open('src/klang.json','w')); import os; print({k:len(v) for k,v in neu.items()},os.path.getsize('src/klang.json'))
