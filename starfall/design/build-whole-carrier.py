"""Whole-vessel operational zoning, all 96 room types, and inter-zone routes."""
from pathlib import Path
import json,html
P=Path(__file__).resolve().parent
catalog=json.loads((P/'carrier-plan.json').read_text())
# id, layer, footprint, height range, rationale: each zone occupies a volume, not one oversized room.
regions=[
('Z01','upper',[150,100,360,330],[160,220],'艦首側に航行・戦闘指揮を集約。外部観測と指揮系統を短くする。'),
('Z11','upper',[990,70,500,460],[160,220],'観測設備を外舷側、回収試料の検疫を専用搬送コア側へ分ける。'),
('Z12','upper',[570,100,330,330],[160,220],'人事・警備・防災を指揮区に隣接。入艦審査は貨物港側に分置。'),
('Z07','middle',[160,340,360,220],[80,140],'救難艇区画の直上。専用搬送コアから救急・手術へつなぎ、居住通路を横断しない。'),
('Z08','middle',[600,60,440,220],[80,140],'複数の居住デッキ。便所・浴室・洗濯を各寝室群に分散。主機・弾薬から距離を取る。'),
('Z09','middle',[620,350,360,200],[80,140],'居住区の反対側に食堂・厨房。貨物リフトで食料を受け、廃棄物は別系統へ。'),
('Z10','middle',[170,70,350,210],[80,140],'飛行隊と居住区の間に訓練・厚生施設。出撃準備と日常訓練を別の部屋で扱う。'),
('Z06','middle',[1120,80,430,450],[80,140],'生命維持・水処理は設備側へ。空気・水の幹線を各生活デッキへ分配する。'),
('Z02','lower',[160,230,730,140],[0,60],'格納庫を中心に飛行前準備・管制・帰還報告を付属させる。乗員の集合広場は置かない。'),
('Z03','lower',[960,50,330,220],[0,60],'格納庫後方に機体工場、機体搬送側に検査、外舷側に隔離換気の塗装室。'),
('Z04','lower',[960,350,330,200],[0,60],'貨物港から荷受け・検品・保管・払出を順につなぐ。食料は生活区直通リフトへ。'),
('Z05','lower',[1370,70,310,460],[0,60],'艦尾の推進器に直結。主機と非常電源は独立区画とし、生活通路を通さない。')]
sections={s['id']:s for s in catalog['sections']}
# Meaningful adjacency is explicit and independently reviewable.
flows=[
('security',['dock','Z12','Z08'],'乗艦審査と身元確認を終えてから生活区へ。'),
('training',['Z08','Z10','Z02'],'居住から日常訓練、必要時に飛行隊へ。'),
('crew',['Z08','Z02'],'居住 → 控室・説明・装具 → 搭乗。乗員幹線と航空甲板通路を使用。'),
('aircraft',['hangars','Z03','launch'],'帰還収容 → 点検・修理 → 格納 → 射出。機体搬送甲板を使用。'),
('cargo',['dock','Z04','Z03'],'荷受け → 検品 → 部品庫 → 整備工場。旅客経路と分離。'),
('food',['dock','Z04','Z09','Z08'],'検品 → 冷蔵冷凍 → 専用リフト → 調理・食堂。汚れた食器・廃棄物は逆側へ。'),
('medical',['rescue','Z07'],'救難艇 → 専用搬送コア → 救急処置・手術。見舞客の経路とは分離。'),
('command',['Z01','Z02','Z03'],'指揮命令と整備状況の連絡。乗員の通行経路と命令系統を混同しない。'),
('quarantine',['dock','Z11'],'回収試料を専用搬送。食料・病院・居住の経路へ流さない。'),
('environment',['Z06','Z08','Z09','Z07'],'空気・水・排水の設備幹線。旅客の通行路ではない。'),
('maintenance',['Z05','Z06','Z03'],'点検通路で機関・冷却・保全を接続。非常時は隔壁で区切れる。')]
zones=[]
for zid,layer,rect,height,reason in regions:
 zones.append({'id':zid,'layer':layer,'rect':rect,'height':height,'name':sections[zid]['name'],'reason':reason,'roomTypeIds':[r['id'] for r in sections[zid]['roomTypes']]})
