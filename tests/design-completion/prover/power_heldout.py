
import z3, collections, json, sys
MAXU=2**64-1; LENMAX=2**60
class Env:
    def __init__(s,contracts,rowmajor):
        s.C=contracts; s.RM=rowmajor; s.f=[]; s.ob=[]; s.n=0; s.muls=[]
    def u(s,name,hi=MAXU):
        v=z3.Int(name); s.f+= [v>=0, v<=hi]; return v
    def length(s,name): return s.u(name,LENMAX)
    def assume(s,*c): s.f+=list(c)
    def contract(s,*c):
        if s.C: s.f+=list(c)
    def oblige(s,kind,c): s.ob.append((kind,list(s.f),c))
    def add(s,a,b): r=a+b; s.oblige('overflow',r<=MAXU); s.f.append(r<=MAXU); return r
    def sub(s,a,b): s.oblige('overflow',a>=b); s.f.append(a>=b); return a-b
    def cmul(s,k,a): r=k*a; s.oblige('overflow',r<=MAXU); s.f.append(r<=MAXU); return r
    # product of two variables: opaque to a linear prover. Interval rule when both have constant bounds.
    def mul(s,a,b,ba=None,bb=None,ob=True):
        for (x,y,m) in s.muls:
            if x.eq(a) and y.eq(b):
                if ob: s.oblige('overflow',m<=MAXU)
                return m
        s.n+=1; m=z3.Int(f'mul{s.n}'); s.f.append(m>=0)
        if s.C and ba and bb: s.f.append(m<=ba*bb)
        if s.RM:
            s.f.append(z3.Implies(a>=1,m>=b)); s.f.append(z3.Implies(b>=1,m>=a))
            for (x,y,mm) in s.muls:
                if y.eq(b):
                    s.f.append(z3.Implies(a+1<=x, m+b<=mm)); s.f.append(z3.Implies(x+1<=a, mm+b<=m)); s.f.append(z3.Implies(a==x,m==mm))
        if ob: s.oblige('overflow',m<=MAXU)
        s.f.append(m<=MAXU); s.muls.append((a,b,m)); return m
    def mn(s,a,b): s.n+=1; r=z3.Int(f'min{s.n}'); s.f+=[r<=a,r<=b,z3.Or(r==a,r==b)]; return r
    def mask(s,a,c): s.n+=1; r=z3.Int(f'and{s.n}'); s.f+=[r>=0,r<=c,r<=a]; return r
    def div(s,a,k): s.n+=1; r=z3.Int(f'div{s.n}'); s.f+=[k*r<=a, a<k*r+k, r>=0]; return r
    def idx(s,i,l): s.oblige('index',i<l); s.f.append(i<l)
    def idx4(s,i,l): s.oblige('index',i+4<=l); s.f.append(i+4<=l)
    def scope(s): return (len(s.f),len(s.muls))
    def back(s,m): s.f=s.f[:m[0]]; s.muls=s.muls[:m[1]]
CH,ST=32,65536
def bus(e,p):
    c,st,l=e.u(p+'ch'),e.u(p+'stride'),e.length(p+'len')
    e.contract(c<=CH,st<=ST); return c,st,l
def inv(e,b): # struct contract: channels * stride <= data.len()
    if e.C: m=e.mul(b[0],b[1],CH,ST,ob=False); e.f.append(m<=b[2])
def simd_loop(e,n,body4,body1):
    m=e.scope(); i=e.u('i'); e.assume(i<=n)              # loop bound taken from the guard
    e.add(i,4); m2=e.scope(); e.assume(i+4<=n); body4(i); e.add(i,4); e.back(m2)
    e.assume(i<n); body1(i); e.back(m)
def clear(e):
    b=bus(e,'b'); inv(e,b); fr=e.u('frames'); n=e.mn(fr,b[1])
    t=e.mul(b[0],b[1],CH,ST); e.assume(n!=0,b[2]>=t); ch=e.u('c'); e.assume(ch<b[0]); base=e.mul(ch,b[1],CH,ST)
    simd_loop(e,n,lambda i:e.idx4(e.add(base,i),b[2]),lambda i:e.idx(e.add(base,i),b[2]))
