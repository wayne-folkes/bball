"""Reads BVH motion capture files into world-space joint rotations and positions."""
import numpy as np, sys, glob, os
def parse(fn):
    names=[];par=[];off=[];ch=[];stack=[];cur=-1
    with open(fn) as f: L=f.read().split('\n')
    i=0;end=False
    while not L[i].startswith('MOTION'):
        t=L[i].split()
        if t:
            if t[0] in('ROOT','JOINT'): names.append(t[1]);par.append(stack[-1] if stack else -1);off.append(None);ch.append(None);cur=len(names)-1;end=False
            elif t[0]=='End': end=True
            elif t[0]=='{': stack.append(cur if not end else -9)
            elif t[0]=='}':
                if stack.pop()==-9: end=False
            elif t[0]=='OFFSET' and not end: off[cur]=[float(x) for x in t[1:]]
            elif t[0]=='CHANNELS' and not end: ch[cur]=int(t[1])
        i+=1
    d=np.array([[float(x) for x in l.split()] for l in L[i+3:] if l.strip()])
    return names,par,np.array(off),ch,d
def rot(ax,a):
    c,s=np.cos(a),np.sin(a);R=np.zeros(a.shape+(3,3));R[...,ax,ax]=1;j,k=(ax+1)%3,(ax+2)%3
    R[...,j,j]=c;R[...,k,k]=c;R[...,j,k]=-s;R[...,k,j]=s;return R
def fk(fn,step=4):
    n,p,o,ch,d=parse(fn);d=d[1::step]                # first frame is a T-pose
    G=[];P=[];c=0;root=d[:,:3]
    for j in range(len(n)):
        if ch[j]==6:c+=3
        a=np.radians(d[:,c:c+3]);c+=3;R=rot(2,a[:,0])@rot(1,a[:,1])@rot(0,a[:,2])
        if p[j]<0:G.append(R);P.append(root)
        else:G.append(G[p[j]]@R);P.append(P[p[j]]+(G[p[j]]@o[j]))
    S=0.056444                                         # CMU units to metres
    return {a:(G[i],P[i]*S) for i,a in enumerate(n)}
if __name__=='__main__':
    for fn in sys.argv[1:]:
        m=fk(fn);h=m['Hips'][1];v=np.linalg.norm(np.diff(h[:,[0,2]],axis=0),axis=1)*30
        f=m['Hips'][0][:,:,2];hd=np.unwrap(np.arctan2(f[:,0],f[:,2]))
        print(os.path.basename(fn)[:-4],'%.1fs'%(len(h)/30),'speed med %.1f max %.1f'%(np.median(v),np.percentile(v,97)),'hipY %.2f..%.2f'%(h[:,1].min(),h[:,1].max()),'turn %.0f'%np.degrees(hd[-1]-hd[0]), 'rHand up %.2f lHand up %.2f'%((m['RightHand'][1]-m['Head'][1])[:,1].max(),(m['LeftHand'][1]-m['Head'][1])[:,1].max()))
