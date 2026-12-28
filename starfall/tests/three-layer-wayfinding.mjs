import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {threeLayerView} from '../design/three-layer-view.mjs';
import {routeGraph,findRoute,clearSegment} from '../design/three-layer-wayfinding.mjs';
import {move,walkable} from '../design/carrier-navigation.mjs';
const plan=JSON.parse(await readFile(new URL('../design/carrier-three-layer.json',import.meta.url))),view=threeLayerView(plan),original=JSON.stringify(plan);
let total=0,replanned=0;
for(const deck of Object.keys(view.geometries)){
 const g=view.geometries[deck],graph=routeGraph(plan,view,deck);
 for(const goal of Object.keys(graph.goals)){
  const route=findRoute(graph,g.spawn,goal);assert(route,deck+'/'+goal);
  let pos={...g.spawn};for(const point of route.points.slice(1)){pos=move(g,pos,point.x-pos.x,point.z-pos.z);assert(Math.hypot(pos.x-point.x,pos.z-point.z)<1e-6,deck+'/'+goal+' collision');}
  const back=findRoute(graph,pos,Object.keys(graph.goals)[0]);assert(back);
  for(const point of back.points.slice(1)){pos=move(g,pos,point.x-pos.x,point.z-pos.z);assert(Math.hypot(pos.x-point.x,pos.z-point.z)<1e-6,'return route collision');}total++;
 }
 // Reselect a destination while standing in openings and midway along an existing route.
 const origins=[];
 for(const door of g.doors){
  for(const offset of [-.5,0,.5]){const p=[...door.point];p[door.axis]+=offset;if(walkable(g,...p))origins.push({x:p[0],z:p[1]});}
 }
 const goals=Object.keys(graph.goals);
 for(let i=0;i<origins.length;i++){
  const origin=origins[i],goal=goals[i%goals.length],route=findRoute(graph,origin,goal);assert(route,deck+' opening replan '+i);
  let pos={...origin};
  for(const point of route.points.slice(1)){pos=move(g,pos,point.x-pos.x,point.z-pos.z);assert(Math.hypot(pos.x-point.x,pos.z-point.z)<1e-6,'opening route collision');}
  const first=route.points[1];if(first){
   const middle=move(g,origin,(first.x-origin.x)/2,(first.z-origin.z)/2);
   const changed=findRoute(graph,middle,goals[(i+1)%goals.length]);assert(changed,'mid-route destination change failed');
   pos=middle;for(const point of changed.points.slice(1)){pos=move(g,pos,point.x-pos.x,point.z-pos.z);assert(Math.hypot(pos.x-point.x,pos.z-point.z)<1e-6,'changed route collision');}
  }
  replanned++;
 }
 assert.equal(findRoute(graph,{x:NaN,z:0},'unknown'),null);assert.equal(findRoute(graph,g.spawn,'unknown'),null);
}
// Never accept a line through a narrow wall or unsupported gap, including endpoints on the edge.
assert(!clearSegment({floor:[[0,0,20,20]],walls:[[9,0,.2,20]]},{x:2,z:10},{x:18,z:10}));
assert(!clearSegment({floor:[[0,0,9,20],[10,0,10,20]],walls:[]},{x:2,z:10},{x:18,z:10}));
assert.equal(total,30);assert.equal(JSON.stringify(plan),original);
console.log('PASS: 30 generated routes replayed with the movement kernel, invalid goals, narrow walls/gaps, immutable plan. Not browser performance or globally shortest routes.');

console.log('PASS:',replanned,'opening origins and mid-route destination changes replayed without teleporting.');

// Furniture must be bypassable even when it hides every room/door waypoint.
const obstacle=[40,20,20,60],furnitureGeo={floor:[[0,0,100,100]],walls:[obstacle],rooms:[{id:'goal',rect:[80,40,10,10]}],doors:[],furniture:[{kind:'planter',rect:obstacle}]};
const furnitureGraph=routeGraph({circulation:{nodes:[]}}, {geometries:{middle:furnitureGeo},cores:[]},'middle');
const detour=findRoute(furnitureGraph,{x:10,z:45},'goal');
assert(detour,'furniture blocks guidance despite open space around it');
for(let i=1;i<detour.points.length;i++)assert(clearSegment(furnitureGeo,detour.points[i-1],detour.points[i]));
assert(detour.distance>75);console.log('PASS: furniture detour without visible room/door waypoints.');

// Replan from all sides of the real plaza furniture, not only synthetic obstacles.
const plazaGeo=view.geometries.middle,plazaGraph=routeGraph(plan,view,'middle');
let furnitureStarts=0;
const plazaGoals=['command-lift','crew-lift'];
for(const item of plazaGeo.furniture){
 const [x,z,w,h]=item.rect;
 for(const [px,pz] of [[x-.4,z+h/2],[x+w+.4,z+h/2],[x+w/2,z-.4],[x+w/2,z+h+.4]]){
  assert(walkable(plazaGeo,px,pz),'rest spot approach obstructed');
  const start={x:px,z:pz},route=findRoute(plazaGraph,start,plazaGoals[furnitureStarts%2]);assert(route,'no route from furniture edge');
  let position=start;
  for(const next of route.points.slice(1)){
   position=move(plazaGeo,position,next.x-position.x,next.z-position.z);
   assert(Math.hypot(position.x-next.x,position.z-next.z)<1e-6,'furniture detour cannot be walked');
  }
  furnitureStarts++;
 }
}
assert.equal(furnitureStarts,48);
console.log('PASS: 48 real bench/planter edge starts reach boarding pads using the movement kernel.');
