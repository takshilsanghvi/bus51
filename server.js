'use strict';
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {Fleet,Fault,estimate,demos}=require('./lib/engine');
const {areas,config}=require('./lib/routes');
function createApp({clock=Date.now,code=process.env.DRIVER_CODE||'1234'}={}){
 const fleet=new Fleet(clock),sessions=new Map(),failures=new Map();
 const root=path.join(__dirname,'public');
 function json(res,status,body,headers={}){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});res.end(JSON.stringify(body));}
 function session(req){const raw=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('w51_session='));const token=raw?.slice(12),s=sessions.get(token);if(!s)return null;if(s.expires<clock()){sessions.delete(token);const t=fleet.own(token);if(t)fleet.end(token,t.tripId);return null;}return token;}
 function originOK(req){try{const u=new URL(req.headers.origin);return ['http:','https:'].includes(u.protocol)&&u.host===req.headers.host;}catch{return false;}}
 async function body(req){if(!req.headers['content-type']?.startsWith('application/json'))throw new Fault(415,'json_required');let text='';for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>4096)throw new Fault(413,'body_too_large');}try{const b=JSON.parse(text);if(!b||typeof b!=='object'||Array.isArray(b))throw Error();return b;}catch{throw new Fault(400,'invalid_json');}}
 async function handle(req,res){
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','DENY');
  const u=new URL(req.url,'http://localhost');
  if(req.method==='POST'&&!originOK(req))throw new Fault(403,'origin_denied');
  if(req.method==='GET'&&u.pathname==='/api/config')return json(res,200,config);
  if(req.method==='GET'&&u.pathname==='/api/health')return json(res,200,{ok:true,version:'2.0.0'});
  if(req.method==='GET'&&u.pathname==='/api/board'){
   const area=areas.find(a=>a.id===u.searchParams.get('area'));if(!area)throw new Fault(400,'unknown_stop');
   const now=clock(),demo=u.searchParams.get('demo')==='1';
   const rawDelay=Number(u.searchParams.get('delay')||2);const delay=[0,2,4,8].includes(rawDelay)?rawDelay:2;
   const elapsed=Math.max(0,Math.min(86400,Number(u.searchParams.get('elapsed'))||0));
   const scenario=['normal','stale','off_route'].includes(u.searchParams.get('scenario'))?u.searchParams.get('scenario'):'normal';
   const live=fleet.list(),all=live.concat(demo?demos(elapsed,now,delay,scenario):[]);
   const directions=['pabt','jsq'].map(id=>({id,stop:area.stops[id]||null,buses:all.filter(b=>b.direction===id).map(b=>estimate(b,area.stops[id],now,b.source==='demo'?delay:2)).sort((a,b)=>(a.eta?.minutes??Infinity)-(b.eta?.minutes??Infinity))}));
   return json(res,200,{areaId:area.id,serverTime:now,liveCount:live.length,demo,directions});
  }
  if(req.method==='POST'&&u.pathname==='/api/login'){
   const b=await body(req),key=req.socket.remoteAddress||'local',now=clock();let f=failures.get(key);
   if(f&&now>=f.until){failures.delete(key);f=null;}
   if(f?.count>=5)throw new Fault(429,'rate_limited');
   if(String(b.code)!==code){failures.set(key,{count:(f?.count||0)+1,until:f?.until||now+60000});throw new Fault(401,'wrong_code');}
   failures.delete(key);for(const [id,s]of sessions)if(s.expires<now){const t=fleet.own(id);if(t)fleet.end(id,t.tripId);sessions.delete(id);}
   if(sessions.size>1000)throw new Fault(503,'capacity');
   let token=session(req);if(!token){token=crypto.randomBytes(32).toString('hex');sessions.set(token,{expires:now+8*3600000});}
   const secure=req.headers.origin.startsWith('https:')?'; Secure':'';
   return json(res,200,{ok:true},{'Set-Cookie':`w51_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${secure}`});
  }
  if(u.pathname.startsWith('/api/driver/')){
   const token=session(req);if(!token)throw new Fault(401,'login_required');
   if(req.method==='GET'&&u.pathname==='/api/driver/state'){const t=fleet.own(token);return json(res,200,{trip:t?{...fleet.public(t),tripId:t.tripId}:null});}
   if(req.method!=='POST')throw new Fault(405,'method_not_allowed');
   const b=await body(req);
   if(u.pathname==='/api/driver/start'){const t=fleet.start(token,b);return json(res,200,{trip:{...fleet.public(t),tripId:t.tripId}});}
   if(u.pathname==='/api/driver/end'){fleet.end(token,b.tripId);return json(res,200,{ok:true});}
   if(u.pathname==='/api/driver/location')return json(res,200,fleet.update(token,b));
   if(u.pathname==='/api/driver/logout'){const t=fleet.own(token);if(t)fleet.end(token,t.tripId);sessions.delete(token);return json(res,200,{ok:true},{'Set-Cookie':'w51_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'});}
   throw new Fault(404,'not_found');
  }
  if(u.pathname.startsWith('/api/'))throw new Fault(404,'not_found');
  if(req.method!=='GET'&&req.method!=='HEAD')throw new Fault(405,'method_not_allowed');
  let name=u.pathname==='/'||u.pathname==='/arrivals'?'index.html':u.pathname==='/driver'?'driver.html':decodeURIComponent(u.pathname).slice(1);
  if(!/^[a-zA-Z0-9_./-]+$/.test(name)||name.split('/').includes('..')||name.startsWith('.'))throw new Fault(404,'not_found');
  const target=path.resolve(root,name);if(!target.startsWith(root+path.sep))throw new Fault(404,'not_found');
  let content;try{content=await fs.readFile(target);}catch{throw new Fault(404,'not_found');}
  const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
  res.writeHead(200,{'Content-Type':(types[path.extname(name)]||'application/octet-stream')+'; charset=utf-8','Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:content);
 }
 const server=http.createServer((req,res)=>{handle(req,res).catch(e=>{if(!res.headersSent)json(res,e.status||500,{error:e.code||'server_error'});else res.end();});});
 server.requestTimeout=15000;server.headersTimeout=10000;
 return {server,fleet};
}
if(require.main===module){const {server}=createApp();const port=Number(process.env.PORT)||3000;server.listen(port,'0.0.0.0',()=>{console.log(`\nWhereIs51 · http://localhost:${port}\nDriver · http://localhost:${port}/driver\nDemo driver code: ${process.env.DRIVER_CODE||'1234'}\nKeep this Terminal open. Control+C stops the app.\n`);});server.on('error',e=>console.error(e.message));}
module.exports={createApp};
