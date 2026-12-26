"""Authored functional architecture. No generated room grid or room-count target."""
from pathlib import Path
import json, html
P=Path(__file__).resolve().parent
catalog=json.loads((P/'carrier-plan.json').read_text())['sections']
# Coordinates are authored per function. Layouts below are NOT repeated templates.
# Each department has its own work sequence, dimensions and internal passages.
units=[
('Z01','command',(340,500),
 [(20,0,180,36),(20,48,100,72),(20,132,60,40),(132,48,40,32),(184,48,56,72),(184,132,56,32),(92,132,80,40),(20,184,60,28)],
 [[20,36,220,12],[120,48,12,84],[172,48,12,124],[20,120,220,12],[80,132,12,80],[20,172,164,12]],'艦橋を前端、戦闘指揮所を内側。通信・暗号系は後方の管理区画にまとめる。'),
('Z02','aviation',(430,600),
 [(0,-300,420,260),(0,-28,60,28),(80,-28,60,28),(0,12,100,48),(112,12,80,48),(0,72,140,64),(152,72,80,40),(520,-300,240,180)],
 [[0,0,440,12],[100,12,12,60],[0,60,232,12],[140,72,12,64]],'説明→装具→飛行班→格納庫の出撃系と、着艦→帰還報告の帰還系を分ける。救難艇を病院側へ寄せる。'),
('Z03','dock',(560,80),
 [(0,0,240,120),(256,0,110,72),(378,0,110,72),(256,84,68,36),(336,84,68,36),(416,84,72,36),(0,144,140,48),(152,144,88,40)],
 [[240,0,16,136],[256,72,232,12],[324,84,12,36],[404,84,12,36],[0,120,488,24],[140,144,12,56]],'ドック外側の重整備列。大物は工場→推進器、精密・電子は奥、塗装は別排気区画。'),
('Z04','dock',(650,714),
 [(0,0,140,64),(156,0,76,64),(0,88,300,100),(316,88,144,100),(500,88,100,100),(316,0,64,64),(392,0,68,64),(244,0,60,64)],
 [[0,64,600,24],[140,0,16,64],[232,0,12,64],[304,0,12,64],[380,0,12,64],[300,88,16,100]],'荷受け→検品→資材・部品庫を大型貨物幹線で直結。弾薬は独立庫、冷蔵・冷凍は生活甲板用貨物昇降機へ。'),
('Z05','dock',(1900,300),
 [(0,0,300,360),(0,400,160,160),(172,400,128,64),(0,600,180,100),(192,600,108,100),(0,740,180,180),(192,740,108,100),(172,476,128,84)],
 [[0,360,300,40],[160,400,12,160],[0,560,300,40],[180,600,12,320],[0,700,300,40]],'艦尾推進ブロック。大型機関と冷却設備に容積を割き、制御室・非常電源を独立させる。'),
('Z06','habitat',(1720,830),
 [(0,0,60,40),(72,0,120,80),(0,100,84,72),(96,100,96,72),(0,196,100,80),(216,0,220,172),(112,196,36,32),(160,196,60,80)],
 [[60,0,12,80],[0,80,216,20],[84,100,12,72],[192,0,24,196],[0,172,220,24],[100,196,12,80],[148,196,12,80]],'空気・水・廃棄物を艦尾寄りの設備ブロックへ集約。水耕区画は大きな別室。生活区へ供給し、廃棄物は裏動線へ。'),
('Z07','aviation',(990,600),
 [(0,0,100,60),(0,76,48,40),(112,0,68,60),(192,0,88,60),(112,76,120,80),(300,0,64,60),(60,76,40,40),(0,132,100,60)],
 [[0,60,364,16],[100,76,12,116],[180,0,12,60],[280,0,20,60],[48,76,12,56],[0,116,100,16]],'救難艇の搬送口に救急を置く。救急→手術→ICU→病室を短く結び、隔離入口は一般外来から分ける。'),
('Z08','habitat',(500,330),
 [(0,0,140,100),(164,0,80,68),(256,0,76,68),(0,124,140,120),(164,96,80,60),(256,96,36,32),(164,180,80,64),(256,180,76,64)],
 [[140,0,24,244],[244,0,12,244],[164,68,168,28],[164,156,168,24],[0,100,140,24]],'寝室群は生活区の静かな内側。避難民の居住棟を分け、浴室・洗濯・リネンを裏の給排水帯へ。寝室矩形は複数個室を含む棟。'),
('Z09','habitat',(980,350),
 [(0,0,180,100),(204,0,80,60),(0,124,120,80),(132,124,48,48),(204,124,80,48),(204,84,80,28),(0,228,120,64),(132,228,48,40)],
 [[180,0,24,292],[0,100,180,24],[204,60,80,24],[204,112,80,12],[120,124,12,168],[0,204,180,24]],'食堂は居住棟から、調理場は貨物EVから入る。調理・製パン・洗浄のサービス側と食事側を分離する。'),
('Z10','habitat',(650,930),
 [(0,0,100,64),(112,0,68,64),(0,88,180,140),(204,0,80,64),(204,88,80,64),(204,176,48,52),(264,176,36,52),(0,252,180,80)],
 [[100,0,12,64],[0,64,300,24],[180,88,24,244],[204,152,96,24],[252,176,12,52],[0,228,204,24]],'騒音の出る訓練・体育・音楽は居住棟から離す。相談と図書は外周側。体育室と集会室は二層分の高さ。'),
('Z11','command',(1060,250),
 [(0,0,120,80),(132,0,100,80),(0,104,48,48),(60,104,84,48),(0,176,48,48),(60,176,84,48),(156,104,76,120),(0,248,232,60)],
 [[120,0,12,80],[0,80,232,24],[48,104,12,120],[144,104,12,120],[0,152,144,24],[0,224,232,24]],'天体観測は外殻側、解析は内側。試料・検疫は専用搬入系に置き、展望は研究動線から分ける。'),
('Z12','aviation',(320,1020),
 [(0,0,64,48),(0,72,100,64),(112,72,48,32),(172,72,68,64),(76,0,80,48),(168,0,72,48),(0,160,100,64),(112,160,128,64)],
 [[64,0,12,48],[156,0,12,48],[0,48,240,24],[100,72,12,152],[160,72,12,64],[0,136,240,24]],'入艦審査→面談→保護を艦外客の入口にまとめ、執務・防災・追悼は別枝へ。'),
]
levels={'dock':0,'aviation':240,'habitat':340,'command':460}
labels={'dock':'01 大型艦ドック・重整備・補給・機関','aviation':'02 航空運用・救難・病院・入艦管理','habitat':'03 居住・食事・教育・生命維持','command':'04 指揮・航行・観測・研究'}
rooms=[];passages=[];departments=[]
for sid,deck,origin,rects,halls,note in units:
 sec=next(s for s in catalog if s['id']==sid);ox,oz=origin
 departments.append({'id':sid,'deck':deck,'origin':origin,'name':sec['name'],'purpose':note})
 for t,r in zip(sec['roomTypes'],rects):
  x,z,w,d=r;rooms.append({'id':t['id'],'name':t['name'],'department':sid,'deck':deck,'rect':[ox+x,oz+z,w,d], 'kind':'residential-block' if t['id'] in ['T08-01','T08-02','T08-03','T08-04'] else 'space'})
 for i,r in enumerate(halls):
  x,z,w,d=r;passages.append({'id':sid+'-P'+str(i+1),'department':sid,'deck':deck,'rect':[ox+x,oz+z,w,d]})
