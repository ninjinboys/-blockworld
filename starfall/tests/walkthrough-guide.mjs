import {plazaFurniture} from '../design/plaza-furniture.mjs';
import {mapLabels} from '../design/map-labels.mjs';
// Execute the shipped guide updater with DOM/canvas substitutes, without starting a browser.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mapViewport} from '../design/map-viewport.mjs';
import {createRouteGuide} from '../design/route-guide.mjs';
const source=await readFile(new URL('../design/walkthrough.mjs',import.meta.url),'utf8');
const updater=source.slice(source.indexOf('function updateGuide(now)'),source.indexOf(' let last=performance.now()')).trim();
let depth=0,clears=0,arcs=0,lines=0,now=0;
const furnitureDraws=[],wallDraws=[];
const map={save(){depth++},restore(){assert(depth>0);depth--},clearRect(){assert.equal(depth,0,'canvas transform leaked between updates');clears++},fillRect(...rect){if(this.fillStyle==='#1b2935')wallDraws.push(rect);if(['#c8a47c','#38664b'].includes(this.fillStyle))furnitureDraws.push({color:this.fillStyle,rect});},measureText(name){return {width:name.length*10}},fillText(){},translate(){},scale(){},rotate(){},beginPath(){},moveTo(){},lineTo(){lines++},arc(){arcs++},stroke(){},closePath(){},fill(){}};
const elements={},buttons=['lower','middle','upper'].map(deck=>({dataset:{transit:deck},disabled:true}));
const state={overview:{center:{x:1200,z:2250}},lastGuide:-Infinity,destination:'room',mode:'middle',walking:true,pos:{x:1200,z:1100},yaw:0,mapZoom:1,map,route:null,
 p:{cores:[{id:'lift',name:'連絡',point:[1200,1100],decks:['middle','upper']}]},
 geo:{walls:[[100,100,48.5,.2],[151.5,100,48.5,.2]],furniture:plazaFurniture(),elevation:360,floor:[[100,100,2200,3000]],rooms:[{id:'room',name:'試験室',rect:[100,100,100,100]}]},
 $:id=>elements[id]??=( {} ),document:{querySelectorAll:()=>buttons},mapViewport,mapLabels,
 nearbyCore:(p,deck,pos)=>p.cores.find(c=>c.decks.includes(deck)&&Math.hypot(pos.x-c.point[0],pos.z-c.point[1])<=4),locateRoom:()=>null,
 destinationInfo:(p,g,id)=>id==='room'?{room:g.rooms[0],point:[150,100],arrived:false}:null,
 marker:{visible:false,position:{set(...v){this.value=v}}},
 guideRoute:createRouteGuide((deck,pos,id)=>({distance:200,points:[{...pos},{x:id==='lift'?1200:150,z:id==='lift'?1100:150}]}))};
const update=Function('state','with(state){return '+updater+'}')(state);
const tick=()=>{now+=200;update(now);assert.equal(depth,0)};
for(const zoom of [1,2,4,8,1]){state.mapZoom=zoom;furnitureDraws.length=0;wallDraws.length=0;tick();
 assert.equal(wallDraws.length,2);
 for(const [x,y,w,h] of wallDraws){assert.equal(h,Math.max(.02,1/zoom));assert(!(x<15&&x+w>15),"door opening painted shut");}
 assert.equal(furnitureDraws.length,12,'map furniture missing or duplicated');
 state.geo.furniture.forEach((item,i)=>{const d=furnitureDraws[i],r=item.rect;
  assert.equal(d.color,item.kind==='bench'?'#c8a47c':'#38664b');
  assert(Math.abs(d.rect[0]+d.rect[2]/2-(r[0]+r[2]/2)*.1)<1e-9,'footprint center shifted');
  assert(Math.abs(d.rect[1]+d.rect[3]/2-(r[1]+r[3]/2)*.1)<1e-9,'footprint center shifted');
  assert.equal(d.rect[2],Math.max(r[2]*.1,1/zoom));assert.equal(d.rect[3],Math.max(r[3]*.1,1/zoom));
 });assert(elements.mapScale.textContent.includes(zoom+'倍'));assert(state.marker.visible);assert(state.route);}
assert.deepEqual(buttons.map(b=>b.disabled),[true,true,false]);
state.destination='';arcs=0;lines=0;tick();assert.equal(state.route,null);assert.equal(state.marker.visible,false);assert.equal(arcs,0);assert.equal(lines,2,'old route remains after clearing');
state.destination='lift';tick();assert(elements.target.textContent.includes('乗降地点に到着'));assert(state.marker.visible);
state.pos={x:1300,z:1100};tick();assert(buttons.every(b=>b.disabled),'boarding enabled outside pad');
state.mode='lower';state.geo={...state.geo,elevation:0,furniture:[]};furnitureDraws.length=0;tick();assert.equal(furnitureDraws.length,0,'furniture leaked to lower deck');delete state.geo.furniture;tick();assert.equal(state.marker.visible,false,'other-deck pad marker leaked');
state.walking=false;state.destination='room';tick();assert.equal(state.route,null);assert(buttons.every(b=>b.disabled));assert(elements.location.textContent.includes('全体'));
assert(clears>=10);state.map=null;tick();assert.equal(depth,0);
console.log('PASS: shipped updater with 12 centered furniture footprints across five zoom states, clearing/reselecting, boarding range, layer change, overview and missing 2D context. DOM/canvas substitutes, not browser rendering.');


// All current deck openings remain gaps in the rendered collision-wall layer.
const {threeLayerView}=await import('../design/three-layer-view.mjs');
const actual=threeLayerView(JSON.parse(await readFile(new URL('../design/carrier-three-layer.json',import.meta.url),'utf8')));
state.map=map;state.destination='';state.walking=false;
let openings=0;
for(const [deck,geo] of Object.entries(actual.geometries))for(const zoom of [4,8]){
 state.mode=deck;state.geo=geo;state.mapZoom=zoom;wallDraws.length=0;tick();
 assert.equal(wallDraws.length,geo.walls.length-geo.furniture.length);
 for(const door of geo.doors){const [px,py]=door.point.map(v=>v*.1);
  assert(!wallDraws.some(([x,y,w,h])=>px>x&&px<x+w&&py>y&&py<y+h),'actual opening covered by map wall');openings++;
 }
}
console.log('PASS: actual wall footprints and '+openings+' door representations stay open at 4x/8x; furniture excluded from wall layer.');
