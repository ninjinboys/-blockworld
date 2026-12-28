import {envelopeHeights} from './three-layer-volumes.mjs';

// Fit the occupied deck, including wall heights, for any orbit direction.
export function deckOverview(geo,aspect=1){
 if(!geo.floor?.length)throw Error('Cannot frame an empty deck');
 const minX=Math.min(...geo.floor.map(r=>r[0])),maxX=Math.max(...geo.floor.map(r=>r[0]+r[2]));
 const minZ=Math.min(...geo.floor.map(r=>r[1])),maxZ=Math.max(...geo.floor.map(r=>r[1]+r[3]));
 const width=maxX-minX,depth=maxZ-minZ,height=Math.max(1,...geo.rooms.map(r=>envelopeHeights[r.name]??1));
 const halfVertical=55*Math.PI/360,halfHorizontal=Math.atan(Math.tan(halfVertical)*(Number.isFinite(aspect)&&aspect>0?aspect:1));
 const radius=Math.hypot(width,depth,height)/2;
 return {center:{x:(minX+maxX)/2,y:geo.elevation+height/2,z:(minZ+maxZ)/2},
  distance:radius/Math.sin(Math.min(halfVertical,halfHorizontal))*1.1,
  mapZoom:Math.max(1,Math.min(8,Math.floor(Math.min(2400/width,3200/depth)/1.15)))};
}
