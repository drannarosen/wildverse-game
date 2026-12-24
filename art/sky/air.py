"""Two tables for sunlight in Earth's air: how much gets through, and how much comes from light scattered more than once.
Rayleigh, haze and ozone as in Hillaire's published code (SkyAtmosphereCommon.cpp, SetupEarthAtmosphere), in km."""
import sys
import numpy as np
P=sys.argv[1].rstrip('/')+'/'  # the folder for the two tables
Rg,Rt=6360.,6460.; BR=np.array([.005802,.013558,.033100]); MS,ME=.003996,.004440; BO=np.array([.000650,.001881,.000085])
def dens(h): h=np.maximum(h,0); return np.exp(-h/8),np.exp(-h/1.2),np.clip(1-abs(h-25)/15,0,1)
def ext(h): r,m,o=dens(h); return r[...,None]*BR+(m*ME)[...,None]+o[...,None]*BO
def sca(h): r,m,o=dens(h); return r[...,None]*BR+(m*MS)[...,None]
def top(r,mu): return -r*mu+np.sqrt(np.maximum(r*r*(mu*mu-1)+Rt*Rt,0))
def ground(r,mu): d=r*r*(mu*mu-1)+Rg*Rg; return np.where((d>=0)&(mu<0),-r*mu-np.sqrt(np.maximum(d,0)),np.inf)
NH,NM=128,512                          # height, then the cosine of the angle from straight up, both finer near the horizon
hs=100*(np.arange(NH)/(NH-1))**2; hs[0]=1e-3
def mu_of(u): v=2*u-1; return np.sign(v)*v*v
mus=mu_of(np.arange(NM)/(NM-1))
r=(Rg+hs)[:,None]*np.ones(NM); mu=np.ones(NH)[:,None]*mus; L=top(r,mu); n=400; tau=np.zeros((NH,NM,3))
for i in range(n): t=L*((i+.5)/n); tau+=ext(np.sqrt(r*r+t*t+2*r*mu*t)-Rg)*(L/n)[...,None]
T=np.exp(-tau); T[np.isfinite(ground(r,mu))]=0
print('light left straight down to the sea:',T[0,-1].round(3),'; Rayleigh depth in green %.3f'%(BR[1]*8))
def look(h,m):
    a=np.sqrt(np.clip(h,0,100)/100)*(NH-1); b=(np.sign(m)*np.sqrt(abs(m))+1)/2*(NM-1); i=np.clip(a.astype(int),0,NH-2); j=np.clip(b.astype(int),0,NM-2); f,g=(a-i)[...,None],(b-j)[...,None]
    return (T[i,j]*(1-g)+T[i,j+1]*g)*(1-f)+(T[i+1,j]*(1-g)+T[i+1,j+1]*g)*f
MH,MS_=32,64; Psi=np.zeros((MH,MS_,3)); D=16; k=np.arange(D*D*2); z=1-2*(k+.5)/len(k); ph=k*np.pi*(3-5**.5); dirs=np.stack([np.sqrt(1-z*z)*np.cos(ph),np.sqrt(1-z*z)*np.sin(ph),z],1); A=.1
for a in range(MH):
    rr=Rg+max(100*(a/(MH-1))**2,.01)
    for b_ in range(MS_):
        ms=mu_of(b_/(MS_-1)); sun=np.array([np.sqrt(1-ms*ms),0,ms]); g=ground(rr,dirs[:,2]); hit=np.isfinite(g); E=np.where(hit,g,top(rr,dirs[:,2])); N=40
        thr=np.ones((len(dirs),3)); L2=np.zeros((len(dirs),3)); f=np.zeros((len(dirs),3)); prev=0
        for i in range(N):
            t0,t1=E*(i/N)**2,E*((i+1)/N)**2; dt=t1-t0; p=np.array([0,0,rr])+dirs*((t0+t1)/2)[:,None]; q=np.linalg.norm(p,axis=1); h=q-Rg; s,e=sca(h),ext(h); step=np.exp(-e*dt[:,None]); w=thr*(1-step)/np.maximum(e,1e-12)*s
            L2+=w*look(h,(p@sun)/q)/(4*np.pi); f+=w; thr*=step
        p=np.array([0,0,rr])+dirs*E[:,None]; q=np.linalg.norm(p,axis=1); m=(p@sun)/q; L2+=np.where(hit,1.,0.)[:,None]*thr*look(np.zeros(len(m)),m)*np.maximum(m,0)[:,None]*A/np.pi
        Psi[a,b_]=L2.mean(0)/(1-f.mean(0))
T4=np.concatenate([T,np.ones((NH,NM,1))],-1).astype('<f4'); P4=np.concatenate([Psi,np.ones((MH,MS_,1))],-1).astype('<f4'); T4.tofile(P+'T.bin'); P4.tofile(P+'Psi.bin')
print('mean brightness of the noon sky from scattered light, red green blue:',Psi[0,-1].round(4),' at sunset:',Psi[0,MS_//2].round(5))
