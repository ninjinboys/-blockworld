import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {threeLayerView} from '../design/three-layer-view.mjs';
import {nearbyCore,transit} from '../design/three-layer-transit.mjs';
import {move,walkable} from '../design/carrier-navigation.mjs';
const plan=JSON.parse(await readFile(new URL('../design/carrier-three-layer.json',import.meta.url)));
const original=JSON.stringify(plan),view=threeLayerView(plan),snapshot=JSON.stringify(view);
let transfers=0;
for(const core of view.cores)for(const deck of core.decks){
 const pos={x:core.point[0],z:core.point[1]},target=core.decks.find(d=>d!==deck);
 assert(plan.circulation.nodes.some(n=>n.deck===deck&&n.kind==='passage'&&pos.x-4>=n.rect[0]&&pos.x+4<=n.rect[0]+n.rect[2]&&pos.z-4>=n.rect[1]&&pos.z+4<=n.rect[1]+n.rect[3]),'pad extends outside a passage');
 assert.equal(nearbyCore(view,deck,pos).id,core.id);
 const arrival=transit(view,deck,pos,core.id,target);assert.equal(arrival.deck,target);assert.deepEqual(arrival.pos,pos);assert.notEqual(arrival.pos,pos);
 assert(walkable(view.geometries[target],arrival.pos.x,arrival.pos.z));
 // Depart the target pad on foot, then return before taking the return transfer.
 const outside=move(view.geometries[target],arrival.pos,0,-5);assert(Math.abs(outside.z-(pos.z-5))<1e-6);
 assert.equal(transit(view,target,outside,core.id,deck),null);
 const back=move(view.geometries[target],outside,0,5);assert.deepEqual(transit(view,target,back,core.id,deck),{deck,pos});
 assert(transit(view,deck,{x:pos.x+4,z:pos.z},core.id,target));
 for(const bad of [{x:pos.x+4.01,z:pos.z},{x:NaN,z:pos.z},{x:pos.x,z:Infinity},null])assert.equal(transit(view,deck,bad,core.id,target),null);
 for(const bad of [deck,'unknown',...Object.keys(view.geometries).filter(d=>!core.decks.includes(d))])assert.equal(transit(view,deck,pos,core.id,bad),null);
 assert.equal(transit(view,deck,pos,'unknown',target),null);
 assert.equal(transit(view,'unknown',pos,core.id,target),null);transfers++;
}
assert.equal(transfers,4);assert.equal(JSON.stringify(plan),original);assert.equal(JSON.stringify(view),snapshot);
console.log('PASS: four directed boarding transfers, passage containment, range/invalid-target guards, walk-away/reboard and immutable plan/view. No physical lift or browser verification.');
