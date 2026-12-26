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
# Detail: explicit metre coordinates, connected circulation and individual doors.
rooms=[('A','階段・昇降機',[8,8,24,24],[(24,16)]),('01','飛行班控室',[8,30,24,50],[(24,40)]),('02','飛行前説明室',[52,8,88,28],[(68,28)]),('03','帰還報告室',[94,8,112,28],[(94,18)]),('04','便所・更衣',[8,56,24,70],[(24,63)]),('05','救護処置室',[64,34,82,52],[(64,43),(73,52)]),('06','装具室',[30,64,48,82],[(39,64)]),('07','搭乗前検査室',[48,64,64,82],[(56,64),(56,82)]),('08','工具貸出室',[64,58,82,76],[(82,67)]),('09','整備受付',[94,40,112,64],[(94,56)]),('10','飛行隊通信室',[30,8,52,28],[(30,16)]),('11','予備装具庫',[30,34,58,48],[(58,41)]),('12','非常装備庫',[30,48,58,58],[(58,53)])]
corridors=[[24,8,30,24],[24,24,30,70],[24,28,94,34],[58,34,64,58],[30,58,64,64],[64,52,94,58],[88,8,94,58],[82,58,94,82],[24,82,94,88],[24,70,30,82]]
data={'status':'detail-design-not-runtime','name':'H1 飛行隊付属区画','metres':True,'rooms':[{'id':i,'name':n,'rect':r,'doors':doors,'doorWidth':2} for i,n,r,doors in rooms],'corridors':corridors,'route':[[16,16],[27,16],[27,31],[61,31],[61,61],[39,61],[39,73],[39,61],[56,61],[56,73],[56,85]],'returnRoute':[[88,85],[88,67],[91,67],[91,18],[102,18]],'links':{'north':'A core to passenger station and upper decks','south':'H1 hangar via boarding gate','east':'maintenance reception via aft corridor'},'note':'Only this annex is detailed; hangar beyond drawing is not fully shown.'}
(P/'flight-annex.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
t=Sheet(1500,1260);t.text(48,48,'H1  /  飛行隊付属区画',30);t.text(1450,45,'02 — 部屋・扉・歩行経路',19,anchor='end')
t.text(48,83,'全艦図の H1 に接続する付属区画を拡大。格納庫全体ではありません。　単位：m / 縦横同一縮尺',17,'#9eb5c8')
x0,y0,k=40,145,10
for r in corridors:t.rect(x0+r[0]*k,y0+r[1]*k,(r[2]-r[0])*k,(r[3]-r[1])*k,'#3f5360')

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


t.text(x0+59*k,y0+87*k,'H1 搭乗通路 → 格納庫',17,anchor='middle')
t.path(f'M{x0+24*k} {y0+88*k}H{x0+94*k}',WALL,2,dash='12 7')
return_route='M'+' L'.join(f'{x0+x*k} {y0+z*k}' for x,z in data['returnRoute']);t.path(return_route,'#82bce3',3,dash='5 5')
route='M'+' L'.join(f'{x0+x*k} {y0+z*k}' for x,z in data['route']);t.path(route,'#edc16b',4,dash='9 5');t.text(x0+27*k,y0+3*k,'↑ Aコア → 艦内交通・生活街区',16,'#edc16b')
t.text(1200,240,'出撃時の経路',21);t.text(1200,283,'A  階段・EVから到着',16);t.text(1200,319,'01 控室・支援確認',16);t.text(1200,355,'02 任務説明',16);t.text(1200,391,'06 装具を準備',16);t.text(1200,427,'07 搭乗前検査',16);t.text(1200,463,'↓  格納庫・搭乗口',16)
t.text(1200,527,'帰還時は 03 へ',19);t.text(1200,562,'負傷者は 05 から',16);t.text(1200,588,'Aコアで病院へ搬送',16)
t.text(1200,663,'灰：区画連絡通路',15);t.text(1200,690,'扇形：扉の開閉方向',15);t.text(1200,717,'黄：出撃準備の経路例',15);t.text(1200,744,'青：帰還報告の経路例',15)
t.path('M120 1124h200m-200 -5v10m200 -10v10',INK,2);t.text(220,1151,'20 m',15,anchor='middle');t.text(390,1135,'室内の小矩形＝家具配置の目安。扉前と廊下には置かない。',16)
t.text(48,1203,'設計検証対象：室・廊下の重複、扉の接続、例示経路。階段の立体形状・設備・消防計画・3D操作は未検証。',15,'#9eb5c8');t.save('flight-annex.svg')
print('Rendered revised military service annex; whole vessel is generated separately')
