/* A teaching model. Geographic station records supply the caption, never the circuit topology. */
(() => {
  'use strict';
  const NS='http://www.w3.org/2000/svg';
  const format=n=>Number(n.toFixed(3)).toLocaleString('zh-CN',{maximumFractionDigits:3});
  const num=n=>typeof n==='number'&&Number.isFinite(n);
  const parts={
    line750:['750 kV 输电回路','一次 · 线路','一回是能构成一个三相交流输电回路的一组线路。每相可使用多根分裂导线，每一根都只承担本相的一部分电流。'],
    bus750:['750 kV 母线','一次 · 汇集与分配','母线把本电压等级的线路和主变连接起来。接上同一段母线的各个间隔处在同一个电压等级。'],
    transformer:['750/330 kV 主变压器','一次 · 变换电压','交流电在绕组和铁芯中产生交变磁通，绕组匝数比决定两侧电压比。750 和 330 标示两侧额定电压。功率既可由高压侧流往低压侧，也可从低压侧送往高压侧。部分主变另有第三电压侧，以设备铭牌为准。'],
    bus330:['330 kV 母线','一次 · 汇集与分配','主变的 330 kV 侧通过对应配电装置接入母线。由这一侧引出的输电回路按 330 kV 建设；另一侧 750 kV 回路仍工作在 750 kV。'],
    region:['区域电网','功率交换','区域发电与用电随时变化。区域发电大于本地负荷时，富余功率可以送入上一级电网，同时本地数据中心仍从区域网取电。'],
    line330:['330 kV 线路间隔','一次 · 一回线路的站端','这组设备把某一回线路接入站内母线。站内称“出线”通常描述线路从本站引出；运行中有功潮流还取决于电网状态。'],
    regional:['公共区域降压站','接入示例 · 公网侧','区域站把 330 kV 降到 110 kV。数据中心若接在它的 110 kV 侧，连接场址的线路和自建站进线均为 110 kV。'],
    intake:['数据中心自建站','接入示例 · 用户侧','接入电压是产权或供用电分界处约定的电压。自建站主变继续降压，再由园区配电系统分到机房。'],
    hall:['园区配电与机房','接入示例 · 负荷侧','中压电进入园区配电后还要经过末端变换。例如常规交流架构可以从 10 kV 经配电变压器降至 0.4 kV，再经 UPS、配电柜和机柜 PDU 供给设备。'],
    breaker:['断路器','一次 · 通断','能在额定开断能力内切断负荷电流或故障电流。保护装置判定需要切除故障时会向相应断路器发出跳闸信号。'],
    isolator:['隔离开关','一次 · 隔离','用于建立绝缘隔离边界，便于检修。常规隔离开关的开断能力与断路器不同。'],
    ct:['电流互感器 CT','一次与二次的测量接口','一次端感受线路电流，二次侧按比例向计量、测量或保护回路提供信号。图中 CT 位于线路电流通路。'],
    vt:['电压互感器 VT','一次与二次的测量接口','一次端并接到被测电压上，向计量、保护等提供缩小的电压信号。它用来测量，主变负责输送大功率。'],
    arrester:['避雷器','一次 · 过电压保护','并接在线路与地之间。当出现过电压时限制电压，帮助保护设备绝缘。'],
    secondary:['继电保护与测控','二次 · 感知、判断与控制','CT、VT 提供量测，保护装置按配置判断异常，必要时驱动断路器跳闸。测控装置还采集位置、告警与遥测；站用直流及电池为保护和跳闸回路提供工作电源。']
  };
  function capacity(load,a,b,layout='independent',fault='normal'){
    if(![load,a,b].every(num)||load<=0||a<0||b<0)throw new RangeError('请输入正的负荷和非负的路径容量。');
    const common=layout==='common',sharedOff=common&&fault==='shared';
    const aOn=fault!=='a'&&!sharedOff,bOn=fault!=='b'&&!sharedOff;
    const aCap=aOn?a:0,bCap=bOn?b:0,delivered=Math.min(load,aCap+bCap);
    const aLoad=aCap+bCap>0?delivered*aCap/(aCap+bCap):0;
    return {meets:!common&&a>=load&&b>=load,delivered,shortfall:Math.max(0,load-delivered),aOn,bOn,aLoad,bLoad:delivered-aLoad};
  }
  const paths={
    regional:{nodes:['line330','regional','intake','hall'],labels:['330 kV 公网','区域站','自建站','园区配电'],levels:['330 kV','110 kV','10 kV'],intake:'110/10 kV',text:'区域站把 330 kV 降至 110 kV，场外线路以 110 kV 接入数据中心。自建站再降至 10 kV。'},
    direct:{nodes:['line330','intake','hall'],labels:['330 kV 公网','自建站','园区配电'],levels:['330 kV','35 kV'],intake:'330/35 kV',text:'示例采用 330 kV 受电，场外线路直接接入自建 330/35 kV 站。35 kV 是站内主变的低压侧，机房还需后续降压或变换。'}
  };
  const node=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
  function vec(tag,attrs={},text=''){
    const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
    if(text)n.textContent=text;return n;
  }
  function button(key,value,text){const b=node('button',text);b.type='button';b.dataset[key]=value;return b;}
  function toggle(title,key,entries,current){
    const bar=node('div','','gs-toggle');bar.setAttribute('role','group');bar.setAttribute('aria-label',title);
    for(const [value,text] of entries){
      const b=button(key,value,text);b.setAttribute('aria-pressed',String(value===current));bar.append(b);
    }
    return bar;
  }
  const svg=(w,h,label)=>vec('svg',{viewBox:'0 0 '+w+' '+h,role:'group','aria-label':label,class:'gs-svg',preserveAspectRatio:'xMidYMid meet'});
  const stroke=(g,d,cls='gs-ink')=>g.appendChild(vec('path',{d,class:cls,fill:'none'}));
  const txt=(g,x,y,text,cls='gs-label')=>g.appendChild(vec('text',{x,y,class:cls,'text-anchor':'middle'},text));
  const ring=(g,x,y,r)=>g.appendChild(vec('circle',{cx:x,cy:y,r,class:'gs-line-shape',fill:'none'}));
  function shape(g,key){
    if(['transformer','regional','intake'].includes(key)){ring(g,-6,0,11);ring(g,6,0,11);}
    else if(key==='breaker'){g.append(vec('rect',{x:-8,y:-8,width:16,height:16,class:'gs-line-shape'}));}
    else if(key==='isolator'){stroke(g,'M-18 0H-8L8 0H18');ring(g,-8,0,2);ring(g,8,0,2);}
    else if(key==='ct'){ring(g,-3,0,6);ring(g,3,0,6);stroke(g,'M-17 0H17');}
    else if(key==='vt'){ring(g,0,-5,7);ring(g,0,5,7);}
    else if(key==='arrester'){g.append(vec('rect',{x:-5,y:-9,width:10,height:16,class:'gs-line-shape'}));stroke(g,'M-3 5L3 -6M0 8V12M-8 12H8M-5 15H5');}
    else if(key==='bus750'||key==='bus330')stroke(g,'M0 -16V16 M-13 -8H0 M0 8H13','gs-bus-ink');
    else if(key==='line750'||key==='line330')stroke(g,'M-12 14L0 -15L12 14 M-9 14H9 M-11 -4H11 M-8 -10H8 M-5 1H5 M-6 5L6 11 M6 5L-6 11');
    else if(key==='secondary'){g.append(vec('rect',{x:-13,y:-11,width:26,height:22,rx:2,class:'gs-line-shape'}));stroke(g,'M-9 2H-5L-2 -4L1 4L4 0H9');}
    else if(key==='region'){stroke(g,'M-13 11H13 M-9 9L-5 -5L-1 9 M-3 9L4 -12L11 9 M-8 -3H-2 M0 -7H8');}
    else stroke(g,'M-13 12V-12H13V12Z M-9 -6H9 M-9 0H9 M-9 6H9');
  }
  function stationNode(g,key,label,x,y,selected,role='primary'){
    const item=vec('g',{transform:'translate('+x+' '+y+')','data-gs-part':key,class:'gs-part gs-'+role,role:'button',tabindex:'0','aria-label':parts[key][0],'aria-pressed':String(selected===key)});
    item.append(vec('rect',{x:-28,y:-21,width:56,height:42,rx:5,class:'gs-shell'}));shape(item,key);
    txt(item,0,38,label);g.append(item);
  }
  function conductor(g,points,{signal=false,reverse=false,animated=true}={}){
    const d=points.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ');
    stroke(g,d,signal?'gs-signal':'gs-conductor');
    if(animated){const p=stroke(g,d,signal?'gs-signal-trace':'gs-trace');if(reverse)p.classList.add('gs-reverse');}
  }
  function arrow(g,x,y,dx,dy,reverse=false){
    const ang=Math.atan2(dy,dx)*180/Math.PI+(reverse?180:0);
    g.append(vec('path',{d:'M-3 -3.5L3 0L-3 3.5',transform:'translate('+x+' '+y+') rotate('+ang+')',class:'gs-arrow',fill:'none'}));
  }
  function chain(keys,labels,levels,selected,narrow,reverse=false){
    const rowCount=narrow?Math.ceil(keys.length/2):1;
    const w=narrow?340:730,h=rowCount*90+6;
    const out=svg(w,h,labels.join('，'));
    const pts=keys.map((_,i)=>{
      if(!narrow)return [50+i*(w-100)/(keys.length-1),37];
      const row=Math.floor(i/2),col=row%2===0?i%2:1-i%2;
      return [col?252:82,36+row*90];
    });
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],word=levels[i-1]||'';
      if(a[1]===b[1]){
        conductor(out,[a,b],{reverse});const x=(a[0]+b[0])/2;
        arrow(out,x,a[1],b[0]-a[0],0,reverse);txt(out,x,a[1]-8,word,'gs-level');
      }else{
        const side=a[0]>w/2?1:-1,via=a[0]+side*70;
        conductor(out,[a,[via,a[1]],[via,b[1]],b],{reverse});
        arrow(out,via,(a[1]+b[1])/2,0,1,reverse);
        if(word)txt(out,via-side*28,(a[1]+b[1])/2+14,word,'gs-level');
      }
    }
    keys.forEach((k,i)=>stationNode(out,k,labels[i],...pts[i],selected));return out;
  }
  function bayDrawing(selected,narrow){
    const w=narrow?350:740,height=narrow?305:277,g=svg(w,height,'750 kV 线路间隔的一次电流通路和二次信号');
    const y=49,bus=25,line=w-37,xs=narrow?[69,141,213]:[127,251,376];
    conductor(g,[[bus,y],[line,y]],{animated:false});stroke(g,'M'+bus+' '+(y-19)+'V'+(y+18),'gs-bus-ink');
    [ ['isolator','隔离开关'],['breaker','断路器'],['ct','CT'] ].forEach(([k,t],i)=>stationNode(g,k,t,xs[i],y,selected));
    const nodeX=narrow?247:489,arX=narrow?316:593,relayX=narrow?119:240,relayY=height-63;
    const endY=narrow?147:126;
    for(const [key,x,label] of [['vt',nodeX,'VT'],['arrester',arX,'避雷器']]){
      conductor(g,[[x,y],[x,endY]],{animated:false});g.append(vec('circle',{cx:x,cy:y,r:3,fill:'#92b9c8'}));
      const yy=key==='vt'?endY:endY+(narrow?17:0);
      if(yy>endY)conductor(g,[[x,endY],[x,yy]],{animated:false});
      stationNode(g,key,label,x,yy,selected);
    }
    txt(g,line-1,y-18,'线路','gs-level');txt(g,bus+4,y+61,'母线','gs-level');
    const signal=(pts)=>conductor(g,pts,{signal:true});
    signal([[xs[2]+21,y+21],[xs[2]+21,relayY-32],[relayX+15,relayY-32],[relayX+15,relayY-17]]);
    signal([[nodeX-27,endY],[nodeX-35,endY],[nodeX-35,relayY],[relayX+28,relayY]]);
    signal([[relayX-15,relayY-21],[xs[1]-26,relayY-54],[xs[1]-26,y+22]]);
    arrow(g,xs[1]-26,y+70,0,-1);
    stationNode(g,'secondary','保护与测控',relayX,relayY,selected,'secondary');
    return g;
  }
  function redundancyDrawing(result,common,narrow){
    const w=narrow?360:730,h=169,g=svg(w,h,'两条供电路径，显示各路承担的负荷'),left=70,right=w-70;
    for(const [n,y,on,mw] of [['A',44,result.aOn,result.aLoad],['B',123,result.bOn,result.bLoad]]){
      const line=vec('g',{class:on?'gs-live':'gs-off'});g.append(line);
      conductor(line,[[left,y],[right-27,y],[right-27,n==='A'?64:102],[right,n==='A'?64:102]],{animated:mw>0});
      txt(line,left-35,y+5,n+' 路','gs-path-name');txt(line,(left+right)/2,y-10,on?format(mw)+' MW':'已停运','gs-level');
    }
    const ends=vec('g');g.append(ends);
    if(common){
      conductor(ends,[[left+14,44],[left+14,123]],{animated:false});
      txt(ends,left+13,88,'共用上游','gs-level');
    }
    ends.append(vec('rect',{x:right,y:48,width:55,height:70,rx:4,class:'gs-load-shell'}));
    txt(ends,right+28,72,'输入 A','gs-level');txt(ends,right+28,106,'输入 B','gs-level');
    txt(ends,right+28,91,'负荷','gs-path-name');
    return g;
  }
  parts.projectSource=['拟接入的公网站电压侧','当前项目 · 接入设想','线路电压等级要与公网站实际可用的接入电压侧及数据中心受电侧相匹配。地图记录通常不足以确认可用间隔和接入容量。'];
  function projectPath(spec){
    if(!spec||!num(spec.highKV)||!num(spec.lowKV)||spec.highKV<=spec.lowKV||spec.lowKV<=0)return null;
    const hi=format(spec.highKV),lo=format(spec.lowKV);
    return {nodes:['projectSource','intake','hall'],labels:['拟接入公网站','自建站','园区配电'],levels:[hi+' kV',lo+' kV'],intake:hi+'/'+lo+' kV',
      text:'当前项目拟在 '+hi+' kV 受电，自建站将其变至 '+lo+' kV。公共站能否提供该电压侧、接入间隔与容量，需由供电方确认。'};
  }
  const yardKeys=new Set(['line750','bus750','breaker','isolator','ct','vt','arrester','transformer','bus330','line330','secondary']);
  const bayKeys=new Set(['breaker','isolator','ct','vt','arrester','secondary']);
  const sources=[
    ['生态环境部 · 750 kV 与 330 kV 出线回数的工程用语','https://www.mee.gov.cn/gkml/sthjbgw/spwj1/201408/t20140804_287403.htm'],
    ['国家能源局西北监管局 · 电压侧与新能源送出','https://xbj.nea.gov.cn/dtyw/hyxx/202409/t20240920_269809.html'],
    ['美国能源信息署 · 变压与输配电','https://www.eia.gov/energyexplained/electricity/delivery-to-consumers.php'],
    ['施耐德电气 · UPS 供电系统配置（WP47）','https://download.se.com/files?p_Doc_Ref=SPD_WP47_EN']
  ];
  function mount(host,options={}){
    let context={},tab=options.initialTab==='plan'?'plan':'flow',path='regional',direction='down',part='transformer',layout='independent',fault='normal';
    let loadMW=40,capA=40,capB=40,yard=null,destroyed=false,narrow=false;
    let planContext=null,lesson=null;
    const planHost=node('section','','gs-plan-view');
    const root=node('section','','gs-school');root.setAttribute('aria-label','变电站原理教学');
    const header=node('header','','gs-header'),heading=node('div');heading.append(node('h3','变电站是怎样供电的'),node('p','750 / 330 kV 教学模型 · 交流输电与数据中心接入'));
    header.append(heading);
    if(options.onClose)header.append(button('gsAction','close','返回区域电网'));
    const caption=node('p','','gs-caption'),tabs=node('div','','gs-tabs');
    tabs.setAttribute('aria-label','教学主题');tabs.setAttribute('role','group');
    for(const [k,name] of [['flow','电压与接入'],['bay','间隔与一二次'],['redundancy','双路与 2N'],['plan','我的场址接入']])tabs.append(button('gsTab',k,name));
    const main=node('section','','gs-main'),diagram=node('div','','gs-diagrams'),detail=node('div','','gs-detail'),yardBox=node('section','','gs-yardbox');
    detail.setAttribute('aria-live','polite');detail.setAttribute('aria-atomic','true');
    const yardHost=node('div');yardHost.dataset.schoolYard='';yardBox.append(yardHost);
    const references=node('details','','gs-references');references.append(node('summary','教学依据与范围'));
    references.append(node('p','图中设备配置、潮流方向及 A/B 路径均为教学设定。实际变电站主接线、设备台数和用户接入方案以批准图纸为准。'));
    for(const [s,href] of sources){const a=node('a',s);a.href=href;a.target='_blank';a.rel='noopener';references.append(a);}
    main.append(diagram,detail);root.append(header,caption,tabs,main,yardBox,planHost,references);
    host.append(root);
    function picked(k,fromYard=false){
      if(!parts[k])return;
      if(fromYard)tab=bayKeys.has(k)?'bay':'flow';
      part=k;render();
      if(!fromYard&&yardKeys.has(k))yard?.select(k);
    }
    function ensureYard(){
      if(yard||!window.GridSchoolYard||tab==='redundancy')return;
      yard=window.GridSchoolYard.mount(yardHost,{onSelect:k=>picked(k,true)});
      if(yardKeys.has(part))yard?.select(part);
      yard?.setDirection(direction==='up'?'reverse':'forward');
    }
    function chooseProject(){return path==='project'?projectPath(context.projectStation):paths[path];}
    function showFlow(){
      const p=chooseProject()||paths.regional;
      diagram.append(node('h4','公共变电站的两个电压侧'),toggle('教学潮流方向','gsDirection',[['down','向 330 kV 侧供电'],['up','向 750 kV 侧送电']],direction));
      diagram.append(chain(['line750','bus750','transformer','bus330','region'],['750 kV 线路','750 kV 母线','750/330 kV 主变','330 kV 母线','区域电网'],['750 kV','750 kV','330 kV','330 kV'],part,narrow,direction==='up'));
      diagram.append(node('p',direction==='down'?'箭头表示有功功率从 750 kV 网送到 330 kV 区域网。两侧 kV 表示三相系统的标称线间电压，MW 表示输送的有功功率。在功率因数为 1、忽略损耗的示例中，输送 100 MW 时，750 kV 侧约 77 A，330 kV 侧约 175 A。':'箭头改为从区域网经主变送往 750 kV 网。例如区域发电有富余时可能出现这种潮流。两侧的电压等级保持原值。','gs-explain'));
      const choices=[['regional','经 110 kV 区域站'],['direct','园区直接受 330 kV']];
      if(projectPath(context.projectStation))choices.push(['project','按自建站规格']);
      diagram.append(node('h4','数据中心在哪一级受电'),toggle('接入示例','gsPath',choices,path));
      diagram.append(chain(p.nodes,p.labels,p.levels,part,narrow),node('p',p.text,'gs-explain'));
    }
    function showBay(){
      diagram.append(node('h4','沿一回 750 kV 线路辨认间隔'));
      diagram.append(node('p','三维图展开了 750 kV 侧的一回线路；330 kV 侧也有自己的线路间隔。“回”数线路，“间隔”数站内的功能单元。按这个简化接线，一回线路在本站有一个线路间隔，线路另一端也有接线设备。站里还可以有主变间隔、母联间隔。','gs-explain'));
      const legend=node('div','','gs-legend');legend.append(node('span','一次电能通路','gs-primary-key'),node('span','二次量测与控制','gs-secondary-key'));
      diagram.append(legend,bayDrawing(part,narrow));
      diagram.append(node('p','以单母线线路间隔作例，每条实线代表三相。CT 串入一次通路，VT 与避雷器接在支路。并联电抗器或电容器还可用于无功与电压调节。实际站也可采用双母线、一个半断路器等接线，回数、间隔数与断路器台数须分别统计。','gs-explain'));
      const definitions=node('div','','gs-pair');
      const a=node('div'),b=node('div');
      a.append(node('strong','一次系统输送电能'),node('p','线路、母线、主变和开关设备组成主电路。GIS 是气体绝缘金属封闭开关设备，可将部分一次设备装在金属外壳里。'));
      b.append(node('strong','二次系统测量、保护与控制'),node('p','CT / VT 提供测量信号，保护与测控装置作出判断并发信号。主变的“一次侧、二次侧”指绕组两侧，两侧都属于输送主电能的一次系统。'));
      definitions.append(a,b);diagram.append(definitions);
    }
    function renderDetail(){
      detail.replaceChildren();detail.hidden=tab==='redundancy';if(detail.hidden)return;
      const [name,family,text]=parts[part];
      const title=node('div','','gs-summary-title');title.append(node('span',family),node('strong',name));detail.append(title,node('p',text));
      if(part==='intake'){const p=chooseProject()||paths.regional;detail.append(node('p','所选示例的自建站高低压等级为 '+p.intake+'。'));}
      if(yard&&yardKeys.has(part)||options.onFocus3D&&yardKeys.has(part))detail.append(button('gsAction','focus','在三维模型中查看'));
    }
    function showRedundancy(){
      const result=capacity(loadMW,capA,capB,layout,fault);
      diagram.append(node('h4','一条路径退出后，另一条能否带全负荷'),node('p','此例从 A/B 供电输入到双电源 IT 负荷，N 表示这一边界内需要连续供电的有功负荷。初始负荷为 40 MW 教学示例。输入各路经过主变、配电、UPS 等环节后能实际承担的持续容量。','gs-explain'));
      const form=node('form','','gs-inputs');form.dataset.gsSizing='';
      for(const [key,label,val,min] of [['load','所需负荷 N（MW）',loadMW,0.001],['a','A 路容量（MW）',capA,0],['b','B 路容量（MW）',capB,0]]){
        const field=node('label',label),e=node('input');e.name=key;e.type='number';e.step='any';e.min=String(min);e.max='1000000000';e.required=true;e.value=String(val);field.append(e);form.append(field);
      }
      const submit=node('button','计算');submit.type='submit';form.append(submit);
      diagram.append(form,toggle('供电路径关系','gsLayout',[['independent','两路独立'],['common','两路共用上游']],layout));
      const faults=[['normal','正常供电'],['a','A 路停运'],['b','B 路停运']];if(layout==='common')faults.push(['shared','共用节点停运']);
      diagram.append(toggle('模拟运行工况','gsFault',faults,fault),redundancyDrawing(result,layout==='common',narrow));
      const verdict=node('div','','gs-verdict');verdict.dataset.gsResult=String(result.meets);verdict.dataset.delivered=String(result.delivered);verdict.dataset.shortfall=String(result.shortfall);verdict.setAttribute('aria-live','polite');
      const why=layout==='common'?'两路存在共同供电节点，该节点退出会同时失去两路。':capA<loadMW||capB<loadMW?'至少一路的持续容量低于 N；单独承担负荷时会出现缺口。':'模型假设两条供电链路独立，且每一路的持续容量都达到 N。';
      verdict.append(node('strong',result.meets?'本边界满足 2N 教学判据':'本边界未满足 2N 教学判据'),node('p',why+' 此工况可供 '+format(result.delivered)+' MW，缺口 '+format(result.shortfall)+' MW。'));diagram.append(verdict);
      diagram.append(node('p','正常工况按两路容量比例分担，停运后按剩余容量理想转供。两回出线可能共用母线或上游电源；线路数量本身不能判定 2N。单台主变铭牌为 63 MVA、功率因数为 0.95 时，有功换算为 59.85 MW，整条路径还受其他设备容量及降额条件限制。','gs-explain'));
    }
    function render(){
      if(destroyed)return;
      for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.gsTab===tab));
      caption.textContent=context.stationLabel?'所选站点 · '+context.stationLabel+(context.voltage?' · '+(context.stationSource||'公开地图')+' '+context.voltage:'')+'。下图采用通用示例。':'下图采用 750/330 kV 通用示例。';
      root.classList.toggle('gs-redundancy-view',tab==='redundancy');
      diagram.replaceChildren();
      const planned=tab==='plan';
      main.hidden=planned;planHost.hidden=!planned;caption.hidden=planned;
      root.classList.toggle('gs-project-view',planned);
      if(planned){
        yard?.destroy();yard=null;yardBox.hidden=true;
        if(planContext){
          if(!lesson)lesson=GridPlanLesson.mount(planHost,{onEdit:options.onEditPlan,onSave:options.onSavePlan,onCampus:options.onCampus});
          lesson.update(planContext);
        }
        return;
      }
      if(lesson){lesson.destroy();lesson=null;}
      if(tab==='flow')showFlow();else if(tab==='bay')showBay();else showRedundancy();
      yardBox.hidden=tab==='redundancy';ensureYard();renderDetail();
      if(yard&&!yardBox.hidden)yard.resize?.();
    }
    function onClick(event){
      const el=event.target.closest('[data-gs-tab],[data-gs-direction],[data-gs-part],[data-gs-path],[data-gs-layout],[data-gs-fault],[data-gs-action]');
      if(!el||!root.contains(el))return;
      const data=el.dataset;
      if(data.gsAction==='close'){options.onClose?.();return;}
      if(data.gsAction==='focus'){
        if(yard){yard.select(part);yardHost.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});}
        else options.onFocus3D?.(part);
        return;
      }
      if(data.gsPart){picked(data.gsPart);return;}
      if(data.gsTab){
        tab=data.gsTab;options.onTabChange?.(tab);
        if(tab==='bay'&&!bayKeys.has(part))part='breaker';
        if(tab==='flow'&&bayKeys.has(part))part='transformer';
      } else if(data.gsDirection){
        direction=data.gsDirection;yard?.setDirection(direction==='up'?'reverse':'forward');
      }else if(data.gsPath){path=data.gsPath;part='intake';}
      else if(data.gsLayout){layout=data.gsLayout;if(layout==='independent'&&fault==='shared')fault='normal';}
      else if(data.gsFault)fault=data.gsFault;
      render();
      if(data.gsTab&&yardKeys.has(part))yard?.select(part);
    }
    function onKey(event){if(['Enter',' '].includes(event.key)&&event.target.matches('g[data-gs-part]')){event.preventDefault();picked(event.target.dataset.gsPart);const next=Array.from(diagram.querySelectorAll('[data-gs-part]')).find(n=>n.dataset.gsPart===part);next?.focus();}}
    function onSubmit(event){
      const f=event.target;if(!f.matches('form[data-gs-sizing]'))return;
      event.preventDefault();if(!f.reportValidity())return;
      const v=k=>f.elements.namedItem(k).valueAsNumber;
      loadMW=v('load');capA=v('a');capB=v('b');render();diagram.querySelector('form button')?.focus();
    }
    root.addEventListener('click',onClick);root.addEventListener('keydown',onKey);root.addEventListener('submit',onSubmit);
    const measure=()=>{root.classList.toggle('gs-split',host.clientWidth>=850);const width=diagram.clientWidth||host.clientWidth;if(width&&narrow!==(width<530)){narrow=width<530;render();}};
    const ro=new ResizeObserver(measure);ro.observe(host);measure();render();
    function update(next={}){
      const label=String(next.stationLabel||''),voltage=String(next.voltage||''),spec=next.projectStation||null;
      const source=String(next.stationSource||'公开地图');
      planContext=next.plan||null;
      const signature=JSON.stringify([label,voltage,spec?.highKV,spec?.lowKV,source,planContext]);
      if(signature===context.signature)return;
      context={stationLabel:label,voltage,projectStation:spec,stationSource:source,signature};
      if(path==='project'&&!projectPath(spec))path='regional';
      render();
    }
    return {update,showPlan(open){
      const next=open?'plan':(tab==='plan'?'flow':tab);
      if(tab!==next){tab=next;render();}
    },destroy(){destroyed=true;ro.disconnect();lesson?.destroy();yard?.destroy();root.remove();}};
  }
  window.GridSchool=Object.freeze({mount,capacity});
})();
