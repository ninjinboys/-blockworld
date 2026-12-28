// First two rest pockets flank the garden; keep its central north-south route clear.
export function plazaFurniture(){
 const items=[];
 for(const x of [980,1410]){
  for(const z of [1530,1830]){
   items.push({kind:'planter',rect:[x,z,6,6],height:.65});
   items.push({kind:'bench',rect:[x-2,z-4,3,1],height:.48});
   items.push({kind:'bench',rect:[x+5,z+9,3,1],height:.48});
  }
 }
 return items;
}
