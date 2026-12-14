/* Project logical connections onto the current 3-D camera. Each endpoint follows a real model anchor. */
(() => {
  'use strict';
  const ns='http://www.w3.org/2000/svg';
  const svg=(tag,attrs={})=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
  const palette={power:'#f8bc64',supply:'#66e6dd',return:'#ffa68d',signal:'#c5a8ff',air:'#8dc5ff'};
  // Clip each projected segment to the label's vertical span, then compare X.
  // Using the full segment catches long cable runs between distant endpoints.
  function crossesLabel(route,x,y,width){
    const left=x-width/2-3,right=x+width/2+3;
    for(let i=1;i<route.length;i++){
      const [ax,ay]=route[i-1],[bx,by]=route[i];
      if(Math.max(ay,by)<y-15||Math.min(ay,by)>y+15)continue;
      const atY=value=>ay===by?ax:ax+(bx-ax)*Math.min(1,Math.max(0,(value-ay)/(by-ay)));
      const a=atY(y-15),b=ay===by?bx:atY(y+15);
      if(Math.max(a,b)>=left&&Math.min(a,b)<=right)return true;
    }
    return false;
  }
  function mount(host,onSelect,onCurrent){
    const ink=svg('svg',{'aria-hidden':'true',class:'tw-trace-ink'}),defs=svg('defs');
    const labels=document.createElement('div');labels.className='tw-trace-labels';
    ink.append(defs);host.append(ink,labels);
    for(const [k,tone] of Object.entries(palette)){
      const m=svg('marker',{id:'tw-route-tip-'+k,viewBox:'0 0 8 8',refX:6.8,refY:4,markerWidth:6.5,markerHeight:6.5,orient:'auto-start-reverse',markerUnits:'userSpaceOnUse'});
      m.append(svg('path',{d:'M0 0L8 4L0 8L2 4Z',fill:tone}));defs.append(m);
    }
    let desc=null,lines=[],pins=[],keyList=[],last='',dims=[0,0],projector=null;
    const toolBox={w:0,h:0};
    const observer=new ResizeObserver(entries=>{
      const {width,height}=entries[0].contentRect;dims=[width,height];last='';if(width&&height&&projector)draw(projector);
    });observer.observe(host);
    function makePin(key,title,kind,current){
      const interactive=!current||(key.startsWith('cooling-unit-')&&onCurrent);
      const b=document.createElement(interactive?'button':'span');if(interactive)b.type='button';
      b.className='tw-trace-pin';b.dataset.sceneDevice=key;
      b.dataset.current=String(current);b.style.setProperty('--tone',palette[kind]||palette.power);b.textContent=title;
      if(current)b.setAttribute('aria-current','true');
      b.title=current?(interactive?'查看'+title+'的部件':'当前观察 · '+title):'观察'+title;
      if(interactive){
        b.setAttribute('aria-label',b.title);
        b.onclick=e=>{e.stopPropagation();if(current)onCurrent(key);else onSelect(key);};
      }else b.style.pointerEvents='none';
      const dot=svg('circle',{r:current?4:3.4,fill:palette[kind]||palette.power,stroke:'#142735','stroke-width':1.25});
      const stem=svg('line',{stroke:palette[kind]||palette.power,'stroke-width':1,opacity:.64});
      labels.append(b);return {key,b,current,dot,stem};
    }
    function update(d){
      desc=d;last='';lines=[];pins=[];keyList=[];ink.replaceChildren(defs);labels.replaceChildren();host.hidden=!d;
      if(!d)return;
      const seen=new Set([d.key]);keyList.push(d.key);
      const mainKind=d.circuit==='liquid'?'supply':d.circuit==='data'?'signal':d.circuit==='air'?'air':'power';
      pins.push(makePin(d.key,d.title,mainKind,true));
      const occurrences=new Map();
      for(const link of d.links){
        if(link.key===d.key||link.kind==='reference')continue;
        const kind=link.circuit==='air'&&link.kind!=='return'?'air':Object.hasOwn(palette,link.kind)?link.kind:'power';
        const duplicate=occurrences.get(link.key)||0;occurrences.set(link.key,duplicate+1);
        const g=svg('g',{'data-medium':kind,'data-target':link.key,'data-dir':link.direction});
        const outline=svg('path',{class:'tw-line-shade'}),rail=svg('path',{class:'tw-line-rail',stroke:palette[kind],'marker-end':'url(#tw-route-tip-'+kind+')'});
        const pulse=svg('path',{class:'tw-line-flow',stroke:palette[kind]});
        g.append(outline,rail,pulse);
        if(link.direction==='both'){
          rail.setAttribute('marker-start','url(#tw-route-tip-'+kind+')');
          const counter=svg('path',{class:'tw-line-flow tw-counter-flow',stroke:palette[kind]});g.append(counter);
        }
        const paths=[...g.children],arrow=svg('path',{class:'tw-line-rail',stroke:palette[kind]});
        g.append(arrow);ink.append(g);lines.push({link,g,paths,arrow,duplicate});
        if(!seen.has(link.key)){pins.push(makePin(link.key,link.label,kind,false));seen.add(link.key);keyList.push(link.key);}
      }
      for(const p of pins)ink.append(p.stem,p.dot);
    }
    function preview(link){
      for(const line of lines){
        const focused=!link||line.link.key===link.key&&line.link.kind===link.kind&&line.link.direction===link.direction;
        line.g.classList.toggle('tw-route-muted',!focused);
      }
      for(const pin of pins){
        const matched=!link||pin.current||pin.key===link.key;
        for(const e of [pin.b,pin.dot,pin.stem])e.classList.toggle('tw-route-muted',!matched);
      }
    }
    function draw(project){
      if(!desc||!project)return;projector=project;
      const w=dims[0]||host.clientWidth,h=dims[1]||host.clientHeight;if(!w||!h)return;
      // A feeder view carries the last selected transformer even when that
      // transformer is two hops away and has no visible label in this view.
      const includeBay=keyList.includes('sub-switchgear')&&!keyList.some(k=>k.startsWith('sub-transformer'));
      const branch=desc.yardUnit>1?'sub-transformer-'+desc.yardUnit:'sub-transformer';
      const positions=project(includeBay?[...keyList,branch]:keyList);
      const hash=[w,h,...keyList.map(k=>positions[k]?Math.round(positions[k].x*2)+','+Math.round(positions[k].y*2):'-')].join('/');
      if(last===hash)return;last=hash;
      const here=positions[desc.key];
      const routes=[];
      for(const {link,g,paths,arrow,duplicate} of lines){
        const peer=positions[link.key];
        if(!here||!peer){g.style.display='none';continue;}g.style.display='';
        const route=positions[link.from]?.paths?.[link.to];
        arrow.removeAttribute('d');
        if(route?.length>1){
          // The projected vertices already run in physical flow direction, even
          // when the visitor is inspecting the downstream end of the link.
          routes.push(route);
          g.dataset.route='model';
          const path=route.map(([x,y],i)=>(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)).join(' ');
          for(const p of paths)p.setAttribute('d',path);
          let longest=32,tip='';
          for(let i=1;i<route.length;i++){
            const [x,y]=route[i-1],[x2,y2]=route[i],dx=x2-x,dy=y2-y;
            const length=Math.hypot(dx,dy);
            if(length<=longest)continue;
            longest=length;
            const a=(x+x2)*.5,b=(y+y2)*.5,u=dx/length,v=dy/length;
            tip='M'+(a-4*u-4*v)+' '+(b-4*v+4*u)+'L'+(a+3*u)+' '+(b+3*v)+'L'+(a-4*u+4*v)+' '+(b-4*v-4*u);
          }
          if(tip)arrow.setAttribute('d',tip);
          continue;
        }
        g.dataset.route='relation';
        const vx=peer.x-here.x,vy=peer.y-here.y,length=Math.hypot(vx,vy)||1;
        const normal={x:-vy/length,y:vx/length},bend=Math.min(48,Math.max(link.direction==='both'?27:12,length*.155))*(duplicate%2?-1:1);
        const p0=link.direction==='in'?peer:here,p1=link.direction==='in'?here:peer;
        const midx=(here.x+peer.x)*.5+normal.x*bend,midy=(here.y+peer.y)*.5+normal.y*bend-8;
        const path='M'+p0.x.toFixed(1)+' '+p0.y.toFixed(1)+' Q'+midx.toFixed(1)+' '+midy.toFixed(1)+' '+p1.x.toFixed(1)+' '+p1.y.toFixed(1);
        for(const p of paths)p.setAttribute('d',path);
      }
      const used=[];toolBox.w=w<500?43:54;toolBox.h=w<500?142:166;
      for(const pin of pins){
        const p=positions[pin.key],b=pin.b;
        pin.stem.style.display='none';
        if(!p||p.x<1||p.x>w-1||p.y<1||p.y>h-1){b.hidden=true;pin.dot.style.display='none';continue;}
        pin.dot.style.display='';pin.dot.setAttribute('cx',p.x);pin.dot.setAttribute('cy',p.y);
        if(!pin.width||pin.viewWidth!==w){
          b.hidden=false;pin.width=b.offsetWidth;pin.viewWidth=w;
        }
        const width=pin.width;
        let best;
        for(const [dx,dy] of [[0,-25],[0,27],[-40,-40],[40,-40],[0,-55],[-52,32],[52,32],[0,54],[-75,-60],[75,-60],[0,-79],[0,80]]){
          const right=p.y+dy>h-toolBox.h?w-toolBox.w:w-5;
          const x=Math.max(width*.5+4,Math.min(right-width*.5,p.x+dx)),y=Math.max(17,Math.min(h-18,p.y+dy));
          const overlap=used.some(r=>Math.abs(r.x-x)<(r.w+width)/2+4&&Math.abs(r.y-y)<29);
          const penalty=(overlap?2:0)+(routes.some(route=>crossesLabel(route,x,y,width))?1:0);
          if(!best||penalty<best.penalty)best={x,y,w:width,penalty};
          if(!penalty)break;
        }
        if(!pin.current&&best.penalty>=2){b.hidden=true;continue;}
        b.hidden=false;b.style.left=best.x+'px';b.style.top=best.y+'px';
        const dx=p.x-best.x,dy=p.y-best.y,edge=Math.min(1,width*.5/(Math.abs(dx)||.01),10/(Math.abs(dy)||.01));
        pin.stem.setAttribute('x1',best.x+dx*edge);pin.stem.setAttribute('y1',best.y+dy*edge);
        pin.stem.setAttribute('x2',p.x);pin.stem.setAttribute('y2',p.y);pin.stem.style.display='';used.push(best);
      }
    }
    return {update,draw,preview,setPlaying(value){host.dataset.playing=String(Boolean(value));},destroy(){observer.disconnect();ink.remove();labels.remove();}};
  }
  window.GridDeviceOverlay={mount};
})();
