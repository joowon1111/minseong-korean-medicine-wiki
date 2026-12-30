// Component seeds are vertex indices in the archive's left (+X) BodyParts3D
// mesh. Counts guard against silently reusing seeds after remeshing.
window.AcuAnatomy=(()=>{
  'use strict';
  const V=THREE.Vector3, $=id=>document.getElementById(id);
  // Midline bones and left-side landmarks. Segment heights follow the same
  // reference frame and transition intervals as motion-rig.js.
  const neckLevel={atlas:155,axisC2:153,c3:151,c4:150,c5:148,c6:147,c7:145};
  const lumbarLevel={l5:100,l4:104,l3:107,l2:110,l1:113,t12:116,t11:119};
  const blend=(lo,hi,y)=>{const t=ramp(lo,hi,y);return t*t*(3-2*t);};
  const bones={
    neck:{
      occiput:[27261,540],temporal:[24718,313],atlas:[9904,162],axisC2:[10066,219],
      c3:[6618,190],c4:[7263,222],c5:[7957,208],c6:[8656,208],c7:[9064,162],
      t1:[6019,153],rib1:[18563,112],clavicle:[20321,92],scapula:[23910,681]
    },
    lowback:{
      sacrum:[36245,542],pelvis:[25466,198],l5:[8165,290],l4:[7485,288],l3:[6808,269],
      l2:[6172,274],l1:[5755,264],t12:[5529,226],t11:[5309,220],
      rib12:[18481,82],rib11:[18362,119],rib10:[18196,166]
    },
    hip:{sacrum:[36245,542],pelvis:[25466,198],femur:[21882,99],shin:[25031,70],fibula:[21981,62]},
    shoulder:{clavicle:[20321,92],scapula:[23910,681],arm:[22104,107],radius:[23786,62],ulna:[25286,62]},
    knee:{pelvis:[25466,198],thigh:[21882,99],patella:[23662,62],shin:[25031,70],fibula:[21981,62]}
  };
  // Seed, count, depth, proximal and distal bone landmarks (model units).
  // Project landmarks to the actual bone surface once, before posing.
  const rows={
    neck:{
      '상부 승모근':[40348,211,0,['occiput',1,158,-9],['clavicle',13,143,-3]],
      '견갑거근':[42979,106,1,['axisC2',3,153,-3],['scapula',7,141,-8]],
      '흉쇄유돌근':[49916,181,0,['clavicle',2,139,4],['temporal',6,157,-4]],
      '두판상근':[46782,138,1,['c7',0,145,-8],['temporal',6,157,-5]],
      '두반극근':[44555,103,1,['c6',2,146,-5],['occiput',2,157,-8]],
      '전사각근':[49654,64,1,['c4',3,150,-2],['rib1',5,141,0]]
    },
    lowback:{
      // Null seeds indicate illustrative bundles, not segmented surfaces.
      '요방형근':[null,0,1,['pelvis',7,102,-6],['rib12',7,111,-5],[5,106,-4]],
      '다열근':[40730,169,1,['l5',3,101,-5],['l2',0,109,-7]],
      '장늑근':[42290,261,0,['pelvis',4,98,-9],['rib10',10,117,-7]],
      '최장근 흉부':[43696,304,0,['sacrum',2,98,-9],['t11',3,119,-6]],
      '외복사근':[null,0,0,['rib10',12,113,1],['pelvis',11,99,3],[14,107,4]],
      '내복사근':[null,0,1,['pelvis',11,101,-2],['rib11',10,111,0],[12,106,0]]
    },
    hip:{
      '대둔근':[6962,99,0,['sacrum',3,96,-10],['femur',12,79,-4]],
      '중둔근':[7175,111,0,['pelvis',10,101,-5],['femur',14,89,-4]],
      '소둔근':[7402,116,1,['pelvis',11,97,-3],['femur',14,89,-1]],
      '이상근':[9174,62,1,['sacrum',3,93,-5],['femur',14,90,-4]],
      '대퇴근막장근':[10669,62,0,['pelvis',14,100,2],['femur',15,84,0,'band']],
      '대퇴방형근':[9771,63,1,['pelvis',6,84,-6],['femur',13,86,-5]]
    },
    shoulder:{
      '삼각근 중간섬유':[32173,62,0,['scapula',16,142,-2],['arm',21,127,-2]],
      '삼각근 앞섬유':[32350,117,0,['clavicle',13,142,0],['arm',21,127,-2]],
      '삼각근 뒤섬유':[38995,85,0,['scapula',10,139,-8],['arm',21,127,-2]],
      '극상근':[37771,62,1,['scapula',9,140,-8],['arm',19,141,-2]],
      '극하근':[36649,61,1,['scapula',9,135,-9],['arm',19,140,-4]],
      '소원근':[38018,61,1,['scapula',12,131,-8],['arm',19,139,-4]],
      '견갑하근':[37383,119,1,['scapula',11,135,-5],['arm',16,139,0]],
      '대원근':[37895,62,1,['scapula',10,128,-9],['arm',17,134,-1]],
      '대흉근':[31586,256,0,['clavicle',5,141,5],['arm',18,135,0]]
    },
    knee:{
      '대퇴직근':[9934,100,0,['pelvis',12,95,2],['shin',8,42,1]],
      '내측광근':[11627,82,0,['thigh',10,80,-2],['shin',8,42,1]],
      '외측광근':[11426,119,0,['thigh',14,85,-2],['shin',8,42,1]],
      '중간광근':[11231,76,1,['thigh',12,79,0],['shin',8,42,1]],
      '대퇴이두근 장두':[3556,91,0,['pelvis',5,84,-7],['fibula',11,44,-4]],
      '대퇴이두근 단두':[11771,62,1,['thigh',11,71,-3],['fibula',11,44,-4]],
      '반건양근':[10385,61,0,['pelvis',5,84,-7],['shin',5,41,0]],
      '반막양근':[10241,83,1,['pelvis',5,84,-7],['shin',5,45,-5]]
    }
  };
  function split(source) {
    const position=source.attributes.position, index=source.index.array;
    const parent=Int32Array.from({length:position.count},(_,i)=>i);
    function root(i){
      while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
      return i;
    }
    for(let i=0;i<index.length;i+=3){
      const r=root(index[i]);
      parent[root(index[i+1])]=parent[root(index[i+2])]=r;
    }
    return (seed,count)=>{
      const r=root(seed), ids=new Map(), vertices=[], triangles=[];
      for(let i=0;i<index.length;i++){
        const id=index[i];
        if(root(id)!==r)continue;
        if(!ids.has(id)){
          ids.set(id,ids.size);
          vertices.push(position.getX(id),position.getY(id),position.getZ(id));
        }
        triangles.push(ids.get(id));
      }
      if(ids.size!==count)throw Error('Anatomy model mismatch '+seed);
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      g.setIndex(triangles);g.computeVertexNormals();
      return g;
    };
  }
  function surface(g,p){
    const pos=g.attributes.position, ix=g.index.array, tri=new THREE.Triangle();
    const near=new V(), best=new V();let d=Infinity;
    for(let i=0;i<ix.length;i+=3){
      tri.a.fromBufferAttribute(pos,ix[i]);tri.b.fromBufferAttribute(pos,ix[i+1]);tri.c.fromBufferAttribute(pos,ix[i+2]);
      tri.closestPointToPoint(p,near);
      if(near.distanceToSquared(p)<d){best.copy(near);d=near.distanceToSquared(p);}
    }
    return best;
  }
  const ramp=(a,b,x)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
  // Tapered muscle fascicle diagram with tips on the projected landmarks.
  function bundle(start,mid,end){
    const curve=new THREE.CatmullRomCurve3([start,new V(...mid),end]);
    const geometry=new THREE.TubeGeometry(curve,20,1,10,false);
    const p=geometry.attributes.position,v=new V();
    for(let i=0;i<=20;i++){
      const c=curve.getPointAt(i/20),radius=.15+1.25*Math.sin(Math.PI*i/20);
      for(let j=0;j<=10;j++){
        const k=i*11+j;
        v.fromBufferAttribute(p,k).sub(c).multiplyScalar(radius).add(c);
        p.setXYZ(k,v.x,v.y,v.z);
      }
    }
    geometry.computeVertexNormals();return geometry;
  }
  function init(api,skin,u){
    const group=new THREE.Group(), cache={}, panel=$('anatomy');
    group.name='motion-anatomy';group.visible=false;api.scene.add(group);
    let region,selected,q,deform,model,cutBone,cutMuscle,active=false;
    const axis=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,17,12),new THREE.MeshBasicMaterial({color:0x307de2}));
    function overlay(o){
      o.material.transparent=true;o.material.depthTest=o.material.depthWrite=false;o.renderOrder=9;
    }
    function dot(color){
      const m=new THREE.Mesh(new THREE.SphereGeometry(.83,16,12),new THREE.MeshBasicMaterial({color}));
      overlay(m);group.add(m);return m;
    }
    const start=dot(0x008d83),end=dot(0xb55322),point=dot(0x963910);
    const arrow=new THREE.ArrowHelper(new V(0,1,0),new V(),5,0xffae19);
    axis.name='rotation-axis';arrow.name='pull-direction';
    start.name='origin';end.name='insertion';
    [axis,arrow.line,arrow.cone].forEach(overlay);group.add(axis,arrow);
    const tmp=new V(),a=new V(),b=new V(),up=new V(0,1,0);
    function build(){
      cutBone ||= split(api.anatomySource('bones'));
      cutMuscle ||= split(api.anatomySource('muscle'));
      const parts={},muscles={},root=new THREE.Group();
      function mesh(g,name){
        const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xe5d9bc,side:THREE.DoubleSide,roughness:.84}));
        m.name=name;m.frustumCulled=false;root.add(m);return m;
      }
      for(const [name,args] of Object.entries(bones[region]))parts[name]=mesh(cutBone(...args),name);
      function landmark([bone,x,y,z,tag]){
        const p=new V(x,y,z);
        return tag==='band'?p:surface(parts[bone].geometry,p);
      }
      function attach(spec){
        const p=landmark(spec);
        return dest=>dest.copy(p).applyMatrix4(parts[spec[0]].matrix);
      }
      for(const [name,[id,count,deep,from,to,mid]] of Object.entries(rows[region])){
        const g=mid?bundle(landmark(from),mid,landmark(to)):cutMuscle(id,count);
        const m=mesh(g,name), pos=g.attributes.position,n=pos.count;
        const origin=landmark(from), direction=landmark(to).sub(origin);
        const length2=Math.max(.001,direction.lengthSq());
        const rest=pos.clone(),weights=[];
        for(let i=0;i<n;i++){
          const x=rest.getX(i),y=rest.getY(i);
          // Skinning by anatomical segment. Keep the thigh belly with the
          // femur, transition the distal tendon across the moving patella.
          if(region==='lowback'&&(id===42290||id===43696)){
            // Multiple thoracic attachments along these long extensors.
            weights.push(blend(94,121,y));
          }else if(region==='neck'||region==='hip'||region==='lowback'){
            // Blend in the attachment direction, including short transverse rotators.
            const fraction=tmp.fromBufferAttribute(rest,i).sub(origin).dot(direction)/length2;
            weights.push(blend(.04,.96,fraction));
          }else if(region==='knee'){
            const prox=from[0]==='pelvis'?ramp(77,name==='대퇴직근'?94:84,y):0;
            const quad=id===9934||id===11627||id===11426||id===11231;
            weights.push([prox,quad?ramp(56,46,y):0,quad?ramp(46,42,y):ramp(54,43,y)]);
          }else{
            const w=name.startsWith('삼각근')?ramp(142,128,y):
              ramp(name==='대흉근'?7:13,to[1],x);
            weights.push(w);
          }
        }
        muscles[name]={m,deep,diagram:!!mid,origin:attach(from),insert:attach(to),update(){
          const src=parts[from[0]].matrix,dst=(id===42290||id===43696)?
            parts.rib10.matrix:parts[to[0]].matrix;
          for(let i=0;i<n;i++){
            tmp.fromBufferAttribute(rest,i);
            if(parts.thigh){
              const [prox,mid,dist]=weights[i];
              a.copy(tmp).applyMatrix4(parts.thigh.matrix).lerp(b.copy(tmp).applyMatrix4(src),prox);
              if(mid)a.lerp(b.copy(tmp).applyMatrix4(parts.patella.matrix),mid);
              if(dist)a.lerp(b.copy(tmp).applyMatrix4(dst),dist);
            }else a.copy(tmp).applyMatrix4(src).lerp(b.copy(tmp).applyMatrix4(dst),weights[i]);
            pos.setXYZ(i,a.x,a.y,a.z);
          }
          pos.needsUpdate=true;g.computeVertexNormals();
        }};
      }
      group.add(root);return {root,parts,muscles};
    }
    function draw(){
      if(!active||!q)return;
      const {parts,muscles}=model;
      // Recover a rigid transform from four transformed basis points.
      for(const [name,obj] of Object.entries(parts)){
        const w={s:1,axilla:0};
        if(['arm','radius','ulna'].includes(name)){
          w.shoulder=w.arm=1;w.elbow=name==='arm'?0:1;
        }
        if(['femur','thigh','patella','shin','fibula'].includes(name)){
          w.thigh=1;w.shin=(name==='thigh'||name==='femur')?0:name==='patella' ? .55 : 1;
        }
        if(region==='neck'){
          w.head=blend(143,154,neckLevel[name]??(['occiput','temporal'].includes(name)?155:140));
        }
        if(region==='lowback'){
          w.spine=blend(94,121,lumbarLevel[name]??({rib10:121,rib11:119,rib12:116}[name]??94));
        }
        const map=p=>deform(p,w,q);
        const o=map(new V());
        obj.matrixAutoUpdate=false;
        obj.matrix.makeBasis(map(new V(1,0,0)).sub(o),map(new V(0,1,0)).sub(o),map(new V(0,0,1)).sub(o)).setPosition(o);
        if(name==='scapula'||name==='clavicle'){
          const scap=name==='scapula', pivot=scap?new V(16,140,-3):new V(1,140,5);
          const angle=region==='neck' ? (scap?0:Math.atan2(q.shrug,13)) :
            (scap ? .28 : .09)*q.arm*Math.PI/180;
          obj.matrix.makeRotationZ(angle);
          tmp.copy(pivot).applyMatrix4(obj.matrix);
          obj.matrix.setPosition(pivot.sub(tmp).add(new V(0,scap?q.shrug+Math.max(0,q.arm)*2.1/78:0,0)));
        }
        obj.matrixWorldNeedsUpdate=true;
      }
      for(const m of Object.values(muscles))if(m.m.visible)m.update();
      const muscle=muscles[selected];
      if(muscle?.m.visible){
        muscle.origin(start.position);muscle.insert(end.position);
        arrow.position.copy(end.position);
        tmp.subVectors(start.position,end.position);
        const len=tmp.length();
        arrow.setDirection(tmp.normalize());arrow.setLength(len*.65,Math.min(2.7,len*.24),1.7);
      }
      // Axis follows the model's reference pose, including side/prone views.
      if(region==='neck'){
        const lift=['상부 승모근','견갑거근'].includes(selected)||(!selected&&q.elbow!==-15);
        axis.position.set(...(lift?[1,140,5]:[0,148,-3]));
        if(lift||selected==='전사각근')tmp.set(0,0,1);
        else if(['흉쇄유돌근','두판상근'].includes(selected))tmp.set(0,1,0);
        else tmp.set(1,0,0);
      }else if(region==='lowback'){
        axis.position.set(0,99,0).applyMatrix4(parts.sacrum.matrix);
        if(selected==='요방형근')tmp.set(0,0,1);
        else if(['외복사근','내복사근'].includes(selected))tmp.set(0,1,0);
        else tmp.set(1,0,0);
        tmp.transformDirection(parts.sacrum.matrix);
      }else if(region==='hip'){
        axis.position.set(8.4,88.5,-2.6).applyMatrix4(parts.pelvis.matrix);
        if(['중둔근','소둔근'].includes(selected))tmp.set(0,0,1);
        else if(['이상근','대퇴방형근'].includes(selected))tmp.set(0,1,0);
        else tmp.set(1,0,0);
        tmp.transformDirection(parts.pelvis.matrix);
      }else if(parts.thigh){
        axis.position.set(7.8,46.7,-2.7).applyMatrix4(parts.thigh.matrix);
        tmp.set(1,0,0).transformDirection(parts.thigh.matrix);
      }else{
        const spin=['극하근','소원근','견갑하근'].includes(selected);
        const swing=['삼각근 앞섬유','삼각근 뒤섬유'].includes(selected);
        axis.position.set(...(spin?[21,136,-4]:swing?[18.6,136,-4]:[18.7,136.2,-4]));
        axis.position.y+=q.shrug+Math.max(0,q.arm)*2.1/78;
        tmp.set(swing?1:0,spin?1:0,spin||swing?0:1);
      }
      axis.quaternion.setFromUnitVectors(up,tmp);
      point.position.copy(u.landmark.value);
    }
    function refresh(){
      active=!panel.hidden&&$('an-on').checked;
      $('an-options').hidden=!active;
      if(model)model.root.visible=false;
      if(active){
        try{model=cache[region] ||= build();}
        catch(e){console.error(e);active=false;$('an-on').checked=false;$('an-note').textContent='모형을 확인할 수 없어 피부만 표시합니다.';}
      }
      group.visible=active;
      const alpha=Number($('an-alpha').value);
      panel.querySelector('output').value=alpha+'%';
      skin.opacity=active?alpha/100:1;
      if(skin.transparent!==(skin.opacity<1)){
        skin.transparent=skin.opacity<1;skin.depthWrite=!skin.transparent;
        skin.side=skin.transparent?THREE.FrontSide:THREE.DoubleSide;skin.needsUpdate=true;
      }
      if(u.internal)u.internal.value=active&&selected?1:0;
      if(selected)$('motion-legend').textContent='청록 기시 → 갈색 정지';
      if(!active)return;
      model.root.visible=true;
      const depth=$('an-depth').value;
      for(const [name,{m,deep}] of Object.entries(model.muscles)){
        m.visible=depth==='all'||depth===(deep?'deep':'surface');
        m.material.color.setHex(name===selected?0xd97742:deep?0x278b87:0xb75b53);
      }
      const visible=!!model.muscles[selected]?.m.visible;
      axis.visible=$('an-axis').checked;
      start.visible=end.visible=visible&&$('an-ends').checked;
      arrow.visible=visible&&$('an-force').checked;
      point.visible=!selected;
      if(selected)$('motion-legend').textContent=!visible?'선택 근육 숨김':
        [start.visible?'청록 기시 · 갈색 정지':'',arrow.visible?'노랑 당김':'',axis.visible?'파랑 축':''].filter(Boolean).join(' / ')||'근육과 골격';
      $('an-ends').disabled=$('an-force').disabled=!visible;
      $('an-note').textContent=(axis.visible?'파랑은 회전축입니다. ':'')+(!selected?'경혈은 갈색 점으로 표시합니다. 근육 작용에서 부착점을 살펴보세요.':
        visible?selected+' · '+[start.visible?'청록은 기시, 갈색은 정지':'',arrow.visible?'노란 화살표는 정지에서 기시 쪽으로 당기는 방향':''].filter(Boolean).join(' · '):
        selected+'은 현재 층에서 숨겨져 있습니다.');
      if(region==='lowback'&&depth!=='bone')
        $('an-note').textContent+=' 요방형근과 내·외복사근은 부착점을 잇는 근섬유 도식입니다.';
      if(region==='hip'&&selected==='대퇴근막장근')
        $('an-note').textContent+=' 정지 표시는 엉덩정강근막띠와 만나는 곳입니다.';
      if(region==='neck'&&['상부 승모근','견갑거근'].includes(selected))
        $('an-note').textContent+=' 어깨를 올릴 때 빗장뼈가 움직이는 축을 표시합니다.';
      draw();
    }
    panel.addEventListener('input',refresh);
    return {
      select(area,tab,name){
        region=area;selected=name;q=null;
        panel.hidden=!bones[area]||tab===2;
        if(name&&rows[area]?.[name]&&['surface','deep'].includes($('an-depth').value))
          $('an-depth').value=rows[area][name][2]?'deep':'surface';
        refresh();
      },
      pose(next,transform){q=next;deform=transform;draw();},
      legend(){if(active)refresh();},
      follow(){if(active)point.position.copy(u.landmark.value);}
    };
  }
  return {init};
})();
