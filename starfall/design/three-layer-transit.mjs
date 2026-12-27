import {walkable} from './carrier-navigation.mjs';
// Prototype boarding pads, not physical lift shafts. Coordinates remain inside existing passages.
export function threeLayerCores(geometries){
 const cores=[
  {id:'crew-lift',name:'居住・作業連絡',point:[1150,1000],decks:['lower','middle']},
  {id:'command-lift',name:'広場後方・指揮連絡',point:[1200,2200],decks:['middle','upper']}
 ];
 for(const core of cores)for(const deck of core.decks){
  const g=geometries[deck],[x,z]=core.point;
  if(!g||!walkable(g,x,z,4))throw Error('Unsafe transit pad: '+core.id+'/'+deck);
 }
 return cores;
}
export function nearbyCore(view,deck,pos){
 if(!Number.isFinite(pos?.x)||!Number.isFinite(pos?.z)||!view.geometries[deck]||!walkable(view.geometries[deck],pos.x,pos.z))return null;
 return view.cores.find(core=>core.decks.includes(deck)&&Math.hypot(pos.x-core.point[0],pos.z-core.point[1])<=4)??null;
}
export function transit(view,deck,pos,coreId,target){
 const core=nearbyCore(view,deck,pos);
 if(!core||core.id!==coreId||target===deck||!core.decks.includes(target))return null;
 const destination={x:core.point[0],z:core.point[1]};
 if(!walkable(view.geometries[target],destination.x,destination.z))return null;
 return {deck:target,pos:destination};
}
