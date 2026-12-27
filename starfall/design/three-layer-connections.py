"""Personnel circulation of concept 06. Does not define freight openings or lifts."""
def connect(plan):
 corridors={
 'lower':[(20,190,440,20),(220,100,20,430),(20,510,440,20)],
 'middle':[(20,210,440,20),(220,100,20,110),(20,430,440,20),(210,530,60,20)],
 'upper':[(230,420,20,130),(140,485,200,20)]}
 nodes=[dict(r,id='room-'+str(i)) for i,r in enumerate(plan['spaces']) if r['kind']=='space']
 floors=[]
 for deck,rects in corridors.items():
  for i,r in enumerate(rects):floors.append({'id':deck+'-passage-'+str(i),'deck':deck,'rect':[v*5 for v in r],'kind':'passage'})
 nodes+=floors
 links=[]
 for i,a in enumerate(nodes):
  for b in nodes[i+1:]:
   if a['deck']!=b['deck']:continue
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
 plan['circulation']={'nodes':nodes,'links':links,'note':'人員用3m開口の計画。貨物・艦艇開口、扉機構、上下移動は別設計。100m幹線帯の歩道・設備分割は未確定。'}
 return plan
