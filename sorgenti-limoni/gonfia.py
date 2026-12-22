# Da un disegno a livelli (PNG trasparenti) a solidi 3D. Vale per qualsiasi disegno: basta la ricetta qui sotto.
import json,numpy as np,cv2,struct
from PIL import Image
from scipy.spatial import Delaunay
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
A=json.load(open('atlas.json')); atlas=np.asarray(Image.open('atlas.webp').convert('RGBA'))
# forma: ('tondo', volume) gonfia come un palloncino; ('solido', spessore, bordo) come un blocco dai bordi smussati
R={'body':('tondo',.8),'armL':('tondo',1),'armR':('tondo',1),'lemon':('tondo',.95),'puff':('tondo',.95),'cactusL':('tondo',.75),'cactusR':('tondo',.75),'etna':('tondo',.42),
   'van':('solido',62,16),'crate':('solido',70,16),'wheel':('solido',20,10),'sign':('solido',20,8),'town':('solido',46,8),'sun':('solido',16,8),
   'eopen':('tondo',.55,'body'),'eclosed':('solido',3,3,'body'),'m0':('solido',3,3,'body'),'m1':('tondo',.12,'body'),'m2':('tondo',.3,'body')}
CUT={'van':1134}
def alpha(k):
    b=A[k]; a=atlas[b[5]:b[5]+b[7],b[4]:b[4]+b[6],3]; return cv2.resize(a,(round(b[2]*2),round(b[3]*2)),interpolation=cv2.INTER_AREA) # 2 px per unità
H={}
def height(k):
    r=R[k]; a=cv2.copyMakeBorder(alpha(k),8,8,8,8,cv2.BORDER_CONSTANT); m=a>110
    if k in CUT: m[round((CUT[k]-A[k][1])*2)+8:]=False
    d=cv2.distanceTransform(m.astype('uint8'),cv2.DIST_L2,5)/2
    if r[0]=='solido': t=np.clip(d/r[2],0,1); z=r[1]*np.sqrt(np.clip(1-(1-t)**2,0,1))
    else:
        f=max(1,int(np.ceil(max(m.shape)/260))); s=cv2.resize(m.astype('float32'),None,fx=1/f,fy=1/f,interpolation=cv2.INTER_AREA)>.5; ys,xs=np.nonzero(s); idx=-np.ones(s.shape,int); idx[ys,xs]=range(len(ys)); n=len(ys); I=[np.arange(n)];J=[np.arange(n)];V=[np.full(n,4.)]
        for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
            q=idx[np.clip(ys+dy,0,s.shape[0]-1),np.clip(xs+dx,0,s.shape[1]-1)]; o=q>=0; I.append(np.arange(n)[o]);J.append(q[o]);V.append(np.full(o.sum(),-1.))
        h=np.zeros(s.shape,'float32'); h[ys,xs]=spsolve(coo_matrix((np.concatenate(V),(np.concatenate(I),np.concatenate(J))),shape=(n,n)).tocsc(),np.full(n,4.*(f/2)**2)); h=cv2.resize(h,(m.shape[1],m.shape[0]),interpolation=cv2.INTER_CUBIC); z=np.sqrt(np.clip(h,0,None))*r[1]; z*=np.clip(d/1.5,0,1)**.5
    z[~m]=0; return m,d,cv2.GaussianBlur(z,(0,0),1.2)*(m)
