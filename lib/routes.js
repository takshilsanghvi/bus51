'use strict';
const data = require('../data/route125.json');
const RAD = Math.PI / 180, R = 6371000;
const xy = p => [p.longitude * RAD * R * Math.cos(40.75 * RAD), p.latitude * RAD * R];
const dist = (a,b) => {const A=xy(a),B=xy(b);return Math.hypot(A[0]-B[0],A[1]-B[1]);};
function makeRoute(id, direction, name) {
 const p=data.patterns.filter(p=>p.directionId===direction).sort((a,b)=>b.tripCount-a.tripCount)[0];
 const points=data.shapes[p.representativeShapeId].map(([latitude,longitude])=>({latitude,longitude}));
 const cumulative=[0];for(let i=1;i<points.length;i++) cumulative.push(cumulative[i-1]+dist(points[i-1],points[i]));
 const route={id,name,points,cumulative,length:cumulative.at(-1)};
 let previous=0;
 route.stops=p.stopIds.map(sid=>{const s=data.stops[sid];const match=project(route,s,Math.max(0,previous-30));previous=Math.max(previous,match.progress);return {...s,progress:previous};});
 const crossing=route.stops.findIndex((s,i)=>i>0&&dist(s,route.stops[i-1])>2000);
 route.tunnel=crossing>0?[route.stops[crossing-1].progress,route.stops[crossing].progress]:null;
 return route;
}
function project(route, point, minimum=0) {
 const p=xy(point);let best={distance:Infinity,progress:0};
 for(let i=1;i<route.points.length;i++) {
  if(route.cumulative[i]<minimum)continue;
  const a=xy(route.points[i-1]),b=xy(route.points[i]);const dx=b[0]-a[0],dy=b[1]-a[1];
  let t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
  const progress=route.cumulative[i-1]+t*(route.cumulative[i]-route.cumulative[i-1]);
  if(progress<minimum)continue;
  const distance=Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
  if(distance<best.distance)best={distance,progress};
 }
 return best;
}
function pointAt(route, progress) {
 const d=Math.max(0,Math.min(route.length,progress));let i=1;while(i<route.points.length-1&&route.cumulative[i]<d)i++;
 const t=(d-route.cumulative[i-1])/(route.cumulative[i]-route.cumulative[i-1]||1),a=route.points[i-1],b=route.points[i];
 return {latitude:a.latitude+(b.latitude-a.latitude)*t,longitude:a.longitude+(b.longitude-a.longitude)*t};
}
const routes={pabt:makeRoute('pabt','0','Port Authority'),jsq:makeRoute('jsq','1','Journal Square')};
function key(name){return name.toUpperCase().replace(/75' N OF /g,'AT ').replace(/\([^)]*\)/g,'').replace(/\bAT\b/g,' ').replace(/[.+#]/g,' ').replace(/\s+/g,' ').trim();}
const areas=[];
for(const route of Object.values(routes))for(const stop of route.stops){
 const k=key(stop.name);let area=areas.find(a=>a.key===k);
 if(!area){area={id:'area-'+areas.length,key:k,name:stop.name,stops:{}};areas.push(area);}
 area.stops[route.id]=stop;
}
const config={routes:Object.fromEntries(Object.values(routes).map(r=>[r.id,{id:r.id,name:r.name,points:r.points,stops:r.stops}])),areas:areas.map(({key,...a})=>a),defaultArea:areas.find(a=>a.name.includes('CONGRESS'))?.id||areas[0].id};
module.exports={routes,areas,config,project,pointAt,dist};
