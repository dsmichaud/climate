// Read the small, independently built comparison only when the user opens it.
(()=>{
  'use strict';
  const labels={hi:'High',lo:'Low',p:'Precip',snow:'Snow'};
  const amount=(k,x)=>x==='T'?'Trace':!Number.isFinite(x)?'—':k==='p'||k==='snow'?x.toFixed(k==='p'?2:1)+' in':x+'°F';
  const hourlyBase=a=>!a.hasCLI&&!a.days.some(d=>['hi','lo'].some(k=>Number.isFinite(d.values[k][0])))?1:0;
  function rows(a,mode){
    const data=[],hours=mode==='hours',records=['records','alternate'].includes(mode);
    const base=hours?hourlyBase(a):0;
    for(const d of a.days){
      if(a.hasCLI&&(!d.product||d.early)){
        data.push({d,k:'',status:d.early?'Before cutoff':'No report',gap:true});
        continue;
      }
      for(const k in labels){
        if(hours&&!['hi','lo'].includes(k))continue;
        const add=(status,left,right,gap=false)=>data.push({d,k,status,left,right,gap});
        const fmt=x=>amount(k,x);
        if(records){
          const [x,ys,v,vs]=d.records[k];
          const [y,zs]=mode==='alternate'?d.alternate[k]:[v,vs];
          const printable=(val,ys)=>fmt(val)+(ys.length&&Number.isFinite(val)&&(!['snow','p'].includes(k)||val>0)?' · '+ys.join(', '):'');
          const gap=!Number.isFinite(x)||!ys.length||!Number.isFinite(y)||!zs.length||
            (['snow','p'].includes(k)&&x<=0);
          const status=gap?'Excluded':x!==y?'Value differs':ys.some(yr=>zs.includes(yr))?'Match':'Year differs';
          add(status,printable(x,ys),printable(y,zs),gap);
        }else if(hours){
          const pair=d.hours?.[k==='hi'?0:1];
          const x=d.values[k][base];
          if(!pair||pair[0]===pair[1]||!Number.isFinite(x))continue;
          add(pair[0]===x?'Civil only':pair[1]===x?'Standard only':'Neither',fmt(x),pair.map(fmt).join(' / '));
        }else{
          const x=d.values[k][0],y=mode==='iem'?d.values[k].at(-1):d.values[k][1];
          const gap=!Number.isFinite(x)||!Number.isFinite(y);
          add(gap?'Excluded':x===y?'Match':'Value differs',fmt(x),fmt(y),gap);
        }
      }
    }
    return data;
  }
  function show(host,a,route,range){
    const cli=a.hasCLI,primary=cli?'NWS':'NOAA',names={area:a.area,acis:'ACIS '+a.id,ghcn:'NOAA',iem:'IEM'};
    const noNOAA=hourlyBase(a);
    const modes=cli?{records:'Records · longest available',...(a.compare?{alternate:'Records · '+names[a.compare]}:{}),
      ghcn:'Daily · NWS vs NOAA',iem:'Daily · NWS vs IEM'}:{iem:'Daily · NOAA vs IEM'};
    modes.hours='Hourly · day boundary';
    const node=(parent,tag,text)=>{
      const el=document.createElement(tag);
      if(text!=null)el.textContent=text;
      parent.append(el);return el;
    };
    const counts=a.days.filter(d=>d.product&&!d.early).length,early=a.days.filter(d=>d.early).length;
    host.replaceChildren();
    node(host,'p',a.id+' · '+a.year+' · '+(cli?counts+' of '+a.days.length+' reports used. '+early+' issued before the standard day ended. '+(a.days.length-counts-early)+' missing. '+(a.status==='cached'?'Using saved reports. ':''):
      (a.status==='offline'?'NWS archive unavailable. ':'No matching NWS daily reports returned. ')+(noNOAA?'NOAA daily temperatures unavailable. The hourly check uses IEM. ':'Airport files only. '))+
      'Independent of the graph period and source. Comparisons do not certify official records.');
    const guide=node(host,'p');
    guide.textContent=cli?'Choose Records to check the historical extreme printed in a bulletin, or Daily to check the weather observed that day. A difference flags a date for review. Open NWS for the original text.':'Choose a day to see the observations. Different observation times and missing data can change the numbers.';
    const controls=node(host,'div');controls.className='compareControls';
    function select(label,choices){
      const el=node(node(controls,'label',label),'select');
      for(const [value,text] of Object.entries(choices))el.add(new Option(text,value));
      return el;
    }
    const view=select('Compare',modes),field=select('Variable',{'':'All',...labels});
    if(noNOAA)view.value='hours';
    const note=node(host,'p'),summary=node(host,'div');summary.className='detailsTable';
    const filter=node(host,'div');filter.className='compareControls';
    const which=node(node(filter,'label','Show'),'select');
    const n=node(filter,'span');n.setAttribute('role','status');
    const list=node(host,'div');list.className='markerAudit';list.tabIndex=0;
    function table(parent,head){
      parent.replaceChildren();
      const t=node(parent,'table'),h=node(node(t,'thead'),'tr');
      for(const title of head)node(h,'th',title).scope='col';
      return node(t,'tbody');
    }
    function update(){
      const mode=view.value,hours=mode==='hours',records=['records','alternate'].includes(mode);
      const data=rows(a,mode),usable=data.filter(r=>!r.gap);
      const keys=hours?['hi','lo']:Object.keys(labels);
      for(const option of field.options)option.disabled=!!option.value&&!keys.includes(option.value);
      if(field.selectedOptions[0].disabled)field.value='';
      note.textContent=hours?'Only days when shifting the hourly window changes a high or low are shown. Both midnight readings and at least 20 distinct hours per window are required during daylight time. Hourly samples can miss extremes. Agreement alone cannot establish the observing convention.':
        records?'Each published record is compared with earlier years, including the report year only when cited. A match needs the same value and at least one cited year in common. Unreported years, missing data and nonmeasurable published records are excluded. Warm lows and cold highs are outside this check.':
        'Observed daily readings in °F and inches. NOAA uses GHCN-Daily. IEM uses airport summaries. Missing readings and marked traces are excluded. Observation times and reporting precision can differ.';
      const head=hours?['Field','Civil only','Standard only','Neither']:['Field',...(records?['History']:[]),'Match','Value differs',...(records?['Year differs']:[]),'Checked'];
      const body=table(summary,head);
      for(const k of keys){
        const tr=node(body,'tr'),group=usable.filter(r=>r.k===k);
        node(tr,'th',labels[k]).scope='row';
        if(records)node(tr,'td',names[mode==='alternate'?a.compare:a.refs[k]]||'—');
        for(const status of head.slice(records?2:1))node(tr,'td',status==='Checked'?group.length:group.filter(r=>r.status===status).length);
      }
      which.replaceChildren();
      const filters=hours?{all:'All shifts',civil:'Civil only',standard:'Standard only',neither:'Neither'}:
        {diff:'Differences',gap:'Excluded or missing',match:'Matches',all:'All dates'};
      for(const [value,text] of Object.entries(filters))which.add(new Option(text,value));
      if(!hours&&!usable.some(r=>r.status!=='Match'))which.value=usable.length?'match':'gap';
      function render(){
        const filtered=data.filter(r=>(!field.value||!r.k||r.k===field.value)&&
          (hours?!r.gap&&(which.value==='all'||r.status.toLowerCase().startsWith(which.value)):
            which.value==='all'||(r.gap?'gap':r.status==='Match'?'match':'diff')===which.value));
        n.textContent=filtered.length+' rows';
        const body=table(list,['Day','Field','Result',hours&&noNOAA?'IEM':primary, hours?'Civil / standard':records?'History':mode==='iem'?'IEM':'NOAA']);
        for(const {d,k,left,right,status} of filtered){
          const tr=node(body,'tr'),td=node(tr,'td'),[y,m,day]=d.date.split('-').map(Number);
          const href=route('h/'+y+'/'+m+'/'+day,null,[Math.min(range.y0,y),Math.max(range.y1,y)]);
          node(td,'a',d.date.slice(5)).href=href;
          if(d.product){
            td.append(' ');const link=node(td,'a','NWS');
            link.href='https://mesonet.agron.iastate.edu/api/1/nwstext/'+encodeURIComponent(d.product);
            link.target='_blank';link.rel='noopener';link.title='Read '+d.date+' bulletin';
          }
          for(const v of [labels[k]||'All',status,left||'—',right||'—'])node(tr,'td',v);
        }
        list.scrollTop=0;
        if(!filtered.length)node(list,'p',hours?'No qualifying shifts for this selection.':'No rows for this selection.');
      }
      which.onchange=field.onchange=render;render();
    }
    view.onchange=update;update();
  }
  function mount(anchor,meta,route,range){
    if(!route)return;
    const box=document.createElement('details');
    box.id='annualAudit';box.className='card recordCheck';
    box.innerHTML='<summary>Check archive accuracy · advanced<small>Use this to investigate why two sources disagree over a year.</small></summary><div role="region" aria-label="Annual comparison"></div>';
    anchor.after(box);
    const host=box.lastElementChild;
    let loaded=false;
    box.ontoggle=async()=>{
      if(!box.open||loaded)return;
      loaded=true;host.textContent='Loading annual comparison…';
      try{
        const r=await fetch('./data/'+encodeURIComponent(meta.id)+'/report-audit.json.gz',{signal:AbortSignal.timeout(12000)});
        if(!r.ok)throw Error();
        const buf=await r.arrayBuffer(),blob=new Blob([buf]);
        const a=await (new Uint8Array(buf)[0]===31?new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))):new Response(blob)).json();
        if(a.version!==1||a.id!==meta.id||!a.days?.length)throw Error();
        show(host,a,route,range);
        box.querySelector('summary small').textContent=a.year+' · '+a.id+' · '+(a.hasCLI?'NWS daily reports and airport archives':'Airport archives only');
      }catch{
        loaded=false;host.textContent='Annual check unavailable. Close and reopen to retry. The graph and single-date check remain available.';
      }
    };
    if(new URLSearchParams(location.hash.split('?')[1]).has('audit'))box.open=true;
  }
  if(typeof module==='object'&&module.exports)module.exports={rows};
  else window.ReportAudit={mount};
})();