# Dock is an actual clear volume; support spaces follow its edges, not a room grid.
docks=[{'id':'D1','deck':'dock','name':'大型艦ドック A','rect':[550,300,1200,380]}, {'id':'D2','deck':'dock','name':'大型艦ドック B','rect':[550,960,1200,380]}]
vessels=[{'id':'V1','deck':'dock','rect':[750,370,800,240]},{'id':'V2','deck':'dock','rect':[750,1030,800,240]}]
gates=[{'id':'G1','deck':'dock','rect':[0,340,550,300]},{'id':'G2','deck':'dock','rect':[0,1000,550,300]}]
additionalHangars=[{'id':'H'+str(i+2),'deck':'aviation','name':'戦闘機格納庫 '+str(i+2),'rect':r} for i,r in enumerate([[1450,160,420,260],[1900,300,420,260],[1450,500,420,260],[1450,1040,420,260],[1900,980,420,260]])]
# Main routes are explicit working paths, separate from small internal passages.
routes=[
 {'id':'heavy','deck':'dock','name':'大物・補給搬送','kind':'cargo','width':24,'points':[[600,286],[1780,286],[1780,940],[600,940]],'purpose':'両ドック背面を結ぶ重量物搬送路。居住通路を通さない。'},
 {'id':'supply','deck':'dock','name':'荷受け・整備支線','kind':'cargo','width':16,'points':[[1780,800],[1270,800],[1270,704],[600,704]],'purpose':'資材庫・機体部品庫と重整備を接続。ドックを横断しない。'},
 {'id':'aviation','deck':'aviation','name':'出撃・帰還連絡','kind':'crew','width':12,'points':[[300,780],[880,780],[880,580],[1380,580],[1380,900],[300,900],[300,780]],'purpose':'飛行班・帰還報告・病院を結ぶ周回路。'},
 {'id':'rescue','deck':'aviation','name':'救難艇→救急専用搬送','kind':'medical','width':10,'points':[[1070,480],[1070,570],[1040,570],[1040,600]],'purpose':'一般入艦審査を経由せず救急へ搬送。'},
 {'id':'admission','deck':'aviation','name':'入艦管理接続','kind':'crew','width':12,'points':[[300,900],[300,1080],[320,1080]],'purpose':'外来者は管理区画を経由。'},
 {'id':'living','deck':'habitat','name':'生活主通路','kind':'crew','width':16,'points':[[450,660],[1500,660],[1500,880],[580,880],[580,1300],[1540,1300],[1540,660]],'purpose':'居住・食事・教育を結ぶ。空間は通路として扱い広場化しない。'},
 {'id':'residential','deck':'habitat','name':'居住棟接続','kind':'crew','width':12,'points':[[652,574],[652,660]],'purpose':'居住棟の主廊下へ接続。'},
 {'id':'mess','deck':'habitat','name':'食堂接続','kind':'crew','width':12,'points':[[1172,642],[1172,660]],'purpose':'食事側入口。'},
 {'id':'training','deck':'habitat','name':'教育接続','kind':'crew','width':12,'points':[[842,1262],[842,1300]],'purpose':'体育・訓練の騒音を居住棟から離す。'},
 {'id':'utility','deck':'habitat','name':'環境設備保全路','kind':'service','width':16,'points':[[1540,1120],[2180,1120],[2180,810],[1924,810],[1924,830]],'purpose':'環境設備の外周から保全。'},
 {'id':'command','deck':'command','name':'指揮・観測連絡','kind':'crew','width':12,'points':[[320,750],[1500,750],[1500,600],[1050,600],[1050,740],[320,740],[320,750]],'purpose':'艦橋の内部経路と観測区画を連絡。'},
]
routes += [{'id':'aircraft-transfer','deck':'aviation','name':'機体搬送幹線','kind':'cargo','width':20,'points':[[870,580],[870,1400],[1885,1400],[1885,200]],'purpose':'戦闘機を運ぶ大型搬送系。病院の救急搬送とは別経路。'}, {'id':'aircraft-cross','deck':'aviation','name':'航空貨物横断','kind':'cargo','width':20,'points':[[870,820],[1885,820]],'purpose':'貨物昇降系から艦尾側の格納庫へ。'}]
# Shafts have common x,z across all decks; do not move a lift between drawings.
cores=[{'id':'L1','name':'乗員昇降系','point':[300,800],'decks':list(levels)}, {'id':'L2','name':'貨物昇降系','point':[1460,800],'decks':list(levels)}, {'id':'L3','name':'艦尾避難系','point':[2220,900],'decks':list(levels)}]
# Authored department exits and lift landings. Keep rooms fixed; connect their actual edges.
links=[
 ('Z01-exit','command',[420,712,12,34]),('Z11-exit','command',[1292,480,12,120]),('Z11-neck','command',[1280,480,24,12]),
 ('Z02-hangar','aviation',[580,560,12,40]),('Z02-exit','aviation',[870,600,10,12]),
 ('Z07-exit','aviation',[1354,660,26,16]),('Z04-exit','dock',[1250,778,20,24]),('Z05-exit','dock',[1780,672,120,16]),
 ('H2-entry','aviation',[1870,200,15,12]),('H3-entry','aviation',[1885,400,15,12]),
 ('H4-entry','aviation',[1870,620,15,12]),('H5-entry','aviation',[1870,1160,15,12]),('H6-entry','aviation',[1885,1100,15,12]),
]
connectors=[{'id':i,'deck':d,'rect':r} for i,d,r in links]
landing_paths={
 'dock':{'L1':[[300,800],[520,800],[520,704],[600,704]],'L2':[[1460,800],[1460,800]],'L3':[[2220,900],[2220,1020],[1880,1020],[1880,940],[1780,940]]},
 'aviation':{'L1':[[300,800],[300,800]],'L2':[[1460,800],[1460,820]],'L3':[[2220,900],[1885,900]]},
 'habitat':{'L1':[[300,800],[450,800],[450,660]],'L2':[[1460,800],[1500,800]],'L3':[[2220,900],[2180,900]]},
 'command':{'L1':[[300,800],[320,800],[320,750]],'L2':[[1460,800],[1460,750]],'L3':[[2220,900],[2220,750],[1500,750]]},
}
def strips(points,width):
 result=[]
 for a,b in zip(points,points[1:]):
  if a==b:continue
  if a[0]==b[0]:result.append([a[0]-width/2,min(a[1],b[1]),width,abs(a[1]-b[1])])
  else:result.append([min(a[0],b[0]),a[1]-width/2,abs(a[0]-b[0]),width])
 return result
