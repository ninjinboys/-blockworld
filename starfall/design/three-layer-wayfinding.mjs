import {walkable} from './carrier-navigation.mjs';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// The padded footprint can change containment only at rectangle-edge crossings.
export function clearSegment(g,a,b){
 if(!walkable(g,a.x,a.z)||!walkable(g,b.x,b.z))return false;
 const cuts=[0,1];
 for(const r of [...g.floor,...g.walls])for(const [axis,start,size] of [['x',r[0],r[2]],['z',r[1],r[3]]]){
  const delta=b[axis]-a[axis];if(!delta)continue;
  for(const edge of [start-.3,start+.3,start+size-.3,start+size+.3]){const t=(edge-a[axis])/delta;if(t>0&&t<1)cuts.push(t);}
 }
 cuts.sort((x,y)=>x-y);
 const check=t=>walkable(g,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t);
 return cuts.every((t,i)=>check(t)&&(!i||check((t+cuts[i-1])/2)));
}
export function routeGraph(plan,view,deck){
 const g=view.geometries[deck];if(!g)return null;
 const nodes=[],edges=[],goals={},index=new Map();
 const add=(x,z)=>{const key=x+','+z;if(index.has(key))return index.get(key);if(!walkable(g,x,z))return -1;const id=nodes.length;nodes.push({x,z});edges.push([]);index.set(key,id);return id;};
 for(const room of g.rooms)goals[room.id]=add(room.rect[0]+room.rect[2]/2,room.rect[1]+room.rect[3]/2);
 for(const c of view.cores.filter(c=>c.decks.includes(deck)))goals[c.id]=add(...c.point);
 const passages=plan.circulation.nodes.filter(n=>n.deck===deck&&n.kind==='passage');
 for(const n of passages)add(n.rect[0]+n.rect[2]/2,n.rect[1]+n.rect[3]/2);
 for(const a of passages)for(const b of passages){const x=Math.max(a.rect[0],b.rect[0]),z=Math.max(a.rect[1],b.rect[1]),right=Math.min(a.rect[0]+a.rect[2],b.rect[0]+b.rect[2]),bottom=Math.min(a.rect[1]+a.rect[3],b.rect[1]+b.rect[3]);if(right>=x&&bottom>=z)add((x+right)/2,(z+bottom)/2);}
 for(const d of g.doors){const a=[...d.point],b=[...d.point];a[d.axis]-=1;b[d.axis]+=1;add(...a);add(...b);}
 // Room centers and doors alone cannot route around intervening furniture.
 // Keep the body radius (.3m) plus .1m clearance; add rejects walls and voids.
 for(const item of g.furniture??[]){const [x,z,w,h]=item.rect;for(const px of [x-.4,x+w+.4])for(const pz of [z-.4,z+h+.4])add(px,pz);}
 for(let a=0;a<nodes.length;a++)for(let b=a+1;b<nodes.length;b++)if(clearSegment(g,nodes[a],nodes[b])){const cost=distance(nodes[a],nodes[b]);edges[a].push({to:b,cost});edges[b].push({to:a,cost});}
 return {nodes,edges,goals,geometry:g};
}
export function findRoute(graph,position,destination){
 if(!graph||!Object.hasOwn(graph.goals,destination)||!walkable(graph.geometry,position?.x,position?.z))return null;
 const target=graph.goals[destination];if(target<0)return null;
 const {nodes,edges,geometry:g}=graph,dist=nodes.map(()=>Infinity),previous=nodes.map(()=>-1),visited=new Set();
 for(let i=0;i<nodes.length;i++)if(clearSegment(g,position,nodes[i]))dist[i]=distance(position,nodes[i]);
 for(let step=0;step<nodes.length;step++){
  let next=-1;for(let i=0;i<nodes.length;i++)if(!visited.has(i)&&Number.isFinite(dist[i])&&(next<0||dist[i]<dist[next]))next=i;
  if(next<0)return null;if(next===target)break;visited.add(next);
  for(const edge of edges[next])if(dist[next]+edge.cost<dist[edge.to]){dist[edge.to]=dist[next]+edge.cost;previous[edge.to]=next;}
 }
 if(!Number.isFinite(dist[target]))return null;
 const points=[];for(let i=target;i!==-1;i=previous[i])points.push({...nodes[i]});points.push({...position});points.reverse();
 return {points,distance:dist[target]};
}

