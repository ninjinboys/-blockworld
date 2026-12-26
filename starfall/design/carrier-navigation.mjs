// Shared by the greybox and offline geometry checks. Does not read/write game saves.
export function serviceGeometry(plan){
 const floor=[...plan.rooms.map(r=>r.rect),...plan.corridors.map(c=>c.rect)];
 const walls=[];
 for(const room of plan.rooms){
  const [x,z,w,d]=room.rect,doors=plan.doors.filter(q=>q.room===room.id);
  for(const [axis,pos,start,end] of [[0,x,z,z+d],[0,x+w,z,z+d],[1,z,x,x+w],[1,z+d,x,x+w]]){
   const holes=doors.filter(q=>q.point[axis]===pos).map(q=>[q.point[1-axis]-q.width/2,q.point[1-axis]+q.width/2]).sort((a,b)=>a[0]-b[0]);let last=start;
   for(const [a,b] of [...holes,[end,end]]){if(a>last)walls.push(axis===0?[pos-.1,last,.2,a-last]:[last,pos-.1,a-last,.2]);last=b;}
  }
 }
 return {floor,walls};
}
const contains=(r,x,z,pad=0)=>x>=r[0]-pad&&x<=r[0]+r[2]+pad&&z>=r[1]-pad&&z<=r[1]+r[3]+pad;
export function walkable(geo,x,z,radius=.3){
 if(!Number.isFinite(x)||!Number.isFinite(z))return false;
 if(![[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius]].every(([dx,dz])=>geo.floor.some(r=>contains(r,x+dx,z+dz))))return false;
 return !geo.walls.some(r=>contains(r,x,z,radius));
}
export function move(geo,position,dx,dz){
 const p={...position},steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.15));
 for(let i=0;i<steps;i++){if(walkable(geo,p.x+dx/steps,p.z))p.x+=dx/steps;if(walkable(geo,p.x,p.z+dz/steps))p.z+=dz/steps;}
 return p;
}
