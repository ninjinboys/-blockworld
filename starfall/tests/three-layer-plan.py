"""Concept geometry only: not a walkability or structural safety test."""
import json
from pathlib import Path
p=json.loads((Path(__file__).parents[1]/'design/carrier-three-layer.json').read_text())
def cross(a,b,c):return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
def inside(point,poly):
 signs=[cross(a,poly[(i+1)%len(poly)],point) for i,a in enumerate(poly)]
 return all(v>=-1e-8 for v in signs) or all(v<=1e-8 for v in signs)
def overlap(a,b):
 x,y,w,h=a;u,v,s,t=b
 return min(x+w,u+s)>max(x,u) and min(y+h,v+t)>max(y,v)
def area(poly):return abs(sum(a[0]*poly[(i+1)%len(poly)][1]-a[1]*poly[(i+1)%len(poly)][0] for i,a in enumerate(poly)))/2
spaces=p['spaces'];names={r['name']:r for r in spaces}
assert len(names)==len(spaces)
for r in spaces:
 x,y,w,h=r['rect'];assert w>0 and h>0
 outline=p['upperOutline'] if r['deck']=='upper' else p['hull']
 for q in [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]:assert inside(q,outline),r['name']
for i,a in enumerate(spaces):
 for b in spaces[i+1:]:
  if a['deck']==b['deck'] and a['kind']==b['kind']=='space':assert not overlap(a['rect'],b['rect']),(a['name'],b['name'])
assert area(p['upperOutline'])<area(p['hull'])*.15
plaza=names['中央大広場'];assert plaza['deck']=='middle' and plaza['rect']==[750,1150,900,1000]
for name in ['西側居住街区','東側居住街区']:assert names[name]['deck']=='middle'
for name in ['大型艦ドックA','大型艦ドックB','重整備工場']:assert names[name]['deck']=='lower'
for name in ['艦橋','作戦・会議','通信・航法']:assert names[name]['deck']=='upper'
for name in ['大食堂','喫茶・商店','図書・談話']:
 x,y,w,h=names[name]['rect'];px,py,pw,ph=plaza['rect']
 assert (x+w==px or x==px+pw) and min(y+h,py+ph)>max(y,py),name
print(f'PASS: {len(spaces)} concept spaces; hull containment, no room overlaps, small upper footprint, three-layer roles, direct plaza adjacency. No runtime/route validation.')

nodes=p['circulation']['nodes'];links=p['circulation']['links'];byid={n['id']:n for n in nodes}
for link in links:
 a,b=byid[link['a']],byid[link['b']];assert a['deck']==b['deck']==link['deck']
 if link['kind']=='personnel-door':
  q=link['point'];axis=link['axis'];assert link['width']==3
  for r in [a,b]:
   x,y,w,h=r['rect'];assert q[axis] in ([x,x+w] if axis==0 else [y,y+h])
   low,high=(y,y+h) if axis==0 else (x,x+w)
   assert low<=q[1-axis]-1.5 and q[1-axis]+1.5<=high
for deck in ['lower','middle','upper']:
 selected={n['id'] for n in nodes if n['deck']==deck};seen={next(iter(selected))}
 while True:
  more={v for e in links if e['a'] in seen or e['b'] in seen for v in [e['a'],e['b']]}
  if more<=seen:break
  seen|=more
 assert selected<=seen,(deck,selected-seen)
print('PASS: three independent connected floor graphs; personnel openings share boundaries with full width. Not runtime traversal.')
# Public circulation must not depend on cutting through kitchens or unrelated departments.
forbidden=[{'厨房・食品庫','中央大広場'},{'運動・娯楽','病院・保健'},{'病院・保健','教育・訓練'},{'喫茶・商店','図書・談話'},{'艦橋','作戦・会議'},{'艦橋','通信・航法'}]
for e in links:
 pair={byid[e['a']].get('name'),byid[e['b']].get('name')}
 assert pair not in forbidden,('unnecessary shortcut',pair)
public={n['id'] for n in nodes if n['deck']=='middle' and n.get('name') not in ['厨房・食品庫','環境設備・保全・生活物資'] and n['id']!='middle-passage-3'}
start=next(n['id'] for n in nodes if n.get('name')=='中央大広場');seen={start}
while True:
 more={v for e in links if e['access']=='crew' and (e['a'] in seen or e['b'] in seen) for v in [e['a'],e['b']]}
 if more<=seen:break
 seen|=more
assert public<=seen,public-seen
for e in links:
 if any(byid[e[k]].get('name')=='厨房・食品庫' for k in ['a','b']):assert e['access']=='service'
print('PASS: crew destinations reachable without kitchen/environment service links; unrelated shared-wall shortcuts removed. Access labels are design intent, not implemented authorization.')
