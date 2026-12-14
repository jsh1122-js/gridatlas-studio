/* Project the modeled cable or pipe centerline through the live scene camera. */
(() => {
  'use strict';
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  const ease=t=>t*t*(3-2*t);
  function measure(points){
    let length=0;
    const distances=[0];
    for(let i=1;i<points.length;i++){
      length+=Math.hypot(...points[i].map((v,k)=>v-points[i-1][k]));distances.push(length);
    }
    function sample(f){
      const d=clamp(f,0,1)*length;
      let i=1;while(i<points.length-1&&distances[i]<d)i++;
      if(!length||points.length===1)return {point:points[0],index:0};
      const t=(d-distances[i-1])/(distances[i]-distances[i-1]||1);
      return {point:points[i-1].map((v,k)=>v+(points[i][k]-v)*t),index:i-1};
    }
    return {length,points,sample};
  }
  function mount(host,{pose,requestDraw,onInspect}){
    const svgNS='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('aria-hidden','true');svg.classList.add('tw-tour-rail');
    function node(kind,cls){const n=document.createElementNS(svgNS,kind);n.setAttribute('class',cls);svg.append(n);return n;}
    const shadow=node('path','tw-tour-shadow'),rail=node('path','tw-tour-conductor'),lit=node('path','tw-tour-passed'),internal=node('path','tw-tour-transfer');
    const leader=node('path','tw-tour-leader');
    leader.setAttribute('stroke','#c7e3ef');leader.setAttribute('stroke-width','1.1');leader.setAttribute('opacity','.8');
    const ring=node('circle','tw-tour-glow'),dot=node('circle','tw-tour-charge');ring.setAttribute('r','7.5');dot.setAttribute('r','3.8');
    const label=document.createElement('button');label.type='button';label.className='tw-tour-pin';label.hidden=true;
      label.onclick=e=>{e.stopPropagation();if(scene)onInspect(scene.station);};
    const network=document.createElementNS(svgNS,'svg');network.classList.add('tw-gpu-network');
    network.setAttribute('aria-hidden','true');network.style.display='none';
    const networkPaths=['power','cooling'].map(kind=>['conductor','transfer'].map(type=>{
      const path=document.createElementNS(svgNS,'path');
      path.dataset.route=kind;path.dataset.segment=type;network.append(path);return path;
    }));
    let context=null,lastView='';
    function setGpuContext(routes,height=1){
      const groups=routes&&[routes.power,routes.cooling].map(plan=>{
        const sections=plan?.stops.flatMap(step=>step.segments)||[];
        return [sections.filter(s=>s.kind!=='transfer'),sections.filter(s=>s.kind==='transfer')];
      });
      context=groups&&{groups,height};lastView='';
      if(!context){
        network.style.display='none';delete network.dataset.gpu;
        for(const pair of networkPaths)for(const path of pair)path.removeAttribute('d');
      }
      else network.dataset.gpu=routes.gpuId;
    }
    function drawContext(cam,project){
      if(!context)return;
      // At board scale the selectable solids carry the colors. At room scale reveal the whole network.
      const ratio=cam.scale*context.height/Math.min(cam.width,cam.height);
      const opacity=clamp((.70-ratio)/.28,0,1);
      if(!opacity){network.style.display='none';lastView='';return;}
      const view=[cam.width,cam.height,cam.scale,cam.cx,cam.cy,cam.ca,cam.sa,cam.sp,cam.cp].join('/');
      if(lastView===view)return;
      lastView=view;network.style.display='';network.style.opacity=String(opacity);
      context.groups.forEach((pair,i)=>pair.forEach((sections,j)=>{
        const d=sections.map(section=>section.points.map((p,k)=>{
          const [x,y]=project(p,cam);
          return (k?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);
        }).join(' ')).join(' ');
        networkPaths[i][j].setAttribute('d',d);
      }));
    }
    host.append(network,svg,label);svg.style.display='none';
    let motion=null,scene=null;
    function settle(result){
      if(!motion)return;
      const old=motion;motion=null;old.signal.removeEventListener('abort',old.cancel);old.resolve(result);
    }
    function halt(clear=false){
      settle(false);
      if(clear){scene=null;svg.style.display='none';label.hidden=true;delete host.dataset.tourStep;delete host.dataset.tourMedium;}
      requestDraw();
    }
    function play({step,station=step,fromFraction=0,onProgress,signal,reducedMotion,speed=1},view){
      halt(true);
      if(signal.aborted||!step.points?.length)return Promise.resolve(false);
      const path=measure(step.points),start=pose(),from=clamp(fromFraction,0,1);
      const target=path.sample(from).point,dist=Math.hypot(target[0]-start.fx,target[1]-start.fy,target[2]-start.fz);
      const samePose=dist<.001&&Math.abs(Math.log(view.zoom/start.zoom))<.01&&Math.abs(view.pitch-start.pitch)<.01&&Math.cos(view.yaw-start.yaw)>.9999;
      const approach=reducedMotion||samePose?0:clamp(350+Math.min(280,dist*9)+Math.abs(Math.log(view.zoom/start.zoom))*110,350,1050)/Math.sqrt(speed);
      const duration=reducedMotion?0:clamp(1750+Math.sqrt(path.length)*390,1800,5700)*(1-from)/speed;
      const desiredYaw=start.yaw+Math.atan2(Math.sin(view.yaw-start.yaw),Math.cos(view.yaw-start.yaw));
      scene={step,station,path,at:from};host.dataset.tourStep=step.key;svg.style.display='';label.textContent=step.title;
      if(step.medium)host.dataset.tourMedium=step.medium;
      label.setAttribute('aria-label','停下查看'+step.title);
      const promise=new Promise(resolve=>{
        const cancel=()=>halt(false);
        const retreat=dist>2?Math.min(1.8,Math.log1p(dist*Math.min(view.zoom,start.zoom)/115)):0;
        motion={approach,duration,start,from,retreat,view:{...view,yaw:desiredYaw},started:null,signal,cancel,resolve,onProgress};
        signal.addEventListener('abort',cancel,{once:true});
      });requestDraw();return promise;
    }
    function tick(now){
      if(!motion)return null;
      const m=motion;m.started??=now;
      const elapsed=now-m.started,blend=m.approach?ease(clamp(elapsed/m.approach,0,1)):1;
      const progress=m.duration?clamp((elapsed-m.approach)/m.duration,0,1):1;
      const at=m.from+(1-m.from)*ease(progress),point=scene.path.sample(at).point;
      scene.at=at;m.onProgress?.(at);
      const lerp=(a,b)=>a+(b-a)*blend;
      const current={yaw:lerp(m.start.yaw,m.view.yaw),pitch:lerp(m.start.pitch,m.view.pitch),
        zoom:Math.exp(lerp(Math.log(m.start.zoom),Math.log(m.view.zoom))-m.retreat*4*blend*(1-blend)),fx:lerp(m.start.fx,point[0]),fy:lerp(m.start.fy,point[1]),fz:lerp(m.start.fz,point[2])};
      if(progress===1&&blend===1)settle(true);
      return current;
    }
    function draw(cam,project){
      drawContext(cam,project);
      if(!scene)return;
      const pixels=scene.path.points.map(p=>project(p,cam)),head=scene.path.sample(scene.at),end=pixels.at(-1),p=project(head.point,cam);
      const xy=v=>v[0].toFixed(1)+','+v[1].toFixed(1);
      const line=ps=>ps.length?'M'+ps.map(xy).join(' L'):'';
      const segments=scene.step.segments;
      if(segments?.some(s=>s.kind==='transfer')){
        const visible=kind=>segments.filter(s=>(s.kind==='transfer')===kind).map(s=>line(s.points.map(q=>project(q,cam)))).join(' ');
        const conductor=visible(false);
        shadow.setAttribute('d',conductor);rail.setAttribute('d',conductor);internal.setAttribute('d',visible(true));lit.setAttribute('d','');
      }else{
        const track=line(pixels);shadow.setAttribute('d',track);rail.setAttribute('d',track);internal.setAttribute('d','');
        lit.setAttribute('d',line([...pixels.slice(0,head.index+1),p]));
      }
      for(const n of [ring,dot]){n.setAttribute('cx',p[0]);n.setAttribute('cy',p[1]);}
      label.hidden=end[0]<5||end[0]>cam.width-5||end[1]<5||end[1]>cam.height-6;
      leader.setAttribute('d','');
      if(!label.hidden){
        const limit=Math.min(scene.step.medium?260:170,cam.width*.76);
        label.style.maxWidth=limit+'px';
        const half=Math.min(limit,scene.step.title.length*13+22)/2+4;
        const space=end[1]>cam.height-145?43:0;
        const dx=end[0]>cam.width*.55?-1:1,dy=end[1]<cam.height*.31?1:-1;
        const x=clamp(end[0]+dx*Math.min(110,cam.width*.23),half,cam.width-half-space);
        const y=clamp(end[1]+dy*Math.min(88,cam.height*.2),19,cam.height-19);
        label.style.left=x+'px';label.style.top=y+'px';
        leader.setAttribute('d',line([end,[x,y]]));
      }
    }
    return {play,tick,draw,halt,setGpuContext,get medium(){return scene?.step.medium;},get moving(){return Boolean(motion);},destroy(){halt(true);network.remove();svg.remove();label.remove();}};
  }
  window.GridPowerCamera={mount,measure};
})();
