import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const handlers={};
let returned=false;
const c=vm.createContext({s:{xp:0,totalKills:12,raidWins:3},panel:(mode,title,html)=>{c.html=html},btn:()=>'',on:(id,fn)=>handlers[id]=fn,playtimeText:()=>'1時間',deck:()=>{returned=true}});
const lines=src.split('\n');
vm.runInContext(lines.filter(l=>l.startsWith('const ranks=')||l.startsWith('const rankLimits=')||l.startsWith('const rankLevel=')||l.startsWith('function personnel()')).join('\n'),c);
const names=['候補生','少尉','中尉','大尉','少佐','中佐','大佐','准将','提督'];
const thresholds=[0,250,700,1500,2800,4700,7200,10500,15000];
for(const xp of [...new Set([0,20000,...thresholds.flatMap(n=>[n-1,n,n+1]).filter(n=>n>=0)])]){
 c.s.xp=xp;const before=JSON.stringify(c.s);c.personnel();
 const level=thresholds.findLastIndex(n=>xp>=n);
 assert.ok(c.html.includes('<h2>'+names[level]+'</h2>'));
 assert.ok(c.html.includes('功績 '+xp+' XP'));
 if(level===8){assert.ok(c.html.includes('最高階級に到達しています'));assert.ok(!c.html.includes('昇格まであと'));}
 else{assert.ok(c.html.includes('次の階級：'+names[level+1]));assert.ok(c.html.includes('昇格まであと '+(thresholds[level+1]-xp)+' XP'));assert.ok(c.html.includes('必要な総功績 '+thresholds[level+1]+' XP'));}
 assert.ok(c.html.includes('撃墜 12'));assert.ok(c.html.includes('緊急対応完了 3'));
 assert.equal(JSON.stringify(c.s),before);
}
handlers.back();assert.equal(returned,true);
console.log('PASS: rank thresholds before/at/after, remaining XP, highest rank, stats, back and immutable save; UI doubles');