def two(e,ops4,ops1):
    d,s=bus(e,'d'),bus(e,'s'); inv(e,d); inv(e,s); fr=e.u('frames'); n=e.mn(e.mn(fr,d[1]),s[1])
    td=e.mul(d[0],d[1],CH,ST); ts=e.mul(s[0],s[1],CH,ST); e.assume(n!=0,d[2]>=td,s[2]>=ts)
    ch=e.u('c'); e.assume(ch<d[0]); db=e.mul(ch,d[1],CH,ST)
    m=e.scope(); e.assume(z3.Or(ch<s[0],s[0]==1)); sc=e.u('sc'); e.assume(z3.If(s[0]==1,sc==0,sc==ch)); sb=e.mul(sc,s[1],CH,ST)
    a={'d':(db,d[2]),'s':(sb,s[2])}
    def b4(i):
        for o in ops4: e.idx4(e.add(a[o][0],i),a[o][1])
    def b1(i):
        for o in ops1: e.idx(e.add(a[o][0],i),a[o][1])
    simd_loop(e,n,b4,b1); e.back(m); return n,db,d
def copy_from(e):
    n,db,d=two(e,'sd','sd'); simd_loop(e,n,lambda i:e.idx4(e.add(db,i),d[2]),lambda i:e.idx(e.add(db,i),d[2]))
def add_scaled(e): two(e,'sdd','dsd')
def mix_dry_wet(e):
    n,db,d=two(e,'dsd','dsd'); simd_loop(e,n,lambda i:(e.idx4(e.add(db,i),d[2]),e.idx4(e.add(db,i),d[2])),lambda i:e.idx(e.add(db,i),d[2]))
def peak_abs(e): clear(e)
def interleave(e):
    s=bus(e,'s'); inv(e,s); dl=e.length('dst'); fr=e.u('frames'); n=e.mn(e.mn(fr,s[1]),e.div(dl,2))
    t=e.mul(s[0],s[1],CH,ST); e.assume(n!=0,s[0]!=0,s[2]>=t); i=e.u('i'); e.assume(i<n)
    m=e.scope(); e.assume(s[0]==1); e.idx(i,s[2]); e.idx(e.cmul(2,i),dl); e.idx(e.add(e.cmul(2,i),1),dl); e.back(m)
    m=e.scope(); e.assume(s[0]==2)
    if e.RM: pass
    e.idx(i,s[2]); e.idx(e.cmul(2,i),dl); two_=e.u('two'); e.assume(two_==1); r=e.mul(two_,s[1],CH,ST,ob=False); e.assume(r==s[1])
    e.idx(e.add(s[1],i),s[2]); e.idx(e.add(e.cmul(2,i),1),dl); e.back(m)
    e.assume(s[0]>2); e.idx(i,s[2]); one=e.u('one'); e.assume(one==1); r=e.mul(one,s[1],CH,ST,ob=False); e.assume(r==s[1]); e.idx(e.add(s[1],i),s[2])
    ch=e.u('c'); e.assume(ch>=2,ch<s[0]); b=e.mul(ch,s[1],CH,ST); e.idx(e.add(b,i),s[2]); e.idx(e.cmul(2,i),dl); e.idx(e.add(e.cmul(2,i),1),dl)
def shp_interp(e):
    l,base,n=e.length('ring'),e.u('base'),e.u('n'); e.contract(n<32,base+32<=l)
    e.idx(e.add(base,n),l)
    for k in list(range(1,24)): e.idx(e.add(base,e.mask(e.add(n,k),31)),l)
def tape_channel(e):
    l,base,n=e.length('ring'),e.u('base'),e.u('n'); e.contract(n<32,base+80<=l)
    e.idx(e.add(base,n),l); e.idx(e.add(base,e.mask(e.add(n,11),31)),l); e.idx(e.add(e.add(base,32),e.mask(n,15)),l)
    e.idx(e.add(e.add(base,48),n),l); e.add(base,48); e.idx(e.add(e.add(base,32),e.mask(e.add(n,11),15)),l)
