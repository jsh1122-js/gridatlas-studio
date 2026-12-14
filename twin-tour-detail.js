/* A lesson may split a modeled run only at a vertex. Retain each physical edge
   exactly once, including internal transfers, on both forward and reverse tours. */
((root)=>{
  'use strict';
  const converters={
    ups:['UPS 输入','以双变换 UPS 的正常工况为例，低压交流送到整流器，直流环节再给逆变器供电。','逆变输出','逆变器输出交流电。上游短时失电时，储能可经直流环节支撑负荷。这里只画正常供电路径。'],
    sst:['中压接入','本方案由中压柜直接馈给 SST，跳过独立工频配变。','隔离变换','SST 内部用功率电子器件和高频变压器变换电压并隔离，输出接 800 V 直流母线。'],
    '800v':['交流进柜','先从工频配变取低压交流，沿桥架送至集中整流柜。','整流输出','整流模块将交流变为 800 V 直流。列端配电和机架输入需要配套的直流设备。'],
    hvdc:['交流进柜','配变输出经低压馈线接入集中式 HVDC 整流柜。','直流输出','整流模块建立直流母线，后续分配与用电设备要按项目的直流电压匹配。']
  };
  function explain(step){
    const reverse=!!step.reverseOf,parts=[];
    const key=step.reverseOf||step.key;
    const runs=reverse?[...step.segments].reverse().map(s=>({...s,points:[...s.points].reverse()})):step.segments;
    const add=(s,name,body,gain=1,overhead=false)=>{
      const segments=(Array.isArray(s)?s:[s]).filter(Boolean);
      const points=segments.flatMap(seg=>seg.points).filter((p,i,a)=>!i||p.some((v,j)=>Math.abs(a[i-1][j]-v)>1e-8));
      if(points.length<2)return;
      parts.push({key:step.key,medium:step.medium,scope:step.scope,title:name,text:body,gain,overhead,segments,points,point:points.at(-1)});
    };
    const slice=(s,a,b)=>({...s,points:s.points.slice(a,b==null?undefined:b+1)});
    const [a,b,c]=runs,p=a.points,last=p.length-1;
    const split=(at,first,second)=>{
      if(at<1||at>=last){add(a,...second);return;}
      add(slice(a,0,at),...first);add(slice(a,at),...second);
    };
    if(step.medium){
      const back=step.medium==='return';
      if(key.startsWith('cooling-unit-')){
        if(back){
          add(a,'机组区回水','沿一次侧回水管回到室外机组区。这里只跟随选中的代表支路。',.86);
          add(b,'排内分流','回水汇管连接同排机组。本次取通往起点机组的三通。');
          add(c,'回水口','沿短支管回到原机组，机组向室外排热。共享汇管里的水会混合，镜头追踪的是路径。',1.65);
        }else{
          add(a,'机组出水口','从所选冷却机组的出水口开始。降温后的设施水先沿短支管流到三通。',1.65);
          add(b,'排内汇管','同排机组的出水在汇管汇合。顺着这条管看，三通的位置决定水在哪里汇入。',1.12);
          add(c,'设施供水总管','水从排内汇管进入园区总管，下一处分支把一部分水送进目标机房。',.85);
        }
      }else if(step.scope==='rack'){
        if(key==='gpu'&&!back)split(last-3,
          ['冷板入口','从托盘供液集管分出这颗 GPU 的独立小支管，沿接头进入冷板。',1.02,true],
          ['冷板流道','热量从芯片经接触面传到金属冷板，流道内的液体吸热升温。冷却液与芯片隔开。',2.05,true]);
        else if(key==='gpu')split(3,['冷板出口','从冷板中部沿流道转向出口，带走芯片传来的热量。',2,true],
          ['回液支管','这根支管只接这一块冷板，离开板面后汇入托盘回液集管。',1.16,true]);
        else if(key==='server'&&b){
          add(a,'冷板回液','沿同一块冷板的另一半流道返回回液集管。供液和回液走不同的管道。',1.15,true);
          add(b,'回液快接','各冷板的回液汇合，经回液快接和软管回到柜侧。',1.12);
        }else if(key==='server'&&back)split(2,['回液快接','汇集后的回液穿过托盘上独立的回液快接。',1.6,true],['回液软管','软管把热流体带到机柜的回液歧管。',1.1]);
        else if(key==='server')split(4,['托盘软管','从柜侧分支接到选定的托盘，柔性管段连接柜体和托盘。',1.16],
          ['供液快接','沿快接进入托盘。供液集管为每块冷板各分出一条支路。',1.65,true]);
        else if(back)split(1,['回液汇合','不同托盘的回液沿竖向歧管汇合，上行到柜顶。',1.05],['柜顶回液口','通过独立回液接口离开机柜，下一段把热量送回 CDU。',1.32]);
        else split(last-1,['柜顶供液口','二次侧冷却液进入柜顶供液接口，转进竖向分配管。',1.22],['歧管分配','沿柜侧逐层分流，镜头在所选计算托盘的支路接头停下。',1.24]);
      }else if(c){
        if(back){
          add(a,'一次侧出口','设施水在换热设备内吸热，从回水口离开机房设备。',1.36);
          add(b,'机房回水支管','沿穿墙管走出机房。各机房的回水在三通处汇入园区回水总管。',.78);
          add(c,'回水总管','园区回水总管把携带热量的设施水送回机组区。',.65);
        }else{
          add(a,'设施水干管','沿园区干管走到本机房的三通，注意供水与回水各有独立的通道。',.7);
          add(b,'机房分支','水从三通分流，经过这间机房的支管与穿墙段。',.95);
          add(c,'一次侧入口',key==='air'?'较冷的设施水进入 CRAH 盘管，准备吸收回风的热量。':'设施水进入 CDU 一次侧。它在这里带走机柜回路送来的热量。',1.55);
        }
      }else if(a.run==='secondary-supply'){
        add(slice(a,0,2),'二次循环泵','二次侧冷却液经泵获得压差，克服管路、接头和冷板的阻力。',1.8);
        add(slice(a,2,last-1),'供液横管','沿机房管架上的供液横管前进，转到本柜的供液支路。',.95);
        add(slice(a,last-1),'机柜支管','支管下引到柜顶的供液接口。跟随此接口可以找到具体的托盘。',1.8);
      }else if(a.run==='secondary-return'){
        split(last-2,['回液横管','冷却液离开机柜回到二次侧回液管，携带 GPU 等设备释放的热量。',.95],
          ['回液过滤','回液经过过滤段再进入换热器。过滤帮助减少颗粒进入细小流道。',1.8]);
      }else if(key==='air')split(Math.floor(last/2),['回风换热','机房热空气掠过翅片，热量通过金属管壁传给盘管中的水。',1.6],['盘管回水','降温的空气回到机房。镜头继续沿盘管弯头追踪吸热升温的水。',1.6]);
      else if(a.kind==='transfer'){
        add(a,'热量跨板','热量由温度较高的二次侧回液传给一次侧的设施水。虚线跨过板片，两股液体各自循环。',2.1);
        add(b,'一次侧回水','一次侧吸热后升温，接下来沿回水口离开 CDU。',1.65);
      }else{
        add(a,'板片冷侧','一次侧较冷的设施水流过板片的一面，另一面是机柜回来的二次侧冷却液。',1.68);
        add(b,'切换到二次侧','虚线是视角跨过金属板片。接下来跟随已被冷却的二次侧液体，两侧液体不混合。',2);
      }
    }else if(key==='sub-incoming'){
      split(last-1,['架空引线','从一回进线中选取一相。绝缘子承担机械支撑，导线沿引线接向站内。',1.55],
        ['进线套管','套管将带电导体与外壳隔开。园区模型使用共用母线，A、B 实际独立性要看接入方案。',2.05]);
    }else if(key.startsWith('sub-transformer')){
      add(a,'高压母线','进线进入封闭母线，再从对应分支引出。母线把同一电压等级的多个间隔连接起来。',1.35);
      add(b,'高压套管','沿套管顶部的接线端子到达主变高压侧。这里的绝缘结构将引线与接地箱体隔开。',2.05);
      add(c,'绕组传能','一次绕组建立交变磁场，二次绕组感应出电压。虚线标出能量转换，具体绕组接法以设备资料为准。',2.26);
    }else if(key==='sub-switchgear'){
      add(slice(a,0,Math.min(3,last)),'二次侧引线','从主变二次侧套管引出。这里的二次侧仍传输电能，与监控、保护所说的二次系统含义不同。',2.1);
      add(slice(a,Math.min(3,last)),'下引与槽道','引线转为沿支架下行，进入与本台主变对应的进线通道。',1.48);
      add(b,'进线间隔','汇入站内母线前，电流先经过这一路的进线开关。柜内采用中心线示意。',2.15);
    }else if(key==='sub-feeder'){
      add(a,'母线分支','从进线间隔沿母线走向所选机房的出线间隔。一路馈线对应一个供电去向。',1.52);
      add(b,'馈线电缆','从出线间隔引出一组电缆，沿电缆通道接向机房馈线柜。',1.64);
      add(c,'出线端子','柜内路径连接到出线端子，这里接着下一段园区电缆。',2.26);
    }else if(key==='hall-entry'){
      add(a,'站外电缆','跟随本机房的一条代表馈线，电缆从自建站沿园区通道引出。',.87);
      add(b,'道路套管','过路段从地下穿过。高亮线表示套管内的同一条电缆。',1.16);
      add(c,'穿墙进线','电缆转向机房进线位置，在穿墙套管处衔接室内桥架。',1.2);
    }else if(key==='switchgear'){
      add(a,'室内桥架','进入机房的中压电缆沿桥架敷设，转弯下引至中压进线端子。',1.3);
      add(b,'开关回路','进线经开关设备接到下游。开关负责接通或切断回路，电压变换由后续设备完成。',2.7);
    }else if(key==='transformer'){
      add(a,'配变高压侧','中压柜通过独立馈线接到机房配电变压器。它与园区自建站的主变分属两级。',1.6);
      add(b,'低压出线','经工频变压器降压，从低压端子输出交流电，供给后续变换设备。',2.02);
    }else if(converters[key]){
      const [first,input,second,output]=converters[key];
      add(a,first,input,1.34);add(b,second,output,2.18);
    }else if(key==='rowdist'){
      const branch=step.text?.match(/[AB] 路支路/)?.[0]||'机柜支路';
      add(a,'列头进线','沿主桥架到达本列配电柜，下一段跟随'+branch+'。',1);
      add(b,'分支端子','柜内母排把进线分配给不同机柜。镜头选中'+branch+'的出线端子。',2.65);
    }else if(key==='pdu'){
      split(last-2,['列间桥架','从列头柜出线，沿上方的配电桥架到达目标机柜。',.76],['柜顶接入','支路下引到本柜配电装置的输入端，接下来沿柜内分支送到一个电源模块。',1.78]);
    }else if(key==='psu'){
      split(2,['柜内分配','沿柜内配电装置到达选中电源模块对应的分支插口。',.88],['模块插头','短电缆把这个支路接到电源模块输入端，电压变换在模块内完成。',1.75]);
    }else if(key==='bus'){
      add(a,'模块变换','电源模块把输入转换为负载可用的低压直流。虚线表示外壳内的变换过程。',1.5);
      add(b,'低压汇流',step.text,1.16);
    }else if(key==='server'){
      split(2,['取电分支','沿低压供电支路到达所选托盘或服务器的取电位置。',1.1],['板端接口',step.text,1.3,true]);
    }else if(key==='gpu'){
      add(a,'板上供电','沿服务器电源输入到板上的电源分配区域，分支只追踪选中 GPU 的供电。',1.04,true);
      add(b,'板级稳压','稳压器继续把直流电压调到芯片所需的工作电压。虚线是变换示意，实际板卡通常有多路供电。',2.08,true);
      add(c,'芯片供电点',step.text,2.24,true);
    }
    if(reverse){
      parts.reverse();
      const reverseNotes={
        '芯片供电点':'从选中芯片的供电接点出发，沿板上导体回看稳压器。',
        '板级稳压':'这里是芯片前一级稳压，镜头从低压输出回到稳压器的输入侧。',
        '板端接口':'从托盘或服务器的电源端向后看，找到它连接的低压分支。',
        '低压汇流':'沿低压汇流点追到本次选择的电源模块。共享母排可能同时接有其他模块。',
        '模块插头':'从模块的电源插头沿短电缆向上游查，找到供电的机柜分支插口。',
        '柜顶接入':'从柜顶进线回到上方桥架，继续追踪本柜的供电电缆。',
        '分支端子':'从单柜出线回到列头柜内部的母排。',
        '穿墙进线':'从机房的穿墙套管退出，沿外侧电缆向园区站回看。',
        '出线端子':'从机房馈线柜的出线侧反查，找到柜内连接和上游馈线。',
        '进线套管':'沿进线套管回到架空引线。再往上游的公网线路请在场址方案中查看。'
      };
      for(const [index,part] of parts.entries()){
        part.points.reverse();part.point=part.points.at(-1);
        part.segments=part.segments.reverse().map(s=>({...s,points:[...s.points].reverse()}));
        part.text=index===parts.length-1?step.text:'逆向查线。'+(reverseNotes[part.title]||part.text);
      }
    }
    return parts;
  }
  root.GridTourDetail={explain};
})(typeof window==='undefined'?globalThis:window);
