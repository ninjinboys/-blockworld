import {serviceGeometry} from './carrier-navigation.mjs';

// Provisional department envelopes, NOT resolved ceiling heights or occupied floors.
// Living/medical departments will contain multiple storeys in the detailed design.
export const envelopeHeights=Object.freeze({
 '戦闘機格納庫群':80,'帰還・救難艇格納庫':80,'重整備工場':60,
 '大型艦ドックA':240,'大型艦ドックB':240,'荷受け・検品':36,
 '部品・資材庫':36,'整備検査':36,'進入口 A':240,'進入口 B':240,
 '西側居住街区':72,'東側居住街区':72,'大食堂':16,'厨房・食品庫':12,
 '中央大広場':60,'喫茶・商店':16,'図書・談話':16,'運動・娯楽':30,
 '病院・保健':36,'教育・訓練':36,'環境設備・保全・生活物資':24,
 '艦橋':18,'作戦・会議':12,'通信・航法':12,'司令執務':9,'当直・休憩':9
});
export function threeLayerVolumes(geo){
 const doorwayHeight=3;
 return geo.rooms.map(room=>{
  const height=envelopeHeights[room.name];
  if(!Number.isFinite(height)||height<=doorwayHeight)throw Error('Missing department height: '+room.name);
  const doors=geo.doors.filter(d=>d.room===room.id);
  const {walls}=serviceGeometry({rooms:[room],corridors:[],doors});
  const headers=doors.map(d=>({rect:d.axis===0?
   [d.point[0]-.1,d.point[1]-d.width/2,.2,d.width]:
   [d.point[0]-d.width/2,d.point[1]-.1,d.width,.2],bottom:doorwayHeight,height:height-doorwayHeight}));
  return {id:room.id,name:room.name,height,walls,headers,doorwayHeight};
 });
}
