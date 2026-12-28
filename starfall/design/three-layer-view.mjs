import {plazaFurniture} from './plaza-furniture.mjs';
import {threeLayerCores} from './three-layer-transit.mjs';
import {threeLayerGeometry,walkable} from './carrier-navigation.mjs';
// Prototype elevations; boarding-pad transfers do not model lift shafts or cabin motion.
export function threeLayerView(plan){
 const levels={lower:0,middle:360,upper:680},geometries={},portals=[];
 for(const [deck,elevation] of Object.entries(levels)){
  const geo=threeLayerGeometry(plan,deck);
  const floor=plan.circulation.nodes.find(n=>n.deck===deck&&n.kind==='passage');
  if(!floor)throw Error('Missing starting passage');
  const [x,z,w,d]=floor.rect,spawn={x:x+w/2,z:z+d/2};
  if(!walkable(geo,spawn.x,spawn.z))throw Error('Blocked starting position');
  const furniture=deck==='middle'?plazaFurniture():[];
  geometries[deck]={...geo,walls:[...geo.walls,...furniture.map(item=>item.rect)],furniture,elevation,spawn};
  for(const door of geo.doors)portals.push({...door,deck});
 }
 return {levels,geometries,portals,cores:threeLayerCores(geometries)};
}
