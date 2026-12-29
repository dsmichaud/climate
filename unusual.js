// "How unusual is this?" Plain answers counted from the daily record: rank, how often, the last time and the longest wait.
// Uses the same series as history-ranks.js, so the two never disagree. These are counts of observed days, not return periods.
(()=>{
  'use strict';
  const H=typeof module==='object'&&module.exports?require('./history-ranks.js'):window.HistoryRanks;
  const {date,parts,span,aggregate}=H;
  const finite=Number.isFinite;
  const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const ord=n=>n+(['th','st','nd','rd'][(n%100-20)%10]||['th','st','nd','rd'][n%100]||'th');
  // One entry per kind of extreme. `min` keeps trivial rain and snow amounts out.
  const DAY=[
    {k:'hi',dir:1,sup:'Warmest',on:'',day:'Highest temperature',month:m=>`Warmest ${m} day`,odd:'warm day',cmp:'or warmer',what:'high'},
    {k:'lo',dir:-1,sup:'Coldest',on:'',day:'Lowest temperature',month:m=>`Coldest ${m} temperature`,odd:'cold night',cmp:'or colder',what:'low'},
    {k:'hi',dir:-1,sup:'Coldest',on:'high for ',day:'Coldest high',month:m=>`Coldest ${m} high`,odd:'cold day',cmp:'or colder',what:'high'},
    {k:'lo',dir:1,sup:'Warmest',on:'low for ',day:'Warmest low',month:m=>`Warmest ${m} low`,odd:'mild night',cmp:'or warmer',what:'low'},
    {k:'p',dir:1,sup:'Wettest',on:'',day:'Wettest day',month:m=>`Wettest ${m} day`,odd:'wet day',cmp:'or more',what:'precipitation',min:.25},
    {k:'snow',dir:1,sup:'Snowiest',on:'',day:'Snowiest day',month:m=>`Snowiest ${m} day`,odd:'snowy day',cmp:'or more',what:'snowfall',min:1}
  ];
  const PERIOD=[
    {k:'mean',dir:1,sup:'Warmest',cmp:'warm'},{k:'mean',dir:-1,sup:'Coldest',cmp:'cold'},
    {k:'p',dir:1,sup:'Wettest',cmp:'wet'},{k:'p',dir:-1,sup:'Driest',cmp:'dry'},{k:'snow',dir:1,sup:'Snowiest',cmp:'snowy',min:1}
  ];
  const dayValue=(k,v)=>!finite(v)?NaN:k==='hi'||k==='lo'?Math.round(v):v;
  const atLeast=(c,a,b)=>c.dir>0?a>=b-1e-7:a<=b+1e-7;
  const beyond=(c,a,b)=>c.dir>0?a>b+1e-7:a<b-1e-7;
  const place=(rank,sup)=>rank===1?sup:ord(rank)+'-'+sup.toLowerCase();

  /** One day against every other day in the record, up to `limit`. Returns the lead finding and the evidence for it. */
  /* `partial` is a day still under way, which can only have reached a warm high, a cold low or a total so far. */
  function day(fields,t,current,limit,partial=false){
    const [y,m,d]=parts(t),out=[];
    for(const c of DAY){
      const f=fields[c.k],v=dayValue(c.k,current[c.k]);
      if(!f||!finite(v)||c.min&&v<c.min||partial&&(c.k==='hi'&&c.dir<0||c.k==='lo'&&c.dir>0))continue;
      const last=Math.min(limit,f.base+f.data.length-1),first=parts(f.base)[0],end=parts(last)[0];
      const read=x=>x===t||x<f.base||x>last?NaN:dayValue(c.k,f.data[x-f.base]);
      // rarity among days within a week of this date, in every year
      let near=0,nearHits=0,same=0,sameBeyond=0,sameTies=0;
      for(let q=first;q<=end;q++)for(let o=-7;o<=7;o++){
        const v2=read(date(q,m,d)+o);
        if(!finite(v2))continue;
        near++;if(atLeast(c,v2,v))nearHits++;
        if(!o&&parts(date(q,m,d))[1]===m){same++;if(beyond(c,v2,v))sameBeyond++;else if(atLeast(c,v2,v))sameTies++;}
      }
      if(same<9||near<150)continue;
      let ever=null,month=null,on=null;          // best other value for all days, this month and this date
      const hits=[{t,v}],cover=new Map();
      for(let i=0;f.base+i<=last;i++){
        const x=f.base+i,v2=read(x);
        if(!finite(v2))continue;
        const p=parts(x),pick=b=>!b||beyond(c,v2,b.v)||!beyond(c,b.v,v2)&&x>b.t?{t:x,v:v2}:b;
        ever=pick(ever);
        if(p[1]!==m)continue;
        month=pick(month);if(p[2]===d)on=pick(on);
        cover.set(p[0],(cover.get(p[0])||0)+1);
        if(atLeast(c,v2,v))hits.push({t:x,v:v2});
      }
      hits.sort((a,b)=>a.t-b.t);
      const better=b=>!b||!beyond(c,b.v,v),scope=(nearHits+1)/(near+1)>.1?'':better(ever)?'ever':better(month)?'month':better(on)?'date':'';
      const best={ever,month,date:on}[scope]||null;
      const hitYears=[...new Set(hits.map(h=>parts(h.t)[0]))];
      const full=[...cover].filter(([,n])=>n>=25).map(([q])=>q),years=[...new Set([...full,...hitYears])];
      let wait=null;
      for(let i=1;i<hitYears.length;i++){
        const a=hitYears[i-1],b=hitYears[i];
        if(!wait||b-a>wait.years)wait={years:b-a,from:a,to:b,gaps:Array.from({length:b-a-1},(_,j)=>a+1+j).filter(q=>!years.includes(q)).length};
      }
      out.push({c,v,t,scope,best,tie:!!best&&!beyond(c,v,best.v),dateRank:sameBeyond+1,dateTies:sameTies,dateYears:same+1,
        frac:(nearHits+1)/(near+1),hits,hitYears,years:years.length,first,on,
        before:hits.filter(h=>parts(h.t)[0]<y).at(-1)||null,after:hits.find(h=>parts(h.t)[0]>y)||null,later:end>y,
        sameYear:hits.filter(h=>parts(h.t)[0]===y).length,wait:hitYears.length>=3?wait:null});
    }
    if(!out.length)return null;
    const score=x=>x.frac-({ever:2,month:1}[x.scope]||0)-(x.scope==='date'?.1:0);
    out.sort((a,b)=>score(a)-score(b));
    const lead=out[0],when=MONTHS[m]+' '+d,part=(d<=10?'early ':d<=20?'mid-':'late ')+MONTHS[m];
    const title=x=>{
      const tied=t=>x.tie?'Ties the '+t[0].toLowerCase()+t.slice(1):t;
      if(x.scope==='ever')return tied(`${x.c.day} on record`);
      if(x.scope==='month')return tied(`${x.c.month(MONTHS[m])} on record`);
      if(x.scope==='date')return tied(`${x.c.sup} ${x.c.on}${when} on record`);
      return x.dateRank<=3&&x.frac<=.05?`${x.dateTies?'Tied for ':''}${place(x.dateRank,x.c.sup)} ${x.c.on}${when} in ${x.dateYears} years`:'';
    };
    let headline=title(lead),level=headline?'rare':'';
    if(!headline&&lead.frac<=.05){headline=`Unusually ${lead.c.odd.replace(/ (day|night)$/,'')} ${/night$/.test(lead.c.odd)?'night':'day'} for ${part}`;level='unusual';}
    if(!headline){headline=partial?'Nothing unusual so far today':`Nothing unusual for ${part}`;level='ordinary';}
    const also=level==='ordinary'?[]:out.slice(1).filter(x=>x.scope&&!(x.c.k===lead.c.k)).map(x=>({title:title(x),v:x.v,k:x.c.k}));
    return {kind:'day',level,headline,lead,also,month:MONTHS[m],year:y,all:out};
  }

  /** Whether the headline says that a record was broken, not tied. */
  const broken=r=>r?.kind==='day'&&r.level==='rare'&&!!r.lead.scope&&!r.lead.tie;

  /** Runs of days on one side of normal in the high/low series. `normal(t)` gives the normal daily mean. */
  function run(fields,end,days,read0,normal){
    const read=t=>{const hi=read0('hi',t),lo=read0('lo',t);return finite(hi)&&finite(lo)?(hi+lo)/2-normal(t):NaN};
    let best=null,start=end-days+1;
    for(let t=start;t<=end;){
      const s=Math.sign(read(t));
      if(!s){t++;if(!finite(s))continue;continue}
      let a=t,b=t;while(Math.sign(read(a-1))===s)a--;while(b<end&&Math.sign(read(b+1))===s)b++;
      if(!best||b-a>best.end-best.start)best={start:a,end:b,sign:s};
      t=b+1;
    }
    if(!best)return null;
    const n=best.end-best.start+1,base=Math.min(fields.hi?.base??Infinity,fields.lo?.base??Infinity);
    let prior=null,count=0;
    for(let t=best.start-1;t>=base;t--){
      if(Math.sign(read(t))===best.sign){count++;if(count>=n&&!(finite(read(t-1))&&Math.sign(read(t-1))===best.sign)){prior={start:t,end:t+count-1};break}}
      else count=0;
    }
    return {...best,days:n,prior,base,ongoing:best.end===end};
  }

  /** A month, year, season or 30-day window against the same dates in other years. */
  function period(fields,start,end,mode,current,limit,read0,normal){
    const [target]=parts(end),series=Object.values(fields);
    if(!series.length)return null;
    const first=parts(Math.min(...series.map(f=>f.base)))[0],last=parts(Math.max(...series.map(f=>f.base+f.data.length-1)))[0];
    const read=(k,t)=>{const f=fields[k];return f?.data[t-f.base]},rows=[];
    for(let y=first;y<=last;y++){
      if(y===target)continue;
      const b=span(start,end,mode,y-target);
      if(b&&b[1]<=limit)rows.push({y,span:b,x:aggregate(read,...b)});
    }
    const out=[];
    for(const c of PERIOD){
      const v=current[c.k];
      if(!finite(v)||c.min&&v<c.min)continue;
      const have=rows.filter(r=>finite(r.x[c.k])).map(r=>({y:r.y,span:r.span,v:r.x[c.k]}));
      if(have.length<9)continue;
      const more=have.filter(r=>beyond(c,r.v,v)).sort((a,b)=>c.dir*(b.v-a.v)),ties=have.filter(r=>Math.abs(r.v-v)<1e-7);
      const like=have.filter(r=>atLeast(c,r.v,v));
      const best=have.reduce((a,r)=>!a||beyond(c,r.v,a.v)||r.v===a.v&&r.y>a.y?r:a,null);
      out.push({c,v,rank:more.length+1,n:have.length+1,ties:ties.length,share:(like.length+1)/(have.length+1),more,best,
        before:like.filter(r=>r.y<target).at(-1)||null,first:Math.min(target,...have.map(r=>r.y))});
    }
    if(!out.length)return null;
    out.sort((a,b)=>a.share-b.share||PERIOD.indexOf(a.c)-PERIOD.indexOf(b.c));
    // A value shared by many years, such as no rain in a desert June, is not a distinction.
    const notable=x=>x.rank<=3&&x.ties<=2||x.share<=.1,lead=out[0];
    const streak=read0&&normal&&fields.hi&&fields.lo?run(fields,end,Math.round(end-start)+1,read0,normal):null;
    return {kind:'period',level:notable(lead)?lead.rank===1?'rare':'unusual':'ordinary',lead,year:target,
      also:notable(lead)?out.slice(1).filter(x=>x.c.k!==lead.c.k&&notable(x)):[],streak:streak&&streak.days>=10&&!(streak.prior&&streak.start-streak.prior.end<365)?streak:null,all:out};
  }
  /** Where one storm falls among storms of its type, in date order. Rank 1 is the most severe. */
  function storm(list,sel){
    const same=list.filter(e=>e.type===sel.type).sort((a,b)=>a.h0-b.h0),as=same.filter(e=>e===sel||e.rank<=sel.rank),i=as.indexOf(sel);
    return {before:as[i-1]||null,after:as[i+1]||null,as};
  }

  /** Normal daily mean: 1991-2020 where the record holds 20 of those years, else every year. */
  function normals({hi,lo},end){
    const read=(f,t)=>{const v=f.data[t-f.base];return finite(v)?v:NaN};
    const sums=(a,b)=>{const s=new Map(),years=new Set();
      for(let t=Math.max(hi.base,lo.base);t<=end;t++){const [y,m,d]=parts(t);if(y<a||y>b)continue;const v=(read(hi,t)+read(lo,t))/2;if(!finite(v))continue;
        const k=m*32+d,x=s.get(k)||[0,0];x[0]+=v;x[1]++;s.set(k,x);years.add(y);}
      return [s,years.size];};
    let basis=[1991,2020],[table,count]=sums(...basis);
    if(count<20){basis=null;[table]=sums(0,9999);}
    const known=new Map(),normal=t=>{const [,m,d]=parts(t),k=m*32+d;
      if(!known.has(k)){let a=0,n=0;for(let o=-7;o<=7;o++){const [,q,e]=parts(date(2000,m,d)+o),x=table.get(q*32+e);if(x){a+=x[0];n+=x[1];}}known.set(k,n?a/n:NaN);}
      return known.get(k);};
    return {normal,basis};
  }
  /* ---------- the news for one station: its most unusual recent facts, most striking first ----------
     Works from the published daily series alone, so the nightly build and the home page share it.
     Everything returned is plain data; newsText() puts it into words and units. */
  function news(book){
    const {fields}=book,hi=fields?.hi,lo=fields?.lo;
    if(!hi||!lo)return [];
    const read=(k,t)=>{const f=fields[k],v=f?.data[t-f.base];return finite(v)?v:NaN};
    const until=Date.parse(book.until)/864e5-1;
    let end=until;while(end>until-7&&!(finite(read('hi',end))&&finite(read('lo',end))))end--;
    if(!(finite(read('hi',end))&&finite(read('lo',end))))return [];
    const {normal,basis}=normals(fields,end),out=[],[year,month,dom]=parts(end);
    const windowOf=(type,start,mode,scores)=>{
      const cur=aggregate(read,start,end),r=period(fields,start,end,mode,cur,end,read,normal);
      if(!r)return;
      const x=r.lead,quiet=r.level==='ordinary';let sum=0,n=0;
      for(let t=start;t<=end;t++){const v=normal(t);if(finite(v)){sum+=v;n++;}}
      const f={type,start,end,level:r.level,k:x.c.k,dir:x.c.dir,v:x.v,rank:x.rank,n:x.n,ties:x.ties,mean:cur.mean,dep:finite(cur.mean)&&n?cur.mean-sum/n:null,basis,
        next:x.rank===1?x.best&&[x.best.y,x.best.v]:null,more:x.rank>1&&x.more.length<=3?x.more.map(q=>[q.y,q.v]):null,best:x.rank>1&&x.best?[x.best.y,x.best.v]:null,
        score:quiet?type==='days30'?1:0:x.rank===1?scores[0]:x.rank<=3?scores[1]-3*x.rank:scores[2]};
      if(type==='days30'&&r.streak)f.run={days:r.streak.days,sign:r.streak.sign,start:r.streak.start,end:r.streak.end,prior:r.streak.prior,since:r.streak.base};
      out.push(f);
    };
    windowOf('days30',end-29,'rolling',[100,80,62]);
    if(end-date(year,0,1)>=89)windowOf('year',date(year,0,1),'year',[75,60,0]);
    // Days in the last two weeks that beat every other year on their date
    for(let t=end-13;t<=end;t++){
      const [,m,d]=parts(t),first=parts(Math.min(hi.base,lo.base))[0];
      const top=DAY.some(c=>{const v=dayValue(c.k,read(c.k,t));if(!finite(v)||c.min&&v<c.min)return false;
        for(let y=first;y<=year;y++){const q=date(y,m,d);if(q===t||q>end||parts(q)[1]!==m)continue;const w=dayValue(c.k,read(c.k,q));if(finite(w)&&beyond(c,w,v))return false;}
        return true;});
      if(!top)continue;
      const r=day(fields,t,{hi:read('hi',t),lo:read('lo',t),p:read('p',t),snow:read('snow',t)},end);
      if(r?.level==='rare'&&r.lead.scope)out.push({type:'day',t,end,level:'rare',headline:r.headline,k:r.lead.c.k,v:r.lead.v,score:{ever:97,month:84,date:40}[r.lead.scope]-(end-t)});
    }
    return out.filter(f=>f.score).sort((a,b)=>b.score-a.score);
  }
  /** One finding in words: the label above it, the headline, a sentence of support and the page that shows it. */
  function newsText(f,fmt){
    const val=(k,v)=>k==='mean'?fmt.t(v,1):k==='p'?fmt.p(v):k==='snow'?fmt.snow(v):fmt.t(v),when=t=>{const [y,m,d]=parts(t);return `${MONTHS[m]} ${d}`};
    if(f.type==='day'){const [y,m,d]=parts(f.t);return {label:when(f.t),head:f.headline,text:val(f.k,f.v)+'.',path:`h/${y}/${m+1}/${d}`};}
    const c=PERIOD.find(c=>c.k===f.k&&c.dir===f.dir),year=parts(f.end)[0],month=f.type==='days30',label=month?'Last 30 days':`${year} so far`,path=month?'graphs':`h/${year}`;
    const dep=finite(f.dep)?`${fmt.diff(Math.abs(f.dep))} ${f.dep>=0?'above':'below'} ${f.basis?`the ${f.basis[0]}–${f.basis[1]} average`:'the station’s average'}`:'';
    const mean=finite(f.mean)?`Averaged ${val('mean',f.mean)}${dep?`, ${dep}`:''}.`:'';
    const run=f.run?`${f.run.days} days in a row ${f.run.sign>0?'above':'below'} normal`:'';
    if(f.level==='ordinary')return {label,head:run?run[0].toUpperCase()+run.slice(1):'Nothing unusual',text:mean,path};
    let head=(f.ties?'Tied for '+place(f.rank,c.sup).toLowerCase():place(f.rank,c.sup))+(f.rank===1?' on record':` in ${f.n} years`);
    const brief=head;
    if(run&&f.k==='mean'&&f.run.sign===f.dir)head+=`, and ${run}`;
    const word=f.dir>0?{mean:'warmer',p:'wetter',snow:'snowier'}[f.k]:{mean:'colder',p:'drier'}[f.k],list=f.more?.map(q=>q[0]);
    const text=[f.k==='mean'?mean:`Total ${val(f.k,f.v)}.`,
      f.rank===1&&f.next?`${f.ties?'Also reached in':f.next[0]>year?'Next is':'The old record was'} ${f.next[0]}, ${val(f.k,f.next[1])}.`:'',
      list?.length?`Only ${list.length>1?list.slice(0,-1).join(', ')+' and '+list.at(-1):list[0]} ${list.length>1?'were':'was'} ${word}.`:f.best?`The record is ${val(f.k,f.best[1])}, from ${f.best[0]}.`:''].filter(Boolean).join(' ');
    return {label,head,text,path,brief};
  }

  /* ---------- display ---------- */
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const box='<section class="unusual" data-unusual aria-live="polite"><p class="un-k">How unusual is this?</p><p class="un-wait">Checking the full record…</p></section>';
  const rowsHtml=rows=>rows.length?`<dl>${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`:'';
  const shortDate=t=>{const [y,m,d]=parts(t);return `${MONTHS[m].slice(0,3)} ${d}, ${y}`};
  const kit=(link,fmt)=>({
    day:(t,text)=>{const [y,m,d]=parts(t);return `<a href="${esc(link(`h/${y}/${m+1}/${d}`,y))}">${esc(text||shortDate(t))}</a>`},
    val:(k,v)=>k==='p'?fmt.p(v):k==='snow'?fmt.snow(v):fmt.t(v),fmt});
  const sourceNote=(f,limit)=>`${esc(f.name)}, ${parts(f.base)[0]}–${parts(Math.min(limit,f.base+f.data.length-1))[0]}`;

  function dayHtml(r,fields,limit,link,fmt){
    const u=kit(link,fmt),x=r.lead,c=x.c;
    if(r.level==='ordinary')return `<p class="un-k">How unusual is this?</p><h2>${esc(r.headline)}</h2>`;
    const rows=[],n=x.hits.length,share=x.years/x.hitYears.length;
    if(x.best)rows.push([x.tie?'Also reached':x.best.t>x.t?'Runner-up':'Old record',`${u.val(c.k,x.best.v)} on ${u.day(x.best.t)}`]);
    else if(x.on)rows.push(['Record for the date',`${u.val(c.k,x.on.v)} on ${u.day(x.on.t)}`]);
    rows.push([`${u.val(c.k,x.v)} ${c.cmp} in ${r.month}`,n===1?`Only this day in ${x.years} years`
      :`${n} days in ${x.years} years${x.sameYear>1?`, ${x.sameYear} of them in ${r.year}`:''}${share>=1.5?`. About one ${r.month} in ${Math.round(share)}`:''}`]);
    if(n>1){
      rows.push([`Before ${r.year}`,x.before?u.day(x.before.t):`Never, back to ${x.first}`]);
      if(x.later)rows.push([`After ${r.year}`,x.after?u.day(x.after.t):'Not since']);
      if(x.wait)rows.push(['Longest wait',`${x.wait.years} year${x.wait.years===1?'':'s'}, ${x.wait.from} to ${x.wait.to}${x.wait.gaps?` (${x.wait.gaps} ${r.month}${x.wait.gaps>1?'s':''} missing in between)`:''}`]);
    }
    for(const a of r.also)rows.push(['Also',`${esc(a.title)} (${u.val(a.k,a.v)})`]);
    const list=x.hits.slice().reverse(),shown=list.slice(0,60);
    return `<p class="un-k">How unusual is this?</p><h2>${esc(r.headline)}</h2>${rowsHtml(rows)}
      <details class="method"><summary>${n>1?`See the ${n} days`:'How this is counted'}</summary><div>${n>1?`<ul class="un-list">${shown.map(h=>`<li>${u.day(h.t)} <span>${u.val(c.k,h.v)}</span></li>`).join('')}</ul>`:''}
      ${n>60?`<p>Latest 60 of ${n}.</p>`:''}<p>Daily ${c.what} from ${sourceNote(fields[c.k],limit)}${c.k==='hi'||c.k==='lo'?', compared to the nearest °F':''}. “Unusual” means at most 1 day in 20 within a week of this date. Counts of past days, not odds for the future.</p></div></details>`;
  }
  function periodHtml(r,fields,limit,link,fmt,opt){
    const u=kit(link,fmt),x=r.lead,c=x.c,mean=c.k==='mean',val=(k,v)=>k==='mean'?fmt.t(v,1):u.val(k,v);
    const go=q=>`<a href="${esc(link(opt.path(q.span,q.y),q.y))}">${q.y}</a> (${val(c.k,q.v)})`;
    const title=(y)=>y.ties?'Tied for '+place(y.rank,y.c.sup).toLowerCase():place(y.rank,y.c.sup);
    const head=r.level==='ordinary'?`Nothing unusual about ${opt.these}`:`${title(x)} ${opt.noun}${x.rank===1?' on record':` in ${x.n} years`}`;
    const rows=[];
    if(r.level!=='ordinary'){
      if(opt.values)rows.push([mean?'Average':'Total',val(c.k,x.v)]);
      if(x.rank===1&&x.best)rows.push([x.ties?'Also reached':x.best.y>r.year?'Runner-up':'Old record',go(x.best)]);
      else if(x.more.length<=3)rows.push([mean?c.dir>0?'Only warmer':'Only colder':c.dir>0?c.k==='p'?'Only wetter':'Only snowier':'Only drier',x.more.map(go).join(', ')]);
      else {rows.push(['Record',go(x.best)]);if(x.before)rows.push([`Last as ${c.cmp}`,go(x.before)]);}
      for(const a of r.also)rows.push(['Also',`${title(a)} in ${a.n} years (${val(a.c.k,a.v)})`]);
    }
    if(r.streak){const s=r.streak,p=s.prior;
      rows.push([s.sign>0?'Warm run':'Cold run',`${s.days} days in a row ${s.sign>0?'above':'below'} normal${s.ongoing?'':`, from ${u.day(s.start)}`}. ${p?`Longest since ${u.day(p.start)} to ${u.day(p.end)}`:`Longest since the record began in ${parts(s.base)[0]}`}`]);}
    const f=mean?fields.hi:fields[c.k];
    return `<p class="un-k">${esc(opt.label||'How unusual is this?')}</p><h2>${esc(head)}</h2>${rowsHtml(rows)}${opt.extra||''}
      ${r.level==='ordinary'&&!r.streak?'':`<details class="method"><summary>How this is counted</summary><div><p>Same dates in every year with at least 90% of days, from ${sourceNote(f,limit)}. “Unusual” means in the top 3 or top 10% of years. A run is days in a row with a daily mean on one side of this page’s normals; missing days end it. Counts of past years, not odds for the future.</p></div></details>`}`;
  }
  /** Fill a box. `opt.mode` is day, month, year or rolling. */
  async function mount(host,R,meta,days,mode,opt){
    if(!host||!days.length)return null;
    const p=await H.prepare(R,meta,days,opt.loadedOnly,opt.precip,opt.until);
    if(!host.isConnected)return null;
    let html='',r=null;
    if(mode==='day'){
      r=day(p.fields,p.end,p.current,p.limit,opt.partial);
      if(r)html=dayHtml(r,p.fields,p.limit,opt.link,opt.fmt);
    }else{
      const g=R.grid,doy=new Map();
      const normal=t=>{const [,m,d]=parts(t),k=m*32+d;if(!doy.has(k))doy.set(k,opt.normal(m,d));return doy.get(k)};
      const read0=(k,t)=>{const v=p.read(k,t);if(finite(v))return v;const f=p.fields[k],x=f?.data[t-f.base];return t<=p.limit&&finite(x)?x:NaN};
      r=period(p.fields,p.start,p.end,mode,p.current,p.limit,read0,g&&opt.normal?normal:null);
      if(r)html=periodHtml(r,p.fields,p.limit,opt.link,opt.fmt,opt);
    }
    if(!r){host.hidden=true;return null}
    host.dataset.level=r.level;host.innerHTML=html;host.removeAttribute('aria-live');
    return r;
  }
  /* Findings for every archived station, written each night. A station missing from that file is worked out here from its own series. */
  let nightly=null;
  function headlines(){
    if(nightly&&Date.now()-nightly.at<600000)return nightly.data;
    const data=fetch('https://dsmichaud.github.io/climate/data/headlines.json',{signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(x=>x.stations||{}).catch(()=>({}));
    nightly={at:Date.now(),data};return data;
  }
  async function stationNews(id){
    const all=await headlines();
    if(all[id])return all[id];
    try{return news(await H.load(id))}catch{return []}
  }
  if(typeof module==='object'&&module.exports)module.exports={day,period,run,storm,normals,news,newsText,dayHtml,periodHtml,broken};
  else window.Unusual={mount,broken,box,storm,day,normals,news,newsText,headlines,stationNews};
})();