for deck,paths in landing_paths.items():
 for core,points in paths.items():
  for j,r in enumerate(strips(points,8)):connectors.append({'id':deck+'-'+core+'-link'+str(j),'deck':deck,'rect':r})
  x,z=points[0];connectors.append({'id':deck+'-'+core+'-landing','deck':deck,'rect':[x-6,z-6,12,12]})
floors=list(passages)+connectors
for route in routes:
 for j,r in enumerate(strips(route['points'],route['width'])):floors.append({'id':route['id']+'-strip'+str(j),'deck':route['deck'],'rect':r})
# Doors join a shared wall segment; never infer a door across a gap or a corner.
def shared_edge(a,b):
 x,z,w,d=a;u,v,bw,bd=b
 for axis,pos,lo,hi,other in [(0,x,max(z,v),min(z+d,v+bd),u+bw),(0,x+w,max(z,v),min(z+d,v+bd),u),(1,z,max(x,u),min(x+w,u+bw),v+bd),(1,z+d,max(x,u),min(x+w,u+bw),v)]:
  if pos==other and hi-lo>=4:return axis,pos,lo,hi
 return None
portals=[]
for room in rooms+additionalHangars:
 choices=[]
 for floor in floors:
  if room['deck']!=floor['deck']:continue
  edge=shared_edge(room['rect'],floor['rect'])
  if edge:choices.append((floor,edge))
 if not choices:raise ValueError('No access: '+room['id'])
 # Prefer a local internal passage over a through cargo/medical route.
 choices.sort(key=lambda c:('department' not in c[0],-(c[1][3]-c[1][2]),c[0]['id']))
 selected=[choices[0]]
 if room['id']=='T07-01':selected += [q for q in choices if q[0]['id'].startswith('rescue-strip')]
 for j,(floor,(axis,pos,lo,hi)) in enumerate(selected):
  width=3.2 if room.get('department')=='Z07' else 2.4
  point=[pos,(lo+hi)/2] if axis==0 else [(lo+hi)/2,pos]
  portals.append({'id':room['id']+'-door'+str(j+1),'room':room['id'],'deck':room['deck'],'floor':floor['id'],'axis':axis,'point':point,'width':width,'kind':'personnel'})
