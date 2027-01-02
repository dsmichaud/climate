'use strict';
// Satellite loops and bulletins of storms with saved pictures. Everything else the old replay page did is in Region, for any airport.
(async()=>{
const $=id=>document.getElementById(id),HOUR=36e5,LOOPS=['bob','blizzard96','ice98','march01','ice08','feb13'],q=new URLSearchParams(location.search),asked=q.get('event')||'bob';
const json=async f=>{const r=await fetch(f);if(!r.ok)throw Error(f);return r.json()},iso=t=>new Date(t).toISOString().slice(0,10);
const region=(from,to)=>{
 const [y,m,d]=from.split('-').map(Number),n=Math.max(1,Math.min(7,Math.round((Date.parse(to)-Date.parse(from))/864e5)+1)),id=/^[A-Z0-9]{4}$/i.test(q.get('station')||'')?q.get('station').toUpperCase():'KPSM';
 return '../#/'+id+'/1900-'+new Date().getFullYear()+'/region/'+y+'/'+m+'/'+d+(n>1?'/'+n:'')
};
try{
 const real=x=>/^\d{4}-\d\d-\d\d$/.test(x||'')&&Number.isFinite(Date.parse(x))&&iso(Date.parse(x))===x;
 if(asked==='custom'&&real(q.get('from')))return location.replace(region(q.get('from'),real(q.get('to'))?q.get('to'):q.get('from')));
 if(asked==='storm93')return location.replace('../storm1993/');
 const all=await json('events.json'),e=all.find(x=>x.id===asked)||all.find(x=>x.id==='bob');
 if(!LOOPS.includes(e.id))return location.replace(region(e.from,e.to));
 for(const id of LOOPS){const x=all.find(y=>y.id===id);$('picker').add(new Option(x.name+', '+x.from.slice(0,4),id))}
 $('picker').add(new Option('Superstorm of March 1993','storm93'));$('picker').value=e.id;
 $('picker').onchange=()=>{location.search='?event='+$('picker').value};
 const base=Date.parse(e.from),n=(Date.parse(e.to)-base)/HOUR+24,clock=$('clock');let timer;
 $('text').textContent=e.text;$('source').href=e.source;$('source').textContent=e.credit;$('region').href=region(e.from,e.to);
 clock.max=n;
 const stop=()=>{clearInterval(timer);timer=null;$('play').textContent='Play'};
 const draw=()=>{
  const t=base+Math.min(clock.value*HOUR,n*HOUR-6e4);
  $('stamp').textContent=new Date(t).toLocaleString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})+' ET';
  window.NwsReader?.tick(t);
  const url=new URL(location.href);url.search=new URLSearchParams({event:e.id,hour:clock.value});if(!timer)history.replaceState(null,'',url)
 };
 const move=i=>{clock.value=i;draw()};
 const play=()=>{if(timer)return stop();$('play').textContent='Pause';timer=setInterval(()=>{const i=+clock.value;if(i>=n&&!$('repeatPlay').checked)return stop();move(i>=n?0:Math.min(n,i+(window.StormImages?.stride(60)||1)))},+$('speed').value)};
 window.NwsReader?.start(e,stop);
 $('play').onclick=play;$('speed').onchange=()=>{if(timer){stop();play()}};$('back').onclick=()=>{stop();move(+clock.value-1)};$('next').onclick=()=>{stop();move(+clock.value+1)};clock.oninput=()=>{stop();draw()};
 const mark=e.marks[e.focus]?.[0],first=mark?(Date.parse(mark.slice(0,10))-base)/HOUR+ +mark.slice(11):0,hour=q.get('hour');
 $('view').hidden=false;document.querySelector('#stormImages details').open=true;document.getElementById('imSat')?.click();
 move(/^\d+$/.test(hour||'')&&+hour<=n?+hour:first)
}catch(err){console.error(err);$('status').textContent='The storm could not be loaded. Reload the page to try again.'}
})();