def sat_channel(e):
    l,base,n=e.length('ring'),e.u('base'),e.u('n'); e.contract(n<32,base+104<=l)
    e.idx(e.add(base,n),l); e.idx(e.add(base,e.mask(e.add(n,9),31)),l); e.add(e.cmul(2,n),1); e.cmul(2,n)
    e.idx(e.add(e.add(base,88),e.mask(n,15)),l); e.idx(e.add(e.add(base,56),n),l); e.add(base,56); e.idx(e.add(e.add(base,88),e.mask(e.add(n,9),15)),l)
def halfband(e):
    n,i=e.u('n'),e.u('i'); e.assume(i<16); e.contract(n<2**32); l=z3.IntVal(32)
    e.idx(e.mask(e.add(n,i),31),l); e.idx(e.mask(e.sub(e.add(n,31),i),31),l)
def ring_read(e):
    l,base,mask,pos,ch=e.length('ring'),e.u('base'),e.u('mask'),e.u('pos'),e.u('ch')
    e.contract(mask>=4,mask<2**32,pos<=mask,ch<2,2*(base+mask+1)<=l)
    ln=e.add(mask,1); md=e.sub(ln,4); i0=e.u('i0'); e.assume(i0>=1,i0<=md)   # float clamp carried through .u64()
    def rd(k,neg=False):
        a=e.add(pos,ln); off=(e.sub(i0,1) if neg else (e.add(i0,k) if k else i0)); p=e.mask(e.sub(a,off),mask); e.idx(e.add(e.cmul(2,e.add(base,p)),ch),l)
    rd(0); rd(1); e.assume(i0>=2); rd(0,True); rd(2)
def spectrum(e):
    f,i=e.u('frame'),e.u('i'); a,p=e.length('amps'),e.length('phases'); e.assume(f<=2,i<16); e.contract(a>=64,p>=64)
    e.add(i,1); j=e.add(e.cmul(16,f),i); e.idx(j,a); e.idx(j,p); e.idx(e.add(j,16),a); e.idx(e.add(j,16),a); e.idx(e.add(j,16),p)

def copy_post_bus(e):
    s=bus(e,'s'); inv(e,s); e.contract(s[0]>=2); fr,tr,pub=e.u('frames'),e.u('track'),e.u('published'); il,pl=e.length('inputs'),e.length('post')
    n=e.mn(fr,s[1]); one=e.u('one'); e.assume(one==1); m1=e.mul(one,s[1],CH,ST,ob=False); e.assume(m1==s[1]); e.mul(s[0],s[1],CH,ST,ob=False) if e.C else None
    m=e.scope(); e.assume(tr<pub,tr<il); e.idx(tr,il); t2=e.cmul(2,n); e.assume(pl>=t2); f=e.u('f'); e.assume(f<n)
    e.idx(f,s[2]); e.idx(tr,il); e.idx(e.cmul(2,f),pl); e.idx(e.add(s[1],f),s[2]); e.idx(tr,il); e.idx(e.add(e.cmul(2,f),1),pl); e.back(m)
    f=e.u('g'); e.assume(f<n); e.idx(f,s[2]); e.idx(e.add(s[1],f),s[2])
def tap_capture_bus(e,wrap=False):
    s=bus(e,'b'); inv(e,s); fr,w=e.u('frames'),e.u('written'); a64,a32=e.length('a64'),e.length('a32'); n=e.mn(fr,s[1])
    sm=e.cmul(2,n); t=e.mul(s[0],s[1],CH,ST); e.assume(sm!=0,s[0]!=0,s[2]>=t)
    one=e.u('one'); e.assume(one==1); m1=e.mul(one,s[1],CH,ST,ob=False); e.assume(m1==s[1])
    r=e.u('r'); e.assume(z3.If(s[0]>1,r==s[1],r==0))
    for ln in (a64,a32):
        m=e.scope(); e.assume(ln>=sm); k=e.sub(ln,1); i=e.u('i'); e.assume(i<n)
        def plus(x,y):
            if wrap: e.n+=1; v=z3.Int(f'wr{e.n}'); e.assume(v>=0,v<=MAXU); return v
            return e.add(x,y)
        e.idx(e.mask(plus(w,e.cmul(2,i)),k),ln); e.idx(i,s[2]); e.idx(e.mask(plus(plus(w,e.cmul(2,i)),1),k),ln); e.idx(e.add(r,i),s[2]); e.back(m)
    if not wrap: e.add(w,sm)
