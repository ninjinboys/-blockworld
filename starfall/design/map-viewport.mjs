// Uniform scale for the 2400 x 3200 m carrier on its 240 x 320 map.
export function mapViewport(zoom,position){
 const scale=Number.isFinite(zoom)?Math.max(1,Math.min(8,zoom)):1;
 const x=Number.isFinite(position?.x)?position.x*.1:120,z=Number.isFinite(position?.z)?position.z*.1:160;
 return {scale,x:Math.max(240-240*scale,Math.min(0,120-x*scale)),y:Math.max(320-320*scale,Math.min(0,160-z*scale))};
}
