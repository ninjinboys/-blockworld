"""Carrier plan v4: capital-ship docks and multi-row compartment decks."""
from pathlib import Path
import json,html
P=Path(__file__).resolve().parent
cat=json.loads((P/'carrier-plan.json').read_text())
ship={'length':2400,'beam':1600,'height':650,'units':'game metres','status':'design target, not runtime dimensions'}
# Dock capacity is explicit; berths are not fighter bays or social space.
docks=[]
for i,z in enumerate([300,920]):
 docks.append({'id':f'D{i+1}','rect':[550,z,1200,380],'height':[0,220],'gate':{'rect':[0,z+40,550,300],'height':[10,210]},'vessel':{'length':800,'beam':240,'height':120,'rect':[750,z+70,800,240],'vertical':[40,160]},'clearance':{'fore':200,'aft':200,'port':70,'starboard':70},'purpose':'大型艦の艦内収容・補給・整備'})
hangars=[{'id':f'H{i+1}','rect':[320+(i//2)*560,180 if i%2==0 else 1120,420,260],'height':[240,300],'clearHeight':60} for i in range(6)]
plants=[{'id':'ENGINE','name':'主機・推進設備','rect':[1900,300,300,420],'height':[0,180]}, {'id':'POWER','name':'電源・冷却設備','rect':[1900,900,300,420],'height':[0,180]}, {'id':'CARGO','name':'大型艦用補給庫','rect':[800,730,600,140],'height':[0,180]}]
# Primary room types are physically assigned to compartments. Large-volume types use actual bays/plants.
large={'T02-01':'H1','T02-08':'H2','T03-01':'D1','T05-01':'ENGINE','T05-04':'POWER','T04-03':'CARGO'}
modules=[];rooms=[];corridors=[];doors=[];assignments=[]
# Four columns fore-aft, four independent longitudinal passage belts across the beam.
# Each belt has eight room rows, not one room on either side of one ship-wide corridor.
for col,base_x in enumerate([420,860,1300,1740]):
 for band,z in enumerate([130,490,850,1210]):
  for sub in range(3):
   x=base_x+sub*90
   index=(col*4+band)*3+sub;sec=cat['sections'][(col*4+band)%12];mid=f'M{index+1:02}'
   layer='service';modules.append({'id':mid,'section':sec['id'],'name':sec['name'],'rect':[x,z,80,160],'layer':layer})
   # A straight, 8m-wide local passage; transverse room rows remain human-scale.
   corridors.append({'id':mid+'-hall','rect':[x+36,z,8,160],'layer':layer})
   for row in range(8):
    for side in range(2):
     n=row*2+side;primary=col*4+band<12 and sub==0 and n<8
     typ=sec['roomTypes'][n] if primary else sec['roomTypes'][{'Z01':4,'Z02':3,'Z03':3,'Z04':3,'Z05':2,'Z06':6,'Z07':4,'Z08':0,'Z09':6,'Z10':1,'Z11':3,'Z12':0}[sec['id']]]
     if primary and typ['id'] in large:
      assignments.append({'typeId':typ['id'],'name':typ['name'],'spaceId':large[typ['id']]});continue
     rid=f'{mid}-{n+1:02}';rx=x if side==0 else x+44;rz=z+row*20+2
     room={'id':rid,'typeId':typ['id'],'name':typ['name']+('' if primary else ' 分室'),'rect':[rx,rz,36,16],'height':[320,326],'layer':layer,'primary':primary}
     rooms.append(room);door=[rx+36 if side==0 else rx,rz+8]
     doors.append({'room':rid,'point':door,'width':2,'corridor':mid+'-hall'})
     if primary:assignments.append({'typeId':typ['id'],'name':typ['name'],'spaceId':rid})
# A network, not a single axial hallway: four longitudinal belts × five cross passages.
for band,z in enumerate([130,490,850,1210]):corridors.append({'id':f'BELT-{band}','rect':[300,z-14,1700,12],'layer':'service'})
for col,x in enumerate([300,700,1120,1560,2000]):corridors.append({'id':f'CROSS-{col}','rect':[x,100,12,1310],'layer':'service'})
# Each local hall joins its belt with an explicit short neck.
for m in modules:
 x,z,_,_=m['rect'];corridors.append({'id':m['id']+'-neck','rect':[x+36,z-2,8,2],'layer':'service'})
cores=[{'id':f'C{i+1}','x':x,'z':z,'levels':[0,240,320,420]} for i,(x,z) in enumerate([(306,116),(706,476),(1126,836),(1566,1196),(2006,836)])]
dock_support=[{'id':f'DS-{j}-{i}','rect':[x,y,40,40],'height':[0,6],'status':'reserved-footprint'} for j,y in enumerate([180,720,1370]) for i,x in enumerate(range(550,1750,50)) if not (y==720 and 760<x<1400)]
plan={'version':4,'dockSupportRooms':dock_support,'status':'design-not-runtime','ship':ship,'docks':docks,'fighterHangars':hangars,'plants':plants,'modules':modules,'rooms':rooms,'doors':doors,'corridors':corridors,'cores':cores,'roomAssignments':assignments,'levels':{'dock':0,'fighter':240,'service':320,'command':420},'limits':['96種類の代表配置。全乗員分の寝室・設備容量を確定した図ではない。','サービス甲板の壁・扉は座標化。ドックの隔壁・気密・艦の移送制御・他階詳細は未実装。','主機・格納庫以外の設備室は制御・作業室の代表寸法。設備容量設計は別途必要。']}
(P/'carrier-layout.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
# Preserve the established SVG presentation; draw actual compartments and vessels, not zone labels alone.
BG='#0c1722';INK='#dfebf4'
class SVG:
 def __init__(self,w,h):self.s=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><rect width="{w}" height="{h}" fill="{BG}"/><style>text{{font-family:sans-serif;fill:{INK}}}</style>']
 def text(self,x,y,t,n=16,color=INK,anchor='start'):self.s.append(f'<text x="{x}" y="{y}" font-size="{n}" text-anchor="{anchor}" style="fill:{color}">{html.escape(t)}</text>')
 def box(self,r,c,stroke='#849dab',sw=1):
  x,y,w,h=r;self.s.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}" stroke="{stroke}" stroke-width="{sw}"/>')
 def line(self,pts,c,sw=2,dash=''):self.s.append('<polyline points="'+' '.join(f'{x},{y}' for x,y in pts)+f'" fill="none" stroke="{c}" stroke-width="{sw}" stroke-dasharray="{dash}"/>')
 def save(self,n): (P/n).write_text('\n'.join(self.s+['</svg>']))
s=SVG(1600,2460);s.text(48,46,'STARFALL / 大型艦収容母艦 — 配置 04',30)
s.text(48,82,'全長2,400m × 幅1,600m × 高さ650m（計画）｜ 同一縮尺 ｜ 大型艦ドック2基＋戦闘機甲板',18)
s.text(48,112,'外形を太らせるだけでなく、収容する大型艦・進入路・横方向に重なる部屋列を同じ座標で設計。',16,'#a3bdcd')
k=.6;ox=65
for index,kind in enumerate(['dock','service']):
 oy=190+index*1110
 def rect(r):return [ox+r[0]*k,oy+r[1]*k,r[2]*k,r[3]*k]
 s.text(48,oy-25,'01 大型艦ドック甲板' if kind=='dock' else '02 サービス甲板 / 個々の部屋・4本の通路帯・複数列の部屋・横断路',23)
 hull=[[0,300],[300,0],[2100,0],[2400,300],[2400,1300],[2100,1600],[300,1600],[0,1300],[0,300]]
 s.line([(ox+x*k,oy+z*k) for x,z in hull],'#8ba5b9',2)
 if kind=='dock':
  for d in docks:
   s.box(rect(d['gate']['rect']),'#253d4a','#82afc0');s.box(rect(d['rect']),'#24505b','#a9d7df',3)
   x,z,w,h=d['vessel']['rect'];shape=[(x,z+h/2),(x+110,z),(x+w-80,z),(x+w,z+h*.3),(x+w,z+h*.7),(x+w-80,z+h),(x+110,z+h),(x,z+h/2)]
   s.line([(ox+a*k,oy+b*k) for a,b in shape],'#e4cc8d',3)
   s.text(ox+(x+w/2)*k,oy+(z+h/2)*k,'収容艦 800m × 240m',21,'#f0dbad','middle')
   s.text(ox+(x+w/2)*k,oy+(z+h/2)*k+29,'有効ドック 1,200m × 380m × 高220m',16,anchor='middle')
   s.text(ox+285*k,oy+(z+h/2)*k,'大型艦進入路',17,anchor='middle')
   s.text(ox+565*k,oy+(d['rect'][1]+24)*k,d['id'],20)
  for p in plants:s.box(rect(p['rect']),'#5b494a');s.text(ox+(p['rect'][0]+p['rect'][2]/2)*k,oy+(p['rect'][1]+p['rect'][3]/2)*k,p['name'],17,anchor='middle')
  # Human-scale support compartments along the outer and central service belts.
  for q in dock_support:s.box(rect(q['rect']),'#354d61','#7a93a4',.7)
  s.text(ox+800*k,oy+150*k,'外周整備・機材室帯（予約配置・扉は未設計）',15,'#b5cbd7')
  s.text(ox+1100*k,oy+1440*k,'大型艦の収容空間と、乗員・機材の区画を区別する',17,anchor='middle')
 else:
  # Render the real narrow passages and real room rectangles.
  for c in corridors:s.box(rect(c['rect']),'#8a7951','none')
  for r in rooms:s.box(rect(r['rect']),'#315068','#9eb6c4',.7)
  for d in doors:
   x,z=d['point'];s.line([(ox+x*k,oy+(z-1)*k),(ox+x*k,oy+(z+1)*k)],'#f4d995',1.7)
  for m in modules:
   x,z,w,h=m['rect'];s.text(ox+(x+w/2)*k,oy+(z+h+22)*k,m['id'],13,anchor='middle')
  for c in cores:s.box([ox+c['x']*k-5,oy+c['z']*k-5,10,10],'#dcaa6b');s.text(ox+c['x']*k+10,oy+c['z']*k,c['id'],12)
  # Exact transverse cut through both room wings is marked for regression checks.
  sx=430;s.line([(ox+sx*k,oy+80*k),(ox+sx*k,oy+1430*k)],'#edc582',2,'7 5');s.text(ox+sx*k,oy+65*k,'A–A 横断',16,'#edc582','middle')
  s.text(ox+1120*k,oy+1510*k,'A–A上：29室が横方向に並ぶ。単一通路の左右2室ではない。',18,anchor='middle')
 s.text(48,oy+990,'← 艦首　　縦横同一縮尺 / 全幅1,600m　　艦尾 →',15,'#a3bdcd')
s.text(48,2360,f'サービス甲板：{len(rooms)}室の矩形・扉を配置。96種類の代表位置は配置データと室一覧で対応。',18)
s.text(48,2392,'他階への動線、区画の気密・構造、全室の家具、乗員数・設備容量、3D実装・性能は引き続き検証が必要。',15,'#a3bdcd')
s.text(48,2422,'計画図 / ゲーム未反映。反復する寝室・詰所・検査室は運用上の複数配置であり、同じ任務を繰り返す仕組みではない。',15,'#a3bdcd');s.save('carrier-plan.svg')
# Separate fighter deck with same scale and berth locations.
f=SVG(1600,1150);f.text(48,42,'03 戦闘機・救難艇甲板 / 大型艦ドック上方 +240m',26)
for h in hangars:
 x,z,w,d=h['rect'];f.box([65+x*.6,110+z*.6,w*.6,d*.6],'#254c60');f.text(65+(x+w/2)*.6,110+(z+d/2)*.6,h['id']+' 420 × 260m',20,anchor='middle')
 for j in range(6):
  px=x+50+j%3*110;pz=z+45+j//3*125;f.line([(65+px*.6,110+(pz+45)*.6),(65+(px+20)*.6,110+pz*.6),(65+(px+40)*.6,110+(pz+45)*.6)],'#b7d2de',2)
f.line([(160*.6+65,800*.6+110),(2200*.6+65,800*.6+110)],'#d9bd77',8);f.text(820,560,'機体搬送・整備幹線（大型艦進入路とは別階）',20,anchor='middle');f.text(48,1120,'戦闘機の記号は縮尺比較用。駐機可能数や旋回・搬送の安全余裕は未確定。',16);f.save('fighter-deck.svg')
# Write the brief from the geometry actually delivered.
md=['# 大型艦収容母艦 配置04','', '**従来の1,800×600m・二列状の用途図は撤回。大型船を収容する母艦として再構成。ゲーム本体はまだ旧配置。**','', '![大型艦ドックと多列甲板](carrier-plan.svg)','', '[戦闘機甲板](fighter-deck.svg) ／ [3D灰箱・歩行検証ページ](walkthrough.html)',
'3D灰箱は本編と独立した検証用ページ。大型艦ドックの全体表示とサービス甲板の歩行を備える。WASDまたは画面ボタンで移動、画面ドラッグで視線、一人称・三人称切替。ゲームのセーブや認証情報には触れない。全762扉と閉鎖壁を `node starfall/tests/carrier-navigation.mjs` で確認したが、実ブラウザの描画・操作・性能は未検証。','', '## 収容する船から決めた大きさ','', '母艦2,400×1,600×650m。800×240×120mの大型艦を2隻、別々の内部ドックへ収容する計画。各ドックは1,200×380×220m、前後200m・左右70m・上下余裕を確保する。幅300m・高さ200mの進入路を艦首側へ確保。旋回進入ではなく長手方向に直進して収容する。寸法は創作上の計画値で、実装や構造計算が済んだ数値ではない。','', '従来の戦闘機格納庫だけでなく、大型艦ドック／戦闘機・救難艇甲板／サービス甲板を別の高さに配置した。サービス甲板は4本の通路帯と5本の横断路を接続し、各部屋を矩形と扉で記録。横断A–Aでは29室を通過する。', '', f'サービス甲板の今回の具体配置は{len(rooms)}室。96種類のうち大型空間6種類はドック・格納庫・主機設備などへ直接対応し、残る90種類は代表室を配置。反復室は役割に応じた分室。全乗員の収容定員を確定したものではない。', '', '## 全96種類の位置','', '| ID | 種類 | 配置先 |','|---|---|---|']
md += [f"| {a['typeId']} | {a['name']} | {a['spaceId']} |" for a in sorted(assignments,key=lambda a:a['typeId'])]
md += ['', '## 検証と残課題','', '`python3 starfall/design/build-carrier-plan.py` で図とデータを再生成。`node starfall/tests/whole-carrier.mjs` で大型艦・進入路の余裕、部屋と通路の非重複、扉接続、代表96種類、横断29室、3D容積を検証する。', '', '未完：隔壁とゲートの動作、全甲板の詳細な階段・EV・機体移送、各部屋の家具と設備容量、実ゲームの歩行・描画、旧セーブ移行、実ブラウザ・Firebase保存。旧H1付属図は縮尺と全艦接続が旧案なので現計画の根拠として使わない。', '', '50時間本編、派閥・装備・セーブ・アカウントの既存要件は維持。実装への切替前に灰箱と回帰テストを行う。']
(P/'README.md').write_text('\n'.join(md)+'\n')
cat['version']=4;cat['ship']=ship;cat['fighterHangars']=hangars;cat['spatialLayout']='carrier-layout.json';cat['transport']={'source':'carrier-layout.json/corridors'};(P/'carrier-plan.json').write_text(json.dumps(cat,ensure_ascii=False,indent=2)+'\n')
print(f'v4: {len(rooms)} rooms, {len(assignments)} types, 2 capital docks, 6 fighter bays')
