((root) => {
  'use strict';
  const clamp=n=>Math.max(0,Math.min(1,n));
  const textOf=s=>String(s?.text||'');

  // Camera progress is absolute within a route segment. Aborted work cannot advance a newer run.
  function createController(callbacks={},env={}) {
    const timer=env.setTimer||setTimeout,clearTimer=env.clearTimer||clearTimeout;
    const holdMs=env.holdMs||(step=>Math.min(12000,Math.max(3200,1100+textOf(step).length*130)));
    let stops=[],index=0,fraction=0,status='idle',reason='';
    let parts=[],partIndex=0,detailed=Boolean(env.details),speed=1;
    const partsAt=()=>parts[index]||[];
    const activePart=()=>detailed&&partsAt()[partIndex]||null;
    const sectionProgress=()=>activePart()?(partIndex+fraction)/partsAt().length:fraction;
    let prepare=null,run=null,disposed=false;
    const getState=()=>({status,reason,index,total:stops.length,step:stops[index]||null,fraction:sectionProgress(),
      stops,parts,part:activePart(),partIndex,detailed,speed,active:status!=='idle'});
    const emit=()=>callbacks.onChange?.(getState());
    function stopWork(why,notify=true){
      const info={reason:why,index,step:stops[index]||null,fraction};
      const p=prepare,r=run;prepare=null;run=null;
      if(p)p.abort.abort();
      if(r){
        clearTimer(r.holdTimer);r.abort.abort();
      }
      if(notify&&(p||r))callbacks.onHalt?.(info);
      return info;
    }
    function interrupt(why='inspect'){
      if(status!=='playing'&&status!=='preparing')return;
      stopWork(why);status='paused';reason=why;emit();
    }
    function finishRun(r){
      if(run!==r||!r.arrived||!r.held)return;
      clearTimer(r.holdTimer);run=null;
      if(r.single){status='paused';reason='step';emit();return;}
      if(detailed&&partIndex+1<partsAt().length){partIndex++;fraction=0;begin();return;}
      if(index===stops.length-1){
        status='complete';reason='complete';emit();
        callbacks.onFinish?.({reason:'complete',index,step:stops[index],fraction});
      }else{index++;partIndex=0;fraction=0;begin();}
    }
    function begin(single=false){
      if(disposed||!stops[index])return;
      if(env.isHidden?.()){status='paused';reason='hidden';emit();return;}
      status='playing';reason='';
      const step=stops[index],part=activePart(),from=fraction,abort=new AbortController();
      const r={abort,arrived:false,held:single,single,holdTimer:null};
      run=r;emit();if(run!==r)return;
      if(!single)r.holdTimer=timer(()=>{if(run===r){r.held=true;finishRun(r);}},holdMs(part||step)/speed);
      const onProgress=value=>{
        if(run!==r||!Number.isFinite(value))return;
        const percent=Math.round(fraction*100);
        fraction=Math.max(fraction,clamp(value));
        if(Math.round(fraction*100)!==percent)emit();
      };
      Promise.resolve().then(()=>run===r?callbacks.onTravel?.({step,part,speed,index,fromFraction:from,onProgress,signal:abort.signal,reducedMotion:Boolean(env.reducedMotion?.())}):false)
        .then(arrived=>{
          if(run!==r)return;
          if(arrived===false){interrupt('unavailable');return;}
          fraction=1;r.arrived=true;emit();finishRun(r);
        },()=>{if(run===r)interrupt('unavailable');});
    }
    function prepareStart(){
      if(disposed)return Promise.resolve(false);
      if(prepare)return prepare.promise;
      stops=[];parts=[];partIndex=0;index=0;fraction=0;reason='';status='preparing';
      const task={abort:new AbortController(),promise:null};
      prepare=task;
      task.promise=Promise.resolve().then(()=>prepare===task?callbacks.onPrepare?.({signal:task.abort.signal}):[])
        .then(value=>{
          if(prepare!==task)return false;
          const route=Array.isArray(value)?value:value?.stops;
          if(!Array.isArray(route)||!route.length||route.some(s=>!s||!s.key||!s.title))throw new Error('路线暂未就绪');
          const detail=route.map(step=>env.details?.(step)||[]);
          prepare=null;stops=route.slice();parts=detail;begin();return true;
        }).catch(()=>{
          if(prepare!==task)return false;
          prepare=null;status='error';reason='unavailable';emit();return false;
        });
      emit();return task.promise;
    }
    function resume(){
      if(disposed||status!=='paused')return Promise.resolve(false);
      if(stops.length){begin();return Promise.resolve(true);}
      return prepareStart();
    }
    function start(){
      if(disposed)return Promise.resolve(false);
      if(prepare)return prepare.promise;
      if(status==='playing')return Promise.resolve(true);
      if(status==='paused')return resume();
      return prepareStart();
    }
    function restart(){
      if(prepare)return prepare.promise;
      stopWork('restart');return prepareStart();
    }
    function seek(delta){
      if(disposed||!stops.length)return;
      const next=index+delta;if(next<0||next>=stops.length)return;
      const single=status!=='playing'||Boolean(run?.single);
      stopWork('step');index=next;partIndex=0;fraction=0;begin(single);
    }
    function goTo(next,part=0){
      if(disposed||!Number.isInteger(next)||!stops[next]||!Number.isInteger(part)||part<0||
         (part&&(!detailed||!parts[next]?.[part])))return;
      stopWork('jump');index=next;partIndex=part;fraction=0;begin(true);
    }
    function pace(value){
      if(!['brief','1','1.5','2'].includes(value))return;
      const moving=status==='playing',single=Boolean(run?.single),at=sectionProgress();
      if(moving)stopWork('pace');
      const next=value!=='brief';
      if(next!==detailed){
        detailed=next;
        const n=detailed?partsAt().length||1:1;
        partIndex=Math.min(n-1,Math.floor(at*n));fraction=clamp(at*n-partIndex);
      }
      speed=detailed?Number(value):1;
      if(moving)begin(single);else if(status==='paused'&&stops.length)begin(true);else emit();
    }
    function close(){
      if(status==='idle')return;
      const info=stopWork('close');
      stops=[];parts=[];partIndex=0;index=0;fraction=0;status='idle';reason='';emit();callbacks.onFinish?.(info);
    }
    return {getState,start,pause:()=>interrupt('pause'),resume,restart,interrupt,
      next:()=>seek(1),previous:()=>seek(-1),goTo,pace,close,
      destroy(){if(disposed)return;disposed=true;close();}};
  }

  function mount(host,callbacks={}){
    const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
    const box=make('section','tpt-panel'),head=make('div','tpt-head'),heading=make('h3','','供电巡视');
    const counter=make('span','tpt-count'),stage=make('div','tpt-stage'),title=make('strong','tpt-title'),subtitle=make('p','tpt-text');
    const medium=make('span','tpt-medium');medium.hidden=true;
    stage.setAttribute('aria-live','polite');stage.setAttribute('aria-atomic','true');stage.append(medium,title,subtitle);head.append(heading,counter);
    const progress=make('progress','tpt-progress');progress.max=100;progress.setAttribute('aria-label','供电巡视总进度');
    const controls=make('div','tpt-controls');
    function button(text,act,cls){const b=make('button',cls,text);b.type='button';b.addEventListener('click',act);controls.append(b);return b;}
    let controller;
    const play=button('暂停',()=>{if(controller.getState().status==='playing')controller.pause();else controller.start();},'tpt-primary');
    const prev=button('上一步',()=>controller.previous()),next=button('下一步',()=>controller.next());
    const inspect=button('细看本站',()=>{const {step,index}=controller.getState();if(step){controller.interrupt('inspect');callbacks.onInspect?.(step,index);}});
    const restart=button('重新开始',()=>controller.restart()),end=button('结束',()=>controller.close());
    end.setAttribute('aria-label','结束巡视');
    const statusLine=make('span','tpt-status');statusLine.setAttribute('role','status');
    const map=make('aside','tpt-map'),mapHead=make('div','tpt-map-head'),summary=make('span'),list=make('div','tpt-list');
    const pace=make('select','tpt-pace'),jump=make('select','tpt-jump'),steps=make('div','tpt-parts');
    const partTitle=make('b','tpt-part-title'),badge=make('code','tpt-id');
    mapHead.append(make('b','','巡视路线'),summary);
    map.setAttribute('aria-label','按设备跳转巡视');map.append(mapHead,list);
    for(const [value,name] of [['1','逐段精讲'],['1.5','精讲 1.5×'],['2','精讲 2×'],['brief','快速巡视']])pace.add(new Option(name,value));
    jump.setAttribute('aria-label','跳至设备');pace.setAttribute('aria-label','巡视节奏');
    pace.onchange=()=>controller.pace(pace.value);jump.onchange=()=>controller.goTo(Number(jump.value));
    head.append(badge,counter,pace);head.insertBefore(jump,badge);
    steps.setAttribute('aria-label','定位到本设备的接点');stage.insertBefore(partTitle,subtitle);
    box.append(head,progress,stage,steps,controls,statusLine);host.replaceChildren(box);host.after(map);host.hidden=true;
    const labels={power:'供电',cooling:'散热','gpu-power':'逆向查线','gpu-cooling':'回液追踪'};
    function buildMap(s){
      list.replaceChildren();jump.replaceChildren();
      let previous='';
      const station=(i)=>String(i+1).padStart(2,'0');
      for(const [i,node] of s.stops.entries()){
        const area={yard:'园区',hall:'机房',rack:'机柜'}[node.scope];
        const group=area+' · '+({supply:'供液',exchange:'换热',return:'回液'}[node.medium]||labels[host.dataset.kind]);
        if(group!==previous){list.append(make('div','tpt-group',group));previous=group;}
        const button=make('button','tpt-waypoint');
        button.type='button';button.dataset.station=i;button.title=node.title;
        button.append(make('span','',station(i)),make('b','',node.title),make('small','',String(s.parts[i].length||1)+' 段'));
        button.onclick=()=>controller.goTo(i);list.append(button);
        jump.add(new Option(station(i)+'  '+node.title,String(i)));
      }
      summary.textContent=s.total+' 站 · '+s.parts.reduce((n,p)=>n+(p.length||1),0)+' 段';
    }
    function selectStation(s){
      jump.value=String(s.index);steps.replaceChildren();
      for(const node of list.querySelectorAll('button')){
        const n=Number(node.dataset.station);
        node.setAttribute('aria-current',n===s.index?'step':'false');
        node.classList.toggle('traversed',n<s.index);
        if(n===s.index)requestAnimationFrame(()=>{
          if(!node.isConnected||node.getAttribute('aria-current')!=='step'||!list.clientHeight)return;
          const top=node.offsetTop-list.scrollTop;
          if(top<20||top+node.offsetHeight>list.clientHeight-16)list.scrollTop=node.offsetTop-list.clientHeight*.36;
        });
      }
      const seq=s.parts[s.index];
      seq.forEach((part,i)=>{
        const b=make('button','tpt-part');b.type='button';b.dataset.part=i;
        b.append(make('span','',String(i+1)),make('b','',part.title));
        b.onclick=()=>controller.goTo(s.index,i);steps.append(b);
      });
    }
    const reduced=root.matchMedia('(prefers-reduced-motion: reduce)');
    let lastStep=null,lastPart=null,route=null;
    const mediumNames={supply:'供水',return:'回水',exchange:'换热'};
    function setNarrative(kind='power',origin=''){
      const title={cooling:'冷却巡视',power:'供电巡视','gpu-power':'供电溯源','gpu-cooling':'回液追踪'}[kind]||'供电巡视';
      host.dataset.kind=kind;heading.textContent=origin?title+' · '+origin:title;
      host.setAttribute('aria-label',title);progress.setAttribute('aria-label',title+'总进度');
    }
    setNarrative();
    function render(s){
      host.hidden=!s.active;host.dataset.status=s.status;
      host.dataset.medium=s.step?.medium||'';host.dataset.step=s.step?.key||'';
      map.hidden=!s.active||!s.total;
      if(!s.active){lastStep=lastPart=route=null;medium.hidden=true;return;}
      const pending=s.status==='preparing',error=s.status==='error',complete=s.status==='complete',paused=s.status==='paused';
      counter.textContent=s.total?'第 '+(s.index+1)+' 站 / '+s.total+' 站':'';
      const value=s.total?Math.round(100*(s.index+s.fraction)/s.total):0;if(progress.value!==value)progress.value=value;
      if(s.stops!==route){route=s.stops;buildMap(s);}
      jump.disabled=pace.disabled=!s.total;
      if(lastStep!==s.step||lastPart!==s.part||!s.step){
        if(s.step&&lastStep!==s.step)selectStation(s);
        lastStep=s.step;lastPart=s.part;
        title.textContent=s.step?.title||(pending?'正在准备路线':error?'巡视路线暂未就绪':'巡视已暂停');
        subtitle.textContent=textOf(s.part||s.step);
        steps.hidden=!s.part;partTitle.hidden=!s.part;partTitle.textContent=s.part?.title||'';
        for(const n of steps.children)n.setAttribute('aria-pressed',String(Number(n.dataset.part)===s.partIndex));
        badge.textContent=s.step?.nodeId||'';badge.hidden=!badge.textContent;
        host.dataset.part=s.part?String(s.partIndex):'';
        host.dataset.segment=s.part?.segments?.[0]?.kind||'';
        map.dataset.medium=s.step?.medium||'';
        const name=mediumNames[s.step?.medium]||'';medium.textContent=name;medium.hidden=!name;
      }
      stage.hidden=!s.step&&!pending&&!error&&!paused;
      play.hidden=complete;play.disabled=pending;play.textContent=paused?'继续巡视':error?'重试':pending?'准备中':'暂停';
      prev.disabled=s.index<=0||pending;next.disabled=!s.total||s.index>=s.total-1||pending;
      inspect.hidden=!callbacks.onInspect||!s.step;restart.hidden=pending||error;
      const info=complete?'已到达最后一站':s.reason==='hidden'?'已暂停，返回后可继续巡视。':s.reason==='unavailable'?'当前路线未就绪，可重新尝试。':
        s.status==='paused'&&s.reason==='step'?'已定位，点「继续巡视」从这里接着看。':s.status==='paused'?'巡视已暂停。':'';
      if(statusLine.textContent!==info)statusLine.textContent=info;statusLine.hidden=!info;
    }
    controller=createController({...callbacks,onChange:s=>{render(s);callbacks.onChange?.(s);}},
      {isHidden:()=>document.hidden,reducedMotion:()=>reduced.matches,details:root.GridTourDetail.explain});
    map.hidden=true;
    const visibility=()=>{if(document.hidden)controller.interrupt('hidden');};
    document.addEventListener('visibilitychange',visibility);
    return {...controller,setNarrative,destroy(){document.removeEventListener('visibilitychange',visibility);controller.destroy();box.remove();map.remove();}};
  }
  root.GridPowerTour=Object.freeze({mount,createController});
})(typeof window==='undefined'?globalThis:window);
