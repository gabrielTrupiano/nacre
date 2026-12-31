"""Dessine le logo, l'icône et les décors : python3 tools/render_chrome.py public"""
import sys
import numpy as np
from PIL import Image, ImageFilter
# Rendu « chrome liquide » par lancer de rayons sur des champs de distance.
def norm(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def rot(p,ax,ay,az=0):
    cx,sx,cy,sy,cz,sz=np.cos(ax),np.sin(ax),np.cos(ay),np.sin(ay),np.cos(az),np.sin(az)
    x,y,z=p[...,0],p[...,1],p[...,2]
    y,z=cx*y-sx*z,sx*y+cx*z; x,z=cy*x+sy*z,-sy*x+cy*z; x,y=cz*x-sz*y,sz*x+cz*y
    return np.stack([x,y,z],-1)
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def star(p):
    # Deux fuseaux croisés, fondus au centre.
    def spindle(u,v,w,L):
        t=np.clip(np.abs(u)/L,0,1); r=.30*(1-t)**1.7+.018
        return np.hypot(np.hypot(v,w*1.05),np.maximum(np.abs(u)-L,0))-r
    x,y,z=p[...,0],p[...,1],p[...,2]
    return smin(spindle(y,x,z,1.0),spindle(x,y,z,.80),.20)*.55
def pearl(p): return np.linalg.norm(p,axis=-1)-.33
def logo_ring(p):
    a=np.arctan2(p[...,1],p[...,0]); tube=.185+.05*np.sin(2*a+.6)+.02*np.sin(3*a)
    return (np.hypot(np.hypot(p[...,0],p[...,1])-.70,p[...,2])-tube)*.8
def ring(p):
    a=np.arctan2(p[...,1],p[...,0]); tube=.2+.05*np.sin(3*a)
    return (np.hypot(np.hypot(p[...,0],p[...,1])-.62,p[...,2])-tube)*.8
def blob(p):
    c=[(-.34,.14,0,.40),(.30,.26,.05,.30),(.16,-.36,0,.36),(.62,-.10,0,.17),(-.62,-.38,0,.13)]
    d=None
    for x,y,z,r in c:
        s=np.linalg.norm(p-np.array([x,y,z]),axis=-1)-r; d=s if d is None else smin(d,s,.28)
    return d*.9
def env(d):
    # Studio : ciel perle, horizon violet profond, sol lilas, deux boîtes à lumière.
    y=d[...,1]; stops=[-1,-.45,-.12,-.02,.05,.3,.65,1]
    col=np.array([[206,200,255],[172,176,240],[104,98,186],[52,46,120],[150,168,236],[206,224,255],[242,245,255],[255,255,255]])/255
    w=y+.10*np.sin(d[...,0]*3.1+1)+.05*np.sin(d[...,0]*7+d[...,2]*3)
    c=np.stack([np.interp(w,stops,col[:,i]) for i in range(3)],-1)
    def box(v,s,k):
        t=np.clip((np.sum(d*norm(np.array(v)),-1)-s)*k,0,1)[...,None]; return t
    c=c+(1.15-c)*box([-.6,.75,.6],.90,14); c=c+(np.array([.80,.93,1.1])-c)*box([.9,.15,.45],.93,14)*.8
    c=c+(np.array([.98,.80,1.0])-c)*box([.1,-.8,.5],.9,9)*.6
    return c
def render(sdf,size,angles,zoom=1.12,ss=2,nacre=False):
    n=size*ss; g=(np.arange(n)+.5)/n*2-1; X,Y=np.meshgrid(g,-g); X=X*zoom;Y=Y*zoom
    o=np.stack([X,Y,np.full_like(X,2.)],-1); d=np.array([0,0,-1.])
    f=lambda p:sdf(rot(p,*angles))
    t=np.zeros_like(X); hit=np.zeros_like(X,bool)
    for _ in range(110):
        s=f(o+t[...,None]*d); hit|=s<.0012; t=np.where(hit|(t>4),t,t+s)
    p=o+t[...,None]*d; e=.012
    N=norm(np.stack([f(p+np.eye(3)[i]*e)-f(p-np.eye(3)[i]*e) for i in range(3)],-1))
    v=np.array([0,0,-1.]); R=v-2*np.sum(N*v,-1,keepdims=True)*N
    fres=(1-np.clip(N[...,2:3],0,1))**4
    c=env(R)*(1-.25*fres)+np.array([.85,.82,1.])*.25*fres
    if nacre:
        # Perle : reflets doux et irisés au lieu du chrome.
        u=np.clip(N[...,2:3],0,1); k=np.clip(np.sum(N*norm(np.array([-.5,.7,.6])),-1,keepdims=True),0,1)
        hue=2*np.pi*(1.1*(1-u)+.35*N[...,1:2])
        iris=np.concatenate([.5+.5*np.cos(hue+q) for q in (0.3,2.2,4.2)],-1)
        base=np.array([.80,.80,.97])*(.62+.42*k)+.16*(iris-.5)*(1.25-u)
        c=base+.95*k**60+.22*k**8+.10*env(R)
    a=hit.astype(float)[...,None]
    im=np.concatenate([np.clip(c,0,1)*a,a],-1).reshape(size,ss,size,ss,4).mean((1,3))
    al=im[...,3:]; im[...,:3]=np.where(al>0,im[...,:3]/np.maximum(al,1e-6),0)
    return Image.fromarray((np.clip(im,0,1)*255).round().astype('uint8'),'RGBA')
def logo(size):
    im=render(logo_ring,size,(-.42,.36,0),zoom=1.0)
    p=render(pearl,size,(0,0,0),zoom=1.0,nacre=True)
    im.alpha_composite(p); return im
def icon(size):
    # Fond perle avec un halo clair, puis le logo et son ombre douce.
    y,x=np.mgrid[0:size,0:size]/size
    c=np.array([238,232,255])*(1-y[...,None])+np.array([176,196,250])*y[...,None]
    glow=np.exp(-((x-.35)**2+(y-.25)**2)/.10)[...,None]
    bg=Image.fromarray(np.clip(c+(255-c)*glow*.8,0,255).astype('uint8'),'RGB').convert('RGBA')
    art=logo(int(size*.84)); at=(size-art.width)//2
    shadow=Image.new('RGBA',bg.size); shadow.paste((70,60,150,110),(at,at+size//28),art)
    bg.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(size/32))); bg.alpha_composite(art,(at,at))
    return bg.convert('RGB')

if __name__=='__main__':
    out=sys.argv[1]
    big=icon(512); big.save(out+'/icon-512.png',optimize=True)
    big.resize((180,180),Image.LANCZOS).save(out+'/apple-touch-icon.png',optimize=True)
    for name,image in [('logo',logo(400)),('star',render(star,400,(-.3,.5,.16))),('ring',render(ring,400,(-.75,.45,0))),('blob',render(blob,400,(.2,.3,0)))]:
        image.save(f'{out}/{name}.webp',quality=88)
