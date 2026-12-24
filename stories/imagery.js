(()=>{
'use strict';
const host=document.getElementById('stormImages');
if(!host)return;
const root=new URL('.',document.currentScript.src);
host.innerHTML=`<details><summary>Radar &amp; satellite <span id="imHint"></span></summary>
<div class="imBody"><div class="imBar"><button id="imRad">Radar</button><button id="imSat">Infrared</button><button id="imEnhanced">Enhanced IR</button><strong id="imDate"></strong></div>
<div class="imMap"><canvas width="880" height="650" aria-label="Historical New England weather imagery"></canvas><div id="imWait" role="status"></div></div>
<div id="imKey"></div><div class="imOptions"><button id="imZoom">Zoom to New England</button><select id="imCadence" aria-label="Satellite playback interval"><option value="frame">3 h · Each image</option><option value="all">All time steps</option></select></div><small id="imBuffer"></small><p id="imNote"></p><div class="imAction"><button id="imLoad" hidden></button></div>
<div class="imBar"><a id="imSource" target="_blank" rel="noopener"></a><small id="imUTC"></small></div></div></details>`;
const el=id=>host.querySelector('#im'+id),box=host.querySelector('details'),canvas=host.querySelector('canvas'),g=canvas.getContext('2d');
const hr=3600000,fmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
const radar='https://mesonet.agron.iastate.edu/cgi-bin/wms/nexrad/n0r-t.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=nexrad-n0r-wmst&STYLES=&FORMAT=image/png&TRANSPARENT=TRUE&SRS=EPSG:4326&BBOX=-80,39,-64,49&WIDTH=800&HEIGHT=650&TIME=';
const noaa='https://www.ncei.noaa.gov/data/geostationary-ir-channel-brightness-temperature-gridsat-b1/access/';
let now,id,mode,zoom=false,allow=false,borders;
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
 el('Note').textContent=sat?(missing>1430?'Partial coverage. Black areas have no data. ':'')+(color?'Colors enhance relative IR brightness. Yellow, red and white indicate colder cloud tops. Black bands may be missing scans.':'Three-hour composites. Brighter areas are colder. Black bands can indicate missing scans.'):(echo?'':'No echoes or no coverage in this frame. ')+'Radar coverage varies. Blank areas can also indicate missing scans.';
}
// The saved WebPs are contrast-stretched IR, not calibrated temperatures.
// Apply the palette to brightness only. Very dark missing pixels stay black.
const ramp=[[0,0,0,0],[10,22,24,29],[94,125,134,148],[120,40,91,151],[142,44,196,237],
 [161,59,212,139],[181,255,240,72],[200,254,122,28],[220,207,33,61],[238,179,63,188],[255,255,255,255]];
const palette=Array.from({length:256},(_,v)=>{
 if(v<7)return [0,0,0];
 const j=ramp.findIndex(r=>r[0]>=v),a=ramp[j-1],b=ramp[j];
 return [1,2,3].map(i=>Math.round(a[i]+(b[i]-a[i])*(v-a[0])/(b[0]-a[0])));
});
const scratch=document.createElement('canvas');
scratch.width=572;scratch.height=372;
const ctx=scratch.getContext('2d',{willReadFrequently:true});
const output=ctx.createImageData(572,372);
function luminance(bitmap){
 try{
  if(bitmap.width!==572||bitmap.height!==372)throw Error('Unexpected IR dimensions');
  ctx.drawImage(bitmap,0,0);
  const pixels=ctx.getImageData(0,0,572,372).data,gray=new Uint8Array(572*372);
  for(let i=0;i<gray.length;i++)gray[i]=pixels[i*4];
  return gray;
 }finally{bitmap.close()}
}
function raster(gray){
 const pixels=output.data;
 for(let i=0,j=0;i<gray.length;i++,j+=4){
  const v=gray[i],rgb=palette[v];
  pixels[j]=color?rgb[0]:v;pixels[j+1]=color?rgb[1]:v;pixels[j+2]=color?rgb[2]:v;pixels[j+3]=255;
 }
 ctx.putImageData(output,0,0);
 return scratch;
}
const stamp=t=>new Date(t).toISOString().slice(0,13).replace(/[-T]/g,'.');
const stampTime=s=>Date.parse(s.slice(0,10).replaceAll('.','-')+'T'+s.slice(11)+':00:00Z');
const packNames=new Set(['bob','storm93','blizzard96','ice98','march01','ice08','feb13']);
const satellite=new Map(),radars=new Map(),jobs=new Map();
let session=0,controller,pack,packPromise,queue=[],decoders=0,displayed,wanted,ready=0,total=0,color=false;
let borderPromise;
function geography(){
 if(!borderPromise)borderPromise=request(new URL('borders.json',root)).then(r=>r.json()).then(b=>borders=b)
   .catch(e=>{borderPromise=null;throw e});
 return borderPromise;
}
function status(){
 el('Buffer').textContent=mode!=='sat'||!total?'':ready+' / '+total+' saved frames ready';
}
function clear(){
 pendingIR=null;session++;controller?.abort();controller=new AbortController();
 for(const img of radars.values())img.close();
 for(const job of jobs.values())job.abort();
 jobs.clear();satellite.clear();radars.clear();pack=packPromise=displayed=wanted=null;
 ready=total=decoders=0;queue=[];
}
function prepare(){
 if(!packNames.has(id))return Promise.resolve();
 if(packPromise)return packPromise;
 const token=session;
 packPromise=request(new URL('ir-'+id+'.json',root),controller.signal).then(r=>r.json()).then(data=>{
  if(token!==session)return;
  pack=data;queue=Object.keys(data).map(stampTime).filter(Number.isFinite);
  total=queue.length;status();pump();
 }).catch(()=>{if(token===session){packPromise=null;throw Error('IR archive unavailable')}});
 return packPromise;
}
// Decode the full event in the background. Store just one byte per IR pixel.
// A seek changes the queue order, never invalidating a frame already decoded.
function pump(){
 if(!queue.length)return;
 const token=session,at=now||queue[0];
 queue.sort((a,b)=>((a-at+40*24*hr)%(40*24*hr))-((b-at+40*24*hr)%(40*24*hr)));
 const k=queue.indexOf(wanted?.t);
 if(k>0)queue.unshift(...queue.splice(k,1));
 while(decoders<3&&queue.length){
  const t=queue.shift();decoders++;
  decode(t,pack[stamp(t)],token);
 }
}
async function decode(t,src,token){
 try{
  const bytes=Uint8Array.from(atob(src),c=>c.charCodeAt(0));
  const img=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));
  if(token!==session){img.close();return}
  satellite.set(t,luminance(img));ready++;
  if(wanted?.sat&&wanted.t===t)show(wanted);
 }catch{
  if(token===session){delete pack[stamp(t)];if(wanted?.sat&&wanted.t===t)failed(wanted)}
 }finally{if(token===session){decoders--;status();pump()}}
}
function failed(frame){
 if(wanted!==frame||!box.open)return;
 el('Wait').textContent=displayed?'Frame unavailable · holding previous image':'Frame unavailable';
 el('Note').textContent='The archive may have a gap. The time label follows the image actually displayed.';
 el('Load').textContent='Retry frame';el('Load').hidden=false;
}
function make(t,sat){
 const iso=new Date(t).toISOString();
 return {t,sat,iso,key:(sat?'sat':'rad')+t,url:sat?noaa+iso.slice(0,4)+'/GRIDSAT-B1.'+stamp(t)+'.v02r01.nc':radar+iso.slice(0,16)+'Z'};
}
function show(frame){
 if(!box.open||frame!==wanted||!borders)return;
 const {sat,t,iso,url}=frame,img=(sat?satellite:radars).get(t);
 if(!img)return;
 paint(sat?raster(img):img,sat);
 displayed=frame;
 el('Date').textContent=fmt.format(t);
 el('UTC').textContent=iso.slice(0,10)+' · '+iso.slice(11,16)+' UTC';
 el('Source').textContent=sat?'NOAA GridSat-B1 ↗':'Iowa State IEM · radar image ↗';
 el('Source').href=sat?'https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ncdc%3AC00829':url;
 el('Key').innerHTML=sat?'Warmer <i class="'+(color?'imColor':'imIR')+'"></i> Colder · 11 µm':'Weak <i class="imEcho"></i> Strong · reflectivity';
 el('Wait').textContent='';el('Load').hidden=true;
}
let pendingIR;
async function remote(frame){
 const {sat,t,url,key}=frame,token=session;
 if(jobs.has(key)||(sat?satellite:radars).has(t))return;
 // Coalesce scrubbing on uncached storms to the latest request.
 if(sat&&[...jobs.keys()].filter(k=>k.startsWith('sat')).length>=2){
  if(wanted?.key===key)pendingIR=frame;
  return;
 }
 const job=new AbortController();jobs.set(key,job);
 const timeout=setTimeout(()=>job.abort(),sat?60000:20000);
 try{
  const img=sat?await infrared(url,job.signal):await createImageBitmap(await (await request(url,job.signal)).blob());
  if(token!==session||job.signal.aborted){img.close();return}
  if(sat)satellite.set(t,luminance(img));
  else{
   if(radars.size>=18){const k=radars.keys().next().value;radars.get(k).close();radars.delete(k)}
   radars.set(t,img);
  }
  if(wanted?.key===key)show(wanted);
 }catch{if(token===session&&wanted?.key===key)failed(wanted)}
 finally{
  clearTimeout(timeout);
  if(jobs.get(key)===job)jobs.delete(key);
  if(sat&&token===session&&pendingIR){
   const next=pendingIR;pendingIR=null;
   if(wanted?.key===next.key)remote(next);
  }
 }
}
function controls(){
 const sat=mode==='sat',available=now>=Date.UTC(1995,0,1);
 el('Hint').textContent=available?'· New England':'· Satellite only';
 el('Rad').disabled=!available;
 for(const name of ['Zoom','Cadence'])el(name).hidden=!sat;
 el('Rad').setAttribute('aria-pressed',!sat);el('Sat').setAttribute('aria-pressed',sat&&!color);
 el('Enhanced').setAttribute('aria-pressed',sat&&color);status();
}
async function draw(force=false){
 if(!now)return;
 if(now<Date.UTC(1995,0,1))mode='sat';
 const sat=mode==='sat',step=sat?3*hr:hr/12,frame=make(Math.floor(now/step)*step,sat);
 controls();
 if(!box.open||(!force&&frame.key===wanted?.key))return;
 wanted=frame;el('Load').hidden=true;
 el('Wait').textContent=displayed?'':'Loading imagery…';
 try{
  if(!borders)await geography();
  if(wanted!==frame)return;
  if(sat&&!pack&&packNames.has(id))await prepare();
  if(wanted!==frame)return;
  if((sat?satellite:radars).has(frame.t))show(frame);
  else if(sat&&pack?.[stamp(frame.t)])pump();
  else if(sat&&!allow){
   el('Wait').textContent=displayed?'Outside saved frames · holding previous image':'Satellite download required';
   el('Note').textContent='NOAA downloads use about 5–12 MB per three-hour image. Playback continues through gaps. Enable to fetch the current image and one ahead.';
   el('Load').textContent='Enable NOAA downloads for this replay';el('Load').hidden=false;return;
  }else remote(frame);
  if(!sat){
   for(const [k,job] of jobs)if(k.startsWith('rad')&&Math.abs(+k.slice(3)-frame.t)>4*hr)job.abort();
   for(const delta of [1,2,3])remote(make(frame.t+delta*hr,false));
  }else if(allow&&!pack?.[stamp(frame.t+step)]&&jobs.size<2)remote(make(frame.t+step,true));
 }catch{failed(frame)}
}
box.ontoggle=()=>{
 if(box.open){draw(true)}
 else{wanted=null;for(const job of jobs.values())job.abort()}
};
el('Zoom').onclick=()=>{
 zoom=!zoom;el('Zoom').textContent=zoom?'Show wider Atlantic':'Zoom to New England';draw(true);
};
el('Load').onclick=()=>{if(el('Load').textContent.startsWith('Enable'))allow=true;draw(true)};
for(const m of ['Sat','Rad','Enhanced'])el(m).onclick=()=>{
 mode=m==='Rad'?'rad':'sat';color=m==='Enhanced';draw(true);
};
window.StormImages={start(e){
 clear();box.open=false;id=e.onDemand?'custom':e.id;allow=false;now=0;mode='rad';
 g.clearRect(0,0,880,650);
 for(const k of ['Date','UTC','Note','Key','Source','Wait','Buffer'])el(k).textContent='';
 el('Load').hidden=true;
 if(packNames.has(id))prepare().catch(()=>{});
},tick(t){now=t;draw()},
 stride(unit){return box.open&&mode==='sat'&&el('Cadence').value==='frame'?180/unit:1}
};
})();
