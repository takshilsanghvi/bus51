'use strict';
const {t,request,age,usable,storage}=W51,$=id=>document.getElementById(id);
let config=null,snapshot=null,receivedAt=0,connected=false,selectionVersion=0,demoStarted=0;
let map=null,routeLayers=[],busMarkers=new Map(),stopLayers=[],tileFailed=false;
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function initializeMap(){
 if(!window.L){$('map-message').textContent=t('mapUnavailable');return;}
 map=L.map('map',{scrollWheelZoom:false}).setView([40.753,-74.03],13);map.on('resize',fit);
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
 tiles.on('tileerror',()=>{tileFailed=true;$('map-message').textContent=t('mapFail');});tiles.addTo(map);
 for(const r of Object.values(config.routes))routeLayers.push(L.polyline(r.points.map(p=>[p.latitude,p.longitude]),{color:r.id==='pabt'?'#32744b':'#208eaa',weight:4,opacity:.7}).addTo(map));
 fit();
}
function fit(){if(map&&routeLayers.length)map.fitBounds(L.featureGroup(routeLayers).getBounds(),{padding:[22,22]});}
$('fit').onclick=fit;
function selectedStops(){if(!map)return;stopLayers.forEach(l=>l.remove());stopLayers=[];const a=config.areas.find(a=>a.id===$('stop').value);for(const [direction,s]of Object.entries(a?.stops||{})){const c=L.circleMarker([s.latitude,s.longitude],{radius:8,color:'#fff',weight:3,fillColor:'#d18b31',fillOpacity:1}).addTo(map);c.bindTooltip(node('span',t(direction)+' · '+s.name));stopLayers.push(c);}}
function updateMap(available){if(!map||!snapshot)return;const wanted=new Set();const elapsed=performance.now()-receivedAt;
 for(const d of snapshot.directions)for(const b of d.buses){if(!b.location)continue;const key=b.source+b.busNumber;wanted.add(key);const old=!available||age(b.location,snapshot.serverTime,elapsed)>30;
 let marker=busMarkers.get(key);const label=node('div',b.busNumber,'bus-map-marker'+(b.source==='demo'?' demo':'')+(old?' stale':''));const icon=L.divIcon({html:label,className:'',iconSize:[66,28],iconAnchor:[33,14]});
 if(!marker){marker=L.marker([b.location.latitude,b.location.longitude],{icon}).addTo(map);busMarkers.set(key,marker);}else{marker.setLatLng([b.location.latitude,b.location.longitude]);marker.setIcon(icon);}
 marker.bindTooltip(node('span',b.busNumber+' · '+t(d.id)+(old?' · '+t('oldPosition'):'')));
 }
 for(const[k,m]of busMarkers)if(!wanted.has(k)){m.remove();busMarkers.delete(k);}
}
function render(){if(!config)return;const elapsed=performance.now()-receivedAt,available=usable(snapshot,elapsed,connected);$('connection').textContent=available?t('connected'):t('offline');$('connection-dot').classList.toggle('online',available);
 const openDirections=new Set([...$('arrivals').querySelectorAll('details[open]')].map(el=>el.dataset.direction));
 $('arrivals').replaceChildren();const area=config.areas.find(a=>a.id===$('stop').value);$('stop-detail').textContent=Object.keys(area?.stops||{}).map(d=>t(d)).join(' / ');
 if(!available){$('arrivals').append(node('div',t('offline'),'offline-banner'));updateMap(false);return;}
 for(const d of snapshot.directions){const card=node('section',undefined,'direction-card');const head=node('div',undefined,'direction-heading');head.append(node('span',d.id==='pabt'?'↗':'↙','direction-icon '+d.id),node('h2',t(d.id)));card.append(head);
 card.append(node('p',d.stop?d.stop.name+' · #'+d.stop.id:t('noMatched'),'stop-id'));
 const buses=d.buses.map(b=>age(b.location,snapshot.serverTime,elapsed)>30&&b.location?{...b,status:'stale',eta:null}:b);
 const arriving=buses.filter(b=>b.eta&&['estimated','approaching'].includes(b.status));
 if(!arriving.length){const box=node('div',t(d.stop?'empty':'no_stop'),'empty');box.append(node('p',t('emptyHelp')));card.append(box);}
 for(const b of arriving){const row=node('div',undefined,'bus-row'),info=node('div'),name=node('div',b.busNumber,'bus-name');name.append(node('span',t(b.source==='demo'?'demo':'live'),'pill'+(b.source==='demo'?' amber':'')));info.append(name,node('div',t(b.eta.assumedSpeed?'rough':'movement'),'bus-meta'));if(b.location)info.append(node('div',t('fresh')+': '+Math.floor(age(b.location,snapshot.serverTime,elapsed))+t('seconds'),'bus-meta'));const btn=node('button',t('fitBus'),'map-btn');btn.onclick=()=>{if(map)map.setView([b.location.latitude,b.location.longitude],16);};info.append(btn);const eta=node('div',b.status==='approaching'?t('approaching'):b.eta.low+'–'+b.eta.high,'eta');if(b.status!=='approaching')eta.append(node('small',t('minutes')));row.append(info,eta);card.append(row);}
 const other=buses.filter(b=>!b.eta);if(other.length){const details=node('details',undefined,'other');details.dataset.direction=d.id;details.open=openDirections.has(d.id);details.append(node('summary',t('status')+' ('+other.length+')'));for(const b of other)details.append(node('div',b.busNumber+' · '+t(b.source==='demo'?'demo':'live')+' · '+t(b.status),'other-line'));card.append(details);}
 $('arrivals').append(card);
 }
 updateMap(true);if(tileFailed)$('map-message').textContent=t('mapFail');
}
function invalidate(){selectionVersion++;snapshot=null;connected=false;for(const marker of busMarkers.values())marker.remove();busMarkers.clear();selectedStops();render();}
$('stop').onchange=()=>{storage.set('w51-stop',$('stop').value);invalidate();};
$('demo').onchange=()=>{$('demo-controls').hidden=!$('demo').checked;demoStarted=performance.now();invalidate();};
$('delay').onchange=()=>{demoStarted=performance.now();invalidate();};$('scenario').onchange=invalidate;
async function poll(){const version=selectionVersion;try{const query=new URLSearchParams({area:$('stop').value,demo:$('demo').checked?'1':'0',delay:$('delay').value,scenario:$('scenario').value,elapsed:String((performance.now()-demoStarted)/1000)});const data=await request('/api/board?'+query);if(version===selectionVersion){snapshot=data;receivedAt=performance.now();connected=true;render();}}catch{if(version===selectionVersion){connected=false;render();}}setTimeout(poll,2000);}
async function start(){try{config=await request('/api/config');storage.set('w51-config-v2',JSON.stringify(config));}catch{try{config=JSON.parse(storage.get('w51-config-v2'));}catch{}if(!config?.areas?.length){$('connection').textContent=t('network');setTimeout(start,3000);return;}}
 $('stop').replaceChildren();for(const a of config.areas){const o=node('option',a.name);o.value=a.id;$('stop').append(o);}const saved=storage.get('w51-stop');$('stop').value=config.areas.some(a=>a.id===saved)?saved:config.defaultArea;$('stop').disabled=false;initializeMap();selectedStops();poll();}
W51.initLanguage(()=>{selectedStops();render();});start();setInterval(render,1000);
window.addEventListener('offline',()=>{connected=false;render();});
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
