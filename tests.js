const assert=require('assert'),M=require('./engine');let passed=0;
const speed=(value,upgrade=false)=>({type:'speed',value,upgrade}),heat=()=>({type:'heat',value:0,upgrade:false}),stress=()=>({type:'stress',value:0,upgrade:false});
function seed(n){return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};}function test(name,fn){fn();passed++;console.log('OK '+name);}function state(count=4){return M.create({count,humans:count,laps:1},seed(2));}function beginAt(s,id,pos,cards,gear=1,engine=6){let p=s.players[id];p.pos=pos;p.lane=0;p.gear=gear;p.engine=engine;p.hand=cards;p.deck=[speed(4),speed(3),speed(2),speed(1)];p.discard=[];s.phase='react';s.active=id;s.turn={from:pos,speed:0,played:[],boost:false,gearCooled:false,adrenalineCooled:false,adrenalineUsed:false,eligible:false,messages:[],spin:false};return p;}
test('Mazo inicial: 18 cartas, básicas x3, 0/5, calor extra y estrés',()=>{let s=state();for(let p of s.players){let all=[...p.deck,...p.hand];assert.equal(all.length,18);assert.equal(all.filter(c=>c.type==='heat').length,1);assert.equal(all.filter(c=>c.type==='stress').length,3);for(let n=1;n<=4;n++)assert.equal(all.filter(c=>c.type==='speed'&&c.value===n&&!c.upgrade).length,3);assert.equal(p.engine,6);}});
test('Parrilla distribuye ocho coches en plazas distintas',()=>{let s=state(8);assert.equal(new Set(s.players.map(p=>p.pos+':'+p.lane)).size,8);assert(s.players.every(p=>p.pos<=0));});
test('Parrilla de ocho coches ocupa dos plazas por fila desde la salida',()=>{
const positions=state(8).players.map(p=>p.pos+0).sort((a,b)=>a-b);
assert.deepStrictEqual(positions,[-3,-3,-2,-2,-1,-1,0,0]);
});
test('Reserva inicial de estrés para dos y ocho coches',()=>{
assert.strictEqual(state(2).stressPool,31);
assert.strictEqual(state(8).stressPool,13);
assert.strictEqual(state(9).stressPool,13);
assert.strictEqual(state(10).stressPool,13);
});
test('Límite de diez y validación de configuración',()=>{assert.doesNotThrow(()=>M.create({count:10}));assert.throws(()=>M.create({count:11}));assert.throws(()=>M.create({count:10,humans:11}));assert.throws(()=>M.create({count:4,mode:'nada'}));assert.throws(()=>M.create({track:9}));assert.throws(()=>M.create({count:0}));});
test('Se planifica en secreto hasta la última confirmación',()=>{let s=state(2);for(let p of s.players)p.hand=[speed(1),speed(2)];M.submit(s,0,{gear:1,cards:[0]},seed(1));assert.equal(s.phase,'planning');assert.equal(s.players[0].hand.length,2);M.submit(s,1,{gear:1,cards:[0]},seed(1));assert.equal(s.phase,'react');});
test('Adrenalina congelada: uno hasta 4 coches, dos desde 5',()=>{for(let count of [2,4,5,8]){let s=state(count);const ids=M.order(s).map(p=>p.id);for(let p of s.players){p.hand=[speed(1)];M.submit(s,p.id,{gear:1,cards:[0]},seed(1));}assert.deepStrictEqual(s.adrenaline,ids.slice(-(count>=5?2:1)));}});
test('Estrés descarta mejoras, calor y estrés hasta una básica',()=>{let p=state().players[0];p.deck=[speed(2),stress(),heat(),speed(5,true),speed(0,true)];p.discard=[];let played=[];assert.equal(M.flip(p,seed(1),played),2);assert.equal(played.length,1);assert.equal(p.discard.length,4);});
test('Se paga el salto antes de revelar y mover',()=>{let s=state(2);for(let p of s.players){p.hand=[speed(1),speed(1),speed(1)];M.submit(s,p.id,{gear:3,cards:[0,1,2]},seed(1));}assert(s.players.every(p=>p.engine===5));});
test('Enfriar primero permite impulsar con motor inicialmente vacío',()=>{let s=state(),p=beginAt(s,0,2,[heat()],1,0);M.action(s,0,{type:'coolGear'});assert.equal(p.engine,1);M.action(s,0,{type:'boost'},seed(1));assert.equal(p.engine,0);assert.equal(s.turn.speed,1);assert.throws(()=>M.action(s,0,{type:'boost'}));});
test('No puede enfriar dos veces con el mismo símbolo',()=>{let s=state();beginAt(s,0,2,[heat(),heat()],2,4);M.action(s,0,{type:'coolGear'});assert.throws(()=>M.action(s,0,{type:'coolGear'}));});
test('Curva cobra velocidad excedida y trompo añade estrés correcto',()=>{for(let g of [1,3]){let s=state(),p=beginAt(s,0,15,[],g,0);s.turn.speed=11;p.pos=26;M.action(s,0,{type:'finishReact'});assert.equal(s.phase,'discard');assert.equal(p.pos,17);assert.equal(p.gear,1);assert.equal(p.hand.filter(c=>c.type==='stress').length,g===1?1:2);}});
for(const reserve of [1,0]){
test('Trompo en tercera con reserva de '+reserve+' cartas de estrés',()=>{
const s=state(),p=beginAt(s,0,15,[],3,2);
s.stressPool=reserve;
s.turn.speed=11;
p.pos=26;
M.action(s,0,{type:'finishReact'});
assert.strictEqual(s.stressPool,0);
assert.strictEqual(p.hand.filter(c=>c.type==='stress').length,reserve);
assert.strictEqual(s.phase,'discard');
assert.strictEqual(s.turn.spin,true);
assert.strictEqual(p.pos,17);
assert.strictEqual(p.gear,1);
assert.strictEqual(p.engine,0);
assert.strictEqual(p.discard.filter(c=>c.type==='heat').length,2);
assert.deepStrictEqual(s.turn.messages,[reserve?'trompo antes de 18 · +1 estrés':'trompo antes de 18 · reserva de estrés agotada']);
});
}
test('La reserva pública de estrés baja después de un trompo',()=>{
const s=state(),p=beginAt(s,0,15,[],3,0);
const before=M.publicState(s,1).stressPool;
s.turn.speed=11;
p.pos=26;
M.action(s,0,{type:'finishReact'});
assert.strictEqual(s.turn.spin,true);
assert.strictEqual(M.publicState(s,1).stressPool,before-2);
});
test('Rebufo con destino lleno retrocede una casilla y ocupa el carril derecho',()=>{
const s=state(),p=beginAt(s,0,9,[]);
s.turn.speed=1;
p.pos=10;
Object.assign(s.players[1],{pos:11,lane:0});
Object.assign(s.players[2],{pos:12,lane:0});
Object.assign(s.players[3],{pos:12,lane:1});
M.action(s,0,{type:'finishReact'});
assert.strictEqual(s.phase,'slip');
M.action(s,0,{type:'slip',use:true});
assert.strictEqual(p.pos,11);
assert.strictEqual(p.lane,1);
});
test('Rebufo cruza el cierre de la primera vuelta, pero no la meta final',()=>{
const s=M.create({count:2,humans:2,laps:2},seed(2));
const length=M.tracks[s.track].length;
const p=beginAt(s,0,length-3,[]);
s.turn.speed=1;
p.pos=length-2;
s.players[1].pos=p.pos+1;
M.action(s,0,{type:'finishReact'});
assert.strictEqual(s.phase,'slip');
M.action(s,0,{type:'slip',use:true});
assert.strictEqual(p.pos,length);

const finish=length*s.laps;
beginAt(s,0,finish-3,[]);
s.turn.speed=1;
p.pos=finish-2;
s.players[1].pos=p.pos+1;
assert.strictEqual(M.slipAvailable(s),false);
M.action(s,0,{type:'finishReact'});
assert.strictEqual(s.phase,'discard');
assert.strictEqual(p.pos,finish-2);
});
test('Rebufo no aumenta velocidad y puede cruzar curva',()=>{let s=state(),p=beginAt(s,0,14,[],1,6);s.turn.speed=3;p.pos=17;s.players[1].pos=18;M.action(s,0,{type:'finishReact'});assert.equal(s.phase,'slip');M.action(s,0,{type:'slip',use:true});assert.equal(p.pos,19);assert.equal(p.engine,6);assert.equal(s.turn.speed,3);});
test('Rebufo jamás cruza meta final',()=>{let s=state(),p=beginAt(s,0,58,[],1,6);s.turn.speed=4;p.pos=62;s.players[1].pos=63;M.action(s,0,{type:'finishReact'});assert.equal(s.phase,'discard');assert.equal(p.pos,62);assert.equal(s.turn.speed,4);});
test('Rebufo a tres casillas de la meta avanza dos',()=>{
const s=state(),p=beginAt(s,0,58,[]);
s.turn.speed=3;
p.pos=61;
s.players[1].pos=62;
M.action(s,0,{type:'finishReact'});
assert.strictEqual(s.phase,'slip');
M.action(s,0,{type:'slip',use:true});
assert.strictEqual(s.phase,'discard');
assert.strictEqual(p.pos,63);
});
test('Rebufo no se ofrece a dos ni a una casilla de la meta',()=>{
for(const pos of [62,63]){
const s=state(),p=beginAt(s,0,58,[]);
s.turn.speed=pos-58;
p.pos=pos;
s.players[1].pos=pos;
assert.strictEqual(M.slipAvailable(s),false);
M.action(s,0,{type:'finishReact'});
assert.strictEqual(s.phase,'discard');
assert.strictEqual(p.pos,pos);
}
});
test('Curvas posteriores a la meta se ignoran',()=>{let s=state();assert.equal(M.curves(s,63,100).length,0);});
test('Dos plazas por espacio, prioridad A, bloqueo al aterrizar',()=>{let s=state();s.players[0].pos=10;s.players[1].pos=10;s.players[0].lane=0;s.players[1].lane=1;M.place(s,s.players[2],10);assert.equal(s.players[2].pos,9);assert.equal(s.players[2].lane,0);M.place(s,s.players[3],9);assert.equal(s.players[3].lane,1);});
test('Mano bloqueada: todas las jugables y calor para completar',()=>{let s=state(2);for(let p of s.players){p.gear=3;p.hand=[speed(2),...Array.from({length:6},heat)];}assert.equal(M.validate(s.players[0],{gear:2,cards:[0,1]}),'');assert(M.validate(s.players[0],{gear:2,cards:[1,2]}));let before=s.players[0].pos;for(let p of s.players)M.submit(s,p.id,{gear:2,cards:[0,1]},seed(1));assert.equal(s.players[0].pos,before);assert.equal(s.players[0].gear,1);});
test('Red: oculta manos, mazos, descartes y planes ajenos',()=>{
const s=state(),plan=M.aiPlan(s,s.players[1]);
M.submit(s,1,plan);
const v=M.publicState(s,0);
assert.strictEqual(typeof v.stressPool,'number');
assert.strictEqual(v.stressPool,s.stressPool);
assert(Array.isArray(v.players[0].hand));
for(const p of v.players){
assert.strictEqual('hand' in p,p.id===0);
assert(!('deck' in p));
assert(!('discard' in p));
}
assert(!v.plans);
assert(v.ready.includes(1));
});
test('Descartar acepta cualquier velocidad, prohíbe calor y estrés',()=>{let s=state(),p=beginAt(s,0,1,[speed(4),heat(),stress()]);s.phase='discard';s.order=[0];s.cursor=0;assert.throws(()=>M.action(s,0,{type:'discard',cards:[1]}));assert.throws(()=>M.action(s,0,{type:'discard',cards:[2]}));M.action(s,0,{type:'discard',cards:[0]},seed(3));assert(p.hand.some(c=>c.type==='heat'));});
test('Las nueve pistas tienen datos válidos y se pueden seleccionar',()=>{
assert.equal(M.tracks.length,9);
for(const [index,track] of M.tracks.entries()){
assert(track.viewBox?.trim(),track.id);
assert(track.path?.trim(),track.id);
let previous=0;
for(const [at,limit] of track.corners){
assert(Number.isInteger(at)&&at>previous&&at<track.length,track.id);
assert(Number.isInteger(limit)&&limit>=1&&limit<=10,track.id);
previous=at;
}
if(track.spaces)assert.equal(track.spaces.length,track.length,track.id);
const s=M.create({track:index,count:2,humans:0},seed(1));
assert.equal(s.track,index);
for(const p of s.players){
assert.equal(p.engine,track.heat);
assert.equal(p.heatTotal,track.heat+1);
}
}
assert.throws(()=>M.create({track:9,count:2,humans:0,laps:1},seed(1)),/Configuraci\u00f3n inv\u00e1lida/);
});
test('189 carreras: nueve pistas, 2 a 8 coches, calor y estrés conservados',()=>{
const started=performance.now();
for(const [index,track] of M.tracks.entries())for(let count=2;count<=8;count++)for(let laps=1;laps<=3;laps++){
const raceSeed=index*1000+count*127+laps*31;
const rng=seed(raceSeed),s=M.create({track:index,count,humans:0,laps},rng);
const context=track.id+' / '+count+' coches / '+laps+' vueltas / semilla '+raceSeed;
M.auto(s,rng);
assert.equal(s.phase,'finished',context);
assert.equal(s.results.length,count,context);
assert.equal(new Set(s.results).size,count,context);
let totalStress=s.stressPool+(s.turn?.played??[]).filter(c=>c.type==='stress').length;
for(const p of s.players){
const cards=[...p.deck,...p.hand,...p.discard];
totalStress+=cards.filter(c=>c.type==='stress').length;
assert.equal(p.engine+cards.filter(c=>c.type==='heat').length,track.heat+1,context);
assert(p.engine>=0&&p.engine<=track.heat+1,context);
assert.equal(s.results[p.finish-1],p.id,context);
}
assert.strictEqual(totalStress,37,context);
assert(s.round<300,context);
}
console.log('Tiempo de simulación: '+((performance.now()-started)/1000).toFixed(2)+' s.');
});
test('Parrilla de diez coches: cinco filas, plazas distintas y diez colores',()=>{
const s=state(10);
assert.equal(M.colors.length,10);
assert.equal(new Set(s.players.map(p=>p.pos+':'+p.lane)).size,10);
assert.deepStrictEqual(s.players.map(p=>p.pos+0).sort((a,b)=>a-b),[-4,-4,-3,-3,-2,-2,-1,-1,0,0]);
assert.equal(new Set(s.players.map(p=>p.name)).size,10);
});
test('Modos: lista, valor por defecto y estado público',()=>{
assert.deepStrictEqual(M.modes.map(m=>m.id),['clasico','sprint','resistencia','motor-al-limite','lluvia']);
assert(M.modes.every(m=>m.name&&m.description));
assert.equal(M.create({count:2,humans:0},seed(1)).mode,'clasico');
assert.equal(M.publicState(M.create({count:2,humans:0,mode:'lluvia'},seed(1)),0).mode,'lluvia');
});
test('Modos: vueltas, calor inicial y reserva de estrés',()=>{
const make=(mode,track=0,count=4)=>M.create({track,count,humans:0,laps:3,mode},seed(1));
assert.equal(make('clasico').laps,3);
assert.equal(make('sprint').laps,1);
assert.equal(make('resistencia').laps,M.tracks[0].laps+1);
assert.equal(make('resistencia',2).laps,4);
const base=make('clasico');
const long=make('resistencia');
assert(long.players.every(p=>p.engine===M.tracks[0].heat+1&&p.heatTotal===p.engine+1));
assert.equal(long.stressPool,base.stressPool+6);
assert(make('motor-al-limite').players.every(p=>p.engine===Math.max(3,M.tracks[0].heat-2)));
assert.equal(make('lluvia').stressPool,base.stressPool);
});
test('Lluvia: curvas con un límite menos (mínimo 1) y rebufo de 3 casillas',()=>{
const dry=M.create({count:2,humans:0},seed(1)),wet=M.create({count:2,humans:0,mode:'lluvia'},seed(1));
const limits=s=>M.curves(s,0,64).map(c=>c.limit);
assert.deepStrictEqual(limits(wet),limits(dry).map(l=>Math.max(1,l-1)));
assert(M.curves(wet,0,64).every(c=>c.limit>=1));
const s=M.create({count:4,humans:4,mode:'lluvia'},seed(2)),p=beginAt(s,0,9,[]);
s.turn.speed=1;p.pos=10;
Object.assign(s.players[1],{pos:11,lane:0});
M.action(s,0,{type:'finishReact'});
assert.equal(s.phase,'slip');
M.action(s,0,{type:'slip',use:true});
assert.equal(p.pos,13);
assert(s.turn.messages.includes('rebufo +3'));
});
test('Partidas guardadas sin modo siguen funcionando como Clásico',()=>{
const s=M.create({count:2,humans:0},seed(3));
delete s.mode;
assert.equal(M.curves(s,0,64).length,M.tracks[0].corners.length);
const rng=seed(3);M.auto(s,rng);
assert.equal(s.phase,'finished');
assert.equal(M.publicState(s,0).mode,'clasico');
});
test('Lluvia: la IA y el rebufo usan la misma distancia (3 casillas)',()=>{
const s=M.create({count:2,humans:2,mode:'lluvia'},seed(2)),p=beginAt(s,0,9,[]);
s.turn.speed=1;p.pos=10;
Object.assign(s.players[1],{pos:11,lane:0});
const finish=M.tracks[0].length*s.laps;
p.pos=finish-3;Object.assign(s.players[1],{pos:finish-3,lane:1});
assert.equal(M.slipAvailable(s),false);
});
test('Todos los modos: carreras de 2, 6 y 10 coches en las nueve pistas conservan calor y estrés',()=>{
for(const mode of M.modes)for(const [index,track] of M.tracks.entries())for(const count of [2,6,10]){
const raceSeed=index*977+count*53+mode.id.length,rng=seed(raceSeed),s=M.create({track:index,count,humans:0,mode:mode.id},rng);
const context=mode.id+' / '+track.id+' / '+count+' coches / semilla '+raceSeed;
const heatEach=Math.max(3,track.heat+(mode.heatDelta||0))+1,stressTotal=37+3*Math.max(0,count-8)+(mode.stressDelta||0);
M.auto(s,rng);
assert.equal(s.phase,'finished',context);
assert.equal(new Set(s.results).size,count,context);
let stress=s.stressPool;
for(const p of s.players){
const cards=[...p.deck,...p.hand,...p.discard];
stress+=cards.filter(c=>c.type==='stress').length;
assert.equal(p.engine+cards.filter(c=>c.type==='heat').length,heatEach,context);
}
assert.strictEqual(stress,stressTotal,context);
assert(s.round<300,context);
}
});
test('Coches doblados comparten espacio físico sin superponerse',()=>{let s=state();s.players[0].pos=10;s.players[0].lane=0;s.players[1].pos=74;s.players[1].lane=1;M.place(s,s.players[2],74);assert.equal(s.players[2].pos,73);});
test('Colores elegidos, huecos y equipos públicos',()=>{
const teams=[8,,0,undefined,5],s=M.create({count:6,humans:5,teams},seed(1));
const expected=[8,1,0,2,5,3];
assert.deepStrictEqual(s.players.map(p=>p.team),expected);
assert.deepStrictEqual(M.publicState(s,2).players.map(p=>p.team),expected);
assert.deepStrictEqual(teams,[8,,0,undefined,5]);
});
test('Colores por omisión siguen el número de asiento',()=>{
const s=M.create({count:10},seed(1));
assert(s.players.every(p=>p.team===p.id));
});
test('Colores duplicados y configuraciones inválidas se rechazan',()=>{
for(const teams of [[1,1],[-1],[10],[1.5],['1'],[null],null,{},[0,1,2]]){
assert.throws(()=>M.create({count:2,teams},seed(1)),/Configuración inválida/);
}
});
test('Una partida guardada sin colores sigue hasta la meta',()=>{
const rng=seed(3),s=M.create({count:2,humans:0},rng);
for(const p of s.players)delete p.team;
M.auto(s,rng);
assert.equal(s.phase,'finished');
assert(M.publicState(s,0).players.every(p=>!('team' in p)));
});
console.log(passed+' pruebas aprobadas.');
