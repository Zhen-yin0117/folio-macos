// Run with Node 22.15+ to replay iPad input through the reader's actual gesture state machine.
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
registerHooks({resolve(specifier,context,next) {
  return specifier==='three' ? {shortCircuit:true,url:new URL('../vendor/three/three.module.min.js',import.meta.url).href} : next(specifier,context);
}});
globalThis.window = {paper:{ipad:true,pencilOnly:true}};
const {Gestures}=await import('../js/gestures.js');
const r=new Gestures(), log=[];
const note=k=>(...args)=>log.push([k,...args]);
const noop=()=>{};
Object.assign(r,{
  active:true,phase:'reading',app:{penSeen:false,ui:{writing:noop},invalidate:noop,clearPeek:noop,tapMs:450},
  gesture:null,penUpAt:-10000,pointers:new Map(),flights:[],zoomed:false,tool:null,
  ink:{begin:note('begin'),end:note('end'),cancel:note('cancel'),extend:note('extend'),eraseAt:note('erase')},
  hitPage:(x,y)=>({page:3,leaf:1,front:true,u:x/800,v:y/900,uvx:x/800}),hitEdge:x=>x>720?1:0,
  setTool:tool=>{r.tool=tool},armHold:noop,followFrom:()=>false,updateBar:noop,
  startDrag:dir=>{log.push(['drag',dir]);return true},releaseDrag:note('release'),updateDrag:noop,
  beyond:()=>false,across:()=>false,tap:note('tap'),dropPicked:noop,holdView:noop,
  panTarget:{clone:()=>({})},zoomTarget:1,settleView:noop
});
function evt(pointerType,pointerId,clientX,timeStamp=1000,extra={}){
  return {pointerId,pointerType,clientX,clientY:350,timeStamp,pressure:0.4,tiltX:0,tiltY:0,...extra};
}
const pen=evt('pen',1,300), touch=evt('touch',2,420);
r.pointerDown(touch);
r.pointerDown(pen);
assert.equal(r.pointers.size,1);
assert.equal(r.tool,'pen');
r.pointerDown(evt('touch',3,430));
r.pointerMove({...pen,getCoalescedEvents:()=>[.1,.8].map(pressure=>({...pen,pressure,tiltX:40}))});
assert.deepEqual(log.filter(x=>x[0]==='extend').map(x=>x[3]),[.1,.8]);
assert.ok(log.find(x=>x[0]==='extend')[4]<Math.PI/2);
r.pointerUp(pen);
assert.equal(log.at(-1)[0],'end');
r.pointerDown(evt('touch',4,740,1150));
r.pointerDown(evt('touch',5,740,1700,{width:110}));
assert.equal(r.pointers.size,0);
const finger=evt('touch',6,450,1800);
r.pointerDown(finger);
r.pointerMove({...finger,clientX:230,timeStamp:1910});
assert.deepEqual(log.at(-1),['drag',1]);
r.pointerUp({...finger,clientX:220,timeStamp:1920});
assert.equal(log.at(-1)[0],'release');
r.pointerDown(evt('touch',7,760,2000));
r.pointerUp(evt('touch',7,760,2060));
assert.equal(log.at(-1)[0],'tap');
r.pointerDown(evt('touch',8,300,2400));
r.pointerDown(evt('touch',9,450,2400));
assert.equal(r.gesture.mode,'pinch');
r.pointerUp(evt('touch',8,300,2450));
r.pointerUp(evt('touch',9,450,2450));
window.paper.pencilOnly=false;
r.pointerDown(evt('touch',10,300,3000));
assert.equal(log.at(-1)[0],'begin');
r.pointerUp(evt('touch',10,300,3050));
assert.equal(log.at(-1)[0],'end');
console.log('PASS Pencil priority, coalesced pressure and tilt, palm, edge, swipe, pinch and finger ink');
