"""Render readable, separate overview and room-scale drawings. Design only."""
from pathlib import Path
import html,json
P=Path(__file__).resolve().parent
INK='#dae6ef';BG='#0c1722';WALL='#91aabc'
class Sheet:
 def __init__(self,w,h):
  self.s=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><rect width="{w}" height="{h}" fill="{BG}"/><style>text{{font-family:sans-serif;fill:{INK}}}</style><defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#152838" stroke-width=".5"/></pattern><pattern id="reserve" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L8 0" stroke="#29404f" stroke-width="1"/></pattern></defs>']
 def rect(self,x,y,w,h,fill,stroke='none',sw=1):self.s.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')
 def text(self,x,y,t,size=16,color=INK,anchor='start'):
  self.s.append(f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{anchor}" style="fill:{color}">{html.escape(t)}</text>')
 def path(self,d,stroke,sw=1,fill='none',dash=''):
  self.s.append(f'<path d="{d}" stroke="{stroke}" stroke-width="{sw}" fill="{fill}"'+(f' stroke-dasharray="{dash}"' if dash else '')+'/>')
 def save(self,name): (P/name).write_text('\n'.join(self.s+['</svg>']))
s=Sheet(1500,1620)
s.text(48,49,'STARFALL  /  艦内アトラス',30);s.text(1450,45,'01 — 全艦・階層配置',19,anchor='end')
s.text(48,82,'全長 1,800 m   /   最大幅 600 m   /   高さ 240 m（計画値）',17,'#9eb5c8')
s.text(48,112,'艦首 ←                         同じ位置の A〜E が上下階を接続。区画名を読み、交通幹線から行き先をたどる。',16)
# Position plans on consistent coordinates. A longitudinal spine connects departments.
layers=[('上部｜指揮・観測層','艦首の指揮群から情報区へ。研究区は後部の観測設備とつなぐ。',[
 (180,160,220,120,'指揮区','艦橋・戦闘指揮','#294b68'),(440,80,220,140,'作戦・航法','指揮区との連絡','#294b68'),(690,120,240,160,'情報区','通信・記録','#294b68'),(1030,80,260,210,'観測・研究','分析・検疫','#355461'),
 (350,390,260,120,'管理・警備','人事・防災','#4b475b'),(680,360,230,150,'士官・面談','執務・引継ぎ','#4b475b'),(980,410,570,100,'展望回廊','観測窓と静かな滞在場所','#30584f')]),
 ('中部｜居住街区・病院・公共施設','病院は前部救護経路、食事と交流は中央、居住街区は静かな枝路へ。',[
 (180,80,280,190,'病院街区','救護・治療・入院','#4c5957'),(500,80,240,130,'教育・訓練','教室・操縦・体育','#66543f'),(780,80,300,140,'居住街区 A・B','寝室群・衛生施設','#3b5263'),(1160,110,330,180,'居住街区 C・D','来客・避難民','#3b5263'),
 (280,390,240,120,'相談・面会','病院と生活の接点','#4c5957'),(600,350,400,160,'中央広場・食事','食堂・店舗・談話・集会','#30584f'),(1060,380,260,130,'調理・生活支援','洗濯・配給・保全','#49604b'),(1370,380,200,130,'水耕栽培','植物・環境区','#49604b')]),
 ('下部｜航空・整備・貨物甲板','H1の付属区画は別紙02。航空・補給・危険設備の経路を分けて設計する。',[])]
for idx,(title,note,areas) in enumerate(layers):
 top=154+idx*444;s.text(48,top,title,23);s.text(48,top+27,note,15,'#9eb5c8')
 ox,oy,k=68,top+44,.75
 def box(x,z,w,d,col):s.rect(ox+x*k,oy+z*.48,w*k,d*.48,col,WALL,1)
 hull=f'M{ox} {oy+144} L{ox+120} {oy+29} L{ox+1190} {oy+29} L{ox+1350} {oy+77} V{oy+211} L{ox+1190} {oy+259} H{ox+120} Z'
 s.path(hull,'#7f99ab',2,'#142633');s.path(hull,'none',0,'url(#reserve)')
 # Corridor line and branches are schematic routes; not floor widths.
 s.path(f'M{ox+150} {oy+144} H{ox+1200}','#e0bd73',7)
 for station,x in zip('ABCDE',json.loads((P/'carrier-plan.json').read_text())['transport']['stations']):
  xx=ox+x*k;s.rect(xx-11,oy+133,22,22,'#d8b97b');s.text(xx,oy+149,station,14,BG,'middle')
 if idx==2:
  areas=[]
  for h in json.loads((P/'carrier-plan.json').read_text())['fighterHangars']:
   x,z,w,d=h['rect'];areas.append((x,z,w,d,h['id'],'戦闘機格納庫','#285566'))
  areas += [(980,90,300,150,'重整備工場','修理・加工・塗装','#365d50'),(980,360,300,150,'貨物港・救難艇','荷受け・検品・救難','#365d50'),(1340,90,230,150,'主機関区','推進・制御','#61464c'),(1340,360,230,150,'動力区','配電・冷却','#61464c')]
 for x,z,w,d,name,sub,col in areas:
  box(x,z,w,d,col);cx=ox+(x+w/2)*k;cy=oy+(z+d/2)*.48
  s.text(cx,cy-4,name,18,anchor='middle');s.text(cx,cy+21,sub,12,'#bed0db','middle')
  edge=oy+(z+d if z+d<=300 else z if z>=300 else z+d)*.48
  s.path(f'M{cx} {edge} V{oy+144}','#7bcbb9',3)
 if idx==2:
  s.path(f'M{ox+150} {oy+161} H{ox+1200}','#7fa8d0',3,dash='8 5')
  s.rect(ox+190*.75,oy+80*.48,200*.75,170*.48,'none','#f2d17f',3)
  s.text(ox+200*.75,oy+65*.48,'02 拡大対象',13,'#f2d17f')
 s.text(68,oy+291,'艦首',13);s.text(1418,oy+291,'艦尾',13,anchor='end')
 # Longitudinal scale, explicitly distinct from compressed lateral diagram.
 s.path(f'M{ox+900} {oy+286} h375 m-375 -4 v8 m375 -8 v8',INK,2);s.text(ox+1087,oy+307,'長手方向 500 m',12,anchor='middle')
s.text(48,1502,'凡例',19);s.path('M120 1496h55','#e0bd73',7);s.text(190,1502,'乗員幹線・駅',16);s.path('M410 1496h55','#7bcbb9',3);s.text(480,1502,'区画への連絡路',16);s.path('M740 1496h55','#7fa8d0',3,dash='8 5');s.text(810,1502,'貨物幹線',16)
s.text(48,1541,'縮尺注意：全艦図は幅方向を圧縮した階層配置図。区画の輪郭は用途の範囲であり、壁・扉・室寸法を示す詳細平面ではない。',15,'#9eb5c8')
s.text(48,1575,'設計中 / ゲーム未反映　　96種類の室用途は別冊一覧。個々の部屋と扉は区画拡大図で確認する。',15,'#9eb5c8')
s.save('carrier-plan.svg')
# Detail: explicit metre coordinates, connected circulation and individual doors.
rooms=[('A','階段・昇降機',[8,8,24,24],[(24,16)]),('01','飛行班控室',[8,30,24,50],[(24,40)]),('02','飛行前説明室',[52,8,88,28],[(68,28)]),('03','帰還報告室',[94,8,112,28],[(94,18)]),('04','便所・更衣',[8,56,24,70],[(24,63)]),('05','救護待機室',[64,34,82,52],[(64,43),(73,52)]),('06','装具室',[30,64,48,82],[(39,64)]),('07','搭乗前検査室',[48,64,64,82],[(56,64),(56,82)]),('08','工具貸出室',[64,58,82,76],[(82,67)]),('09','整備受付',[94,40,112,64],[(94,56)])]
corridors=[[24,8,52,24],[24,24,30,70],[24,28,94,34],[30,34,64,58],[30,58,64,64],[64,52,94,58],[88,8,94,58],[82,58,94,82],[24,82,94,88],[24,70,30,82]]
data={'status':'detail-design-not-runtime','name':'H1 飛行隊付属区画','metres':True,'rooms':[{'id':i,'name':n,'rect':r,'doors':doors,'doorWidth':2} for i,n,r,doors in rooms],'corridors':corridors,'route':[[16,16],[27,16],[27,31],[47,31],[47,46],[39,46],[39,61],[39,73],[39,61],[56,61],[56,73],[56,85]],'returnRoute':[[88,85],[88,67],[91,67],[91,18],[102,18]],'links':{'north':'A core to passenger station and upper decks','south':'H1 hangar via boarding gate','east':'maintenance reception via aft corridor'},'note':'Only this annex is detailed; hangar beyond drawing is not fully shown.'}
(P/'flight-annex.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
t=Sheet(1500,1260);t.text(48,48,'H1  /  飛行隊付属区画',30);t.text(1450,45,'02 — 部屋・扉・歩行経路',19,anchor='end')
t.text(48,83,'全艦図の H1 に接続する付属区画を拡大。格納庫全体ではありません。　単位：m / 縦横同一縮尺',17,'#9eb5c8')
x0,y0,k=40,145,10
for r in corridors:t.rect(x0+r[0]*k,y0+r[1]*k,(r[2]-r[0])*k,(r[3]-r[1])*k,'#3f5360')
t.rect(x0+30*k,y0+34*k,34*k,24*k,'#254344')
for rid,name,r,doors in rooms:
 x,y=x0+r[0]*k,y0+r[1]*k;w,h=(r[2]-r[0])*k,(r[3]-r[1])*k
 t.rect(x,y,w,h,'#1e3446' if rid!='A' else '#635334',WALL,3)
 t.text(x+12,y+24,rid,14,'#9dd1cb');t.text(x+w/2,y+62,name,18,anchor='middle');t.text(x+w/2,y+84,f'{r[2]-r[0]} × {r[3]-r[1]} m',13,'#9eb5c8','middle')
 for dx,dz in doors:
  px,py=x0+dx*k,y0+dz*k
  if dx in (r[0],r[2]):
   direction=1 if dx==r[0] else -1
   t.path(f'M{px} {py-10}v20','#3f5360',5)
   t.path(f'M{px} {py-10}h{direction*20}', '#b9c9d4',1)
   t.path(f'M{px} {py+10}a20 20 0 0 {1 if direction<0 else 0} {direction*20} -20', '#b9c9d4',1)
  else:
   t.path(f'M{px-10} {py}h20','#3f5360',5);direction=-1 if dz==r[3] else 1
   t.path(f'M{px-10} {py}v{direction*20}', '#b9c9d4',1);t.path(f'M{px+10} {py}a20 20 0 0 {0 if direction<0 else 1} -20 {direction*20}', '#b9c9d4',1)
 # Furnishing footprints sit clear of doors and centre routes.
 if rid=='02':
  for a in [x+25,x+w-45]:
   for b in [y+100,y+127]:t.rect(a,b,18,12,'#597082')
 elif rid=='A':
  for j in range(6):t.path(f'M{x+15} {y+100+j*6}h55','#abbbc6',1)
  t.rect(x+w-65,y+100,45,42,'#384858','#abbbc6');t.text(x+w-43,y+126,'EV',12,anchor='middle')
 elif rid=='04':
  for j in range(4):t.rect(x+10+j*35,y+104,28,38,'#3e5565','#71889a')
 else:
  t.rect(x+12,y+h-38,42,20,'#4c6373');t.rect(x+w-52,y+h-38,40,20,'#4c6373')
# Staging court, open arrival hall and the separate hangar connection.
t.text(x0+43*k,y0+46*k,'出撃待機広場',19,anchor='middle')
t.text(x0+38*k,y0+17*k,'到着ロビー',17,anchor='middle')
t.text(x0+59*k,y0+87*k,'H1 搭乗通路 → 格納庫',17,anchor='middle')
t.path(f'M{x0+24*k} {y0+88*k}H{x0+94*k}',WALL,2,dash='12 7')
return_route='M'+' L'.join(f'{x0+x*k} {y0+z*k}' for x,z in data['returnRoute']);t.path(return_route,'#82bce3',3,dash='5 5')
route='M'+' L'.join(f'{x0+x*k} {y0+z*k}' for x,z in data['route']);t.path(route,'#edc16b',4,dash='9 5');t.text(x0+27*k,y0+3*k,'↑ Aコア → 艦内交通・生活街区',16,'#edc16b')
t.text(1200,240,'出撃時の経路',21);t.text(1200,283,'A  階段・EVから到着',16);t.text(1200,319,'01 控室・支援確認',16);t.text(1200,355,'02 任務説明',16);t.text(1200,391,'06 装具を準備',16);t.text(1200,427,'07 搭乗前検査',16);t.text(1200,463,'↓  格納庫・搭乗口',16)
t.text(1200,527,'帰還時は 03 へ',19);t.text(1200,562,'負傷者は 05 から',16);t.text(1200,588,'Aコアで病院へ搬送',16)
t.text(1200,663,'灰：通路／緑：待機広場',15);t.text(1200,690,'扇形：扉の開閉方向',15);t.text(1200,717,'黄：出撃準備の経路例',15);t.text(1200,744,'青：帰還報告の経路例',15)
t.path('M120 1124h200m-200 -5v10m200 -10v10',INK,2);t.text(220,1151,'20 m',15,anchor='middle');t.text(390,1135,'室内の小矩形＝家具配置の目安。扉前と廊下には置かない。',16)
t.text(48,1203,'設計検証対象：室・廊下の重複、扉の接続、例示経路。階段の立体形状・設備・消防計画・3D操作は未検証。',15,'#9eb5c8');t.save('flight-annex.svg')
print('Rendered overview 01 and door-level annex 02 from explicit coordinates')
