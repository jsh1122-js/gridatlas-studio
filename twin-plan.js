(() => {
  'use strict';
  const $ = id => document.getElementById('tp-'+id);
  const numeric = (n,d=1) => n.toLocaleString('zh-CN',{maximumFractionDigits:d});
  const systems = ['交流 UPS','800V 直流','SST 800V 直流','集中式 HVDC'];
  const cooling = ['混合冷却','风冷','冷板液冷'];
  const circuits = {all:'综合',power:'供电',liquid:'液冷',air:'风冷',data:'网络'};
  const lines = {
    '交流 UPS':['UPS','ups'],
    '800V 直流':['800 V 整流','800v'],
    'SST 800V 直流':['SST 800 V','sst'],
    '集中式 HVDC':['HVDC','hvdc']
  };
  function powerPath(architecture) {
    const [label,key]=lines[architecture];
    const ac=key==='ups';
    const nodes=[['公共电网','grid','pylon'],['自建站','sub-transformer','station'],['中压柜','switchgear','panel']];
    if(key!=='sst')nodes.push(['配电变压器','transformer','transformer']);
    nodes.push([label,key,ac?'battery':'bolt'],[ac?'列头柜':'列级配电','rowdist','panel'],
      [ac?'机柜 PDU':'直流分配','pdu','outlet'],[ac?'PSU':'DC/DC','psu','plug'],['GPU','gpu','chip']);
    return nodes;
  }
  const otherPaths={
    liquid:[['冷却机组','cooling','fan'],['CDU 换热','liquid','drop'],['机柜分水器','rack','server'],
      ['GPU 冷板','coldplate','chip'],['回液至 CDU','liquid/return','drop'],['机组回水','cooling/return','fan']],
    air:[['冷却机组','cooling','fan'],['空调盘管','air','layers'],['送风机','fan','fan'],
      ['冷通道','air/cold','cube'],['服务器','rack','server'],['热通道回风','air/hot','fan']],
    data:[['服务器网卡','network/nic','chip'],['网线与配线','network','network'],
      ['机架交换机','network/tor','server'],['清单机房接线','cabinets','layers']]
  };
  const profiles={gb200:'GB200 NVL72',gb300:'GB300 NVL72',pcie:'PCIe 参考柜'};
  function mount({onApply,onInspect,onCircuit,onMix,icons}){
    const form=$('form'), controls=form.elements;
    let project,dirty=false,lastSignature='',chosen='all',catalog,loading;
    const mix=window.GridRackMix?.mount($('mix'),{onApply:onMix});
    for(const v of systems)controls.architecture.add(new Option(v,v));
    for(const v of cooling)controls.cooling.add(new Option(v,v));
    const toggle = open => {
      form.hidden=!open;
      $('toggle').setAttribute('aria-expanded',String(open));
      $('toggle').textContent=open?'收起参数':'调整参数';
      if(open) referenceButton();
    };
    $('toggle').onclick=()=>toggle(form.hidden);
    $('jump').onclick=()=>{toggle(true);$('planner').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});form.elements.it.focus({preventScroll:true});};
    function referenceButton(){
      const id=controls.profile.value;
      if(id==='pcie'){ $('reference').hidden=true;return; }
      if(!catalog){
        $('reference').hidden=true;
        if(!loading)loading=fetch('aidc/records.json').then(r=>{if(!r.ok)throw Error();return r.json();}).then(json=>{
          catalog=new Map(json.devices.flatMap(g=>g.devices).map(d=>[d.id,d]));referenceButton();
        }).catch(()=>{loading=null;$('feedback').textContent='当前未取得型号目录，可手填规划单柜功率。';});
        return;
      }
      const device=catalog.get('it-'+id+'-nvl72');
      $('reference').hidden=!device?.cap_kw;
      if(device?.cap_kw)$('reference').textContent='采用 '+profiles[id]+' 目录值 '+numeric(device.cap_kw)+' kW/柜及混合冷却';
    }
    $('reference').onclick=()=>{
      const device=catalog?.get('it-'+controls.profile.value+'-nvl72');
      if(!device)return;
      controls.density.value=device.cap_kw;controls.cooling.value='混合冷却';dirty=true;
      $('feedback').textContent='目录值已填入草稿，应用后按新功率重新计算规模。';
    };
    form.addEventListener('input',()=>{dirty=true;$('feedback').textContent='参数待应用';});
    controls.profile.addEventListener('change',referenceButton);
    form.addEventListener('submit',e=>{
      e.preventDefault();if(!form.reportValidity())return;
      try {
        const config={...project.config,it:controls.it.valueAsNumber,pue:controls.pue.valueAsNumber,density:controls.density.valueAsNumber,architecture:controls.architecture.value,cooling:controls.cooling.value};
        if(!GridDesign.validateConfig(config))throw Error('请核对 IT 功率和单柜设计功率。');
        const spacePlan=GridSpacePlan.clean(Object.fromEntries(GridSpacePlan.fields.map(f=>[f.key,controls[f.key].valueAsNumber])));
        GridSpacePlan.calculate(config,null,spacePlan);
        const rackStudy=GridRackStudy.clean({...GridRackStudy.clean(project.rackStudy),profile:controls.profile.value});
        const clearMix=project.rackMix?.length && (config.it!==project.config.it || config.density!==project.config.density);
        dirty=false;
        onApply({config,rackStudy,spacePlan});
        $('feedback').textContent=clearMix?'已按新的功率重算空间，先前柜型组合已解除。':'机房布局、回路和方案已更新。';
      } catch(err){$('feedback').textContent=err.message;}
    });
    function spatial(p,layout){
      for(const [id,val] of Object.entries(layout?{halls:numeric(layout.halls,0)+' 间',net:numeric(layout.whiteSpaceM2)+' m²',gross:numeric(layout.grossM2)+' m²',dim:numeric(layout.hallLengthM)+' × '+numeric(layout.hallWidthM)+' m'}:{halls:'—',net:'—',gross:'—',dim:'—'}))$(id).textContent=val;
      const text=layout?numeric(layout.racks,0)+' 柜 · '+(layout.halls===1?'单间 '+numeric(layout.racksPerHall)+' 柜':'每间最多 '+numeric(layout.racksPerHall)+' 柜，末间 '+numeric(layout.lastHallRacks)+' 柜')+' · '+p.config.architecture+' · '+p.config.cooling:'当前规模超出空间测算范围，请调整参数。';
      const mixed=p.rackMix?.length && p.rackMix.some(row=>row.profile==='pcie') && p.rackMix.some(row=>row.profile!=='pcie');
      const mismatch=(p.rackMix?.some(row=>row.profile!=='pcie')&&p.config.cooling==='风冷') || (p.rackMix?.some(row=>row.profile==='pcie')&&p.config.cooling==='冷板液冷');
      $('summary').textContent=text+(mismatch?'。搭配中的机柜需要另一种散热回路，请核对制冷方案。':mixed?' · 含液冷及风冷柜型':'')+(p.config.architecture.includes('800V')?'。800 V 为设施侧架构，机架电源接口需按实际型号适配。':'');
    }
    const switches=document.querySelector('#twin .tp-switches');
    let routeSignature='',focusKey='';
    function highlight(target=''){
      focusKey=target.replace(/^sub-transformer-\d+$/,'sub-transformer').replace(/^cooling-unit-\d+$/,'cooling');
      for(const node of $('chain').querySelectorAll('button')){
        if(node.dataset.target===focusKey)node.setAttribute('aria-current','step');
        else node.removeAttribute('aria-current');
      }
    }
    function renderRoutes(mode) {
      $('routes').hidden=mode!=='campus'&&mode!=='cutaway';
      const config=project.config;
      const available=['all','power',...(config.cooling==='风冷'?[]:['liquid']),...(config.cooling==='冷板液冷'?[]:['air']),'data'];
      if(!available.includes(chosen)){chosen='all';onCircuit(chosen);}
      if(switches.dataset.cooling!==config.cooling){
        switches.dataset.cooling=config.cooling;
        switches.replaceChildren(...available.map(key=>{
          const b=document.createElement('button');
          b.type='button';b.dataset.circuit=key;b.textContent=circuits[key];
          b.onclick=()=>{chosen=key;onCircuit(key,true);renderRoutes('cutaway');};
          return b;
        }));
      }
      const signature=chosen+config.architecture;
      if(signature===routeSignature)return;
      routeSignature=signature;
      for(const button of switches.children)button.setAttribute('aria-pressed',String(button.dataset.circuit===chosen));
      const host=$('chain');
      host.dataset.circuit=chosen;
      const nodes=otherPaths[chosen]||powerPath(config.architecture);
      host.replaceChildren(...nodes.map(([label,target,icon])=>{
        const b=document.createElement('button'),glyph=document.createElement('i');
        b.type='button';b.dataset.target=target;glyph.dataset.i=icon;b.append(glyph,label);
        b.onclick=()=>onInspect(target);
        return b;
      }));
      icons(host);highlight(focusKey);
    }
    function update(p,layout,mode){
      const changedProject=project?.id!==p.id;project=p;
      if(changedProject){dirty=false;chosen='all';$('feedback').textContent='';}
      const signature=JSON.stringify([p.id,p.config.it,p.config.pue,p.config.density,p.config.architecture,p.config.cooling,p.rackStudy,p.spacePlan]);
      if(!dirty&&signature!==lastSignature){
        const vals={...p.config,...GridSpacePlan.clean(p.spacePlan),profile:GridRackStudy.clean(p.rackStudy).profile};
        for(const k of ['it','pue','density','architecture','cooling','profile',...GridSpacePlan.fields.map(f=>f.key)])controls[k].value=vals[k];
        lastSignature=signature;if(!form.hidden)referenceButton();
      }
      spatial(p,layout);mix?.update(p);renderRoutes(mode);
    }
    return {update,renderRoutes,highlight,getCircuit:()=>chosen};
  }
  window.GridTwinPlan={mount};
})();
