import numpy as np, sys
from scipy.ndimage import map_coordinates, gaussian_filter, gaussian_filter1d
from PIL import Image
S=int(sys.argv[1]); SS=2; N=S*SS
rng=np.random.default_rng(8)
D=np.pi/180
# texture domain: lon,lat in degrees, G cells/deg
G=10; W,H=220*G,180*G
def noise(sx,sy,oct=5,gain=.55):
    out=np.zeros((H,W));a=1
    for o in range(oct):
        n=gaussian_filter(rng.standard_normal((H,W)).astype('f4'),(max(sy*G/2**o,.6),max(sx*G/2**o,.6)),mode='wrap')
        out+=a*n/n.std();a*=gain
    return out/out.std()
lat=(np.arange(H)/G-90)[:,None]*np.ones((1,W)); lon=(np.arange(W)/G-110)[None,:]*np.ones((H,1))
# jets (deg per unit time): alternating with latitude
l1=lat[:,0]
jet=1.0*np.sin(l1*D*13+.6)*np.exp(-(l1/62)**2)+1.6*np.exp(-(l1/7)**2)
turb=noise(5,3,4,.5)
amp=.55+.9*np.exp(-((lat+14)/7)**2)+.5*np.exp(-((lat-16)/6)**2)+.5*np.exp(-((lat+38)/9)**2)
psi=turb*amp*1.5
psi+=gaussian_filter1d(np.cumsum(jet)/G,3)[:,None]*1.0
def vort(lo,la,rx,ry,s):
    global psi
    r2=((lon-lo)/rx)**2+((lat-la)/ry)**2
    m=np.exp(-r2**1.5*.6)
    psi=psi*(1-m)+s*np.exp(-r2*.9)*ry
GRS=(-9,-23,13,7.5)
vort(*GRS,3.2)
for i,(lo,la,r) in enumerate([(14,-34,3.2),(25,-34.5,2.6),(35,-34,2.8),(45,-35,2.3),(-34,-35,2.6),(-46,-34,2.2),(-30,-48,2.6),(20,-50,2.2)]): vort(lo,la,r*1.35,r,1.5)
u=np.gradient(psi,1/G,axis=0); v=-np.gradient(psi,1/G,axis=1)
# view sphere
yy,xx=np.mgrid[0:N,0:N]; R=N*.485
X=(xx+.5-N/2)/R; Y=-(yy+.5-N/2)/R; r2=X*X+Y*Y; ins=r2<1
Z=np.sqrt(np.clip(1-r2,0,1))
a=14*D; Xr=X*np.cos(a)+Y*-np.sin(a)*-1*-1; Yr=X*np.sin(a)*-1*1+Y*np.cos(a)
Xr=X*np.cos(a)+Y*np.sin(a); Yr=-X*np.sin(a)+Y*np.cos(a)
b=-16*D; Y2=Yr*np.cos(b)+Z*np.sin(b); Z2=-Yr*np.sin(b)+Z*np.cos(b)
LA=np.arcsin(np.clip(Y2[ins],-1,1))/D; LO=np.arctan2(Xr[ins],Z2[ins])/D
smp=lambda f,lo,la,o=1: map_coordinates(f,[(la+90)*G,(lo+110)*G],order=o,mode='nearest')
lo,la=LO.copy(),LA.copy(); T=float(sys.argv[2]) if len(sys.argv)>2 else 9; n=60; dt=T/n
uf,vf=u.astype('f4'),v.astype('f4')
for i in range(n):
    k1u,k1v=smp(uf,lo,la),smp(vf,lo,la)
    mu,mv=lo-k1u*dt/2,la-k1v*dt/2
    lo-=smp(uf,mu,mv)*dt; la=np.clip(la-smp(vf,mu,mv)*dt,-89,89)
# colour from origin latitude + detail
hx=lambda h:np.array([int(h[i:i+2],16) for i in(0,2,4)])/255
stops=[(-90,'6a4d42'),(-66,'7d5f50'),(-56,'94745c'),(-50,'b39a82'),(-46,'8d6f5c'),(-41,'c9b092'),(-37,'a27a5c'),(-33,'e6d3b3'),(-28,'f1e3cb'),(-24,'dcb88e'),(-20,'a65835'),(-16,'8d4228'),(-12,'b8683f'),(-8,'dfb282'),(-5,'f3e6ce'),(0,'f8efdd'),(4,'ecd2a8'),(7,'d29a63'),(10,'9a4c2c'),(15,'84402a'),(18,'b87350'),(22,'ead6b5'),(27,'cfae86'),(31,'a57f62'),(35,'d6bd99'),(41,'9c7c66'),(47,'b89f86'),(55,'82706a'),(66,'665c60'),(90,'544d55')]
xs=[s[0] for s in stops]; cs=np.array([hx(s[1])**2.2 for s in stops])
wob=noise(9,2,5,.6); fine=noise(1.6,.7,5,.7); fine2=noise(5,.5,5,.65)
q=la+smp(wob,lo,la)*1.3
col=np.stack([np.interp(q,xs,cs[:,i]) for i in range(3)],-1)
f=smp(fine,lo,la,1); f2=smp(fine2,lo,la,1)
col*=np.exp(.13*f+.15*f2)[:,None]
# storm colouring, using advected position so spirals show
gx,gy=(LO-GRS[0])/GRS[2],(LA-GRS[1])/GRS[3]; rr=np.sqrt(gx*gx+gy*gy)
ang=np.arctan2(gy,gx); rr2=rr+.035*smp(fine,LO,LA)*.7+.02*f
sm=lambda e0,e1,x:(lambda t:t*t*(3-2*t))(np.clip((x-e0)/(e1-e0),0,1))
sp=.5+.5*np.sin(ang*2+rr2*17+smp(turb,LO,LA)*.8)
red=(hx('c4502c')**2.2)[None]*(1-sp[:,None]*.45)+(hx('e88a5c')**2.2)[None]*sp[:,None]*.45
red=red*(np.exp(.12*f))[:,None]*(1.12-.3*sm(.3,.85,rr))[:,None]
ring=(hx('f4e6cc')**2.2)[None]*np.exp(.1*f+.08*f2)[:,None]
wR=(sm(1.32,1.02,rr2)*.85)[:,None]; col=col*(1-wR)+ring*wR
wS=sm(.96,.84,rr2)[:,None]; col=col*(1-wS)+red*wS
# light
L=np.array([-.52,-.38,.77]);L/=np.linalg.norm(L)
nl=X[ins]*L[0]+Y[ins]*L[1]+Z[ins]*L[2]
lit=np.clip(nl,0,1)**.8*(0.45+.55*Z[ins]**.45)
relief=np.exp(.05*f)
col=col*(lit*relief)[:,None]*1.12+np.array([.0048,.0037,.0044])
rgb=np.zeros((N,N,4)); al=np.clip((1-np.sqrt(r2))*R/1.0,0,1)
rgb[ins,:3]=np.clip(col,0,1); rgb[...,3]=al*ins
pm=rgb.copy(); pm[...,:3]*=pm[...,3:]
pm=pm.reshape(S,SS,S,SS,4).mean((1,3)); A=pm[...,3:]; c=np.where(A>0,pm[...,:3]/np.maximum(A,1e-6),0)
out=np.concatenate([np.clip(c,0,1)**(1/2.2),A],-1)
Image.fromarray((out*255+.5).astype('u1'),'RGBA').save('jup.png')
bg=Image.new('RGBA',(S,S),(15,12,14,255)); bg.alpha_composite(Image.open('jup.png')); bg.convert('RGB').save('jup_prev.png')
