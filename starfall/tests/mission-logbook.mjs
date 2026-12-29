import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const missions=Array.from({length:4},(_,i)=>({title:'TITLE'+i,brief:'BRIEF'+i,after:'AFTER'+i,rule:i}));
const handlers={},movies=[];
const c=vm.createContext({s:{f:0,chapter:0,mission:0,records:[]},mode:'',viewRevision:0,
 scripts:[[['CHAPTER',0,'B','A']]],rules:[],board(){},esc:String,
 decisionHistory:()=>'',operationList:()=>'',chapterMissions:()=>missions,
 goal:i=>'GOAL'+i,btn:(id,t)=>'<button id="'+id+'">'+t+'</button>',
 panel:(m,t,h)=>{c.mode=m;c.html=h;c.viewRevision++},on:(id,fn)=>handlers[id]=fn,
 movie:(lines,back)=>{movies.push(lines);c.mode='movie';back()}
});
vm.runInContext(src.slice(src.indexOf('function missionGoal('),src.indexOf('function operationList('))+src.slice(src.indexOf('function logbook('),src.indexOf('function board(){')),c);
for(let done=0;done<4;done++){
 c.s.mission=done;const before=JSON.stringify(c.s);c.logbook();
 assert.ok(c.html.includes('BRIEF'+done));assert.ok(c.html.includes('GOAL'+done));
 for(let i=0;i<4;i++)assert.equal(c.html.includes('AFTER'+i),i<done);
 assert.equal(JSON.stringify(c.s),before);
}
c.s.mission=2;c.logbook();const stale=handlers.missionRec0;
handlers.missionRec1();assert.deepEqual(Array.from(movies[0]),['TITLE1：BRIEF1','AFTER1']);
const before=JSON.stringify(c.s);stale();assert.equal(movies.length,1);assert.equal(JSON.stringify(c.s),before);
console.log('PASS: current briefing/goal, completed-only debriefs, replay, stale rejection and unchanged progression; UI/story fixtures');

const namedEscort={rule:4,escortName:'救助艇ナギ'};
assert.equal(c.missionGoal(namedEscort),'救助艇ナギを30秒守る');
const survey={rule:2,survey:[{label:'入口'},{label:'記録室'},{label:'帰還点'}]};
assert.equal(c.missionGoal(survey),'調査地点を順に通過：1. 入口 → 2. 記録室 → 3. 帰還点');
for(let rule=0;rule<6;rule++)assert.equal(c.missionGoal({rule}),'GOAL'+rule);
missions[0]={...missions[0],...namedEscort};c.s.mission=0;c.logbook();
assert.ok(c.html.includes('救助艇ナギを30秒守る'));
const beforeSurvey=JSON.stringify(survey);c.missionGoal(survey);assert.equal(JSON.stringify(survey),beforeSurvey);
console.log('PASS: authored escort and ordered survey objectives; generic fallback and immutable mission');

for(const transition of ['reopen','leave','record']){
 c.s={f:0,chapter:1,mission:0,records:[]};c.logbook();
 let returned=0;
 c.logbook(()=>returned++);const staleBack=handlers.back,oldChapter=handlers.rec0;
 if(transition==='reopen')c.logbook();
 if(transition==='leave'){c.mode='deck';c.viewRevision++;}
 if(transition==='record')c.s={...c.s};
 const count=movies.length,mode=c.mode;
 oldChapter();staleBack();
 assert.equal(movies.length,count,'stale chapter replay after '+transition);
 assert.equal(returned,0,'stale back after '+transition);
 assert.equal(c.mode,mode);
}
c.s={f:0,chapter:1,mission:0,records:[]};c.logbook();
const count=movies.length;handlers.rec0();assert.equal(movies.length,count+1);
assert.equal(movies.at(-1).length,8);
console.log('PASS: completed-chapter replay/back reject stale views and save owners; fresh replay preserved');
