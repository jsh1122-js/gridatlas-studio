/* Engineering scene, authored in local schematic coordinates. Logical components represent the scheme. */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const zones = ['none', 'it', 'cooling', 'power'];
  const zoneNames = {it:'数据机房', cooling:'冷却机组', power:'供配电区'};
  const pickKeys=[...zones,'rack','ups','sst','hvdc','transformer','liquid','air','switchgear'];
  pickKeys[12]='800v';pickKeys[13]='rowdist';pickKeys[14]='pdu';pickKeys[15]='psu';pickKeys[23]='fan';pickKeys[24]='network';pickKeys[25]='door';pickKeys[26]='server';pickKeys[27]='bus';pickKeys[28]='cable';pickKeys[29]='sub-incoming';pickKeys[30]='sub-transformer';pickKeys[31]='sub-switchgear';pickKeys[32]='sub-feeder';pickKeys[33]='sub-transformer-2';pickKeys[34]='sub-transformer-3';pickKeys[35]='sub-transformer-4';pickKeys[20]='rack:gb200';pickKeys[21]='rack:gb300';pickKeys[22]='rack:pcie';
  // Standalone facility groups use the red pick channel. Keep 16–19 for halls and existing equipment IDs intact.
  const firstCoolingPick=36,maxCoolingUnits=14;
  for(let i=0;i<maxCoolingUnits;i++)pickKeys[firstCoolingPick+i]='cooling-unit-'+(i+1);
  const emergencyKeys=['emergency-diesel','emergency-transfer','emergency-transformer','emergency-load'];
  for(const [i,key] of emergencyKeys.entries())pickKeys[firstCoolingPick+maxCoolingUnits+i]=key;
  const emergencyNames={'emergency-diesel':'代表柴发机组','emergency-transfer':'双电源切换柜','emergency-transformer':'站用变','emergency-load':'应急配电箱'};
  const isCoolingPick=id=>id>=firstCoolingPick&&id<firstCoolingPick+maxCoolingUnits;
  const rackTypes={gb200:['GB200','#75daca'],gb300:['GB300','#e7b172'],pcie:['PCIe','#85b8e3']};
  const equipmentTitles={rowdist:'列头配电',pdu:'机柜配电',psu:'机柜 PSU',fan:'EC 风扇',network:'ToR 交换机','800v':'800 V 直流柜',rack:'IT 机柜',ups:'UPS 电源柜',sst:'SST 变换柜',hvdc:'直流电源柜',transformer:'隔离变压器',liquid:'液冷 CDU',air:'机房风冷',switchgear:'配电柜'};
  const circuitIds={all:0,power:1,liquid:2,air:3,data:4,none:5};
  const family=(id)=>id<=3?id:id===4||id===24||(id>=20&&id<=22)?1:id===9||id===10||id===23||isCoolingPick(id)?2:3;
  const pickKey=id=>id>=16&&id<20?'hall-'+(id-16):pickKeys[id]||null;
  const positive=(v,fallback)=>Number.isFinite(Number(v))&&Number(v)>0?Number(v):fallback;
  function coolingUnitCount(config={}){
    const facility=positive(config?.it,100)*positive(config?.pue,1.25);
    return 2*clamp(Math.round(3+Math.log2(facility/40)),2,maxCoolingUnits/2);
  }
  function campusPlan(metrics,it,density){
    const l=metrics.layout||{},racks=Math.max(1,Math.ceil(positive(l.racks,positive(metrics.racks,it*1000/density))));
    const perHall=Math.max(1,Math.ceil(positive(l.racksPerHall,Math.min(racks,256))));
    const halls=Math.max(1,Math.ceil(positive(l.halls,Math.ceil(racks/perHall))));
    const last=Math.min(perHall,Math.max(1,Math.ceil(positive(l.lastHallRacks,racks-(halls-1)*perHall))));
    const widthM=positive(l.hallWidthM,Math.sqrt(Math.max(20,perHall*3.4)/1.65)),lengthM=positive(l.hallLengthM,widthM*1.65);
    const displayed=Math.min(halls,4),gap=3.45,capacity=77.5-gap*(displayed-1);
    const factor=Math.min(1.16,capacity/(widthM*displayed),53/lengthM);
    const dims=Array.from({length:displayed},(_,i)=>{
      const index=displayed<halls&&i===displayed-1?halls-1:i,installed=index===halls-1?last:perHall;
      const rackLimit=Math.min(installed,Math.max(1,Math.floor(positive(l.displayRacksPerHall,56))));
      const tail=index===halls-1,ratio=Math.sqrt(installed/perHall);
      const width=tail?positive(l.lastHallWidthM,widthM*ratio):widthM,length=tail?positive(l.lastHallLengthM,lengthM*ratio):lengthM;
      const mappedW=width*factor,mappedD=length*factor;
      return {index,installed,symbols:Math.min(rackLimit,64),w:clamp(mappedW,5.5,capacity/displayed),
        d:clamp(mappedD,8.8,53),widthM:width,lengthM:length,detailScale:mappedW<5.5||mappedD<8.8,points:{}};
    });
    const span=dims.reduce((v,h)=>v+h.w,0)+(displayed-1)*gap;
    let x=-23-span/2;
    for(const h of dims){h.x=x;h.y=-4-h.d/2;h.center=[x+h.w/2,h.y+h.d/2,2];x+=h.w+gap;}
    return {halls,perHall,last,racks,dims,whiteSpaceM2:l.whiteSpaceM2,grossM2:l.grossM2};
  }
  const colors = new Map();
  const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
  function color(hex) {
    if (!colors.has(hex)) {
      const n = parseInt(hex.replace('#',''),16);
      colors.set(hex,[(n>>16 & 255)/255,(n>>8 & 255)/255,(n & 255)/255]);
    }
    return colors.get(hex);
  }
  function normalized(a) {
    const n = Math.hypot(...a) || 1;
    return a.map(v=>v/n);
  }
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const difference = (a,b) => a.map((v,i)=>v-b[i]);
  const along = (p,v,m) => p.map((n,i)=>n+v[i]*m);
  const sun = normalized([-.56,-.64,.78]);
  const coating = new Map();
  for(const [index,items] of [
    [1,'#c9d4d5 #e0e8e8 #dce2df #acbdc3 #a7b9c1 #9caeb3 #c6d3d4 #bfcbd0 #c3d3d6 #6d818a #d3dcdd #abbbc1 #bdc9c8 #b3c5c4 #8fa6ad #869ba3 #c9d3d4 #a5b9be #bbc4bf #96aab0 #d2dada #92aab5 #93abb1 #89a3a4 #849da4 #9cb3b3 #acc0bc #b6cbd4 #89a8b7'],
    [2,'#415f6e #67808a #83afb5 #365f70 #477987 #4a6a79 #304e60 #557a86 #8c9f9b #a9ae94'],
    [3,'#566870 #35434f #929fa8 #a4afb7 #98a7af #97a3a1 #8e9b9e #6b7c80'],
    [4,'#5f9280 #587f71 #80a891 #608f7e #4d7d67 #569477 #527e72 #83a280'],
    [5,'#78d9cd #a1e0d3 #ffe3a3 #f6d697 #73c8c7 #97cdda'],
    [7,'#cda661 #a87e54 #b89068 #d6ab79 #c5af8a #c79e70 #b68e5d'],
    [8,'#283e49 #2e4959 #476d79 #3e5963 #304b57'],[9,'#4c8a87'],[10,'#948263']
  ])for(const c of items.split(' '))coating.set(c,index);
  const eased=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const interval=(a,b,x)=>eased((x-a)/(b-a));
  function cutState(part,hall,cut){
    const progress=clamp(cut/.96,0,1);
    return {clip:24.3-57*interval(.19,.965,progress),lift:part===2?8.8*interval(0,.42,progress)*(1-.22*interval(.66,1,progress)):0};
  }

  function meshBuilder() {
    const buffer = [], faces = [];
    let group=0,part=0,hall=0,instance=-1,pivot=null,transform=null,flow=null,rigMeta=null;
    const world=p=>transform?[transform.dx+p[0]*transform.sx,transform.dy+p[1]*transform.sy,(transform.oz??(.43-.43*transform.sz))+p[2]*transform.sz]:p;
    function face(points,hex,lit=true) {
      if(transform)points=points.map(world);
      const spin=pivot?(transform?world([...pivot,0]).slice(0,2):pivot):null;
      const normal = normalized(cross(difference(points[1],points[0]),difference(points[2],points[0])));
      const mat=flow?flow.mat:pivot?6:coating.get(hex)||0, albedo=color(hex);
      const diffuse=Math.max(0,normal[0]*sun[0]+normal[1]*sun[1]+normal[2]*sun[2]);
      const lum=.53+diffuse*.46+Math.max(0,normal[2])*.12;
      const rgb=albedo.map((v,i)=>clamp(v*lum+[.004,.012,.027][i],0,1));
      for(let k=1;k<points.length-1;k++)for(const p of [points[0],points[k],points[k+1]]){
        const distance=flow?flow.start+(p[0]-flow.p[0])*flow.axis[0]+(p[1]-flow.p[1])*flow.axis[1]+(p[2]-flow.p[2])*flow.axis[2]:0;
        buffer.push(...p,...albedo,...normal,group,part+hall*.1,mat,...(rigMeta||spin||[[4,5,10].includes(part)?instance+1:distance,0]));
      }
      faces.push({points,rgb,group,normal,part,hall,mat,instance,pivot:spin,flow:flow?.start||0,rigId:rigMeta?.[0]||0,rigRole:rigMeta?.[1]||0});
    }
    function polygon(points,z,fill,lit=false){face(points.map(([x,y])=>[x,y,z]),fill,lit);}
    function rect(x,y,w,d,z,fill){polygon([[x,y],[x+w,y],[x+w,y+d],[x,y+d]],z,fill);}
    function prism(points,z,h,sides,top=sides){
      const cap=points.map(([x,y])=>[x,y,z+h]);
      if(top!==false)face(cap,top);
      for(let i=0;i<points.length;i++) {
        const j=(i+1)%points.length,p=points[i],q=points[j];
        face([[...p,z],[...q,z],cap[j],cap[i]],sides);
      }
    }
    function box(x,y,z,w,d,h,sides,top=sides){
      prism([[x,y],[x+w,y],[x+w,y+d],[x,y+d]],z,h,sides,top);
    }
    function circle(x,y,r,n=12){
      return Array.from({length:n},(_,i)=>[x+Math.cos(i*TAU/n)*r,y+Math.sin(i*TAU/n)*r]);
    }
    function cylinder(x,y,z,r,h,side,top=side,n=12){prism(circle(x,y,r,n),z,h,side,top);}
    function beam(a,b,radius,fill,n=5){
      const v=normalized(difference(b,a)),u=normalized(cross(v,Math.abs(v[2])<.85?[0,0,1]:[0,1,0])),w=cross(v,u);
      const ring=p=>Array.from({length:n},(_,i)=>along(along(p,u,Math.cos(i*TAU/n)*radius),w,Math.sin(i*TAU/n)*radius));
      const aa=ring(a),bb=ring(b);
      for(let i=0;i<n;i++){const j=(i+1)%n;face([aa[i],aa[j],bb[j],bb[i]],fill);}
      face(bb,fill);
    }
    // Contact shade at the footing only. The moving sun pass supplies the cast shadow.
    const shadow=(x,y,w,d,z,fill)=>rect(x-.22,y-.22,w+.44,d+.44,z,fill);
    function trace(points,mat,radius,hex){
      let start=0;
      for(let j=1;j<points.length;j++){
        const a=points[j-1],b=points[j],v=difference(b,a),aW=world(a),vW=difference(world(b),aW);
        const length=Math.hypot(...vW);if(length<.03)continue;
        const n=Math.ceil(length/2.5),axis=vW.map(k=>k/length);
        for(let k=0;k<n;k++){
          const here=along(a,v,k/n);flow={mat,start:start+length*k/n,p:world(here),axis};
          beam(here,along(a,v,(k+1)/n),radius,hex,6);
        }
        const xy=Math.hypot(v[0],v[1]);
        if(xy>2&&length>3.2){
          const forward=normalized(v),side=[-v[1]/xy,v[0]/xy,0],arrows=Math.max(1,Math.floor(length/11));
          for(let j=0;j<arrows;j++){
            const f=(j+.67)/arrows,tip=along(a,v,f);tip[2]+=.085;
            const base=along(tip,forward,-.94);flow={mat,start:start+length*f,p:world(tip),axis};
            for(const sign of [-1,1])beam(along(base,side,sign*.42),tip,Math.max(.085,radius*.58),hex,5);
          }
        }
        start+=length;
      }
      flow=null;
    }
    return {trace,world,rigTag:(id,role)=>{rigMeta=id?[id,role]:null;},setTransform:v=>{transform=v;},buffer,faces,face,polygon,rect,box,prism,beam,cylinder,circle,shadow,group:key=>{group=Math.max(0,pickKeys.indexOf(key));},part:(type,n=0,id=-1)=>{part=type;hall=n;instance=id;},rotor:(p)=>{pivot=p;}};
  }

  function yardUnitCount(project,facility){
    const units=project.gridConnection?.station?.units;
    return Number.isSafeInteger(units)&&units>0?Math.min(4,units):clamp(Math.round(2+Math.log2(facility/80)),2,4);
  }
  function buildEmergencyPower(m,layout,anchors,utility){
    const {box,cylinder,beam,rect}=m;
    m.setTransform(null);m.part(0);
    function pad(id,x,y,w,d){
      m.group(id);layout.equipment.push({id,x0:x,y0:y,x1:x+w,y1:y+d});
      box(x,y,.18,w,d,.34,'#77898f','#a4b0ad');
    }
    const diesel='emergency-diesel',transfer='emergency-transfer',service='emergency-transformer',load='emergency-load';
    pad(diesel,32.0,28.22,8.5,2.98);
    box(32.22,28.45,.52,8.04,2.50,.30,'#40525a','#6a797b');
    box(32.30,28.47,.82,7.86,2.43,2.14,'#9aa899','#b5c0af');
    // Acoustic enclosure, radiator intake, inspection doors, silencer and exhaust stack.
    for(let i=0;i<11;i++)box(32.27,28.62+i*.19,1.11,.032,.10,1.47,'#485b61');
    for(let i=0;i<12;i++)box(32.72+i*.17,30.90,1.05,.085,.035,1.58,'#4c5c60');
    for(let i=0;i<3;i++){
      const x=35.00+i*1.50;box(x,30.90,.98,1.37,.045,1.75,'#819187','#b1b9aa');
      box(x+1.05,30.95,1.66,.17,.07,.21,'#3e5258','#9ea7a4');
    }
    beam([37.55,29.67,3.27],[39.10,29.67,3.27],.29,'#657578',10);
    cylinder(38.97,29.67,3.30,.135,.66,'#59696c','#8a9999',8);
    box(39.31,30.86,1.83,.69,.10,.52,'#4a5b62');box(39.41,30.97,2.03,.38,.03,.17,'#7faeab');
    pad(transfer,44.65,28.65,2.75,2.45);
    box(44.80,28.77,.52,2.44,2.17,2.40,'#748b94','#a4b2b6');
    for(const x of [44.92,46.09]){box(x,30.95,.66,1.03,.055,2.08,'#526975','#97a7ac');box(x+.24,31.015,2.10,.48,.045,.21,'#34515a','#87a6a8');}
    box(45.18,31.03,1.65,.22,.06,.12,'#80bda8');box(46.35,31.03,1.65,.22,.06,.12,'#a99574');
    pad(service,56.2,28.62,3.22,2.48);
    box(56.38,28.79,.52,2.86,2.10,1.90,'#748e93','#9caeae');
    for(let i=0;i<10;i++)box(56.57+i*.25,30.91,.72,.105,.115,1.38,'#526d77','#839799');
    for(const x of [56.74,57.80,58.85]){cylinder(x,29.55,2.42,.095,.34,'#64797c');cylinder(x,29.55,2.72,.15,.07,'#9aaba6');}
    pad(load,50.05,28.78,2.12,2.12);
    box(50.19,28.91,.52,1.83,1.83,2.07,'#607887','#96aaae');
    box(50.28,30.75,.65,1.65,.055,1.74,'#758b91','#9aacad');box(50.52,30.81,1.77,.66,.045,.23,'#334d59');
    const source=[54.26,20.48,3.78],primary=[59.22,29.34,1.45],secondary=[56.38,29.10,1.42];
    const gen=[40.16,29.94,1.38],standby=[44.80,29.94,1.38],normal=[47.24,29.10,1.42];
    const bus=[46.0,30.94,1.26],out=[51.05,30.74,1.24];
    const feeds={};
    function cable(id,from,to,points,tone){
      m.group(to);utility(id,'emergency',points,.094,tone);
      layout.utilities.at(-1).ends=[from,to];feeds[id]=points;
    }
    // Dedicated auxiliary tap off the shared MV bus. The service transformer isolates
    // this auxiliary changeover from the hall feeders and the outdoor transformer primaries.
    cable('emergency-normal-mv','switch-house',service,[source,[54.26,20.48,2.55],[61.64,20.48,2.55],[61.64,20.48,.78],[61.64,29.34,.78],[59.54,29.34,.78],[59.54,29.34,1.45],primary],'#a99973');
    cable('emergency-normal-lv',service,transfer,[secondary,[55.77,29.10,1.42],[55.77,27.84,1.42],[47.78,27.84,1.42],[47.78,29.10,1.42],normal],'#a99973');
    cable('emergency-standby',diesel,transfer,[gen,[40.72,29.94,1.38],[40.72,29.94,.78],[44.32,29.94,.78],[44.32,29.94,1.38],standby],'#b28867');
    cable('emergency-load',transfer,load,[bus,[46.0,31.46,1.26],[51.05,31.46,1.26],out],'#94b9aa');
    // Fixed normal-source contact and open standby contact, visible as an interlocked
    // pair on the roof cutaway. No animated current is shown on the idle generator.
    m.group(transfer);rect(44.94,28.92,2.12,1.75,2.929,'#405461');
    const contact=[46.01,30.00,3.00];
    beam([46.86,29.10,3.00],contact,.078,'#cfb27d',6);beam([45.12,29.94,3.00],[45.65,29.72,3.17],.073,'#bd956e',6);
    beam(contact,[46.0,30.65,3.0],.073,'#91b8a5',6);
    anchors[diesel]=[36.1,29.72,2.96];anchors[transfer]=contact;anchors[service]=[57.8,29.55,2.79];anchors[load]=[51.0,29.9,2.59];
    return {keys:emergencyKeys.slice(),feeds,normal:[service,transfer,load],standby:[diesel,transfer,load],
      note:'代表支路。正常电源经站用变，备用电源来自柴发，双电源切换柜择一送至应急配电箱。负荷范围、容量、台数及切换方式由专项设计确定。'};
  }
  function buildCampus(project={},metrics={}){
    const config=project.config||{},it=Number(config.it)||100,pue=Number(config.pue)||1.25, density=Number(config.density)||50;
    const plan=campusPlan(metrics,it,density),halls=plan.dims.length,baseHeight=8.8+Math.min(2,Math.log10(it+1)*.66);
    const m=meshBuilder(),{box,prism,rect,polygon,shadow,beam,cylinder,circle,face}=m;
    const site=[[-75,-42],[-72,-45],[71,-45],[75,-41],[75,42],[71,46],[-72,46],[-75,42]];
    const anchors={},routes=[],layout={boundary:site,roads:[],buildings:[],equipment:[],trees:[],parking:[],curbs:[],posts:[],utilities:[]};
    const rectFootprint=(id,x,y,w,d)=>({id,x0:x,y0:y,x1:x+w,y1:y+d});
    function road(id,x,y,w,d){
      layout.roads.push(rectFootprint(id,x,y,w,d));
      rect(x,y,w,d,.105,'#35434f');
    }
    const mix=Array.isArray(project.rackMix)?project.rackMix.filter(r=>rackTypes[r?.profile]&&positive(r.count,0)>0):[];
    const shownRacks=plan.dims.reduce((total,h)=>total+h.symbols,0);let drawnRacks=0;
    m.group('none');
    prism(site,-2.75,1.68,'#263b49','#526875');
    prism(site.map(([x,y])=>[x*.998,y*.998]),-1.07,.21,'#6ac9c4','#718990');
    prism(site,-.86,.71,'#435762','#74838a');
    prism(site.map(([x,y])=>[x*.997,y*.997]),-.15,.19,'#5e858d','#799094');
    rect(-71,-42,142,83,.07,'#566870');
    // Asphalt ring and cross streets; islands and curbs are separate raised surfaces.
    box(-65,-36,.09,86,64,.30,'#9ca5a3','#98a7af');
    box(27,-36,.09,37,32,.30,'#97a3a1','#a4afb7');
    box(27,1,.09,37,27,.30,'#94a0a0','#929fa8');
    road('north-ring',-70,-41,140,5);road('west-ring',-70,-36,5,68);
    road('east-ring',64,-36,6,68);road('south-ring',-70,32,140,4);
    road('central-service',21,-36,6,68);road('plant-cross',27,-4,37,5);
    road('south-gate',15.7,36,7.1,10);
    for(let i=-66;i<65;i+=6) {
      rect(i,33.92,2.8,.16,.13,'#a8b4b5');
      rect(i,-39.6,2.8,.15,.13,'#a8b4b5');
    }
    for(let y=-36;y<32;y+=6){
      for(const x of [-68.1,24,67.2])rect(x,y,.14,2.6,.13,'#a8b4b5');
    }
    for(const x of [-65.3,21.19,26.66,64.19]){
      rect(x,-35.80,.11,31.25,.13,'#d0b27c');
      rect(x,1.38,.11,26.40,.13,'#d0b27c');
    }
    for(const x of [-64.6,27.3]){
      rect(x,-35.65,x<0?85.3:36.4,.21,.407,'#ccdadb');
      rect(x,27.45,x<0?85.3:36.4,.21,.407,'#ccdadb');
    }
    for(let x=-66;x<60;x+=10){
      const width=x<15?Math.min(8.4,15-x):8.4;
      if(x>=15&&x<24)continue;
      box(x,42.1,.07,width,1,.25,'#6a797c','#849894');layout.curbs.push(rectFootprint('perimeter-curb',x,42.1,width,1));
    }
    const clipped=(x,y,w,d,c=.55)=>[[x+c,y],[x+w-c,y],[x+w,y+c],[x+w,y+d-c],[x+w-c,y+d],[x+c,y+d],[x,y+d-c],[x,y+c]];
    // Pedestrian and perimeter details provide an architectural scale reference.
    let prng=27;
    const random=()=>((prng=(prng*1664525+1013904223)>>>0)/4294967296);
    function tree(x,y,scale=1){
      const h=(3.6+random()*1.3)*scale,r=(1.25+random()*.46)*scale;
      polygon(circle(x+.65,y+.42,r*1.16,9),.16,'#536766');
      layout.trees.push(rectFootprint('trunk',x-.18,y-.18,.36,.36));
      cylinder(x,y,.15,.18,h*.63,'#697164','#7d8271',6);
      const palettes=['#4d7d67','#569477','#527e72','#83a280'];
      function crown(cx,cy,cz,rad,tall,tint){
        const rings=[];
        for(let j=0;j<=4;j++){const t=j*Math.PI/4,rr=rad*Math.max(.04,Math.sin(t));rings.push(Array.from({length:8},(_,k)=>{const a=(k+.22*(j%2))*TAU/8;return [cx+Math.cos(a)*rr,cy+Math.sin(a)*rr,cz-Math.cos(t)*tall];}));}
        for(let j=0;j<4;j++)for(let k=0;k<8;k++){const n=(k+1)%8;face([rings[j][k],rings[j][n],rings[j+1][n],rings[j+1][k]],palettes[(tint+(j===3?1:0))%4]);}
      }
      crown(x,y,h*.69,r*.95,h*.38,Math.floor(random()*3));crown(x-r*.51,y+r*.11,h*.61,r*.62,h*.25,0);
      crown(x+r*.40,y-r*.31,h*.65,r*.65,h*.29,1);
    }
    for(let x=-63;x<=65;x+=7.1)if(x<13||x>30)tree(x,39.4,.87+random()*.2);
    for(let x=-61;x<65;x+=9)tree(x,-42.3,.74);
    for(let y=-29;y<=26;y+=9)tree(-72.25,y,.84);
    function fence(x1,y1,x2,y2,count){
      for(let i=0;i<=count;i++){
        const t=i/count,x=x1+(x2-x1)*t-.075,y=y1+(y2-y1)*t-.075;
        layout.posts.push(rectFootprint('fence-post',x,y,.15,.15));box(x,y,.12,.15,.15,1.65,'#96a5a7');
      }
      for(const h of [.82,1.7])beam([x1,y1,h],[x2,y2,h],.055,'#809298',4);
    }
    fence(-72,-42,72,-42,38);fence(72,-42,72,42,21);fence(-72,-42,-72,41,21);fence(-71,43,15,43,23);fence(24,43,70,43,12);
    for(let x=17;x<24;x+=.85)rect(x,32.3,.38,3.3,.16,'#bfc7c1');
    layout.buildings.push(rectFootprint('gatehouse',23.1,37.50,4.5,3.35));
    box(23.4,37.8,.12,3.9,2.8,2.45,'#aab9c0','#cfdbd9');box(23.4,40.59,1.15,3.9,.09,1.0,'#395661');box(23.1,37.5,2.55,4.5,3.35,.2,'#b2c5c8','#dfeded');
    for(const x of [-61,-41,-21,-1,24.6,39,59]){
      layout.posts.push(rectFootprint('light-pole',x-.16,36.44,.32,.32));
      cylinder(x,36.6,.13,.16,4.9,'#657a80','#a6b2ae',6);beam([x,36.6,4.9],[x,35,5.36],.12,'#9aacac');
      box(x-.22,34.65,5.22,.44,.9,.16,'#495c67','#c4d0c9');rect(x-.17,34.7,.34,.75,5.23,'#ffe3a3');
    }
    for(let j=0;j<8;j++){const px=-61+j*3.9;rect(px,28.1,.14,3.0,.13,'#a7b2aa');}
    for(const [px,py,tone] of [[-56,28.3,'#c8d1cd'],[-42,28.3,'#6d8994'],[34,36.4,'#c4cdc8']]){
      layout.parking.push(rectFootprint('parked-car',px-.05,py,1.77,3.5));
      box(px,py,.18,1.72,3.5,.57,'#546674',tone);box(px+.16,py+.6,.74,1.39,1.92,.46,'#4a6a79',tone);
      box(px-.05,py+.35,.17,.17,.62,.34,'#33444a');box(px-.05,py+2.54,.17,.17,.62,.34,'#33444a');
    }
    // Representative halls retain the selected scheme's rack count and room order.
    m.group('it');
    const pad=.9,w=25,y=-31,d=54;
    // The impeller alone rotates. Both the roof unit and the room air handler
    // keep the shroud, motor cap and protective grid on the fixed frame.
    function axialFan(cx,cy,z,r,rise){
      const top=z+rise;
      const radial=(angle,scale,h)=>[cx+Math.cos(angle)*r*scale,cy+Math.sin(angle)*r*scale,top+h];
      cylinder(cx,cy,z,r,rise,'#687f89','#cad3d3',20);
      polygon(circle(cx,cy,r*.92,20),top+.01,'#223946');
      m.rotor([cx,cy]);
      for(let i=0;i<7;i++){
        const a=TAU*i/7,blade=(delta,scale,h)=>radial(a+delta,scale,h);
        face([blade(0,.12,.035),blade(.13,.54,.043),blade(.56,.53,.078),blade(.47,.13,.06)],'#96aab0');
        face([blade(.13,.54,.043),blade(.01,.85,.041),blade(.36,.86,.079),blade(.56,.53,.078)],'#c3d3d6');
      }
      m.rotor(null);
      for(let i=0;i<5;i++){
        const a=i*TAU/5;
        beam(radial(a,.16,.145),radial(a,.98,.115),r*.017,'#6b868f',4);
      }
      for(const radius of [.46,.73])for(let i=0;i<16;i++){
        const a=i*TAU/16,b=(i+1)*TAU/16;
        face([radial(a,radius-.013,.13),radial(a,radius+.013,.13),
              radial(b,radius+.013,.13),radial(b,radius-.013,.13)],'#879ca3');
      }
      cylinder(cx,cy,top+.025,r*.20,.13,'#526a70','#c9d4d5',12);
      cylinder(cx,cy,top+.155,r*.105,.025,'#8097a1','#849da4',8);
    }
    // Service-face details are shallow relief rather than independent pick targets.
    function controller(x,y,z,w,tone){
      box(x,y,z,w,.085,.56,'#233b49','#587580');
      box(x+.09*w,y+.081,z+.16,.54*w,.025,.30,'#477987');
      box(x+.13*w,y+.105,z+.34,w*.35,.015,.045,tone);
      box(x+.13*w,y+.105,z+.23,w*.24,.015,.044,'#97cdda');
      for(let k=0;k<2;k++)box(x+w*(.71+k*.15),y+.083,z+.32,.08*w,.05,.074,k?'#89a3a4':tone);
    }
    function roofFan(x,y,z,wide){
      // Raised curb with a dark return-air recess, inspection covers and paired fan rings.
      rect(x-.17,y-.16,wide+.34,3.47,z-.012,'#7c949e');
      box(x,y,z,wide,3.15,.74,'#9caeb3','#c6d3d4');
      for(const offset of [.18,.38,.58])box(x+.12,y+3.14,z+offset,wide-.24,.035,.066,'#395664');
      for(let j=0;j<2;j++){
        const cx=x+wide*(j+.5)/2,cy=y+1.58,r=Math.min(wide/4-.14,1.14);
        cylinder(cx,cy,z+.73,r+.05,.15,'#7b9196','#89a8b7',12);
        polygon(circle(cx,cy,r*.84,12),z+.902,'#314b5c');
        m.rotor([cx,cy]);
        for(let k=0;k<5;k++){const a=k*TAU/5;
          polygon([[cx,cy],[cx+Math.cos(a)*r*.79,cy+Math.sin(a)*r*.79],[cx+Math.cos(a+.62)*r*.69,cy+Math.sin(a+.62)*r*.69]],z+.925,'#b2c4ca');
        }
        m.rotor(null);
        cylinder(cx,cy,z+.92,r*.21,.08,'#acbdc3','#c3d0d2',8);
      }
    }
    for(let b=0;b<halls;b++){
      const x=0,floor=.86,height=baseHeight+[1.65,-.25,.8,0][b],hall=plan.dims[b];
      hall.sz=clamp(Math.min(hall.w/15,hall.d/23),.30,1);
      m.setTransform({sx:hall.w/w,sy:hall.d/d,sz:hall.sz,dx:hall.x,dy:hall.y-y*hall.d/d});m.group('it');
      const mark=(key,pos)=>{hall.points[key]=m.world(pos);};
      m.part(0,b);
      shadow(x-pad,y-pad,w+pad*2,d+pad*2,.42,'#687a7f');
      const envelopeStart=m.faces.length;
      prism(clipped(x-pad,y-pad,w+2*pad,d+2*pad),.43,.41,'#7c8b90','#b2bdba');
      prism(clipped(x,y,w,d),floor,.9,'#485f70','#83989e');
      {
        m.part(1,b);
        box(x,y,floor+.9,w,d,height-.88,'#a7b9c1',false);
        for(const wallX of [x-.04,x+w-.08]){
          box(wallX,y+.4,floor+1.15,.13,d-.8,.37,'#536b77');
          box(wallX,y+.4,floor+5.70,.13,d-.8,.45,'#486574');
          for(let j=0;j<14;j++){
            const yy=y+1+j*3.72;
            box(wallX-.07,yy,floor+1.6,.21,.14,height-1.73,'#aebdc1');
            if(j%2===0)box(wallX-.08,yy+.3,floor+2.5,.23,2.75,1.65,'#67808a');
          }
        }
        for(const yy of [y-.09,y+d-.01]){
          box(x+.55,yy,floor+1.55,w-1.1,.13,3.65,'#415f6e','#668795');
          for(let j=x+.72;j<x+w-.25;j+=2.35)box(j,yy-.04,floor+1.55,.14,.23,3.8,'#bdc9cc');
          box(x+.50,yy-.015,floor+3.95,w-1,.21,.12,'#93a7b0');
        }
        // Tinted curtain wall and a projecting metal canopy at the main entrance.
        const front=y+d+.16;
        for(let k=0;k<7;k++){
          const wx=x+.75+k*(w-1.35)/7,ww=(w-1.35)/7-.20;
          box(wx,front,floor+1.42,ww,.18,height-3.55,['#365f70','#477987','#4a6a79','#557a86'][k%4]);
          if(k===1||k===5)box(wx+.11,front+.19,floor+5.16,ww-.22,.06,.22,'#f6d697');
        }
        for(const hh of [3.65,6.15])box(x+.4,front+.15,floor+hh,w-.8,.29,.11,'#aab6b7');
        box(x+w*.19,front+.12,floor+4.10,w*.58,1.72,.37,'#6d818a','#d3dcdd');
        for(const xx of [x+w*.22,x+w*.73])cylinder(xx,front+1.4,floor+.05,.11,4.03,'#a5b8b8','#bbc6c4',7);
        // Recessed entrance doors on the left keep the service risers in separate bays.
        const entry=x+w*.32;
        box(entry-1.94,front+.35,floor+.05,3.88,.29,3.40,'#263d4b','#b6cbd4');
        for(const offset of [-1.73,.06]){
          box(entry+offset,front+.66,floor+.14,1.67,.06,3.02,'#415f6e');
          box(entry+offset+(offset<0?1.43:.15),front+.74,floor+1.12,.064,.052,1.11,'#d2dada');
        }
        box(entry-2.05,front+.15,floor-.03,4.10,1.58,.145,'#83949a','#bfcbd0');
        box(x+w*.19,front+1.86,floor+4.09,w*.58,.065,.14,'#78d9cd');
        // Double-height west facade with reflective window bands and alternating sunshades.
        box(x-.11,y+.72,floor+2.02,.18,d-1.44,3.45,'#365f70');
        box(x-.20,y+.72,floor+6.02,.28,d-1.44,height-6.5,'#526e7b');
        for(let j=0;j<8;j++){
          const yy=y+1+j*6.52;
          box(x-.25,yy,floor+6.32,.076,6.16,height-7.08,'#a7b9c1');
          if(j===0||j===7)for(let vent=0;vent<4;vent++){
            box(x-.31,yy+.51,floor+6.62+vent*.35,.12,5.1,.18,'#476d79');
          }
        }
        for(let j=0;j<22;j++){
          const yy=y+1+j*2.41;
          box(x-.20,yy,floor+1.90,.41,.14,4.18,'#bdc9c8');
          if(j%5===1)box(x-.22,yy+.2,floor+3.15,.05,1.88,.27,'#ffe3a3');
        }
        const roof=floor+height;
        m.part(2,b);
        box(x-.36,y-.32,roof-.38,w+.72,d+.64,.60,'#c3d3d6','#e0e8e8');
        box(x+.48,y+.48,roof+.22,w-.96,d-.96,.09,'#b8c7ca','#c9d4d5');
        for(let j=1;j<d-1;j+=1.65)rect(x+.63,y+j,w-1.26,.065,roof+.335,'#b0bfc3');
        for(const xx of [x+.24,x+w-.55])box(xx,y+.20,roof+.24,.30,d-.4,.21,'#899fa6','#dfe9e7');
        for(const yy of [y+.25,y+d-.55])box(x+.30,yy,roof+.24,w-.6,.3,.21,'#899fa6','#dfe9e7');
        const equipmentW=Math.min(6.0,w*.32);
        for(let j=0;j<5;j++){
          const yy=y+5.0+j*9.2;
          roofFan(x+w*.22-equipmentW/2,yy,roof+.35,equipmentW);
          if((j+b)%3===0){
            const xx=x+w*.76-equipmentW/2;
            box(xx,yy-.4,roof+.35,equipmentW+1.05,5.4,1.7,'#869ba3','#bfcbd0');
            for(let slit=0;slit<7;slit++)rect(xx+.3,yy+slit*.62,equipmentW+.4,.22,roof+2.07,'#687e88');
          }else roofFan(x+w*.76-equipmentW/2,yy,roof+.35,equipmentW);
        }
        // Raised spine, skylight panes and regular joints.
        box(x+w*.45,y+2.0,roof+.34,w*.10,d-4,1.08,'#889ba4','#acbdc3');
        hall.roofAnchor=m.world([x+w*.50,y+d*.50,roof+1.43]);
        for(let j=0;j<9;j++)rect(x+w*.456,y+3.0+j*5.3,w*.084,3.7,roof+1.43,'#83afb5');
        // Walkway joins both equipment banks without crossing the raised central spine.
        for(const xx of [x+9.05,x+14.21]){
          rect(xx,y+1.28,1.52,d-2.56,roof+.352,'#78919f');
          for(const edge of [xx,xx+1.39])rect(edge,y+1.28,.13,d-2.56,roof+.376,'#d8bc84');
          for(let k=0;k<21;k++)rect(xx+.12,y+1.88+k*2.46,1.28,.071,roof+.37,'#bbcad0');
        }
        for(const yy of [y+.82,y+d-1.68])rect(x+9.05,yy,6.68,.88,roof+.375,'#78919f');
        for(let j=0;j<3;j++){
          const panelY=y+3+j*16;
          box(x+w*.94,panelY,roof+.34,.52,12.4,.38,'#76949f','#becbcd');
          for(let k=0;k<4;k++)box(x+w*.94-.1,panelY+1+k*3.0,roof+.32,.73,.15,.51,'#8298a0');
        }
        m.part(1,b);
        // Turquoise horizontal shading fins also identify the computing volumes.
        box(x+.38,y+d+.05,floor+5.12,w-.76,.47,.43,'#388b99','#87d0c8');
        box(x-.27,y+1,floor+5.12,.34,d-2,.42,'#388b99','#8dbdb7');
        box(x-.295,y+1,floor+5.26,.09,d-2,.16,'#78d9cd');
        box(x+.38,y+d+.52,floor+5.26,w-.76,.06,.16,'#78d9cd');
        for(let j=0;j<7;j++){
          const xx=x+1.15+j*(w-2.7)/7;
          box(xx,y+d+.15,floor+1.0,.19,.38,4.07,'#c6d0d0','#d8e2df');
        }
      }
      const envelope={id:'hall-'+b,x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity};
      for(let j=envelopeStart;j<m.faces.length;j++)for(const [px,py] of m.faces[j].points){
        envelope.x0=Math.min(envelope.x0,px);envelope.y0=Math.min(envelope.y0,py);
        envelope.x1=Math.max(envelope.x1,px);envelope.y1=Math.max(envelope.y1,py);
      }
      layout.buildings.push(envelope);
      {
        m.part(3,b);
        rect(x+.26,y+.26,w-.52,d-.52,floor+.94,'#607a89');
        for(let px=1;px<w;px+=1.85)rect(px,y+.55,.042,d-1.08,floor+.95,'#435d6d');
        for(let py=y+.68;py<7;py+=1.85)rect(x+.26,py,w-.52,.042,floor+.95,'#435d6d');
        box(x,y,floor+.9,w,.45,2.7,'#98aeb8','#d5e1e2');box(x,y+d-.35,floor+.9,w,.35,.72,'#97acb8','#cfdfdf');
        for(const xx of [x,x+w-.28])box(xx,y+.35,floor+.9,.28,d-.72,1.5,'#93aab7','#cedbdd');
        const lanes=clamp(Math.ceil(Math.sqrt(hall.symbols*.52)),1,6),rackCount=Math.ceil(hall.symbols/lanes);
        const rowD=(d-20)/rackCount,laneW=(w-3.4)/lanes,rackW=Math.min(laneW*.60,2.8);
        const demoLane=Math.floor((lanes-1)/2),demoRow=Math.min(rackCount-1,Math.floor(rackCount*.55));
        const waterRacks=[];
        let demo=null,waterRack=null;hall.rackPoints=[];hall.rowSources=[];
        for(let q=0;q<lanes;q++){
          const xx=x+1.7+q*laneW;
          m.part(3,b);m.group('it');
          if(q%2===0)rect(xx-.60,y+1.1,.22,d-16,floor+.97,'#4ca4a8');
          for(let j=0;j<rackCount;j++){
            if(q*rackCount+j>=hall.symbols)break;
            const yy=y+2.5+j*rowD,rackD=Math.min(rowD-.26,3.55);
            const sample=mix.length?globalThis.GridRackMix?.profileAt?.(mix,drawnRacks,shownRacks):null;
            const profile=typeof sample==='string'?sample:sample?.profile,style=rackTypes[profile];
            drawnRacks++;
            const rackKey=style?'rack:'+profile:'rack',at=[xx+rackW*.5,yy+rackD*.52,floor+4.14],id=q*rackCount+j;
            const min=m.world([xx,yy,floor+.97]),max=m.world([xx+rackW,yy+rackD,floor+4.13]);
            hall.rackPoints[id]={pos:m.world(at),key:rackKey,rowIndex:q,columnIndex:j,min,max};
            if(j===0&&q!==demoLane){
              // Each row has its own illustrative distribution panel at the service end.
              const dx=xx+.03,dy=-30.35,ww=Math.min(rackW+.28,laneW*.78),dd=1.54,bz=floor+.98;
              m.part(10,b,q);m.group('rowdist');
              box(dx,dy,bz,ww,dd,3.18,'#627c85','#acb9bc');box(dx+.12,dy+dd,bz+.28,ww-.24,.13,2.6,'#47616c','#82989b');
              for(let z=0;z<5;z++)box(dx+.22,dy+dd+.13,bz+.46+z*.40,ww-.44,.08,.14,'#b39b77');
              hall.rowSources[q]={pos:m.world([dx+ww*.5,dy+dd*.55,bz+3.2]),inlet:[dx+ww*.34,dy+dd*.55,bz+3.18]};
            }
            if(q===demoLane&&j===demoRow){mark('rack',at);hall.rackType=style?profile:null;hall.demoRackIndex=id;demo={xx,yy,depth:rackD,id};}
            const rackProfile=profile||project.rackStudy?.profile||'gb200';
            if(config.cooling!=='风冷'&&['gb200','gb300'].includes(rackProfile)){
              const branch={xx,yy,depth:rackD,id,row:q,profile:rackProfile};
              waterRacks.push(branch);
              if(!waterRack||id===demo?.id)waterRack=branch;
            }
            m.part(4,b,id);m.group(rackKey);
            box(xx,yy,floor+.96,rackW,rackD,3.15,'#2e4959','#6c858e');
            // Shallow door insets and the equipment light bar stay on the same
            // pick ID as the cabinet. Opening one replaces this shell with its rig.
            const door=(left,right,low,high,tone)=>{
              const px=xx-.012;
              face([[px,left,low],[px,left,high],[px,right,high],[px,right,low]],tone);
            };
            for(let u=0;u<6;u++){
              const base=floor+1.12+u*.464;
              door(yy+.13,yy+rackD-.13,base,base+.39,'#142b39');
            }
            door(yy+.18,yy+rackD*.52,floor+3.98,floor+4.04,style?.[1]||'#78d9cd');
            box(xx+.15,yy-.02,floor+2.98,rackW-.3,.09,.12,'#63c4c5');
            rect(xx+.25,yy+.23,rackW-.5,rackD-.38,floor+4.12,'#304b57');
            rect(xx+.12,yy+.10,rackW-.24,style?Math.min(.46,rackD*.24):.16,floor+4.14,style?style[1]:'#78d9cd');
            for(let v=0;v<3;v++)rect(xx+.36,yy+.58+v*.50,rackW-.72,.13,floor+4.14,'#71878b');
          }
        }
        m.part(3,b);
        m.group('it');
        m.part(12,b);
        // Service ladders, rack branches and overhead ducts follow the selected cooling system.
        for(let q=0;q<lanes;q++){
          const xx=x+1.7+(q+1)*laneW-.78;
          if(!waterRacks.some(r=>r.row===q)||config.cooling==='混合冷却'&&q%2===1){
            box(xx-.33,y+2.7,floor+4.85,.73,d-19.4,.50,'#869ba3','#bbc4bf');
            for(let yy=y+4;yy<y+d-17;yy+=5.1)box(xx-.45,yy,floor+4.60,.96,.95,.25,'#71878c','#b7c6c7');
          }
        }
        m.part(3,b);
        // The service gallery shares the hall footprint with the IT rows.
        // Cutaway devices are schematic footprints; equipment counts come from the design.
        const z=floor+.99;
        box(.42,7.0,z,w-.84,15.5,.16,'#5b7178','#819494');
        for(const px of [7.85,16.5])box(px,7.2,z+.16,.23,15.05,1.06,'#70828a','#b2c0bf');
        box(.5,14.5,z+.17,w-1,.18,.8,'#7f9197','#cad3ce');
        const conversion=config.architecture==='SST 800V 直流'?'sst':config.architecture==='交流 UPS'||!config.architecture?'ups':config.architecture==='800V 直流'?'800v':'hvdc';
        const cells=[
          ...(conversion==='sst'?[]:[['transformer',1.1,8.0,5.6,4.8]]),['switchgear',8.65,8.05,6.3,4.6],[conversion,17.15,7.9,6.45,5.0],
          ['air',1.1,15.45,7.1,5.45]
        ];
        if(config.cooling!=='风冷')cells.push(['liquid',10.05,15.55,6.6,5.15]);
        for(const [key,px,py,bw,bd] of cells){
          m.group(key);
          if(key===(waterRack?'liquid':'air')){
            const rear=py+bd,mid=px+bw*.50;
            const sockets=[-.30,.30].map(delta=>[mid+delta,rear+.12,z+2.05]);
            hall.facilityWater=sockets.map(m.world);
            for(const socket of sockets)beam([socket[0],rear,socket[2]],socket,.13,'#7faaa8',6);
            // Each captured centerline also produces the colored pipe in this equipment's mesh.
            function waterPipe(points,radius,tone){
              for(let k=1;k<points.length;k++)beam(points[k-1],points[k],radius,tone,8);
              return points.map(m.world);
            }
            if(key==='liquid'){
              const a=mid-.94,b=mid+.94,level=z+3.36,cold='#54ada9',warm='#ae86aa';
              const primaryY=rear-.68,secondaryY=rear-1.57;
              const primaryCold=[a,primaryY,level],secondaryCold=[a,secondaryY,level];
              const primaryWarm=[b,primaryY,level],secondaryWarm=[b,secondaryY,level];
              // A cutaway plate pack. Distinct pairs of ports serve the gallery
              // and the rack. Its tie rods are clear of both hydraulic channels.
              for(let j=0;j<12;j++)box(a+.08+j*.15,secondaryY-.21,level-.57,.070,1.31,1.04,
                j%2?'#7d978e':'#968877',j%2?'#c9d4d5':'#d6ab79');
              for(const xx of [a,b]){
                box(xx-.06,secondaryY-.27,z+2.45,.12,1.43,1.48,'#526d7a','#96aab0');
                for(const dy of [secondaryY-.17,primaryY+.17])for(const h of [level-.43,level+.40])
                  beam([xx-.15,dy,h],[xx+.15,dy,h],.064,'#a7b9c1',6);
              }
              for(const dy of [secondaryY-.17,primaryY+.17])
                beam([a,dy,level+.40],[b,dy,level+.40],.045,'#849da4',6);
              waterPipe([primaryCold,primaryWarm],.080,cold);
              waterPipe([secondaryWarm,secondaryCold],.080,warm);
              const supplyX=px+1.03,returnX=px+bw-1.03,pumpY=py+2.20;
              for(const [xx,xx2,tone] of [[a,supplyX,cold],[b,returnX,warm]]){
                // Primary isolation valve and union, with the handwheel facing the aisle.
                const valve=z+2.69;
                for(const h of [valve-.23,valve+.16])cylinder(xx,rear+.12,h,.195,.070,'#71868b','#bfcbd0',8);
                cylinder(xx,rear+.12,valve-.16,.16,.32,'#416773',tone,10);
                beam([xx,rear+.12,valve],[xx,rear+.37,valve],.059,'#b89068',6);
                beam([xx,rear+.37,valve],[xx,rear+.425,valve],.15,tone,10);
                // Flanges and feet sit on the secondary lines themselves.
                for(const sign of [-1,1]){
                  const y0=pumpY+sign*.54;
                  beam([xx2,y0-.052,level],[xx2,y0+.052,level],.225,'#9caeb3',10);
                  box(xx2-.21,y0-.08,z+2.45,.42,.16,.74,'#596d75','#96aab0');
                }
              }
              // Inline pump on the supply branch and a removable filter on the return branch.
              cylinder(supplyX,pumpY,level-.20,.405,.395,'#346e73','#78a998',14);
              cylinder(supplyX,pumpY,level+.195,.36,.075,'#bfcbd0','#d3dcdd',12);
              cylinder(supplyX,pumpY,level+.27,.26,.53,'#344f5c','#6d818a',12);
              for(let j=0;j<9;j++){
                const angle=TAU*j/9;
                cylinder(supplyX+.268*Math.cos(angle),pumpY+.268*Math.sin(angle),level+.29,.032,.47,'#849da4','#bfcbd0',4);
              }
              cylinder(supplyX,pumpY,level+.80,.31,.075,'#719197','#9caeb3',12);
              cylinder(returnX,pumpY,z+2.53,.30,.99,'#60828c','#a1b6bc',12);
              cylinder(returnX,pumpY,z+3.52,.36,.11,'#a7b9c1','#d3dcdd',12);
              box(returnX-.17,pumpY-.05,z+3.63,.34,.10,.065,'#516671');
              for(const x0 of [supplyX,returnX])
                cylinder(x0,pumpY,z+2.45,.38,.085,'#72888a','#bfcbd0',10);
              box(supplyX-.19,pumpY-.18,z+2.53,.38,.36,.64,'#647b83');
              hall.coolingPaths={
                rackIndex:waterRack.id,profile:waterRack.profile,
                primarySupply:waterPipe([sockets[0],[a,rear+.12,sockets[0][2]],[a,rear+.12,level],primaryCold],.10,cold),
                primaryReturn:waterPipe([primaryWarm,[b,rear+.12,level],[b,rear+.12,sockets[1][2]],sockets[1]],.10,warm),
                // Separate gallery exits avoid the old coincident supply/return run.
                supplyLead:[secondaryCold,[supplyX,secondaryY,level],[supplyX,py+1.02,level]],
                returnLead:[secondaryWarm,[returnX,secondaryY,level],[returnX,py+.45,level]]
              };
            }else{
              // The facility water passes through the CRAH coil, then returns to the same outdoor unit.
              const x0=px+.58,x1=px+bw-.58,face=rear+.30,portZ=sockets[0][2],low=portZ-.45;
              hall.coilWater=waterPipe([sockets[0],[sockets[0][0],rear+.12,portZ+.80],[x0,rear+.12,portZ+.80],
                [x0,face,portZ+.80],[x1,face,portZ+.80],[x1,face,portZ+.32],[x0,face,portZ+.32],
                [x0,face,low],[x1,face,low],[x1,rear+.12,low],[sockets[1][0],rear+.12,low],sockets[1]],.074,'#b39c7c');
            }
          }
          box(px-.16,py-.16,z+.16,bw+.32,bd+.32,.36,'#607178','#a1aeae');
          if(key==='transformer'){
            box(px+.49,py+.32,z+.53,bw-.98,bd-.64,2.15,'#748c92','#aab3ae');
            for(let j=0;j<7;j++)box(px,py+.32+j*.57,z+.70,bw,.18,1.85,'#8c9f9c','#bcc7bc');
            for(let j=0;j<3;j++){const xx=px+bw*(j+.5)/3;cylinder(xx,py+bd*.50,z+2.67,.22,1.26,'#8f8273','#b9af91',9);
              for(let k=0;k<3;k++)cylinder(xx,py+bd*.50,z+2.9+k*.3,.36,.13,'#a09279','#c4b89c',9);
              cylinder(xx,py+1.30,z+2.67,.21,.58,'#809497','#bcbbb0',8);cylinder(xx,py+1.30,z+3.03,.28,.10,'#98a8a8','#bec3b9',8);}
          }else if(key==='liquid'){
            const rear=py+bd;
            box(px,py,z+.53,bw,bd,1.92,'#3e636e','#687f86');
            for(const xx of [px+.10,px+bw-1.94]){
              box(xx,rear,z+.67,1.84,.072,1.64,'#60838c','#94abb5');
              controller(xx+.17,rear+.072,z+1.63,1.4,'#78d9cd');
              for(let j=0;j<4;j++)box(xx+.18,rear+.07,z+.84+j*.14,1.45,.05,.058,'#304b57');
            }
            for(const xx of [px,px+bw-.10])for(const yy of [py,rear-.10])
              box(xx,yy,z+2.45,.10,.10,1.59,'#849da4','#d3dcdd');
            box(px,py,z+4.04,bw,.105,.10,'#93abb1','#bfcbd0');
            for(const xx of [px,px+bw-.10])box(xx,py,z+4.04,.10,bd,.095,'#849da4','#c3d3d6');
            if(!waterRack)box(px,py,z+4.14,bw,bd,.095,'#89a3a4','#c3d3d6');
          }else if(key==='air'){
            box(px,py,z+.53,bw,bd,2.85,'#587681','#adbcc2');
            for(const xx of [px+.12,px+bw-.25])box(xx,py+.16,z+3.38,.13,bd-.32,.067,'#8298a2','#c9d4d5');
            for(let j=0;j<9;j++)box(px-.06,py+.33,z+.85+j*.25,.12,bd-.66,.11,'#355869','#92aab5');
            m.group('fan');
            for(let j=0;j<2;j++){const xx=px+bw*(j+.5)/2,yy=py+bd*.5,rr=1.30;
              if(j===0)mark('fan',[xx,yy,z+3.71]);
              axialFan(xx,yy,z+3.38,rr,.24);
            }
            m.group('air');
            box(px+.17,py+bd,z+.84,bw-.34,.038,2.18,'#2f4957');
            for(let j=0;j<26;j++)box(px+.24+j*.26,py+bd+.035,z+.93,.045,.045,1.99,'#748892','#8fa6ad');
            for(const xx of [px+.07,px+bw-.21])box(xx,py+bd,z+.63,.14,.15,2.65,'#98a7af','#dce2df');
          }else{
            const panels=key==='switchgear'?5:key==='sst'?2:3;
            const side=key==='ups'?'#606e83':key==='sst'?'#5f898a':key==='hvdc'||key==='800v'?'#758997':'#7d8585';
            for(let j=0;j<panels;j++){const xx=px+j*bw/panels,ww=bw/panels-.11;
              box(xx,py,z+.53,ww,bd,3.20,side,'#aab8ba');
              const yy=py+bd,sw=key==='switchgear';
              box(xx+.035,yy,z+.59,ww-.07,.08,3.05,'#394e5b','#acbdc3');
              box(xx+.075,yy+.08,z+2.53,ww-.15,.04,1.06,side,'#9caeb3');
              controller(xx+ww*.13,yy+.12,z+2.82,ww*.74,sw?'#f6d697':'#78d9cd');
              if(sw){
                box(xx+.075,yy+.08,z+.66,ww-.15,.05,1.81,'#687b83','#9caeb3');
                box(xx+.17,yy+.13,z+1.74,ww-.34,.08,.45,'#243844');
                box(xx+.26,yy+.21,z+1.84,ww-.52,.12,.13,'#92aab5','#cad3d3');
                for(let k=0;k<3;k++)box(xx+.17,yy+.13,z+.86+k*.14,ww-.34,.05,.065,'#354952');
              }else{
                // Removable power modules with paired extraction handles and louvers.
                for(let k=0;k<4;k++){
                  const zz=z+.70+k*.445;
                  box(xx+.10,yy+.08,zz,ww-.20,.085,.386,'#738d99','#a7b9c1');
                  for(const dx of [.19,ww-.26])box(xx+dx,yy+.162,zz+.062,.07,.093,.26,'#263c49');
                  for(let j=0;j<2;j++)box(xx+.36,yy+.165,zz+.09+j*.115,ww-.89,.02,.063,'#253c49');
                  box(xx+ww-.45,yy+.165,zz+.16,.075,.025,.08,'#78d9cd');
                }
              }
              const ventY=py+bd-1.58;
              rect(xx+.16,ventY,ww-.32,1.22,z+3.738,'#273c49');
              for(let k=0;k<6;k++)rect(xx+.16,ventY+.10+k*.19,ww-.32,.074,z+3.752,'#879da5');
              box(xx+.16,py+.35,z+3.73,ww-.32,.61,.044,'#607585','#93abb1');
              rect(xx+.25,py+.48,ww-.5,.095,z+3.78,sw?'#f6d697':key==='ups'?'#97cdda':'#78d9cd');
            }
            // Cable glands share the exact input and output riser coordinates below.
            const glands=key==='switchgear'?[[11.42,10.78,.13],[11.9,10.3,.11]]:[[20.2,10.3,.21],[19.5,9.5,.23]];
            for(const [gx,gy,hh] of glands){
              cylinder(gx,gy,z+3.73,.25,hh*.55,'#48626c','#849da4',10);
              cylinder(gx,gy,z+3.73+hh*.55,.187,hh*.45,'#b89068','#cda661',8);
            }
            for(let k=0;k<3;k++){
              box(px-.045,py+.23+k*bd*.32,z+.71,.045,bd*.27,2.76,'#364b57');
              for(let v=0;v<8;v++)box(px-.079,py+.23+k*bd*.32,z+.91+v*.31,.046,bd*.27,.16,'#637b89','#92aab5');
            }
          }
          // Keep the cutaway pump and the lower service panels in the close-up.
          const focusHeight=key==='transformer'?3.55:key==='liquid'?3.14:3.22;
          mark(key,key==='air'?[px+bw*.51,py+.30,z+3.39]:[px+bw*.50,py+bd*.58,z+focusHeight]);
        }
        m.group('it');
        // The representative branch is continuous from its source to a particular enclosure.
        // All routes and redundant feed labels are local schematic assumptions.
        if(demo){
          const rx=demo.xx,ry=demo.yy,rd=demo.depth,rear=ry+rd,rTop=floor+4.13;
          const ac=conversion==='ups',pA=rx+.17,pB=rx+rackW-.17,pY=rear+.16,netY=ry+.38;
          const rowX=clamp(rx-.35,1.0,20.5),rowY=3.4,rowW=3.35,rowD=2.7,rowTop=z+4.30;
          const tHigh=z+5.25,powerX=rx+rackW+.42,dataX=rx-.61;
          // Freestanding row distribution equipment: warm breaker covers for AC, guarded +/- bars for DC.
          m.part(10,b,demoLane);m.group('rowdist');box(rowX-.16,rowY-.14,z+.04,rowW+.32,rowD+.28,.26,'#617781','#95a6a5');
          box(rowX,rowY,z+.30,rowW,rowD,4.0,ac?'#63778a':'#557b83','#abbcbd');
          for(let k=0;k<2;k++){
            const px=rowX+k*rowW/2+.10,ww=rowW/2-.19;
            box(px,rowY+rowD-.01,z+.57,ww,.15,3.41,'#405768','#78929a');
            for(let j=0;j<5;j++)box(px+.16,rowY+rowD+.13,z+.95+j*.42,ww-.34,.11,.20,ac?'#d9b174':k?'#82abc5':'#bc8f78');
            box(px+.20,rowY+rowD+.13,z+3.30,ww-.4,.1,.31,'#89c1be');
          }
          for(let j=0;j<6;j++)rect(rowX+.2,rowY+.23+j*.34,rowW-.4,.1,rowTop+.02,'#708a92');
          mark('rowdist',[rowX+rowW*.55,rowY+rowD*.55,rowTop+.05]);hall.rowSources[demoLane]={pos:hall.points.rowdist};m.part(5,b,demo.id);
          // A/B outlet strips or DC branch bars are mounted just outside the rack rear side.
          m.group('pdu');
          for(const [px,tone] of [[pA,'#e2aa6e'],[pB,'#85b9ce']]){
            box(px-.12,pY-.05,z+.25,.24,.26,3.05,'#374d59',tone);
            for(let j=0;j<7;j++)box(px-.09,pY+.20,z+.47+j*.34,.18,.08,.15,tone);
            cylinder(px,pY+.08,rTop+.04,.15,.19,'#516873',tone,8);
          }
          // Rack power shelf: two cassettes with a rear handle, status strip and intake perforations.
          const serviceY=rear+.35,serviceW=Math.max(.95,rackW-.5),sx=rx+(rackW-serviceW)/2;
          m.group('psu');box(sx-.08,serviceY-.22,rTop-.96,serviceW+.16,.85,1.17,'#435b66','#a9b7b7');
          for(let j=0;j<2;j++){
            const xx=sx+j*serviceW/2,ww=serviceW/2-.05;
            box(xx,serviceY+.49,rTop-.80,ww,.25,.79,'#81969b','#bec8c7');
            for(let k=0;k<4;k++)box(xx+.08+k*Math.max(.09,(ww-.2)/4),serviceY+.75,rTop-.59,.055,.05,.30,'#3b545d');
            box(xx+.04,serviceY+.78,rTop-.22,ww-.08,.08,.065,'#8fd8c9');
            rect(xx+.07,serviceY-.10,Math.max(.10,ww-.14),.57,rTop+.235,'#889a9d');
            for(let k=0;k<4;k++)rect(xx+.11,serviceY-.03+k*.105,Math.max(.10,ww-.22),.045,rTop+.241,'#445d66');
            box(xx+.11,serviceY+.32,rTop+.245,Math.max(.15,ww-.22),.16,.12,j?'#86bcb6':'#bc956a');
            beam([xx+.08,serviceY+.78,rTop-.53],[xx+ww-.08,serviceY+.78,rTop-.53],.045,'#c1ccc7',5);
          }
          mark('psu',[sx+serviceW*.52,serviceY+.35,rTop+.23]);
          // Demarcation/power tap box is a separate, identifiable pick target on the overhead branch.
          const tapY=rear+1.36;
          m.group('pdu');box(powerX-.30,tapY-.43,tHigh-.49,.65,.87,.50,'#767c77','#d1ac78');
          box(powerX+.22,tapY-.28,tHigh-.49,.17,.55,.35,'#9c967f','#d6b77f');mark('pdu',[powerX,tapY,tHigh+.03]);
          // Dedicated data equipment: top-of-rack switch, copper access and an overhead fiber uplink.
          m.group('network');box(rx-.07,ry-.32,rTop+.04,rackW+.14,1.05,.57,'#526878','#94abb5');
          for(let k=0;k<6;k++){
            const xx=rx+.06+k*(rackW-.12)/6;
            box(xx,ry-.36,rTop+.15,Math.max(.1,(rackW-.35)/6),.10,.19,'#273d49');
            rect(xx,ry-.22,(rackW-.35)/6,.11,rTop+.625,k<3?'#c4a1d7':'#92bcb4');
          }
          mark('network',[rx+rackW*.49,ry+.13,rTop+.64]);
          // Short NIC patch lead and panel at the rack rear; the separate optical uplink terminates at the row patch field.
          const opticX=clamp(rowX-3.30,.30,20),opticY=3.4;
          box(opticX,opticY,z+.27,2.20,2.2,3.94,'#58697d','#9aa8b7');
          for(let q=0;q<5;q++){box(opticX+.14,opticY+2.2,z+.88+q*.57,1.92,.14,.34,'#425267');for(let k=0;k<5;k++)box(opticX+.22+k*.35,opticY+2.32,z+.98+q*.57,.20,.06,.12,'#c9aad8');}
          function ladder(x1,y1,x2,y2,alt,half,tone){
            const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy);if(len<.4)return;
            const nx=-dy/len,ny=dx/len,rail=(s,zz,r,col)=>beam([x1+nx*s,y1+ny*s,zz],[x2+nx*s,y2+ny*s,zz],r,col,4);
            rail(-half,alt,.083,tone);rail(half,alt,.083,tone);
            const steps=Math.max(1,Math.floor(len/1.15));
            for(let j=0;j<=steps;j++){const t=j/steps,xx=x1+t*dx,yy=y1+t*dy;
              beam([xx-nx*half,yy-ny*half,alt],[xx+nx*half,yy+ny*half,alt],.056,tone,4);
              if(j%5===0){
                beam([xx-nx*half,yy-ny*half,alt-.11],[xx+nx*half,yy+ny*half,alt-.11],.09,'#b7c5c2',4);
                for(const side of [-1,1])beam([xx+side*nx*half,yy+side*ny*half,alt],[xx+side*nx*half,yy+side*ny*half,alt+.66],.042,'#87999e',4);
              }
            }
          }
          m.part(12,b);m.group('it');
          const fromRowX=rowX+rowW*.68,fromRowY=rowY+rowD*.51;
          const trunkY=6.40;
          ladder(3.8,trunkY,20.4,trunkY,tHigh-.22,.32,'#9a9382');
          ladder(3.8,10.3,20.2,10.3,tHigh-.22,.30,'#9a9382');ladder(20.2,10.3,20.2,trunkY,tHigh-.22,.30,'#9a9382');
          if(conversion!=='sst')ladder(3.8,10.3,3.8,trunkY,tHigh-.22,.30,'#9a9382');
          ladder(fromRowX,fromRowY,powerX,fromRowY,tHigh-.22,.33,'#a49881');
          ladder(dataX,opticY+.92,opticX+1.05,opticY+.92,tHigh+.36,.29,'#8b9aab');
          // Independent rack-side supports carry the power ladder and the communications basket.
          for(const [rail,other,yy,height] of [[powerX,powerX+.48,tapY+1.30,tHigh],[dataX,dataX-.35,opticY+.90,tHigh+.58]]){
            beam([other,yy,z],[other,yy,height+.62],.094,'#9cadad',4);
            beam([other,yy,height+.62],[rail,yy,height+.62],.08,'#b3c1c2',4);
            beam([rail,yy,height+.62],[rail,yy,height-.20],.052,'#7e9296',4);
          }
          ladder(powerX,tapY,powerX,fromRowY,tHigh-.22,.33,'#a49881');
          ladder(dataX,netY,dataX,opticY+.92,tHigh+.36,.29,'#8b9aab');
          // Two continuous adjacent feeders branch at the overhead tap, then descend to the two rack strips.
          const paths={conversion,rackIndex:demo.id},port=(p)=>m.world(p);
          hall.powerPaths=paths;
          // Local cable centerlines feed both the solid geometry and the journey. Internal passages are separate.
          function powerCable(key,points,radius,tone){
            m.trace(points,9,radius,tone);paths[key]=points.map(port);
          }
          const wall=[24.19,y+d+.06,z+.82],elbow=[24.19,21.89,z+.82],ceiling=tHigh+.72;
          const incomer=[11.42,10.78,z+3.86],out=[11.90,10.3,z+3.84],primary=[3.90,10.40,z+3.93],secondary=[3.90,9.30,z+3.25];
          const convertIn=[20.2,10.3,z+3.94],convertOut=[19.5,9.5,z+3.96],rowIn=[fromRowX,fromRowY,rowTop+.04];
          paths.entry=port(wall);paths.switchInside=[incomer,[11.42,10.65,z+3.14],[11.9,10.3,z+3.14],out].map(port);
          box(23.82,y+d-.16,z+.38,.73,.36,.86,'#697d84','#a1adb0');
          ladder(24.19,21.89,24.19,13.64,ceiling-.23,.30,'#88959a');ladder(24.19,13.64,11.42,13.64,ceiling-.23,.30,'#88959a');
          powerCable('roomIn',[wall,elbow,[24.19,21.89,ceiling],[24.19,13.64,ceiling],[11.42,13.64,ceiling],[11.42,10.78,ceiling],incomer],.13,'#a99c79');
          if(conversion==='sst'){
            powerCable('toConverter',[out,[out[0],out[1],tHigh],[20.2,10.3,tHigh],convertIn],.14,'#bc985f');
          }else{
            powerCable('toTransformer',[out,[out[0],out[1],tHigh],[3.90,10.3,tHigh],[3.90,10.40,tHigh],primary],.14,'#bc985f');
            paths.transformerInside=[primary,[primary[0],primary[1],z+2.03],[secondary[0],secondary[1],z+1.85],secondary].map(port);
            powerCable('toConverter',[secondary,[3.90,9.30,tHigh],[3.90,trunkY,tHigh],[20.2,trunkY,tHigh],[20.2,10.3,tHigh],convertIn],.14,'#bc985f');
          }
          paths.converterInside=[convertIn,[20.2,10.3,z+2.84],[19.5,9.5,z+2.84],convertOut].map(port);
          const rowInlets=hall.rowSources.map((row,q)=>q===demoLane?rowIn:row.inlet);
          const feedEdges=new Set(),feedX=convertOut[0],trayZ=tHigh+.22;
          paths.rows=hall.rowSources.map((row,q)=>{
            const inlet=rowInlets[q];
            const tees=[...new Set(rowInlets.map(p=>p[0]))].filter(v=>(v-feedX)*(v-inlet[0])<=0&&v!==feedX)
              .sort((a,b)=>inlet[0]>=feedX?a-b:b-a);
            const input=[convertOut,[feedX,convertOut[1],trayZ],[feedX,trunkY,trayZ],...tees.map(x=>[x,trunkY,trayZ]),[inlet[0],inlet[1],trayZ],inlet];
            for(let j=1;j<input.length;j++){
              const a=input[j-1],end=input[j],edge=a.join(',')+'>'+end.join(',');
              if(!feedEdges.has(edge)){m.trace([a,end],9,.12,'#cfad77');feedEdges.add(edge);}
            }
            const outputs={};
            for(const feed of ['A','B']){
              const source=row.pos,output=[source[0]+(feed==='A'?-.075:.075),source[1],source[2]+.035];
              outputs[feed]=[port(inlet),[output[0],output[1],output[2]-.12*hall.sz],output];
            }
            return {input:input.map(port),outputs};
          });
          for(const [sign,rail] of [[-1,pA],[1,pB]]){
            const lateral=powerX+sign*.12,off=sign*.15;
            m.trace([[fromRowX+off,fromRowY,rowTop+.04],[fromRowX+off,fromRowY,tHigh],[lateral,fromRowY,tHigh],[lateral,tapY,tHigh],[lateral,tapY,tHigh-.66],[rail,tapY,tHigh-.66],[rail,pY,tHigh-.66],[rail,pY,rTop+.23]],9,.095,sign<0?'#d4af71':'#a98e6c');
            m.trace([[rail,pY,rTop-.12],[rail,pY+.31,rTop-.12],[sx+serviceW*(sign<0?.25:.75),pY+.31,rTop-.12],[sx+serviceW*(sign<0?.25:.75),serviceY+.48,rTop-.12]],9,.065,'#cdac76');
          }
          const entry=rx+rackW*.76;
          m.trace([[entry,rear+.100,rTop-1.4],[entry,rear+.47,rTop-1.4],[rx+rackW+.10,rear+.47,rTop-1.4],[rx+rackW+.10,netY,rTop-1.4],[rx+rackW+.10,netY,rTop+.34],[rx+rackW-.05,netY,rTop+.34]],14,.075,'#adb0cd');
          m.trace([[rx+.21,netY,rTop+.55],[rx+.21,netY,tHigh+.52],[dataX,netY,tHigh+.52],[dataX,opticY+.9,tHigh+.52],[opticX+1.05,opticY+.9,tHigh+.52],[opticX+1.05,opticY+.9,z+4.28]],13,.13,'#a78acc');
          // Liquid lines run on a third offset, with separate supply and return terminations at the rack manifold.
          if(waterRack){
            const exchanger=hall.coolingPaths;
            hall.coolingByRack={};
            for(const r of waterRacks)hall.coolingByRack[r.id]={rackIndex:r.id,profile:r.profile,
              primarySupply:exchanger.primarySupply,primaryReturn:exchanger.primaryReturn};
            // Split central headers and row spines at real tees. Each common pipe is drawn once.
            const through=(values,start,end)=>[...new Set(values)].filter(v=>(v-start)*(v-end)<=0&&v!==start)
              .sort((a,b)=>end>=start?a-b:b-a);
            for(const isReturn of [false,true]){
              // A returning row can cross the supply riser in plan view. Keep
              // the two elevations distinct right up to the rack downcomers.
              const level=tHigh-(isReturn?.47:.80);
              const hx=isReturn?9.6:9.2,hy=isReturn?7.10:6.75,offset=isReturn?.87:.55;
              const lead=isReturn?exchanger.returnLead:exchanger.supplyLead,port=lead.at(-1);
              const railX=r=>r.xx+rackW+.93+(isReturn?.27:0),teeY=r=>r.yy+r.depth+offset;
              const rows=waterRacks.map(railX),drawn=new Set();
              for(const r of waterRacks){
                const sx=railX(r),ty=teeY(r),z=rTop-(isReturn?.82:.55);
                const path=[...lead,[port[0],port[1],level],[hx,port[1],level],[hx,hy,level],
                  ...through(rows,hx,sx).map(rx=>[rx,hy,level]),
                  ...through(waterRacks.filter(other=>other.row===r.row).map(teeY),hy,ty).map(ry=>[sx,ry,level]),
                  [sx,ty,z],[r.xx+rackW+.01,ty,z]];
                if(isReturn)path.reverse();
                hall.coolingByRack[r.id][isReturn?'return':'supply']=path.map(m.world);
                for(let k=1;k<path.length;k++){
                  const a=path[k-1],end=path[k],key=a.join(',')+'>'+end.join(',');
                  if(drawn.has(key))continue;
                  drawn.add(key);m.trace([a,end],isReturn?12:10,.11,isReturn?'#ae86aa':'#54ada9');
                }
              }
            }
            hall.coolingPaths=hall.coolingByRack[waterRack.id];
          }
          // Air travels through the supply plenum then the adjacent cold aisle to the representative rack intake.
          const low=z+.41,aisle=rx-.39;
          m.trace([[4.65,18.0,z+3.75],[4.65,18.0,z+4.33],[.76,18.0,z+4.33],[.76,5.2,z+4.33],[.76,5.2,low],[aisle,5.2,low],[aisle,ry+rd*.45,low],[rx-.04,ry+rd*.45,z+.80]],11,.17,'#719db5');
        }
        m.part(12,b);m.group('it');
        const header=y+1.25;
        box(x+.65,header,floor+4.65,w-1.30,.48,.55,'#a87e54','#cda661');
        for(let i=0;i<3;i++)box(x+.74+i*(w-1.8)/3,header+.1,floor+1,.44,.22,3.65,'#879ca1');
        for(let j=0;j<4;j++){
          // The final portal spans the service aisle rather than the open fan and CDU bays.
          const yy=j===3?14.58:y+3+j*(d-6)/3;
          box(x+.12,yy,floor+1.0,.36,.36,5.3,'#c6d6d8');box(x+w-.49,yy,floor+1.0,.36,.36,5.3,'#bfced3');
          beam([x+.28,yy+.16,floor+6.15],[x+w-.28,yy+.16,floor+6.15],.135,'#a7c4c8',4);
        }
      }
    }
    m.setTransform(null);m.part(0);
    const middle=plan.dims[Math.floor((halls-1)/2)];anchors.it=middle.roofAnchor;
    // Plant yard: fan openings, service panels, piping, physically separate from the hall roofs.
    m.group('cooling');
    const chillCount=coolingUnitCount(config)/2,coolingBounds={},coolingParts={};
    const chW=29/chillCount-1.1,chD=10.7;
    for(let r=0;r<2;r++)for(let j=0;j<chillCount;j++){
      const x=29+j*(chW+1.1),y=-33+r*13,key='cooling-unit-'+(r*chillCount+j+1);
      // Center of the first fan hub is on the rendered unit and remains distinct from its neighbors.
      anchors[key]=[x+chW/2,y+2.72,4.50];
      coolingParts[key]={fan:anchors[key]};
      coolingBounds[key]={min:[x-.2,y-.2,.43],max:[x+chW+.2,y+chD+.2,4.50]};
      layout.equipment.push(rectFootprint('chiller-'+r+'-'+j,x-.20,y-.20,chW+.40,chD+.40));
      m.group('none');shadow(x-.20,y-.20,chW+.4,chD+.4,.42,'#687c81');
      m.group(key);box(x-.2,y-.2,.43,chW+.4,chD+.4,.48,'#74848a','#a8b7b8');
      box(x,y,.91,chW,chD,3.0,'#77919b','#adbcbe');
      box(x-.05,y+chD-.08,3.52,chW+.1,.20,.26,'#6d818a','#c9d4d5');
      box(x-.14,y+.18,1.05,chW+.28,chD-.36,.16,'#4d6978','#869ba3');
      for(const xx of [x-.135,x+chW-.04]){
        for(const dy of [.10,chD*.5-.09,chD-.27])box(xx,y+dy,1.17,.175,.17,2.79,'#96aab0','#dce2df');
        box(xx,y+.10,3.40,.175,chD-.20,.18,'#a7b9c1','#d3dcdd');
      }
      const faceY=y+chD;
      for(const [start,w] of [[.055,.49],[.57,.37]]){
        const xx=x+chW*start,ww=w*chW;
        box(xx,faceY,1.96,ww,.045,1.43,'#2e4959','#839ba4');
        box(xx+.055,faceY+.045,2.02,ww-.11,.05,1.31,'#66808c','#97acb5');
        if(start<.5)controller(xx+ww*.15,faceY+.09,2.48,Math.min(ww*.70,1.65),'#78d9cd');
        else for(let k=0;k<4;k++)box(xx+.16,faceY+.09,2.23+k*.21,ww-.32,.045,.093,'#304b57');
      }
      // The two banks of the air-side exchanger occupy the visible service face.
      for(let bank=0;bank<2;bank++){
        const start=y+.54+bank*4.98,depth=4.63;
        box(x-.06,start,1.32,.12,depth,1.94,'#263d47');
        for(let i=0;i<8;i++){
          const z0=1.44+i*.24;
          face([[x-.061,start,z0],[x-.061,start,z0+.06],[x-.061,start+depth,z0+.06],[x-.061,start+depth,z0]],'#56747c');
        }
        for(let fin=0;fin<10;fin++){
          const fy=start+.20+fin*.46;
          box(x-.11,fy,1.39,.075,.065,1.79,'#81969f','#acc0bc');
          if(bank===0&&fin===5)coolingParts[key].exchanger=[x-.11,fy+.0325,2.29];
        }
        for(const zz of [1.30,3.21])box(x-.13,start,zz,.15,depth,.085,'#788f99','#a7b9c1');
      }
      const rad=Math.min(chW*.40,2.1);
      for(let f=0;f<2;f++){
        const cx=x+chW/2,cy=y+2.72+f*5.2;
        box(x+.14,cy-2.45,3.91,chW-.28,4.90,.065,'#67808a','#90a5ae');
        axialFan(cx,cy,3.975,rad+.13,.345);
        for(const xx of [x+.25,x+chW-.40])for(const off of [-2.26,2.11])
          rect(xx,cy+off,.15,.15,3.985,'#48626c');
      }
    }
    m.group('cooling');
    const headers=[];
    function utility(id,kind,points,radius,hex,animated=false){
      layout.utilities.push({id,kind,points,radius});
      // The centerline has a physical sheath, even when route animation is filtered
      // out by the inspection view. The outer trace carries the selected flow.
      const casing=kind==='power'?'#a98150':kind==='return'?'#a88599':'#528c94';
      for(let j=1;j<points.length;j++){
        const start=points[j-1],end=points[j];
        if(Math.hypot(...difference(end,start))<1e-6)continue;
        beam(start,end,animated?radius*.93:radius,animated?casing:hex,6);
      }
      if(animated)m.trace(kind==='return'?[...points].reverse():points,kind==='return'?12:kind==='power'?9:10,radius,hex);
    }
    // Supply and return remain separate on the west side of the plant. Short branches land on individual units.
    for(let side=0;side<2;side++){
      const kind=side?'return':'supply',tone=side?'#ae92a2':'#78aaa9',hx=27.47+side*.57,z=1.29+side*.36;
      const header=[hx,-5.33-side*.62,z];headers.push(header);
      const rowTees=[0,1].map(row=>[hx,(-33+row*13)+chD+.52+side*.45,z]);
      utility('plant-'+kind,kind,[...rowTees,header],.16,tone);
      for(let row=0;row<2;row++){
        const y=-33+row*13,front=y+chD,manifold=front+.52+side*.45;
        const taps=Array.from({length:chillCount},(_,j)=>[29+j*(chW+1.1)+chW*.40+side*.36,manifold,z]);
        utility('header-'+kind+'-'+row,kind,[rowTees[row],...taps],.13,tone);
        for(let j=0;j<chillCount;j++){
          const branchX=taps[j][0];
          const key='cooling-unit-'+(row*chillCount+j+1),port=[branchX,front,z];
          m.group(key);coolingParts[key][kind]=port;
          utility('chiller-port-'+kind+'-'+row+'-'+j,kind,[taps[j],port],.087,tone);
          beam(port,[branchX,front+.11,z],.151,tone,10);
          beam([branchX,front+.19,z],[branchX,front+.25,z],.151,'#bfcbd0',10);
          // The valve stems stay on their own short branch, clear of the neighboring pipe.
          const offset=side?.67:.315;
          cylinder(branchX,front+offset,z,.039,.224,'#a7b9c1',false,6);
          box(branchX-.13,front+offset-.036,z+.224,.26,.072,.055,side?'#b47e82':'#458986',side?'#e6a5a8':'#78d9cd');
        }
        m.group('cooling');
      }
    }
    if(config.cooling==='风冷')for(let j=0;j<2;j++){
      const y=-29+j*7;layout.equipment.push(rectFootprint('air-aux-'+j,59,y,2.8,5.3));
      box(59,y,.45,2.8,5.3,3.0,'#879ba6','#bbcacb');
    }
    if(config.cooling==='冷板液冷')for(let j=0;j<3;j++){
      const y=-30+j*6;layout.equipment.push(rectFootprint('water-tank-'+j,58.35,y-1.65,3.3,3.3));
      cylinder(60,y,1,1.65,3.9,'#7b9ca5','#bfcecf',16);
    }
    anchors.cooling=[44,-20,5.0];
    const yardUnits=yardUnitCount(project,Number(metrics.facility)||it*pue);
    const yard=GridYard.build(m,anchors,yardUnits,halls);layout.station=rectFootprint('substation',29,2.6,33,24);
    layout.equipment.push(...yard.footprints);
    layout.emergency=buildEmergencyPower(m,layout,anchors,utility);
    // The north–south service road is crossed in sleeves below its paving. Both shoulders remain clear.
    const ductY=25.78,ductStep=.47;
    m.part(0);m.group('none');
    for(let i=0;i<halls;i++){
      const hall=plan.dims[i],path=hall.powerPaths,feederIndex=halls-1-i,feeder=yard.feeders[feederIndex],terminal=feeder.terminal,wall=path.entry;
      path.feederIndex=feederIndex;
      const laneY=ductY+feederIndex*ductStep,riser=[wall[0],wall[1]+.50,1.36],depth=-.68;
      const enter=[27.55,laneY,depth],exit=[20.45,laneY,depth];
      const before=[terminal,[terminal[0],24.81,1.41],[terminal[0],laneY,1.36],[27.70,laneY,1.36],enter];
      const sleeve=[enter,exit],after=[exit,[20.27,laneY,1.36],[riser[0],laneY,1.36],riser,[riser[0],riser[1],wall[2]],wall];
      path.outdoorSections=[before,sleeve,after];
      for(const [j,points] of path.outdoorSections.entries())utility('feeder-'+i+'-'+j,'power',points,.13,'#ab9670',true);
      for(const x of [20.12,27.42]){
        box(x-.17,laneY-.207,.39,.72,.414,.43,'#708590','#aebfc2');
        rect(x,laneY-.16,.38,.32,.84,'#b69b78');
      }
      for(const [xMin,xMax] of [[riser[0],20.0],[27.94,terminal[0]]]){
        box(xMin,laneY-.19,1.12,xMax-xMin,.38,.11,'#4a6473','#69808b');
        for(let x=xMin+.58;x<xMax;x+=5.8){
          box(x-.06,laneY-.12,.39,.12,.24,.74,'#617a88');
          box(x-.09,laneY-.20,1.10,.18,.40,.10,'#707f84','#bac5bd');
          beam([x-.072,laneY,1.36],[x+.072,laneY,1.36],.16,'#a4b6bc',8);
        }
      }
      box(riser[0]-.19,riser[1],1.12,.38,laneY-riser[1],.11,'#4a6473','#69808b');
      for(let y=riser[1]+.62;y<laneY;y+=4.3){
        if(y>24.25)break;
        box(riser[0]-.10,y-.10,.39,.20,.20,.74,'#617a88');
      }
      box(riser[0]-.20,riser[1]-.19,.4,.40,.38,.76,'#6a7e89','#abbcbf');
      beam([wall[0],wall[1]-.055,wall[2]],[wall[0],wall[1]+.15,wall[2]],.18,'#bba87a',8);
      routes.push({points:[...before,...after],color:'#ffd38b'});
    }
    // One facility-water pair per scheme, branching from the common trunks into each hall gallery.
    // The rack-secondary CDU loop is generated separately inside the hall.
    for(let side=0;side<2;side++){
      const kind=side?'return':'supply',tone=side?'#a88d9d':'#6d9c9a',head=headers[side];
      const y=head[1],depth=-.78,west=19.72+side*.55,frontY=24.76+side*.48,z=.71+side*.31;
      const destinations=plan.dims.map(h=>h.facilityWater[side]);
      const tees=destinations.map(dst=>[dst[0],frontY,z]);
      const trunk=[head,[27.43,y,depth],[20.57,y,depth],[west,y,z],[west,frontY,z],...tees.slice().sort((a,b)=>b[0]-a[0])];
      utility('facility-'+kind,kind,trunk,.105,tone,true);routes.push({points:trunk,color:side?'#d8abba':'#86efe0'});
      for(let dx=west-1.12;dx>trunk.at(-1)[0];dx-=4.35){
        box(dx-.11,frontY-.11,.39,.22,.22,z-.46,'#758b97');
        beam([dx-.068,frontY,z],[dx+.068,frontY,z],.13,'#b6cbd4',8);
      }
      for(let yy=y+1.1;yy<frontY;yy+=4.35){
        box(west-.11,yy-.11,.39,.22,.22,z-.46,'#758b97');
        beam([west,yy-.068,z],[west,yy+.068,z],.13,'#b6cbd4',8);
      }
      for(let i=0;i<halls;i++){
        const hall=plan.dims[i],dst=destinations[i],edgeY=hall.y+hall.d+.15;
        const branchR=Math.min(.095,Math.abs(hall.facilityWater[1][0]-hall.facilityWater[0][0])*.32);
        const outdoor=[tees[i],[dst[0],edgeY,z],[dst[0],edgeY,dst[2]]];
        utility('hall-water-'+kind+'-'+i,kind,outdoor,branchR,tone,true);
        for(let yy=edgeY+1.40;yy<frontY-.67;yy+=4.35){
          box(dst[0]-branchR,yy-.11,.39,branchR*2,.22,z-.44,'#758b97');
          beam([dst[0],yy-.068,z],[dst[0],yy+.068,z],branchR*1.24,'#b6cbd4',8);
        }
        beam([dst[0],edgeY-.08,dst[2]],[dst[0],edgeY+.08,dst[2]],branchR*1.36,'#a6bcbc',8);
        m.part(3,i);m.group(hall.coolingPaths?'liquid':'air');
        utility('hall-water-port-'+kind+'-'+i,kind,[outdoor.at(-1),dst],branchR,tone,true);
        m.part(0);m.group('none');
      }
    }
    const model={plan,layout,coolingBounds,coolingParts,transformerCount:yard.transformers.length,vertices:new Float32Array(m.buffer),faces:m.faces,anchors,routes};
    model.getCoolingTour=(options={},openIndex=0)=>GridCoolingRoute.plan(model,options,openIndex);
    model.getPowerTour=(options={},openIndex=0)=>{
      const index=clamp(Number.isInteger(openIndex)?openIndex:0,0,halls-1),hall=plan.dims[index],p=hall.powerPaths;
      const branchIndex=clamp(Math.trunc(Number(options.yardUnit)||1)-1,0,yard.transformers.length-1);
      const rackIndex=options.rackIndex??p.rackIndex,rack=hall.rackPoints[rackIndex];
      if(!Number.isInteger(rackIndex)||!rack)return null;
      const row=p.rows[rack.rowIndex],main=yard.transformers[branchIndex],feeder=yard.feeders[p.feederIndex];
      const profile=rack.key.split(':')[1]||project.rackStudy?.profile||'gb200';
      const modules=profile==='pcie'?2*Math.min(4,project.rackStudy?.servers||6):4;
      const slot=clamp(Math.trunc(Number(options.slot)||(options.feed==='B'?2:1)),1,modules),feed=slot%2?'A':'B';
      const ac=p.conversion==='ups',titles={ups:'交流 UPS',sst:'SST 800 V 直流变换柜','800v':'800 V 集中整流柜',hvdc:'集中式 HVDC 柜'};
      const stops=[],segment=(kind,points)=>({kind,points});
      function stop(key,title,text,scope,segments){
        const points=[];
        for(const block of segments)for(const point of block.points){
          const last=points.at(-1);
          if(!last||Math.hypot(...difference(point,last))>.000001)points.push(point);
        }
        stops.push({key,title,text,scope,segments,points,point:points.at(-1)});
      }
      const cable=pts=>segment('cable',pts),enclosed=pts=>segment('enclosed',pts),transfer=pts=>segment('transfer',pts);
      stop('sub-incoming','站内进线端子','从园区站的一回进线中选一相，沿引线进入封闭式高压母线。这里演示共用母线的代表支路，场址 A、B 路的独立性需在接入方案中核对。','yard',[cable(yard.incoming)]);
      stop(main.key,(branchIndex+1)+' 号主变压器','电能沿高压母线分到 '+(branchIndex+1)+' 号主变，经套管进入一次绕组。绕组之间靠磁场传能，虚线表示这段转换。','yard',[enclosed(main.enclosure),cable(main.primary),transfer(main.coupling)]);
      const end=main.secondary.at(-1),inputBus=main.bus;
      stop('sub-switchgear','站内中压开关设备','二次侧引线从套管下引，沿槽道接入这台主变对应的进线间隔，再进入封闭母线。壳内按中心线示意。','yard',[cable(main.secondary),enclosed([end,[inputBus[0],inputBus[1],2.53],inputBus])]);
      stop('sub-feeder','机房 '+(hall.index+1)+' 的站内馈线','沿站内母线到所选出线间隔，经开关触头送入该机房馈线柜。柜内路径表示电气连接。','yard',
        [enclosed([main.bus,feeder.bus,...feeder.breaker.slice(1)]),cable(feeder.lead),enclosed(feeder.port)]);
      stop('hall-entry','第 '+(hall.index+1)+' 间机房进线','沿园区内部电缆通道转弯，追踪到本机房的穿墙套管。沿车道两侧可见线缆，中间一段从道路下方的套管穿过。','yard',[cable(p.outdoorSections[0]),enclosed(p.outdoorSections[1]),cable(p.outdoorSections[2])]);
      stop('switchgear','机房中压开关柜','电缆从墙边上翻到桥架，再下引至机房中压进线端。进出接点间为柜内一次回路示意。','hall',[cable(p.roomIn),enclosed(p.switchInside)]);
      if(p.toTransformer)stop('transformer','机房配电变压器','机房中压进线接至配变高压侧。绕组经磁场耦合，低压交流从另一组端子引出。','hall',[cable(p.toTransformer),transfer(p.transformerInside)]);
      const explanation={ups:'配变送入低压交流，UPS 在本方案中向列级配电输出连续交流。',sst:'中压交流直接接至 SST，在功率电子变换与高频隔离后输出 800 V 直流。','800v':'工频配变的交流输出送至集中整流装置，得到 800 V 直流。',hvdc:'工频配变输出交流，集中式 HVDC 整流后向直流母线送电。'}[p.conversion];
      stop(p.conversion,titles[p.conversion],explanation+'柜内段按原理示意。','hall',[cable(p.toConverter),transfer(p.converterInside)]);
      stop('rowdist','第 '+(rack.rowIndex+1)+' 列'+(ac?'交流列头柜':'直流列端配电柜'),'沿设施输出桥架到这一列机柜的进线端。本次跟随 '+feed+' 路支路，柜内按母排与分支端子示意。','hall',[cable(row.input),enclosed(row.outputs[feed])]);
      return {hallIndex:index,hallNumber:hall.index+1,rackIndex,profile,slot,feed,yardUnit:branchIndex+1,architecture:config.architecture||'交流 UPS',stops};
    };
    // Device inspection and guided tours share the same conductor geometry.
    // A transformer link terminates at a bushing, never across the insulation.
    const inspectionPlans=new Map();
    model.getInspectionLines=(keys,index)=>{
      const hall=plan.dims[index],circuits=[];
      const add=(from,to,points)=>{
        if(keys.includes(from)&&keys.includes(to))circuits.push({from,to,points});
      };
      if(keys.some(key=>key.startsWith('sub-')||['switchgear','transformer','rowdist',hall.powerPaths.conversion].includes(key))){
        const main=keys.find(key=>key.startsWith('sub-transformer'));
        const unit=Number(main?.split('-')[2])||1;
        const id=index+'-power-'+unit;
        if(!inspectionPlans.has(id)){
          const tour=model.getPowerTour({yardUnit:unit},index);
          let origin,lead=[];
          const wiring=[];
          for(const step of tour.stops){
            for(const segment of step.segments){
              if(segment.kind==='transfer')break;
              lead.push(...segment.points);
            }
            if(step.key==='hall-entry')continue;
            if(origin)wiring.push({from:origin,to:step.key,points:lead});
            origin=step.key;lead=[];
          }
          inspectionPlans.set(id,wiring);
        }
        for(const line of inspectionPlans.get(id))add(line.from,line.to,line.points);
      }
      const plant=keys.find(key=>key.startsWith('cooling-unit-'));
      if(plant&&(keys.includes('air')||keys.includes('liquid'))){
        const id=index+'-'+plant;
        if(!inspectionPlans.has(id)){
          const tour=model.getCoolingTour({coolingUnit:Number(plant.slice(13))},index);
          const supply=tour.outbound.slice(0,2),back=tour.inbound.slice(-2);
          inspectionPlans.set(id,tour.hallIndex===index?[
            {from:plant,to:supply[1].key,points:supply.flatMap(s=>s.points)},
            {from:back[0].key,to:plant,points:back.flatMap(s=>s.points)}
          ]:[]);
        }
        for(const line of inspectionPlans.get(id))add(line.from,line.to,line.points);
      }
      if(hall.coolingPaths?.rackIndex===hall.demoRackIndex){
        add('liquid','rack',hall.coolingPaths.supply);
        add('rack','liquid',hall.coolingPaths.return);
      }
      return circuits;
    };
    const rigCache=new Map();
    model.getRackRig=(rig,apply=true)=>{
      if(!rig||!Number.isInteger(rig.hallIndex)||!Number.isInteger(rig.rackIndex)||!rig.topology)return null;
      const hall=plan.dims[rig.hallIndex],rack=hall?.rackPoints[rig.rackIndex];if(!rack)return null;
      const t=rig.topology,signature=[rig.hallIndex,rig.rackIndex,t.id,t.profile,t.architecture,t.modules?.length,t.servers?.length,t.perServer,rig.boardServerId||'',Boolean(rig.cooling),Boolean(rig.dualGpuId)].join('/');
      let entry=rigCache.get(signature);
      if(!entry){
        entry=buildRackRig(hall,rack,rig);
        // Keep the board's power, cooling and combined meshes through a route switch.
        if(rigCache.size>=3)rigCache.delete(rigCache.keys().next().value);
        rigCache.set(signature,entry);
      }
      if(apply)entry.updateState(rig);
      return entry;
    };
    return model;
  }

  // A single, lazily generated rack remains in the same world coordinates and depth buffer as its hall.
  function buildRackRig(hall,rack,request){
    const t=request.topology,h=request.hallIndex,id=request.rackIndex,min=rack.min,max=rack.max;
    const size=max.map((v,i)=>v-min[i]),center=min.map((v,i)=>v+size[i]/2),m=meshBuilder();
    const xf={dx:min[0],dy:min[1],oz:min[2],sx:size[0]/10,sy:size[1]/8,sz:size[2]/18};
    const {box,beam,rect}=m; m.setTransform(xf);
    const assets=[null],map=new Map(),anchors={},edgePoints={},paths=new Set(request.highlight||[]);
    const doorNode={id:t.id+'-DOOR',kind:'door',label:'前检修门'};
    const frameNode={id:t.id,kind:'rack',label:t.label};
    function role(n){
      if(n.id===request.highlightStep)return 4;
      if(n.id===request.selectedId)return 3;
      if(!paths.has(n.id))return 0;
      return n.kind==='rowdist'||n.kind==='pdu'?1:2;
    }
    function item(n,part=6,customRole=null){
      if(!n)return 0;
      let i=map.get(n.id);if(!i){i=assets.length;map.set(n.id,i);assets.push(n);}
      m.part(part,h);m.group(n.kind==='gpu'?'server':n.kind);m.rigTag(i,customRole===null?role(n):customRole);return i;
    }
    const put=(n,pos)=>{anchors[n.id]=m.world(pos);};
    const metal='#9cabb2',edge='#becbd0',body='#293c47',slot='#192b34',dark='#354b58';
    // Flush perforations and connector inserts need just the visible face, not a box per hole.
    function frontInset(x,y,z,width,height,tone){
      m.face([[x,y,z],[x,y,z+height],[x,y+width,z+height],[x,y+width,z]],tone);
    }
    function screw(x,y,z,r){
      m.cylinder(x,y,z,r,.021,'#273d45','#a6b4b8',8);
      rect(x-r*.71,y-r*.15,r*1.42,r*.30,z+.023,'#29383e');
      rect(x-r*.15,y-r*.65,r*.30,r*1.30,z+.024,'#29383e');
    }
    function capacitor(x,y,z,r,height,tone){
      m.cylinder(x,y,z,r,height,tone,'#d2d8d6',10);
      m.cylinder(x,y,z+height,r*.80,.012,'#6b8289','#9caeae',10);
      for(let j=0;j<3;j++){
        const a=TAU*j/3,ex=r*Math.cos(a),ey=r*Math.sin(a);
        m.polygon([[x-.075*ey,y+.075*ex],[x+.075*ey,y-.075*ex],
          [x+ex*.69+ey*.052,y+ey*.69-ex*.052],[x+ex*.69-ey*.052,y+ey*.69+ex*.052]],z+height+.015,'#4e6068');
      }
    }
    item(frameNode);put(frameNode,[4.3,4,9.1]);
    box(0,0,0,10,8,.40,dark,'#82919a');box(0,0,17.66,10,8,.34,'#657b88','#a8b7bf');
    box(9.62,.18,.37,.32,7.64,17.29,'#3a525d','#7c8d93');
    box(.21,.02,.43,9.50,.18,17.07,'#4b606c','#8798a0');box(.21,7.8,.43,9.5,.18,17.07,'#4b606c','#8798a0');
    for(const xx of [.12,9.48])for(const yy of [.18,7.48])box(xx,yy,.34,.34,.34,17.35,'#607886',metal);
    for(const yy of [.49,7.28]){
      box(.44,yy,.64,.24,.20,16.05,'#8f9c9f',metal);
      for(let i=0;i<25;i++)frontInset(.415,yy+.033,.88+i*.62,.13,.17,'#283b44');
    }
    // Two mesh-faced leaves swing into the physical service aisle. Hinges remain on their frame posts.
    const hinges=[m.world([-.035,.20,0]),m.world([-.035,7.8,0])];
    for(let side=0;side<2;side++){
      const y0=side?4.03:.22,wide=3.75,part=side?11:7;
      item(doorNode,part);box(-.165,y0,.44,.13,wide,17.14,'#344954','#768892');
      for(const yy of [y0+.04,y0+wide-.15])box(-.25,yy,.46,.10,.14,17.10,'#697f8a',edge);
      for(const zz of [.5,9.35,17.22])box(-.25,y0+.12,zz,.10,wide-.22,.23,'#657a85',metal);
      for(let q=0;q<29;q++)for(let k=0;k<3;k++)frontInset(-.184,y0+.27+k*1.12,.98+q*.55,.90,.17,'#1b2d37');
      const latchY=side?y0+.25:y0+wide-.47;
      box(-.31,latchY,8.2,.22,.20,1.35,'#7a8e99','#c0cbd0');box(-.43,latchY+.035,8.52,.15,.13,.68,'#9caeb3',edge);
      const hy=side?7.76:.18;
      for(const zz of [1.2,8.6,15.7])beam([-.06,hy,zz],[-.06,hy,zz+.92],.13,'#91a1a8',8);
    }
    put(doorNode,[-.15,4.0,8.9]);
    // Compute tray fronts sit behind the vertical feeds, with separate chassis and I/O faces.
    const serverYMin=1.12,serverYMax=6.80,servers=t.servers;
    const low=.95,region=10.30,unitH=region/Math.max(1,servers.length);
    let boardBounds=null;
    const board=request.boardServerId,pcie=t.profile==='pcie',gpuLocations={},serverPorts={};
    // The indicated board is unfolded toward the service aisle for inspection. A rear section stays at its rack connector.
    function boardDetail(server,bottom){
      const floor=bottom+.09,powerZ=floor+.17,front=-4.78;
      boardBounds=[];
      for(const x of [front-.23,1.10])for(const y of [.96,6.99])for(const z of [bottom-.12,bottom+(pcie?1.66:.88)])boardBounds.push(m.world([x,y,z]));
      item(server);
      box(front,1.14,bottom,5.64,5.62,.09,'#6a7b82','#a7b5ac');
      box(front+.10,1.24,floor,5.37,5.39,.14,'#16362f','#225142');
      for(const y of [1.15,6.64]){
        box(front,y,bottom+.05,5.60,.11,.22,'#849493',edge);
        rect(front+.19,y+.032,5.15,.045,bottom+.275,'#3e5361');
        for(const x of [front+.12,-2.6,.38])m.cylinder(x,y+.055,bottom+.27,.041,.024,'#52616b',metal,6);
      }
      for(const y of [1.43,6.23]){
        box(front-.07,y,bottom+.045,.10,.39,.20,'#acb9b1',metal);
        box(front-.17,y+.055,bottom+.12,.14,.28,.075,'#246982','#73bfbe');
      }
      // The edge connector, capacitors and passive tracks stay below the raised power branches.
      box(.36,5.86,powerZ-.04,.25,.76,.15,slot,'#50656b');
      for(let i=0;i<7;i++)rect(.32,5.91+i*.095,.17,.042,powerZ+.115,'#c9a268');
      const mask=floor+.144;
      for(const x of [-4.25,-3.28,-2.17,-1.20]){
        for(let k=0;k<4;k++){
          const tx=x+k*.045;
          rect(tx,1.78,.016,4.19,mask,'#397763');
          for(const y of [1.84,5.83])m.polygon(m.circle(tx+.008,y,.016,6),mask+.004,'#ae9464');
        }
      }
      for(const y of [1.29,6.44])for(let i=0;i<5;i++){
        const x=front+.17+i*1.03;
        rect(x,y,.90,.133,mask,'#132e2c');
        for(let n=0;n<7;n++)rect(x+.036+n*.121,y+.03,.083,.073,mask+.004,'#d4a561');
      }
      for(const y of [2.03,3.28,4.35,5.60]){
        for(const x of [.10,.33])capacitor(x,y,mask,.091,.216,body);
      }
      for(const x of [-4.4,-3.58,-2.76,-1.94,-1.12,-.30]){
        box(x,1.55,powerZ-.035,.49,.22,.12,'#424a52','#67716e');
        box(x+.04,1.60,powerZ+.09,.39,.12,.035,'#b09063');
      }
      if(!pcie){
        for(const y of [2.62,4.98]){
          box(-.89,y-.53,powerZ-.025,1.06,1.06,.08,'#162728','#293538');
          box(-.78,y-.42,powerZ+.055,.84,.84,.12,'#78878c','#bdc9c8');
          box(-.70,y-.34,powerZ+.175,.68,.68,.06,'#956c45','#ca9f69');
          for(let j=0;j<9;j++)rect(-.665+j*.075,y-.29,.022,.58,powerZ+.24,'#9e7149');
          for(const x of [-1.21,-1.05])box(x,y-.54,powerZ-.03,.09,1.1,.17,'#1f342f','#769777');
          for(const xx of [-.96,.31])for(const yy of [y-.43,y+.43])screw(xx,yy,mask,.043);
          for(let k=0;k<10;k++){
            const yy=y-.48+k*.102;
            rect(-1.19,yy,.052,.061,powerZ+.144,'#ced2a1');
            rect(-1.03,yy,.052,.061,powerZ+.144,'#ced2a1');
          }
        }
        // Fine-pitch support components are tied to the PCB instead of hovering over the buses.
        for(const x of [-4.25,-3.26,-2.16,-1.05])for(let k=0;k<5;k++){
          const tx=x+.104*k;
          box(tx,4.035,mask,.071,.20,.069,'#152527','#39474a');
          for(const ty of [4.039,4.20])rect(tx+.004,ty,.063,.032,mask+.073,'#c6b287');
        }
        // Low-profile chokes on the central regulator strip clear both coolant rails.
        for(let i=0;i<8;i++){
          const x=-4.39+i*.34;
          box(x,3.56,powerZ-.03,.23,.40,.12,'#15282c','#435053');
          rect(x+.03,3.62,.17,.28,powerZ+.095,'#939d9b');
          rect(x+.055,3.50,.12,.055,powerZ-.02,'#c79e70');
        }
      }
      for(const g of t.gpus.filter(g=>g.serverId===server.id)){
        item(g);
        if(pcie){
          const x=-2.55,y=1.95+g.index*1.24;
          box(x-1.54,y-.095,powerZ-.04,3.27,.19,.19,'#303e42','#998b64');
          box(x-1.50,y-.042,powerZ+.12,3.15,.082,1.03,'#27644f','#75937a');
          box(x-.46,y-.094,powerZ+.37,.86,.052,.52,'#3a4348','#73848a');
          box(x-.29,y-.14,powerZ+.46,.55,.048,.32,'#9da6a0','#d4c79f');
          for(let n=0;n<7;n++)box(x+.60+n*.12,y-.18,powerZ+.32,.06,.14,.66,'#576a70','#a6b4b6');
          for(let pad=0;pad<18;pad++)box(x-1.23+pad*.15,y-.075,powerZ+.15,.08,.04,.055,'#c79e70');
          for(const side of [-1,1])for(let k=0;k<4;k++){
            const xx=x-.48+k*.25;
            box(xx,y-.115,powerZ+(side===1?.94:.215),.19,.075,.10,'#1a282b','#4c5e62');
          }
          box(x-1.54,y-.14,powerZ+.10,.12,.29,1.16,'#8999a0',edge);
          for(let j=0;j<3;j++){
            frontInset(x-1.551,y-.079,powerZ+.25+j*.28,.16,.15,slot);
            frontInset(x-1.554,y-.055,powerZ+.268+j*.28,.11,.038,'#efaf62');
          }
          for(let j=0;j<9;j++){
            const xx=x-.80+.24*j;
            rect(xx,y-.041,.13,.026,powerZ+1.154,'#b99963');
          }
          gpuLocations[g.id]=[x,y-.14,powerZ+.62];
        }else{
          const x=-3.86+Math.floor(g.index/2)*1.75,y=2.64+(g.index%2)*2.31;
          box(x-.62,y-.60,powerZ-.03,1.24,1.20,.05,'#102522','#172b2a');
          box(x-.58,y-.56,powerZ+.02,1.16,1.12,.07,'#315648','#638a70');
          box(x-.47,y-.44,powerZ+.09,.94,.88,.12,'#2f383c','#737e82');
          box(x-.245,y-.245,powerZ+.21,.49,.49,.075,'#a5afa7','#d6d4b9');
          for(const side of [-1,1]){
            for(let k=0;k<4;k++)box(x+side*.35-.047,y-.32+k*.18,powerZ+.215,.094,.137,.04,'#455057','#62716f');
            for(let k=0;k<7;k++)rect(x-.43+k*.134,y+side*.49-.034,.077,.07,powerZ+.092,'#d2bb84');
            for(let k=0;k<8;k++){
              const px=x+side*.53-.025,py=y-.39+k*.102;
              box(px,py,powerZ+.09,.058,.075,.033,'#654f37','#ae8758');
              rect(px+.009,py+.008,.043,.018,powerZ+.126,'#d9c4a1');
            }
            for(const oy of [-.49,.49])screw(x+side*.524,y+oy,powerZ+.09,.043);
          }
          gpuLocations[g.id]=[x,y,powerZ+.285];
        }
        put(g,gpuLocations[g.id]);
      }
    }
    for(const server of servers){
      const bottom=low+server.index*unitH,high=Math.min(1.55,unitH-.075),z=bottom+high*.5;
      item(server);put(server,[.58,4.0,z]);
      serverPorts[server.id]=[.54,6.56,z];
      if(server.id===board){
        boardDetail(server,bottom);
        item(server);box(.86,serverYMin,bottom,6.49,serverYMax-serverYMin,high,'#536d76','#8da2a7');
        continue;
      }
      box(.65,serverYMin,bottom,6.70,serverYMax-serverYMin,high,'#536d76','#8da2a7');
      box(.50,serverYMin+.07,bottom+.044,.16,serverYMax-serverYMin-.14,high-.075,'#304b56','#a8b4b6');
      for(let j=0;j<7;j++){
        const y=serverYMin+.51+j*.46;
        frontInset(.487,y,bottom+high*.24,.32,high*.5,'#11252f');
        for(let i=1;i<=3;i++)frontInset(.482,y+.014,bottom+high*(.24+i*.115),.292,high*.036,'#506875');
      }
      for(let j=0;j<2;j++){
        const port=serverYMin+3.84+j*.48;
        box(.42,port,bottom+high*.21,.09,.38,high*.54,'#768992','#afc3c7');
        frontInset(.413,port+.036,bottom+high*.275,.30,high*.39,slot);
        frontInset(.408,port+.07,bottom+high*.28,.062,high*.12,j?'#84d7b8':'#ffc46e');
        for(let k=0;k<5;k++)frontInset(.408,port+.057+.049*k,bottom+high*.568,.028,high*.068,'#d4b27f');
        frontInset(.407,port+.14,bottom+high*.278,.16,high*.08,'#6f91a5');
      }
      for(const yy of [serverYMin+.18,serverYMax-.34])box(.36,yy,bottom+high*.13,.16,.13,high*.62,'#9eafb1','#c4cfc9');
      box(.43,serverYMax-.62,bottom+high*.58,.04,.15,Math.max(.05,high*.15),'#83cfc4');
    }
    // A and B are separately pickable. The active module's traced supply is colored independently.
    for(const pdu of t.pdus){
      const yy=pdu.feed==='B'?7.04:.54;item(pdu);put(pdu,[.26,yy+.21,7.8]);
      box(.24,yy,.77,.50,.42,15.9,'#344d58','#93a4ad');
      box(.215,yy+.027,.94,.05,.10,15.35,pdu.feed==='A'?'#c09a68':'#719eaf');
      for(let j=0;j<13;j++){
        const zz=1.24+j*1.10;
        box(.19,yy+.14,zz,.08,.23,.58,'#586d72','#8c9e9d');
        box(.14,yy+.19,zz+.11,.06,.12,.29,'#263c47');
      }
    }
    // Distinct power-supply bays, retention handles, contacts and perforated enclosure panels.
    const slots=t.modules,rows=Math.ceil(slots.length/2),rackY0=1.20,slotW=2.78;
    const upper=17.28,room=5.52,step=room/rows,slotH=Math.min(1.95,step-.18);
    const moduleLoc={},moduleInputs={},moduleBounds={},moduleDetails={};
    function fanGrille(y,z,radius){
      // Each blade has a pitched leading edge. The guards, fan and housing are all on the moving module.
      const polar=(x,r,a)=>[x,y+radius*r*Math.cos(a),z+radius*r*Math.sin(a)];
      beam([.247,y,z],[.215,y,z],radius,'#12222b',20);
      for(let i=0;i<7;i++){
        const a=i*TAU/7;
        m.face([polar(.18,.19,a),polar(.21,.94,a-.28),polar(.178,.94,a-.61),polar(.165,.22,a-.73)],'#556976');
        m.face([polar(.18,.19,a),polar(.21,.94,a-.28),polar(.191,.95,a-.35),polar(.162,.24,a-.21)],metal);
      }
      beam([.187,y,z],[.14,y,z],radius*.25,metal,12);
      beam([.14,y,z],[.13,y,z],radius*.16,'#244050',10);
      for(const [r,w,tone] of [[1,.072,'#293f4a'],[.928,.036,metal],[.60,.03,'#a0b4be']]){
        for(let i=0;i<20;i++){
          const a=i*TAU/20,b=a+TAU/20;
          m.face([polar(.147,r,a),polar(.147,r,b),polar(.128,r-w,b),polar(.128,r-w,a)],tone);
        }
      }
      for(let j=0;j<4;j++)beam(polar(.12,.19,TAU*j/4+.785),polar(.12,1,TAU*j/4+.785),.018,edge,4);
    }
    // The open top is a sectional model. The board, front bezel and both shell rails slide
    // with the selected power module; its fixed mating connector stays on the shelf.
    function moduleSection(md,yy,zz,lid,left){
      const base=zz+.05,baseH=.095,floor=base+baseH,pcb=floor+.067,roomH=lid-pcb;
      const lip='#7e929f',skin='#647f8e',face='#9fb2b8',alloy='#b6cbd4';
      box(.41,yy+.04,base,5.76,slotW-.08,baseH,skin,face);
      for(const y of [yy+.04,yy+slotW-.115]){
        box(.41,y,floor,5.76,.075,lid-floor,skin,alloy);
        const outside=y>yy+1?y+.077:y-.018;
        for(let i=0;i<3;i++)box(.82,outside,pcb+roomH*(.12+i*.138),3.16,.019,.030,lip,face);
        for(let i=0;i<11;i++)box(4.20+i*.134,outside,pcb+roomH*.17,.064,.02,roomH*.51,'#334d5b');
        box(.51,y-.012,lid-.006,5.58,.091,.037,'#596975',edge);
      }
      box(.41,yy+.114,floor,.61,slotW-.228,lid-floor,'#455d68',face);
      box(4.96,yy+.114,floor,1.21,slotW-.228,lid-floor,'#3b4c55',face);
      for(const y of [yy+.11,yy+slotW-.29])box(1.02,y,lid-.073,3.94,.18,.073,lip,face);
      box(1.02,yy+.145,floor,3.94,slotW-.29,.067,'#203a38','#24533f');
      for(let i=0;i<4;i++)for(const y of [yy+.34,yy+1.47])rect(.53+i*.124,y,.058,.89,lid+.008,'#2c4755');
      for(const x of [.74,5.89])for(const y of [yy+.21,yy+slotW-.21])screw(x,y,lid,.065);
      for(let k=0;k<7;k++)rect(5.06+k*.13,yy+.37,.081,.43,lid+.005,'#395661');
      rect(5.04,yy+1.03,.91,1.30,lid+.005,'#d8e1df');
      for(let k=0;k<8;k++)rect(5.10+k*.099,yy+1.11,.034,k%2?.78:1.03,lid+.009,'#42525a');
      const near=left?.69:slotW-.69,far=slotW-near;
      const y=yy+near,opposite=yy+far;
      // Paired converters share a fin stack. AC and DC input stages use distinct components.
      for(const offset of [-.19,0,.19])rect(1.04,y+offset,3.88,.046,pcb+.005,'#b38349');
      for(let j=0;j<2;j++){
        const x=1.21+j*.47;
        box(x,y-.24,pcb,.38,.48,roomH*.51,'#20333d',t.isDC?'#6493ac':'#c9974d');
        for(let i=0;i<4;i++)rect(x+.034+i*.083,y-.20,.035,.4,pcb+roomH*.51+.004,'#5b4931');
      }
      for(const x of [1.40,1.93])capacitor(x,opposite,pcb,.215,roomH*.84,'#153049');
      box(1.12,yy+1.11,pcb,1.06,.54,roomH*.43,'#405462','#637987');
      for(let i=0;i<6;i++)box(1.15+i*.17,yy+1.13,pcb+roomH*.43,.076,.5,roomH*.38,lip,alloy);
      box(2.32,yy+.47,pcb,1.07,1.84,roomH*.23,'#102934','#3e4f51');
      box(2.35,yy+.59,pcb+roomH*.23,1.01,1.60,roomH*.46,'#8f5e32','#c7934c');
      for(let i=0;i<9;i++){
        const x=2.39+i*.108;
        box(x,yy+.55,pcb+roomH*.24,.075,1.68,roomH*.48,'#9d502d','#e7a360');
      }
      for(const offset of [.56,1.27,1.98])box(2.29,yy+offset,pcb+roomH*.73,1.13,.233,roomH*.12,'#283639','#465960');
      for(const x of [3.64,4.02,4.4,4.78])capacitor(x,opposite,pcb,.15,roomH*.59,'#354751');
      for(let i=0;i<4;i++){
        const x=3.54+i*.348;
        box(x,y-.24,pcb,.255,.48,.17,'#172626','#35414a');
        rect(x+.025,y-.175,.205,.32,pcb+.174,'#9c9d89');
      }
      box(3.53,yy+1.09,pcb,1.33,.58,roomH*.27,'#3c4b55',lip);
      for(let j=0;j<8;j++)box(3.55+j*.166,yy+1.11,pcb+roomH*.27,.072,.54,roomH*.61,lip,edge);
      const corners=[];
      for(const x of [.19,5.15])for(const y of [yy,yy+slotW])for(const z of [base,lid])corners.push(m.world([x,y,z]));
      moduleBounds[md.id]=corners;
      moduleDetails[md.id]={
        coil:m.world([2.83,yy+1.375,pcb+roomH*.85]),
        cap:m.world([1.4,opposite,pcb+roomH*.84]),
        fin:m.world([4.08,yy+1.38,pcb+roomH*.88])
      };
    }
    for(const md of slots){
      const j=md.index,yy=rackY0+(j%2)*2.90,zz=upper-(Math.floor(j/2)+1)*step+.06;
      item(frameNode);box(.63,yy-.05,zz-.14,7.3,slotW+.10,.14,'#536873',metal);
      box(6.35,yy+.05,zz,1.25,slotW-.10,slotH,'#394f5c','#6f858c');
      item(md,8);put(md,[.31,yy+slotW*.50,zz+slotH*.53]);moduleLoc[md.id]=[.24,yy+slotW*.53,zz+slotH*.5];
      box(.245,yy,zz,.23,slotW,slotH,'#405764','#a0afb6');
      const left=md.feed==='A',inputY=moduleLoc[md.id][1]+(left?-.75:.62);
      const inputZ=moduleLoc[md.id][2]-.13,feedColor=left?'#e7a85b':'#78c1dc';
      moduleInputs[md.id]=[.25,inputY,inputZ];
      box(.16,inputY-.28,inputZ-.25,.105,.56,.50,'#283943','#435764');
      frontInset(.145,inputY-.20,inputZ-.16,.40,.32,'#0c171c');
      for(const offset of [-.105,.105])frontInset(.135,inputY+offset-.023,inputZ-.08,.046,.16,'#dbb269');
      if(!t.isDC)frontInset(.135,inputY-.024,inputZ+.023,.048,.104,'#d2b385');
      for(const x of [yy+.081,yy+slotW-.081])for(const z of [zz+.11,zz+slotH-.11]){
        beam([.249,x,z],[.202,x,z],.052,'#abbcc2',6);
        frontInset(.198,x-.028,z-.006,.056,.012,slot);
      }
      fanGrille(yy+(left?1.61:1.125),zz+slotH*.47,Math.min(.52,slotH*.32));
      const lid=zz+slotH-.035;
      moduleSection(md,yy,zz,lid,left);
      const hy=yy+(left?slotW-.375:.375),hz=zz+slotH*.25,hh=slotH*.48;
      beam([.19,hy,hz],[-.035,hy,hz],.076,'#cfcec2',6);
      beam([-.035,hy,hz],[-.035,hy,hz+hh],.076,'#c6c8bf',6);
      beam([-.035,hy,hz+hh],[.19,hy,hz+hh],.076,'#c6c8bf',6);
      box(.09,inputY-.27,zz+slotH-.26,.16,.54,.12,feedColor);
      box(.07,hy-.14,zz+.12,.18,.28,.15,'#2d414f',feedColor);
      frontInset(.055,hy-.10,zz+.15,.20,.09,feedColor);
      box(.19,yy+1.19,zz+slotH-.23,.055,.13,.09,'#98d7c0');
      for(let k=0;k<4;k++)box(6.17,yy+.44+k*.43,zz+slotH*.30,.18,.18,slotH*.29,'#bd9c65',metal);
    }
    const buses=t.buses||[];
    for(const bus of buses){
      const zz=pcie?serverPorts[bus.serverIds[0]][2]+.18:10.96;
      item(bus);put(bus,[.71,6.81,zz]);
      if(pcie)box(.65,6.58,zz-.09,1.25,.40,.20,'#af8e67','#d0b482');
      else{box(.67,6.56,1.05,.26,.25,15.47,'#a88b65','#cfb385');box(.67,6.53,zz,.26,.55,.23,'#a58b68','#d6bb8b');}
    }
    // Each edge is tied to the topology source and destination. No spatial nearest-neighbor inference.
    const lookup=new Map([t.rowdist,...t.pdus,...slots,...buses,...servers,...t.gpus].map(n=>[n.id,n]));
    function wire(e,points,radius,hex,world=false){
      const from=lookup.get(e.from),to=lookup.get(e.to);if(!from||!to)return;
      const traced=paths.has(from.id)&&paths.has(to.id),upstream=from.kind==='rowdist'||from.kind==='pdu';
      const wireNode={id:e.id,kind:'cable',label:from.label+' → '+to.label,from:e.from,to:e.to,upstream};
      item(wireNode,6,request.highlightStep===e.id?4:traced?(upstream?1:2):0);
      if(world)m.setTransform(null);
      edgePoints[e.id]=points.map(p=>m.world(p));
      anchors[e.id]=edgePoints[e.id][Math.floor(points.length/2)];
      for(let k=1;k<points.length;k++){
        if(Math.hypot(...difference(points[k],points[k-1]))<=.004)continue;
        // Package-side contacts are part of the GPU pick surface, including the exact path endpoint.
        if(to.kind==='gpu'&&k===points.length-2)item(to);
        beam(points[k-1],points[k],radius,hex,5);
      }
      if(world)m.setTransform(xf);
    }
    const source=hall.rowSources[rack.rowIndex]?.pos||hall.points.rowdist;
    if(source)anchors[t.rowdist.id]=source;
    item(t.rowdist);
    const boardEdges=board&&(!request.cooling||request.dualGpuId)?t.boardEdges.filter(e=>e.from===board):[];
    for(const e of [...t.edges,...boardEdges]){
      const from=lookup.get(e.from),to=lookup.get(e.to);if(!from||!to)continue;
      if(from.kind==='rowdist'&&to.kind==='pdu'&&source){
        const pin=m.world([.44,to.feed==='A'?.76:7.23,16.39]),offset=to.feed==='A'?-.075:.075,ceiling=max[2]+size[2]*.26;
        const trayX=max[0]+Math.max(.20,size[0]*.17)+offset,topX=max[0]-size[0]*.14,exit=[source[0]+offset,source[1],source[2]+.035];
        wire(e,[exit,[exit[0],exit[1],ceiling],[trayX,exit[1],ceiling],[trayX,pin[1],ceiling],[topX,pin[1],ceiling],[topX,pin[1],pin[2]],[pin[0],pin[1],pin[2]]],Math.max(.018,Math.min(.054,size[2]*.014)),to.feed==='A'?'#a99b83':'#79929a',true);
      }else if(from.kind==='pdu'&&to.kind==='psu'){
        const input=moduleInputs[to.id],left=from.feed==='A',pY=left?.76:7.23;
        const z=input[2]-.28,tip=[.075,input[1],input[2]];
        wire(e,[[.44,pY,16.39],[.44,pY,z],[.17,pY,z],[.065,pY+(left?.12:-.12),z],
          [.065,input[1]+(left?-.16:.16),z+.065],tip,input],.071,left?'#c39662':'#70abc6');
        beam(input,tip,.126,body,8);
      }else if(from.kind==='psu'&&to.kind==='bus'){
        const v=moduleLoc[from.id],yy=6.64,zz=pcie?serverPorts[to.serverIds[0]][2]+.18:10.96;
        const input=moduleInputs[from.id];
        wire(e,[input,[.61,input[1],input[2]],[.61,v[1],v[2]],[6.22,v[1],v[2]],[7.77,v[1],v[2]],[7.77,yy,v[2]],[7.77,yy,zz],[.91,yy,zz]],.073,'#9f8972');
      }else if(from.kind==='bus'&&to.kind==='server'){
        const dst=serverPorts[to.id],zz=dst[2],busZ=pcie?serverPorts[from.serverIds[0]][2]+.18:10.96;
        wire(e,[[.91,6.64,busZ],[.85,6.64,busZ],[.85,6.64,zz],[.64,6.86,zz],dst],.057,'#9f9787');
      }else if(from.kind==='server'&&to.kind==='gpu'&&gpuLocations[to.id]){
        const dst=gpuLocations[to.id],src=serverPorts[from.id],plane=low+from.index*unitH+.255;
        // Route the outermost pad along the outer lane. A lower lane can never
        // cross a longer run on the same board plane.
        const index=pcie?t.perServer-1-to.index:(to.index^1);
        const lane=6.33-index*.128,x=dst[0]-.68-(pcie?.146*to.index:.12*(to.index%2));
        const regZ=pcie?dst[2]-.16:plane+.18;
        item(to);
        // The regulator beside this package is drawn on the PCIe card or on the NVL tray board.
        if(pcie){
          box(x-.14,dst[1]+.012,regZ-.11,.28,.09,.23,'#6c6854','#b4a17b');
          box(x+.18,dst[1]+.038,regZ-.10,.18,.065,.17,'#343e43','#606969');
        }else{
          box(x-.116,dst[1]-.14,plane-.02,.232,.28,.195,'#4b5550','#a79774');
          rect(x-.084,dst[1]-.090,.168,.18,regZ-.002,'#48534b');
          for(let i=0;i<4;i++)rect(x-.082+i*.045,dst[1]-.072,.019,.144,regZ+.001,'#db9b55');
        }
        wire(e,[src,[.37,src[1],src[2]],[.37,lane,plane],[x,lane,plane],[x,dst[1],plane],[x,dst[1],regZ],[x+.17,dst[1],regZ],[dst[0],dst[1],regZ],dst],request.dualGpuId ? .049 : .035,'#d6a76d');
      }
    }
    // In the unfolded inspection view the tray hoses remain attached to their modeled
    // quick couplings. The tour reads the very same centerlines used to emit each tube.
    function buildCoolingBranch(){
      const feed=hall.coolingByRack?.[id]||hall.coolingPaths,server=servers.find(s=>s.id===board);
      if((!request.cooling&&!request.dualGpuId)||pcie||!server||feed?.rackIndex!==id||!feed.supply?.length||!feed.return?.length)return null;
      const chips=t.gpus.filter(g=>g.serverId===server.id),partById=new Map(),branches={};
      const cold='#4fbab9',warm='#c483aa',brass='#ba9270';
      const local=p=>[(p[0]-xf.dx)/xf.sx,(p[1]-xf.dy)/xf.sy,(p[2]-xf.oz)/xf.sz];
      const worldPath=points=>points.map(m.world);
      function tube(n,points,r,tone){
        item(n);
        for(let i=1;i<points.length;i++){
          if(Math.hypot(...difference(points[i],points[i-1]))>1e-7)beam(points[i-1],points[i],r,tone,8);
        }
        return worldPath(points);
      }
      function fitting(owner,suffix,label,medium,key,anchor){
        const n={id:owner.id+'-'+suffix,kind:'coolant',label,medium,key,serverId:server.id};
        partById.set(n.id,n);put(n,anchor);return n;
      }
      const bottom=low+server.index*unitH,deck=gpuLocations[chips[0].id][2]+.15;
      const tapS=[10.25,6.91,bottom+.24],tapR=[10.79,7.49,bottom+.44];
      const atS=local(feed.supply.at(-1)),atR=local(feed.return[0]);
      const manifoldS=fitting(t,'MS','供液歧管','supply','rack',tapS);
      const manifoldR=fitting(t,'MR','回液歧管','return','rack',tapR);
      function manifold(port,tap,n,tone,isReturn){
        const top=[tap[0],tap[1],Math.max(17.25,port[2])],elbow=[top[0],port[1],top[2]];
        const leg=[port,[port[0],port[1],top[2]],elbow,top,tap];
        const path=tube(n,isReturn?leg.reverse():leg,.125,tone);
        // Tracing this tap toward the CDU uses only the portion above the tap.
        const tail=isReturn?fitting(t,'MR-LOW','回液歧管下段','return','rack',tap):n;
        tube(tail,[tap,[tap[0],tap[1],.80]],.125,tone);
        for(const tray of servers){
          const z=low+tray.index*unitH+(isReturn?.44:.24);
          beam([tap[0]-.24,tap[1],z],[tap[0],tap[1],z],.105,'#98aaad',8);
          beam([tap[0]-.17,tap[1],z],[tap[0]-.225,tap[1],z],.128,'#bea773',6);
          if(tray!==server)beam([tap[0]-.22,tap[1],z],[tap[0]-.26,tap[1],z],.088,slot,8);
        }
        for(const z of [1.05,5.6,11.63,15.95]){
          beam([tap[0],tap[1],z],[tap[0],tap[1],z+.086],.165,metal,10);
          box(9.93,tap[1]-.09,z,tap[0]-9.93,.18,.084,body,metal);
        }
        return path;
      }
      const rackSupply=manifold(atS,tapS,manifoldS,cold,false),rackReturn=manifold(atR,tapR,manifoldR,warm,true);
      const qS=[.31,6.95,deck],qR=[.31,.98,deck+.06];
      const boardS=[-.40,6.18,deck],boardR=[-.40,1.74,deck+.06];
      const hoseS=fitting(server,'QS','托盘供液快接','supply','server',qS);
      const hoseR=fitting(server,'QR','托盘回液快接','return','server',qR);
      const traySupply=tube(hoseS,[tapS,[9.95,6.91,tapS[2]],[9.29,6.95,deck],[2.03,6.95,deck],qS,[-.11,6.95,deck],boardS],.079,cold);
      const trayReturn=tube(hoseR,[boardR,[-.11,.98,qR[2]],qR,[8.92,.98,qR[2]],[9.23,1.36,qR[2]],[9.23,7.49,tapR[2]],tapR],.079,warm);
      for(const [n,p] of [[hoseS,qS],[hoseR,qR]]){
        item(n);beam([p[0]-.13,p[1],p[2]],[p[0]+.13,p[1],p[2]],.13,'#afbbb4',8);
        beam([p[0]-.07,p[1],p[2]],[p[0]+.02,p[1],p[2]],.145,brass,8);
        beam([p[0]-.20,p[1],p[2]],[p[0]-.12,p[1],p[2]],.11,n===hoseS?cold:warm,8);
        for(const dx of [-.25,.20]){
          beam([p[0]+dx,p[1],p[2]],[p[0]+dx+.055,p[1],p[2]],.115,'#91a4aa',6);
          beam([p[0]+dx-.016,p[1],p[2]],[p[0]+dx,p[1],p[2]],.112,slot,10);
        }
        beam([p[0]+.13,p[1],p[2]],[p[0]+.19,p[1],p[2]],.105,n===hoseS?cold:warm,10);
      }
      // Two separate common headers have one tee per plate. Take only the prefix
      // ending at that plate, so a branch never detours to a neighboring GPU.
      // Supply and return headers sit on opposite edges. The longer branch runs
      // outside the shorter one on each side, so their elbows cannot intersect.
      const positions=chips.map(g=>{const [x,y]=gpuLocations[g.id],row=g.index%2;
        return {g,x,y,sx:x-.68-.15*(1-row),rx:x+.61+.15*row};});
      const hotHeaderIds=[];
      function header(start,n,axis,tone){
        const tees=[start,...positions.map(p=>[p[axis],start[1],start[2]]).sort((a,b)=>b[0]-a[0])];
        if(n===hoseR){
          for(let i=1;i<tees.length;i++){
            const part=fitting(server,'RH-'+i,'托盘回液集管','return','server',tees[i]);
            tube(part,[tees[i-1],tees[i]],.065,tone);hotHeaderIds.push(part.id);
          }
        }else tube(n,tees,.065,tone);
        return x=>tees.slice(0,tees.findIndex(p=>p[0]===x)+1);
      }
      const supplyTee=header(boardS,hoseS,'sx',cold),returnTee=header(boardR,hoseR,'rx',warm);
      for(const {g,x,y,sx,rx} of positions){
        const z=gpuLocations[g.id][2],channel=z+.105;
        const plate=fitting(g,'CP',g.label+' 冷板','supply','gpu',[x,y,channel]);
        plate.gpuNumber=g.number;
        item(plate);
        // Exposed copper section with an insulating perimeter gasket and two
        // staggered baffles. The visible cutaway retains the GPU's pick footprint.
        const outline=(w,h,c)=>[[x-w+c,y-h],[x+w-c,y-h],[x+w,y-h+c],[x+w,y+h-c],
          [x+w-c,y+h],[x-w+c,y+h],[x-w,y+h-c],[x-w,y-h+c]];
        m.prism(outline(.48,.45,.091),z,.038,'#88492b','#db9a60');
        m.prism(outline(.46,.43,.086),z+.038,.016,'#23323b','#40535b');
        m.prism(outline(.443,.413,.079),z+.054,.018,'#945c35','#955b3b');
        for(const edgeY of [y-.406,y+.37])box(x-.352,edgeY,z+.072,.704,.036,.084,'#aa7650','#e6b888');
        for(let i=0;i<11;i++)for(const offset of [-.327,.268]){
          box(x-.285+i*.055,y+offset,z+.072,.022,.061,.046,'#a96534','#f3b776');
        }
        for(const end of [-1,1])box(x+end*.417-.019,y-.132,z+.072,.038,.264,.081,'#a36a44','#d9a86a');
        for(const dx of [-.375,.375])for(const dy of [-.315,.315]){
          m.cylinder(x+dx,y+dy,z+.072,.058,.049,'#344650','#e5bb89',8);
          screw(x+dx,y+dy,z+.121,.045);
        }
        for(const side of [-1,1]){
          const portX=x+side*.40,portY=y-side*.21;
          // A cut section exposes the inlet and outlet with a metal compression collar.
          const outer=side<0?[sx+.09,y+.21,deck]:[rx-.09,y-.21,boardR[2]];
          const joint=d=>[portX+side*d,portY,channel+(outer[2]-channel)*d/Math.abs(outer[0]-portX)];
          beam(joint(0),joint(.074),.077,brass,6);
          beam(joint(.074),joint(.098),.071,slot,10);
          beam(joint(.098),joint(.115),.073,edge,10);
          beam(joint(.115),joint(.127),.066,side<0?cold:warm,10);
          box(x+(side===1?-.31:-.115),y+side*.106-.021,z+.072,.425,.042,.078,'#bd7a4c','#e3b07d');
        }
        const mid=[x,y,channel],sTee=supplyTee(sx),rTee=returnTee(rx);
        const supply=[[sx,boardS[1],deck],[sx,y+.31,deck],[sx+.09,y+.21,deck],
          [x-.40,y+.21,channel],[x+.22,y+.21,channel],[x+.22,y,channel],mid];
        const ret=[mid,[x-.22,y,channel],[x-.22,y-.21,channel],[x+.40,y-.21,channel],
          [rx-.09,y-.21,boardR[2]],[rx,y-.31,boardR[2]],[rx,boardR[1],boardR[2]]];
        const inlet=fitting(g,'CP-IN',g.label+' 冷板供液支管','supply','gpu',supply[1]);
        const outlet=fitting(g,'CP-OUT',g.label+' 冷板回液支管','return','gpu',ret[4]);
        inlet.gpuNumber=outlet.gpuNumber=g.number;
        tube(inlet,supply,.044,cold);tube(outlet,ret,.044,warm);
        for(const [part,port,run] of [[inlet,supply[0],1],[outlet,ret.at(-1),-1]]){
          item(part);
          beam([port[0],port[1],port[2]],[port[0],port[1]-run*.087,port[2]],.068,metal,8);
          beam([port[0],port[1]-run*.083,port[2]],[port[0],port[1]-run*.109,port[2]],.061,slot,8);
        }
        branches[g.id]={plate,returnIds:[plate.id,outlet.id,...hotHeaderIds.slice(0,rTee.length-1),hoseR.id,manifoldR.id],chipSupply:worldPath([...sTee,...supply.slice(1)]),
          chipReturn:worldPath([...ret,...rTee.slice(0,-1).reverse()])};
      }
      return {manifoldS,manifoldR,hoseS,hoseR,rackSupply,traySupply,trayReturn,rackReturn,branches,partById};
    }
    const cooling=buildCoolingBranch();
    const laneCount=hall.rackPoints.findIndex(p=>p.rowIndex===1),perLane=laneCount===-1?hall.rackPoints.length:laneCount;
    const first=hall.rackPoints[0].pos,nextLane=hall.rackPoints[perLane]?.pos||first,nextColumn=perLane>1?hall.rackPoints[1].pos:first;
    const grid=[first[0],first[1],nextLane[0]-first[0],nextColumn[1]-first[1]];
    const extractionVector=[-size[0]*.54,0,0],palette=new Uint8Array(256*4);
    let priorPath,priorStep,priorGpu;
    const geometry={vertices:new Float32Array(m.buffer),faces:m.faces,assets,anchors,edgePoints,cooling,boardBounds,center,size,grid,perLane,frontYaw:-Math.PI/2,hinge:hinges[0],hinges,
      extractionVector,moduleBounds,moduleDetails,selectedIndex:0,selectedId:null,ownerRow:rack.rowIndex,rowRole:0,rowLocal:map.get(t.rowdist.id),doorId:doorNode.id,palette,stateVersion:0,
      updateState(rig){
        if(geometry.stateVersion&&priorPath===rig.highlight&&priorStep===rig.highlightStep&&priorGpu===rig.dualGpuId&&geometry.selectedId===rig.selectedId)return;
        priorPath=rig.highlight;priorStep=rig.highlightStep;priorGpu=rig.dualGpuId;geometry.selectedId=rig.selectedId;geometry.selectedIndex=map.get(rig.selectedId)||0;
        const heat=new Set(cooling?.branches[rig.dualGpuId]?.returnIds);
        const ids=new Set(rig.highlight||[]);
        for(let i=1;i<assets.length;i++){
          const n=assets[i];
          const inPath=n.kind==='cable'?ids.has(n.from)&&ids.has(n.to):ids.has(n.id);
          const upstream=n.kind==='cable'?n.upstream:n.kind==='rowdist'||n.kind==='pdu';
          if(rig.dualGpuId){
            const adjacent=n.kind==='gpu'||n.kind==='cable'||n.kind==='coolant';
            palette[i*4]=heat.has(n.id)?2:n.id===rig.dualGpuId?4:inPath&&n.kind!=='server'?1:adjacent?5:0;
          }else palette[i*4]=n.id===rig.highlightStep?4:n.id===rig.selectedId?3:inPath?(upstream?1:2):0;
        }
        geometry.rowRole=palette[geometry.rowLocal*4];geometry.stateVersion++;
      },
      anchor(nodeId,extension=0){const a=anchors[nodeId];if(!a)return null;return nodeId===geometry.selectedId?along(a,extractionVector,clamp(extension,0,1)):a.slice();}};
    return geometry;
  }

  const pitch0=.535,yaw0=-.52,overviewZoom=1.045;
  function projectPoint(p,cam) {
    const u=p[0]*cam.ca-p[1]*cam.sa,v=p[0]*cam.sa+p[1]*cam.ca;
    return [cam.cx+u*cam.scale,cam.cy+(v*cam.sp-p[2]*cam.cp)*cam.scale,v*cam.cp+p[2]*cam.sp];
  }
  // Inspect only the unfolded board through any hall wall in front. Other scene pixels retain their depth.
  function boardWindow(detail,cam,width,height){
    if(!cam.rig?.boardInspect||!detail?.boardBounds)return null;
    const points=detail.boardBounds.map(p=>projectPoint(p,cam));
    const sx=width/cam.width,sy=height/cam.height;
    const x0=clamp(Math.floor(Math.min(...points.map(p=>p[0]))*sx),0,width),x1=clamp(Math.ceil(Math.max(...points.map(p=>p[0]))*sx),0,width);
    const y0=clamp(Math.floor(Math.min(...points.map(p=>p[1]))*sy),0,height),y1=clamp(Math.ceil(Math.max(...points.map(p=>p[1]))*sy),0,height);
    return x1>x0&&y1>y0?{x0,x1,y0,y1}:null;
  }
  // Reserve the full screen footprint of equipment a visitor can pick through the canvas.
  function zoneObstacles(model,cam,touchCapable){
    // Browsers can retarget taps to neighboring buttons outside their CSS boxes.
    // any-pointer and maxTouchPoints also cover laptops with a mouse and a touch screen.
    if(touchCapable===undefined)touchCapable=Boolean(globalThis.navigator?.maxTouchPoints||globalThis.matchMedia?.('(any-pointer: coarse)').matches);
    const hitMargin=touchCapable?36:4;
    function projectBox(min,max){
      const center=min.map((v,i)=>(v+max[i])/2),[x,y]=projectPoint(center,cam);
      const half=min.map((v,i)=>(max[i]-v)/2),c=Math.abs(cam.ca),s=Math.abs(cam.sa);
      const rx=(c*half[0]+s*half[1])*cam.scale+hitMargin;
      const ry=((s*half[0]+c*half[1])*Math.abs(cam.sp)+half[2]*Math.abs(cam.cp))*cam.scale+hitMargin;
      return {left:x-rx,right:x+rx,top:y-ry,bottom:y+ry};
    }
    const units=Object.values(model.coolingBounds),station=model.layout.station,boxes=[];
    if(units.length){
      const min=[0,1,2].map(k=>Math.min(...units.map(u=>u.min[k])));
      const max=[0,1,2].map(k=>Math.max(...units.map(u=>u.max[k])));
      max[1]+=1.05; // The two dedicated front pipe stubs extend beyond the plinth.
      boxes.push(projectBox(min,max));
    }
    boxes.push(projectBox([station.x0,station.y0,.4],[station.x1,station.y1,8.4]));
    return boxes.filter(r=>r.right>=0&&r.left<=cam.width&&r.bottom>=0&&r.top<=cam.height);
  }

  // x/y are the label's bottom-center anchor. For axis-aligned obstacles a nearest free placement
  // has each coordinate either at the desired value or touching a viewport / obstacle boundary.
  function zonePlacement(point,w,h,viewport,blocked,below=false){
    const [px,py]=point,half=w/2,left=half+4,right=viewport.width-half-4,top=h+4,bottom=viewport.height-30;
    if(left>right||top>bottom)return null;
    const idealX=clamp(px,left,right),idealY=clamp(below?py+h+15:py-14,top,bottom);
    const xs=[idealX,left,right],ys=[idealY,top,bottom];
    const keepOut=[...blocked,{left:px-3,right:px+3,top:py-3,bottom:py+3}];
    for(const r of keepOut){
      xs.push(clamp(r.left-half-2,left,right),clamp(r.right+half+2,left,right));
      ys.push(clamp(r.top-2,top,bottom),clamp(r.bottom+h+2,top,bottom));
    }
    let best=null,score=Infinity;
    for(const x of xs)for(const y of ys){
      const d=(x-idealX)**2+(y-idealY)**2;if(d>=score)continue;
      const box={left:x-half,right:x+half,top:y-h,bottom:y};
      if(keepOut.some(r=>box.left<r.right&&box.right>r.left&&box.top<r.bottom&&box.bottom>r.top))continue;
      best={x,y,w,h,box};score=d;
    }
    return best;
  }

  function webRenderer(canvas) {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,preserveDrawingBuffer:false,premultipliedAlpha:true});
    if(!gl)return null;
    const vertex=`
      attribute vec3 aPos,aColor,aNormal,aMeta;
      attribute vec2 aPivot;
      uniform vec4 uView,uScreen,uCuts,uRig,uPin,uPull,uWindow,uScope,uGrid;uniform float uOverlay,uPerLane;
      uniform float uCut,uTime,uPass;
      varying vec3 vColor,vWorld,vNormal,vTag;
      varying float vGate;varying vec3 vInfo;
      const vec3 light=normalize(vec3(-.56,-.64,.78));
      vec3 sunlight(vec3 p){vec3 right=normalize(vec3(.64,-.56,0.));return vec3(dot(p,right)/95.,dot(p,cross(light,right))/86.,-dot(p,light)/116.);}
      void main(){
        float part=floor(aMeta.y+.001),hall=fract(aMeta.y+.001)*10.;
        float localCut=hall<.5?uCuts.x:hall<1.5?uCuts.y:hall<2.5?uCuts.z:uCuts.w;
        float phase=clamp(localCut/.96,0.,1.);
        vec3 p=aPos,norm=aNormal;
        if(uOverlay>.5&&(part==7.||part==11.)){
          vec2 pin=part==7.?uPin.xy:uPin.zw;float a=(part==7.?1.:-1.)*1.46*uRig.z;
          mat2 rotation=mat2(cos(a),sin(a),-sin(a),cos(a));p.xy=pin+rotation*(p.xy-pin);norm.xy=rotation*norm.xy;
        }
        if(uOverlay>.5&&part==8.&&abs(aPivot.x-uRig.w)<.2)p+=uPull.xyz*uPull.w;
        if(aMeta.z>5.5&&aMeta.z<6.5){
          float angle=uTime*3.35+dot(aPivot,vec2(.2,.14));vec2 q=p.xy-aPivot;
          p.xy=aPivot+vec2(cos(angle)*q.x-sin(angle)*q.y,sin(angle)*q.x+cos(angle)*q.y);
        }
        if(part==2.)p.z+=8.8*smoothstep(0.,.42,phase)*(1.-.22*smoothstep(.66,1.,phase));
        vColor=aColor;vWorld=p;vNormal=norm;vTag=vec3(aMeta.x,part,aMeta.z);vInfo=vec3(floor(hall+.1),aPivot.x,aPivot.y);
        vGate=24.3-57.*smoothstep(.19,.965,phase);
        if(uPass==1.)gl_Position=vec4(sunlight(p),1.);
        else{
          float x=p.x*uView.x-p.y*uView.y,d=p.x*uView.y+p.y*uView.x,y=d*uView.z-p.z*uView.w;
          gl_Position=vec4(x*uScreen.x+uScreen.z,-y*uScreen.y+uScreen.w,-(d*uView.w+p.z*uView.z)/360.,1.);
        }
        bool removeBackground=false;
        if(uPass!=1.&&uRig.x>=0.&&uOverlay<.5){
          float distanceHall=vInfo.x-uRig.x;
          if(part==12.||part==5.||aMeta.z>=9.)removeBackground=true;
          if((part==1.||part==2.)&&distanceHall*uView.y>.05)removeBackground=true;
          if(part==4.&&abs(distanceHall)<.2){
            float index=aPivot.x-1.,q=floor(index/uPerLane),j=mod(index,uPerLane);
            vec2 offset=uGrid.xy+vec2(q*uGrid.z,j*uGrid.w)-uWindow.xy;
            float ahead=dot(offset,vec2(uView.y,uView.x)),right=dot(offset,vec2(uView.x,-uView.y));
            if(ahead>.12*uWindow.w&&abs(right)<uScope.z*.87)removeBackground=true;
          }
        }
        bool replaceRack=uPass!=1.&&uOverlay<.5&&abs(vInfo.x-uRig.x)<.1&&(part==4.||part==5.)&&abs(aPivot.x-1.-uRig.y)<.1;
        if(removeBackground||replaceRack||(part>=3.&&localCut<.002)||(part>=1.&&part<=2.&&phase>.999))gl_Position=vec4(4.,4.,4.,1.);
      }`;
    const fragment=`
      precision highp float;
      varying vec3 vColor,vWorld,vNormal,vTag;
      varying float vGate;varying vec3 vInfo;
      uniform float uPass,uCut,uTime,uLoad,uShadowScale,uCircuit,uObserve;uniform vec4 uCuts,uAim,uRig,uWindow,uScope;uniform float uOverlay,uSource;
      uniform vec2 uSection;
      uniform vec3 uSelection;
      uniform vec4 uView;
      uniform sampler2D uShadow,uRoles;
      const vec3 light=normalize(vec3(-.56,-.64,.78));
      float blocked(vec2 uv,float z){vec4 enc=texture2D(uShadow,uv);return step(dot(enc.rg,vec2(1.,1./255.))+.00076,z);}
      float shadowAt(vec3 p){
        vec3 right=normalize(vec3(.64,-.56,0.));
        vec2 uv=vec2(dot(p,right)/95.,dot(p,cross(light,right))/86.)*.5+.5;
        float d=.5-dot(p,light)/232.,r=uShadowScale;
        vec2 f=fract(uv/r-.5),base=uv-f*r;
        float a=mix(blocked(base,d),blocked(base+vec2(r,0.),d),f.x);
        float b=mix(blocked(base+vec2(0.,r),d),blocked(base+vec2(r,r),d),f.x);
        return mix(a,b,f.y);
      }
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4375.5453);}
      void main(){
        float part=vTag.y,mat=vTag.z;
        bool realPanel=uRig.x>=0.&&part==10.&&abs(vInfo.x-uRig.x)<.2&&abs(vInfo.y-uScope.x-1.)<.2;
        if(part>=1.&&part<=2.&&vWorld.y>vGate)discard;
        if(part>=1.&&part<=2.&&(vInfo.x-uSection.x)*uView.y>0.&&vWorld.z>uSection.y)discard;
        float channel=mat>=13.?4.:mat==9.?1.:mat==11.?3.:2.;
        if(mat>=9.&&(uCircuit>4.5||uPass!=0.||(uObserve>.5&&abs(channel-uObserve)>.25)))discard;
        if(uPass==1.){vec2 enc=fract(gl_FragCoord.z*vec2(1.,255.));enc.x-=enc.y/255.;gl_FragColor=vec4(enc,0.,1.);return;}
        if(uPass==2.){
          if(uOverlay>.5||realPanel){gl_FragColor=vec4((realPanel?uSource:vInfo.y)/255.,0.,1./255.,1.);return;}
          float hit=(part==1.||part==2.)&&vTag.x==1.?16.+vInfo.x:part==4.&&vTag.x<20.?4.:vTag.x;
          gl_FragColor=vec4(hit/255.,part==4.?vInfo.y/255.:0.,0.,1.);return;
        }
        vec3 n=normalize(vNormal),eye=vec3(uView.y*uView.w,uView.x*uView.w,uView.z),h=normalize(light+eye);
        float top=max(0.,n.z),nd=max(0.,dot(n,light)),nv=max(0.,dot(n,eye)),fres=pow(1.-nv,3.);
        float sh=shadowAt(vWorld+n*.025);
        vec3 hemi=mix(vec3(.56,.64,.73),vec3(.82,.88,.95),top);
        vec3 col=vColor*(hemi*.74+vec3(.57,.54,.49)*nd*(1.-sh*.89));
        col*=1.-sh*.12;
        if(part<3.)col*=1.-.18*(1.-top)*(1.-smoothstep(.46,2.4,vWorld.z));
        if(mat==1.||mat==6.||mat==7.){
          float glint=pow(max(dot(n,h),0.),22.)*.27;
          col+=vec3(.12,.16,.18)*(fres+.23*top)+vec3(.88,.84,.72)*glint*(1.-sh);
          if(mat==7.)col+=vec3(.075,.032,.006);
          if(mat==1.&&top>.9)col+=vec3(.012)*sin(vWorld.y*3.4);
          if(mat==1.&&part==1.&&top<.1){
            float seam=abs(fract((vWorld.x+vWorld.y)*.8)-.5);
            col*=1.-.16*(1.-smoothstep(.0,.048,seam));
          }
        }else if(mat==2.){
          vec3 ray=reflect(-eye,n);
          float horizon=smoothstep(.17,.85,fract(vWorld.z*.095+ray.x*.13));
          float reflected=smoothstep(.76,.96,sin((vWorld.x-vWorld.y)*.44+ray.x*4.+vWorld.z*.12));
          vec3 sky=mix(vec3(.037,.14,.225),vec3(.31,.62,.75),horizon+.32*fres);
          col=mix(col,sky,.64)+vec3(.06,.095,.12)*reflected*(1.-sh*.65);
        }else if(mat==3.){
          float grain=hash(floor(vWorld.xy*7.));
          col*=.985+.03*grain;
          if(vWorld.z>.3&&top>.9){
            vec2 slab=fract(vWorld.xy/4.);
            vec2 edge=min(slab,1.-slab);
            float joint=1.-smoothstep(.002,.018,min(edge.x,edge.y));
            col*=.98+.037*hash(floor(vWorld.xy/4.))-.16*joint;
          }
        }else if(mat==4.)col+=vec3(.004,.046,.013)*(.2+nd);
        else if(mat==5.)col=vColor*(.66+uLoad*.34)+vColor*.07;
        else if(mat==8.)col+=vec3(.008,.030,.036)*fres;
        else if(mat>=9.){
          float bulb=pow(max(cos((vInfo.y-uTime*8.)*.55),0.),6.);
          vec3 ec=mat==9.?vec3(1.,.74,.38):mat==10.?vec3(.40,.99,.87):mat==11.?vec3(.43,.75,1.):mat==12.?vec3(.98,.65,.85):mat==13.?vec3(.76,.65,1.):vec3(.73,.82,.96);
          col=mix(col,ec,.25+(.18+.55*bulb)*step(.001,uLoad)+step(.5,uCircuit)*.15);
          if(uCircuit>.5&&abs(channel-uCircuit)>.2)col=mix(vec3(.17,.21,.235),col,.12);
        }
        float localCut=vInfo.x<.5?uCuts.x:vInfo.x<1.5?uCuts.y:vInfo.x<2.5?uCuts.z:uCuts.w;
        if(part>=1.&&part<=2.&&localCut>.18&&localCut<.96){
          float rim=1.-smoothstep(.06,.35,abs(vGate-vWorld.y));col=mix(col,vec3(.54,.92,.87),rim*.8);
        }
        bool outdoorCooling=vTag.x>=${firstCoolingPick}.&&vTag.x<${firstCoolingPick+maxCoolingUnits}.;
        float family=vTag.x<3.5?vTag.x:(vTag.x==4.||vTag.x==24.||(vTag.x>=20.&&vTag.x<=22.))?1.:(vTag.x==9.||vTag.x==10.||vTag.x==23.||outdoorCooling)?2.:3.;
        float selected=family<.5?0.:family<1.5?uSelection.x:family<2.5?uSelection.y:uSelection.z;
        vec3 accent=vTag.x<1.5?vec3(.16,.68,.67):(vTag.x<2.5||outdoorCooling)?vec3(.93,.56,.24):vec3(.33,.58,.91);
        col=col*(1.+selected*.04)+accent*selected*(.034+.095*fres);
        if(uAim.w>.5&&abs(vTag.x-uAim.w)<.25){
          vec3 ds=vWorld-uAim.xyz;float local=outdoorCooling?1.:exp(-dot(ds,ds)*.083);
          col+=vec3(.10,.22,.19)*local*(.46+fres);
        }
        if(part==12.&&mat<9.&&uObserve>.5){float gray=dot(col,vec3(.24,.56,.20));col=mix(vec3(gray*.75,gray*.82,gray*.86),col,.18);}
        float role=realPanel?uScope.y:0.;
        if(uOverlay>.5)role=texture2D(uRoles,vec2((vInfo.y+.5)/256.,.5)).r*255.;
        if(uRig.x>=0.&&uOverlay<.5&&!realPanel){
          float gray=dot(col,vec3(.25,.57,.18));col=mix(vec3(gray*.81,gray*.91,gray),col,.34)*.81;
        }
        if(uOverlay>.5){
          float fill=.77+.24*max(dot(n,eye),0.)+.12*top+.08*nd;
          col=vColor*fill+vec3(.021,.034,.042)+.11*pow(max(dot(n,h),0.),18.);
        }
        if(role>4.5){
          float gray=dot(col,vec3(.23,.57,.20));col=mix(vec3(gray*.63,gray*.75,gray*.79),col,.12);
        }else if(role>.5){
          vec3 tone=role<1.5?vec3(.99,.56,.19):role<2.5?vec3(.18,.86,.76):role<3.5?vec3(1.,.78,.30):vec3(.76,.91,1.);
          bool extracted=part==8.&&role>=2.5;
          float tint=extracted?.23:role>=2.5?.60:.49;
          col=mix(col,tone,tint)+tone*((extracted?.06:.11)+.15*fres);
        }
        gl_FragColor=vec4(clamp(col,0.,1.),1.);
      }`;
    const shaders=[];
    function compile(type,src){
      const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
      shaders.push(shader);return shader;
    }
    const prog=gl.createProgram();gl.attachShader(prog,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error('场景着色器连接失败');
    gl.useProgram(prog);
    const vb=gl.createBuffer(),detailBuffer=gl.createBuffer(),U={};
    for(const n of ['View','Screen','Cut','Time','Pass','Load','ShadowScale','Selection','Shadow','Circuit','Cuts','Aim','Rig','Pin','Pull','Scope','Window','Source','Overlay','Grid','PerLane','Roles','Observe','Section'])U[n]=gl.getUniformLocation(prog,'u'+n);
    const attrs=[['aPos',3,0],['aColor',3,12],['aNormal',3,24],['aMeta',3,36],['aPivot',2,48]].map(([n,k,off])=>[gl.getAttribLocation(prog,n),k,off]);
    const shadowSize=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    function texture(size,data,height=size){
      const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,height,0,gl.RGBA,gl.UNSIGNED_BYTE,data);return t;
    }
    const fallback=texture(1,new Uint8Array([255,255,255,255])),shadow=texture(shadowSize,null);
    const fb=gl.createFramebuffer(),rb=gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,shadowSize,shadowSize);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,shadow,0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
    const hasShadow=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.activeTexture(gl.TEXTURE1);
    const roles=texture(256,new Uint8Array(1024),1);gl.uniform1i(U.Roles,1);gl.activeTexture(gl.TEXTURE0);
    let count=0,lastShadow=-10,model=null,detail=null,uploaded=null,paletteVersion=-1;
    let chunks=[];
    function spatialChunks(vertices){
      const out=[],stride=14,block=1536,n=vertices.length/stride;
      for(let first=0;first<n;first+=block){
        const end=Math.min(n,first+block);
        let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
        for(let v=first*stride;v<end*stride;v+=stride){
          const x=vertices[v],y=vertices[v+1],z=vertices[v+2],part=Math.floor(vertices[v+10]+.001);
          if(vertices[v+11]===6){
            const cx=vertices[v+12],cy=vertices[v+13],r=Math.hypot(x-cx,y-cy);
            x0=Math.min(x0,cx-r);x1=Math.max(x1,cx+r);y0=Math.min(y0,cy-r);y1=Math.max(y1,cy+r);
          }else{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
          z0=Math.min(z0,z);z1=Math.max(z1,z+(part===2?8.8:0));
        }
        out.push({first,end,x:(x1+x0)/2,y:(y1+y0)/2,z:(z1+z0)/2,rx:(x1-x0)/2,ry:(y1-y0)/2,rz:(z1-z0)/2});
      }
      return out;
    }
    function layer(buffer,n,overlay,cam){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      for(const [a,k,offset] of attrs){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,k,gl.FLOAT,false,56,offset);}
      gl.uniform1f(U.Overlay,overlay);
      if(!cam||cam.width/cam.scale>85){gl.drawArrays(gl.TRIANGLES,0,n);return;}
      const {ca,sa,sp,cp,scale,cx,cy,width,height}=cam;let first=-1,end=0;
      for(const c of chunks){
        const x=cx+(c.x*ca-c.y*sa)*scale,y=cy+((c.x*sa+c.y*ca)*sp-c.z*cp)*scale;
        const rx=(Math.abs(ca)*c.rx+Math.abs(sa)*c.ry)*scale+2;
        const ry=((Math.abs(sa)*c.rx+Math.abs(ca)*c.ry)*sp+c.rz*cp)*scale+2;
        if(x+rx>=0&&x-rx<=width&&y+ry>=0&&y-ry<=height){if(first<0)first=c.first;end=c.end;}
        else if(first>=0){gl.drawArrays(gl.TRIANGLES,first,end-first);first=-1;}
      }
      if(first>=0)gl.drawArrays(gl.TRIANGLES,first,end-first);
    }
    function renderLayers(cam){
      layer(vb,count,0,cam);
      if(!detail)return;
      const board=boardWindow(detail,cam,canvas.width,canvas.height);
      if(board){
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(board.x0,canvas.height-board.y1,board.x1-board.x0,board.y1-board.y0);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.SCISSOR_TEST);
      }
      layer(detailBuffer,detail.vertices.length/14,1);
    }
    function draw(cam,selected,pick=false){
      gl.useProgram(prog);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.DITHER);gl.disable(gl.BLEND);
      const active=cam.rig;detail=model?.getRackRig(active)||null;
      if(detail){
        if(uploaded!==detail){
          gl.bindBuffer(gl.ARRAY_BUFFER,detailBuffer);gl.bufferData(gl.ARRAY_BUFFER,detail.vertices,gl.STATIC_DRAW);
          uploaded=detail;paletteVersion=-1;
        }
        if(detail.stateVersion!==paletteVersion){
          gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,roles);
          gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,1,gl.RGBA,gl.UNSIGNED_BYTE,detail.palette);
          gl.activeTexture(gl.TEXTURE0);paletteVersion=detail.stateVersion;
        }
        const [a,b]=detail.hinges,sz=detail.size;
        gl.uniform4f(U.Rig,active.hallIndex,active.rackIndex,clamp(active.door||0,0,1),detail.selectedIndex);
        gl.uniform4f(U.Pin,a[0],a[1],b[0],b[1]);gl.uniform4f(U.Pull,...detail.extractionVector,clamp(active.extraction||0,0,1));
        gl.uniform4f(U.Window,...detail.center,Math.max(...sz));gl.uniform4f(U.Scope,detail.ownerRow,detail.rowRole,sz[1]*.85+sz[0]*.75,sz[2]*.80+sz[1]*.28);
        gl.uniform1f(U.Source,detail.rowLocal);gl.uniform4fv(U.Grid,detail.grid);gl.uniform1f(U.PerLane,detail.perLane);
      }else{gl.uniform4f(U.Rig,-10,-10,0,0);gl.uniform4f(U.Window,0,0,0,1);gl.uniform4f(U.Scope,-10,0,1,1);}
      gl.uniform4f(U.View,cam.ca,cam.sa,cam.sp,cam.cp);
      gl.uniform2f(U.Section,cam.openIndex,cam.sectionHeight);
      gl.uniform4f(U.Screen,2*cam.scale/cam.width,2*cam.scale/cam.height,2*cam.cx/cam.width-1,1-2*cam.cy/cam.height);
      gl.uniform4fv(U.Cuts,cam.cuts);gl.uniform4fv(U.Aim,cam.aim);gl.uniform1f(U.Circuit,cam.circuit);gl.uniform1f(U.Observe,cam.observing||0);gl.uniform1f(U.Cut,cam.cut);gl.uniform1f(U.Time,cam.time);gl.uniform1f(U.Load,cam.load);gl.uniform3fv(U.Selection,cam.highlight);
      gl.uniform1i(U.Shadow,0);gl.uniform1f(U.ShadowScale,1/shadowSize);gl.activeTexture(gl.TEXTURE0);
      // The courtyard and hall shadows depend on roof removal. Cabinet animation uses its local material lighting.
      const section=cam.sectionHeight<24?(cam.sa>0?1:-1)*Math.round(24-cam.sectionHeight):0;
      const shadowStep=cam.cuts.reduce((sig,v)=>sig*11+Math.round(v*10),0)*51+25+section;
      if(hasShadow&&shadowStep!==lastShadow){
        gl.bindTexture(gl.TEXTURE_2D,fallback);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,shadowSize,shadowSize);
        gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.uniform1f(U.Pass,1);layer(vb,count,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);lastShadow=shadowStep;
      }
      gl.bindTexture(gl.TEXTURE_2D,hasShadow?shadow:fallback);gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(U.Pass,pick?2:0);renderLayers(cam);
    }
    return {draw,upload(next){model=next;gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,model.vertices,gl.STATIC_DRAW);count=model.vertices.length/14;chunks=spatialChunks(model.vertices);lastShadow=-10;},
      pick(x,y,cam,selected){draw(cam,selected,true);const pix=new Uint8Array(4);gl.readPixels(clamp(Math.floor(x*canvas.width/cam.width),0,canvas.width-1),clamp(canvas.height-1-Math.floor(y*canvas.height/cam.height),0,canvas.height-1),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pix);draw(cam,selected);if(pix[2]===1&&detail){const n=detail.assets[pix[0]];return n?{key:n.kind,nodeId:n.id,hall:cam.rig.hallIndex,rack:cam.rig.rackIndex}:null;}return pix[1]?{key:pickKey(pix[0]),rack:pix[1]-1}:pickKey(pix[0]);},
      dispose(){gl.deleteFramebuffer(fb);gl.deleteRenderbuffer(rb);gl.deleteTexture(shadow);gl.deleteTexture(fallback);gl.deleteTexture(roles);gl.deleteBuffer(vb);gl.deleteBuffer(detailBuffer);for(const shader of shaders)gl.deleteShader(shader);gl.deleteProgram(prog);gl.getExtension('WEBGL_lose_context')?.loseContext();}};
  }
  // The CPU renderer uses the same vertices, camera and per-pixel depth test.
  // Each visible pixel also records its component ID, including correct occlusion.
  function softwareRenderer(canvas){
    const ctx=canvas.getContext('2d');let model,frame,pixels,depth,ids,detail=null,paletteVersion=-1;
    const colorWord=(rgb,active)=>{
      const channel=(i)=>Math.round(255*clamp(active?rgb[i]*.904+[.033,.126,.111][i]:rgb[i],0,1));
      return (255<<24)|(channel(2)<<16)|(channel(1)<<8)|channel(0);
    };
    function draw(cam,selected){
      const width=canvas.width,height=canvas.height,sel=zones.indexOf(selected);
      if(!frame||width!==frame.width||height!==frame.height){
        frame=ctx.createImageData(width,height);pixels=new Uint32Array(frame.data.buffer);
        depth=new Float32Array(width*height);ids=new Uint16Array(width*height);
      }
      pixels.fill(0);depth.fill(-Infinity);ids.fill(0);
      const sx=width/cam.width,sy=height/cam.height,active=cam.rig;
      const rig=model.getRackRig(active);
      const roles=[null,[1,.57,.20],[.18,.87,.77],[1,.78,.30],[.78,.91,1]];
      function wash(rgb,role,part){
        if(role===5){
          const gray=.23*rgb[0]+.57*rgb[1]+.20*rgb[2];
          return colorWord(rgb.map((v,k)=>gray*[.63,.75,.79][k]*.88+v*.12),false);
        }
        const target=roles[role];
        if(target&&role>=3&&part===8)return colorWord(rgb.map((v,k)=>v*.77+target[k]*.29),false);
        return colorWord(rgb.map((v,k)=>target?v*(role>=3?.55:.68)+target[k]*(role>=3?.59:.40):v*1.06+.024),false);
      }
      if(rig!==detail||rig&&rig.stateVersion!==paletteVersion){
        detail=rig;
        if(detail){
          paletteVersion=detail.stateVersion;
          for(const f of detail.faces){f.rigRole=detail.palette[f.rigId*4];f.ink=wash(f.rgb.map(v=>Math.min(1,v*1.14+.023)),f.rigRole,f.part);f.activeInk=f.ink;}
        }
      }
      function triangle(a,b,c,ink,id){
        const edgeX=b[0]-a[0],edgeY=b[1]-a[1],sideX=c[0]-a[0],sideY=c[1]-a[1];
        const det=edgeX*sideY-edgeY*sideX;if(Math.abs(det)<.002)return;
        const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5)),x1=Math.min(width-1,Math.floor(Math.max(a[0],b[0],c[0])-.5));
        const y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5)),y1=Math.min(height-1,Math.floor(Math.max(a[1],b[1],c[1])-.5));
        const ux=sideY/det,uy=-sideX/det,vx=-edgeY/det,vy=edgeX/det;
        const dx=x0+.5-a[0],dy=y0+.5-a[1],db=b[2]-a[2],dc=c[2]-a[2];
        let rowU=dx*ux+dy*uy,rowV=dx*vx+dy*vy;
        for(let y=y0;y<=y1;y++,rowU+=uy,rowV+=vy){
          let u=rowU,v=rowV,k=y*width+x0;
          for(let x=x0;x<=x1;x++,u+=ux,v+=vx,k++){
            if(u<-.000001||v<-.000001||u+v>1.000001)continue;
            const z=a[2]+u*db+v*dc;
            if(z>=depth[k]-.000004){pixels[k]=ink;depth[k]=z;if(id!==-1)ids[k]=id;}
          }
        }
      }
      const phase=Array.from({length:4},(_,h)=>[cutState(1,h,cam.cuts[h]),cutState(2,h,cam.cuts[h])]);
      const layers=detail?[model.faces,detail.faces]:[model.faces];
      for(const layer of layers){
        if(detail&&layer===detail.faces){
          const board=boardWindow(detail,cam,width,height);
          if(board)for(let y=board.y0;y<board.y1;y++)depth.fill(-Infinity,y*width+board.x0,y*width+board.x1);
        }
        for(const face of layer){
        const {part,hall,mat}=face,zone=face.group||0,isOuter=part===1||part===2;
        if(isOuter&&(hall-cam.openIndex)*cam.sa>0&&face.points[0][2]>cam.sectionHeight)continue;
        const overlay=Boolean(face.rigId),owner=detail&&hall===active.hallIndex;
        if(owner&&!overlay&&(part===4||part===5)&&face.instance===active.rackIndex)continue;
        const panel=owner&&!overlay&&part===10&&face.instance===detail.ownerRow;
        if(detail&&!overlay){
          if(part===12||part===5||mat>=9||((part===1||part===2)&&(hall-active.hallIndex)*cam.sa>.05))continue;
          if(owner&&part===4){
            const rr=model.plan.dims[hall].rackPoints[face.instance];if(rr){
              const dx=rr.pos[0]-detail.center[0],dy=rr.pos[1]-detail.center[1],sz=detail.size;
              if(dx*cam.sa+dy*cam.ca>.12*Math.max(...sz)&&Math.abs(dx*cam.ca-dy*cam.sa)<(sz[1]*.85+sz[0]*.75)*.87)continue;
            }
          }
        }
        if(part>=3&&cam.cuts[hall]<.002)continue;
        const channel=mat>=13?4:mat===9?1:mat===11?3:2;if(mat>=9&&(cam.circuit===5||cam.observing&&cam.observing!==channel))continue;
        const cs=isOuter?phase[hall][part-1]:null;
        if(cs&&cs.clip<-32.3)continue;
        let points=face.points;
        if(cs&&cam.cuts[hall]>0){
          const output=[];
          for(let i=0;i<points.length;i++){
            const a=points[i],b=points[(i+1)%points.length],keepA=a[1]<=cs.clip,keepB=b[1]<=cs.clip;
            if(keepA)output.push(a);
            if(keepA!==keepB){const t=(cs.clip-a[1])/(b[1]-a[1]);output.push([a[0]+t*(b[0]-a[0]),cs.clip,a[2]+t*(b[2]-a[2])]);}
          }
          points=output;if(points.length<3)continue;
        }
        const pt=face.pivot,angle=pt?cam.time*3.35+pt[0]*.2+pt[1]*.14:0,csA=pt?Math.cos(angle):0,snA=pt?Math.sin(angle):0;
        const p=points.map(v=>{
          let w=v;
          if(overlay&&(part===7||part===11)){
            const side=part===7?0:1,hinge=detail.hinges[side],a=(side?-1:1)*1.46*clamp(active.door||0,0,1);
            const x=v[0]-hinge[0],y=v[1]-hinge[1];w=[hinge[0]+Math.cos(a)*x-Math.sin(a)*y,hinge[1]+Math.sin(a)*x+Math.cos(a)*y,v[2]];
          }
          if(overlay&&part===8&&face.rigId===detail.selectedIndex)w=along(w,detail.extractionVector,clamp(active.extraction||0,0,1));
          if(pt){const x=v[0]-pt[0],y=v[1]-pt[1];w=[pt[0]+csA*x-snA*y,pt[1]+snA*x+csA*y,v[2]];}
          if(cs&&cs.lift)w=[w[0],w[1],w[2]+cs.lift];
          const q=projectPoint(w,cam);q[0]*=sx;q[1]*=sy;return q;
        });
        const focusNear=cam.aim[3]===zone&&zone>0&&(isCoolingPick(zone)||Math.hypot(face.points[0][0]-cam.aim[0],face.points[0][1]-cam.aim[1])<3);
        let ink=(zone>0&&cam.highlight[family(zone)-1]>.35)||focusNear?face.activeInk:face.ink;
        if(detail&&!overlay&&!panel||part===12&&mat<9&&cam.observing)ink=face.contextInk;
        if(panel&&detail.rowRole)ink=wash(face.rgb,detail.rowRole);
        if(mat>=9&&cam.load>0){
          if(Math.cos((face.flow-cam.time*8)*.55)>.6)ink=mat===9?0xff72ceff:mat===10?0xffc5f69e:mat===11?0xffffbe7f:mat===12?0xffe4a9ef:mat===13?0xfff2b5d0:0xffffdfc7;
        }
        if(mat>=9&&cam.circuit!==0&&cam.circuit!==channel)ink=0xff41382e;
        const id=overlay||panel?0x8000|(panel?detail.rowLocal:face.rigId):mat>=9?-1:isOuter&&zone===1?16+hall:zone>=29?0x4000|zone:part===4?((zone<20?4:zone)|((face.instance+1)<<5)):zone;
        for(let i=1;i<p.length-1;i++)triangle(p[0],p[i],p[i+1],ink,id);
        }
      }
      ctx.putImageData(frame,0,0);
    }
    return {draw,upload(m){model=m;for(const f of model.faces){f.ink=colorWord(f.rgb,false);f.activeInk=colorWord(f.rgb,true);const l=.25*f.rgb[0]+.57*f.rgb[1]+.18*f.rgb[2];f.contextInk=colorWord(f.rgb.map((v,i)=>(.66*l*[.81,.91,1][i]+.34*v)*.81),false);}},
      pick(x,y,cam){const id=ids&&ids[Math.floor(y*canvas.height/cam.height)*canvas.width+Math.floor(x*canvas.width/cam.width)];if(id&0x8000){const n=detail?.assets[id&0x7fff];return n?{key:n.kind,nodeId:n.id,hall:cam.rig.hallIndex,rack:cam.rig.rackIndex}:null;}if(id&0x4000)return pickKey(id&0x3fff);return id>31?{key:pickKey(id&31),rack:(id>>5)-1}:pickKey(id);},
      dispose(){model=frame=pixels=depth=ids=null;}};
  }

  function drawGround(canvas,cam){
    const ctx=canvas.getContext('2d'),{width:w,height:h}=cam;
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);ctx.clearRect(0,0,w,h);
    const grid=ctx.createRadialGradient(cam.cx,cam.cy,0,cam.cx,cam.cy,Math.max(w,h)*.61);
    grid.addColorStop(0,'rgba(105,170,176,.21)');grid.addColorStop(.54,'rgba(94,148,159,.12)');grid.addColorStop(1,'rgba(75,114,130,0)');
    ctx.strokeStyle=grid;ctx.lineWidth=.65;ctx.beginPath();
    function line(a,b){const p=projectPoint(a,cam),q=projectPoint(b,cam);ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);}
    for(let i=-320;i<=320;i+=8){line([i,-320,-2.01],[i,320,-2.01]);line([-320,i,-2.01],[320,i,-2.01]);}
    ctx.stroke();
    const corners=[[-73,-43],[72,-43],[74,-39],[74,42],[71,45],[-72,45],[-75,41],[-75,-39]];
    ctx.save();ctx.shadowColor='rgba(3,9,18,.85)';ctx.shadowBlur=14;ctx.shadowOffsetY=8;
    ctx.beginPath();corners.forEach(([x,y],i)=>{const p=projectPoint([x+1.1,y+1.1,-2.1],cam);if(i===0)ctx.moveTo(...p.slice(0,2));else ctx.lineTo(...p.slice(0,2));});
    ctx.closePath();ctx.fillStyle='#172938';ctx.fill();ctx.restore();
  }

  function mount(container,options={}){
    const wrapper=document.createElement('div');
    wrapper.style.cssText='position:relative;width:100%;height:100%;overflow:hidden;isolation:isolate;touch-action:none;user-select:none;cursor:grab;background:radial-gradient(ellipse at 50% 52%,#213742 0%,#142836 43%,#0e1d2c 68%,#0c1726 90%);';
    wrapper.tabIndex=0;wrapper.setAttribute('role','group');wrapper.setAttribute('aria-label','三维园区方案模型。拖动旋转，滚轮缩放，方向键切换视角，Home 键复位。');
    container.append(wrapper);
    function makeCanvas(){const c=document.createElement('canvas');c.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';c.setAttribute('aria-hidden','true');return c;}
    const ground=makeCanvas();let scene=makeCanvas();wrapper.append(ground,scene);
    const labelColors={it:'#77dfd7',cooling:'#ebae70',power:'#95b9e6'},labels={};
    let project={},metrics={},mode='campus',selected=null,openIndex=0,circuit='all',yaw=yaw0,pitch=pitch0,zoom=overviewZoom;
    let cam=null,model=null,renderer=null,signature='',scheduled=0,dirty=true,disposed=false;
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    let playing=!media.matches,cut=0,cutTarget=0,fx=0,fy=0,fz=0,activeTime=0,prev=0,groundKey='',delayed=0,inViewport=true;
    let wanted={yaw,pitch,zoom,fx:0,fy:0,fz:0};const highlight=[0,0,0],cuts=[0,0,0,0];
    let travel=null,focusKey=null,aim=[0,0,0,0],returnView=null,lastPick=null,restorePending=null;
    const cameraKeys=['yaw','pitch','zoom','fx','fy','fz'];
    let queuedRack,pendingMove=null,focusSignature='',projectionSignature='',labelSignature='',rackRevision=0,rackOrigin=null,nextRackOrigin=null;
    const shortestAngle=(from,to)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from));
    let tourPlan=null,tourModel=null,layoutView=false,gpuRoutes=null;
    const hallPins=[];
    const emergencyPin=document.createElement('button');emergencyPin.type='button';emergencyPin.className='tw-layout-hall';emergencyPin.hidden=true;
    emergencyPin.dataset.emergencyPin='';emergencyPin.setAttribute('aria-label','查看园区备用供电代表支路');wrapper.append(emergencyPin);
    const emergencyNote=document.createElement('div');emergencyNote.dataset.emergencyInfo='';emergencyNote.hidden=true;
    emergencyNote.style.cssText='padding:8px 12px;color:#e3eddf;background:#233638;font-size:.84rem;line-height:1.6;';
    const emergencyCaption=document.createElement('span'),emergencyBack=document.createElement('button');
    emergencyBack.type='button';emergencyBack.textContent='返回总平面';emergencyBack.style.marginLeft='8px';
    emergencyNote.append(emergencyCaption,emergencyBack);(container.closest('.tw-stage')||container).after(emergencyNote);
    emergencyBack.onclick=()=>setLayoutView(true);
    emergencyPin.onclick=()=>showEmergency(emergencyKeys.includes(focusKey)?focusKey:'emergency-diesel',emergencyKeys.includes(focusKey));
    function showEmergency(key='emergency-diesel',close=false){
      if(!emergencyKeys.includes(key)||mode!=='campus')return false;
      if(!model||dirty)rebuild();
      if(layoutView)setLayoutView(false);
      cancelPendingMove();const support=model.layout.emergency;
      focusKey=key;focusSignature='';lastPick=null;aim=[...model.anchors[key],pickKeys.indexOf(key)];
      const item=model.layout.equipment.find(n=>n.id===key);
      const pts=close?[[item.x0-2.5,item.y0-1.5,.2],[item.x1+2.5,item.y1+1.5,3.9],model.anchors[key]]:
        [...support.keys.map(id=>model.anchors[id]),[31.7,28.1,.35],[61.7,20.4,3.8],[61.7,31.5,.35]];
      rackCamera({pts,angle:.23,pitch:.77,kind:'circuit'});
      emergencyCaption.textContent=emergencyNames[key]+' · '+support.note;
      return true;
    }
    function positionEmergency(){
      const active=emergencyKeys.includes(focusKey),allowed=mode==='campus'&&!wrapper.closest('.tw-following,.tw-observing');
      emergencyNote.hidden=!active||!allowed;
      if(!allowed||!layoutView&&!active){emergencyPin.hidden=true;return;}
      const key=active?focusKey:'emergency-diesel',point=projectPoint(model.anchors[key],cam);
      emergencyPin.hidden=point[0]<8||point[0]>cam.width-8||point[1]<12||point[1]>cam.height-12;
      const title=active?emergencyNames[key]:(cam.width<600?'备电':'备用供电区');
      if(emergencyPin.textContent!==title)emergencyPin.textContent=title;
      emergencyPin.style.left=point[0]+'px';emergencyPin.style.top=(point[1]-15)+'px';
    }
    const tourCamera=GridPowerCamera.mount(wrapper,{pose:()=>({yaw,pitch,zoom,fx,fy,fz}),requestDraw,onInspect:step=>options.onTourInspect?.(step)});
    const rackView=GridRackView.mount(wrapper,{
      getRoom:()=>({project,model,hallIndex:openIndex}),
      moveCamera:rackCamera,captureCamera:()=>{
        const state=nextRackOrigin||cameraState();
        if(!nextRackOrigin&&cutTarget===1&&cut<.5)state.camera={...wanted};
        nextRackOrigin=null;rackOrigin=state;return state;
      },
      restoreCamera:view=>{
        rackOrigin=null;
        if(pendingMove){startPendingMove();return;}
        cancelTravel();focusKey=null;focusSignature='';aim=[0,0,0,0];
        wanted={...view.camera};requestDraw();
      },
      onGpuPick:selection=>options.onGpuPick?.(selection),
      onGpuTrace:(kind,selection)=>options.onGpuRoute?.(kind,selection),
      redraw:requestDraw,onChange:state=>{rackRevision++;options.onRackChange?.(state);}
    });
    function rackCamera({pts,angle,pitch:tilt,kind}){
      if(!pts.length)return;
      cancelTravel();
      const width=wrapper.clientWidth||800,height=wrapper.clientHeight||400;
      const cs=Math.cos(angle),sn=Math.sin(angle),sp=Math.sin(tilt),cp=Math.cos(tilt);
      const projected=pts.map(([x,y,z])=>[x*cs-y*sn,(x*sn+y*cs)*sp-z*cp]);
      const edges=axis=>[Math.min(...projected.map(p=>p[axis])),Math.max(...projected.map(p=>p[axis]))];
      const [x0,x1]=edges(0),[y0,y1]=edges(1);
      const base=Math.min(width/190,height/Math.max(107,15+165*sp));
      const zoomTarget=clamp(Math.min(width*(kind==='circuit'?.72:.70)/Math.max(.18,x1-x0),height*.71/Math.max(.22,y1-y0))/base,.7,320);
      const z=pts.reduce((acc,p)=>acc+p[2],0)/pts.length,midX=(x0+x1)*.5,depth=((y0+y1)*.5+z*cp)/sp;
      const dest={yaw:yaw+Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw)),pitch:tilt,zoom:zoomTarget,fx:midX*cs+depth*sn,fy:depth*cs-midX*sn,fz:z};
      if(media.matches){wanted=dest;({yaw,pitch,zoom,fx,fy,fz}=dest);}
      else{travel={start:{yaw,pitch,zoom,fx,fy,fz},dest,at:performance.now(),ms:kind==='circuit'?730:640,resolve:()=>{}};wanted=dest;}
      requestDraw();
    }
    function fitLayout(){
      const w=wrapper.clientWidth||800,h=wrapper.clientHeight||420,tilt=Math.PI/2-.015;
      const base=Math.min(w/190,h/(15+165*Math.sin(tilt)));
      wanted={yaw:shortestAngle(yaw,0),pitch:tilt,zoom:Math.min(w*.94/150,h*.83/91)/base,fx:0,fy:1,fz:0};
    }
    function setLayoutView(on){
      on=Boolean(on)&&mode==='campus';
      if(layoutView===on)return;
      cancelPendingMove();cancelTravel();returnView=null;lastPick=null;focusKey=null;focusSignature='';
      layoutView=on;wrapper.dataset.layout=String(on);
      if(on)fitLayout();
      else{hallPins.forEach(b=>b.hidden=true);focus(null);}
      options.onLayoutChange?.(on);labelSignature='';requestDraw();
    }
    function layoutLabels(){
      for(let i=0;i<hallPins.length;i++){
        const h=model.plan.dims[i],pin=hallPins[i],p=projectPoint([h.center[0],h.center[1],5],cam);
        const n=String(h.index+1).padStart(2,'0');pin.textContent=cam.width<600?n:'机房 '+n;
        pin.hidden=!layoutView||p[0]<8||p[0]>cam.width-8||p[1]<12||p[1]>cam.height-12;
        pin.style.left=p[0]+'px';pin.style.top=p[1]+'px';
      }
    }
    function getLayoutReview(){
      if(dirty||!model)rebuild();
      const {plan,layout}=model;
      return {halls:plan.halls,shown:plan.dims.length,racks:plan.racks,shownRacks:plan.dims.reduce((n,h)=>n+h.rackPoints.length,0),
        liquidRacks:plan.dims.reduce((n,h)=>n+Object.keys(h.coolingByRack||{}).length,0),mainUnits:model.transformerCount,
        hallFeeders:layout.utilities.filter(u=>/^feeder-\d+-0$/.test(u.id)).length,roads:layout.roads.length,emergency:layout.emergency};
    }
    function preparePowerTour(settings={}){
      if(dirty||!model)rebuild();
      const target=model.plan.dims[openIndex];
      const rackIndex=settings.rackIndex??target?.coolingPaths?.rackIndex;
      const hall=model.getPowerTour({...settings,rackIndex},openIndex);
      if(!hall)return [];
      const branch={hallIndex:openIndex,rackIndex:hall.rackIndex,slot:hall.slot};
      const shared=hall.profile!=='pcie';
      const cabinet=rackView.getJourneyPlan({...branch,serverNumber:settings.serverNumber??(shared?9:undefined),
        gpuNumber:settings.gpuNumber??(shared?2:1)})||rackView.getJourneyPlan(branch);
      if(!cabinet)return [];
      const inside=cabinet.stops.filter(s=>s.key!=='rowdist').map(s=>({...s,title:s.label,text:s.description,scope:'rack'}));
      const stops=[...hall.stops,...inside];
      if(!stops.length||!stops.every(s=>s.points?.length&&s.points.every(p=>p.length===3&&p.every(Number.isFinite))))return [];
      tourPlan={...hall,stops,cabinet};tourModel=model;
      return stops;
    }
    function prepareCoolingTour(settings={}){
      if(dirty||!model)rebuild();
      const hall=model.getCoolingTour(settings,openIndex);
      if(!hall)return [];
      let cabinet=null;
      if(hall.liquid){
        const branch={hallIndex:hall.hallIndex,rackIndex:hall.rackIndex};
        cabinet=rackView.getCoolingJourneyPlan({...branch,serverNumber:settings.serverNumber,gpuNumber:settings.gpuNumber})||rackView.getCoolingJourneyPlan(branch);
        if(!cabinet)return [];
      }
      const stops=[...hall.outbound,...(cabinet?.stops||[]),...hall.inbound];
      // Reject a disconnected branch instead of animating across a gap between two pipes.
      if(!stops.length||stops.some((s,i)=>{
        if(!s.points?.length||!s.points.every(p=>p.length===3&&p.every(Number.isFinite)))return true;
        return i>0&&Math.hypot(...difference(s.points[0],stops[i-1].points.at(-1)))>1e-4;
      }))return [];
      tourPlan={...hall,kind:'cooling',stops,cabinet};tourModel=model;
      return stops;
    }
    function openGpuTrace(target={}){
      if(dirty||!model)rebuild();
      const halls=model.plan.dims;
      let hallIndex=target.hallIndex??openIndex,rackIndex=target.rackIndex;
      let serverNumber=target.serverNumber,gpuNumber=target.gpuNumber;
      let trayType;
      if(target.gpuId){
        const match=/^H(\d+)-R(\d+)-([ST])(\d+)-G(\d+)$/.exec(target.gpuId);
        if(!match)return null;
        hallIndex=halls.findIndex(h=>h.index+1===Number(match[1]));
        rackIndex=Number(match[2])-1;trayType=match[3];
        serverNumber=Number(match[4]);gpuNumber=Number(match[5]);
      }
      if(!Number.isInteger(hallIndex)||!halls[hallIndex])return null;
      const hall=halls[hallIndex];
      if(rackIndex==null)rackIndex=(rackView.rig?.hallIndex===hallIndex? rackView.rig.rackIndex:null)??hall.coolingPaths?.rackIndex??hall.powerPaths.rackIndex;
      const rack=hall.rackPoints[rackIndex];
      if(!Number.isInteger(rackIndex)||!rack)return null;
      const pcie=(rack.key.split(':')[1]||project.rackStudy?.profile)==='pcie';
      if(trayType&&trayType!==(pcie?'S':'T'))return null;
      serverNumber??=pcie?1:9;
      gpuNumber??=pcie?1:2;
      const slot=target.slot??(pcie?serverNumber*2-1:1);
      const branch={hallIndex,rackIndex,serverNumber,gpuNumber,slot};
      const cabinet=rackView.getJourneyPlan(branch);
      if(!cabinet||target.gpuId&&target.gpuId!==cabinet.stops.at(-1).nodeId)return null;
      if(target.yardUnit!=null&&(!Number.isInteger(target.yardUnit)||target.yardUnit<1||target.yardUnit>model.transformerCount))return null;
      if(target.coolingUnit!=null&&(!Number.isInteger(target.coolingUnit)||!model.coolingParts['cooling-unit-'+target.coolingUnit]))return null;
      if(layoutView)setLayoutView(false);
      cancelTravel();cancelPendingMove();queuedRack=null;focusKey=null;focusSignature='';returnView=null;lastPick=null;
      if(openIndex!==hallIndex){rackView.clear();openIndex=hallIndex;cuts.fill(0);options.onHallChange?.(hall.index);}
      const selected=rackView.selectGpu(branch);
      if(!selected)return null;
      return {...selected,yardUnit:target.yardUnit??1,coolingUnit:target.coolingUnit??1};
    }
    function setGpuContext(target){
      if(dirty||!model)rebuild();
      if(!target)return null;
      const {hallIndex,rackIndex,slot,serverNumber,gpuNumber,yardUnit,coolingUnit,gpuId}=target;
      const branch={hallIndex,rackIndex,slot,serverNumber,gpuNumber};
      const signature=[gpuId,hallIndex,rackIndex,slot,yardUnit,coolingUnit].join('/');
      if(!gpuRoutes||gpuRoutes.signature!==signature||gpuRoutes.model!==model){
        const powerHall=model.getPowerTour({...branch,yardUnit},hallIndex),powerRack=rackView.getJourneyPlan(branch);
        const coolingHall=model.getCoolingTour({...branch,coolingUnit},hallIndex);
        const routes=GridGpuRoutes.build({powerHall,powerRack,coolingHall,coolingRack:coolingHall&&rackView.getCoolingJourneyPlan(branch)});
        if(routes.gpuId!==gpuId)return null;
        gpuRoutes={...routes,signature,model};
        const bounds=model.plan.dims[hallIndex].rackPoints[rackIndex];
        tourCamera.setGpuContext(routes,bounds.max[2]-bounds.min[2]);
        requestDraw();
      }
      return gpuRoutes;
    }
    function prepareGpuTrace(target,kind){
      const plan=setGpuContext(target)?.[kind];
      if(!plan)return [];
      tourPlan=plan;tourModel=model;
      return plan.stops;
    }
    function clearGpuTrace(){gpuRoutes=null;tourCamera.setGpuContext(null);rackView.clearGpuSelection();requestDraw();}
    function getGpuPickProjection(){
      const local=rackView.getGpuPickPoints();
      if(!local||!cam)return null;
      const project=p=>{const [x,y]=projectPoint(p,cam);return {x,y};};
      return {gpuId:local.gpuId,power:local.power.map(project),cooling:local.cooling.map(project)};
    }
    function setTourStop(step){
      if(dirty)rebuild();
      if(!tourPlan||model!==tourModel||!tourPlan.stops.includes(step))return false;
      if(layoutView)setLayoutView(false);
      cancelTravel();cancelPendingMove();queuedRack=null;rackView.cancelTour();
      if(openIndex!==tourPlan.hallIndex){rackView.clear();openIndex=tourPlan.hallIndex;cuts.fill(0);}
      if(step.scope==='rack'){
        const {slot,serverNumber,gpuNumber}=tourPlan.cabinet;
        const branch={hallIndex:openIndex,rackIndex:tourPlan.rackIndex,serverNumber,gpuNumber};
        if(tourPlan.kind==='cooling'){
          if(!rackView.prepareCoolingJourney(branch)||!rackView.setCoolingStep(step))return false;
        }else{
          if(!rackView.prepareJourney({...branch,slot}))return false;
          rackView.setJourneyStep(step.rigKey||step.key);
        }
        rackView.cancelTour();
      }else if(rackView.rig)rackView.clear();
      cancelTravel();
      focusKey=null;focusSignature='';returnView=null;lastPick=null;
      aim=[...step.points.at(-1),Math.max(0,pickKeys.indexOf(step.key))];
      return true;
    }
    function tourView(step){
      const rig=step.scope==='rack'&&rackView.rig&&model.getRackRig(rackView.rig);
      const end=step.key==='gpu',server=step.key==='server';
      const board=end||server;
      const angle=rig?rig.frontYaw+(board ? .20 : .37):(step.scope==='yard' ? -.65 : -.93);
      const tilt=rig?(board ? .63 : .38):(step.scope==='yard' ? .66 : .85);
      const w=wrapper.clientWidth||800,h=wrapper.clientHeight||420;
      const base=Math.min(w/190,h/Math.max(107,15+165*Math.sin(tilt)));
      const rackHeight=rig?rig.size[2]:1;
      const cooling=Boolean(step.medium);
      const span=rig?rackHeight*({pdu:1.72,psu:.72,bus:.92,server:.67,gpu:cooling?.40:.54}[step.key]||1):
        step.scope==='yard'?20:step.key==='switchgear'?25:14;
      return {yaw:angle,pitch:tilt,zoom:clamp(Math.min(w*.78,h*.96)/(span*base),.7,820)};
    }
    function followPowerTour(request){
      if(request.signal.aborted||!setTourStop(request.step))return Promise.resolve(false);
      const view=tourView(request.step);
      const part=request.part;
      if(part){
        view.zoom=clamp(view.zoom*part.gain,.7,820);
        if(part.overhead)view.pitch=Math.max(view.pitch,.98);
      }
      return tourCamera.play(part?{...request,station:request.step,step:part}:request,view);
    }
    function inspectTourLoad(step){
      if(tourPlan?.kind==='cooling'&&step.scope==='hall'&&step.key==='rack'&&tourPlan.stops.includes(step)){
        step=tourPlan.cabinet.stops[0];
      }
      if(!setTourStop(step))return false;
      const target=step.points.at(-1),v=tourView(step);
      wanted={yaw:shortestAngle(yaw,v.yaw),pitch:v.pitch,zoom:v.zoom,fx:target[0],fy:target[1],fz:target[2]};
      requestDraw();return true;
    }
    function openRack(slot,index){
      if(mode!=='cutaway')return false;
      cancelPendingMove();cancelTravel();
      if(!rackView.rig&&returnView)nextRackOrigin=returnView;
      returnView=null;focusKey=null;focusSignature='';aim=[0,0,0,0];
      if(!model||dirty){queuedRack={slot,index};requestDraw();return true;}
      const opened=rackView.enter(index);
      if(opened&&slot)rackView.selectSlot(slot);
      return opened;
    }
    function cancelTravel(){
      if(travel){const old=travel;travel=null;focusSignature='';wanted={yaw,pitch,zoom,fx,fy,fz};old.resolve(false);}
    }
    function cameraState(){
      return {version:1,mode,circuit,selected,hallNumber:(model?.plan.dims[openIndex]?.index??openIndex)+1,openIndex,
        camera:{yaw,pitch,zoom,fx,fy,fz}};
    }
    function getViewState(){return returnView?{...returnView,camera:{...returnView.camera}}:cameraState();}
    function restoreViewState(v){
      if(!v||v.version!==1||!v.camera||!cameraKeys.every(k=>Number.isFinite(v.camera[k]))||!['campus','cutaway'].includes(v.mode))return false;
      cancelPendingMove();if(rackView.rig)rackView.clear();
      if(!model||dirty){restorePending=v;requestDraw();return true;}
      cancelTravel();returnView=null;lastPick=null;focusKey=null;focusSignature='';aim=[0,0,0,0];
      let index=model.plan.dims.findIndex(h=>h.index+1===v.hallNumber);if(index<0)index=clamp(Math.trunc(v.openIndex)||0,0,model.plan.dims.length-1);
      openIndex=index;mode=v.mode;circuit=Object.hasOwn(circuitIds,v.circuit)?v.circuit:'all';selected=zones.includes(v.selected)?v.selected:null;
      cutTarget=mode==='cutaway'?1:0;cuts.fill(0);cuts[openIndex]=cutTarget;cut=cutTarget;
      const cc=v.camera;wanted={yaw:cc.yaw,pitch:clamp(cc.pitch,.24,1.18),zoom:clamp(cc.zoom,.52,24),fx:clamp(cc.fx,-95,95),fy:clamp(cc.fy,-75,75),fz:clamp(cc.fz,0,30)};
      ({yaw,pitch,zoom,fx,fy,fz}=wanted);
      requestDraw();return true;
    }
    function cancelPendingMove(){
      if(!pendingMove)return;
      const old=pendingMove;pendingMove=null;old.resolve(false);
    }
    function equipmentAnchor(key,includeRig=true){
      if(!model||typeof key!=='string')return null;
      const h=model.plan.dims[openIndex],rig=includeRig&&rackView.rig;
      if(rig){
        const geometry=model.getRackRig(rig),n=geometry?.anchor(key,rig.extraction);
        if(n)return n;
        const t=rig.topology,psu=t.modules.find(v=>v.id===rig.selectedId)||t.modules[0];
        const node={rack:t,rowdist:t.rowdist,pdu:t.pdus.find(v=>v.id===psu?.pduId),psu,bus:t.buses.find(v=>v.id===psu?.busId),server:t.servers.find(v=>psu?.serverIds.includes(v.id))}[key];
        if(node&&geometry?.anchors[node.id])return geometry.anchor(node.id,rig.extraction);
      }
      if(key==='sub-feeder'&&h)return h.powerPaths.outdoorSections[0][0];
      if(Object.hasOwn(model.anchors,key))return model.anchors[key];
      if(!h||mode!=='cutaway')return null;
      if(lastPick?.key===key)return lastPick.pos;
      if(key.startsWith('rack:'))return h.rackPoints.find(n=>n.key===key)?.pos||null;
      return Object.hasOwn(h.points,key)?h.points[key]:null;
    }
    function getEquipmentProjection(keys){
      const out={};if(!cam||!Array.isArray(keys))return out;
      for(const key of keys){
        const pt=equipmentAnchor(key);if(!pt)continue;
        const [x,y,depth]=projectPoint(pt,cam);out[key]={x,y,depth};
      }
      if(model&&!rackView.rig)for(const line of model.getInspectionLines(keys,openIndex)){
        if(!out[line.from]||!out[line.to])continue;
        const paths=out[line.from].paths??={};
        paths[line.to]=line.points.map(point=>projectPoint(point,cam));
        if(line.to==='sub-switchgear'){
          const [x,y,depth]=paths[line.to].at(-1);
          Object.assign(out[line.to],{x,y,depth});
        }
      }
      return out;
    }
    function getCoolingPartProjection(key){
      const parts=model?.coolingParts[key],out={};
      if(!parts||!cam)return out;
      for(const [name,anchor] of Object.entries(parts)){
        const [x,y]=projectPoint(anchor,cam);
        out[name]={x,y};
      }
      return out;
    }
    function startPendingMove(){
      const req=pendingMove;if(!req||!model||dirty||disposed)return;
      const directRig=rackView.rig&&Object.hasOwn(model.getRackRig(rackView.rig).anchors,req.key);
      const target=equipmentAnchor(req.key,Boolean(directRig));
      if(!target){pendingMove=null;req.resolve(false);return;}
      if(rackView.rig&&!directRig){rackView.leave();requestDraw();return;}
      pendingMove=null;
      const {key,peers}=req,points=[target,...peers.map(k=>equipmentAnchor(k,Boolean(directRig))).filter(Boolean)];
      if(!returnView){
        returnView=rackOrigin||cameraState();
        if(!rackOrigin&&mode==='cutaway'&&cut<.55)returnView.camera={...wanted};
      }
      cancelTravel();
      focusKey=key;focusSignature=req.signature;aim=[...target,Math.max(0,pickKeys.indexOf(key))];
      const wide=points.length>1,yard=key.startsWith('sub-')||Object.hasOwn(model.anchors,key);
      const nearParts=['network','psu','pdu'],pair=peers.length===1&&points.length===2&&
        ((key.startsWith('rack')&&nearParts.includes(peers[0]))||(peers[0].startsWith('rack')&&nearParts.includes(key)));
      const small=pair||['pdu','psu','network','fan'].includes(key);
      const W=wrapper.clientWidth||850,H=wrapper.clientHeight||440;
      const cooler=!wide&&model.coolingBounds[key];
      const tilt=cooler?.76:yard?(wide?.68:.55):pair?.72:wide?.89:small?.83:.76;
      let angle=yard?-.67:small?-.81:-.94;
      // Keep the chain near horizontal even if the two connected devices are far apart.
      if(wide){
        const far=points.slice(1).reduce((a,v)=>Math.hypot(v[0]-target[0],v[1]-target[1])>Math.hypot(a[0]-target[0],a[1]-target[1])?v:a);
        const dx=far[0]-target[0],dy=far[1]-target[1];
        if(Math.hypot(dx,dy)>2){
          let aligned=shortestAngle(angle,-Math.atan2(dy,dx));
          if(Math.abs(aligned-angle)>Math.PI/2)aligned=shortestAngle(angle,aligned+Math.PI);
          angle+=clamp(aligned-angle,-.88,.88)*.80;
        }
      }
      if(pair){
        const [dx,dy,dz]=points[1].map((v,i)=>v-target[i]),startAngle=angle;
        let best=-1;
        for(const offset of [0,-.55,.55,-1.0,1.0]){
          const a=startAngle+offset,ca=Math.cos(a),sa=Math.sin(a);
          const separation=Math.hypot(dx*ca-dy*sa,(dx*sa+dy*ca)*Math.sin(tilt)-dz*Math.cos(tilt));
          const score=separation/(1+Math.abs(offset)*.09);
          if(score>best){best=score;angle=a;}
        }
      }
      const cs=Math.cos(angle),sn=Math.sin(angle),sp=Math.sin(tilt),cp=Math.cos(tilt);
      const project=p=>[p[0]*cs-p[1]*sn,(p[0]*sn+p[1]*cs)*sp-p[2]*cp];
      const routePoints=wide&&!directRig?model.getInspectionLines([key,...peers],openIndex).flatMap(route=>route.points):[];
      const boundsPoints=cooler?[cooler.min[0],cooler.max[0]].flatMap(x=>[cooler.min[1],cooler.max[1]].flatMap(y=>
        [cooler.min[2],cooler.max[2]].map(z=>[x,y,z]))):points.concat(routePoints);
      const xy=boundsPoints.map(project),x0=Math.min(...xy.map(p=>p[0])),x1=Math.max(...xy.map(p=>p[0])),y0=Math.min(...xy.map(p=>p[1])),y1=Math.max(...xy.map(p=>p[1]));
      const base=Math.min(W/190,H/Math.max(107,15+165*sp));
      const zone=zones.includes(key),h=model.plan.dims[openIndex],hallUnit=clamp(Math.min(h.w/32,h.d/23),.45,1.8);
      const sameYard=key.startsWith('sub-')&&peers.every(k=>k.startsWith('sub-'));
      const radius=directRig?.25:zone?19:yard?6.4:hallUnit*(small?1.48:2.75);
      const yardWidth=key==='sub-incoming'?16:key==='sub-switchgear'?11:9.0;
      const padX=cooler?1.15:sameYard?(wide?8.0:yardWidth):radius*2.8,padY=cooler?1.15:sameYard?(wide?7.4:8.6):radius*1.8;
      const fit=Math.min(W*(cooler?.79:sameYard?.81:W<490?.61:.67)/(x1-x0+padX),H*(cooler?.73:sameYard?.67:.60)/(y1-y0+padY));
      const span=Math.max(.01,Math.hypot(x1-x0,y1-y0));
      const focusScale=pair?(W<500?clamp(fit,46/span,50/span):Math.max(fit,46/span)):fit;
      const destZoom=clamp(focusScale/base,.68,directRig?190:pair?125:cooler||sameYard?40:yard?15:24);
      const z=boundsPoints.reduce((n,p)=>n+p[2],0)/boundsPoints.length;
      const midX=(x0+x1)*.5,depth=((y0+y1)*.5+z*cp)/sp;
      wanted={yaw:shortestAngle(yaw,angle),pitch:tilt,zoom:destZoom,fx:midX*cs+depth*sn,fy:depth*cs-midX*sn,fz:z};
      const distance=Math.hypot(wanted.fx-fx,wanted.fy-fy,wanted.fz-fz);
      const scaleChange=Math.abs(Math.log(destZoom/zoom));
      travel={promise:req.promise,resolve:req.resolve,start:{yaw,pitch,zoom,fx,fy,fz},dest:{...wanted},at:performance.now(),
        ms:media.matches?0:clamp(380+distance*4+scaleChange*96,430,1000),arc:clamp(distance/75,0,.36)};
      requestDraw();
    }
    function moveToEquipment(key,settings={}){
      if(disposed||typeof key!=='string'||!key)return Promise.resolve(false);
      if(layoutView)setLayoutView(false);
      const peers=[...new Set((Array.isArray(settings?.peers)?settings.peers:[]).filter(v=>typeof v==='string'&&v!==key))].sort();
      const signature=[key,...peers].join('|');
      if(pendingMove?.signature===signature)return pendingMove.promise;
      if(!pendingMove&&focusSignature===signature&&focusKey===key)return travel?.promise||Promise.resolve(true);
      if(model&&!dirty&&!equipmentAnchor(key))return Promise.resolve(false);
      cancelPendingMove();cancelTravel();rackView.cancelTour();queuedRack=null;
      if(rackView.rig&&!returnView&&rackOrigin)returnView=rackOrigin;
      let resolve;const promise=new Promise(r=>{resolve=r;});
      pendingMove={key,peers,signature,promise,resolve};
      if(!dirty&&model)startPendingMove();
      requestDraw();return promise;
    }
    function focusEquipment(key){return moveToEquipment(key);}
    function clearEquipmentFocus(){
      const had=Boolean(pendingMove||focusKey||returnView);cancelPendingMove();
      if(!had)return false;
      cancelTravel();const back=returnView;returnView=null;focusKey=null;focusSignature='';aim=[0,0,0,0];lastPick=null;
      if(back&&!rackView.rig)wanted={...back.camera};
      requestDraw();return true;
    }
    function focus(key,keepPending=false){
      if(!keepPending)cancelPendingMove();cancelTravel();returnView=null;focusKey=null;focusSignature='';lastPick=null;aim=[0,0,0,0];wanted.fz=0;
      if(mode==='cutaway'&&model){
        const h=model.plan.dims[openIndex]||model.plan.dims[0];
        const W=wrapper.clientWidth||850,H=wrapper.clientHeight||440;
        const angle=W/H>1.6?-1.16:-.98,elevation=W/H>1.6?.82:.97;
        const sin=Math.abs(Math.sin(angle)),cos=Math.cos(angle),sp=Math.sin(elevation),base=Math.min(W/190,H/Math.max(107,15+165*sp));
        const fit=Math.min(W*.81/(h.w*cos+h.d*sin),H*.85/((h.w*sin+h.d*cos)*sp+6.5*h.sz*Math.cos(elevation)));
        wanted.fx=h.center[0];wanted.fy=h.center[1];wanted.fz=(W<540?1:2.2)*h.sz;wanted.zoom=clamp(fit/base,1.55,18);
        wanted.pitch=elevation;
        const d=Math.atan2(Math.sin(angle-wanted.yaw),Math.cos(angle-wanted.yaw));wanted.yaw+=d;return;
      }
      const a=key&&model?.anchors[key],base=mode==='cutaway'?.72:pitch0;
      wanted.fx=a?a[0]*.32:0;wanted.fy=a?a[1]*.26:0;
      wanted.zoom=a?1.19:overviewZoom;wanted.pitch=base+(a ? .065 : 0);
      const direction=key==='cooling'?-.09:key==='power'?.08:0;
      const delta=Math.atan2(Math.sin(yaw0+direction-wanted.yaw),Math.cos(yaw0+direction-wanted.yaw));wanted.yaw+=delta;
    }
    function useSoftware(){
      const old=scene;scene=makeCanvas();old.replaceWith(scene);
      renderer=softwareRenderer(scene);wrapper.dataset.engine='canvas';
      if(model)renderer.upload(model);
    }
    try{renderer=webRenderer(scene);}catch(e){renderer=null;}
    if(renderer){
      wrapper.dataset.engine='webgl';
      scene.addEventListener('webglcontextlost',e=>{e.preventDefault();if(disposed)return;useSoftware();requestDraw();});
    }else useSoftware();
    function select(key,notify){
      const next=zones.indexOf(key)>0?key:null;
      if(layoutView&&next&&notify)setLayoutView(false);
      if(next!==selected){rackView.clear();selected=next;focus(next);requestDraw();}
      if(notify&&next&&typeof options.onSelect==='function') options.onSelect(next);
    }
    const hallInfo=document.createElement('div'),hallMenu=document.createElement('select'),hallNote=document.createElement('span');
    hallInfo.dataset.hallLegend='';
    hallInfo.style.cssText='position:absolute;z-index:2;left:9px;bottom:9px;max-width:calc(100% - 56px);display:flex;align-items:center;flex-wrap:wrap;gap:4px 6px;padding:4px 7px;background:#0d1c29e8;border:1px solid #35515e;border-radius:5px;color:#bfd0d6;font:500 10px/1.3 system-ui,"PingFang SC",sans-serif;';
    hallMenu.setAttribute('aria-label','切换剖视机房');hallMenu.style.cssText='font:inherit;color:#b2dfd5;background:#142c34;border:1px solid #36555a;border-radius:3px;padding:1px 2px;cursor:pointer;color-scheme:dark';
    function switchHall(index){
      if(!model)return;
      const next=clamp(index,0,model.plan.dims.length-1);if(next===openIndex)return;
      rackView.clear();openIndex=next;focus(selected);options.onHallChange?.(model.plan.dims[next].index);requestDraw();
    }
    hallMenu.addEventListener('change',()=>switchHall(Number(hallMenu.value)));
    const relation=document.createElement('span');relation.style.cssText='padding-left:5px;color:#bfd3d7;border-left:1px solid #3b535c;';
    const lineLegend=document.createElement('span');
    lineLegend.style.cssText='display:flex;gap:6px;align-items:center;flex-wrap:wrap;';
    const entries=[['power','供电','#f4bd74'],['liquid','供液','#76daca'],['liquid','回液','#e3a5d0'],['air','送风','#82b8e2'],['data','光纤','#c3a5ed'],['data','铜缆','#b7c6e3']];
    for(const [type,title,color] of entries){const tag=document.createElement('span');tag.dataset.circuit=type;tag.textContent='→ '+title;tag.style.color=color;lineLegend.append(tag);}
    hallInfo.append(hallMenu,hallNote,lineLegend,relation);wrapper.append(hallInfo);
    const format=n=>Math.round(n).toLocaleString('zh-CN');
    function info(){
      const p=model.plan,cutaway=mode==='cutaway',h=p.dims[openIndex];hallMenu.style.display=cutaway?'':'none';if(hallMenu.value!==String(openIndex))hallMenu.value=String(openIndex);
      const dims=(v)=>Number(v.toFixed(1)).toLocaleString('zh-CN');
      const message=cutaway?'净区 '+dims(h.lengthM)+' × '+dims(h.widthM)+' m · '+format(h.installed)+' 柜'+(h.symbols<h.installed?' · 图示 '+h.symbols+' 柜':'')+(h.detailScale?' · 局部放大':''):
        format(p.halls)+' 间机房 · '+format(p.racks)+' 柜'+(p.dims.length<p.halls?' · 图示 '+p.dims.length+' 间代表机房':'');
      if(hallNote.textContent!==message)hallNote.textContent=message;
      const currentConfig=project.config||{};lineLegend.style.display=cutaway&&circuit!=='none'&&cam.width>=540?'flex':'none';
      for(const entry of lineLegend.children){const key=entry.dataset.circuit;entry.style.display=(circuit==='all'||key===circuit)&&(key!=='liquid'||currentConfig.cooling!=='风冷')?'':'none';}
      const ac=currentConfig.architecture==='交流 UPS'||!currentConfig.architecture,liquid=currentConfig.cooling!=='风冷';
      const connection={power:ac?'进线 → UPS → 列头柜 → A/B PDU → PSU':'进线 → 直流变换 → 列端柜 → 母线分支 → 柜端电源',
        data:'网卡 → 铜缆接入 → ToR → 光纤上联',liquid:liquid?'CDU 供液 → 机柜换热 → 回液至 CDU':'该方案采用风冷',air:'风机 → 送风通道 → 机柜进风口'}[circuit];
      relation.style.display=cutaway&&connection?'':'none';if(connection&&relation.textContent!==connection)relation.textContent=connection;
      hallInfo.title=message+(p.whiteSpaceM2?' · IT 净面积 '+format(p.whiteSpaceM2)+' m²':'')+(p.grossM2?' · 估算建筑面积 '+format(p.grossM2)+' m²':'');
    }
    function openHall(index){
      if(!model)return;
      openIndex=clamp(Number.isInteger(index)?index:Math.floor((model.plan.dims.length-1)/2),0,model.plan.dims.length-1);
      select('it',true);
      if(typeof options.onOpenHall==='function')options.onOpenHall();
      else{mode='cutaway';cutTarget=1;focus('it');requestDraw();}
    }
    function handleHit(hit){
      const key=typeof hit==='string'?hit:hit?.key;
      if(!key)return;
      if(mode==='campus'&&emergencyKeys.includes(key)){showEmergency(key,true);return;}
      if(mode==='cutaway'&&rackView.hit(hit))return;
      if(mode==='cutaway'&&(key==='rack'||key.startsWith('rack:')||key==='psu')){
        openRack(key==='psu'?1:null,typeof hit==='object'?hit.rack:undefined);return;
      }
      if(key.startsWith('cooling-unit-')){
        if(options.onInspect)options.onInspect(key);else select('cooling',true);
        return;
      }
      if(key.startsWith('sub-')){options.onInspect?.(key);return;}
      const picked=typeof hit==='object'&&Number.isInteger(hit.rack)?model.plan.dims[openIndex]?.rackPoints[hit.rack]:null;
      lastPick=picked?{key,pos:picked.pos}:null;
      if(mode==='campus'&&(key==='it'||key.startsWith('hall-'))){openHall(key.startsWith('hall-')?Number(key.slice(5)):undefined);return;}
      if(mode==='cutaway'&&key.startsWith('hall-')){switchHall(Number(key.slice(5)));return;}
      if(mode==='cutaway'&&(equipmentTitles[key]||key.startsWith('rack:'))){
        if(typeof options.onInspect==='function')options.onInspect(key);else select(zones[family(pickKeys.indexOf(key))],true);
      }else if(zones.includes(key)&&key!=='none'){select(key,true);if(key==='power'||key==='cooling')options.onInspect?.(key);}
    }
    const labelKeys=[...zones.slice(1),'rack','transformer','switchgear','ups','sst','800v','hvdc','liquid','air','rowdist','pdu','psu','fan','network'];
    const channelMembers={power:['switchgear','transformer','ups','sst','hvdc','800v','rowdist','pdu','psu'],liquid:['liquid','rack'],air:['air','fan','rack'],data:['network','rack']};
    const advanced=new Set(['pdu','psu','fan']);
    for(const key of labelKeys){
      const unit=Boolean(equipmentTitles[key]),nameText=unit?equipmentTitles[key]:zoneNames[key],color=unit?(['liquid','rack'].includes(key)?'#76d7c6':['air','fan'].includes(key)?'#8ec4ed':key==='network'?'#c2a4ed':'#dfb27a'):labelColors[key];
      const label=document.createElement('button');label.type='button';label.dataset.zone=key;label.setAttribute('aria-label','查看'+nameText);
      label.style.cssText='position:absolute;z-index:1;transform:translate(-50%,-100%);display:none;align-items:center;gap:5px;background:rgba(17,34,47,.94);border:1px solid rgba(170,206,210,.39);border-radius:4px;padding:3px 6px;color:#e2eded;white-space:nowrap;font:500 10px/1.2 system-ui,"PingFang SC",sans-serif;letter-spacing:.035em;cursor:pointer;box-shadow:0 2px 6px #0a192336;';
      const dot=document.createElement('i');dot.style.cssText='width:5px;height:5px;border-radius:50%;display:block;background:'+color;
      const stem=document.createElement('i');stem.style.cssText='position:absolute;left:50%;top:100%;border-left:1px solid '+color+';pointer-events:none;transform-origin:0 0;';
      const name=document.createElement('span');name.textContent=nameText;label.append(dot,name,stem);
      label.addEventListener('click',e=>{
        e.stopPropagation();
        if(e.detail&&correctedTouch?.button===label){correctedTouch=null;return;}
        if(!unit&&key!=='it'&&key===selected&&typeof options.onInspect==='function')options.onInspect(key);
        else if(unit&&key==='rack'&&model.plan.dims[openIndex].rackType)handleHit('rack:'+model.plan.dims[openIndex].rackType);
        else handleHit(key);
      });
      wrapper.append(label);labels[key]=label;
    }
    const labelSizes=new WeakMap(),zoneDock=document.createElement('div');
    zoneDock.dataset.sceneDock='';
    zoneDock.setAttribute('role','group');zoneDock.setAttribute('aria-label','场景设备');
    zoneDock.style.cssText='display:none;align-items:center;gap:6px;padding:7px 9px;background:#102330;overflow-x:auto;overscroll-behavior-inline:contain;';
    (container.closest('.tw-stage')||container).after(zoneDock);
    function positionLabels(){
      positionEmergency();
      const focusedZone=document.activeElement?.dataset.zone?document.activeElement:null;
      if(layoutView)layoutLabels();
      if(emergencyKeys.includes(focusKey)){
        zoneDock.style.display='none';hallInfo.hidden=true;hallInfo.style.display='none';
        for(const lab of Object.values(labels))lab.style.display='none';
        return;
      }
      if(rackView.rig){
        zoneDock.style.display='none';
        for(const l of Object.values(labels))l.style.display='none';
        hallInfo.hidden=true;hallInfo.style.display='none';
        rackView.positionTags(cam,projectPoint);return;
      }
      const inspecting=Boolean(wrapper.closest('.tw-observing,.tw-following'));
      hallInfo.hidden=inspecting;hallInfo.style.display=inspecting?'none':'flex';info();
      const h=model.plan.dims[openIndex],cutaway=mode==='cutaway';
      const blocked=cutaway?[]:zoneObstacles(model,cam);
      blocked.push({left:cam.width-52,right:cam.width,top:cam.height-174,bottom:cam.height});
      // Prefer outside callouts. In a narrow or zoomed view reserve just the
      // equipment and the legend so the selected room stays directly pickable.
      let room=null;
      if(cutaway){
        blocked.push({left:0,right:hallInfo.offsetWidth+11,top:cam.height-hallInfo.offsetHeight-11,bottom:cam.height});
        const cx=projectPoint(h.center,cam)[0];
        const half=(Math.abs(cam.ca)*h.w+Math.abs(cam.sa)*h.d)*cam.scale*.5+8;
        if(cx-half>128&&cx+half<cam.width-135){
          room={left:cx-half,right:cx+half,top:0,bottom:cam.height};
        }else{
          for(const point of Object.values(h.points)){
            const [x,y]=projectPoint(point,cam);
            blocked.push({left:x-6,right:x+6,top:y-6,bottom:y+6});
          }
        }
      }
      const compact=cutaway&&cam.width<540;
      const primary=compact?new Set(['rack',h.powerPaths.conversion,h.points.liquid?'liquid':'air']):null;
      let docked=false;
      for(const key of labelKeys){
        const lab=labels[key],unit=Boolean(equipmentTitles[key]),anchor=unit?h.points[key]:model.anchors[key];
        const baseKey=focusKey?.startsWith('rack:')?'rack':focusKey,focused=unit&&baseKey===key;
        const filtered=unit&&((channelMembers[circuit]&&!channelMembers[circuit].includes(key))||(!channelMembers[circuit]&&advanced.has(key)&&!focused));
        if(!anchor||unit!==cutaway||(unit&&cam.cut<.48)||(filtered&&!focused)||(focusKey&&!focused&&unit)){lab.style.display='none';continue;}
        const p=projectPoint(focused?aim.slice(0,3):anchor,cam),active=focused||key===selected;
        if((layoutView&&key==='it')||p[0]<6||p[0]>cam.width-6||p[1]<15||p[1]>cam.height-12){lab.style.display='none';continue;}
        const arch=project.config?.architecture;
        const ac=project.config?.architecture==='交流 UPS'||!project.config?.architecture;
        const name=key==='rowdist'?(ac?'交流列头柜':'直流列端配电柜'):key==='pdu'?(ac?'A/B 分支 · PDU':'直流母线分支'):
          key==='psu'?(ac?'柜端 PSU':'柜端电源转换'):key==='network'?'ToR 交换机':key==='fan'?'EC 风扇':
          key==='hvdc'?'集中式 HVDC':key==='transformer'?(arch==='SST 800V 直流'?'辅助变压器':'变压器'):key==='air'&&project.config?.cooling==='冷板液冷'?'辅助风冷':
          key==='rack'&&h.rackType?rackTypes[h.rackType][0]+' 机柜':
          unit?equipmentTitles[key]:key==='it'?'数据机房 ›':active?'查看设备 ›':zoneNames[key];
        if(lab.children[1].textContent!==name)lab.children[1].textContent=name;
        const stem=lab.children[2];
        let size=labelSizes.get(lab);
        if(!size||size.name!==name||size.viewWidth!==cam.width){
          if(lab.parentNode!==wrapper)wrapper.append(lab);
          lab.style.display='flex';
          const w=lab.offsetWidth,h=lab.offsetHeight;
          size={name,w:w||Math.max(47,name.length*8+17),h:h||21,viewWidth:cam.width};
          if(w&&h)labelSizes.set(lab,size);
        }
        const inDock=compact&&circuit==='all'&&!primary.has(key);
        const placeBelow=compact&&(key==='liquid'||key==='air');
        const pos=inDock?null:zonePlacement(p,size.w,size.h,cam,room?[...blocked,room]:blocked,placeBelow);
        if(pos){
          blocked.push({left:pos.box.left-3,right:pos.box.right+3,top:pos.box.top-3,bottom:pos.box.bottom+3});
          if(lab.parentNode!==wrapper)wrapper.append(lab);
          lab.style.position='absolute';lab.style.transform='translate(-50%,-100%)';
          lab.style.left=pos.x+'px';lab.style.top=pos.y+'px';
          const bx=clamp(p[0],pos.box.left,pos.box.right),by=clamp(p[1],pos.box.top,pos.box.bottom);
          const lx=p[0]-bx,ly=p[1]-by;
          stem.style.display='block';stem.style.left=100*(bx-pos.box.left)/pos.w+'%';
          stem.style.top=100*(by-pos.box.top)/pos.h+'%';
          stem.style.height=Math.hypot(lx,ly)+'px';stem.style.transform='rotate('+(-Math.atan2(lx,ly))+'rad)';
        }else{
          // A zoomed-in unit may occupy the entire viewport. Keep the same accessible button outside it.
          if(lab.parentNode!==zoneDock)zoneDock.append(lab);
          lab.style.position='static';lab.style.transform='none';stem.style.display='none';docked=true;
        }
        lab.style.display='flex';
        lab.style.borderColor=active?(labelColors[key]||'#97e3d1'):'rgba(170,206,210,.39)';
        lab.setAttribute('aria-label',key==='it'?'打开机房剖视':'查看'+name.replace(' ›',''));lab.setAttribute('aria-pressed',String(active));
      }
      zoneDock.style.display=docked&&!focusKey&&!inspecting?'flex':'none';
      if(focusedZone&&document.activeElement===document.body&&focusedZone.offsetParent)focusedZone.focus({preventScroll:true});
    }
    function rebuild(){
      const c=project.config||{};
      const sig=JSON.stringify([c.it,c.pue,c.density,c.cooling,c.architecture,metrics.facility,metrics.racks,metrics.layout,project.rackMix,project.rackStudy,project.gridConnection?.station,project.id]);
      if(sig!==signature||!model){
        rackView.clear();signature=sig;model=buildCampus(project,metrics);renderer.upload(model);
        openIndex=clamp(openIndex,0,model.plan.dims.length-1);
        hallMenu.replaceChildren(...model.plan.dims.map((h,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent='第 '+format(h.index+1)+' 间';return o;}));
        hallPins.forEach(b=>b.remove());hallPins.length=0;
        model.plan.dims.forEach((h,i)=>{
          const b=document.createElement('button');b.type='button';b.className='tw-layout-hall';b.hidden=true;
          b.setAttribute('aria-label','进入第 '+(h.index+1)+' 间机房');b.onclick=()=>openHall(i);
          wrapper.append(b);hallPins.push(b);
        });
        if(layoutView)fitLayout();else if(mode==='cutaway'||selected)focus(selected,true);
      }
      dirty=false;if(queuedRack){const req=queuedRack;queuedRack=null;openRack(req.slot,req.index);}
      if(restorePending){const saved=restorePending;restorePending=null;restoreViewState(saved);}
      if(pendingMove)startPendingMove();
    }
    const approach=(value,target,t)=>Math.abs(target-value)<.00037?target:value+(target-value)*t;
    function draw(now){
      scheduled=0;if(disposed||document.hidden||!inViewport)return;
      const width=wrapper.clientWidth,height=wrapper.clientHeight;if(width<=1||height<=1)return;
      if(dirty)rebuild();
      const cpu=wrapper.dataset.engine==='canvas',dt=prev?Math.max(0,Math.min(.12,(now-prev)*.001)):.016;prev=now;
      const reduce=media.matches,t=reduce?1:1-Math.exp(-dt*10.8),snap=reduce||!playing;
      let cutting=false;
      for(let i=0;i<cuts.length;i++){
        const target=i===openIndex?cutTarget:0,diff=target-cuts[i];
        if(Math.abs(diff)>.0001)cuts[i]=snap?target:cuts[i]+Math.sign(diff)*Math.min(Math.abs(diff),dt/.98);
        if(Math.abs(target-cuts[i])>.0001)cutting=true;
      }
      cut=cuts[openIndex];
      const rackMoving=rackView.tick(dt,reduce,now);
      let arrived=null;
      const tourPose=tourCamera.tick(now);
      if(tourPose){
        wanted=tourPose;({yaw,pitch,zoom,fx,fy,fz}=tourPose);
      }else if(travel){
        const progress=travel.ms?clamp((now-travel.at)/travel.ms,0,1):1,blend=eased(progress);
        const move=k=>travel.start[k]+(travel.dest[k]-travel.start[k])*blend;
        yaw=move('yaw');pitch=move('pitch');fx=move('fx');fy=move('fy');fz=move('fz');
        const arc=(travel.arc||0)*Math.sin(Math.PI*blend);
        zoom=Math.exp(Math.log(travel.start.zoom)*(1-blend)+Math.log(travel.dest.zoom)*blend)*(1-arc);pitch+=arc*.13;
        if(progress>=1){({yaw,pitch,zoom,fx,fy,fz}=travel.dest);arrived=travel;travel=null;}
      }else{
        yaw=approach(yaw,wanted.yaw,t);pitch=approach(pitch,wanted.pitch,t);zoom=approach(zoom,wanted.zoom,t);fx=approach(fx,wanted.fx,t);fy=approach(fy,wanted.fy,t);fz=approach(fz,wanted.fz,t);
      }
      const followingWater=Boolean(tourCamera.medium);
      const zoneSelection=focusKey||followingWater?null:selected;
      for(let i=0;i<3;i++)highlight[i]=approach(highlight[i],zoneSelection===zones[i+1]?1:0,reduce?1:t);
      const raw=Number(project.config?.load??80),load=Number.isFinite(raw)?clamp(raw/100,0,1):0;
      const moving=playing&&!reduce&&load>0;if(moving)activeTime=(activeTime+dt*(.23+.94*load))%86400;
      const dpr=Math.min(2,window.devicePixelRatio||1);
      for(const c of [ground,scene]){
        const r=c!==scene?dpr:cpu?Math.min(1.15,dpr):Math.max(1.25,dpr);
        const w=Math.round(width*r),h=Math.round(height*r);if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
      }
      const ca=Math.cos(yaw),sa=Math.sin(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
      const scale=Math.min(width/190,height/Math.max(107,15+165*sp))*zoom;
      const waterFocus=followingWater||focusKey==='liquid'||focusKey?.startsWith('cooling-unit-');
      const channel=waterFocus?2:!focusKey?0:focusKey==='air'||focusKey==='fan'?3:focusKey==='network'?4:focusKey.startsWith('sub-')||focusKey.startsWith('rack')||emergencyKeys.includes(focusKey)?5:1;
      // Lower only the intervening hall envelopes. Their foundations and the
      // surrounding yard stay visible when orbiting or switching the active hall.
      const sectionHeight=24*(1-interval(.25,.92,cut)*interval(.03,.35,Math.abs(sa)));
      cam={width,height,cx:width*.5-(fx*ca-fy*sa)*scale,cy:height*.535-((fx*sa+fy*ca)*sp-fz*cp)*scale,scale,ca,sa,sp,cp,cut,time:activeTime,load,highlight,cuts,aim,openIndex,sectionHeight,rig:rackView.rig,circuit:followingWater?circuitIds.liquid:gpuRoutes?circuitIds.all:circuitIds[circuit],observing:channel};
      const bgKey=[width,height,scale.toFixed(4),yaw.toFixed(4),pitch.toFixed(4),cam.cx.toFixed(2),cam.cy.toFixed(2)].join(',');
      if(bgKey!==groundKey){drawGround(ground,cam);groundKey=bgKey;}
      renderer.draw(cam,selected);
      tourCamera.draw(cam,projectPoint);
      const r=rackView.rig,projectionKey=[bgKey,mode,openIndex,signature,focusKey,focusSignature,selected,r?.rackIndex,r?.selectedId,r?.extraction].join('|');
      const labelKey=[projectionKey,circuit,cut<.48,rackRevision].join('|');
      if(labelKey!==labelSignature){labelSignature=labelKey;positionLabels();}
      if(options.onProjectionChange&&projectionKey!==projectionSignature){projectionSignature=projectionKey;options.onProjectionChange();}
      if(arrived)arrived.resolve(true);
      const transit=tourCamera.moving||rackMoving||Boolean(travel)||cutting||yaw!==wanted.yaw||pitch!==wanted.pitch||zoom!==wanted.zoom||fx!==wanted.fx||fy!==wanted.fy||fz!==wanted.fz||highlight.some((v,i)=>v!==(zones[i+1]===zoneSelection?1:0));
      if(transit||moving){
        const fps=cpu?(transit?19:10):(transit?60:30),delay=1000/fps-(performance.now()-now);
        if(delay>15)delayed=setTimeout(()=>{delayed=0;requestDraw();},delay-5);else requestDraw();
      }else prev=0;
    }
    function requestDraw(){if(!disposed&&!scheduled&&!document.hidden&&inViewport){if(delayed){clearTimeout(delayed);delayed=0;}scheduled=requestAnimationFrame(draw);}}
    function zoomBy(factor){if(Number.isFinite(factor)&&factor>0){cancelTravel();focusSignature='';rackView.cancelTour();wanted.zoom=clamp(wanted.zoom*factor,.52,rackView.rig?320:focusKey?150:24);requestDraw();}}
    function reset(){if(layoutView){setLayoutView(false);return;}if(rackView.rig){rackView.leave();return;}focus(null);requestDraw();}
    const pointers=new Map();let gesture=null,dragged=false,correctedTouch=null;
    function startGesture(){
      const pts=Array.from(pointers.values());
      gesture={x:pts[0].x,y:pts[0].y,yaw:wanted.yaw,pitch:wanted.pitch,zoom:wanted.zoom,span:pts[1]?Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y):0};
    }
    wrapper.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      correctedTouch=null;
      const control=e.target.closest('button,select');
      if(control){
        // Chromium can target a nearby label even when a finger lands on a different mesh.
        if(e.pointerType!=='touch'||!control.hasAttribute('data-zone')||!cam)return;
        const actual=document.elementFromPoint(e.clientX,e.clientY);
        if(!actual||!wrapper.contains(actual)||actual.closest('button,select'))return;
        const rect=wrapper.getBoundingClientRect(),hit=renderer.pick(e.clientX-rect.left,e.clientY-rect.top,cam,selected);
        if(typeof hit!=='string'||(!hit.startsWith('cooling-unit-')&&!hit.startsWith('sub-')))return;
        correctedTouch={button:control,hit,id:e.pointerId};
      }
      cancelTravel();rackView.cancelTour();if(!pointers.size)dragged=false;else dragged=true;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});wrapper.setPointerCapture(e.pointerId);
      wrapper.style.cursor='grabbing';startGesture();
    });
    wrapper.addEventListener('pointermove',e=>{
      if(!pointers.has(e.pointerId)||!gesture)return;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const pts=Array.from(pointers.values());
      if(pts[1]&&gesture.span>0){focusSignature='';wanted.zoom=clamp(gesture.zoom*Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)/gesture.span,.52,rackView.rig?320:focusKey?150:24);requestDraw();return;}
      const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
      if(Math.hypot(dx,dy)>(e.pointerType==='touch'?8:3))dragged=true;
      if(dragged){if(layoutView)setLayoutView(false);focusSignature='';wanted.yaw=gesture.yaw+dx*.008;wanted.pitch=clamp(gesture.pitch+dy*.006,.24,1.18);requestDraw();}
    });
    function pointerEnd(e,cancel){
      if(!pointers.has(e.pointerId))return;
      pointers.delete(e.pointerId);
      if(pointers.size){dragged=true;startGesture();return;}
      wrapper.style.cursor='grab';gesture=null;
      if(!cancel&&!dragged&&cam){
        const bounds=wrapper.getBoundingClientRect(),key=correctedTouch?.id===e.pointerId?correctedTouch.hit:renderer.pick(e.clientX-bounds.left,e.clientY-bounds.top,cam,selected);
        handleHit(key);
      }
      if(cancel)correctedTouch=null;
    }
    wrapper.addEventListener('pointerup',e=>pointerEnd(e,false));wrapper.addEventListener('pointercancel',e=>pointerEnd(e,true));
    wrapper.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(-clamp(e.deltaY,-180,180)*.00165));},{passive:false});
    wrapper.addEventListener('keydown',e=>{
      if(e.target.closest('button,select'))return;
      if(e.key.startsWith('Arrow')){cancelTravel();focusSignature='';if(layoutView)setLayoutView(false);}
      switch(e.key){case 'Escape':if(!rackView.rig)return;rackView.leave();break;case 'ArrowLeft':wanted.yaw-=.10;break;case 'ArrowRight':wanted.yaw+=.10;break;case 'ArrowUp':wanted.pitch=clamp(wanted.pitch+.075,.24,1.18);break;case 'ArrowDown':wanted.pitch=clamp(wanted.pitch-.075,.24,1.18);break;case '+':case '=':zoomBy(1.15);break;case '-':zoomBy(1/1.15);break;case 'Home':reset();break;default:return;}
      e.preventDefault();requestDraw();
    });
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(layoutView)fitLayout();requestDraw();}):null;
    if(observer)observer.observe(wrapper);else window.addEventListener('resize',requestDraw);
    const intersection=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
      inViewport=entries[0].isIntersecting;if(inViewport){prev=0;requestDraw();}else cancelTravel();
    }):null;intersection?.observe(wrapper);
    function motionChanged(){if(media.matches)playing=false;prev=0;requestDraw();}
    function visibilityChanged(){prev=0;if(!document.hidden)requestDraw();else cancelTravel();}
    media.addEventListener?.('change',motionChanged);document.addEventListener('visibilitychange',visibilityChanged);
    requestDraw();
    return {update(data={}){project=data.project||{};metrics=data.metrics||{};dirty=true;requestDraw();},
      setMode(value){if((value==='cutaway'||value==='campus')&&mode!==value){if(layoutView)setLayoutView(false);rackView.clear();queuedRack=null;mode=value;cutTarget=value==='cutaway'?1:0;focus(selected);requestDraw();}},
      setLayoutView,getLayoutReview,showEmergency,
      setPlaying(value){const next=Boolean(value);if(next!==playing){playing=next;prev=0;requestDraw();}},
      setCircuit(key){if(Object.hasOwn(circuitIds,key)&&key!==circuit){clearEquipmentFocus();rackView.clear();circuit=key;requestDraw();}},
      openRack,closeRack:rackView.leave,selectRackSlot:rackView.selectSlot,toggleRackView:rackView.toggleView,
      toggleRackDoor:rackView.toggleDoor,toggleRackExtract:rackView.toggleExtract,focusRackStep:rackView.focusStep,
      focusEquipment,moveToEquipment,getEquipmentProjection,getCoolingPartProjection,clearEquipmentFocus,getViewState,restoreViewState,
      openGpuTrace,setGpuContext,prepareGpuTrace,clearGpuTrace,getGpuPickProjection,
      preparePowerTour,prepareCoolingTour,followPowerTour,inspectTourLoad,haltPowerTour(clear=false){tourCamera.halt(clear);},
      setSelected(key){select(key,false);},zoomBy,reset,resize:requestDraw,
      destroy(){disposed=true;tourCamera.destroy();cancelPendingMove();rackView.clear();cancelTravel();clearTimeout(delayed);intersection?.disconnect();media.removeEventListener?.('change',motionChanged);document.removeEventListener('visibilitychange',visibilityChanged);if(observer)observer.disconnect();else window.removeEventListener('resize',requestDraw);cancelAnimationFrame(scheduled);renderer.dispose();zoneDock.remove();emergencyNote.remove();wrapper.remove();}};
  }
  window.GridCampus=Object.freeze({mount,coolingUnitCount,yardUnitCount});
})();
