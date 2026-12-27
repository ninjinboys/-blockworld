// Shared by the greybox and offline geometry checks. Does not read/write game saves.
export function serviceGeometry(plan){
 const floor=[...plan.rooms.map(r=>r.rect),...plan.corridors.map(c=>c.rect)];
 const walls=[];
 for(const room of plan.rooms){
  const [x,z,w,d]=room.rect,doors=plan.doors.filter(q=>q.room===room.id);
  for(const [axis,pos,start,end] of [[0,x,z,z+d],[0,x+w,z,z+d],[1,z,x,x+w],[1,z+d,x,x+w]]){
   const holes=doors.filter(q=>(q.axis===undefined||q.axis===axis)&&q.point[axis]===pos).map(q=>[q.point[1-axis]-q.width/2,q.point[1-axis]+q.width/2]).sort((a,b)=>a[0]-b[0]);let last=start;
   for(const [a,b] of [...holes,[end,end]]){if(a>last)walls.push(axis===0?[pos-.1,last,.2,a-last]:[last,pos-.1,a-last,.2]);last=b;}
  }
 }
 return {floor,walls};
}
const contains=(r,x,z,pad=0)=>x>=r[0]-pad&&x<=r[0]+r[2]+pad&&z>=r[1]-pad&&z<=r[1]+r[3]+pad;
// Require the whole square footprint to be supported by the union of floor rectangles.
// This conservative footprint matches the existing padded-wall collision envelope.
function supported(floors,x,z,radius){
 if(radius===0)return floors.some(r=>contains(r,x,z));
 let uncovered=[[x-radius,z-radius,x+radius,z+radius]];
 for(const r of floors){
  const right=r[0]+r[2],bottom=r[1]+r[3];
  if(right<=x-radius||r[0]>=x+radius||bottom<=z-radius||r[1]>=z+radius)continue;
  const next=[];
  for(const [a,b,c,d] of uncovered){
   const left=Math.max(a,r[0]),top=Math.max(b,r[1]),end=Math.min(c,right),low=Math.min(d,bottom);
   if(left>=end||top>=low){next.push([a,b,c,d]);continue;}
   if(a<left)next.push([a,b,left,d]);
   if(end<c)next.push([end,b,c,d]);
   if(b<top)next.push([left,b,end,top]);
   if(low<d)next.push([left,low,end,d]);
  }
  uncovered=next;if(!uncovered.length)return true;
 }
 return false;
}
export function walkable(geo,x,z,radius=.3){
 if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(radius)||radius<0||radius>4)return false;
 if(!supported(geo.floor,x,z,radius))return false;
 return !geo.walls.some(r=>contains(r,x,z,radius));
}
export function move(geo,position,dx,dz){
 if(!Number.isFinite(position.x)||!Number.isFinite(position.z)||!Number.isFinite(dx)||!Number.isFinite(dz)||Math.hypot(dx,dz)>10000)return {...position};
 const p={...position},steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.15));
 for(let i=0;i<steps;i++){if(walkable(geo,p.x+dx/steps,p.z))p.x+=dx/steps;if(walkable(geo,p.x,p.z+dz/steps))p.z+=dz/steps;}
 return p;
}

// Current architecture adapter: floors and walls are isolated per deck.
export function architectureGeometry(plan,deck){
 if(plan.version!==5||!Object.hasOwn(plan.levels,deck))throw new Error('Unknown architecture deck');
 const rooms=[...plan.rooms,...plan.additionalHangars].filter(r=>r.deck===deck);
 const geo=serviceGeometry({rooms,doors:plan.portals.filter(d=>d.deck===deck),corridors:plan.walkFloors.filter(f=>f.deck===deck)});
 return {...geo,rooms,deck,elevation:plan.levels[deck],spawn:{x:plan.cores[0].point[0],z:plan.cores[0].point[1]}};
}

// Read-only wayfinding. Selecting a destination never changes the pilot's position.
export function locateRoom(geo,position){
 if(!Number.isFinite(position.x)||!Number.isFinite(position.z))return null;
 return geo.rooms.find(r=>contains(r.rect,position.x,position.z))||null;
}
export function destinationInfo(plan,geo,roomId,position){
 const room=geo.rooms.find(r=>r.id===roomId);if(!room||!Number.isFinite(position.x)||!Number.isFinite(position.z))return null;
 const doors=plan.portals.filter(d=>d.room===room.id&&d.deck===geo.deck);
 if(!doors.length)return null;
 const door=doors.reduce((best,d)=>Math.hypot(d.point[0]-position.x,d.point[1]-position.z)<Math.hypot(best.point[0]-position.x,best.point[1]-position.z)?d:best);
 return {room,point:[...door.point],distance:Math.hypot(door.point[0]-position.x,door.point[1]-position.z),arrived:locateRoom(geo,position)?.id===room.id};
}

// Concept 06 planar collision adapter. No elevation, lifts, save migration or permissions.
// Shared-wall openings must be cut on BOTH room boundaries.
export function threeLayerGeometry(plan,deck){
 if(plan.version!==6||!['lower','middle','upper'].includes(deck))throw Error('Unknown three-layer deck');
 const nodes=plan.circulation.nodes.filter(n=>n.deck===deck),rooms=nodes.filter(n=>n.kind==='space'),corridors=nodes.filter(n=>n.kind==='passage');
 const ids=new Set(rooms.map(r=>r.id)),doors=[];
 for(const link of plan.circulation.links){
  if(link.deck!==deck||link.kind!=='personnel-door')continue;
  for(const room of [link.a,link.b])if(ids.has(room))doors.push({room,axis:link.axis,point:[...link.point],width:link.width});
 }
 return {...serviceGeometry({rooms,corridors,doors}),rooms,deck,doors};
}
