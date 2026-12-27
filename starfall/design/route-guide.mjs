// Cache only the route calculation; labels and the current-position marker still update normally.
export function createRouteGuide(resolve){
 let previous=null,result=null,last=-Infinity;
 return (now,deck,destination,walking,pos)=>{
  if(!walking||!destination||!Number.isFinite(pos?.x)||!Number.isFinite(pos?.z)){
   previous=null;result=null;last=-Infinity;return null;
  }
  const changed=!previous||previous.deck!==deck||previous.destination!==destination;
  const moved=!previous||previous.x!==pos.x||previous.z!==pos.z;
  if(changed||(moved&&(now-last>=1000||now<last))){
   result=resolve(deck,pos,destination);previous={deck,destination,x:pos.x,z:pos.z};last=now;
  }
  return result;
 };
}
