(()=>{
'use strict';
const host=document.getElementById('stormImages');
if(!host)return;
const root=new URL('.',document.currentScript.src);
host.innerHTML=`<details><summary>Radar &amp; satellite <span id="imHint"></span></summary>
<div class="imBody"><div class="imBar"><button id="imRad">Radar</button><button id="imSat">Infrared satellite</button><strong id="imDate"></strong></div>
<div class="imMap"><canvas width="880" height="650" aria-label="Historical New England weather imagery"></canvas><div id="imWait" role="status"></div></div>
<div id="imKey"></div><button id="imZoom">Zoom to New England</button><p id="imNote"></p><div class="imAction"><button id="imLoad" hidden></button></div>
<div class="imBar"><a id="imSource" target="_blank" rel="noopener"></a><small id="imUTC"></small></div></div></details>`;
const el=id=>host.querySelector('#im'+id),box=host.querySelector('details'),canvas=host.querySelector('canvas'),g=canvas.getContext('2d');
const hr=3600000,fmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
const radar='https://mesonet.agron.iastate.edu/cgi-bin/wms/nexrad/n0r-t.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=nexrad-n0r-wmst&STYLES=&FORMAT=image/png&TRANSPARENT=TRUE&SRS=EPSG:4326&BBOX=-80,39,-64,49&WIDTH=800&HEIGHT=650&TIME=';
const noaa='https://www.ncei.noaa.gov/data/geostationary-ir-channel-brightness-temperature-gridsat-b1/access/';
const cache=new Map(),packs=new Map();
let now,id,mode,pause,zoom=false,allow=false,borders,task,key;
function cancel(){
 clearTimeout(task?.delay);task?.controller.abort();task=null;key=null;
}
async function request(url,signal,range){
 const r=await fetch(url,{signal,headers:range?{Range:'bytes='+range}:{}});
 if(!r.ok||(range&&r.status!==206))throw Error('Archive response');
 return r;
}
// NOAA GridSat-B1 v02r01 stores irwin_cdr as a single deflated little-endian
// int16 array. Read only its index and chunk. Reject unfamiliar layouts.
async function infrared(url,signal){
 const header=await (await request(url,signal,'0-159999')).arrayBuffer();
 const str=new TextDecoder('iso-8859-1').decode(header),view=new DataView(header);
 const addr=i=>Number(view.getBigUint64(i,true)),u32=i=>view.getUint32(i,true);
 const link=str.indexOf('\x09irwin_cdr'),obj=addr(link+10);
 const layout=str.indexOf('\x03\x02\x04',obj),tree=addr(layout+3);
 if(link<0||str.slice(obj,obj+4)!=='OHDR'||layout<obj||layout>obj+512||
    u32(layout+11)!==1||u32(layout+15)!==2000||u32(layout+19)!==5143||u32(layout+23)!==2||
    str.slice(tree,tree+8)!=='TREE\x01\x00\x01\x00'||u32(tree+28)!==0)throw Error('Unsupported layout');
 const start=addr(tree+64),len=u32(tree+24);
 if(!len||len>16000000||start+len>addr(28))throw Error('Invalid range');
 const chunk=await request(url,signal,start+'-'+(start+len-1));
 const data=await new Response(chunk.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
 if(data.byteLength!==2000*5143*2)throw Error('Wrong shape');
 const v=new DataView(data),pixels=new ImageData(572,372);
 for(let y=0;y<372;y++)for(let x=0;x<572;x++){
  const n=v.getInt16(((1814-y)*5143+x+1286)*2,true),i=(y*572+x)*4;
  const c=n<-10000?0:Math.max(10,255-(n-500)*.024);
  pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=c;pixels.data[i+3]=255;
 }
 return createImageBitmap(pixels);
}
function paint(img,sat){
 g.fillStyle='#102737';g.fillRect(0,0,880,650);
 const local=sat&&zoom;
 if(local)g.drawImage(img,10.015/.07,8.015/.07,16/.07,10/.07,0,0,880,650);
 else g.drawImage(img,0,0,880,650);
 const pixels=g.getImageData(0,0,880,650).data;
 let missing=0,echo=false;
 for(let i=0;i<pixels.length;i+=16){
  if(pixels[i]<6&&pixels[i+1]<6&&pixels[i+2]<6)missing++;
  if(pixels[i+1]>90||pixels[i+2]>100)echo=true;
 }
 const xy=(x,y)=>sat&&!local?[(x+90.015)/40.04*880,(57.015-y)/26.04*650]:[(x+80)*55,(49-y)*65];
 g.beginPath();
 for(const ring of borders){
  ring.forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](...xy(x,y)));g.closePath();
 }
 g.strokeStyle='#041b2cba';g.lineWidth=3;g.stroke();
 g.strokeStyle=sat?'#8aeaff':'#eef7ff';g.lineWidth=1.25;g.stroke();
 g.font='bold 23px system-ui';g.lineWidth=5;g.lineJoin='round';g.strokeStyle='#071925';
 for(const [name,x,y,dx,dy] of [['Pease',-70.82,43.08,12,-5],['Boston',-71.01,42.36,12,24],['NYC',-74,40.71,-61,21],['Bangor',-68.83,44.81,10,-12],['Burlington',-73.15,44.47,-133,-7]]){
  const [a,b]=xy(x,y);
  g.fillStyle=name==='Pease'?'#ffd56a':'#fff';
  g.beginPath();g.arc(a,b,5,0,2*Math.PI);g.stroke();g.fill();
  g.strokeText(name,a+dx,b+dy);g.fillText(name,a+dx,b+dy);
 }
 el('Note').textContent=sat?(missing>1430?'Partial coverage. Black areas have no data. ':'')+'Three-hour composites. Brighter areas are colder. Black bands can indicate missing scans.':(echo?'':'No echoes or no coverage in this frame. ')+'Radar coverage varies. Blank areas can also indicate missing scans.';
}
let displayed, ahead;
function remember(k,img){
 if(cache.has(k)){if(img!==cache.get(k))img.close();return cache.get(k)}
 if(cache.size>=24){const first=cache.keys().next().value;cache.get(first).close();cache.delete(first)}
 cache.set(k,img);return img;
}
// Decode only the next local IR composite or hourly radar image. Never
// prefetch the optional large NOAA files. A foreground request can reuse this job.
function preload(t,sat){
 const at=t+(sat?3:1)*hr, k=mode+at, iso=new Date(at).toISOString();
 if(cache.has(k)||ahead?.key===k)return;
 ahead?.controller.abort();ahead=null;
 const saved=sat&&packs.get(id)?.[iso.slice(0,13).replace(/[-T]/g,'.')];
 if(sat&&!saved)return;
 const controller=new AbortController(),url=sat?'data:image/webp;base64,'+saved:radar+iso.slice(0,16)+'Z';
 const job=ahead={key:k,controller};
 const timeout=setTimeout(()=>controller.abort(),15000);
 job.ready=request(url,controller.signal).then(r=>r.blob()).then(createImageBitmap.bind(window))
   .then(img=>{if(controller.signal.aborted){img.close();return}return remember(k,img)})
   .catch(()=>null).finally(()=>{clearTimeout(timeout);if(ahead===job)ahead=null});
}
function draw(){
 const available=now>=Date.UTC(1995,0,1);
 if(!available)mode='sat';
 const sat=mode==='sat',step=sat?3*hr:hr/12,t=Math.floor(now/step)*step;
 const iso=new Date(t).toISOString(),stamp=iso.slice(0,13).replace(/[-T]/g,'.');
 el('Hint').textContent=available?'· New England':'· Satellite only';
 el('Rad').disabled=!available;el('Zoom').hidden=!sat;
 el('Rad').setAttribute('aria-pressed',!sat);el('Sat').setAttribute('aria-pressed',sat);
 const next=mode+t;
 if(!box.open||!now||next===key)return;
 cancel();key=next;
 const url=sat?noaa+stamp.slice(0,4)+'/GRIDSAT-B1.'+stamp+'.v02r01.nc':radar+iso.slice(0,16)+'Z';
 const present=img=>{
  paint(img,sat);
  displayed=next;
  el('Date').textContent=fmt.format(t);
  el('UTC').textContent=iso.slice(0,10)+' · '+iso.slice(11,16)+' UTC';
  el('Source').textContent=sat?'NOAA GridSat-B1 ↗':'Iowa State IEM · radar image ↗';
  el('Source').href=sat?'https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ncdc%3AC00829':url;
  el('Key').innerHTML=sat?'Warmer <i class="imIR"></i> Colder · 11 µm':'Weak <i class="imEcho"></i> Strong · reflectivity';
  el('Wait').textContent='';
  preload(t,sat);
 };
 el('Load').hidden=true;
 el('Wait').textContent=displayed?'':'Loading frame…';
 if(cache.has(next)){present(cache.get(next));return}
 if(ahead&&ahead.key!==next)ahead.controller.abort();
 const job=task={controller:new AbortController()},signal=job.controller.signal;
 job.delay=setTimeout(async()=>{
  const timeout=setTimeout(()=>job.controller.abort(),60000);
  try{
   if(!borders)borders=await (await request(new URL('borders.json',root),signal)).json();
   if(sat&&id!=='custom'&&!packs.has(id)){
    const event=id;
    try{packs.set(event,await (await request(new URL('ir-'+event+'.json',root),signal)).json())}catch{if(signal.aborted)throw Error()}
   }
   if(task!==job)return;
   const saved=sat&&packs.get(id)?.[stamp];
   if(sat&&!saved&&!allow){
    pause();el('Wait').textContent=displayed?'Previous image · satellite download required':'Request a satellite frame';
    el('Note').textContent='NOAA downloads can use 5–12 MB per three-hour frame. Playback waits for each new image. Archive gaps are possible.';
    el('Load').textContent='Enable NOAA downloads for this replay';el('Load').hidden=false;return;
   }
   const ready=ahead?.key===next?await ahead.ready:cache.get(next);
   if(task!==job)return;
   if(ready){present(ready);return}
   const img=sat&&!saved?await infrared(url,signal):await createImageBitmap(await (await request(saved?'data:image/webp;base64,'+saved:url,signal)).blob());
   if(task!==job){img.close();return}
   present(remember(next,img));
  }catch{
   if(task!==job)return;
   el('Wait').textContent=displayed?'Frame unavailable · holding previous image':'Frame unavailable';
   el('Note').textContent='The archive may have a gap or the request failed. Try another hour or layer.';
   el('Load').textContent='Retry frame';el('Load').hidden=false;
  }finally{clearTimeout(timeout);if(task===job)task=null}
 },125);
}
box.ontoggle=()=>{if(box.open){pause();draw()}else {cancel();ahead?.controller.abort();ahead=null}};
el('Zoom').onclick=()=>{
 zoom=!zoom;el('Zoom').textContent=zoom?'Show wider Atlantic':'Zoom to New England';
 if(displayed===key&&cache.has(key))paint(cache.get(key),true);
};
el('Load').onclick=()=>{if(el('Load').textContent.startsWith('Enable'))allow=true;cancel();draw()};
for(const m of ['Sat','Rad'])el(m).onclick=()=>{pause();mode=m.toLowerCase();draw()};
window.StormImages={start(e,stop){
 cancel();ahead?.controller.abort();ahead=null;displayed=null;g.clearRect(0,0,880,650);
 for(const k of ['Date','UTC','Note','Key','Source','Wait'])el(k).textContent='';
 el('Load').hidden=true;box.open=false;id=e.onDemand?'custom':e.id;pause=stop;allow=false;now=0;mode='rad';
},tick(t){now=t;draw()},get waiting(){return !!task}};
})();
