(function(){
'use strict';
const colors=['#df4537','#397fca','#e4b53b','#45935b','#8359aa','#ed853d','#d2d9dc','#20272d'];
// Functional layouts are redrawn for this adaptation; all board art is original.
const tracks=[
{id:'usa',name:'Estados Unidos',subtitle:'Desierto · Horquilla del cañón',length:64,laps:2,heat:6,stress:3,color:'#cb9b59',land:'#dcc18b',corners:[[18,7],[29,3],[41,3],[57,2]],path:'M 310 680 L 1120 680 Q 1240 680 1240 560 L 1240 305 Q 1240 190 1125 175 Q 960 155 880 280 L 720 500 Q 675 560 625 510 Q 595 475 630 425 L 840 135 Q 890 60 815 40 Q 760 25 710 90 L 295 610 Q 245 680 310 680 Z',label:[970,450],theme:'desert'},
{id:'france',name:'Francia',subtitle:'Campiña · Grandes rectas',length:72,laps:2,heat:6,stress:3,color:'#689c60',land:'#b6c889',corners:[[24,3],[47,4],[66,2]],path:'M 360 655 L 1160 655 Q 1265 650 1220 560 L 830 100 Q 755 15 665 75 L 175 435 Q 80 510 190 560 L 360 655 Z',label:[730,430],theme:'fields'},
{id:'britain',name:'Gran Bretaña',subtitle:'Praderas · Curvas encadenadas',length:60,laps:3,heat:6,stress:3,color:'#6b8b67',land:'#91ac81',corners:[[11,4],[22,3],[31,3],[39,2],[50,4]],path:'M 330 650 L 650 650 Q 710 645 720 585 L 745 465 Q 755 400 825 415 L 1050 470 Q 1190 505 1230 390 Q 1280 250 1155 190 L 910 85 Q 850 55 800 110 L 700 220 Q 660 260 600 215 L 435 90 Q 380 50 325 105 L 120 330 Q 75 385 145 435 L 280 535 Q 330 570 330 650 Z',label:[480,390],theme:'airfield'},
{id:'italy',name:'Italia',subtitle:'Parque · Velocidad y curvas rápidas',length:80,laps:2,heat:6,stress:3,color:'#668849',land:'#a0b174',corners:[[25,5],[50,3],[73,5]],path:'M 330 660 L 1120 660 Q 1240 660 1240 535 L 1240 225 Q 1240 105 1120 105 L 880 105 Q 785 105 735 195 L 595 440 Q 555 510 490 455 L 265 260 Q 160 165 100 285 Q 55 375 150 465 L 330 660 Z',label:[965,410],theme:'forest'}
];
function shuffle(a,rng){for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const card=(type,value=0,upgrade=false)=>({type,value,upgrade});
function draw(p,rng){if(!p.deck.length){p.deck=shuffle(p.discard.splice(0),rng);}return p.deck.pop();}
function refill(p,rng){while(p.hand.length<7){const c=draw(p,rng);if(!c)break;p.hand.push(c);}}
const order=s=>s.players.filter(p=>p.finish===null).sort((a,b)=>b.pos-a.pos||a.lane-b.lane||a.id-b.id);
function create(config={},rng=Math.random){const track=Number(config.track||0),count=Number(config.count||6),humans=Number(config.humans===undefined?1:config.humans),laps=Number(config.laps||tracks[track]?.laps);if(!tracks[track]||!Number.isInteger(count)||count<2||count>8||!Number.isInteger(humans)||humans<0||humans>count||!Number.isInteger(laps)||laps<1||laps>4)throw Error('Configuración inválida. Elige de 2 a 8 coches y de 1 a 4 vueltas.');
const names=['Piloto 1','Azzurra','Sol','Esmeralda','Violeta','Cobre','Plata','Sombra'],grid=shuffle(Array.from({length:count},(_,i)=>i),rng),t=tracks[track];
const s={version:2,track,laps,count,stressPool:37-count*t.stress,round:1,phase:'planning',players:[],plans:{},order:[],cursor:0,active:null,turn:null,results:[],log:[],history:[],revision:0};
s.players=names.slice(0,count).map((name,id)=>{const slot=grid.indexOf(id),p={id,name:String(config.names?.[id]|| (id<humans?'Piloto '+(id+1):name)).slice(0,24),human:id<humans,pos:-Math.floor(slot/2),lane:slot%2,gear:1,engine:t.heat,heatTotal:t.heat+1,deck:shuffle([1,1,1,2,2,2,3,3,3,4,4,4].map(v=>card('speed',v)).concat([card('speed',0,true),card('speed',5,true),card('heat',0,true)],Array.from({length:t.stress},()=>card('stress'))),rng),hand:[],discard:[],lastSpeed:0,lastPlayed:[],finish:null};refill(p,rng);return p;});log(s,'Parrilla preparada: dos coches por fila en las casillas 0, −1, −2 y −3, desde la línea de salida hacia atrás. Todos eligen marcha y cartas antes de revelar.');return s;}
function log(s,text){s.log.unshift({round:s.round,text});s.log=s.log.slice(0,80);}
function curves(s,from,to){const t=tracks[s.track],finish=t.length*s.laps,out=[];for(let lap=Math.max(0,Math.floor(from/t.length));lap<=Math.floor(to/t.length);lap++)for(const [at,limit]of t.corners){const pos=lap*t.length+at;if(pos>from&&pos<=to&&pos<finish)out.push({pos,limit,at});}return out;}
function cost(s,p,speed,distance=speed){return curves(s,p.pos,p.pos+distance).reduce((a,c)=>a+Math.max(0,speed-c.limit),0);}
function blocked(p,g){return p.hand.filter(c=>c.type!=='heat').length<g;}
function validate(p,plan){if(!plan||!Number.isInteger(plan.gear)||plan.gear<1||plan.gear>4||Math.abs(plan.gear-p.gear)>2)return 'Puedes mantener la marcha, cambiar una o saltar dos pagando 1 calor.';if(Math.abs(plan.gear-p.gear)===2&&p.engine<1)return 'No tienes calor disponible para saltar dos marchas.';const ids=plan.cards;if(!Array.isArray(ids)||ids.length!==plan.gear||new Set(ids).size!==ids.length||ids.some(i=>!Number.isInteger(i)||!p.hand[i]))return 'Elige exactamente '+plan.gear+(plan.gear===1?' carta.':' cartas distintas.');if(blocked(p,plan.gear)){if(p.hand.some((c,i)=>c.type!=='heat'&&!ids.includes(i)))return 'Mano bloqueada: juega todas las cartas jugables y completa con calor.';}else if(ids.some(i=>p.hand[i].type==='heat'))return 'El calor no se puede jugar; se recupera enfriando.';return '';}
function pay(p,n){if(n<0||n>p.engine)throw Error('Calor insuficiente.');p.engine-=n;for(let i=0;i<n;i++)p.discard.push(card('heat'));}
function sameSpace(s,a,b){const n=tracks[s.track].length;return ((a%n)+n)%n===((b%n)+n)%n;}
function place(s,p,target){while(s.players.filter(q=>q!==p&&q.finish===null&&sameSpace(s,q.pos,target)).length>=2)target--;const taken=s.players.filter(q=>q!==p&&q.finish===null&&sameSpace(s,q.pos,target)).map(q=>q.lane);p.pos=target;p.lane=taken.includes(0)?1:0;}
function advanceCar(s,p,n){if(n>0)place(s,p,p.pos+n);}
function flip(p,rng,played){let scanned=0;while(scanned++<500){const c=draw(p,rng);if(!c)return 0;if(c.type==='speed'&&!c.upgrade){played.push(c);return c.value;}p.discard.push(c);}throw Error('No se encontró carta básica.');}
function submit(s,id,plan,rng=Math.random){if(s.phase!=='planning')throw Error('La ronda ya está resolviéndose.');const p=s.players[id];if(!p||p.finish!==null||s.plans[id])throw Error('Este piloto ya está listo o terminó.');const err=validate(p,plan);if(err)throw Error(err);s.plans[id]={gear:plan.gear,cards:[...plan.cards]};s.revision++;if(order(s).every(q=>s.plans[q.id]))begin(s,rng);return s;}
function begin(s,rng){s.order=order(s).map(p=>p.id);const last=s.count>=5?2:1;s.adrenaline=s.order.slice(-last); // frozen before any car moves
for(const id of s.order){const p=s.players[id],plan=s.plans[id];if(Math.abs(plan.gear-p.gear)===2)pay(p,1);p.gear=plan.gear;const jam=blocked(p,p.gear);s.plans[id].played=plan.cards.map(i=>p.hand[i]);p.hand=p.hand.filter((_,i)=>!plan.cards.includes(i));s.plans[id].jam=jam;}s.cursor=0;reveal(s,rng);}
function reveal(s,rng){if(s.cursor>=s.order.length){endRound(s);return;}const p=s.players[s.order[s.cursor]],plan=s.plans[p.id];s.active=p.id;s.turn={from:p.pos,speed:0,played:plan.played.slice(),boost:false,gearCooled:false,adrenalineCooled:false,adrenalineUsed:false,spin:false,messages:[],eligible:s.adrenaline.includes(p.id)};
if(plan.jam){p.gear=1;p.lastSpeed=0;p.lastPlayed=s.turn.played.slice();p.discard.push(...s.turn.played);s.turn.played=[];refill(p,rng);log(s,p.name+': mano bloqueada, sin movimiento y a primera.');s.cursor++;reveal(s,rng);return;}
for(const c of plan.played)s.turn.speed+=c.type==='stress'?flip(p,rng,s.turn.played):c.value;p.lastPlayed=s.turn.played.slice();advanceCar(s,p,s.turn.speed);s.phase='react';log(s,p.name+' revela '+s.turn.speed+' de velocidad.');}
function cool(p,n){let count=0;for(let i=p.hand.length-1;i>=0&&count<n;i--)if(p.hand[i].type==='heat'){p.hand.splice(i,1);p.engine++;count++;}return count;}
function slipAvailable(s){const p=s.players[s.active],finish=tracks[s.track].length*s.laps;return p.pos+2<finish&&s.players.some(q=>q.id!==p.id&&q.finish===null&&(sameSpace(s,q.pos,p.pos)||sameSpace(s,q.pos,p.pos+1)));}
function resolveCurves(s){
const p=s.players[s.active],turn=s.turn;
for(const c of curves(s,turn.from,p.pos)){
const n=Math.max(0,turn.speed-c.limit);
if(n>p.engine){
pay(p,p.engine);
place(s,p,c.pos-1);
const stressCount=Math.min(p.gear<=2?1:2,s.stressPool);
for(let i=0;i<stressCount;i++)p.hand.push(card('stress'));
s.stressPool-=stressCount;
p.gear=1;
turn.spin=true;
turn.messages.push('trompo antes de '+c.at+(stressCount ? ' · +'+stressCount+' estrés' : ' · reserva de estrés agotada'));
break;
}
if(n){pay(p,n);turn.messages.push(n+' calor en curva '+c.at);}
}
p.lastSpeed=turn.speed;p.lastPlayed=turn.played.slice();s.phase='discard';log(s,p.name+': espacio '+(((p.pos%tracks[s.track].length)+tracks[s.track].length)%tracks[s.track].length)+(turn.messages.length?' · '+turn.messages.join(' · '):' · paso limpio'));}
function action(s,id,a,rng=Math.random){if(s.active!==id)throw Error('Es el turno de otro piloto.');const p=s.players[id],t=s.turn;if(s.phase==='react'){
if(a.type==='coolGear'){const n=p.gear===1?3:p.gear===2?1:0;if(t.gearCooled||!n)throw Error('Enfriamiento de marcha no disponible.');t.gearCooled=true;t.messages.push('enfría '+cool(p,n));}
else if(a.type==='coolAdrenaline'){if(!t.eligible||t.adrenalineCooled)throw Error('Enfriamiento de adrenalina no disponible.');t.adrenalineCooled=true;t.messages.push('adrenalina enfría '+cool(p,1));}
else if(a.type==='adrenaline'){if(!t.eligible||t.adrenalineUsed)throw Error('Adrenalina no disponible.');t.adrenalineUsed=true;t.speed++;advanceCar(s,p,1);t.messages.push('adrenalina +1');}
else if(a.type==='boost'){if(t.boost||p.engine<1)throw Error('Impulso no disponible.');pay(p,1);t.boost=true;const extra=flip(p,rng,t.played);t.speed+=extra;advanceCar(s,p,extra);t.messages.push('impulso +'+extra);p.lastPlayed=t.played.slice();}
else if(a.type==='finishReact'){s.phase='slip';if(!slipAvailable(s))resolveCurves(s);}
else throw Error('Acción no válida en Reacción.');
}else if(s.phase==='slip'){if(a.type!=='slip')throw Error('Elige si usas el rebufo.');if(a.use){if(!slipAvailable(s))throw Error('No tienes rebufo.');advanceCar(s,p,2);t.messages.push('rebufo +2');}resolveCurves(s);
}else if(s.phase==='discard'){if(a.type!=='discard')throw Error('Elige qué cartas descartar.');const ids=a.cards||[];if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.some(i=>!Number.isInteger(i)||!p.hand[i]||p.hand[i].type!=='speed'))throw Error('Solo puedes descartar cartas de velocidad. Estrés y calor se conservan.');p.discard.push(...ids.map(i=>p.hand[i]));p.hand=p.hand.filter((_,i)=>!ids.includes(i));p.discard.push(...t.played);t.played=[];refill(p,rng);s.cursor++;reveal(s,rng);
}else throw Error('No hay acciones disponibles.');s.revision++;return s;}
function endRound(s){const finish=tracks[s.track].length*s.laps,newFinish=order(s).filter(p=>p.pos>=finish);for(const p of newFinish){p.finish=s.results.length+1;s.results.push(p.id);log(s,p.name+' termina en posición '+p.finish+'.');}s.history.unshift({round:s.round,players:s.players.map(p=>({id:p.id,pos:p.pos,lane:p.lane,speed:p.lastSpeed,played:p.lastPlayed,finish:p.finish}))});s.history=s.history.slice(0,8);s.active=null;s.turn=null;s.plans={};if(s.results.length===s.count){s.phase='finished';s.winner=s.results[0];log(s,'Carrera terminada. Gana '+s.players[s.winner].name+'.');}else{s.round++;s.phase='planning';}}
function combos(a,n){if(!n)return [[]];return a.flatMap((x,i)=>combos(a.slice(i+1),n-1).map(z=>[x,...z]));}
function aiPlan(s,p){let best=null,bestScore=-Infinity;const ids=p.hand.map((c,i)=>c.type!=='heat'?i:-1).filter(i=>i>=0);for(let g=1;g<=4;g++){if(Math.abs(g-p.gear)>2)continue;if(ids.length<g){const other=p.hand.map((c,i)=>c.type==='heat'?i:-1).filter(i=>i>=0),plan={gear:g,cards:ids.concat(other.slice(0,g-ids.length))};if(!validate(p,plan)&&!best)best=plan;continue;}for(const cards of combos(ids,g)){const plan={gear:g,cards};if(validate(p,plan))continue;const uncertain=cards.filter(i=>p.hand[i].type==='stress').length;const speed=cards.reduce((a,i)=>a+(p.hand[i].type==='stress'?2.5:p.hand[i].value),0),max=speed+uncertain*1.5;const cooling=(g===1?3:g===2?1:0)+(order(s).slice(-(s.count>=5?2:1)).some(q=>q.id===p.id)?1:0),reserve=p.engine-(Math.abs(g-p.gear)===2?1:0)+Math.min(cooling,p.hand.filter(c=>c.type==='heat').length);const heat=cost(s,p,speed),risk=Math.max(0,cost(s,p,Math.ceil(max))-reserve);let score=speed-heat*.85-risk*2.8+Math.min(cooling,p.hand.filter(c=>c.type==='heat').length)*1.1+uncertain*.15;if(heat>reserve)score-=18;if(score>bestScore){bestScore=score;best=plan;}}}return best;}
function auto(s,rng=Math.random){let guard=0;while(s.phase!=='finished'&&guard++<1000){if(s.phase==='planning'){const waiting=order(s).filter(p=>!s.plans[p.id]);for(const p of waiting.filter(p=>!p.human)){const plan=aiPlan(s,p);if(!plan)throw Error('IA sin plan válido.');submit(s,p.id,plan,rng);}if(s.phase==='planning')break;}
if(s.active===null)continue;const p=s.players[s.active];if(p.human)break;const t=s.turn;
if(s.phase==='react'){if(!t.gearCooled&&p.gear<=2)action(s,p.id,{type:'coolGear'},rng);if(t.eligible&&!t.adrenalineCooled)action(s,p.id,{type:'coolAdrenaline'},rng);if(t.eligible&&!t.adrenalineUsed&&cost(s,{pos:t.from},t.speed+1,p.pos-t.from+1)<=p.engine)action(s,p.id,{type:'adrenaline'},rng);if(!t.boost&&p.engine>=2&&cost(s,{pos:t.from},t.speed+4,p.pos-t.from+4)<=p.engine-1&&t.speed<10)action(s,p.id,{type:'boost'},rng);action(s,p.id,{type:'finishReact'},rng);}
if(s.phase==='slip'){const safe=cost(s,{pos:t.from},t.speed,p.pos-t.from+2)<=p.engine;action(s,p.id,{type:'slip',use:safe},rng);}if(s.phase==='discard'){const ids=p.hand.map((c,i)=>c.type==='speed'&&c.value<=1?i:-1).filter(i=>i>=0);action(s,p.id,{type:'discard',cards:ids},rng);}
}if(guard>=1000)throw Error('Límite de resolución alcanzado.');return s;}
function publicState(s,id){const clone=JSON.parse(JSON.stringify(s));clone.players=clone.players.map(p=>{const me=p.id===id;const original=s.players[p.id];p.handCount=p.hand.length;p.deckCount=p.deck.length;p.discardCount=p.discard.length;p.topDiscard=p.discard[p.discard.length-1]||null;delete p.deck;delete p.discard;if(!me)delete p.hand;if(s.phase==='planning'&&s.plans[p.id])p.gear=original.gear;return p;});clone.ready=Object.keys(s.plans).map(Number);delete clone.plans;return clone;}
const api={tracks,colors,create,order,validate,submit,action,auto,aiPlan,cost,curves,blocked,publicState,slipAvailable,refill,flip,place};if(typeof module!=='undefined'&&module.exports)module.exports=api; if(typeof globalThis!=='undefined')globalThis.Motor=api;
})();
