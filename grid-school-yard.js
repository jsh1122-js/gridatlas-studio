/* An illustrative three-phase yard. Its local coordinates do not represent a public facility. */
(() => {
  'use strict';
  const vendor=new URL('equipment/vendor/',document.currentScript.src);
  let dependencies;
  const load=()=>dependencies??=(Promise.all([import(new URL('three.module.min.js',vendor)),import(new URL('OrbitControls.js',vendor))]).catch(e=>{dependencies=null;throw e;}));
  const cards={
    line750:['750 kV 线路侧','一回交流线路含 A、B、C 三相。箭头表示本次所选的有功潮流方向。','#ffc77a'],
    isolator:['隔离开关','设备停电检修时提供可见的隔离断口。图中刀闸处于合位。','#ffc77a'],
    breaker:['断路器','正常时可分合负荷电流，故障时按保护命令切断故障电流。图中展示合位。','#ffc77a'],
    ct:['电流互感器 CT','串在主回路中，把一次电流转换为测量和保护装置可用的信号。','#ffc77a'],
    vt:['电压互感器 VT','并接到所测电压的一侧，把高电压转换为测量和保护可用的信号。','#ffc77a'],
    arrester:['避雷器','在线路对地支路上限制过电压，正常负荷电流沿主回路流动。','#ffc77a'],
    bus750:['750 kV 母线','三相母线各自汇集同一电压等级的回路。示例只展开其中一组线路和主变。','#ffc77a'],
    transformer:['750/330 kV 主变','套管把两侧连接到各自绕组。两侧可交换电能，电压与电流的组合随之改变。','#c9efd3'],
    bus330:['330 kV 母线','在 330 kV 侧汇集经过主变和其他同电压回路的电能。','#77decf'],
    line330:['330 kV 线路侧','本例这回线路以 330 kV 接出。若项目受电等级更低，沿途还需要相应变电环节。','#77decf'],
    secondary:['二次测控保护屏','屏柜接收互感器信号，完成测量、保护和控制。紫色点线示意采样与命令通道。','#caa8ee']
  };
  const overview=['line750','transformer','line330','secondary'];
  const menuGroups={'750 kV 侧':['line750','isolator','breaker','ct','vt','arrester','bus750'],'主变':['transformer'],'330 kV 侧':['bus330','line330'],'二次系统':['secondary']};
  const create=(tag,cls='',txt='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=txt;return n;};
  function mount(host,{onSelect}={}){
    const root=create('section','sy-yard'),stage=create('div','sy-stage'),canvas=create('canvas');
    const caption=create('span','sy-caption','教学模型 · 三相导体 · 设备外形简化'),home=create('button','sy-home','全站视角');
    root.setAttribute('aria-label','通用变电站三维教学模型');canvas.setAttribute('aria-label','三维变电站，可拖动旋转、双指缩放或点选装置');canvas.tabIndex=0;
    home.type='button';stage.append(canvas,caption,home);
    const bar=create('div','sy-bar'),label=create('label','','定位设备'),picker=create('select','sy-picker'),tools=create('div','sy-tools');
    picker.setAttribute('aria-label','三维定位设备');picker.add(new Option('全站视角',''));
    for(const [name,keys] of Object.entries(menuGroups)){const group=document.createElement('optgroup');group.label=name;
      for(const key of keys)group.append(new Option(cards[key][0],key));picker.append(group);}
    label.append(picker);bar.append(label,tools);
    const guide=create('p','sy-guide'),title=create('strong'),description=create('span');guide.append(title,description);root.append(stage,bar,guide);host.append(root);
    let selected='',direction='forward',engine=null,dead=false;
    const pins=new Map();
    for(const [key,info] of Object.entries(cards)){
      const b=create('button','sy-pin',info[0]);b.dataset.syKey=key;b.type='button';b.hidden=true;b.style.setProperty('--sy-tone',info[2]);
      b.onclick=()=>select(key,true);stage.append(b);pins.set(key,b);
    }
    function select(key,notify=false){
      if(key&&!cards[key])return false;
      selected=key||'';picker.value=selected;home.hidden=!selected;stage.dataset.sySelection=selected;
      for(const [k,button] of pins)button.setAttribute('aria-pressed',String(k===selected));
      title.textContent=selected?cards[selected][0]:'变电站全景';
      description.textContent=selected?cards[selected][1]:'点选线路侧、主变或测控屏查看设备。拖动可从另一侧观察。';
      engine?.focus(selected);
      if(notify&&selected)onSelect?.(selected);return true;
    }
    function setDirection(value){direction=value==='reverse'?'reverse':'forward';stage.dataset.syDirection=direction;engine?.direction(direction);}
    function homeView(){select('');}
    for(const [name,glyph,action] of [['左转','↶',()=>engine?.rotate(-.28)],['右转','↷',()=>engine?.rotate(.28)],['拉近','＋',()=>engine?.zoom(.82)],['拉远','−',()=>engine?.zoom(1.22)]]){
      const b=create('button','',glyph);b.type='button';b.setAttribute('aria-label','三维模型'+name);b.title=name;b.onclick=action;tools.append(b);
    }
    home.onclick=homeView;picker.onchange=()=>select(picker.value,true);
    canvas.onkeydown=e=>{if(e.key==='Escape'||e.key==='Home'){e.preventDefault();homeView();}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();engine?.rotate(e.key==='ArrowLeft'?-.22:.22);}};
    select('');setDirection(direction);stage.dataset.syReady='loading';
    load().then(([T,{OrbitControls}])=>{
      if(dead)return;engine=buildEngine(T,OrbitControls,{stage,canvas,pins,choose:key=>select(key,true)});
      engine.focus(selected);engine.direction(direction);stage.dataset.syReady='true';
    }).catch(()=>{if(dead)return;stage.dataset.syReady='error';caption.textContent='三维暂未载入，可用下方菜单查看设备说明。';});
    return {select:key=>select(key),setDirection,resize:()=>engine?.resize(),destroy(){dead=true;engine?.destroy();root.remove();}};
  }
  function buildEngine(T,OrbitControls,{stage,canvas,pins,choose}){
    const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1,.08,500);
    let renderer,context;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));}
    catch{context=canvas.getContext('2d');if(!context)throw Error('Canvas unavailable');}
    stage.dataset.syEngine=renderer?'webgl':'canvas3d';
    const controls=new OrbitControls(camera,canvas);controls.enablePan=false;controls.minDistance=5;controls.maxDistance=120;
    controls.maxPolarAngle=Math.PI*.465;controls.minPolarAngle=.23;controls.zoomSpeed=.82;
    scene.add(new T.HemisphereLight(0xf0f6ff,0x738483,2.25));
    const sun=new T.DirectionalLight(0xffe9c9,2);sun.position.set(-20,30,19);scene.add(sun);
    const cold=new T.DirectionalLight(0xc1e8f4,.85);cold.position.set(15,12,-9);scene.add(cold);
    const shapes={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(1,1,1,10),ball:new T.SphereGeometry(1,10,8)};
    const color={concrete:'#78858a',steel:'#8ba2a7',iron:'#526b74',ceramic:'#75a4a1',sand:'#a5b2a7',high:'#dda965',low:'#63b9ae',signal:'#b79cca',ground:'#2f414b',tank:'#71988f'};
    const anchors={line750:[-19,6.2,0],isolator:[-14.8,3.6,0],breaker:[-12,4.1,0],ct:[-9.8,3.4,0],vt:[-8.1,3.5,5],arrester:[-16,4,-5.4],bus750:[-5.5,5.9,0],transformer:[1.8,6.1,.2],bus330:[9.4,4.9,0],line330:[18.3,4.7,0],secondary:[5.5,2.8,7.2]};
    const batches=new Map(),local=new T.Object3D(),up=vec(0,1,0),allRecords=[],selectable=[];
    function primitive(key,shape,pos,size,tint,quat){
      const hash=[key,shape,tint].join('|');
      if(!batches.has(hash))batches.set(hash,{key,shape,tint,matrices:[]});
      local.position.copy(pos);local.scale.copy(size);if(quat)local.quaternion.copy(quat);else local.quaternion.identity();
      local.updateMatrix();batches.get(hash).matrices.push(local.matrix.clone());
      allRecords.push({key,shape,tint,matrix:local.matrix.clone()});
    }
    const box=(key,x,y,z,w,h,d,tint)=>primitive(key,'box',vec(x,y,z),vec(w,h,d),tint);
    const cyl=(key,x,y,z,r,h,tint)=>primitive(key,'cyl',vec(x,y,z),vec(r,h,r),tint);
    function beam(key,a,b,r,tint){
      const av=vec(...a),bv=vec(...b),delta=bv.clone().sub(av),length=delta.length();if(length<.001)return;
      primitive(key,'cyl',av.clone().lerp(bv,.5),vec(r,length,r),tint,new T.Quaternion().setFromUnitVectors(up,delta.normalize()));
    }
    function chain(key,points,r,tint){for(let i=1;i<points.length;i++)beam(key,points[i-1],points[i],r,tint);}
    function pad(key,x,z,w=1,d=1){box(key,x,.15,z,w,.3,d,color.concrete);}
    function ins(key,x,z,bottom,h,r=.25,count=6){
      cyl(key,x,bottom+h/2,z,r*.44,h,color.iron);
      for(let i=0;i<count;i++)cyl(key,x,bottom+.12+h*(i+.33)/(count+.4),z,r*(1-i*.025),Math.min(h*.095,.12),color.ceramic);
      cyl(key,x,bottom+h+.03,z,r*.55,.12,color.steel);
    }
    function post(key,x,z,height){
      pad(key,x,z);box(key,x,height/2+.25,z,.2,height,.2,color.steel);
    }
    function portal(key,x,height,zRange,termHeight){
      for(const side of [-zRange,zRange]){
        pad(key,x,side,1.1,1.2);
        for(const e of [-.28,.28])beam(key,[x+e,.31,side],[x+e*.73,height,side],.08,color.steel);
        for(let y=.6;y<height-.7;y+=.8)beam(key,[x-.24,y,side],[x+.24,y+.68,side],.04,color.steel);
      }
      for(const yy of [height-.35,height])beam(key,[x,yy,-zRange-.32],[x,yy,zRange+.32],.10,color.steel);
      for(let zz=-zRange;zz<zRange-.4;zz+=.8)beam(key,[x,height-.35,zz],[x,height,zz+.66],.05,color.steel);
      for(const z of phases)ins(key,x,z,termHeight,height-.38-termHeight,.20,5);
    }
    const phases=[-2.15,0,2.15];
    box('',-.2,-.24,.7,46,.42,18.4,color.ground);
    box('',-.2,-.025,.7,45.75,.045,18.15,'#4d6066');
    // Illustrative surfacing and a service aisle keep the reference model easy to orient.
    for(let x=-22;x<22;x+=2)box('',x,.016,.7,.025,.016,18,'#64777b');
    for(let z=-8;z<10;z+=2)box('',-.2,.018,z,45.5,.016,.025,'#64777b');
    box('',-.2,.027,5.95,45.5,.035,1.18,'#687a7e');
    portal('line750',-19.5,6.3,3.85,4.6);portal('line330',18.3,5.1,3.6,3.65);
    const paths=[];
    function collector(key,center,height,tone){
      for(let i=0;i<3;i++){
        const x=center+(i-1)*.56,z=phases[i];
        for(const end of [-3.7,3.7]){post(key,x,end,1.05);ins(key,x,end,1.3,height-1.31,.23,8);}
        beam(key,[x,height,-3.92],[x,height,3.92],.098,tone);
        primitive(key,'ball',vec(x,height,z),vec(.135,.135,.135),tone);
      }
    }
    collector('bus750',-5.6,5.15,color.high);collector('bus330',9.4,4.30,color.low);
    pad('transformer',1.8,0,6.4,7);
    box('transformer',1.8,1.68,0,3.8,2.65,5.42,color.tank);
    box('transformer',1.8,3.07,0,4,.19,5.68,'#96aea1');
    for(const x of [-.47,4.07])for(let z=-2.5;z<2.55;z+=.37)box('transformer',x,1.58,z,.68,2.02,.12,'#597c78');
    for(const x of [.48,1.1,2.5,3.13])box('transformer',x,.50,0,.19,.38,5.65,color.iron);
    beam('transformer',[-.05,3.66,-3],[3.54,3.66,-3],.43,'#98aca3');
    for(const x of [.22,3.36])chain('transformer',[[x,3.43,-3],[x,2.65,-3],[x,2.65,-2.62]],.10,color.iron);
    box('transformer',2.7,1.4,2.85,.97,1.16,.22,color.steel);
    for(const z of phases){ins('transformer',.72,z,3.17,2.08,.32,8);ins('transformer',2.94,z,3.17,1.28,.24,6);}
    for(let i=0;i<3;i++){
      const z=phases[i],xH=-5.6+(i-1)*.56,xL=9.4+(i-1)*.56;
      const inPts=[[-22.1,4.98,z],[-21,4.53,z],[-19.5,4.59,z],[-17.7,3.75,z],[-15.55,3.43,z]];
      chain('line750',inPts,.083,color.high);
      const iso=[[-15.55,3.43,z],[-14.88,3.48,z],[-14.1,3.43,z]];
      for(const x of [-15.55,-14.1]){post('isolator',x,z,1.22);ins('isolator',x,z,1.48,1.91,.23,6);}
      chain('isolator',iso,.10,'#c6b08c');
      const cb=[iso.at(-1),[-12.6,3.78,z],[-11.68,3.78,z]];
      pad('breaker',-12.15,z,1.35,1.06);box('breaker',-12.15,1.06,z,.72,1.65,.65,color.iron);
      for(const x of [-12.6,-11.68])ins('breaker',x,z,1.87,1.87,.22,6);
      beam('breaker',[-12.75,2.37,z],[-11.53,2.37,z],.29,'#8a9693');chain('breaker',cb,.085,color.high);
      // CT is in series; its primary conductor traverses the instrument head.
      const ct=[cb.at(-1),[-10.1,3.18,z],[-9.45,3.18,z]];
      pad('ct',-9.78,z);ins('ct',-9.78,z,.33,2.57,.29,7);
      box('ct',-9.78,3.04,z,.67,.53,.65,'#969f91');chain('ct',ct,.085,color.high);
      const high=[ct.at(-1),[xH-.38,3.44,z],[xH,5.15,z],[xH+.45,4.19,z],[-1.4,4.04,z],[.72,5.28,z]];
      chain('bus750',high,.09,color.high);
      const low=[[2.94,4.48,z],[5.39,3.29,z],[xL-.55,3.45,z],[xL,4.30,z],[xL+.66,3.26,z],[12.8,3.06,z]];
      chain('bus330',low,.085,color.low);
      const outlet=[low.at(-1),[13.7,3.04,z],[15.4,3.17,z],[17.2,3.31,z],[18.3,3.65,z],[20.38,3.56,z],[22.18,4.16,z]];
      pad('line330',13.25,z);ins('line330',13.25,z,.4,2.37,.26,7);
      beam('line330',[12.78,2.86,z],[13.76,2.86,z],.19,color.steel);chain('line330',outlet,.082,color.low);
      paths.push({high:[...inPts,...iso.slice(1),...cb.slice(1),...ct.slice(1),...high.slice(1)],low:[...low,...outlet.slice(1)]});
    }
    const vz=4.28,az=-4.98;
    pad('vt',-8.03,vz);ins('vt',-8.03,vz,.34,2.66,.3,8);box('vt',-8.03,3.18,vz,.69,.39,.7,'#9baaa0');
    chain('vt',[[-9.45,3.18,phases[2]],[-8.7,3.4,3.1],[-8.03,3.37,vz]],.054,color.high);
    pad('arrester',-16.8,az);ins('arrester',-16.8,az,.46,3.20,.27,10);
    chain('arrester',[[-17.7,3.75,phases[0]],[-17.24,3.6,-3.3],[-16.8,3.72,az]],.058,color.high);
    chain('arrester',[[-16.8,.48,az],[-17.27,.48,az],[-17.27,.08,az]],.05,color.iron);
    pad('secondary',5.52,7.49,6.4,2.95);
    for(let i=0;i<4;i++){
      const x=3.28+i*1.44;
      box('secondary',x,1.61,7.4,1.29,2.56,1.17,'#748996');
      box('secondary',x,1.68,8.014,1.07,2.10,.06,'#324a5d');
      box('secondary',x,2.11,8.065,.68,.40,.07,'#90d6bf');
      for(let k=0;k<4;k++)box('secondary',x-.4+k*.25,1.52,8.07,.11,.12,.075,k%2?'#d3b67f':'#83c9b6');
      for(let h=0;h<3;h++)box('secondary',x,.80+h*.11,8.06,.81,.044,.07,color.iron);
    }
    const signalKey='secondary';
    const signalPaths=[
      [[-9.78,.9,phases[2]],[-9.78,.54,4.35],[-9.78,.54,6.8],[3.4,.54,6.8],[3.4,1.4,7.4]],
      [[-8.03,1.05,vz],[-8.03,.54,6.57],[4.75,.54,6.57],[4.75,1.4,7.4]],
      [[6.12,1.4,7.4],[6.12,.57,6.3],[-12.15,.57,6.3],[-12.15,.57,phases[2]],[-12.15,1.17,phases[2]]]
    ];
    function dotted(points){
      for(let i=1;i<points.length;i++){
        const a=vec(...points[i-1]),b=vec(...points[i]),len=a.distanceTo(b),n=Math.ceil(len/.60);
        for(let k=0;k<n;k++){const start=a.clone().lerp(b,k/n),end=a.clone().lerp(b,(k+.55)/n);beam(signalKey,start.toArray(),end.toArray(),.056,color.signal);}
      }
    }
    signalPaths.forEach(dotted);
    const meshes=[],materials=[];
    for(const data of batches.values()){
      const mat=new T.MeshStandardMaterial({color:data.tint,roughness:.70,metalness:.20});
      const obj=new T.InstancedMesh(shapes[data.shape],mat,data.matrices.length);
      data.matrices.forEach((matrix,i)=>obj.setMatrixAt(i,matrix));obj.userData.key=data.key;
      mat.userData.tint=data.tint;obj.computeBoundingSphere();scene.add(obj);meshes.push(obj);materials.push(mat);
      if(data.key)selectable.push(obj);
    }
    const arc=pts=>{let length=0;const a=pts.map(p=>vec(...p)),dist=[0];for(let i=1;i<a.length;i++){length+=a[i].distanceTo(a[i-1]);dist.push(length);}return t=>{
      const d=t*length;let i=1;while(i<dist.length-1&&dist[i]<d)i++;
      const start=a[i-1],end=a[i];return {point:start.clone().lerp(end,(d-dist[i-1])/(dist[i]-dist[i-1])),tangent:end.clone().sub(start).normalize()};
    };};
    // Separate traces at the two bushings. The token never passes through the transformer as a conductive wire.
    const routes=[arc(paths[1].high),arc(paths[1].low)],arrowGeo=new T.ConeGeometry(.21,.75,8),arrows=[];
    for(const rgb of ['#ffcf77','#9ff1d6']){
      const mat=new T.MeshBasicMaterial({color:rgb});materials.push(mat);
      const obj=new T.Mesh(arrowGeo,mat);scene.add(obj);arrows.push(obj);
    }
    const haloGeo=new T.RingGeometry(.91,1,48),haloMat=new T.MeshBasicMaterial({color:0xc8f7d7,side:T.DoubleSide,transparent:true,opacity:.81,depthWrite:false});
    const halo=new T.Mesh(haloGeo,haloMat);halo.rotation.x=-Math.PI/2;scene.add(halo);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)'),defaultLook=vec(.43,.68,1).normalize();
    let width=1,height=1,selected='',dir=1,dead=false,inView=true,raf=0,destination=null,phase=.42,then=0;
    let touchStart=null;
    function fit(points,target,direction){
      const right=vec().crossVectors(up,direction).normalize(),above=vec().crossVectors(direction,right).normalize();
      const half=Math.tan(camera.fov*Math.PI/360),aspect=camera.aspect;
      return Math.max(4,...points.map(p=>{const v=p.clone().sub(target);
        return v.dot(direction)+Math.max(Math.abs(v.dot(right))/(half*aspect),Math.abs(v.dot(above))/half);}));
    }
    function frameSelected(smooth=true){
      const isAll=!selected;const a=isAll?vec(0,1.85,.65):vec(...anchors[selected]);
      const target=isAll?a:vec(a.x,Math.max(1.8,a.y*.63),a.z);
      const look=defaultLook.clone();
      let dist;
      if(isAll){
        const points=[];for(const x of [-22.35,22.35])for(const z of [-7,9.1])for(const y of [.1,5.8])points.push(vec(x,y,z));
        dist=fit(points,target,look)*1.035;
      }else{
        const rx=selected==='transformer'?4.2:selected==='secondary'?3.6:2.7;
        const rz=['vt','arrester'].includes(selected)?2.2:4.0;
        const points=[];for(const x of [-rx,rx])for(const z of [-rz,rz])for(const y of [-1.7,3.5])points.push(target.clone().add(vec(x,y,z)));
        dist=fit(points,target,look)*1.37;
      }
      const pos=target.clone().addScaledVector(look,dist);
      if(!smooth||reduced.matches){controls.target.copy(target);camera.position.copy(pos);controls.update();camera.updateMatrixWorld();destination=null;}
      else destination={target,pos};
      queue();
    }
    function focus(key){
      selected=key;halo.visible=!!key;
      if(key){
        const a=anchors[key];halo.position.set(a[0],.33,a[2]);const r=key==='transformer'?3.5:key==='secondary'?2.7:1.45;halo.scale.setScalar(r);
      }
      for(const mesh of meshes){
        const current=mesh.userData.key===key&&!!key;
        mesh.material.emissive.set(current?'#53867b':'#000000');
        mesh.material.emissiveIntensity=current ? .56 : 0;
        mesh.material.color.set(mesh.material.userData.tint);
        if(key&&!current&&mesh.userData.key)mesh.material.color.multiplyScalar(.85);
      }
      frameSelected();
    }
    function project(point){
      const n=point.clone().project(camera);
      return {x:(n.x*.5+.5)*width,y:(.5-n.y*.5)*height,z:n.z};
    }
    function labels(){
      const keys=selected?[selected]:overview,used=[];
      for(const [key,btn] of pins){btn.hidden=!keys.includes(key);}
      for(const key of keys){
        const btn=pins.get(key),a=anchors[key],p=project(vec(a[0],a[1]+.32,a[2]));btn.hidden=false;
        const w=btn.offsetWidth,h=btn.offsetHeight;
        if(p.z<0||p.z>1||p.x<0||p.x>width||p.y<0||p.y>height){btn.hidden=true;continue;}
        const x=Math.max(w/2+3,Math.min(width-w/2-3,p.x));
        let y=Math.max(h+3,Math.min(height-24,p.y));
        const overlaps=()=>used.some(b=>x+w/2>b.x&&x-w/2<b.x+b.w&&y>b.y&&y-h<b.y+b.h);
        if(overlaps())y=Math.max(h+3,y-h-5);
        if(overlaps()){btn.hidden=true;continue;}
        btn.style.left=x+'px';btn.style.top=y+'px';used.push({x:x-w/2-2,y:y-h-2,w:w+4,h:h+4});
      }
    }
    function arrowPose(t){
      routes.forEach((route,i)=>{
        const a=route(dir>0?t:1-t),obj=arrows[i];obj.position.copy(a.point).addScaledVector(up,.13);
        obj.quaternion.setFromUnitVectors(up,a.tangent.multiplyScalar(dir));
      });
    }
    // The software path projects the same apparatus at the same transforms and uses the same ray picking.
    const basis=[];for(const z of [-.5,.5])for(const y of [-.5,.5])for(const x of [-.5,.5])basis.push(vec(x,y,z));
    const boxFaces=[[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]];
    function polygonMesh(record){
      const {shape,matrix}=record;
      let points,faces;
      if(shape==='cyl'){
        const count=6;
        points=[];for(const y of [-.5,.5])for(let j=0;j<count;j++)points.push(vec(Math.cos(j*2*Math.PI/count),y,Math.sin(j*2*Math.PI/count)));
        faces=[];for(let j=0;j<count;j++){const end=(j+1)%count;faces.push([j,j+count,end+count,end]);}
        faces.push([0,1,2,3,4,5],[6,11,10,9,8,7]);
      }else{points=basis.map(v=>v.clone());faces=boxFaces;}
      points.forEach(v=>v.applyMatrix4(matrix));
      return {...record,points,faces};
    }
    let softwareModel=null;
    function paint(){
      softwareModel??=allRecords.map(polygonMesh);
      const ctx=context,ratio=Math.min(1.65,devicePixelRatio||1);
      if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);}
      ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
      const faces=[];
      for(const obj of softwareModel){
        const coords=obj.points.map(project);
        if(coords.every(p=>p.x<0)||coords.every(p=>p.x>width)||coords.every(p=>p.y<0)||coords.every(p=>p.y>height))continue;
        for(const ids of obj.faces){
          const pts=ids.map(i=>coords[i]);
          if(pts.some(p=>p.z<=-1||p.z>=1))continue;
          const screenArea=(pts[1].x-pts[0].x)*(pts[2].y-pts[0].y)-(pts[1].y-pts[0].y)*(pts[2].x-pts[0].x);
          if(screenArea>=0)continue;
          const p0=obj.points[ids[0]],p1=obj.points[ids[1]],p2=obj.points[ids[2]],normal=p1.clone().sub(p0).cross(p2.clone().sub(p0)).normalize();
          const light=.75+.27*Math.max(0,normal.y)+.14*Math.max(0,normal.z)+(selected&&obj.key===selected ? .24 : 0);
          faces.push({pts,ground:!obj.key,depth:pts.reduce((n,p)=>n+p.z,0)/pts.length,shade:new T.Color(obj.tint).multiplyScalar(light).getStyle()});
        }
      }
      faces.sort((a,b)=>Number(b.ground)-Number(a.ground)||b.depth-a.depth);
      for(const f of faces){ctx.fillStyle=f.shade;ctx.beginPath();f.pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fill();}
      routes.forEach((route,i)=>{
        const a=route(dir>0?phase:1-phase),p=project(a.point),end=project(a.point.clone().add(a.tangent.multiplyScalar(dir*.8)));
        const dx=end.x-p.x,dy=end.y-p.y,mag=Math.hypot(dx,dy)||1,nx=dx/mag,ny=dy/mag;
        ctx.fillStyle=i?'#99efda':'#ffcf77';ctx.beginPath();ctx.moveTo(end.x+3*nx,end.y+3*ny);ctx.lineTo(p.x-4*nx-3*ny,p.y-4*ny+3*nx);ctx.lineTo(p.x-4*nx+3*ny,p.y-4*ny-3*nx);ctx.closePath();ctx.fill();
      });
    }
    function queue(){if(!dead&&inView&&!document.hidden&&!raf)raf=requestAnimationFrame(draw);}
    function draw(now){
      raf=0;if(dead||!inView||document.hidden)return;
      const dt=Math.min(.065,Math.max(.001,(now-then)/1000));then=now;
      if(destination){const gain=1-Math.exp(-dt*8.2);
        camera.position.lerp(destination.pos,gain);controls.target.lerp(destination.target,gain);
        if(camera.position.distanceTo(destination.pos)+controls.target.distanceTo(destination.target)<.012){camera.position.copy(destination.pos);controls.target.copy(destination.target);destination=null;}
      }
      const animate=!reduced.matches&&!!renderer;
      if(animate)phase=(phase+.15*dt)%1;
      controls.update();camera.updateMatrixWorld();arrowPose(phase);
      if(renderer)renderer.render(scene,camera);else paint();labels();
      if(animate||destination)queue();
    }
    function resize(){
      width=stage.clientWidth||700;height=stage.clientHeight||330;
      camera.aspect=width/height;camera.updateProjectionMatrix();renderer?.setSize(width,height,false);
      frameSelected(false);
    }
    function rotate(rad){destination=null;const off=camera.position.clone().sub(controls.target).applyAxisAngle(up,rad);camera.position.copy(controls.target).add(off);controls.update();queue();}
    function zoom(factor){destination=null;const offset=camera.position.clone().sub(controls.target),n=T.MathUtils.clamp(offset.length()*factor,controls.minDistance,controls.maxDistance);
      camera.position.copy(controls.target).addScaledVector(offset.normalize(),n);controls.update();queue();}
    const cast=new T.Raycaster();
    function pointerDown(e){if(e.isPrimary)touchStart=[e.clientX,e.clientY];else touchStart=null;}
    function pointerUp(e){if(!touchStart||!e.isPrimary)return;
      const moved=Math.hypot(touchStart[0]-e.clientX,touchStart[1]-e.clientY);touchStart=null;if(moved>6)return;
      const b=canvas.getBoundingClientRect(),ndc=new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
      cast.setFromCamera(ndc,camera);const hit=cast.intersectObjects(selectable,false)[0];if(hit)choose(hit.object.userData.key);
    }
    const cancel=()=>{touchStart=null;};canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',cancel);
    const stopMove=()=>{destination=null;};controls.addEventListener('start',stopMove);controls.addEventListener('change',queue);
    scene.updateMatrixWorld(true);resize();
    const ro=new ResizeObserver(resize);ro.observe(stage);
    const io=new IntersectionObserver(([state])=>{inView=state.isIntersecting;if(inView)queue();else if(raf){cancelAnimationFrame(raf);raf=0;}},{rootMargin:'65px'});io.observe(stage);
    const visibility=()=>{if(!document.hidden)queue();};document.addEventListener('visibilitychange',visibility);reduced.addEventListener?.('change',queue);
    return {focus,resize,rotate,zoom,direction(value){dir=value==='reverse'?-1:1;phase=.42;queue();},destroy(){
      dead=true;cancelAnimationFrame(raf);io.disconnect();ro.disconnect();controls.dispose();reduced.removeEventListener?.('change',queue);
      document.removeEventListener('visibilitychange',visibility);canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointerup',pointerUp);canvas.removeEventListener('pointercancel',cancel);
      for(const obj of meshes)obj.dispose();for(const mat of materials)mat.dispose();for(const g of Object.values(shapes))g.dispose();
      arrowGeo.dispose();haloGeo.dispose();haloMat.dispose();renderer?.dispose();renderer?.forceContextLoss();
    }};
  }
  window.GridSchoolYard=Object.freeze({mount});
})();
