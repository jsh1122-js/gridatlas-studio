/* Conceptual campus substation. Coordinates are local to the generated site. */
(() => {
  'use strict';
  function build(m,anchors,units,halls=3){
    const yard={incoming:[],transformers:[],feeders:[],footprints:[]};
    const count=Math.max(1,Math.min(4,units)),outgoing=Math.max(1,Math.min(4,halls));
    const pitch=20.9/Math.max(2,count),bays=count+outgoing;
    // Keep the last breaker flange clear of the fixed station-service tap
    // at y=20.48 even in the eight-bay configuration.
    const bayY=index=>10.98+index*8.75/(bays-1);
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
    // Open cable racks hold the illustrated MV runs off the paving.
    for(const y of [21.36,23.15])box(30.02,y,ground,22.49,.08,.244,dark,steel);
    for(const x of [50.63,52.45])box(x,10.38,ground,.08,10.97,.244,dark,steel);
    for(let x=30.34;x<52.38;x+=1.3)box(x,21.445,.866,.118,1.7,.107,steel);
    for(let y=10.56;y<21.32;y+=1.30)box(50.71,y,.866,1.74,.118,.107,steel);
    for(const y of [3.36,23.72])rect(29.74,y,22.36,.081,ground+.045,'#e9c58b');
    for(const x of [29.74,52.02])rect(x,3.45,.081,6.04,ground+.045,'#e9c58b');
    for(let x=29.91;x<51.4;x+=1.50)rect(x,23.91,.64,.07,ground+.022,'#adc1be');
    function base(x,y,w,d){box(x,y,ground,w,d,.28,'#86969b',concrete);}
    // Recessed fasteners and grille bands are single surfaces so the fine
    // details do not tessellate into hundreds of closed cylinders in Canvas.
    const point=(angle,r)=>[Math.cos(angle)*r,Math.sin(angle)*r];
    function flangeBolts(x,y,z,r,n=6){
      for(let i=0;i<n;i++){
        const [a,b]=point(i*2*Math.PI/n,r);
        m.face(Array.from({length:6},(_,k)=>{
          const [u,v]=point(k*Math.PI/3,.040);return [x+a+u,y+b+v,z];
        }),dark);
      }
    }
    function guard(x,y,z,r){
      const p=(i,s)=>{const [a,b]=point(i*Math.PI/8,s);return [x+a,y,z+b];};
      for(let i=0;i<16;i++)m.face([p(i,r),p(i,r-.032),p(i+1,r-.032),p(i+1,r)],'#91a7a9');
    }
    function pickup(x,y,z,ph,low=false){
      const hw=low?.098:.135;
      box(x-hw,y-.116,z-.079,hw*2,.232,.15,'#8a6948',copper);
      box(x-hw-.01,y-.084,z+.071,hw*2+.02,.164,.035,steel,edge);
      box(x-hw-.012,y-.055,z-.078,.024,.11,.15,phases[ph]);
    }
    function insulator(x,y,z,height,radius,count=4){
      cylinder(x,y,z,radius*.42,height,dark,dark,6);
      for(let i=0;i<count;i++)cylinder(x,y,z+height*(i+.45)/(count+.3),radius*(1-i*.028),Math.min(.092,height*.061),i%2?'#6f9c9f':ceramic,'#c8d5cd',8);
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
      const post=(sx,sy,k)=>[xx+sx*(.34-k*.017),4.8+sy*(.34-k*.017),1.03+k*1.028];
      for(const sx of [-1,1])for(const sy of [-1,1]){
        const [x,y]=post(sx,sy,0);
        box(x-.122,y-.122,.99,.244,.244,.093,dark,edge);
        beam(post(sx,sy,0),post(sx,sy,7),.082,steel,4);
      }
      for(let k=0;k<7;k++){
        const sign=k%2?1:-1;
        for(const side of [-1,1]){
          beam(post(sign,side,k),post(-sign,side,k+1),.041,'#799298',4);
          beam(post(side,sign,k),post(side,-sign,k+1),.041,'#71898f',4);
        }
      }
      box(xx-.32,4.47,8.13,.64,.66,.10,steel,edge);
    }
    for(const y of [4.58,5.02]){
      for(const z of [7.53,8.15])beam([30.4,y,z],[46.3,y,z],.072,steel,4);
      for(let k=0;k<20;k++){
        const x=30.6+.775*k;
        beam([x,y,k%2?8.13:7.55],[x+.775,y,k%2?7.55:8.13],.049,'#7c9196',4);
      }
    }
    for(let x=30.6;x<46.25;x+=1.55)beam([x,4.58,8.14],[x,5.02,8.14],.053,edge,4);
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
      flangeBolts(x,y,busZ+.467,.258);
      insulator(x,y,busZ+.46,1.32,.232,5);
      cylinder(x,y,z-.226,.164,.134,phases[phase],phases[phase],8);
      pickup(x,y,z,phase);
      return [x,y,z];
    }
    const incomingY=busY-1.01;
    for(let i=0;i<3;i++){
      const x=33.5+i*4.1;base(x-.53,7.27,1.06,1.37);cylinder(x,7.9,1.01,.15,1.75,steel,edge,6);
      box(x-.18,4.48,7.46,.36,.64,.155,dark,steel);
      box(x-.24,7.66,1.01,.48,.48,.14,dark,steel);
      cylinder(x,7.9,2.61,.314,.15,steel,edge,8);
      insulator(x,7.9,2.75,1.53,.32,6);insulator(x,4.8,6.28,1.22,.25,6);
      pickup(x,4.8,6.3,i);pickup(x,7.9,4.36,i);
      const drop=hanging([x,4.8,6.3],[x,7.9,4.36],.44),end=termination(x,incomingY,i);
      beam(drop.at(-1),end,.08,copper,6);
      beam([x-.205,7.90,4.36],[x+.205,7.90,4.36],.08,edge,6);
      beam([x-.184,incomingY,end[2]],[x+.184,incomingY,end[2]],.075,steel,6);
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
      // Stiffening beads, cover fasteners, inspection hatch and relief cover.
      for(const xx of [x+.607,x+w-.67]){
        box(xx,bodyY-.05,4.46,.055,5.95,.051,steel,edge);
        for(let k=0;k<9;k++)rect(xx-.015,bodyY+.045+k*.712,.086,.084,4.516,dark);
      }
      for(const yy of [bodyY+.38,bodyY+2.59,bodyY+4.69]){
        box(x+.77,yy,4.46,span-.24,.061,.076,steel,'#c2cfca');
      }
      const hatchX=x+w*.50;
      cylinder(hatchX,bodyY+2.19,4.46,.343,.109,dark,steel,10);
      flangeBolts(hatchX,bodyY+2.19,4.575,.273,8);
      box(hatchX-.139,bodyY+2.152,4.57,.278,.077,.078,dark,edge);
      cylinder(x+w*.66,bodyY+5.28,4.46,.148,.127,dark,steel,8);
      cylinder(x+w*.66,bodyY+5.28,4.587,.203,.078,steel,copper,8);
      for(const xx of [x+.35,x+w-.45]){
        for(const z of [1.6,4.02])beam([xx,bodyY+.17,z],[xx,bodyY+5.49,z],.115,steel,8);
      }
      for(let k=0;k<12;k++){
        const yy=bodyY+.2+k*.47;
        for(const side of [x+.15,x+w-.70])box(side,yy,1.49,.55,.149,2.67,'#5e7882','#adc0ba');
      }
      for(const xx of [x+.11,x+w-.185]){
        for(const z of [1.67,3.84])box(xx,bodyY+.12,z,.075,5.51,.091,steel,edge);
      }
      // Oil conservator, pipework and a local indication box on the front face.
      flangedBarrel(x+.77,x+w-.75,y+6.92,4.45,.49,'#89a3a4');
      for(const xx of [x+1.10,x+w-1.12]){
        beam([xx-.04,y+6.92,4.45],[xx+.04,y+6.92,4.45],.504,'#526f7b',12);
        box(xx-.059,y+6.57,3.863,.118,.70,.126,steel,edge);
      }
      // Oil conservator vent and a desiccant breather on its free end.
      const ventX=x+.463;
      cable([[x+.698,y+6.92,4.45],[ventX,y+6.92,4.45],[ventX,y+6.92,3.72]],.061,'#9caaa9');
      cylinder(ventX,y+6.92,3.24,.115,.49,'#bb8f60','#dfc5a3',8);
      for(const z of [3.21,3.68])cylinder(ventX,y+6.92,z,.137,.073,dark,edge,8);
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
      for(const f of w>8?[.21,.50,.79]:[.29,.70]){
        const xx=x+w*f,zz=2.19;
        beam([xx,front+.60,zz],[xx,front+.77,zz],fanR,'#98acb2',16);
        beam([xx,front+.76,zz],[xx,front+.80,zz],fanR*.90,'#273f4e',16);
        for(let k=0;k<6;k++){
          const angle=k*Math.PI/3,dx=Math.cos(angle)*fanR*.81,dz=Math.sin(angle)*fanR*.81;
          m.face([[xx+dx*.12,front+.815,zz+dz*.12],[xx+dx*.94+dz*.15,front+.815,zz+dz*.94-dx*.15],
            [xx+dx,front+.815,zz+dz],[xx+dx*.76-dz*.32,front+.815,zz+dz*.76+dx*.32]],'#acbcbb');
          beam([xx,front+.89,zz],[xx+dx*1.22,front+.89,zz+dz*1.22],.021,'#738e97',4);
        }
        beam([xx,front+.80,zz],[xx,front+.86,zz],fanR*.20,'#a4b7b8',8);
        for(const scale of [.53,.89])guard(xx,front+.894,zz,fanR*scale);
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
          flangeBolts(px,yy,4.55,.285);
          cylinder(px,yy,4.545,.24,.075,phases[ph],phases[ph],10);
        }
        insulator(px,bodyY+1.28,4.47,1.89,.28,7);
        insulator(px,bodyY+3.82,4.47,1.02,.20,4);
        const high=[px,bodyY+1.28,6.48],low=[px,bodyY+3.82,5.56];
        pickup(...high,ph);pickup(...low,ph,true);
        box(px-.057,bodyY+.93,6.412,.114,.243,.131,'#856a4e',copper);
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
        cylinder(dropX,20.92,3.43,.097,.155,phases[ph],steel,8);
        cylinder(dropX,20.92,3.58,.103,.267,steel,edge,8);
        if(ph===1){
          box(dropX-.754,20.66,ground,1.508,.52,.25,'#738a96',concrete);
          for(const z of [2.07,3.553])box(dropX-.72,20.799,z,1.44,.237,.11,dark,steel);
          for(const dx of [-.655,.655])box(dropX+dx-.055,20.864,.96,.11,.112,2.697,steel,edge);
          beam([dropX-.66,20.81,2.18],[dropX+.66,20.81,3.546],.038,dark,4);
        }
        if(ph===1)branch.secondary=lead;
        beam([53.67,yBay,2.52],[54.22,yBay,2.52],.068,steel,6);
        beam([53.51,yBay,2.52],[53.69,yBay,2.52],.066,phases[ph],6);
        if(ph===1){
          // Cantilever from the switch-house plinth, clear of all three risers.
          box(52.63,yBay-.264,.99,.21,.528,1.247,dark,steel);
          box(52.621,yBay-.324,2.196,.43,.648,.117,steel,edge);
          beam([52.79,yBay,1.48],[52.995,yBay,2.21],.069,steel,4);
          box(52.939,yBay-.256,2.313,.097,.512,.152,dark,edge);
        }
      }
    }
    m.group('sub-switchgear');
    // Cutaway switch house with a common gas-insulated bus and repeated breaker bays.
    yard.footprints.push({id:'switch-house',x0:52.6,y0:9.95,x1:60.6,y1:21.35});
    base(52.6,9.95,8.0,11.4);
    box(52.7,10.06,1.02,7.7,.20,3.70,'#92a4ac','#d0dadd');
    box(60.18,10.10,1.02,.20,11.1,2.5,'#8e9fa8','#c4d0d3');
    beam([54.26,10.65,3.78],[54.26,20.48,3.78],.44,'#93abb1',16);
    // A marked aisle alongside the drive cubicles. Doors face the operating
    // aisle, so a dense line-up still leaves room for their instrumentation.
    for(const x of [59.04,60.00])rect(x,10.59,.057,9.67,1.008,'#ffd590');
    for(const y of [10.42,13.86,17.30,20.73])box(60.05,y,.99,.15,.27,2.54,steel,edge);
    beam([60.07,20.48,2.55],[60.47,20.48,2.55],.174,dark,10);
    beam([60.39,20.48,2.55],[60.43,20.48,2.55],.220,steel,10);
    for(const y of [10.72,20.36])beam([54.26,y-.058,3.78],[54.26,y+.058,3.78],.484,edge,12);
    for(let k=0;k<bays;k++){
      const y=bayY(k);
      const inlet=k<count,accent=inlet?'#f1bf73':'#7ddacc';
      for(const x of [53.83,56.08]){
        box(x-.09,y-.35,.99,.49,.70,.147,dark,steel);
        box(x,y-.266,1.137,.31,.532,.976,'#647981',steel);
      }
      beam([54.23,y,2.53],[56.95,y,2.53],.54,'#849da4',12);
      beam([54.26,y,2.61],[54.26,y,3.78],.36,steel,8);
      for(const x of [54.49,56.33]){
        beam([x,y,2.53],[x+.12,y,2.53],.603,'#bbc9c9',12);
        beam([x+.035,y,2.53],[x+.082,y,2.53],.615,'#526975',12);
      }
      // Local density indicator and an operating mechanism, separate from
      // the conductor inside the gas-insulated enclosure.
      cylinder(55.22,y,3.016,.196,.237,steel,dark,8);
      cylinder(55.22,y,3.253,.144,.026,dark,'#e3efe8',8);
      rect(55.203,y-.021,.034,.119,3.284,'#995941');
      box(55.74,y-.265,2.99,.34,.53,.28,'#476371','#c0cfd1');
      rect(55.8,y-.146,.214,.292,3.276,accent);
      const cy=y;
      box(57.47,cy-.504,.99,1.32,1.008,2.53,'#4c6874','#94a9ad');
      box(57.53,cy-.46,3.52,1.20,.92,.068,'#6b8790','#a3b5b6');
      rect(57.64,cy-.336,.969,.672,3.593,dark);
      rect(57.68,cy-.28,.192,.56,3.602,accent);
      for(let i=0;i<4;i++)rect(58.02+i*.138,cy-.211,.050,.422,3.604,'#95adb1');
      box(58.79,cy-.457,1.119,.044,.914,2.27,'#6c8792',steel);
      box(58.834,cy-.376,2.389,.047,.752,.642,dark,edge);
      box(58.881,cy-.307,2.709,.019,.453,.192,accent);
      box(58.834,cy+.276,1.934,.071,.085,.249,'#2c434f',edge);
      box(57.58,cy+.504,1.16,1.10,.036,1.89,'#78949e');
      box(57.654,cy+.54,2.439,.965,.025,.335,'#344d59');
      for(let j=0;j<3;j++)box(57.763,cy+.54,1.38+j*.143,.75,.027,.05,dark);
    }
    anchors['sub-switchgear']=[55.3,15.7,3.18];
    m.group('sub-feeder');
    yard.footprints.push({id:'feeder-pad',x0:52.55,y0:21.9,x1:60.55,y1:25.45});
    base(52.55,21.9,8,3.55);
    for(let k=0;k<outgoing;k++){
      const stride=7.15/outgoing,w=Math.min(1.95,stride-.20),x=52.94+k*stride;
      box(x-.048,22.152,.99,w+.096,1.932,.22,'#3e5665',steel);
      box(x,22.2,1.21,w,1.83,2.01,'#637e89','#adbdbe');
      box(x-.02,22.325,3.22,w+.04,1.788,.082,steel,'#b2c1c1');
      rect(x+.177,22.61,w-.355,.79,3.307,'#526c76');
      for(let j=0;j<6;j++)rect(x+.241,22.679+j*.109,w-.49,.047,3.314,'#8cabb2');
      rect(x+.178,23.615,w-.357,.144,3.307,'#d6ab79');
      box(x+.088,24.03,1.22,w-.176,.083,1.861,'#899da4','#afbfbe');
      for(const z of [1.66,2.78])box(x+.061,24.106,z,.092,.059,.162,steel,edge);
      box(x+w-.292,24.113,1.923,.074,.091,.298,dark,edge);
      box(x+.292,24.113,2.341,w-.586,.08,.499,'#344d59');
      box(x+.364,24.193,2.477,.42,.022,.23,'#78d9cd');
      for(let j=0;j<2;j++)box(x+.869,24.193,2.426+j*.212,.105,.032,.083,j?'#b3c5c7':'#e0ab79');
      for(let l=0;l<4;l++)box(x+.277,24.113,1.679+l*.126,w-.724,.036,.053,dark);
      const y=22.22,bay=bayY(count+k),lane=57.006+k*.126;
      const bus=[54.26,bay,3.78],breaker=[bus,[54.26,bay,2.53],[56.95,bay,2.53]];
      const inlet=[x+.35,y,3.18],terminal=[x+w*.54,24.16,1.41];
      // Four nested feeder lanes must not share a cable volume. Leave air
      // between jackets on the long runs and at every elbow.
      const runY=20.73+k*.14;
      const lead=[breaker.at(-1),[lane,bay,2.53],[lane,bay,1.16],[lane,runY,1.16],[x+.35,runY,1.16],
        [x+.35,runY,2.93],[x+.35,y-1.02,3.56],[x+.35,y-.36,3.56],inlet];
      cable(lead,.052,'#9a8465');
      // A wall bracket, the external termination and the threaded outlet.
      box(x+.273,21.36,ground,.154,.205,2.67,steel,edge);
      box(x+.194,21.31,3.341,.312,.316,.17,dark,steel);
      beam([x+.35,21.449,3.56],[x+.35,21.61,3.56],.114,copper,8);
      cylinder(inlet[0],inlet[1],3.151,.165,.177,dark,steel,8);
      const [tx,ty,tz]=terminal;
      beam([tx,ty-.047,tz],[tx,ty+.049,tz],.192,dark,8);
      beam([tx,ty+.049,tz],[tx,ty+.18,tz],.157,copper,8);
      beam([tx,ty+.176,tz],[tx,ty+.231,tz],.171,steel,8);
      yard.feeders.push({bus,breaker,lead,port:[inlet,[inlet[0],23.12,2.44],[terminal[0],23.72,1.41],terminal],terminal});
    }
    anchors['sub-feeder']=[56.50,23.1,2.85];
    anchors.power=[44,14.9,4.95];return yard;
  }
  window.GridYard={build};
})();
