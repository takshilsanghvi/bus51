'use strict';
const {randomUUID}=require('node:crypto');
const {routes,project,pointAt,dist}=require('./routes');
class Fault extends Error {constructor(status,code){super(code);this.status=status;this.code=code;}}
function check(ok,status,code){if(!ok)throw new Fault(status,code);}
class Fleet {
 constructor(clock=Date.now){this.clock=clock;this.trips=new Map();}
 prune(){const now=this.clock();for(const [id,t]of this.trips)if(now-(t.location?.receivedAt||t.startedAt)>30*60*1000)this.trips.delete(id);}
 own(owner){this.prune();return [...this.trips.values()].find(t=>t.owner===owner)||null;}
 start(owner,{busNumber,direction,requestId}){
  this.prune();check(typeof busNumber==='string'&&/^\d{4}$/.test(busNumber),400,'invalid_bus');check(Boolean(routes[direction]),400,'invalid_direction');check(typeof requestId==='string'&&requestId.length>=8&&requestId.length<=100,400,'invalid_request');
  const own=this.own(owner);
  if(own&&own.requestId===requestId&&own.busNumber===busNumber&&own.direction===direction)return own;
  check(!own,409,'own_trip_active');check(!this.trips.has(busNumber),409,'bus_active');
  const t={busNumber,direction,owner,requestId,tripId:randomUUID(),startedAt:this.clock(),location:null,match:null,speedKph:null,wrongWay:false};this.trips.set(busNumber,t);return t;
 }
 end(owner,tripId){const t=this.own(owner);if(!t)return;check(t.tripId===tripId,409,'trip_mismatch');this.trips.delete(t.busNumber);}
 update(owner,b){
  const t=this.own(owner);check(t&&t.tripId===b.tripId,409,'trip_mismatch');const now=this.clock();
  check(['latitude','longitude','accuracy','timestamp'].every(k=>typeof b[k]==='number'&&Number.isFinite(b[k])),400,'invalid_gps');
  check(Math.abs(b.latitude)<=90&&Math.abs(b.longitude)<=180&&b.accuracy>=0,400,'invalid_gps');check(b.accuracy<=150,422,'poor_accuracy');
  check(b.timestamp>=now-60000,422,'old_gps');check(b.timestamp<=now+5000,422,'future_gps');
  const prev=t.location;
  if(prev&&b.timestamp<=prev.timestamp)return {accepted:false,reason:'older_reading'};
  const dt=prev?(b.timestamp-prev.timestamp)/1000:0;
  if(prev&&dt>0)check(dist(prev,b)<=55*dt+prev.accuracy+b.accuracy,422,'gps_jump');
  const m=project(routes[t.direction],b);const onRoute=m.distance<=Math.max(70,Math.min(150,b.accuracy*2));
  if(onRoute&&t.match?.onRoute&&dt>0&&dt<120){
   const delta=m.progress-t.match.progress;
   if(delta < -100)t.wrongWay=true;
   else if(delta>30)t.wrongWay=false;
   if(delta>10&&!t.wrongWay){const kph=delta/dt*3.6;if(kph>=3&&kph<=60)t.speedKph=t.speedKph===null?kph:t.speedKph*0.7+kph*0.3;}
  }else if(!onRoute){t.speedKph=null;t.wrongWay=false;}
  t.location={latitude:b.latitude,longitude:b.longitude,accuracy:b.accuracy,timestamp:b.timestamp,receivedAt:now};t.match={...m,onRoute};return {accepted:true};
 }
 public(t){return {busNumber:t.busNumber,direction:t.direction,source:'gps',location:t.location,match:t.match,speedKph:t.speedKph,wrongWay:t.wrongWay};}
 list(){this.prune();return [...this.trips.values()].map(t=>this.public(t));}
}
function estimate(bus,stop,now,delay=2){
 const result={...bus,eta:null,status:'waiting',age:null};if(!bus.location)return result;
 result.age=Math.max(0,(now-Math.min(bus.location.timestamp,bus.location.receivedAt))/1000);
 if(result.age>30)return {...result,status:'stale'};
 if(!bus.match?.onRoute)return {...result,status:'off_route'};
 if(bus.wrongWay)return {...result,status:'wrong_direction'};
 if(!stop)return {...result,status:'no_stop'};
 const route=routes[bus.direction];
 if(stop.id===route.stops.at(-1).id)return {...result,status:'terminal'};
 const remaining=stop.progress-bus.match.progress;
 if(remaining < -40)return {...result,status:'passed'};
 if(remaining<=70)return {...result,status:'approaching',eta:{low:0,high:1,minutes:0.5,assumedSpeed:bus.speedKph===null,tunnelMinutes:0}};
 const speed=bus.speedKph===null?18:Math.max(8,Math.min(40,bus.speedKph));
 const dwell=route.stops.filter(s=>s.progress>bus.match.progress+40&&s.progress<stop.progress).length*20/60;
 let tunnelMinutes=0;
 if(route.tunnel){const[a,b]=route.tunnel;const overlap=Math.max(0,Math.min(stop.progress,b)-Math.max(bus.match.progress,a));tunnelMinutes=delay*overlap/(b-a||1);}
 const minutes=remaining/(speed*1000/60)+dwell+tunnelMinutes;
 return {...result,status:'estimated',eta:{minutes,low:Math.max(1,Math.floor(minutes*0.75)),high:Math.max(2,Math.ceil(minutes*1.35)),assumedSpeed:bus.speedKph===null,tunnelMinutes}};
}
function demos(elapsed,now,delay=2,scenario='normal'){
 return ['pabt','pabt','jsq','jsq'].map((direction,i)=>{
  const r=routes[direction],offset=[0.08,0.48,0.17,0.6][i];
  // Segment travel-time coordinate includes dwell and the tunnel assumption.
  const times=[0];for(let j=1;j<r.stops.length;j++){
   const a=r.stops[j-1].progress,b=r.stops[j].progress;
   const overlap=r.tunnel?Math.max(0,Math.min(b,r.tunnel[1])-Math.max(a,r.tunnel[0])):0;
   times.push(times.at(-1)+(b-a)/300+1/3+delay*overlap/((r.tunnel?.[1]-r.tunnel?.[0])||1));
  }
  const time=(elapsed/60*6+offset*times.at(-1))%times.at(-1);let j=1;while(j<times.length-1&&times[j]<time)j++;
  const fraction=(time-times[j-1])/(times[j]-times[j-1]||1);
  const progress=r.stops[j-1].progress+fraction*(r.stops[j].progress-r.stops[j-1].progress);
  const p=pointAt(r,progress);if(scenario==='off_route'&&i===0)p.longitude+=0.02;
  const age=scenario==='stale'&&i===0?65:0;
  return {busNumber:'DEMO-'+(i+1),direction,source:'demo',location:{...p,accuracy:5,timestamp:now-age*1000,receivedAt:now-age*1000},match:{progress,distance:scenario==='off_route'&&i===0?1600:0,onRoute:!(scenario==='off_route'&&i===0)},speedKph:18,wrongWay:false};
 });
}
module.exports={Fleet,Fault,estimate,demos};
