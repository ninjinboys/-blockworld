// Screen-space labels keep a fixed type size; full names are never abbreviated.
export function mapLabels(rooms,viewport,measure,{selected='',pilot=null}={}){
 if(viewport.scale<2)return [];
 const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 const occupied=pilot?[{x:pilot.x-9,y:pilot.y-9,w:18,h:18}]:[],labels=[];
 const sorted=[...rooms].sort((a,b)=>Number(b.id===selected)-Number(a.id===selected));
 for(const room of sorted){
  const [x,z,w,d]=room.rect,cx=(x+w/2)*.1*viewport.scale+viewport.x,cy=(z+d/2)*.1*viewport.scale+viewport.y;
  const width=measure(room.name)+8;if(!Number.isFinite(width)||width>232)continue;
  for(const offset of [-14,4]){
   const box={x:cx-width/2,y:cy+offset,w:width,h:14};
   if(box.x<2||box.y<2||box.x+box.w>238||box.y+box.h>318||occupied.some(b=>overlap(b,box)))continue;
   labels.push({...box,name:room.name,selected:room.id===selected});occupied.push(box);break;
  }
 }
 return labels;
}