def clear_part(e):
    for q in range(11):
        l=e.length(f'l{q}'); i=e.u(f'i{q}'); e.assume(i<l); e.idx(i,l)
def apply_group_mod_pdc(e):
    g,dc,fr=e.u('groups'),e.u('dch'),e.u('frames'); e.contract(g<=64); e.assume(g!=0,fr!=0,fr<=96); gi=e.u('gi'); e.assume(gi<e.mn(g,dc))
    N=z3.IntVal(64); B=z3.IntVal(96); e.idx(gi,N); e.idx(gi,N); m=e.scope(); f=e.u('f'); e.assume(f<fr); e.idx(f,B); e.idx(z3.IntVal(0),B); e.idx(f,B); e.back(m); e.idx(e.sub(fr,1),B); e.idx(gi,N)
def compute_node_tags(e,wrap=False):
    N=z3.IntVal(128); cnt=e.u('count'); m=e.scope(); i=e.u('i'); e.assume(i<128); e.idx(i,N); e.back(m); gc=e.mn(cnt,z3.IntVal(128)); i=e.u('i2'); e.assume(i<gc); e.idx(i,N)
    m=e.scope(); e.idx(i,N); b=e.mask(e.u('sz'),15); e.idx(b,z3.IntVal(16)); st=e.u('st'); (None if wrap else e.add(st,1)); e.idx(b,z3.IntVal(16)); e.idx(i,N); e.back(m)
    e.idx(i,N); e.idx(e.add(e.cmul(8,i),1),z3.IntVal(1024)); s1=e.u('s1'); e.assume(s1>0); k=e.sub(s1,1); e.assume(k<gc); e.idx(e.sub(s1,1),N); sz=e.u('sz2'); e.assume(sz>=10,sz<58); ei=e.sub(sz,10); b=e.div(ei,3); e.assume(b<16)
    e.idx(b,z3.IntVal(16)); st=e.u('st2'); (None if wrap else e.add(st,1)); e.idx(b,z3.IntVal(16)); e.idx(i,N)
K=dict(copy_post_bus=copy_post_bus,tap_capture_bus=tap_capture_bus,clear_part=clear_part,apply_group_mod_pdc=apply_group_mod_pdc,compute_node_tags=compute_node_tags)
K2=dict(tap_capture_bus_with_wrap_add=lambda e:tap_capture_bus(e,True),compute_node_tags_with_wrap_add=lambda e:compute_node_tags(e,True))
cfg=[('linear only',False,False),('linear + row rule',False,True),('linear + contracts',True,False),('all three',True,True)]
def prove(facts,c):
    s=z3.Solver(); s.set('timeout',4000); s.add(*facts); s.add(z3.Not(c)); return s.check()==z3.unsat
def show(K):
    tot=collections.Counter()
    for k,f in K.items():
        row=[]
        for name,C,R in cfg:
            e=Env(C,R); f(e); ok=[prove(fs,c) for (_,fs,c) in e.ob]; row.append((sum(ok),len(ok))); tot[name]+=sum(ok); tot['n_'+name]+=len(ok)
            if name=='all three':
                vac=sum(1 for (_,fs,c) in e.ob if (lambda s:(s.add(*fs),s.check()!=z3.sat)[1])(z3.Solver()))
                left=[(e.ob[i][0],str(e.ob[i][2])[:46]) for i,x in enumerate(ok) if not x]
        print(f'{k:34s}'+''.join(f'{a:>14d}/{b:<5d}' for a,b in row),'vacuous',vac,'left',left)
    print('TOTAL'.ljust(34)+''.join(f"{tot[c[0]]:>14d}/{tot['n_'+c[0]]:<5d}" for c in cfg))
print(' '*34+''.join(f'{c[0]:>20s}' for c in cfg)); show(K); print('--- same functions with the running counters written as wrap_add'); show(K2)
