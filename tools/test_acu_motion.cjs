/* Exercise the published skin and face, without a browser or synthetic joints. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const root=path.join(__dirname,'../docs/assets/acupoint-3d');
const THREE=require(path.join(root,'three.min.js'));
const model=require(path.join(root,'model.json'));
const window={};
for(const file of ['study-data.js','motion-rig.js']){
  vm.runInNewContext(fs.readFileSync(path.join(root,file),'utf8'),{window,THREE});
}
function unpack(b) {
  const raw=Buffer.from(b.d,'base64');
  const positions=new Float32Array(b.n*3);
  for(let i=0;i<positions.length;i++){
    positions[i]=b.lo[i%3]+raw.readUInt16LE(2*i)/65535*b.rng[i%3];
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(positions,3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(raw.buffer,raw.byteOffset+raw.byteLength-b.m*6,b.m*3),1));
  g.computeVertexNormals();
  return new THREE.Mesh(g);
}
const api={scene:new THREE.Scene(),bodyMeshes:model.skin.map(unpack),faceMeshes:model.face.map(unpack)};
const body=api.bodyMeshes[0],face=api.faceMeshes[0],rest=body.geometry,head=face.geometry;
const snapshot=rest.attributes.position.array.slice();
const rig=window.AcuRig.init(api);
function displacement(a,b) {
  let max=0;
  for(let i=0;i<a.length;i++) max=Math.max(max,Math.abs(a[i]-b[i]));
  return max;
}
test('every posture and muscle clip deforms the reference mesh and is reversible',()=>{
  const keys=new Set();
  for(const region of Object.values(window.AcuStudyData)){
    for(const point of region.points)keys.add(point[1]);
    for(const muscle of region.muscles)keys.add(muscle[4]);
  }
  for(const key of keys){
    rig.set(key,0);
    const start=body.geometry.attributes.position.array.slice();
    rig.set(key,0.5);
    const middle=body.geometry.attributes.position.array.slice();
    assert.ok(displacement(start,middle)>0.5,key+' start');
    rig.set(key,1);
    assert.ok(displacement(middle,body.geometry.attributes.position.array)>0.5,key+' end');
    assert.ok(body.geometry.attributes.normal.array.every(Number.isFinite),key+' normals');
    assert.strictEqual(body.geometry.attributes.restSkin,rest.attributes.position);
    rig.set(key,0);
    assert.deepEqual(body.geometry.attributes.position.array,start,key+' scrub');
  }
  rig.reset();
  assert.strictEqual(body.geometry,rest);
  assert.strictEqual(face.geometry,head);
  assert.deepEqual(rest.attributes.position.array,snapshot);
  assert.equal(api.scene.children.some(m=>m.visible),false);
});
test('selected side raises its hand while the feet and opposite hand remain still',()=>{
  const palm=rig.anchor(new THREE.Vector3(27,81,6));
  const other=rig.anchor(new THREE.Vector3(-27,81,6));
  const foot=rig.anchor(new THREE.Vector3(8,4,10));
  rig.set('abduct',0);
  const [a,b,c]=[palm(),other(),foot()];
  rig.set('abduct',1);
  assert.ok(palm().y>a.y+35 && palm().x>a.x+30);
  assert.ok(other().distanceTo(b)<0.01 && foot().distanceTo(c)<0.01);
  rig.reset();
});
test('head follows cervical rotation, lower leg extends from a seated knee',()=>{
  rig.set('same',0);
  const before=face.geometry.attributes.position.array.slice();
  rig.set('same',1);
  assert.ok(displacement(before,face.geometry.attributes.position.array)>3);
  const ankle=rig.anchor(new THREE.Vector3(8,7,-3));
  rig.set('straight',0);
  const flexed=ankle();
  rig.set('straight',1);
  assert.ok(ankle().y>flexed.y+24 && ankle().z>flexed.z+24);
  rig.reset();
});

test('left anatomy follows every regional clip, rigid bones and reversible muscles',()=>{
  const controls={};
  const document={getElementById:id=>controls[id]??={
    checked:true,value:id==='an-depth'?'all':'20',querySelector:()=>({}),addEventListener(){}
  }};
  vm.runInNewContext(fs.readFileSync(path.join(root,'anatomy.js'),'utf8'),{window,THREE,document});
  api.anatomySource=k=>unpack(model[k][0]).geometry;
  const mat=new THREE.MeshStandardMaterial();
  const atlas=api.anatomy=window.AcuAnatomy.init(api,mat,{landmark:{value:new THREE.Vector3()}});
  const group=api.scene.getObjectByName('motion-anatomy');
  for(const area of ['shoulder','neck','lowback','hip','knee']){
    const data=window.AcuStudyData[area];
    for(const [name,,,,key] of data.muscles){
      atlas.select(area,1,name);
      assert.equal(group.visible,true);
      const muscle=group.getObjectByName(name);
      const read=()=>muscle.geometry.attributes.position.array.slice();
      rig.set(key,0);
      const rest=read();
      for(const t of [.5,1]){
        rig.set(key,t);
        assert.ok(read().every(Number.isFinite));
        assert.ok(displacement(rest,read())>.01,name);
        for(const bone of muscle.parent.children.filter(o=>!data.muscles.some(m=>m[0]===o.name)))
          assert.ok(Math.abs(bone.matrix.determinant()-1)<1e-6,bone.name);
      }
      rig.set(key,0);assert.deepEqual(read(),rest);
    }
    for(const [,key] of data.points){
      atlas.select(area,0,null);rig.set(key,1);assert.ok(group.visible);
    }
  }
  atlas.select(null);rig.reset();
  assert.equal(group.visible,false);assert.equal(mat.opacity,1);
});

test('clinical overlays use valid paths, skin targets and deterministic posed coordinates',()=>{
  vm.runInNewContext(fs.readFileSync(path.join(root,'clinical.js'),'utf8'),{window,THREE});
  const scene=new THREE.Scene(), {data,path:makePath}=window.AcuClinical;
  api.clinical=makePath(scene);
  const group=scene.getObjectByName('clinical-nerve');
  const keys={shoulder:'abduct',neck:'same',lowback:'bend',hip:'hipOut',knee:'flex'};
  const point=new THREE.Vector3();
  function gap([x,y,z]){
    const target=new THREE.Vector3(x,y,z);
    let best=Infinity;
    for(let i=0;i<rest.attributes.position.count;i++)
      best=Math.min(best,point.fromBufferAttribute(rest.attributes.position,i).distanceToSquared(target));
    return Math.sqrt(best);
  }
  for(const [area,key] of Object.entries(keys)){
    const {nerve,root:roots,pain}=data[area];
    for(const row of [...roots,...pain]){
      const chain=row.at(-1);
      assert.ok(chain.length>=2&&chain.length<=6);
      for(const p of chain)assert.ok(gap(p)<p[3]*.65,row[0]);
    }
    for(const [name,,site] of pain){
      assert.ok(window.AcuStudyData[area].muscles.some(m=>m[0]===name));
      assert.ok(gap(site)<.2,name);
    }
    for(const row of nerve){
      api.clinical.set(area,row);
      function positions(t){
        rig.set(key,t);
        return group.children.filter(m=>m.visible).flatMap(m=>[...m.position.toArray(),...m.quaternion.toArray(),m.scale.y]);
      }
      const first=positions(0),last=positions(1);
      assert.ok(group.visible&&last.every(Number.isFinite));
      assert.ok(first.some((x,i)=>Math.abs(x-last[i])>.01),row[0]);
      assert.deepEqual(positions(0),first);
    }
  }
  api.clinical.set(null,null);rig.reset();assert.ok(!group.visible);
});
