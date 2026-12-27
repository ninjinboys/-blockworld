import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {threeLayerView} from '../design/three-layer-view.mjs';
import {routeGraph,findRoute,clearSegment} from '../design/three-layer-wayfinding.mjs';
import {move} from '../design/carrier-navigation.mjs';
const plan=JSON.parse(await readFile(new URL('../design/carrier-three-layer.json',import.meta.url))),view=threeLayerView(plan),original=JSON.stringify(plan);
let total=0;
for(const deck of Object.keys(view.geometries)){
 const g=view.geometries[deck],graph=routeGraph(plan,view,deck);
 for(const goal of Object.keys(graph.goals)){
  const route=findRoute(graph,g.spawn,goal);assert(route,deck+'/'+goal);
  let pos={...g.spawn};for(const point of route.points.slice(1)){pos=move(g,pos,point.x-pos.x,point.z-pos.z);assert(Math.hypot(pos.x-point.x,pos.z-point.z)<1e-6,deck+'/'+goal+' collision');}
  const back=findRoute(graph,pos,Object.keys(graph.goals)[0]);assert(back);
  for(const point of back.points.slice(1)){pos=move(g,pos,point.x-pos.x,point.z-pos.z);assert(Math.hypot(pos.x-point.x,pos.z-point.z)<1e-6,'return route collision');}total++;
 }
 assert.equal(findRoute(graph,{x:NaN,z:0},'unknown'),null);assert.equal(findRoute(graph,g.spawn,'unknown'),null);
}
// Never accept a line through a narrow wall or unsupported gap, including endpoints on the edge.
assert(!clearSegment({floor:[[0,0,20,20]],walls:[[9,0,.2,20]]},{x:2,z:10},{x:18,z:10}));
assert(!clearSegment({floor:[[0,0,9,20],[10,0,10,20]],walls:[]},{x:2,z:10},{x:18,z:10}));
assert.equal(total,30);assert.equal(JSON.stringify(plan),original);
console.log('PASS: 30 generated routes replayed with the movement kernel, invalid goals, narrow walls/gaps, immutable plan. Not browser performance or globally shortest routes.');
