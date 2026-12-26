"""Generate the proposed carrier plan; never alters the playable interior."""
import json, re, html
from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=(root/'index.html').read_text()
base=re.search(r'const facilities=\[(.*?)\]\n',src,re.S).group(1)
wing=re.search(r'const wingRooms=\[(.*?)\n\]',src,re.S).group(1)
names=re.findall(r"\['([^']+)','([^']+)'",base+wing)
assert len(names)==36
byname={n:(i,label) for i,(n,label) in enumerate(names)}
groups=[
['飛行班控室','救難準備室','工廠','兵装整備室','電子工作室','推進器整備室','補給受付','物資倉庫','資材庫','冷却設備室','生命維持室','機関室'],
['医務室','保養室','面会室','談話室','第一居住室','第二居住室','乗員浴室','洗濯室','食堂','炊事場','水耕栽培室','休憩ラウンジ'],
['艦橋','航法室','作戦室','通信室','士官室','警備詰所','記録室','訓練室','士官食堂','追悼室','観測室','展望ラウンジ']]
plan={'version':1,'status':'proposed-not-runtime','units':'game metres','envelope':[-60,0,60,240],'decks':[],'verticalCores':['forward','aft']}
for level,group in enumerate(groups):
 d={'id':level,'name':['D1 航空・整備甲板','D2 生活・医療甲板','D3 指揮・観測甲板'][level],'floorY':[0,16,24][level],'corridors':[[-25,37,-19,203],[19,37,25,203],[-25,37,25,43],[-25,117,25,123],[-25,197,25,203]],'spaces':[],'cores':[{'id':'forward','rect':[-6,25,6,37],'door':[0,37]},{'id':'aft','rect':[-6,203,6,215],'door':[0,203]}]}
 for i,n in enumerate(group):
  row=i//2;left=i%2==0;z=[44,68,94,124,150,178][row];depth=[20,22,22,22,24,18][row]
  width=32 if n in ['工廠','物資倉庫','機関室','食堂','水耕栽培室','訓練室','作戦室'] else 26 if n in ['第一居住室','第二居住室','医務室','資材庫'] else 20
  rect=[-25-width,z,-25,z+depth] if left else [25,z,25+width,z+depth]
  door=[-25 if left else 25,z+depth/2]
  if n=='艦橋':rect=[-19,0,19,25];door=[0,25] # directly connected to forward core
  old,label=byname[n]
  d['spaces'].append({'id':f'facility-{old}','legacyFacility':old,'name':n,'rect':rect,'doors':[door],'doorWidth':3,'kind':'room'})
 extra=[ [('格納・搭乗ホール',[-19,43,19,117],0),('整備甲板',[-19,123,19,197],1)], [('中央大広場',[-19,43,19,117],2),('生活区プロムナード',[-19,123,19,197],3)], [('展望回廊',[-19,43,19,117],4),('指揮区連絡ギャラリー',[-19,123,19,197],5)] ][level]
 for n,r,i in extra:
  z=(r[1]+r[3])/2
  d['spaces'].append({'id':f'public-{i}','name':n,'rect':r,'doors':[[-19,z],[19,z],[0,r[1]],[0,r[3]]],'doorWidth':6,'kind':'public'})
 plan['decks'].append(d)
(root/'design/carrier-plan.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n')
# Static SVG is independently readable; no browser script or external asset required.
svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1320" height="1000" viewBox="0 0 1320 1000"><rect width="1320" height="1000" fill="#101d2b"/><style>text{font-family:sans-serif;fill:#e6edf4} .minor{fill:#a9bdce}</style>', '<text x="36" y="46" font-size="26">STARFALL / 母艦再設計図 01</text><text x="36" y="75" font-size="15" class="minor">計画図・ゲーム未反映 ｜ 同一縮尺 / 単位 m（ゲーム内） ｜ 上＝艦首・下＝艦尾</text>']
for d in plan['decks']:
 ox=46+d['id']*430;oy=132;scale=2.65
 def point(x,z):return ox+(x+60)*scale,oy+z*scale
 def rect(r,color,stroke='#7390a7'):
  x,y=point(r[0],r[1]);svg.append(f'<rect x="{x}" y="{y}" width="{(r[2]-r[0])*scale}" height="{(r[3]-r[1])*scale}" fill="{color}" stroke="{stroke}"/>')
 def label(x,z,text,size=11):
  px,py=point(x,z);svg.append(f'<text x="{px}" y="{py}" text-anchor="middle" font-size="{size}">{html.escape(text)}</text>')
 svg.append(f'<text x="{ox}" y="112" font-size="20">{d["name"]}</text>')
 rect(plan['envelope'],'#152838','#466071')
 for r in d['corridors']:rect(r,'#667885','#667885')
 for s in d['spaces']:
  r=s['rect'];rect(r,'#26445d' if s['kind']=='room' else '#245449');cx=(r[0]+r[2])/2;cz=(r[1]+r[3])/2
  name=s['name']; chunks=[name] if len(name)<=5 or s['kind']=='public' else [name[:3],name[3:]]
  for k,chunk in enumerate(chunks):label(cx,cz-3+k*4,chunk,10)
  label(cx,cz+4+4*(len(chunks)-1),f'{r[2]-r[0]} × {r[3]-r[1]}',8)
  for x,z in s['doors']:
   px,py=point(x,z);vertical=x in [r[0],r[2]];half=s['doorWidth']*scale/2
   svg.append(f'<path d="M {px if vertical else px-half} {py-half if vertical else py} L {px if vertical else px+half} {py+half if vertical else py}" stroke="#9ceab9" stroke-width="4"/>')
 for c in d['cores']:
  rect(c['rect'],'#705739');label(0,(c['rect'][1]+c['rect'][3])/2,'階段 / EV',9)
  px,py=point(*c['door']);svg.append(f'<path d="M {px-4} {py} h 8" stroke="#9ceab9" stroke-width="4"/>')
 label(-46,225,'左舷');label(46,225,'右舷');label(0,232,f'床高 +{d["floorY"]} m',12)
 svg.append(f'<text x="{ox}" y="805" font-size="13">前後の階段・EVが全3層で同じ位置</text>')
svg+=['<text x="36" y="855" font-size="17">凡例　青：居室・施設　緑：公共空間　灰：周回通路（幅6m）　茶：上下移動　明緑：扉</text>', '<text x="36" y="889" font-size="15" class="minor">暗い余白は設備・構造用の非歩行域。居室の扉は幅3m、公共空間は幅6m。図は床配置であり家具詳細図ではありません。</text>', '<text x="36" y="923" font-size="15" class="minor">D1は高天井の航空甲板。D2・D3はその上に積層。艦橋の入口は前部コアに接続。上下移動は2経路を確保。</text>', '<text x="36" y="957" font-size="15" class="minor">実装順：設計データ → 灰箱・経路検証 → 家具・案内 → セーブ移行 → 実機検証。完成・公開反映確認済みの表示ではありません。</text></svg>']
(root/'design/carrier-plan.svg').write_text('\n'.join(svg))
print('Generated 3 decks, 36 retained facilities, 6 public volumes and 6 vertical-core landings')
