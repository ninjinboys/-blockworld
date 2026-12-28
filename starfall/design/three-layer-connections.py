"""Personnel circulation of concept 06. Does not define freight openings or lifts."""
def connect(plan):
 corridors={
 'lower':[(20,190,440,20),(220,100,20,430),(20,510,440,20)],
 'middle':[(20,210,440,20),(220,100,20,110),(20,430,440,20),(210,530,60,20)],
 'upper':[(230,420,20,130),(140,485,200,20)]}
 nodes=[dict(r,id='room-'+str(i)) for i,r in enumerate(plan['spaces']) if r['kind']=='space']
 floors=[]
 for deck,rects in corridors.items():
  for i,r in enumerate(rects):
   if deck=='upper':
    x,y,w,h=r;r=(240+(x-240)*.5,440+(y-440)*.5,w*.5,h*.5)
   floors.append({'id':deck+'-passage-'+str(i),'deck':deck,'rect':[v*5 for v in r],'kind':'passage'})
 nodes+=floors
 # Direct shared-wall connections are authored by function, not by proximity alone.
 direct=[('重整備工場','大型艦ドックA'),('大型艦ドックB','荷受け・検品'),('大型艦ドックB','整備検査'),('荷受け・検品','部品・資材庫'),('部品・資材庫','整備検査'),('大食堂','厨房・食品庫'),('大食堂','中央大広場'),('中央大広場','喫茶・商店'),('中央大広場','図書・談話')]
 allowed={frozenset(pair) for pair in direct}
 links=[]
 for i,a in enumerate(nodes):
  for b in nodes[i+1:]:
   if a['deck']!=b['deck']:continue
   if a['kind']==b['kind']=='space' and frozenset([a['name'],b['name']]) not in allowed:continue
   x,y,w,h=a['rect'];u,v,s,t=b['rect']
   overlap=min(x+w,u+s)>max(x,u) and min(y+h,v+t)>max(y,v)
   if overlap:
    if a['kind']==b['kind']=='passage':links.append({'a':a['id'],'b':b['id'],'kind':'junction','deck':a['deck']})
    continue
   axis=0 if x+w==u or u+s==x else 1 if y+h==v or v+t==y else None
   if axis is None:continue
   lo,hi=(max(y,v),min(y+h,v+t)) if axis==0 else (max(x,u),min(x+w,u+s))
   if hi-lo<6:continue
   pos=max(x,u) if axis==0 else max(y,v)
   point=[pos,(lo+hi)/2] if axis==0 else [(lo+hi)/2,pos]
   links.append({'a':a['id'],'b':b['id'],'deck':a['deck'],'kind':'junction' if a['kind']==b['kind']=='passage' else 'personnel-door','axis':axis,'point':point,'width':3})
 for e in links:
  ends=[next(n for n in nodes if n['id']==e[k]) for k in ['a','b']]
  e['access']='operations' if e['deck']=='lower' else 'command' if e['deck']=='upper' else 'service' if any(n.get('name') in ['厨房・食品庫','環境設備・保全・生活物資'] for n in ends) else 'crew'
  e['purpose']='部門間の作業連絡' if all(n['kind']=='space' for n in ends) and e['access']!='crew' else '乗員動線' if e['access']=='crew' else '担当区画への出入り'
 plan['circulation']={'nodes':nodes,'links':links,'note':'人員用3m開口の計画。貨物・艦艇開口、扉機構、上下移動は別設計。100m幹線帯の歩道・設備分割は未確定。'}
 return plan