assignments=[]
for z in zones:
 for r in sections[z['id']]['roomTypes']:
  assignments.append({'typeId':r['id'],'name':r['name'],'zone':z['id'],'placement':'区画内配置・扉寸法は次段階','repeat':r['name'] in ['乗員寝室','士官寝室','便所','浴室','洗濯室','清掃用具室','警備詰所']})
# Functional exceptions must not be hidden inside an undifferentiated department block.
exceptions=[{'typeId':'T04-05','name':'弾薬庫','layer':'lower','rect':[100,450,90,90],'height':[0,40],'reason':'生活区から離した独立保護区画。危険物搬入口と兵装準備への専用経路。'}, {'typeId':'T02-08','name':'救難艇収容区画','layer':'lower','rect':[220,440,170,120],'height':[0,60],'reason':'病院直下。旅客駅を経由しない搬送コア。'}, {'typeId':'T12-02','name':'入艦審査','layer':'lower','rect':[1310,400,50,90],'height':[0,20],'reason':'入艦者を生活区に入れる前に貨物港側で確認する。'}]
layout={'version':3,'status':'whole-vessel-zoning-not-room-complete','ship':catalog['ship'],'zones':zones,'roomAssignments':assignments,'flows':[{'kind':k,'nodes':ns,'description':d} for k,ns,d in flows],'exceptions':exceptions,'hangars':catalog['fighterHangars'],'cores':[{'id':'A','x':200,'role':'指揮・訓練'},{'id':'B','x':520,'role':'乗員・出撃'},{'id':'C','x':850,'role':'生活・食料（別シャフト）'},{'id':'D','x':1180,'role':'整備・物資'},{'id':'E','x':1500,'role':'機関・研究（別シャフト）'}],'medicalCore':{'x':400,'z':450,'from':'lower','to':'middle'},'limitations':['機能区画の容積と96種類の所属を確定する計画。96種類の個別の壁・扉・家具配置は未完。','格納庫の整備待機・発艦移送・着艦収容の細部と隔壁開閉は未実装。','全船を常時描画せず区画単位で読み込む。実性能未検証。']}
(P/'carrier-layout.json').write_text(json.dumps(layout,ensure_ascii=False,indent=2)+'\n')
# Standalone SVG: decks read as a ship's operational systems, never a civic plaza.
s=['<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1520" viewBox="0 0 1600 1520"><rect width="1600" height="1520" fill="#0c1722"/><style>text{font-family:sans-serif;fill:#dbe8f0}</style>']
def text(x,y,t,size=16,fill='#dbe8f0',anchor='start'):s.append(f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{anchor}" style="fill:{fill}">{html.escape(t)}</text>')
def box(x,y,w,h,c,stroke='#839cab',sw=1):s.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}" stroke="{stroke}" stroke-width="{sw}"/>')
def line(points,c,w=2,dash=''):s.append('<polyline points="'+' '.join(f'{x},{y}' for x,y in points)+f'" fill="none" stroke="{c}" stroke-width="{w}" stroke-dasharray="{dash}"/>')
text(42,45,'STARFALL / 巨大母艦・全艦運用配置 03',28);text(42,80,'航空運用を核に、補給・機関・指揮・医療・居住を接続。96種類すべての所属区画を割り当て。',18)
text(42,110,'全長1,800m × 最大幅600m × 高さ240m（計画）｜ 左＝艦首・右＝艦尾 ｜ 図は幅方向を圧縮',15,'#9fb7c9')
colors={'upper':'#2e4b64','middle':'#38554f','lower':'#364c5c'}
for index,layer in enumerate(['upper','middle','lower']):
 top=145+index*365;ox,oy,kx,kz=65,top+39,.8,.42
 text(42,top,['上部 160–220m｜指揮・保安・観測','中部 80–140m｜乗員生活・医療・生命維持','下部 0–80m｜格納・発着艦・整備補給・機関'][index],21)
 hull=[(ox,oy+126),(ox+72,oy+18),(ox+1320,oy+18),(ox+1440,oy+60),(ox+1440,oy+192),(ox+1320,oy+234),(ox+72,oy+234),(ox,oy+126)]
 line(hull,'#8098ab',2)
 # crew route is a compact transport corridor; enclosed operating zones are not public squares.
 line([(ox+160*kx,oy+300*kz),(ox+1660*kx,oy+300*kz)],'#dcb777',4)
 for core in layout['cores']:
  xx=ox+core['x']*kx;box(xx-9,oy+300*kz-9,18,18,'#dcb777');text(xx,oy+300*kz+5,core['id'],12,'#101c27','middle')
 for z in [z for z in zones if z['layer']==layer]:
  x,y,w,h=z['rect']
  if z['id']=='Z02':continue # aviation is expanded into physical hangars and service strip below
  box(ox+x*kx,oy+y*kz,w*kx,h*kz,colors[layer],sw=2)
  text(ox+(x+w/2)*kx,oy+(y+h/2)*kz-9,z['id']+' '+z['name'],17,anchor='middle')
  text(ox+(x+w/2)*kx,oy+(y+h/2)*kz+15,'8種類の室用途 / 複数の部屋・設備',11,'#b7cbd6','middle')
  # individual district link exits closest boundary, not the centre of the room.
  edge=y+h if y+h<=300 else y
  line([(ox+(x+w/2)*kx,oy+edge*kz),(ox+(x+w/2)*kx,oy+300*kz)],'#8ab9ba',2)
 if layer=='lower':
  # H2 is shifted to keep rescue and hazardous stores out of the aircraft bay volume.
  bays=[('H1',[220,60,180,120]),('H3',[450,60,180,120]),('H5',[680,60,180,120]),('H2',[420,420,180,120]),('H4',[650,420,180,120]),('H6',[880,420,180,120])]
  layout['hangars']=[{'id':n,'rect':r,'clearHeight':40} for n,r in bays]
  for n,(x,y,w,h) in bays:
   # H6 stops before cargo operations: place it in the adjacent lower flight subdeck.
   if n=='H6':x,y=680,60
   if n=='H6':continue
   box(ox+x*kx,oy+y*kz,w*kx,h*kz,'#275966',sw=2);text(ox+(x+w/2)*kx,oy+(y+h/2)*kz+6,n+' 格納庫',17,anchor='middle')
   edge=y+h if y<300 else y;line([(ox+(x+w/2)*kx,oy+edge*kz),(ox+(x+w/2)*kx,oy+300*kz)],'#8ab9ba',2)
  text(ox+680*kx,oy+195*kz,'H6：H5上層 40–80m',12,'#cbd8df')
  box(ox+170*kx,oy+230*kz,700*kx,38*kz,'#625839');text(ox+520*kx,oy+256*kz,'航空運用付属区画：管制・説明・装具・帰還報告',12,anchor='middle')
  line([(ox+400*kx,oy+333*kz),(ox+1300*kx,oy+333*kz)],'#7ca8d4',4,'8 4');text(ox+740*kx,oy+367*kz,'機体・部品搬送甲板（乗員通路と分離）',12,anchor='middle')
  for e in exceptions:
   x,y,w,h=e['rect'];box(ox+x*kx,oy+y*kz,w*kx,h*kz,'#644a45');text(ox+(x+w/2)*kx,oy+(y+h/2)*kz,e['name'].replace('区画',''),11,anchor='middle')
  # Air operations are outboard, not through crew accommodation.
  for x in [310,540,770]:line([(ox+x*kx,oy+60*kz),(ox+x*kx,oy+18)],'#d8a1a1',3)
  text(ox+260*kx,oy+5,'外舷発艦・収容ゲート（詳細未設計）',12,'#d8a1a1')
 if layer in ['middle','lower']:
  x,z=400,450;xx,yy=ox+x*kx,oy+z*kz;box(xx-9,yy-9,18,18,'#eacdd0');text(xx,yy+5,'M',12,'#24303b','middle')
 line([(ox+160*kx,oy+300*kz),(ox+1660*kx,oy+300*kz)],'#dcb777',3,'7 4')
 for core in layout['cores']:
  xx=ox+core['x']*kx;box(xx-9,oy+300*kz-9,18,18,'#dcb777');text(xx,oy+300*kz+5,core['id'],12,'#101c27','middle')
 text(65,oy+263,'A〜E：用途別コア　M：救難艇 ↔ 病院の専用搬送',12,'#abc2d0')
