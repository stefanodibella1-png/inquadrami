import json,numpy as np
from PIL import Image,ImageDraw,ImageFilter
B={k:v['box'] for k,v in json.load(open('../build/art.json'))['layers'].items()}; X=json.load(open('extra.json')); src={k:f'../build/{k}.png' for k in B}; src.update({k:f'x_{k}.png' for k in X}); B.update(X)
# --- quale strato si vede in ogni punto della stampa
def full(k,box=None):
    x,y,w,h=box or B[k]; im=Image.open(src[k]).convert('RGBA').split()[3].resize((round(w),round(h)),Image.LANCZOS); c=Image.new('L',(1000,1414)); c.paste(im,(round(x),round(y))); return np.asarray(c,np.float32)/255
order=['sky','sun','etna','smoke','town','cactusL','van','wheel','wheel2','crate','cactusR','sign','hsh','body','armL','armR','zzz']
inner=np.zeros((1414,1000),np.float32); inner[42:1372,42:958]=1
al={}
for k in order:
    if k=='wheel2': b=B['wheel']; al[k]=full('wheel',(b[0]+550,b[1],b[2],b[3]))
    else: al[k]=full(k)
    if k!='sky': al[k]=al[k]*inner
vis={}; above=np.ones((1414,1000),np.float32)
for k in reversed(order): vis[k]=al[k]*above; above=above*(1-al[k])
vis['sky']=np.maximum(vis['sky'],1-inner)
# --- impaginazione
it=[]
for k,(x,y,w,h) in B.items():
    if k in('puff','lemon'): pass
    s=1.3 if w<=140 else 1.0; im=Image.open(src[k]).convert('RGBA').resize((round(w*s),round(h*s)),Image.LANCZOS)
    m=Image.new('L',im.size)
    if k in vis: m=Image.fromarray((np.clip(np.pad(vis[k],((0,400),(400,400)))[max(0,round(y)):round(y+h),400+round(x):400+round(x+w)] if y>=0 else np.pad(vis[k],((400,400),(400,400)))[400+round(y):400+round(y+h),400+round(x):400+round(x+w)],0,1)*255).astype('uint8')).filter(ImageFilter.MinFilter(3)).resize(im.size)
    it.append((k,im,[x,y,w,h],m))
b=B['wheel']; # la seconda ruota ha la sua maschera
im=[t for t in it if t[0]=='wheel'][0][1]; it.append(('wheel2',im,[b[0]+550,b[1],b[2],b[3]],Image.fromarray((vis['wheel2'][round(b[1]):round(b[1]+b[3]),round(b[0]+550):round(b[0]+550+b[2])]*255).astype('uint8')).filter(ImageFilter.MinFilter(3)).resize(im.size)))
d=Image.new('RGBA',(160,160),(255,255,255,0)); ImageDraw.Draw(d).ellipse((8,8,152,152),fill=(255,)*4); it.append(('dot',d.resize((40,40),Image.LANCZOS),[0,0,40,40],Image.new('L',(40,40))))
g=np.zeros((96,96,4),np.uint8); yy,xx=np.mgrid[0:96,0:96]; r=np.hypot(xx-47.5,yy-47.5)/46; g[...,3]=(np.clip(1-r,0,1)**1.3*255).astype('uint8'); it.append(('soft',Image.fromarray(g),[0,0,96,96],Image.new('L',(96,96))))
it.sort(key=lambda t:-t[1].height); W=2048; P=8; pos={'sky':(0,0)}; free=[[1000+P,0,W-1000-P,1414],[0,1414+P,W,3000]]
for t in it:
    if t[0]=='sky': continue
    w,h=t[1].width+P,t[1].height+P; best=None
    for i,(x,y,fw,fh) in enumerate(free):
        if w<=fw+P and h<=fh:
            sc=min(fw-w,fh-h)+(y>1414)*5000+(y>1414)*y
            if best is None or sc<best[0]: best=(sc,i)
    x,y,fw,fh=free.pop(best[1]); pos[t[0]]=(x,y)
    if y<1414 and fw-w>fh-h: free+=[[x+w,y,fw-w,fh],[x,y+h,w,fh-h]]
    else: free+=[[x+w,y,fw-w,h],[x,y+h,fw,fh-h]]
H=max(pos[k][1]+i.height for k,i,_,_ in it); H=(H+7)//8*8; A=Image.new('RGBA',(W,H)); V=Image.new('L',(W,H)); J={}
for k,i,b,m in it: A.paste(i,pos[k]); V.paste(m,pos[k]); J[k]=[*b,*pos[k],i.width,i.height]
A.save('atlas.webp',quality=80,method=6,alpha_quality=80); V.resize((W//2,H//2),Image.BOX).convert('RGB').save('vista.webp',quality=70,method=6); json.dump(J,open('atlas.json','w'),separators=(',',':')); print(A.size); V.resize((W//3,H//3)).save('v.png')