buf_v=[];buf_i=[];IDX={};nv=ni=0
def mesh(k,name=None,rect=None):
    global nv,ni; b=A[k]; m,d,z=height(k); H.setdefault(k,(z,b)); base=np.zeros_like(z); r=R[k]
    if r[-1]=='body' :
        Z,B=H['body']; ys,xs=np.mgrid[0:z.shape[0],0:z.shape[1]]; u=((xs-8)/2+b[0]-B[0])*2+8; v=((ys-8)/2+b[1]-B[1])*2+8; base=cv2.remap(Z,u.astype('float32'),v.astype('float32'),cv2.INTER_LINEAR)+1
    P=[]; size=max(b[2],b[3]); step=5 if size<150 else 9 if size<400 else 15
    lev=[0.0]+([1.5,4,8,15,26,42] if r[0]=='tondo' else [r[2]*q for q in(.08,.3,.6,1)])
    for l in lev:
        c,_=cv2.findContours(((d>l) if l else m).astype('uint8'),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
        for q in c:
            q=q[:,0,:]; 
            if len(q)<10: continue
            s=max(4,int(step*2*(.8 if l<9 else 1.2))); P+= [(x,y,l==0) for x,y in q[::s]]
    g=int(step*2*(1.6 if r[0]=='tondo' else 3)); P+=[(x,y,False) for y in range(8,m.shape[0],g) for x in range(8,m.shape[1],g) if d[y,x]>lev[-1 if r[0]=='solido' else 2]+step*.6]
    P=np.array(P,float); _,o=np.unique(P[:,:2],axis=0,return_index=True); P=P[o]; T=Delaunay(P[:,:2]+np.random.default_rng(1).uniform(-.01,.01,(len(P),2))).simplices
    M=cv2.dilate(m.astype('uint8'),np.ones((3,3))); C=P[T][:,:,:2]; ok=np.ones(len(T),bool)
    for w in((1/3,1/3,1/3),(.5,.5,0),(0,.5,.5),(.5,0,.5)): q=(C*np.array(w)[None,:,None]).sum(1).round().astype(int); ok&=M[q[:,1],q[:,0]]>0
    T=T[ok]; xi=P[:,0].astype(int); yi=P[:,1].astype(int); zz=z+base; gx=cv2.Sobel(zz,cv2.CV_32F,1,0,ksize=3)/4; gy=cv2.Sobel(zz,cv2.CV_32F,0,1,ksize=3)/4 # per unità
    dx=cv2.Sobel(cv2.GaussianBlur(m.astype('float32'),(0,0),3),cv2.CV_32F,1,0); dy=cv2.Sobel(cv2.GaussianBlur(m.astype('float32'),(0,0),3),cv2.CV_32F,0,1)
    N=np.stack([-gx[yi,xi],-gy[yi,xi],np.ones(len(P))],1); e=P[:,2]>0; N[e]=np.stack([-dx[yi,xi],-dy[yi,xi],np.full(len(P),.25)*np.hypot(dx[yi,xi],dy[yi,xi])+1e-4],1)[e]; N/=np.linalg.norm(N,axis=1)[:,None]
    Zv=np.where(e,base[yi,xi],zz[yi,xi]); X=(P[:,0]-8)/2+b[0]; Y=(P[:,1]-8)/2+b[1]
    v=np.zeros(len(P),dtype=[('p','<i2',3),('_','<i2'),('n','i1',3),('q','i1')]); v['p']=np.stack([X*8,Y*8,Zv*64],1).round(); v['n']=(N*127).round(); T=T.astype('<u2')
    buf_v.append(v.tobytes()); buf_i.append(T.tobytes()); IDX[name or k]=[nv,len(P),ni,T.size]; nv+=len(P); ni+=T.size
for k in ['body']+[k for k in R if k!='body']: mesh(k)
# pezza per la bocca: rettangolo aderente alla buccia
Z,B=H['body']; gx=np.linspace(164,236,10); gy=np.linspace(1236,1290,8); Y,X=np.meshgrid(gy,gx,indexing='ij'); u=((X-B[0])*2+8).round().astype(int); w=((Y-B[1])*2+8).round().astype(int); s1=cv2.Sobel(Z,cv2.CV_32F,1,0)/4; s2=cv2.Sobel(Z,cv2.CV_32F,0,1)/4
N=np.stack([-s1[w,u],-s2[w,u],np.ones_like(X)],-1).reshape(-1,3); N/=np.linalg.norm(N,axis=1)[:,None]; v=np.zeros(80,dtype=[('p','<i2',3),('_','<i2'),('n','i1',3),('q','i1')]); v['p']=np.stack([X.ravel()*8,Y.ravel()*8,(Z[w,u].ravel()+.6)*64],1).round(); v['n']=(N*127).round()
T=np.array([t for j in range(7) for i in range(9) for t in([j*10+i,j*10+i+1,j*10+i+11],[j*10+i,j*10+i+11,j*10+i+10])],'<u2'); buf_v.append(v.tobytes()); buf_i.append(T.tobytes()); IDX['patch']=[nv,80,ni,T.size]; nv+=80; ni+=T.size
open('solidi.bin','wb').write(b''.join(buf_v)+b''.join(buf_i)); json.dump({'nv':nv,'m':IDX},open('solidi.json','w'),separators=(',',':')); print('vertici',nv,'triangoli',ni//3,'max z',{k:round(float(H[k][0].max())) for k in H})
