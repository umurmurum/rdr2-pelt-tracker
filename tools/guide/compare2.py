import json, re, math, os
# Working folder for the guide pipeline's intermediate files (set WORK to change it).
S=os.environ.get('WORK', '/tmp/pelt-guide-work')
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data.js')).read()
def jsobj(n):
    m=re.search(r'window\.%s = (\{.*?\n\});'%n, src, re.S); t=re.sub(r'//.*','',m.group(1)); t=re.sub(r',\s*([}\]])',r'\1',t); return json.loads(t)
SP=jsobj('SPOTS'); AN=jsobj('ANIMALS')
need=set()
for k in re.findall(r'"([^"]*)"', src[src.index('window.ITEMS'):src.index('window.SPOTS')]):
    m=re.match(r'^(?:\d+ )?(?:(L|F|C|A):)?([A-Z][A-Za-z ]+)$', k)
    if m and m.group(1)!='L' and m.group(2) not in ('Hats','Chaps','Vests','Coats','Gloves','Boots'): need.add(m.group(2))
ALIAS={'Ox':'OXEN','Raccoon':'RACOON','Seagull':'GULL','Bear':'BEAR','Cedar Waxwing':'WAXWING'}
G={json.loads(l)['name']:json.loads(l) for l in open(S+'/habitats.jsonl')}
R=80; MIN=4
def d(a,b): return math.hypot(a[0]-b[0],a[1]-b[1])
res={}
for a in sorted(need|set(AN)):
    g=G.get(ALIAS.get(a,a.upper()))
    if not g: res[a]=None; continue
    pts=g['pts']; cnt={}; covered=0
    for p in pts:
        near=[(d(p,xy),s) for s,xy in SP.items() if d(p,xy)<=R]
        if near: covered+=1; s=min(near)[1]; cnt[s]=cnt.get(s,0)+1
    guide=sorted([s for s,c in cnt.items() if c>=MIN], key=lambda s:-cnt[s])
    ours=AN.get(a,[])
    res[a]={'ours':ours,'guide':guide,'counts':cnt,'keep':[s for s in ours if s in guide],
            'add':[s for s in guide if s not in ours],'drop':[s for s in ours if s not in guide],
            'weak':[s for s in ours if s not in guide and cnt.get(s,0)>0],
            'coverage':round(100*covered/len(pts)) if pts else 0,'n':len(pts)}
json.dump(res,open(S+'/compare2.json','w'),indent=0)
for a,r in res.items():
    if r is None: print(a,'NOT IN GUIDE'); continue
    print(f"{a}: keep={r['keep']} add={r['add']} drop={r['drop']} cov={r['coverage']}% n={r['n']}")
print(sorted(need))
