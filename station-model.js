/* Compact North American surface station models. Pressure is reduced to sea level, winds use knots. */
(function(root){
  'use strict';
  const sym=root.StationSymbols||{codes:{},weather:{},sky:{}};
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const n=Number.isFinite;
  const pressure=x=>n(x)?String(Math.round(x*10)%1000).padStart(3,'0'):'';
  function wxChoice(wx){
    let backup=null;
    for(const code of (wx||'').split(/\s+/)){
      const v=sym.codes[code];
      if(v&&sym.weather[v])return {code,value:v};
      const sign=/^[+-]/.test(code)?code[0]:'';
      const tokens=sign?[code.slice(0,7),code.slice(0,5),code.slice(1,5),code.slice(0,3),code.slice(1,3)]:[code.slice(0,6),code.slice(0,4),code.slice(0,2)];
      for(const token of tokens)if(!backup&&sym.weather[sym.codes[token]])backup={code,value:sym.codes[token]};
    }
    return backup;
  }
  function glyph(g,x,y,w,h,cls){
    if(!g)return '';
    const [d,cx,cy,gw,gh]=g, sc=Math.min(w/gw,h/gh);
    return `<g class="${cls}" transform="translate(${x} ${y}) scale(${sc} ${-sc}) translate(${-cx} ${-cy})"><path d="${d}"/></g>`;
  }
  function wind(ob){
    if(!n(ob?.windKt))return '';
    if(ob.windKt===0)return '<circle class="sm-calm" r="10.2"/>';
    if(ob.variable)return '<text class="sm-vrb sm-number" text-anchor="end" x="-10" y="-18">VRB</text>';
    if(!n(ob.direction))return '';
    let s=Math.min(200,Math.round(ob.windKt/5)*5), y=-32, marks='';
    const top=s>=100?-41:-32; y=top;
    while(s>=50){marks+=`<path class="sm-flag" d="M0 ${y}l10 4l-10 4Z"/>`;y+=8;s-=50;}
    while(s>=10){marks+=`<path d="M0 ${y}l10 -4"/>`;y+=4.8;s-=10;}
    if(s>=5){if(y===top)y+=5;marks+=`<path d="M0 ${y}l5 -2"/>`;}
    return `<g class="sm-wind" transform="rotate(${ob.direction})"><path d="M0 -5V${top}"/>${marks}</g>`;
  }
  const tendencyShapes=['M0 5l5-5 5 2','M0 5l4-4h6','M0 5l10-5','M0 5h4l6-5','M0 3h10','M0 0l5 5 5-2','M0 0l4 4h6','M0 0l10 5','M0 0h4l6 5'];
  function tendency(ob){
    const t=ob?.tendency, shape=tendencyShapes[t?.code];
    if(!shape||!n(t.change))return '';
    return `<g class="sm-tendency" transform="translate(28 -1)"><path d="${shape}" fill="none" stroke="currentColor" stroke-width="1.4"/></g><text x="9" y="6" class="sm-number sm-delta" style="font-size:10px">${Math.round(Math.abs(t.change)*10)}</text>`;
  }
  function model(ob,id,convert=x=>x,home=false){
    const Wx=wxChoice(ob?.weather);
    const number=(v,x,y,align,c)=>n(v)?`<text class="sm-number ${c}" text-anchor="${align}" x="${x}" y="${y}">${esc(v)}</text>`:'';
    const t=n(ob?.temp)?Math.round(convert(ob.temp)):NaN, td=n(ob?.dew)?Math.round(convert(ob.dew)):NaN;
    const sky=glyph(sym.sky[ob?.skyCode??10],0,0,13,13,'sm-sky')||'<circle r="6" class="sm-empty-sky"/>';
    const weather=Wx?glyph(sym.weather[Wx.value],-18,1,23,17,'sm-wx'):'';
    const g=n(ob?.gust)?`<text x="9" y="29" class="sm-number sm-gust" style="font-size:10px">G${Math.round(ob.gust)}</text>`: "";
    return `<svg class="station-model${home?' sm-home':''}" viewBox="-48 -47 96 94" aria-hidden="true">${wind(ob)}${home?'<circle r="12.5" class="sm-accent"/>':''}<circle r="6" class="sm-core"/>${sky}${weather}${number(t,-9,-10,'end','sm-temp')}${number(td,-9,18,'end','sm-dew')}${pressure(ob?.slp)?`<text x="10" y="-10" class="sm-number sm-pressure">${pressure(ob.slp)}</text>`:''}${id?`<text x="10" y="18" class="sm-id">${esc(id)}</text>`:''}${tendency(ob)}${g}</svg>`;
  }
  function dot(home,stale){
    return `<span class="sm-dot${home?' sm-dot-home':''}${stale?' sm-dot-stale':''}" aria-hidden="true"></span>`;
  }
  function layout(points,density=2){
    const [dx,dy]=[[83,68],[73,60],[64,53],[44,36],[25,22]][density]||[64,53];
    const shown=[];
    for(const p of points){
      if(!p.available||!p.visible&&!p.home||!p.home&&!p.active&&shown.some(b=>Math.abs(b.x-p.x)<dx&&Math.abs(b.y-p.y)<dy))continue;
      shown.push(p);
    }
    return new Set(shown.map(p=>p.id));
  }
  function placements(points,density=2,viewport={}){
    const [dx,dy]=[[83,68],[66,56],[49,43],[40,36],[32,29]][density]||[49,43];
    const radius=[0,12,22,29,33][density]||0;
    const offsets=[[0,0],...[.33,.66,1].flatMap(m=>[[1,0],[-1,0],[0,-1],[0,1],[.707,-.707],[-.707,-.707],[.707,.707],[-.707,.707]].map(([x,y])=>[Math.round(x*m*radius),Math.round(y*m*radius)]))];
    const {width=Infinity,height=Infinity}=viewport, shown=[], out=new Map();
    for(const p of points){
      if(!p.available||!p.visible&&!p.home)continue;
      for(const [ox,oy] of offsets){
        const x=p.x+ox,y=p.y+oy;
        if(!p.home&&(x<dx/2||x>width-dx/2||y<dy/2||y>height-dy/2))continue;
        if(shown.some(b=>Math.abs(b.x-x)<dx&&Math.abs(b.y-y)<dy))continue;
        shown.push({x,y});out.set(p.id,{ox,oy});break;
      }
    }
    return out;
  }
  root.StationModel={pressure,wxChoice,model,dot,layout,placements};
})(globalThis);