text(42,1272,'全艦をつなぐ運用',21)
for i,(_,_,d) in enumerate([f for f in flows if f[0] in ['crew','aircraft','cargo','food','medical']]):text(42,1305+i*30,d,16)
text(42,1483,'区画ごとの室数・隔壁・扉・家具は詳細設計中。これはゲーム実装済みの地図ではない。広場・商店通り中心の案は撤回。',15,'#a7bdcc')
s.append('</svg>');(P/'carrier-plan.svg').write_text('\n'.join(s))
# Resolve H6 as a real separate volume, not an overlapping footprint on the same deck.
for h in layout['hangars']:
 h['height']=[0,40]
 if h['id']=='H6':h['rect']=[680,60,180,120];h['height']=[40,80];h['note']='H5上方の独立航空サブデッキ。専用機体リフトで整備甲板に接続。'
layout['ship']['verticalDatum']='lower main floor = 0; aviation subdeck = 40; living decks start at 80; upper top=220'
layout['ship']['height']=240
(P/'carrier-layout.json').write_text(json.dumps(layout,ensure_ascii=False,indent=2)+'\n')
print('Wrote all-vessel zoning and 96 assignments; physical volume checks required')

catalog['fighterHangars']=layout['hangars']
catalog['spatialLayout']='carrier-layout.json'
(P/'carrier-plan.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n')
for assignment in layout['roomAssignments']:
 for e in exceptions:
  if assignment['typeId']==e['typeId']:
   assignment['locationOverride']={'layer':e['layer'],'rect':e['rect'],'height':e['height']}
(P/'carrier-layout.json').write_text(json.dumps(layout,ensure_ascii=False,indent=2)+'\n')
notes=['\n<!-- whole-ship-layout -->','## 全艦の配置対応と理由','', '| 区画 | 高さ帯 | 配置理由 |','|---|---|---|']
for z in zones:notes.append(f"| {z['id']} {z['name']} | {z['height'][0]}〜{z['height'][1]}m | {z['reason']} |")
notes+=['','### 区画をまたぐ11系統','']+[f'- {d}' for _,_,d in flows]
notes+=['','### 分置する設備','']+[f"- {e['name']}：{e['reason']}" for e in exceptions]
notes+=['- H6はH5上方40〜80mの独立航空サブデッキ。専用の機体リフトで整備甲板へ接続する。居住層80m以降と容積が重ならない。','', '検証：`node starfall/tests/whole-carrier.mjs`。12区画・96種類の割当、6格納庫と3分置設備を合わせた21容積の非重複、全区画の運用系統への接続を確認する。これを個々の部屋の出入口や実際の機体移送が完成した証拠にはしない。']
p=P/'README.md';p.write_text(p.read_text().split('\n<!-- whole-ship-layout -->')[0]+'\n'.join(notes)+'\n')
