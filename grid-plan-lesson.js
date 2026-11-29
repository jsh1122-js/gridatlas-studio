(() => {
  'use strict';
  const fmt = value => Number(value).toLocaleString('zh-CN', {maximumFractionDigits:3});
  const same = (one,two) => JSON.stringify(one) === JSON.stringify(two);
  const routes = ['A','B'];
  const el = (tag, value, className) => {
    const node = document.createElement(tag);
    if(value != null) node.textContent = value;
    if(className) node.className = className;
    return node;
  };
  function mount(host,{onEdit,onSave}={}) {
    const root=el('section',null,'gpl-lesson');
    root.setAttribute('aria-label','场址接入方案教学');
    root.innerHTML=`
      <div class="gpl-head"><div><p>场址接入方案</p><h3 data-gpl-site></h3><span data-gpl-spec></span></div><button type="button" data-gpl-edit>编辑接入方案</button></div>
      <div data-gpl-empty class="gpl-empty" hidden><h4>这个场址还没有拟建回路</h4><p>在区域电网选择公网站，填写拟接入回数并加入方案。保存后回到这里，就能从进线一路看到机房。</p><button type="button" data-gpl-add>去区域电网选站</button><div class="gpl-examples"><span>也可以先试演</span><button type="button" data-gpl-demo="separate">两站各接一回</button><button type="button" data-gpl-demo="shared">同站接两回</button></div></div>
      <div data-gpl-full hidden><div class="gpl-preview" data-gpl-preview hidden><span>临时教学示例 · 使用虚构站点及给定容量</span><button type="button" data-gpl-exit>返回我的场址</button></div>
        <div class="gpl-columns">
          <div class="gpl-model"><div class="gpl-lanes" role="group" aria-label="选择巡视路径"><strong>巡视路径</strong><button type="button" data-gpl-lane="A">A 路</button><button type="button" data-gpl-lane="B">B 路</button><span>拟建线路示意</span></div><div data-gpl-scene></div></div>
          <div class="gpl-controls">
            <div class="gpl-control-head"><h4>设备停运试验</h4><span data-gpl-condition role="status"></span></div>
            <p>点模型中的回路或自建主变，也可在这里选编号。每次模拟一项退出。</p>
            <label class="gpl-field">设备类型<select data-gpl-kind><option value="circuit">拟建回路</option><option value="transformer">自建主变</option><option value="room">机房进线</option></select></label>
            <div class="gpl-choose"><label class="gpl-field" data-gpl-source-field>拟接入公网站<select data-gpl-source></select></label>
            <label class="gpl-field" data-gpl-index-field><span data-gpl-index-title></span><input data-gpl-index type="number" inputmode="numeric" required></label></div>
            <p class="gpl-selection" data-gpl-selection></p>
            <div class="gpl-actions"><button type="button" data-gpl-trip>停运所选设备</button><button type="button" data-gpl-restore>恢复正常供电</button></div><p data-gpl-impact class="gpl-impact" aria-live="polite"></p>
            <div class="gpl-verdict" data-gpl-verdict><span>完整方案的 2N 判断</span><strong data-gpl-conclusion></strong><p data-gpl-reason></p></div>
          </div>
        </div>
        <section class="gpl-results" aria-label="工况与供电能力">
          <div class="gpl-result-head"><h4>当前工况</h4><strong data-gpl-active></strong></div>
          <div class="gpl-metrics"><div><span>受保护负荷 N</span><strong data-gpl-load></strong></div><div><span>合计可带</span><strong data-gpl-available></strong></div><div><span>实际供给</span><strong data-gpl-served></strong></div><div><span>负荷缺口</span><strong data-gpl-shortfall></strong></div></div>
          <div class="gpl-paths" data-gpl-paths></div><p class="gpl-continuity" data-gpl-continuity></p>
          <p class="gpl-note">按正常投入后的稳态容量估算。每路可带负荷取回路、自建主变和机房末端三者中的最小值。机房双输入按可用容量比例分担，单路退出后由可用路径承载。范围为设计 IT 负荷，未计园区公辅、网损和切换暂态。</p>
        </section>
        <details class="gpl-settings"><summary>校核参数与容量依据</summary><form data-gpl-settings>
          <p>项目提供场址、拟接入回数、主变规格和设计 IT 负荷。每回可用容量、功率因数和机房末端容量为教学假设，可按掌握的项目资料调整。</p>
          <div class="gpl-numbers"></div>
          <label class="gpl-independent"><input type="checkbox" name="assumeIndependent"><span>演示两条完整链路相互独立，并均可向双电源 IT 负荷转供</span></label>
          <p>该选项表达教学前提。公网独立性、接入间隔、园区双路径及转供条件须另行核实。</p>
          <div class="gpl-actions"><button type="submit">应用校核参数</button><button type="button" data-gpl-default>采用项目默认值</button><span role="status" data-gpl-saved></span></div>
        </form></details>
        <details class="gpl-sources"><summary>查看拟接入站点与回路分配</summary><p>多站优先把来自同一公网站的回路放在同一路。单站多回分到 A、B。自建主变以奇数台号归 A、偶数台号归 B。表内距离为场址至站点的直线距离，模型线路表示拟建连接关系。</p><ul data-gpl-sources></ul></details>
      </div>`;
    host.append(root);
    const $=s=>root.querySelector(s),engine=window.GridPlanEngine;
    const fields = [
      ['loadMW','需连续供给的 IT 负荷（MW）'],['circuitMW','每回拟建线路可用容量（MW）'],
      ['powerFactor','自建主变功率因数'],['terminalA','机房 A 路末端可用容量（MW）'],['terminalB','机房 B 路末端可用容量（MW）']
    ];
    const form=$('[data-gpl-settings]'),kind=$('[data-gpl-kind]'),source=$('[data-gpl-source]'),index=$('[data-gpl-index]'),sourceList=$('[data-gpl-sources]');
    for(const [key,name] of fields){
      const label=el('label',name,'gpl-field'),input=el('input');
      input.name=key;input.type='number';input.required=true;input.step='any';
      input.min='0';input.max=key==='powerFactor'?'1':'1000000000';
      if(key==='loadMW'||key==='powerFactor'){
        input.addEventListener('input',()=>input.setCustomValidity(input.valueAsNumber<=0?'请输入大于零的数值。':''));
      }
      label.append(input);$('.gpl-numbers').append(label);
    }
    let ctx=null,project=null,demo='',baseKey='',settings={},fault=null,lane='A',representatives={},model=null,scene=null,dead=false;
    const fallbackName=(s)=>s?.name||'未标注名称的公网站';
    const byId=id=>model.sources.find(s=>s.id===id);
    const scope=(s,side)=>side==='A'?{min:1,count:s.aCircuits}:{min:s.aCircuits+1,count:s.bCircuits};
    const eligible=(s,side)=>scope(s,side).count>0;
    const xfCount=side=>side==='A'?Math.ceil(model.station.units/2):Math.floor(model.station.units/2);
    const setMW=(selector,value)=>{const node=$(selector);node.textContent=fmt(value)+' MW';node.dataset.mw=String(value);};
    function chooseFirst(side) {
      const src=model.sources.find(s=>eligible(s,side));
      return {kind:src?'circuit':xfCount(side)?'transformer':'room',circuit:src?{linkId:src.id,index:scope(src,side).min}:null,
        transformer:xfCount(side)?{index:side==='A'?1:2}:null};
    }
    function target(side=lane) {
      const rep=representatives[side],item=rep[rep.kind];
      return {kind:rep.kind,lane:side,...(item||{})};
    }
    function outageTarget(){
      const t=target();
      return t.kind==='room'?null:t.kind==='circuit'?{kind:t.kind,sourceId:t.linkId,index:t.index}:{kind:t.kind,index:t.index};
    }
    function faultLabel(f){
      if(!f)return '正常供电';
      if(f.kind==='transformer')return '自建主变 T'+f.index+' 退出';
      return fallbackName(byId(f.sourceId))+' · 第 '+f.index+' 回退出';
    }
    function sceneData(){
      const rows={};
      for(const side of routes){
        const rep=representatives[side],p=model.paths[side];
        const wire=t=>t?{linkId:t.linkId||t.sourceId,index:t.index,label:fallbackName(byId(t.linkId||t.sourceId))+' · 第 '+t.index+' 回'}:null;
        const tf=t=>t?{index:t.index,label:'自建主变 T'+t.index}:null;
        rows[side]={circuit:wire(rep.circuit),transformer:tf(rep.transformer),capacityMW:p.capacityMW,servedMW:p.servedMW,
          circuitOn:Boolean(rep.circuit)&&!(fault?.kind==='circuit'&&rep.circuit.linkId===fault.sourceId&&rep.circuit.index===fault.index),
          transformerOn:Boolean(rep.transformer)&&!(fault?.kind==='transformer'&&rep.transformer.index===fault.index),
          activeCircuit:wire(p.firstCircuit),activeTransformer:tf(p.firstTransformer)};
      }
      return {projectId:ctx.projectId,siteLabel:ctx.siteLabel,groups:model.sources,station:model.station,routes:rows,selected:target(),lane};
    }
    function syncScene(){
      if(!scene)scene=window.GridPlanScene.mount($('[data-gpl-scene]'),{onSelect:selectScene});
      scene.update(sceneData());
    }
    function selectScene(t){
      if(!t||!routes.includes(t.lane)||!['circuit','transformer','room'].includes(t.kind))return;
      const rep=representatives[t.lane];
      if(t.kind==='circuit'){
        const s=byId(t.linkId||t.sourceId),i=Number(t.index);
        if(!s||!Number.isInteger(i)||i<1||i>s.circuits||engine.circuitPath(s,i)!==t.lane)return;
        rep.circuit={linkId:s.id,index:i};
      }else if(t.kind==='transformer'){
        const i=Number(t.index);
        if(!Number.isInteger(i)||i<1||i>model.station.units||engine.transformerPath(i)!==t.lane)return;
        rep.transformer={index:i};
      }
      lane=t.lane;rep.kind=t.kind;renderSelection();syncScene();
    }
    function renderSelection(){
      const rep=representatives[lane],t=target(),isLine=t.kind==='circuit',isXf=t.kind==='transformer';
      root.querySelectorAll('[data-gpl-lane]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gplLane===lane)));
      kind.querySelector('[value=circuit]').disabled=!rep.circuit;kind.querySelector('[value=transformer]').disabled=!rep.transformer;kind.value=t.kind;
      $('[data-gpl-source-field]').hidden=!isLine;$('[data-gpl-index-field]').hidden=t.kind==='room';
      if(isLine){
        const options=model.sources.filter(s=>eligible(s,lane)).map(s=>new Option(fallbackName(s),s.id));source.replaceChildren(...options);source.value=t.linkId;
        const s=byId(t.linkId),range=scope(s,lane);index.min=String(range.min);index.max=String(range.min+range.count-1);index.step='1';
        $('[data-gpl-index-title]').textContent='回路编号';
        $('[data-gpl-selection]').textContent=fallbackName(s)+' · 第 '+t.index+' 回接入机房 '+lane+' 路。'+(Number.isFinite(s.distanceKm)?'距场址 '+fmt(s.distanceKm)+' km（直线）。':'');
      }else if(isXf){
        index.min=lane==='A'?'1':'2';index.max=String(Number(index.min)+2*(xfCount(lane)-1));index.step='2';
        $('[data-gpl-index-title]').textContent='主变台号';
        $('[data-gpl-selection]').textContent='自建主变 T'+t.index+' 接入 '+lane+' 路，额定 '+fmt(model.station.unitMVA)+' MVA，按所设功率因数折算 '+fmt(model.station.unitMVA*settings.powerFactor)+' MW。';
      }else $('[data-gpl-selection]').textContent='机房 '+lane+' 路末端可用容量 '+fmt(model.paths[lane].terminalMW)+' MW。可选择上游回路或自建主变进行停运试验。';
      if(t.kind!=='room'){index.value=String(t.index);index.setCustomValidity('');}
      const off=outageTarget(),tripped=Boolean(off)&&same(off,fault),trip=$('[data-gpl-trip]');
      trip.disabled=!off||tripped;trip.textContent=tripped?'所选设备已停运':fault?'改为停运所选设备':'停运所选设备';
      $('[data-gpl-restore]').disabled=!fault;
    }
    function renderResults(){
      setMW('[data-gpl-load]',model.loadMW);setMW('[data-gpl-available]',model.capacityMW);setMW('[data-gpl-served]',model.servedMW);setMW('[data-gpl-shortfall]',model.shortfallMW);
      const current=$('[data-gpl-active]');current.textContent=faultLabel(fault);
      const impact=$('[data-gpl-impact]');impact.hidden=!fault;
      const deliveries=routes.filter(side=>model.paths[side].servedMW>0).map(side=>side+' 路供 '+fmt(model.paths[side].servedMW)+' MW');
      impact.textContent=fault?(deliveries.join('，')||'两路均未供电')+'，缺口 '+fmt(model.shortfallMW)+' MW。':'';
      $('[data-gpl-condition]').textContent=fault?'单项停运':'正常供电';
      const verdict=$('[data-gpl-verdict]');verdict.dataset.gplVerdict=model.verdict.code;
      $('[data-gpl-conclusion]').textContent=model.verdict.title;$('[data-gpl-reason]').textContent=model.verdict.detail;
      $('.gpl-metrics').classList.toggle('gpl-deficit',model.shortfallMW>0);
      const box=$('[data-gpl-paths]');box.replaceChildren();
      for(const side of routes){
        const p=model.paths[side],r=el('div',null,'gpl-path');r.dataset.gplPath=side;r.dataset.gplPower=p.servedMW>0?'on':'off';
        const head=el('div',null,'gpl-path-head');head.append(el('strong','机房 '+side+' 路'),el('span',p.servedMW>0?'正在供电':'当前未供电'));
        const stats=el('p');stats.append('可带 ',el('b',fmt(p.capacityMW)+' MW'),' · 承担 ',el('b',fmt(p.servedMW)+' MW'));
        const sections=el('small','进线 '+p.liveCircuits+'/'+p.circuits+' 回 · '+fmt(p.lineMW)+' MW ｜ 主变 '+p.liveTransformers+'/'+p.transformers+' 台 · '+fmt(p.transformerMW)+' MW ｜ 末端 '+fmt(p.terminalMW)+' MW');
        r.append(head,stats,sections);box.append(r);
      }
      const eligible=routes.filter(side=>model.paths[side].capacityMW>=model.loadMW*(1-8*Number.EPSILON));
      const current2=$('[data-gpl-continuity]');current2.dataset.bothN=String(model.currentHasNOnBoth);
      current2.textContent=model.currentHasNOnBoth?'当前 A、B 两路各自仍可带满 N，路径独立性见完整方案判断。':eligible.length===1?'当前仅 '+eligible[0]+' 路具备单独带满 N 的容量。':'当前两路均无法单独带满 N。';
    }
    function writeInputs(){
      for(const [key] of fields){const input=form.elements.namedItem(key);input.value=String(settings[key]);input.setCustomValidity('');}
      form.elements.namedItem('assumeIndependent').checked=Boolean(settings.assumeIndependent);
    }
    function renderSources(){
      sourceList.replaceChildren();
      if(!$('.gpl-sources').open)return;
      const fragment=document.createDocumentFragment();
      for(const s of model.sources){
        const item=el('li');
        const voltage=s.voltageStatus==='listed'?'资料列有拟接电压，间隔及容量待核':s.voltageStatus==='unlisted'?'现有资料未列拟接电压，接入条件待核':'拟接电压侧、间隔和容量待核';
        item.append(el('strong',fallbackName(s)),el('span','A 路 '+s.aCircuits+' 回 · B 路 '+s.bCircuits+' 回'+(Number.isFinite(s.distanceKm)?' · '+fmt(s.distanceKm)+' km':'')+' · '+voltage));
        fragment.append(item);
      }
      sourceList.append(fragment);
    }
    function calculate(){
      model=engine.evaluate(ctx,settings,fault);
      renderResults();renderSelection();syncScene();
    }
    function apply(next){
      settings=next;calculate();writeInputs();
      if(!demo)onSave?.({...next});$('[data-gpl-saved]').textContent=demo?'已应用于本次示例':onSave?'已应用到本项目':'已应用';
    }
    function renderContext(next){
      if(dead)return;
      const key=JSON.stringify([next.projectId,next.siteLabel,next.loadMW,next.station,next.links]);
      const incoming={...engine.defaults(next),...(next.assumptions||{})};
      if(ctx&&baseKey===key&&same(settings,incoming))return;
      const changed=baseKey!==key;ctx=next;baseKey=key;settings=incoming;
      $('[data-gpl-site]').textContent=ctx.siteLabel||'当前项目场址';
      const has=Boolean(ctx.links?.length&&ctx.station);
      $('[data-gpl-preview]').hidden=!demo;root.dataset.gplState=has?'ready':'empty';$('[data-gpl-empty]').hidden=has;$('[data-gpl-full]').hidden=!has;
      if(changed){fault=null;lane='A';representatives={};$('[data-gpl-saved]').textContent='';}
      if(!has){
        scene?.destroy();scene=null;model=null;$('[data-gpl-spec]').textContent=ctx.station?fmt(ctx.station.highKV)+'/'+fmt(ctx.station.lowKV)+' kV 自建站':'尚待配置外电接入';return;
      }
      model=engine.evaluate(ctx,settings,fault);
      if(changed){for(const side of routes)representatives[side]=chooseFirst(side);}
      const s=model.station,total=model.sources.reduce((sum,row)=>sum+row.circuits,0);
      $('[data-gpl-spec]').textContent=model.sources.length+' 座公网站 · '+total+' 回拟建线路 · 自建 '+fmt(s.highKV)+'/'+fmt(s.lowKV)+' kV 站 · '+s.units+' 台 × '+fmt(s.unitMVA)+' MVA';
      renderResults();renderSelection();writeInputs();renderSources();syncScene();
    }
    function update(next={}){
      if(project?.projectId!==next.projectId||next.links?.length)demo='';
      project=next;
      if(!demo)renderContext(project);
    }
    function startExample(type){
      demo=type;
      const shared=type==='shared';
      const links=shared?[{id:'sample-source',name:'示例公网站',circuits:2}]:
        [{id:'sample-source-a',name:'示例甲站',circuits:1},{id:'sample-source-b',name:'示例乙站',circuits:1}];
      renderContext({projectId:'sample/'+type,siteLabel:shared?'同站两回 · 临时示例':'两站各一回 · 临时示例',links,
        loadMW:40,station:{highKV:110,lowKV:10,units:2,unitMVA:63}});
    }
    for(const b of root.querySelectorAll('[data-gpl-demo]'))b.onclick=()=>startExample(b.dataset.gplDemo);
    $('[data-gpl-exit]').onclick=()=>{demo='';renderContext(project);};
    $('[data-gpl-edit]').onclick=$('[data-gpl-add]').onclick=()=>onEdit?.();
    for(const btn of root.querySelectorAll('[data-gpl-lane]'))btn.onclick=()=>{
      lane=btn.dataset.gplLane;scene?.pause();renderSelection();syncScene();
    };
    kind.onchange=()=>{representatives[lane].kind=kind.value;scene?.pause();renderSelection();syncScene();};
    source.onchange=()=>{const s=byId(source.value);if(s)selectScene({kind:'circuit',linkId:s.id,index:scope(s,lane).min,lane});scene?.pause();};
    index.onchange=()=>{
      if(!index.reportValidity())return;
      scene?.pause();selectScene({...target(),index:index.valueAsNumber});
    };
    $('[data-gpl-trip]').onclick=()=>{
      if(target().kind!=='room'&&!index.reportValidity())return;
      const next=outageTarget();if(!next)return;fault=next;scene?.pause();calculate();
    };
    $('[data-gpl-restore]').onclick=()=>{fault=null;scene?.pause();calculate();};
    form.onsubmit=e=>{
      e.preventDefault();if(!form.reportValidity())return;
      const next={...settings};for(const [k] of fields)next[k]=form.elements.namedItem(k).valueAsNumber;
      next.assumeIndependent=form.elements.namedItem('assumeIndependent').checked;apply(next);
    };
    $('[data-gpl-default]').onclick=()=>apply(engine.defaults(ctx));
    $('.gpl-sources').addEventListener('toggle',()=>{if(model)renderSources();});
    return {update,destroy(){dead=true;scene?.destroy();scene=null;root.remove();}};
  }
  window.GridPlanLesson=Object.freeze({mount});
})();
