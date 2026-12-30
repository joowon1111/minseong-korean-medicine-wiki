// Component seeds are vertex indices in the archive's left (+X) BodyParts3D
// mesh. Counts guard against silently reusing seeds after remeshing.
window.AcuAnatomy=(()=>{
  'use strict';
  const V=THREE.Vector3, $=id=>document.getElementById(id);
  const bones={
    shoulder:{clavicle:[20321,92],scapula:[23910,681],arm:[22104,107],radius:[23786,62],ulna:[25286,62]},
    knee:{pelvis:[25466,198],thigh:[21882,99],patella:[23662,62],shin:[25031,70],fibula:[21981,62]}
  };
  // Seed, count, depth, proximal and distal bone landmarks (model units).
  // Project landmarks to the actual bone surface once, before posing.
  const rows={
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
      function attach([bone,...xyz]){
        const p=surface(parts[bone].geometry,new V(...xyz));
        return dest=>dest.copy(p).applyMatrix4(parts[bone].matrix);
      }
      for(const [name,[id,n,deep,from,to]] of Object.entries(rows[region])){
        const g=cutMuscle(id,n), m=mesh(g,name), pos=g.attributes.position;
        const rest=pos.clone(),weights=[];
        for(let i=0;i<n;i++){
          const x=rest.getX(i),y=rest.getY(i);
          // Skinning by anatomical segment. Keep the thigh belly with the
          // femur, transition the distal tendon across the moving patella.
          if(region==='knee'){
            const prox=from[0]==='pelvis'?ramp(77,name==='대퇴직근'?94:84,y):0;
            const quad=id===9934||id===11627||id===11426||id===11231;
            weights.push([prox,quad?ramp(56,46,y):0,quad?ramp(46,42,y):ramp(54,43,y)]);
          }else{
            const w=name.startsWith('삼각근')?ramp(142,128,y):
              ramp(name==='대흉근'?7:13,to[1],x);
            weights.push(w);
          }
        }
        muscles[name]={m,deep,origin:attach(from),insert:attach(to),update(){
          const src=parts[from[0]].matrix,dst=parts[to[0]].matrix;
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
        if(['thigh','patella','shin','fibula'].includes(name)){
          w.thigh=1;w.shin=name==='thigh'?0:name==='patella' ? .55 : 1;
        }
        const map=p=>deform(p,w,q);
        const o=map(new V());
        obj.matrixAutoUpdate=false;
        obj.matrix.makeBasis(map(new V(1,0,0)).sub(o),map(new V(0,1,0)).sub(o),map(new V(0,0,1)).sub(o)).setPosition(o);
        if(name==='scapula'||name==='clavicle'){
          const scap=name==='scapula', pivot=scap?new V(16,140,-3):new V(1,140,5);
          const angle=(scap ? .28 : .09)*q.arm*Math.PI/180;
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
      if(parts.thigh){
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
