/* Local design coordinates. The camera, flow markers and hit targets use the same conductors. */
(() => {
  'use strict';
  const lanes=['A','B'],tones={A:'#edb16a',B:'#60d3cb'},inactive='#78818e';
  const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const lerp3=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  const sep=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const num=v=>Number.isFinite(v)?v.toLocaleString('zh-CN',{maximumFractionDigits:2}):'—';
  const pointId=d=>d?[d.kind,d.lane,d.linkId||'',d.index||0].join('|'):'';
  const target=(kind,lane,d)=>d?{kind,lane,...(kind==='circuit'?{linkId:d.linkId}:{}),index:d.index}:null;
  const label=(d,kind)=>d?.label||(kind==='circuit'?'拟建回路 ':'自建主变 T')+(d?.index||'');
  const palette=new Map();
  function shade(hex,f){
    const key=hex+f;if(palette.has(key))return palette.get(key);
    const n=parseInt(hex.slice(1),16),out='#'+[n>>16,n>>8&255,n&255].map(c=>Math.min(255,Math.round(c*f)).toString(16).padStart(2,'0')).join('');
    palette.set(key,out);return out;
  }
  function makePath(vertices){
    const lengths=[],cum=[0];
    for(let i=1;i<vertices.length;i++){const d=sep(vertices[i],vertices[i-1]);lengths.push(d);cum.push(cum[i-1]+d);}
    const length=cum.at(-1);
    return {vertices,length,at(t){
      const d=clamp(t,0,1)*length;let i=1;
      while(i<cum.length-1&&cum[i]<d)i++;
      return lerp3(vertices[i-1],vertices[i],lengths[i-1]?(d-cum[i-1])/lengths[i-1]:0);
    }};
  }
  function design(model){
    const faces=[],lines=[],runs=[],pins=[],anchors={},trip={},groups=new Map((model.groups||[]).map(s=>[s.id,s]));
    const face=(pts,tint,pick=null,ground=false)=>faces.push({pts,tint,pick,ground});
    const edge=(a,b,color,width,pick=null,dash=false)=>lines.push({a,b,color,width,pick,dash});
    function box(x,y,z,w,h,d,tint,pick=null,ground=false){
      const pts=[];for(let j=0;j<2;j++)for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]])pts.push([x+dx*w/2,y+j*h,z+dz*d/2]);
      // All possible orbit angles expose at most two vertical surfaces.
      const walls=[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[7,6,5,4]];
      walls.forEach((ii,i)=>face(ii.map(k=>pts[k]),shade(tint,[.62,.78,.86,.69,1.13][i]),pick,ground));
    }
    function cylinder(x,y,z,r,h,color,pick){
      const n=8,lo=[],hi=[];
      for(let i=0;i<n;i++){const t=i*Math.PI*2/n;lo.push([x+r*Math.cos(t),y,z+r*Math.sin(t)]);hi.push([x+r*Math.cos(t),y+h,z+r*Math.sin(t)]);}
      for(let i=0;i<n;i++){const j=(i+1)%n;face([lo[i],lo[j],hi[j],hi[i]],shade(color,.77+.18*Math.sin(i*Math.PI*2/n+.7)),pick);}
      face(hi,shade(color,1.1),pick);
    }
    function linePath(points,color,width,pick,dash=false){
      for(let i=1;i<points.length;i++)edge(points[i-1],points[i],color,width,pick,dash);
    }
    function wire(points,pick,lane,on,colorOverride){
      const path=makePath(points),color=on?(colorOverride||tones[lane]):inactive;
      linePath(points,color,on?.16:.12,pick,!on);
      if(on)runs.push({path,color});
      return path;
    }
    function pad(x,z,w,d){
      const large=w>=10;
      box(x,-.25,z,w,.23,d,w>50?'#1d3546':large?'#2d4859':'#435e6c',null,true);
      if(!large){
        const a=w*.48,b=d*.48;
        face([[x-a,0,z-b],[x+a,0,z-b],[x+a+.38,0,z+b+.2],[x-a+.38,0,z+b+.2]],'rgba(5,17,29,.46)',null,true);
      }
    }
    function post(x,z,top,d,mark){
      box(x,0,z,.75,.18,.75,'#77929a',d);edge([x,.18,z],[x,top,z],mark,.19,d);
    }
    function porcelain(x,y,z,h,d){
      cylinder(x,y,z,.13,h,'#6a9692',d);
      for(let i=0;i<4;i++)cylinder(x,y+h*(.18+i*.2),z,.21,.065,'#b6d8d0',d);
    }
    const rep={};
    for(const lane of lanes){
      const r=model.routes?.[lane]||{};
      rep[lane]={r,d:target('circuit',lane,r.circuit),t:target('transformer',lane,r.transformer),
        ad:r.circuitOn===false&&r.activeCircuit&&!(r.activeCircuit.linkId===r.circuit?.linkId&&r.activeCircuit.index===r.circuit?.index)?target('circuit',lane,r.activeCircuit):null,
        at:r.transformerOn===false&&r.activeTransformer&&r.activeTransformer.index!==r.transformer?.index?target('transformer',lane,r.activeTransformer):null};
    }
    const seen=new Map();
    for(const lane of lanes){for(const d of [rep[lane].d,rep[lane].ad].filter(Boolean)){if(!seen.has(d.linkId))seen.set(d.linkId,new Set());seen.get(d.linkId).add(lane);}}
    const sourceZ=new Map(),sourceOrder=[...seen].sort((a,b)=>Number(a[1].has('B'))-Number(b[1].has('B')));
    sourceOrder.forEach(([id],i)=>sourceZ.set(id,sourceOrder.length===1?0:(i/(sourceOrder.length-1)-.5)*12));
    pad(1,0,51,22);pad(.3,0,15,17);pad(18,0,13.5,16);
    for(let x=-24;x<=26;x+=2)edge([x,.025,-10.8],[x,.025,10.8],'#344e5e',.025);
    for(let z=-10;z<=10;z+=2)edge([-24.4,.025,z],[26.4,.025,z],'#344e5e',.025);
    // Individual source portals only indicate a planned connection endpoint.
    for(const [id,z] of sourceZ){
      const related=[...seen.get(id)],single=related[0];
      const d=[rep[single].d,rep[single].ad].find(q=>q?.linkId===id),steel='#8ca2ad';
      pad(-20.8,z,3.2,3.2);
      for(const off of [-1.25,1.25]){
        post(-20.8,z+off,4.15,d,steel);post(-21.2,z+off,4.15,d,steel);
        for(let y=.5;y<3.8;y+=.85)edge([-21.2,y,z+off],[-20.8,y+.61,z+off],steel,.07,d);
      }
      for(const x of [-21.2,-20.8])edge([x,4.15,z-1.44],[x,4.15,z+1.44],steel,.15,d);
      for(const offset of [-.67,.67]){
        porcelain(-20.8,3.23,z+offset,.82,d);
        edge([-20.8,4.02,z+offset],[-20.8,4.15,z+offset],steel,.095,d);
        cylinder(-20.8,3.16,z+offset,.125,.13,'#b98c54',d);
      }
      for(let j=0;j<6;j++){
        const at=z-1.44+j*.48;
        edge([-21.2,4.15,at],[-20.8,4.15,at+.48],steel,.055,d);
        edge([-20.8,4.15,at],[-21.2,4.15,at+.48],steel,.055,d);
      }
      const names=groups.get(id)?.name||'规划源端';
      const offline=model.fault?.kind==='source'&&model.fault.sourceId===id;
      pins.push({p:[-21.1,4.65,z],text:names,short:related.join('/')+' 源端',d,score:4,on:!offline});
    }
    function transformer(x,z,d,on){
      const base=on?'#789591':'#697682',metal=on?'#9ab8b1':'#7b8590';
      pad(x,z,4,3.3);box(x,.1,z,3.05,.21,2.25,'#55626d',d);
      box(x,.31,z,2.55,1.73,1.75,base,d);box(x,2.03,z,2.65,.14,1.86,metal,d);
      for(const side of [-1,1])for(let i=0;i<8;i++)
        box(x-1.05+i*.3,.65,z+side*.99,.12,1.16,.34,metal,d);
      for(const dx of [-.8,.8])for(const dz of [-.57,0,.57]){
        const top=dx<0?3.12:2.8;
        porcelain(x+dx,2.17,z+dz,top-2.17,d);
        cylinder(x+dx,top,z+dz,.11,.11,'#af997a',d);
      }
      box(x,2.17,z,.45,.31,1.15,base,d);
      box(x+1.42,.54,z,.34,1.2,.94,metal,d);
      box(x+1.6,1.27,z,.015,.25,.54,'#1d3740',d);
      for(const side of [-1,1]){
        edge([x-1.19,1.84,z+side*1.15],[x+1.19,1.84,z+side*1.15],metal,.08,d);
        edge([x-1.19,.63,z+side*1.15],[x+1.19,.63,z+side*1.15],metal,.08,d);
      }
      return [[x-.8,3.2,z-.57],[x+.8,2.89,z-.57]];
    }
    function switchgear(x,z,d){
      pad(x,z,1.8,1.7);box(x,.08,z,1.45,2.25,1.28,'#8c9da5',d);
      for(const side of [-1,1]){
        const face=z+side*.66;
        box(x,.17,face,1.27,2.08,.04,'#708791',d);
        box(x,1.52,face+side*.04,.76,.38,.05,'#203946',d);
        box(x+.42,.62,face+side*.04,.07,.32,.06,'#ccd7da',d);
        for(let i=0;i<3;i++){
          box(x-.21+i*.21,1.61,face+side*.075,.12,.17,.025,'#b6cbd2',d);
          edge([x-.49,.32+i*.09,face+side*.04],[x+.49,.32+i*.09,face+side*.04],'#3b525e',.037,d);
        }
      }
    }
    function conversion(z,d,on){
      const accent=on?tones[d.lane]:inactive;
      pad(13.62,z,2.76,1.9);
      for(const x of [13,14.24]){
        box(x,.08,z,1.2,2.28,1.52,'#627b87',d);
        for(const side of [-1,1]){
          const face=z+side*.78;
          box(x,.18,face,1.09,2.07,.04,'#233d4b',d);
          for(let i=0;i<5;i++){
            const ht=.26+i*.36;
            box(x,ht,face+side*.04,.95,.28,.05,'#465f6b',d);
            box(x-.31,ht+.12,face+side*.08,.15,.05,.04,accent,d);
          }
        }
      }
    }
    function rack(x,z,d){
      box(x,.1,z,1.48,2.55,1.68,'#354d5d',d);
      for(const side of [-1,1]){
        const face=z+side*.85;
        box(x,.22,face,1.28,2.26,.07,'#111f2b',d);
        for(let i=0;i<8;i++){
          const slot=.33+i*.26;
          box(x,slot,face+side*.055,1.06,.19,.05,'#496475',d);
          edge([x-.42,slot+.09,face+side*.09],[x+.19,slot+.09,face+side*.09],'#193243',.065,d);
          edge([x+.29,slot+.09,face+side*.09],[x+.39,slot+.09,face+side*.09],'#8be9c5',.06,d);
        }
      }
    }
    function airSpan(a,b){
      const pts=[];for(let i=0;i<=12;i++){const f=i/12,p=lerp3(a,b,f);p[1]-=.89*Math.sin(Math.PI*f);pts.push(p);}return pts;
    }
    // One cutaway hall holds a dual-input rack bank; each route terminates at its own rack inlet.
    box(16.9,.05,-6.85,15.2,2.55,.22,'#627c88');
    for(const x of [9.4,16.9,24.4]){
      box(x,0,-6.85,.24,3.65,.26,'#8ba1aa');box(x,0,6.85,.24,3.65,.26,'#8ba1aa');
      edge([x,3.65,-6.85],[x,3.65,6.85],'#78929b',.10);
    }
    edge([9.4,3.65,-6.85],[24.4,3.65,-6.85],'#92a7ad',.22);
    for(let i=0;i<4;i++)rack(16.2+i*2.05,0,{kind:'room',lane:model.lane==='B'?'B':'A'});
    // Keep the two route branches on opposite sides of the same conceptual site.
    for(const lane of lanes){
      const {r,d,t,ad,at}=rep[lane],sign=lane==='A'?-1:1,z=sign*4;
      const end={kind:'room',lane},capacity=Number(r.capacityMW)||0,serving=Number(r.servedMW)>0;
      const feed=pick=>[-20.8,3.23,(sourceZ.get(pick.linkId)||0)+sign*.67];
      const tx=dv=>dv===at&&at?-.8:1.4,tz=dv=>z+(dv===at&&at?sign*2.85:0);
      const visibleCircuits=[d,ad].filter(Boolean),visibleUnits=[t,at].filter(Boolean);
      const linesById=new Map(),unitsById=new Map();
      for(const c of visibleCircuits){
        const alt=c===ad,cz=z+(alt?sign*1.65:0),online=alt||r.circuitOn!==false;
        const intake=[-5.85,2.37,cz],from=feed(c),tip=[-8.3,3.02,cz];
        switchgear(-5.85,cz,c);post(tip[0],cz,tip[1]-.52,c,'#8ca1a5');porcelain(tip[0],tip[1]-.52,cz,.52,c);
        const pts=airSpan(from,tip).concat([[-6.72,3.02,cz],intake,[-5.85,2.65,cz],[-4.3,2.65,cz],[-4.3,2.65,z]]);
        linesById.set(pointId(c),pts);wire(pts,c,lane,online&&capacity>0,serving?null:shade(tones[lane],.72));
        anchors[pointId(c)]=pts[7];pins.push({p:pts[7],text:lane+' · 回 '+c.index,short:lane+' 回'+c.index,d:c,score:6,on:online});
      }
      if(t){
        post(-2.7,z,2.56,t,'#748c99');post(6.9,z,1.66,t,'#748c99');
      }
      for(const u of visibleUnits){
        const online=u===at||r.transformerOn!==false,x=tx(u),zz=tz(u),[hv,lv]=transformer(x,zz,u,online);
        const h=[[-4.3,2.65,z],[-2.7,2.65,z],[-2.7,hv[1],hv[2]],hv];
        const cross=[hv,[hv[0],1.75,hv[2]],[lv[0],1.75,lv[2]],lv];
        const low=[lv,[4.7,lv[1],lv[2]],[4.7,1.7,lv[2]],[4.7,1.7,z],[6.9,1.7,z],[6.9,2.18,z],[10.7,2.18,z]];
        wire(h,u,lane,online&&capacity>0);linePath(cross,online&&capacity>0?tones[lane]:inactive,.10,u,true);wire(low,u,lane,online&&capacity>0);
        unitsById.set(pointId(u),{h,cross,low});anchors[pointId(u)]=[x,2.9,zz];
        pins.push({p:[x,3.0,zz],text:lane+' · T'+u.index,short:'T'+u.index,d:u,score:7,on:online});
      }
      switchgear(11.15,z,end);conversion(z,end,capacity>0);
      const railZ=sign*1.92,inletZ=sign*.855;
      const convert=[[10.7,2.18,z],[11.15,2.18,z],[11.15,2.56,z],[13,2.56,z],[13,2.24,z],[14.24,2.24,z]];
      const hall=[convert.at(-1),[14.24,3.28,z],[14.24,3.28,railZ],[16.2,3.28,railZ],[16.2,3.28,inletZ],[16.2,2.08,inletZ]];
      wire(convert,end,lane,capacity>0);
      wire(hall,end,lane,capacity>0);
      const bus=hall[3];linePath([bus,[22.35,bus[1],bus[2]]],capacity>0?tones[lane]:inactive,.14,end,capacity<=0);
      for(let i=0;i<4;i++){
        const x=16.2+i*2.05;
        box(x,1.96,inletZ,.28,.22,.22,capacity>0?tones[lane]:inactive,end);
        if(i)linePath([[x,3.28,railZ],[x,3.28,inletZ],[x,2.08,inletZ]],capacity>0?tones[lane]:inactive,.11,end,capacity<=0);
      }
      for(const x of [13.6,22.6])post(x,railZ,3.15,end,'#68818a');
      anchors[pointId(end)]=[14.4,2.64,railZ];pins.push({p:[11.15,2.55,z],text:'机房 '+lane+' 路',short:'机房 '+lane,d:end,score:6,on:capacity>0});
      const chosenCircuit=ad||(r.circuitOn!==false?d:null),chosenTx=at||(r.transformerOn!==false?t:null);
      const inPts=chosenCircuit?linesById.get(pointId(chosenCircuit)):[],unit=chosenTx?unitsById.get(pointId(chosenTx)):null;
      // Each section ends at a shared terminal in the arrays passed to wire().
      const sections=[];
      function section(key,points){sections.push({key,path:makePath(points)});}
      if(inPts?.length){
        section('source',inPts.slice(0,2));
        section('circuit',inPts.slice(1,13));
        section('bay',inPts.slice(12));
      }
      if(unit&&sections.length){
        section('primary',unit.h);
        section('transformer',unit.cross);
        section('distribution',unit.low);
      }
      if(unit&&sections.length&&capacity>0){
        section('input',convert.slice(0,4));
        section('conversion',convert.slice(3));
        section('branch',hall.slice(0,4));
        section('hall',hall.slice(3));
      }
      trip[lane]={sections,circuit:chosenCircuit,transformer:chosenTx,source:groups.get(chosenCircuit?.linkId),capacity,serving,servedMW:r.servedMW};
    }
    return {faces,lines,runs,pins,anchors,trip};
  }
  const tag=(name,cls,txt)=>{const e=document.createElement(name);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;};
  const duration={source:2600,circuit:3450,bay:2900,primary:2400,transformer:3350,distribution:3150,input:2350,conversion:3350,branch:2500,hall:2650};
  const shortTitle={source:'公网站',circuit:'架空线',bay:'进线间隔',primary:'高压侧',transformer:'主变',distribution:'园区馈线',input:'机房进线',conversion:'电源变换',branch:'列端分配',hall:'机柜输入'};
  function mount(host,callbacks={}){
    const root=tag('section','gps-scene'),view=tag('div','gps-view'),canvas=tag('canvas'),legend=tag('div','gps-legend');
    root.setAttribute('aria-label','场址供电方案三维巡视');canvas.tabIndex=0;canvas.setAttribute('aria-label','拟建供电线路三维视图，拖动旋转，滚轮缩放，点选回路或主变');
    for(const [text,tone] of [['A 路',tones.A],['B 路',tones.B],['退出或无通路',inactive]]){
      const item=tag('span','',text);item.style.setProperty('--g',tone);legend.append(item);
    }
    const bar=tag('div','gps-controls'),caption=tag('div','gps-caption'),title=tag('strong'),text=tag('span'),progressBar=tag('div','gps-progress'),amount=tag('i');
    caption.setAttribute('aria-live','polite');caption.setAttribute('aria-atomic','true');caption.append(title,text);
    const button=(name,style)=>{const b=tag('button',style,name);b.type='button';bar.append(b);return b;};
    const toggle=button('跟随线路','gps-play'),home=button('全景'),back=button('从头巡视');toggle.dataset.gpsPlay='';home.dataset.gpsHome='';back.dataset.gpsReset='';
    bar.append(tag('span','gps-scope','拟建接线示意 · 空间布局不按地理比例'));progressBar.append(amount);
    const trail=tag('div','gps-trail');trail.setAttribute('aria-label','沿本路定位接点');
    view.append(canvas,legend);root.append(view,progressBar,trail,bar,caption);host.append(root);
    const ctx=canvas.getContext('2d'),prefs=matchMedia('(prefers-reduced-motion: reduce)');
    let model=null,world=null,signature='',contextKey='',lane='A',selected='',pins=[],dead=false,raf=0,previous=0,clock=0,elapsed=0,playing=false;
    let mode='overview',look=[0,.9,0],zoom=1,yaw=.32,pitch=.58,desired=[0,.9,0],desiredZoom=1,stepKey='',lastCaption='',sum=0;
    let pointerStart=null,activePointers=new Map(),pinch=null,swallowed=false,w=1,h=1,pixel=1,hitList=[],lastProgress=-1;
    const schedule=()=>{if(!dead&&!raf&&world)raf=requestAnimationFrame(frame);};
    const activeTrip=()=>world?.trip[lane];
    const steps=()=>activeTrip()?.sections||[];
    const total=()=>steps().reduce((n,s)=>n+duration[s.key],0);
    function buildTrail(){
      trail.replaceChildren();trail.hidden=!steps().length;
      trail.style.setProperty('--branch-color',tones[lane]);
      let start=0;
      for(const [i,section] of steps().entries()){
        const mid=start+duration[section.key]*.55;
        const b=tag('button');b.type='button';b.dataset.focus=section.key;
        b.append(tag('small','',String(i+1).padStart(2,'0')),tag('span','',shortTitle[section.key]));
        b.onclick=()=>{
          pause();mode='tour';elapsed=mid;stepKey=section.key;setPlaying(false);
          say(stepKey,...words(stepKey));schedule();
        };
        start+=duration[section.key];trail.append(b);
      }
    }
    function current(){
      let left=elapsed;const list=steps();
      for(const s of list){if(left<duration[s.key]||s===list.at(-1))return {s,t:clamp(left/duration[s.key],0,1)};left-=duration[s.key];}
      return null;
    }
    function say(key,heading,body,force=false){
      const sig=[key,heading,body,playing].join('|');if(!force&&sig===lastCaption)return;
      lastCaption=sig;root.dataset.gpsStep=key;title.textContent=heading;text.textContent=body;
      for(const b of trail.children){
        const here=b.dataset.focus===key;
        b.setAttribute('aria-current',here?'step':'false');
        if(here&&trail.scrollWidth>trail.clientWidth)trail.scrollLeft=b.offsetLeft+(b.offsetWidth-trail.clientWidth)/2;
      }
      callbacks.onStep?.({key,title:heading,text:body,progress:sum?elapsed/sum:0,playing});
    }
    function powerText(r){return '本路可带 IT '+num(r?.capacityMW)+' MW，当前承担 '+num(r?.servedMW)+' MW。';}
    function words(key){
      const plan=activeTrip(),r=model.routes[lane],source=plan.source?.name||'方案源端';
      const circuit=plan.circuit?'回 '+plan.circuit.index:'拟建回路';
      if(key==='source')return [source,'从 '+lane+' 路'+circuit+' 前往'+(model.siteLabel||'所选场址')+'。门架表示拟接出线端，站名电压不能直接当作用户受电电压。'];
      if(key==='bay')return [lane+' 路 · 进线间隔','架空线经终端支架接到进线间隔，再连向站内母线。回数是线路数量，间隔是接入该回路的一组电气设备。'];
      if(key==='primary')return ['T'+plan.transformer?.index+' · 高压侧套管','从 '+num(model.station.highKV)+' kV 母线沿引线进入主变高压侧。套管把导体与金属油箱隔开。'];
      if(key==='input')return [lane+' 路 · 机房进线','这条馈线接入本路的机房配电柜，沿开关柜出线前往变换设备。图中省略中间配电级次，实际输入电压要按设备选型核实。'];
      if(key==='branch')return [lane+' 路 · 列端分配','输出先接到本路配电母线，再通过分支向不同机柜送电。另一条路径有自己的分配装置。'];
      if(key==='circuit')return [lane+' 路 · '+circuit,'拟按 '+num(model.station.highKV)+' kV 接入，每回假设可用 '+num(model.circuitMW)+' MW。'+(Number.isFinite(plan.source?.distanceKm)?'距场址直线 '+num(plan.source.distanceKm)+' km。':'')];
      if(key==='transformer')return ['自建主变 T'+plan.transformer?.index,num(model.station.highKV)+' kV 降至 '+num(model.station.lowKV)+' kV。单台 '+num(model.station.unitMVA)+' MVA，按功率因数 '+num(model.powerFactor)+' 折算 '+num(model.station.unitMVA*model.powerFactor)+' MW。'];
      if(key==='distribution')return [lane+' 路园区馈线',num(model.station.lowKV)+' kV 侧向园区配电。按 PUE '+num(model.pue)+'，本路承担的 IT 和配套负荷合计约 '+num(r.servedMW*model.pue)+' MW。'];
      if(key==='conversion'){
        const method={
          '交流 UPS':'经配电变压器降压后，UPS 向机房交流母线输出稳压电源。',
          'SST 800V 直流':'SST 对交流输入进行隔离变换，建立 800 V 直流母线。',
          '800V 直流':'配电变压器降压后，经集中整流建立 800 V 直流母线。',
          '集中式 HVDC':'配电变压器降压后，由集中整流柜向机房直流母线供电。'
        };
        return [lane+' 路 · '+model.architecture,method[model.architecture]+' 这里以一组设备代表本路变配电。'];
      }
      return ['机房 '+lane+' 路','配电柜经本路母线送入双电源机柜的 '+lane+' 路输入端。'+powerText(r)];
    }
    function operatingText(){
      if(!model)return '';const p=model.routes;
      return '可带 IT 负荷为 A 路 '+num(p.A?.capacityMW)+' MW，B 路 '+num(p.B?.capacityMW)+' MW。';
    }
    function overviewText(){
      if(!model)return;
      if(model.fault?.kind==='source'){
        const source=model.groups.find(s=>s.id===model.fault.sourceId);
        say('overview',source.name+' · 整站退出',source.circuits+' 回拟建进线同时退出。'+operatingText());
        return;
      }
      const exits=[];for(const arm of lanes){const r=model.routes[arm];
        if(!r.roomOn)exits.push('机房 '+arm+' 路末端无可用容量。');
        if(r?.circuit&&r.circuitOn===false)exits.push(arm+' 路第 '+r.circuit.index+' 回已退出。');
        if(r?.transformer&&r.transformerOn===false)exits.push('自建主变 T'+r.transformer.index+' 已退出。');
      }
      say('overview',(model.siteLabel||'所选场址')+' · 拟建供电回路',(exits.join('')||'选择 A 或 B 路以跟随拟建线路。')+operatingText());
    }
    function inspect(d){
      const r=model.routes[d.lane]||{},key=pointId(d),a=world.anchors[key];
      mode='inspect';if(a){desired=a;desiredZoom=w<550?2.55:2.15;}
      let heading='',body='';
      if(d.kind==='circuit'){heading=d.lane+' 路 · 拟建回路 '+d.index;body=(world.trip[d.lane]?.source?.id===d.linkId?world.trip[d.lane].source.name:(model.groups||[]).find(s=>s.id===d.linkId)?.name)||'方案源端';
        body+='。'+(r.circuit?.linkId===d.linkId&&r.circuit?.index===d.index&&r.circuitOn===false?'这回拟建线路已退出。':'这回拟建线路接入园区自建站。');}
      if(d.kind==='transformer'){heading='自建主变 T'+d.index;body=r.transformer?.index===d.index&&r.transformerOn===false?'该台自建主变已退出。':'该台自建主变分配至 '+d.lane+' 路。';}
      if(d.kind==='room'){heading='机房 '+d.lane+' 路';body=r.roomOn?'园区馈线经'+model.architecture+'系统向机柜配电。':'本路机房末端无可用容量。';}
      say('inspect',heading,body+' '+operatingText());schedule();
    }
    function setPlaying(v){
      const changed=playing!==v;playing=v;toggle.setAttribute('aria-pressed',String(v));toggle.textContent=v?'暂停巡视':mode==='tour'&&elapsed>0&&elapsed<sum?'继续巡视':'跟随 '+lane+' 路';
      root.dataset.gpsPlaying=String(v);if(changed)callbacks.onPlayChange?.(v);
    }
    function pause(){
      if(!playing)return;setPlaying(false);if(mode==='tour'&&stepKey){const [t,b]=words(stepKey);say(stepKey,t,b);}
    }
    function reset(){
      setPlaying(false);mode='overview';elapsed=0;stepKey='';lastProgress=-1;amount.style.width='0%';lookHome();setPlaying(false);overviewText();schedule();
    }
    function lookHome(){desired=[.5,1.4,0];desiredZoom=1;}
    function defaultAngle(){yaw=w<550?.97:.40;pitch=w<550?.69:.58;}
    function play(){
      if(!model||!steps().length){if(model)say('blocked','当前回路无法开始','这一路还没有投入的拟建进线，可切换另一条路径或恢复设备。');return;}
      if(mode!=='tour'||elapsed>=sum){elapsed=0;stepKey='';}
      mode='tour';setPlaying(true);stepKey=current()?.s.key||'';if(stepKey){const [t,b]=words(stepKey);say(stepKey,t,b);}
      previous=performance.now();schedule();
    }
    function pick(d){
      if(!d)return;pause();lane=d.lane;selected=pointId(d);sum=total();elapsed=0;amount.style.width='0%';stepKey='';setPlaying(false);inspect(d);
      root.dataset.gpsLane=lane;buildTrail();callbacks.onSelect?.(d);
    }
    function update(next){
      if(!next?.routes)return;
      const sig=JSON.stringify(next);if(sig===signature)return;
      const oldLane=lane,oldSelection=selected,old=world;signature=sig;
      const identity=JSON.stringify([next.projectId,next.siteLabel,next.station,(next.groups||[]).map(s=>[s.id,s.circuits])]);
      const newContext=identity!==contextKey;contextKey=identity;
      model=next;world=design(model);lane=next.lane==='B'?'B':'A';selected=pointId(next.selected);
      root.dataset.gpsLane=lane;sum=total();buildTrail();
      pins.forEach(item=>item.el.remove());
      pins=world.pins.map(p=>{
        const el=tag('button','gps-pin');el.type='button';el.dataset.gpsPick=p.d?.kind||'source';el.dataset.gpsLane=p.d?.lane||'';el.dataset.state=p.on?'on':'off';
        el.setAttribute('aria-label',p.text);el.title=p.text;el.style.setProperty('--g',tones[p.d?.lane]||'#a6c3cb');el.onclick=()=>pick(p.d);el.hidden=true;view.append(el);
        return {...p,el};
      });
      // Every recomputed plan starts from a stopped, internally consistent topology.
      if(!old||oldLane!==lane||oldSelection!==selected||playing||mode==='tour'){elapsed=0;stepKey='';lastProgress=-1;amount.style.width='0%';}
      setPlaying(false);toggle.disabled=!sum;back.disabled=!sum;
      if(!newContext&&next.selected&&world.anchors[selected]&&(oldSelection!==selected||oldLane!==lane||mode==='inspect'))inspect(next.selected);
      else {mode='overview';if(newContext){defaultAngle();look=[.5,1.4,0];zoom=1;}lookHome();overviewText();}
      root.dataset.gpsReady='true';schedule();
    }
    function resize(){
      const rect=view.getBoundingClientRect();if(rect.width<1||rect.height<1)return;
      const wasNarrow=w<550;w=rect.width;h=rect.height;if(mode==='overview'&&wasNarrow!==(w<550))defaultAngle();pixel=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*pixel);canvas.height=Math.round(h*pixel);schedule();
    }
    const ro=new ResizeObserver(resize);ro.observe(view);resize();
    const refresh=()=>{previous=performance.now();schedule();};
    function visibility(){if(document.hidden)pause();else refresh();}
    document.addEventListener('visibilitychange',visibility);prefs.addEventListener('change',refresh);
    function projectMaker(){
      const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
      const groundWidth=51*Math.abs(cy)+22*Math.abs(sy);
      const groundHeight=(51*Math.abs(sy)+22*Math.abs(cy))*sp+5*cp;
      const scale=Math.min((w-22)/groundWidth,(h-61)/groundHeight)*zoom;
      const cache=new Map();
      function project(p){
        if(cache.has(p))return cache.get(p);
        const x=p[0]-look[0],y=p[1]-look[1],z=p[2]-look[2],d=x*sy+z*cy;
        const a={x:w*.5+(x*cy-z*sy)*scale,y:h*.5+(d*sp-y*cp)*scale,depth:d*cp+y*sp};cache.set(p,a);return a;
      }
      return {project,scale};
    }
    function draw(progressPoint){
      if(!ctx)return;
      ctx.setTransform(pixel,0,0,pixel,0,0);ctx.clearRect(0,0,w,h);
      const {project,scale}=projectMaker(),cmds=[],hits=[];
      function push(points,color,pick,opts={}){
        if(points.every(p=>p.x < -8)||points.every(p=>p.x>w+8)||points.every(p=>p.y < -8)||points.every(p=>p.y>h+8))return;
        const depth=opts.layer||points.reduce((n,p)=>n+p.depth,0)/points.length;
        cmds.push({points,color,pick,depth,...opts});
      }
      for(const f of world.faces)push(f.pts.map(project),f.tint,f.pick,f.ground?{layer:-200}:undefined);
      for(const l of world.lines){const isGrid=l.width===.025;
        push([project(l.a),project(l.b)],l.color,l.pick,{width:Math.max(isGrid?.4:.8,l.width*scale),dash:l.dash,...(isGrid?{layer:-101}:{})});}
      for(const r of world.runs){
        if(prefs.matches||!r.path.length)continue;
        const positions=Math.max(1,Math.ceil(r.path.length/6));for(let i=0;i<positions;i++){
          const pt=project(r.path.at((clock*.00016+i/positions)%1));push([pt],r.color,null,{radius:clamp(scale*.105,1.2,4),depth:pt.depth+.2});
        }
      }
      cmds.sort((a,b)=>a.depth-b.depth);ctx.lineCap='round';ctx.lineJoin='round';
      for(const q of cmds){
        const pts=q.points,p=pts[0];ctx.beginPath();
        if(q.radius){ctx.arc(p.x,p.y,q.radius,0,2*Math.PI);ctx.fillStyle=q.color;ctx.fill();continue;}
        ctx.moveTo(p.x,p.y);for(const p2 of pts.slice(1))ctx.lineTo(p2.x,p2.y);
        if(q.width){ctx.strokeStyle=q.color;ctx.lineWidth=q.width;if(q.dash)ctx.setLineDash([3,4]);ctx.stroke();if(q.dash)ctx.setLineDash([]);}
        else{ctx.closePath();ctx.fillStyle=q.color;ctx.fill();ctx.strokeStyle='rgba(13,33,42,.14)';ctx.lineWidth=.5;ctx.stroke();}
        if(q.pick)hits.push(q);
      }
      if(progressPoint){
        const phase=current()?.s;
        if(phase){
          ctx.save();ctx.beginPath();
          phase.path.vertices.forEach((vertex,i)=>{const p=project(vertex);if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);});
          if(phase.key==='transformer')ctx.setLineDash([4,5]);
          ctx.strokeStyle='#091827a8';ctx.lineWidth=5.5;ctx.stroke();
          ctx.strokeStyle=tones[lane];ctx.lineWidth=2.8;ctx.stroke();ctx.restore();
        }
        const p=project(progressPoint);ctx.strokeStyle='#f4f9e9';ctx.lineWidth=1.5;
        ctx.beginPath();ctx.arc(p.x,p.y,7,0,Math.PI*2);ctx.stroke();ctx.fillStyle=tones[lane];
        ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fill();
      }
      hitList=hits;
      const shown=[];
      const ranked=pins.map(pin=>({pin,here:pointId(pin.d)===selected,priority:pin.score+(pin.d?.lane===lane?1.5:0)+(pointId(pin.d)===selected?10:0)})).sort((a,b)=>b.priority-a.priority);
      for(const {pin,here} of ranked){
        const p=project(pin.p),el=pin.el,label=w<550?pin.short:pin.text;
        if(el.textContent!==label)el.textContent=label;
        const bw=Math.min(w<550?109:139,Math.max(40,Array.from(label).reduce((v,c)=>v+(/[^\x00-\x7F]/.test(c)?13:8),18))),bh=30;
        const x=clamp(p.x,bw/2+3,w-bw/2-3),y=p.y-5;
        const rect=[x-bw/2-2,y-bh-2,x+bw/2+2,y+2];
        el.hidden=p.x<0||p.x>w||y<bh+39||y>h-4||shown.some(a=>!(rect[0]>a[2]||rect[2]<a[0]||rect[1]>a[3]||rect[3]<a[1]));
        if(!el.hidden){shown.push(rect);el.style.left=x+'px';el.style.top=y+'px';el.setAttribute('aria-pressed',String(here));}
      }
    }
    function frame(now){
      raf=0;if(dead||!world||document.hidden)return;
      const dt=clamp(now-previous,0,100);previous=now;clock+=dt;
      if(playing)elapsed=Math.min(sum,elapsed+dt);
      let marker=null;
      if(mode==='tour'){
        const pos=current();
        if(pos){
          if(stepKey!==pos.s.key){stepKey=pos.s.key;const [t,b]=words(stepKey);say(stepKey,t,b);}
          marker=pos.s.path.at(pos.t);
          desired=prefs.matches?pos.s.path.at(.5):marker;
          const detail=['primary','transformer','input','conversion','hall'].includes(stepKey);
          desiredZoom=w<550?(detail?5.1:3.65):(detail?3.95:2.75);
          const percentage=Math.round(elapsed/sum*100);if(lastProgress!==percentage){amount.style.width=percentage+'%';lastProgress=percentage;}
        }
        if(playing&&elapsed>=sum){setPlaying(false);const complete=steps().at(-1)?.key==='hall';
          const reason=activeTrip().transformer?'本路没有可用的端到端容量，请核对各环节及停运状态。':'本路缺少投入的自建主变，无法向机房送电。';
          say('complete',complete?'已到达机房 '+lane+' 路':'巡视到达中断位置',complete?powerText(model.routes[lane]):reason);}
      }
      const factor=prefs.matches?1:1-Math.exp(-Math.max(dt,4)/105);
      look=lerp3(look,desired,factor);zoom=mix(zoom,desiredZoom,factor);draw(marker);
      if(playing||sep(look,desired)>.004||Math.abs(zoom-desiredZoom)>.002)schedule();
    }
    function inside(x,y,pts){
      let hit=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){
        const a=pts[i],b=pts[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)hit=!hit;
      }return hit;
    }
    function nearest(x,y,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-a.x-t*dx,y-a.y-t*dy);}
    function hit(x,y){
      for(let i=hitList.length-1;i>=0;i--){
        const q=hitList[i];if(q.width?nearest(x,y,...q.points)<Math.max(5,q.width+3):inside(x,y,q.points))return q.pick;
      }return null;
    }
    function dragStart(e){
      canvas.setPointerCapture(e.pointerId);activePointers.set(e.pointerId,[e.clientX,e.clientY]);
      if(activePointers.size===1){pointerStart=[e.clientX,e.clientY,yaw,pitch];swallowed=false;}
      if(activePointers.size===2){const [a,b]=[...activePointers.values()];pinch={gap:Math.hypot(a[0]-b[0],a[1]-b[1]),zoom:desiredZoom};swallowed=true;pause();}
    }
    function dragMove(e){
      if(!activePointers.has(e.pointerId)||!pointerStart)return;activePointers.set(e.pointerId,[e.clientX,e.clientY]);
      if(pinch&&activePointers.size===2){const [a,b]=[...activePointers.values()];mode='manual';desiredZoom=clamp(pinch.zoom*Math.hypot(a[0]-b[0],a[1]-b[1])/Math.max(2,pinch.gap),.65,6);schedule();return;}
      if(swallowed&&pinch)return;
      const dx=e.clientX-pointerStart[0],dy=e.clientY-pointerStart[1];if(Math.hypot(dx,dy)<4&&!swallowed)return;
      pause();swallowed=true;mode='manual';yaw=pointerStart[2]+dx*.006;pitch=clamp(pointerStart[3]+dy*.005,.22,1.22);schedule();
    }
    function dragEnd(e){
      if(!activePointers.delete(e.pointerId))return;
      if(!swallowed&&pointerStart&&e.type==='pointerup'){const rect=canvas.getBoundingClientRect();pick(hit(e.clientX-rect.left,e.clientY-rect.top));}
      if(activePointers.size===0){pinch=null;pointerStart=null;swallowed=false;}
    }
    canvas.onpointerdown=dragStart;canvas.onpointermove=dragMove;canvas.onpointerup=dragEnd;canvas.onpointercancel=dragEnd;
    canvas.addEventListener('wheel',e=>{e.preventDefault();pause();mode='manual';desiredZoom=clamp(desiredZoom*Math.exp(-clamp(e.deltaY,-100,100)*.0023),.65,6);schedule();},{passive:false});
    canvas.onkeydown=e=>{if(e.key==='Home'||e.key==='Escape'){e.preventDefault();reset();}else if(['ArrowLeft','ArrowRight','+','-'].includes(e.key)){e.preventDefault();pause();mode='manual';if(e.key.startsWith('Arrow'))yaw+=e.key==='ArrowLeft'?-.14:.14;else desiredZoom=clamp(desiredZoom*(e.key==='+'?1.18:.85),.65,6);schedule();}};
    toggle.onclick=()=>playing?pause():play();home.onclick=()=>{defaultAngle();reset();};back.onclick=()=>{reset();play();};
    return {update,play,pause,reset,destroy(){dead=true;cancelAnimationFrame(raf);ro.disconnect();document.removeEventListener('visibilitychange',visibility);prefs.removeEventListener('change',refresh);root.remove();}};
  }
  window.GridPlanScene=Object.freeze({mount});
})();
