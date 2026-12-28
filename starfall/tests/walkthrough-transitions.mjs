// Execute shipped UI handlers with DOM/renderer substitutes; no browser verification.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {threeLayerView} from '../design/three-layer-view.mjs';
import {deckOverview} from '../design/deck-overview.mjs';
import {nearbyCore,transit} from '../design/three-layer-transit.mjs';
const source=await readFile(new URL('../design/walkthrough.mjs',import.meta.url),'utf8');
const code=source.slice(source.indexOf(' function choose(next)'),source.indexOf(' const down=input.down;'));
const p=threeLayerView(JSON.parse(await readFile(new URL('../design/carrier-three-layer.json',import.meta.url))));
const node=()=>({style:{},children:[],append(v){this.children.push(v)},replaceChildren(){this.children=[]}});
const elements={},decks=Object.keys(p.geometries).map(deck=>({dataset:{deck}})),pads=Object.keys(p.geometries).map(transit=>({dataset:{transit}})),zoom=['2','.5','reset'].map(mapzoom=>({dataset:{mapzoom}}));
let resets=0,focus=0,resize;
const state={p,geometries:p.geometries,groups:Object.fromEntries(decks.map(b=>[b.dataset.deck,{visible:false}])),
 input:{reset(){resets++}},mode:'middle',geo:p.geometries.middle,destination:'',lastGuide:0,
 guideRoute(){},pos:{x:1200,z:2200},walking:false,first:false,yaw:.6,pitch:.2,distance:3300,mapZoom:1,
 overview:deckOverview(p.geometries.middle),deckOverview,nearbyCore,transit,
 camera:{aspect:1,updateProjectionMatrix(){}},renderer:{domElement:{focus(){focus++}},setSize(){}},innerWidth:1200,innerHeight:800,
 $:id=>elements[id]??=node(),document:{createElement:node,querySelectorAll:s=>s==='[data-transit]'?pads:s==='[data-deck]'?decks:zoom},
 addEventListener:(type,fn)=>{if(type==='resize')resize=fn},T:{MathUtils:{clamp:(n,a,b)=>Math.min(b,Math.max(a,n))}}};
Function('state','with(state){'+code+'}')(state);
assert.equal(state.mode,'middle');assert.equal(state.walking,false);
for(const deck of ['upper','lower','middle']){
 state.destination='obsolete';decks.find(b=>b.dataset.deck===deck).onclick();
 assert.equal(state.destination,'');assert.equal(state.mapZoom,deckOverview(state.geo,state.camera.aspect).mapZoom);
 assert.deepEqual(Object.entries(state.groups).filter(([,g])=>g.visible).map(([k])=>k),[deck]);
 assert.equal(elements.destination.children.length,1+state.geo.rooms.length+p.cores.filter(c=>c.decks.includes(deck)).length);
}
state.destination=state.geo.rooms[0].id;const goal=state.destination;elements.walk.onclick();
assert.equal(state.destination,goal);assert(state.walking);assert.deepEqual(state.pos,state.geo.spawn);
// Actual transfer callback preserves view, clears old goal, and ignores unreachable pads.
state.pos={x:1200,z:2200};state.yaw=.8;state.pitch=-.3;state.first=true;
pads.find(b=>b.dataset.transit==='upper').onclick();assert.equal(state.mode,'upper');
assert(state.walking&&state.first);assert.equal(state.yaw,.8);assert.equal(state.pitch,-.3);assert.equal(state.destination,'');
state.pos={x:1000,z:2200};pads.find(b=>b.dataset.transit==='middle').onclick();assert.equal(state.mode,'upper');
decks.find(b=>b.dataset.deck==='upper').onclick();state.distance*=1.5;
state.innerWidth=400;state.innerHeight=900;resize();assert(Math.abs(state.distance/state.overview.distance-1.5)<1e-9);
zoom[0].onclick();zoom[2].onclick();assert.equal(state.mapZoom,state.overview.mapZoom);
assert(resets>=6&&focus>=2);
console.log('PASS: shipped layer/walk/transit/resize/map-reset handlers; options, visibility, destination, orientation and zoom consistency. DOM/renderer substitutes only.');
