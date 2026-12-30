// Left-side teaching examples in the model's neutral coordinates. Nerve
// paths are schematic centre lines, not a segmentation or a depth guide.
// Skin fields use variable radii. The last point is repeated in the shader.
window.AcuClinical=(()=>{
  'use strict';
  const data={
    shoulder:{
      nerve:[
        ['액와신경','겨드랑이 뒤쪽에서 위팔뼈 외과목을 돌아 삼각근으로 이어집니다.',[[12,137,1],[14,134,0],[16,134,-3],[18,134,-5],[21,134,-5],[22,133,-3]]],
        ['견갑상신경','견갑절흔을 지나 극상와에 이르고, 견갑극 가쪽을 돌아 극하와로 내려갑니다.',[[6,144,0],[10,142,-1],[13,141,-3],[12,141,-6],[15,139,-6],[14,136,-7],[11,134,-9]]]
      ],
      root:[
        ['C4 · 어깨 위','목 아래에서 어깨 끝과 견봉쇄골관절 부근까지 살펴보세요.',[[7,147,-4,3],[11,144,-4,3.7],[16,144,-3,3.3]]],
        ['C5 · 위팔 가쪽','삼각근 바깥쪽에서 팔꿈치 가쪽까지 이어지는 예입니다.',[[22,137,-3,3.5],[24,131,-3,4],[25,121,-3,3.6],[26.5,112,-3.5,2.8]]]
      ],
      pain:[
        ['극하근','어깨뼈 뒤쪽의 한 지점에서 어깨 앞쪽과 위팔 가쪽으로 통증을 느끼는 예입니다.',[12.3,133.4,-13.7],[[19,137,3,4],[22,132,2,4],[24,126,0,3.7],[25,120,-1,3]]]
      ],
      refs:['PMC4579741','PMC5608664']
    },
    neck:{
      nerve:[
        ['대후두신경','제2경추 뒤가지에서 나와 뒤통수 안쪽을 따라 정수리 쪽으로 올라갑니다.',[[2,152,-5],[3,151,-7],[3,155,-8],[3,158,-11],[3,163,-11],[3,167,-8],[2,170,-5]]],
        ['소후두신경','흉쇄유돌근 뒤쪽 경계를 따라 귓바퀴 뒤로 올라갑니다.',[[4,147,-2],[5,150,-3],[6,153,-4],[6,157,-5],[6,161,-6]]]
      ],
      root:[
        ['C2 · 뒤통수','뒤통수와 귀 뒤쪽 위의 감각을 살펴보세요.',[[2,161,-12,4],[5,160,-10,3.5],[6,158,-6,3]]],
        ['C3 · 목 옆','목 옆에서 쇄골 위 오목에 이르는 영역입니다.',[[5,153,-3,3],[6,149,-2,3.2],[7,145,1,3]]],
        ['C4 · 어깨 위','목과 어깨가 만나는 곳에서 어깨 끝으로 이어집니다.',[[7,147,-4,3],[11,144,-4,3.7],[16,144,-3,3.3]]]
      ],
      pain:[
        ['상부 승모근','어깨 윗부분에서 목 옆을 따라 귀 뒤와 관자 부근으로 번지는 예입니다.',[10.2,145.6,-6.9],[[6,149,-5,2.6],[6,154,-5,2.8],[7,158,-4,2.6],[7,161,0,3],[6.4,161,2,2.5]]]
      ],
      refs:['NBK542213','PMC3056016']
    },
    lowback:{
      nerve:[
        ['상둔피신경','등허리근막을 지나 엉덩뼈능선을 넘어 엉덩이 위쪽 피부로 이어집니다.',[[3,111,-6],[5,106,-8],[7,102,-9],[8,99,-11],[9,95,-12],[10,92,-12]]],
        ['중둔피신경','엉치뼈 뒤쪽에서 천장관절 부근을 지나 엉덩이 안쪽 피부로 이어집니다.',[[2,96,-9],[4,95,-10],[5,93,-12],[6,90,-13],[6,87,-13]]]
      ],
      root:[
        ['L2 · 넓적다리 앞','허리 신경근과 연결되는 넓적다리 앞쪽의 대표 영역입니다. 모형을 정면으로 돌려 보세요.',[[11,82,5,5],[10,75,6,5],[9,68,6,4.5]]],
        ['L3 · 무릎 안쪽','허벅지 아래쪽에서 무릎 안쪽으로 이어집니다.',[[8,65,6,4.2],[6,58,5,4],[5,52,3,3.5],[4,47,1,3]]],
        ['L5 · 정강이 가쪽','정강이 앞가쪽에서 발등으로 이어집니다. 전신 시점에서 살펴보세요.',[[13,39,-2,3.4],[13,31,-1,3.5],[11,21,-1,3],[10,11,0,3],[9,6,5,3],[8,4,10,2.7]]]
      ],
      pain:[
        ['요방형근','허리 옆 깊은 곳에서 엉덩뼈능선과 천장관절 부근으로 이어지는 예입니다.',[6.9,107.6,-9.3],[[11,101,-8,3.6],[7,100,-11,4],[4,96,-12,4.5],[4,92,-13,3]]]
      ],
      refs:['PMC4794535','PMC5046974']
    },
    hip:{
      nerve:[
        ['좌골신경','이상근 아래를 지나 큰돌기와 궁둥뼈결절 사이에서 허벅지 뒤로 내려가는 대표 경로입니다.',[[4,94,-4],[7,90,-6],[9,85,-7],[10,80,-7],[10,70,-6],[9,60,-5],[8,51,-5]]],
        ['후대퇴피신경','엉덩이 주름 아래에서 넓적다리 뒤쪽 피부를 따라 내려갑니다.',[[6,91,-5],[7,86,-8],[7,81,-10],[8,75,-10],[8,66,-9],[8,55,-8],[8,48,-7]]]
      ],
      root:[
        ['S2 · 넓적다리 뒤','허벅지 뒤쪽에서 오금 중앙에 이르는 대표 영역입니다.',[[8,81,-11,4],[8,73,-10,4.5],[9,60,-9,4],[8,48,-8,3.5]]],
        ['S1 · 종아리 뒤가쪽','종아리 뒤가쪽에서 발 가쪽으로 이어집니다. 전신 시점에서 확인하세요.',[[12,41,-7,3.5],[12,33,-9,4],[11,24,-8,3],[11,13,-6,3],[12,6,-4,3],[13,3,4,2.5]]]
      ],
      pain:[
        ['대둔근','엉덩이 아래쪽의 한 지점에서 볼기와 엉치뼈 아래쪽에 통증을 느끼는 예입니다.',[7.1,85.7,-12.8],[[3,89,-13,4],[8,91,-14,5.5],[11,94,-12,4.5]]]
      ],
      refs:['PMC13692509','PMC5733974']
    },
    knee:{
      nerve:[
        ['총비골신경','오금 가쪽에서 대퇴이두근 힘줄 안쪽을 따라 비골두 뒤를 지나 비골목을 감쌉니다.',[[9,55,-5],[10,50,-6],[11,46,-5],[12,44,-5],[13,42,-4],[13,40,-2],[12,39,-1]]],
        ['경골신경','오금 가운데에서 장딴지근 두 갈래 사이를 지나 종아리 뒤쪽 깊은 곳으로 이어집니다.',[[8,54,-5],[8,48,-6],[8,43,-5],[8,38,-5],[8,31,-5],[8,24,-5]]]
      ],
      root:[
        ['L3 · 무릎 안쪽','허벅지 앞안쪽과 무릎 안쪽을 살펴보세요.',[[8,65,6,4.2],[6,58,5,4],[5,52,3,3.5],[4,47,1,3]]],
        ['L4 · 정강이 안쪽','무릎 안쪽 아래에서 안쪽 복사뼈 부근까지 이어집니다.',[[4,45,0,3],[4,37,0,3],[5,27,-1,2.7],[6,16,-2,2.5],[4,8,-3,2.4]]],
        ['S2 · 오금','허벅지 뒤쪽과 오금 가운데를 살펴보세요.',[[8,81,-11,4],[8,73,-10,4.5],[9,60,-9,4],[8,48,-8,3.5]]]
      ],
      pain:[
        ['내측광근','무릎 위 안쪽에서 무릎뼈 앞과 안쪽으로 이어지는 예입니다.',[4.3,54.7,3.7],[[6,49,4,3],[7,47,4,3.4],[6,45,3,2.6]]],
        ['외측광근','허벅지 바깥쪽에서 무릎 가쪽으로 통증이 퍼지는 예입니다.',[15.2,61.4,1],[[13,53,0,3.4],[13,48,-1,3.5],[12,45,-2,2.8]]]
      ],
      refs:['NBK532968','PMC6829001']
    }
  };
  // END DATA
  const V=THREE.Vector3;
  const field=()=>({value:Array.from({length:6},()=>new THREE.Vector4())});
  function paint(mat,u){
    const base=mat.onBeforeCompile;
    Object.assign(u,{derma:field(),referral:field(),triggerSite:{value:new V()},layers:{value:new THREE.Vector2()}});
    mat.onBeforeCompile=shader=>{
      base(shader);
      shader.fragmentShader=`
        uniform vec4 derma[6], referral[6];
        uniform vec3 triggerSite;
        uniform vec2 layers;
        float skinBand(vec3 p,vec4 chain[6]){
          float nearestBand=1000.0;
          for(int i=0;i<5;i++){
            vec3 v=chain[i+1].xyz-chain[i].xyz;
            vec3 offset=p-chain[i].xyz;
            float t=clamp(dot(offset,v)/max(dot(v,v),0.0001),0.0,1.0);
            nearestBand=min(nearestBand,length(offset-t*v)/max(0.01,mix(chain[i].w,chain[i+1].w,t)));
          }
          return nearestBand;
        }
      `+shader.fragmentShader.replace('#include <alphamap_fragment>',`
        #include <alphamap_fragment>
        if(layers.x>0.5){
          float mask=1.0-smoothstep(0.5,1.0,skinBand(skinPos,derma));
          vec3 grain=fract(skinPos*0.65)-0.5;
          float dots=1.0-smoothstep(0.24,0.42,length(grain));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.025,.23,.77),mask*(.54+.44*dots));
          diffuseColor.a=max(diffuseColor.a,mask*.78);
        }
        if(layers.y>0.5){
          float spread=1.0-smoothstep(.14,1.0,skinBand(skinPos,referral));
          float r=length(skinPos-triggerSite);
          float mark=1.0-smoothstep(1.25,1.43,r);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.05,.08),spread*.8);
          diffuseColor.rgb=mix(diffuseColor.rgb,r>.48&&r<.85?vec3(1.):vec3(.54,.005,.025),mark);
          diffuseColor.a=max(diffuseColor.a,max(mark,spread*.82));
        }
      `);
    };
  }
  // One reusable polyline of cylinders and joint caps. Keep the nerve visible
  // through skin and bone. Segment transforms share the player's easing.
  function path(scene){
    const group=new THREE.Group(),up=new V(0,1,0),delta=new V();
    group.name='clinical-nerve';group.visible=false;scene.add(group);
    const material=new THREE.MeshBasicMaterial({color:0xf4ac19,transparent:true,depthTest:false,depthWrite:false});
    const cylinder=new THREE.CylinderGeometry(.31,.31,1,10),sphere=new THREE.SphereGeometry(.32,10,8);
    function mesh(g){const m=new THREE.Mesh(g,material);m.renderOrder=7;group.add(m);return m;}
    const dots=Array.from({length:7},()=>mesh(sphere)),links=dots.slice(1).map(()=>mesh(cylinder));
    let points=[],q,transform;
    function update(){
      if(!group.visible||!q)return;
      points.forEach(({p,w},i)=>{
        const v=transform(dots[i].position.copy(p),w,q);
        if(!i)return;
        const prev=dots[i-1].position,link=links[i-1];
        link.position.lerpVectors(prev,v,.5);
        link.scale.y=delta.subVectors(v,prev).length();
        link.quaternion.setFromUnitVectors(up,delta.normalize());
      });
    }
    function set(region,row){
      group.visible=!!row;
      if(!row)return;
      points=row[2].map(([x,y,z])=>{
        const w={s:1,axilla:0};
        const smooth=(a,b,t)=>{const k=Math.max(0,Math.min(1,(t-a)/(b-a)));return k*k*(3-2*k);};
        w.head=smooth(143,154,y)*smooth(13,6,x);
        w.spine=smooth(94,121,y);
        if(region==='shoulder'||region==='neck'){
          w.shoulder=smooth(5,15,x);
          w.arm=region==='shoulder' ? (row===data.shoulder.nerve[0]?smooth(13,20,x):.23*smooth(6,14,x)) : 0;
        }
        if(region==='hip'||region==='knee'){
          w.thigh=smooth(99,79,y);w.shin=smooth(54,40,y);
        }
        return {p:new V(x,y,z),w};
      });
      dots.forEach((m,i)=>m.visible=i<points.length);
      links.forEach((m,i)=>m.visible=i+1<points.length);
      update();
    }
    return {set,pose(next,fn){q=next;transform=fn;update();}};
  }
  function init(api,mat,u,choose){
    paint(mat,u);
    const line=path(api.scene),panel=document.getElementById('clinical');
    const find=id=>panel.querySelector('#cl-'+id);
    const keys=['nerve','root','pain'];
    let region;
    function fill(field,coords){
      field.value.forEach((v,i)=>v.set(...coords[Math.min(i,coords.length-1)]));
    }
    function refresh(){
      const group=data[region];
      const [nerve,root,pain]=keys.map(k=>group?.[k][Number(find(k).value)]);
      line.set(region,nerve);
      u.layers.value.set(+!!root,+!!pain);
      if(root)fill(u.derma,root[2]);
      if(pain){fill(u.referral,pain[3]);u.triggerSite.value.set(...pain[2]);}
      for(const [i,row] of [nerve,root,pain].entries()){
        const note=find(keys[i]+'-note');
        note.hidden=!row;note.textContent=row?.[1]||'';
      }
      find('match').hidden=!pain;
      if(pain)find('match').textContent=pain[0]+' 동작으로 보기';
      find('clear').disabled=!(nerve||root||pain);
    }
    function clear(){
      keys.forEach(k=>find(k).value='-1');
      refresh();
    }
    panel.addEventListener('click',e=>e.stopPropagation());
    panel.addEventListener('change',refresh);
    find('clear').onclick=clear;
    find('match').onclick=()=>choose(data[region].pain[Number(find('pain').value)][0]);
    return {pose:line.pose,select(area,tab){
      panel.hidden=!data[area]||tab===2;
      if(panel.hidden){region=null;clear();return;}
      if(area===region)return;
      region=area;
      const group=data[area];
      for(const k of keys){
        const select=find(k);
        select.replaceChildren(new Option('표시 안 함','-1'),...group[k].map(([name],i)=>new Option(name,String(i))));
      }
      const [anatomy,pain]=group.refs;
      const link=id=>id.startsWith('PMC')?'https://pmc.ncbi.nlm.nih.gov/articles/'+id+'/':'https://www.ncbi.nlm.nih.gov/books/'+id+'/';
      find('source').href=link(anatomy);find('study').href=link(pain);
      clear();
    }};
  }
  return {init,data,path};
})();
