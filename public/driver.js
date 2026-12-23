'use strict';
const {t,request}=W51,$=id=>document.getElementById(id);
let trip=null,authenticated=false,busy=false,tracking=false,generation=0,timer=null,gpsKey='',gpsAt='',accuracy=0,feedbackKey='';
let lastPoint=null,lastRequestId=null;
function draw(){
 $('login').hidden=authenticated;$('setup').hidden=!authenticated||!!trip;$('active').hidden=!authenticated||!trip;$('logout').hidden=!authenticated;
 if(trip){$('trip-number').textContent=trip.busNumber;$('trip-direction').textContent=t(trip.direction);$('tracking-status').textContent=t(tracking?'sharing':'paused');$('gps-detail').textContent=t(gpsKey)+(gpsAt?' · '+gpsAt+' · '+t('accuracy')+' ±'+accuracy+'m':'');$('resume').hidden=tracking;}
 $('feedback').textContent=feedbackKey?t(feedbackKey):'';document.querySelectorAll('form button,#resume,#end,#logout').forEach(b=>b.disabled=busy);
}
function stopTracking(){tracking=false;generation++;clearTimeout(timer);}
async function api(url,body){try{return await request(url,{body});}catch(e){if(e.status===401){stopTracking();authenticated=false;trip=null;}throw e;}}
async function refresh(){const data=await api('/api/driver/state');authenticated=true;if(trip&&trip.tripId!==data.trip?.tripId)stopTracking();trip=data.trip;}
function position(){if(!window.isSecureContext||!navigator.geolocation)return Promise.reject(new Error('secure'));return new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,e=>reject(new Error(e.code===1?'permission_denied':e.code===3?'gps_timeout':'gps_unavailable')),{enableHighAccuracy:true,maximumAge:0,timeout:15000}));}
async function upload(p,id){return api('/api/driver/location',{tripId:id,latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy,timestamp:p.timestamp});}
function track(first){stopTracking();tracking=true;gpsKey='connecting';gpsAt='';const version=generation,id=trip.tripId;
 async function tick(initial){if(!tracking||version!==generation)return;
  try{if(document.visibilityState==='visible'){
   const point=initial||await position();if(!tracking||version!==generation)return;
   lastPoint=point;const result=await upload(point,id);if(!tracking||version!==generation)return;
   gpsKey=result.accepted?'gpsSent':'old_gps';if(result.accepted){gpsAt=new Date().toLocaleTimeString();accuracy=Math.round(point.coords.accuracy);}
  }else{gpsKey='paused';gpsAt='';}}
  catch(e){if(version!==generation)return;gpsKey=e.message;gpsAt='';if(e.message==='permission_denied'){stopTracking();draw();return;}if(e.status===409){stopTracking();try{await refresh();}catch{}draw();return;}}
  if(tracking&&version===generation){draw();timer=setTimeout(()=>tick(),8000);}
 }
 tick(first);
}
async function action(fn){if(busy)return;busy=true;feedbackKey='working';draw();try{await fn();feedbackKey='';}catch(e){feedbackKey=e.message;if(authenticated){try{await refresh();}catch{}}}finally{busy=false;draw();}}
$('login').onsubmit=e=>{e.preventDefault();action(async()=>{await api('/api/login',{code:$('code').value});$('code').value='';await refresh();});};
$('setup').onsubmit=e=>{e.preventDefault();action(async()=>{
 const p=await position();if(p.coords.accuracy>150)throw new Error('poor_accuracy');
 // A repeated request after a timeout uses the same ID. The backend returns the same trip.
 if(!lastRequestId)lastRequestId=crypto.randomUUID();
 const data=await api('/api/driver/start',{busNumber:$('number').value,direction:$('direction').value,requestId:lastRequestId});trip=data.trip;lastRequestId=null;track(p);
});};
$('resume').onclick=()=>action(async()=>{const p=await position();await refresh();if(!trip)throw new Error('trip_mismatch');track(p);});
$('end').onclick=()=>action(async()=>{stopTracking();if(trip)await api('/api/driver/end',{tripId:trip.tripId});trip=null;lastPoint=null;lastRequestId=null;});
$('logout').onclick=()=>action(async()=>{stopTracking();await api('/api/driver/logout',{});authenticated=false;trip=null;lastPoint=null;});
async function poll(){if(!busy&&authenticated){busy=true;try{await refresh();}catch(e){feedbackKey=e.message;}finally{busy=false;draw();}}setTimeout(poll,10000);}
W51.initLanguage(draw);
action(async()=>{try{await refresh();}catch(e){if(e.status!==401)throw e;}});poll();
// Returning to the page requests a new fix through the existing serialized loop.
window.addEventListener('offline',()=>{gpsKey='network';gpsAt='';draw();});
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