p={'version':5,'status':'functional-design-not-runtime','ship':{'length':2400,'beam':1600,'height':650},'levels':levels,'departments':departments,'rooms':rooms,'passages':passages,'docks':docks,'vessels':vessels,'gates':gates,'additionalHangars':additionalHangars,'routes':routes,'cores':cores,'connectors':connectors,'walkFloors':floors,'portals':portals,'limits':['用途別の代表空間96種類。全乗員分の個室・定員を確定した図ではない。','代表空間の人員扉と昇降機支線を座標化。棟内個室・防火・上下移動・搬送開口は未設計。','幹線は計画経路。歩行・貨物移送・気密ゲート・階段の実装検証は未実施。','旧762室の均一配置と灰箱は旧案。現案の品質や到達性の根拠には使わない。']}
(P/'carrier-architecture.json').write_text(json.dumps(p,ensure_ascii=False,indent=2)+'\n')
colors={'Z01':'#566d9b','Z02':'#346c86','Z03':'#886342','Z04':'#8c7948','Z05':'#884e52','Z06':'#477e70','Z07':'#43827f','Z08':'#647c98','Z09':'#897450','Z10':'#6f658e','Z11':'#4b7894','Z12':'#6e7883'}
class SVG:
 def __init__(self,w,h):self.s=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><rect width="100%" height="100%" fill="#0c1722"/><style>text{{font-family:sans-serif;fill:#e1ebf2}}</style>']
 def text(self,x,y,t,n=15,color='#e1ebf2'):self.s.append(f'<text x="{x}" y="{y}" font-size="{n}" fill="{color}">{html.escape(t)}</text>')
 def box(self,r,c,stroke='#9bb2c1'):
  x,y,w,h=r;self.s.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}" stroke="{stroke}" stroke-width="1"/>')
 def line(self,pts,c,w=2):self.s.append('<polyline points="'+' '.join(f'{x},{y}' for x,y in pts)+f'" fill="none" stroke="{c}" stroke-width="{w}"/>')
 def save(self,name):(P/name).write_text('\n'.join(self.s+['</svg>']))
s=SVG(1800,1470);s.text(40,44,'STARFALL / 母艦の機能配置 05',30);s.text(40,77,'部屋数を目標にした均一配置を撤回。収容・整備・補給・救護・生活の関係から、4甲板を別々に構成。',19)
k=.34
for i,deck in enumerate(levels):
 ox=40+(i%2)*890;oy=145+(i//2)*620
 s.text(ox,oy-25,labels[deck]+f' / +{levels[deck]}m',21)
 def rr(r):return [ox+r[0]*k,oy+r[1]*k,r[2]*k,r[3]*k]
 hull=[[0,300],[300,0],[2100,0],[2400,300],[2400,1300],[2100,1600],[300,1600],[0,1300],[0,300]];s.line([(ox+x*k,oy+z*k) for x,z in hull],'#7898ae')
 for q in gates if deck=='dock' else []:s.box(rr(q['rect']),'#1a3545')
 for q in docks if deck=='dock' else []:s.box(rr(q['rect']),'#244d5c');s.text(ox+(q['rect'][0]+20)*k,oy+(q['rect'][1]+40)*k,q['name'],15)
 for q in vessels if deck=='dock' else []:
  x,z,w,d=q['rect'];pts=[[x,z+d/2],[x+100,z],[x+w-50,z],[x+w,z+60],[x+w,z+d-60],[x+w-50,z+d],[x+100,z+d],[x,z+d/2]];s.line([(ox+a*k,oy+b*k) for a,b in pts],'#e6c988',2);s.text(ox+(x+220)*k,oy+(z+130)*k,'800m級収容艦',16)
 for c in passages:
  if c['deck']==deck:s.box(rr(c['rect']),'#a79464','none')
 for c in connectors:
  if c['deck']==deck:s.box(rr(c['rect']),'#91a2ac','none')
 for h in additionalHangars if deck=='aviation' else []:
  s.box(rr(h['rect']),colors['Z02']);s.text(ox+(h['rect'][0]+12)*k,oy+(h['rect'][1]+45)*k,h['id']+' 戦闘機格納庫',14)
 for r in rooms:
  if r['deck']==deck:s.box(rr(r['rect']),colors[r['department']])
 for route in routes:
  if route['deck']==deck:s.line([(ox+x*k,oy+z*k) for x,z in route['points']],{'cargo':'#dcaa67','medical':'#7ed6bd','crew':'#bbc8d2','service':'#9aa584'}[route['kind']],max(2,route['width']*k))
 for d in departments:
  if d['deck']==deck:
   x,z=d['origin'];s.text(ox+x*k,oy+z*k-10,d['id']+' '+d['name'],15)
 for c in cores:
  x,z=c['point'];s.box([ox+x*k-4,oy+z*k-4,8,8],'#f1c66f');s.text(ox+x*k+8,oy+z*k+4,c['id'],12)
 s.text(ox,oy+565,'艦首 ←　共通縮尺：全長2,400m × 全幅1,600m　→ 艦尾',14)
s.text(40,1390,'金：貨物系　緑：救急搬送　灰：乗員系　L1–L3：共通座標の昇降系（平面接続を座標化／上下機構は未実装）',17)
s.text(40,1425,'空白は未設計の構造・設備・増設余地。廊下や広場で埋めない。96種類の寸法と室配置は別紙「部門詳細図」。',17);s.save('carrier-architecture.svg')
# Close-up drawings retain the authored geometry and room proportions. Not generic icons.
a=SVG(1800,2400);a.text(36,40,'配置05 / 12部門の代表空間・内部通路',28);a.text(36,72,'部門ごとに異なる平面。部屋の機能と寸法を変え、局所の連続動線を設ける。白線：人員扉。家具・搬送開口・気密機構は未設計。',17)
for i,d in enumerate(departments):
 sid=d['id'];rs=[r for r in rooms if r['department']==sid];cs=[c for c in passages if c['department']==sid];allr=rs+cs
 minx=min(r['rect'][0] for r in allr);minz=min(r['rect'][1] for r in allr);maxx=max(r['rect'][0]+r['rect'][2] for r in allr);maxz=max(r['rect'][1]+r['rect'][3] for r in allr)
 ox=30+(i%3)*590;oy=125+(i//3)*560;sc=min(530/(maxx-minx),290/(maxz-minz))
 a.text(ox,oy,sid+' '+d['name'],23)
 for r in allr:
  x,z,w,h=r['rect'];rect=[ox+(x-minx)*sc,oy+22+(z-minz)*sc,w*sc,h*sc];a.box(rect,colors[sid] if 'name'in r else '#a79464')
  if 'name'in r:a.text(rect[0]+3,rect[1]+15,r['id'].split('-')[1],12)
 for door in portals:
  if door['room'] not in {r['id'] for r in rs}:continue
  x,z=door['point'];w=door['width']/2
  pts=[(x,z-w),(x,z+w)] if door['axis']==0 else [(x-w,z),(x+w,z)]
  a.line([(ox+(xx-minx)*sc,oy+22+(zz-minz)*sc) for xx,zz in pts],'#ffffff',3)
 for j,r in enumerate(rs):
  x,z,w,h=r['rect'];a.text(ox+(j%2)*275,oy+345+(j//2)*26,f"{r['id'].split('-')[1]} {r['name']} / {w}×{h}m",14)
 # Wrap explanatory text at a fixed Japanese character count, outside the actual plan.
 for j in range(0,len(d['purpose']),35):a.text(ox,oy+465+j//35*23,d['purpose'][j:j+35],14)
a.save('carrier-departments.svg')
print('v5: 4 authored decks, 12 distinct departments, 96 room types; not a finished interior')
