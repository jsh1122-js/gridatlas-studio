/* Conceptual campus substation. Coordinates are local to the generated site. */
(() => {
  'use strict';
  function build(m,anchors,units,halls=3){
    const yard={incoming:[],transformers:[],feeders:[],footprints:[]};
    const count=Math.max(1,Math.min(4,units)),outgoing=Math.max(1,Math.min(4,halls));
    const pitch=20.9/Math.max(2,count),bays=count+outgoing;
    const bayY=index=>10.98+index*9/(bays-1);
    const {box,beam,cylinder,rect}=m;
    const steel='#96aab0',edge='#d2dada',dark='#465c69',concrete='#aab6b6',enamel='#4f717c',ceramic='#abc4c2',copper='#bb946a';
    const phases=['#e6be60','#63ba9e','#de7660'];
    const x0=29,y0=2.6,ground=.71;
    m.group('power');box(x0,y0,.41,33,24,.28,'#78878e','#9da8a8');
    // A cable trench, paving joints and equipment plinths give the yard a readable scale.
    rect(30,21.31,22.52,1.94,ground,'#647883');
    rect(50.72,10.37,1.80,12.88,ground+.01,'#647883');
    for(let x=30;x<50.5;x+=1.65)rect(x,21.38,.075,1.8,ground+.025,'#a4b5b9');
    for(const y of [5.2,11.5,21.45])rect(29.3,y,32.1,.045,ground+.008,'#839599');
    function base(x,y,w,d){box(x,y,ground,w,d,.28,'#86969b',concrete);}
    function insulator(x,y,z,height,radius,count=4){
      cylinder(x,y,z,radius*.42,height,dark,dark,6);
      for(let i=0;i<count;i++)cylinder(x,y,z+height*(i+.45)/(count+.3),radius*(1-i*.035),height*.071,ceramic,'#c8d5cd',8);
      cylinder(x,y,z+height,radius*.51,.15,steel,edge,6);
    }
    function cable(points,r=.045,tone='#586c70'){for(let i=1;i<points.length;i++)beam(points[i-1],points[i],r,tone,5);}
    function hanging(a,b,drop,r=.055){
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const chain=[0,.25,.5,.75,1].map(t=>[a[0]+dx*t,a[1]+dy*t,a[2]+dz*t-4*drop*t*(1-t)]);
      cable(chain,r,'#687d7f');return chain;
    }
    function flangedBarrel(x1,x2,y,z,r,tone){
      beam([x1,y,z],[x2,y,z],r,tone,16);
      for(const x of [x1,x2]){
        beam([x-.065,y,z],[x+.065,y,z],r*1.11,edge,16);
        beam([x+.076,y,z],[x-.076,y,z],r*.86,steel,16);
      }
    }
    m.group('sub-incoming');
    // Steel portal, suspended insulators and three distinct entrance terminations.
    for(const xx of [30.6,46.1]){
      base(xx-.52,4.28,1.04,1.1);
      for(const off of [-.32,.32])beam([xx+off,4.8,.99],[xx+off*.65,4.8,7.8],.105,steel,4);
      for(let z=1.1;z<7.1;z+=1.1)beam([xx-.31,4.8,z],[xx+.28,4.8,z+.99],.055,'#799298',4);
    }
    for(const z of [7.53,8.15])beam([30.4,4.8,z],[46.3,4.8,z],.095,steel,5);
    for(let x=30.7;x<45.9;x+=1.5)beam([x,4.8,7.55],[x+.77,4.8,8.13],.054,'#7c9196',4);
    // The representative incoming bay feeds an enclosed common bus. Keep the incoming
    // bushings and the three terminals for each transformer on opposite sides of it.
    const busY=10.18,busZ=3.20,busEnd=Math.max(43,30.3+count*pitch-.95);
    flangedBarrel(30.8,busEnd,busY,busZ,.44,'#92aab5');
    for(let x=31.2;x<busEnd;x+=3.45){
      base(x-.36,busY-.41,.72,.82);
      box(x-.14,busY-.27,.99,.28,.54,busZ-1.10,steel);
      beam([x-.068,busY,busZ],[x+.068,busY,busZ],.51,edge,12);
    }
    function termination(x,y,phase){
      const z=busZ+1.88;
      beam([x,busY,busZ],[x,y,busZ],.235,steel,10);
      cylinder(x,y,busZ-.24,.275,.67,steel,edge,10);
      cylinder(x,y,busZ+.36,.32,.10,dark,steel,10);
      insulator(x,y,busZ+.46,1.32,.232,4);
      cylinder(x,y,z-.18,.16,.11,phases[phase],edge,8);
      return [x,y,z];
    }
    const incomingY=busY-1.01;
    for(let i=0;i<3;i++){
      const x=33.5+i*4.1;base(x-.53,7.27,1.06,1.37);cylinder(x,7.9,1.01,.15,1.75,steel,edge,6);
      insulator(x,7.9,2.75,1.53,.32);insulator(x,4.8,6.28,1.22,.25);
      const drop=hanging([x,4.8,6.3],[x,7.9,4.36],.44),end=termination(x,incomingY,i);
      beam(drop.at(-1),end,.08,copper,6);
      if(i===1)yard.incoming=[...drop,end];
    }
    anchors['sub-incoming']=yard.incoming.at(-1);
    for(let i=0;i<count;i++){
      const pick=i===0?'sub-transformer':'sub-transformer-'+(i+1);
      m.group(pick);
      const x=30.3+i*pitch,w=pitch-1.2,y=12.2,bodyY=y+.83,span=w-1.35;
      anchors[pick]=[x+w*.5,16.1,4.25];
      const branch={key:pick,primary:[],coupling:[],secondary:[],bus:[54.26,bayY(i),3.78]};yard.transformers.push(branch);
      yard.footprints.push({id:pick,x0:x-.12,y0:y-.16,x1:x+w+.14,y1:y+8.44});
      base(x-.12,y-.16,w+.26,8.6);
      // Low containment curb, plinth, running rails and tank base.
      rect(x+.02,y,w-.04,8.25,1.01,'#697e84');
      for(const xx of [x-.1,x+w-.055])box(xx,y,.99,.17,8.33,.28,'#7a8e96',concrete);
      for(const yy of [y,y+8.16])box(x,yy,.99,w,.16,.28,'#7a8e96',concrete);
      for(const xx of [x+.8,x+w-.95])box(xx,y+.21,1.02,.16,7.9,.15,dark,edge);
      box(x+.55,bodyY-.08,1.16,span+.20,5.94,.22,dark,steel);
      box(x+.65,bodyY,1.38,span,5.78,2.95,enamel,'#9cb3b3');
      box(x+.56,bodyY-.11,4.30,span+.18,6.02,.16,'#667e86','#acc0bc');
      for(const xx of [x+.35,x+w-.45]){
        for(const z of [1.6,4.02])beam([xx,bodyY+.17,z],[xx,bodyY+5.49,z],.115,steel,8);
      }
      for(let k=0;k<8;k++){
        const yy=bodyY+.2+k*.71;
        for(const side of [x+.15,x+w-.66])box(side,yy,1.49,.50,.23,2.67,'#5e7882','#adc0ba');
      }
      // Oil conservator, pipework and a local indication box on the front face.
      flangedBarrel(x+.77,x+w-.75,y+6.92,4.45,.49,'#89a3a4');
      const pipeX=x+w*.40;
      cable([[pipeX,y+6.92,4.45],[pipeX,y+6.03,4.88],[pipeX,y+5.79,4.88],[pipeX,y+5.79,4.41]],.088,steel);
      beam([pipeX,y+6.04,4.88],[pipeX,y+5.79,4.88],.156,'#c5af8a',8);
      for(const side of [x+.9,x+w-.93]){beam([side,y+6.92,4.12],[side,y+6.92,3.03],.10,steel,5);beam([side,y+6.92,3.03],[side,y+6.37,3.03],.10,steel,5);}
      const bankWidth=w*.85,fanR=Math.min(.68,bankWidth*.21),front=y+6.78;
      // The front radiator bank, its fan housings and lifting eyes are visible from the operating aisle.
      const fins=Math.ceil(bankWidth/.24);
      for(let fin=0;fin<fins;fin++){
        const xx=x+w*.07+fin*bankWidth/fins;
        box(xx,front,1.26,.085,.68,1.68,'#657e86','#a9b9b7');
      }
      for(const z of [1.35,2.84])beam([x+w*.07,front+.36,z],[x+w*.92,front+.36,z],.095,steel,8);
      for(const f of [.29,.70]){
        const xx=x+w*f,zz=2.19;
        beam([xx,front+.60,zz],[xx,front+.77,zz],fanR,'#98acb2',16);
        beam([xx,front+.76,zz],[xx,front+.80,zz],fanR*.90,'#273f4e',16);
        for(let k=0;k<6;k++){
          const angle=k*Math.PI/3,dx=Math.cos(angle)*fanR*.81,dz=Math.sin(angle)*fanR*.81;
          m.face([[xx,front+.81,zz],[xx+dx,front+.81,zz+dz],[xx+dx*.76-dz*.32,front+.81,zz+dz*.76+dx*.32]],'#acbcbb');
          beam([xx,front+.89,zz],[xx+dx*1.22,front+.89,zz+dz*1.22],.021,'#738e97',4);
        }
        beam([xx,front+.80,zz],[xx,front+.86,zz],fanR*.20,'#a4b7b8',8);
      }
      for(const xx of [x+.77,x+w-.77]){
        box(xx-.05,bodyY+4.65,4.47,.12,.22,.29,'#526c75');
        box(xx-.04,bodyY+1.9,1.07,.15,3.53,.14,dark);
      }
      box(x+w*.50-.42,y+6.64,3.08,.84,.2,.69,dark,'#748c91');
      box(x+w*.5-.27,y+6.86,3.40,.54,.045,.21,'#9cbfc0');
      for(let k=0;k<3;k++)box(x+w*.5-.255+k*.18,y+6.86,3.21,.087,.05,.066,k===0?'#78d9cd':'#83999d');
      const dial=[x+w*.66,y+6.92,4.45];
      beam(dial,[dial[0],dial[1]+.54,dial[2]],.196,dark,12);
      beam([dial[0],dial[1]+.54,dial[2]],[dial[0],dial[1]+.56,dial[2]],.156,'#e0e8e8',12);
      beam([dial[0],dial[1]+.58,dial[2]],[dial[0]-.062,dial[1]+.58,dial[2]+.10],.019,'#de7660',4);
      for(let ph=0;ph<3;ph++){
        const px=x+.64+span*(ph+.5)/3;
        for(const yy of [bodyY+1.28,bodyY+3.82]){
          cylinder(px,yy,4.46,.34,.085,dark,steel,10);
          cylinder(px,yy,4.545,.24,.075,phases[ph],phases[ph],10);
        }
        insulator(px,bodyY+1.28,4.47,1.89,.28,5);
        insulator(px,bodyY+3.82,4.47,1.02,.20,3);
        const high=[px,bodyY+1.28,6.48],low=[px,bodyY+3.82,5.56];
        const outlet=termination(px,busY+1.02,ph);
        const lead=hanging(outlet,high,.31,.071);
        if(ph===1){
          const inlet=yard.incoming.at(-1);
          branch.enclosure=[inlet,[inlet[0],incomingY,busZ],[inlet[0],busY,busZ],
            [px,busY,busZ],[px,outlet[1],busZ],outlet];
          branch.primary=lead;
          // These points traverse the transformer for the explanation only. No copper spans the insulation.
          branch.coupling=[high,[px,high[1],3.72],[px,bodyY+2.57,3.08],[px,low[1],3.72],low];
        }
      }
    }
    // Secondary leads drop to the cable trench towards the switch house.
    for(let i=0;i<count;i++){
      m.group(i===0?'sub-transformer':'sub-transformer-'+(i+1));
      const x=30.3+i*pitch,w=pitch-1.2,span=w-1.35;
      for(let ph=0;ph<3;ph++){
        const px=x+.64+span*(ph+.5)/3,y=16.85,branch=yard.transformers[i];
        // The first bay takes the outermost cable lane so none of the nested
        // runs have to cross a conductor from the next bay at the same elevation.
        const lane=(i*3+ph)*.13;
        const dropX=x+w-1.09+ph*.42,trenchY=22.98-lane,laneX=52.31-lane,yBay=branch.bus[1]+(ph-1)*.15;
        // Clear the conservator and fan bank before dropping outside the curb.
        const lead=[[px,y,5.56],[px,y+.42,5.68],[px+.23,y+1.48,5.77],[dropX,19.92,5.53],
          [dropX,20.92,3.93],[dropX,20.92,1.03],
          [dropX,trenchY,1.03],[laneX,trenchY,1.03],[laneX,yBay,1.03],[laneX,yBay,2.52],[53.70,yBay,2.52]];
        cable(lead,.052,['#70848b','#a28b6a','#6a8285'][ph]);
        cylinder(dropX,20.92,1.11,.095,.26,phases[ph],steel,8);
        cylinder(dropX,20.92,1.37,.084,.68,'#3b5361',edge,8);
        if(ph===1){
          box(dropX-.60,20.66,ground,1.20,.52,.25,'#738a96',concrete);
          box(dropX-.56,20.80,2.07,1.12,.23,.11,dark,steel);
          box(dropX-.075,20.41,.96,.15,.39,1.17,steel,edge);
        }
        if(ph===1)branch.secondary=lead;
        beam([53.67,yBay,2.52],[54.22,yBay,2.52],.10,steel,6);
      }
    }
    m.group('sub-switchgear');
    // Cutaway switch house with a common gas-insulated bus and repeated breaker bays.
    yard.footprints.push({id:'switch-house',x0:52.6,y0:9.95,x1:60.6,y1:21.35});
    base(52.6,9.95,8.0,11.4);
    box(52.7,10.06,1.02,7.7,.20,3.70,'#92a4ac','#d0dadd');
    box(60.18,10.10,1.02,.20,11.1,2.5,'#8e9fa8','#c4d0d3');
    beam([54.26,10.65,3.78],[54.26,20.48,3.78],.44,'#93abb1',16);
    for(let k=0;k<bays;k++){
      const y=bayY(k);
      for(const x of [53.83,56.08])box(x,y-.31,1.03,.31,.62,1.42,'#647981',steel);
      beam([54.23,y,2.53],[56.95,y,2.53],.54,'#849da4',12);
      beam([54.26,y,2.61],[54.26,y,3.78],.36,steel,8);
      for(const x of [54.49,56.33])beam([x,y,2.53],[x+.12,y,2.53],.62,'#bbc9c9',10);
      box(57.47,y-.62,1.03,1.32,1.25,2.49,'#4c6874','#94a9ad');
      box(57.53,y-.56,3.52,1.20,1.12,.068,'#6b8790','#a3b5b6');
      box(57.59,y+.63,1.14,1.07,.047,1.12,'#698693');
      for(let vent=0;vent<4;vent++)box(57.78,y+.69,1.32+vent*.10,.71,.02,.047,'#304b57');
      box(57.45,y+.64,2.36,1.31,.06,.35,'#283e49');
      box(57.62,y+.707,2.47,.18,.018,.115,'#78d9cd');
    }
    anchors['sub-switchgear']=[55.3,15.7,3.18];
    m.group('sub-feeder');
    yard.footprints.push({id:'feeder-pad',x0:52.55,y0:21.9,x1:60.55,y1:25.45});
    base(52.55,21.9,8,3.55);
    for(let k=0;k<outgoing;k++){
      const stride=7.15/outgoing,w=Math.min(1.95,stride-.20),x=52.94+k*stride;
      box(x,22.2,1.04,w,1.83,2.18,'#637e89','#adbdbe');
      box(x+.15,24.04,1.21,w-.30,.07,1.74,'#899da4','#afbfbe');
      rect(x+.2,22.64,w-.43,.2,3.24,'#d6ab79');
      box(x+.51,24.12,2.36,.63,.08,.32,'#344d59');
      box(x+.58,24.21,2.41,.23,.022,.12,'#78d9cd');
      for(let l=0;l<3;l++)box(x+.30,24.13,1.71+l*.14,w-.63,.036,.059,dark);
      const y=22.22,bay=bayY(count+k),lane=57.04+k*.10;
      const bus=[54.26,bay,3.78],breaker=[bus,[54.26,bay,2.53],[56.95,bay,2.53]];
      const inlet=[x+.35,y,3.18],terminal=[x+w*.54,24.16,1.41];
      const lead=[breaker.at(-1),[lane,bay,2.53],[lane,bay,1.16],[lane,20.87+k*.11,1.16],[x+.35,20.87+k*.11,1.16],
        [x+.35,20.87+k*.11,2.93],[x+.35,y-1.02,3.56],[x+.35,y-.36,3.56],inlet];
      cable(lead,.080,'#9a8465');
      cylinder(terminal[0],terminal[1],1.29,.12,.17,'#9d855e',steel,8);
      yard.feeders.push({bus,breaker,lead,port:[inlet,[inlet[0],23.12,2.44],[terminal[0],23.72,1.41],terminal],terminal});
    }
    anchors['sub-feeder']=[56.50,23.1,2.85];
    anchors.power=[44,14.9,4.95];return yard;
  }
  window.GridYard={build};
})();
