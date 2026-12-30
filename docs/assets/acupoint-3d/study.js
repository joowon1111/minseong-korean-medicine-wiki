/* Paint on the original skin, so each patch rotates, scales and occludes
 * with the body. Never modify point coordinates or the pain picker's colors. */
window.AcuStudy = (() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tabs = ['취혈 자세','근육 작용','증상 영역'];
  const types = ['통증','저림','방사통'];
  const inks = ['#9a4821','#156b70','#bd392f','#225fb2','#b65808'];
  function skin() {
    const u = {
      internal:{value:0},landmark:{value:new THREE.Vector3()},
      trace: {value: Array.from({length:7},()=>new THREE.Vector3())},
      radius: {value:1}, kind: {value:0}, span: {value:0}, ink: {value:new THREE.Color()}
    };
    const mat = new THREE.MeshStandardMaterial({color:0xd8d5cb,roughness:0.92,side:THREE.DoubleSide});
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms,u);
      shader.vertexShader = 'attribute vec3 restSkin; varying vec3 skinPos, posed;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n skinPos = restSkin; posed = position;');
      shader.fragmentShader = `varying vec3 skinPos, posed;
        uniform vec3 trace[7],ink,landmark;
        uniform float radius,kind,span,internal;
        `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float nearest = 10000.0, arc = 0.0, running = 0.0;
        for (int j=0; j<6; j++) {
          vec3 v = trace[j+1]-trace[j];
          vec3 p = skinPos-trace[j];
          float t = clamp(dot(p,v)/max(dot(v,v),0.0001),0.0,1.0);
          float dist = length(p-v*t);
          if(dist<nearest){ nearest=dist; arc=running+t*length(v); }
          running+=length(v);
        }
        float d = (kind < 0.5 ? distance(posed,landmark) : nearest)/radius;
        float strength = 1.0-smoothstep(0.1,1.0,d);
        vec3 paint = ink;
        if(kind<0.5){
          strength = 1.0-smoothstep(0.9,1.0,d);
          if(d>0.48 && d<0.71) paint=vec3(1.0);
        }else if(kind<1.5){
          strength=1.0-smoothstep(0.62,1.0,d);
          paint=mix(ink,vec3(0.39,0.17,0.05),smoothstep(0.25,0.95,arc/span));
          if(length(skinPos-trace[0])<1.0 || length(skinPos-trace[6])<1.0) paint=vec3(1.0);
        }else if(kind>2.5 && kind<3.5){
          vec3 grid=fract(skinPos*0.72)-0.5;
          strength=(1.0-smoothstep(0.68,1.0,d))*(0.52+0.48*(1.0-smoothstep(0.27,0.44,length(grid))));
        }else if(kind>3.5){
          float stripe = fract((arc+nearest*0.65)/5.0);
          strength=(1.0-smoothstep(0.48,1.0,d))*(0.55+0.45*smoothstep(0.32,0.75,stripe));
        }
        diffuseColor.rgb=mix(diffuseColor.rgb,paint,strength*(1.0-internal));
      `);
    };
    return {mat, u};
  }
  function init(api,points) {
    const regions = window.AcuStudyData, figure=window.AcuFigure;
    if (!regions || !figure) return;
    const byCode = new Map(points.map(p=>[p.code,p]));
    const original = api.bodyMeshes[0].material;
    const {mat,u} = skin();
    api.anatomy=window.AcuAnatomy?.init(api,mat,u);
    const faceMat=new THREE.MeshStandardMaterial({color:0xaaa9a5,roughness:0.92,side:THREE.DoubleSide});
    api.bodyMeshes.forEach(m=>m.geometry.setAttribute('restSkin',m.geometry.attributes.position));
    const motion=window.AcuRig && window.AcuMotion?.init(api,u.landmark.value);
    const label = $('#study-label'), info = $('#study-info'), items = $('#study-items');
    let region='shoulder', tab=0, item=0, goal, previousView;
    api.clinical=window.AcuClinical?.init(api,mat,u,name=>{
      const index=regions[region].muscles.findIndex(m=>m[0]===name);
      if(index<0)return;
      tab=1;item=index;render(true);
    });
    const control = (k,v,title) => `<button type="button" data-${k}="${v}">${title}</button>`;
    const press = (key,value) => document.querySelectorAll('#pane-study [data-'+key+']').forEach(b=>
      b.setAttribute('aria-pressed',String(b.dataset[key]===String(value))));
    $('#study-regions').innerHTML=Object.keys(regions).map(k=>control('area',k,regions[k].name)).join('');
    $('#study-tabs').innerHTML=tabs.map((s,i)=>control('topic',i,s)).join('');
    function mark(kind, path, r, degrees, title, legend, normal, key) {
      const trace=path.map(a=>new THREE.Vector3(...a));
      u.landmark.value.copy(trace[0]);
      const box=new THREE.Box3().setFromPoints(trace), size=box.getSize(new THREE.Vector3());
      u.trace.value.forEach((v,i)=>v.copy(trace[Math.min(i,trace.length-1)]));
      u.radius.value=r; u.kind.value=kind; u.ink.value.set(inks[kind]);
      u.span.value=Math.max(1,trace.slice(1).reduce((s,v,i)=>s+v.distanceTo(trace[i]),0));
      const dir=degrees*Math.PI/180;
      goal={t:box.getCenter(new THREE.Vector3()),theta:dir,phi:Math.PI/2,
        dist:Math.max(kind===0?55:73,(size.y+2*r)*3.25,(Math.hypot(size.x,size.z)+2*r)*2.8/api.camera.aspect)};
      if (normal) {
        // Look between the legs for medial points, not through the opposite knee.
        const inward=normal.x < -0.55 && trace[0].x>1;
        const z=inward ? normal.z+(normal.z<0 ? -2.8 : 1.8) : normal.z;
        goal.theta=Math.atan2(normal.x,z);
        goal.phi=Math.acos(THREE.MathUtils.clamp(normal.y*0.75,-1,1));
      }
      mat.color.setHex(key ? 0xaaa9a5 : 0xd8d5cb);
      api.faceMeshes.forEach(m=>{m.material=key?faceMat:original;});
      if (motion && key) {
        motion.show(key,trace[Math.floor((trace.length-1)/2)],title,goal.theta,Math.PI/2-goal.phi,kind===0);
      } else {
        motion?.stop();
        api.goTo(goal);
      }
      label.style.setProperty('--swatch',inks[kind]);
      label.innerHTML=`<span><b>${title}</b> · ${legend}</span><button type="button">다시 보기</button>`;
      $('#stage').setAttribute('aria-label',title+' · '+legend+' · 회전 및 확대 가능');
    }
    label.addEventListener('click',e=>{if(e.target.closest('button'))api.goTo(goal);});
    function render(reset=false) {
      const group=regions[region];
      if (reset) {
        const names=[group.points.map(([k])=>esc(byCode.get(k).ko)+' '+k),group.muscles.map(m=>m[0]),types][tab];
        items.innerHTML=names.map((s,i)=>control('entry',i,s)).join('');
      }
      press('area',region); press('topic',tab); press('entry',item);
      api.clinical?.select(region,tab);
      api.anatomy?.select(region,tab,tab===1 ? group.muscles[item][0] : null);
      if (tab===0) {
        const [code,key,note]=group.points[item], p=byCode.get(code);
        const loc=api.INST[api.PINST[p.i][0]];
        const title=esc(p.ko)+' '+code;
        mark(0,[loc.pos.toArray()],1.85,0,title,'경혈 위치',loc.nrm,key);
        info.innerHTML=`<h2>${esc(p.ko)} <small>${esc(p.hz)} · ${code}</small></h2>${figure(key)}
          <p class="study-cue">${note}</p>
          <p class="study-fine">표시된 점은 자세에 따라 피부와 함께 움직입니다. 실제 위치는 뼈와 주름을 기준으로 확인하세요. 불편하면 동작을 멈추세요.</p>
          <a href="${esc(p.href)}" target="_top">${esc(p.ko)} 위치와 해설 →</a>`;
      } else if (tab===1) {
        const [name,start,end,action,key,angle,path]=group.muscles[item];
        mark(1,path,2.85,angle,name,'청록 기시 → 갈색 정지',null,key);
        info.innerHTML=`<h2>${name}</h2><p class="study-cue">${action}</p>${figure(key,action)}
          <dl><dt>기시</dt><dd>${start}</dd><dt>정지</dt><dd>${end}</dd></dl>
          <p class="study-fine">피부만 볼 때는 근육이 지나는 길을 띠로 표시합니다. 그림의 화살표는 관절이 움직이는 방향입니다.</p>`;
      } else {
        const [name,note,angle,r,path]=group.symptoms[item];
        const legend=['붉은 번짐','파란 점무늬','주황 줄무늬'][item];
        mark(2+item,path,r,angle,group.name+' · '+types[item],legend);
        info.innerHTML=`<h2>${name}</h2><p class="study-cue">${note}</p>
          <p>모형의 ${legend}는 ${['통증을 느끼는 곳','저리거나 감각이 무딘 범위','통증이 뻗어 가는 경로'][item]}을 보여 주는 한 가지 예입니다.</p>
          <p class="study-fine">표시된 범위는 사람마다 다릅니다. 원인은 증상의 경과와 진찰 소견을 함께 살펴 판단합니다.</p>
          <button type="button" data-guide>이 부위의 증상별 안내 →</button>`;
      }
    }
    $('#pane-study').addEventListener('click',e=>{
      const b=e.target.closest('button'); if(!b)return;
      const {area,topic,entry,guide}=b.dataset;
      if (guide!==undefined) {
        $('[data-mode="pain"]').click();
        $('#pain-regions [data-region="'+region+'"]').click();
        $('#pain-detail h2').scrollIntoView({block:'nearest'});
        return;
      }
      if (b.getAttribute('aria-pressed')==='true') { if(motion && tab!==2) motion.refocus(); else api.goTo(goal); return; }
      if (area) region=area;
      if (topic!==undefined) tab=Number(topic);
      item=Number(entry||0);
      render(entry===undefined);
    });
    $('button[data-mode="study"]').hidden=false;
    return {
      frame(now) { motion?.frame(now); },
      open(prior,painId) {
        const fromPain=prior==='pain';
        const code=points[api.state.sel]?.code;
        if (fromPain && regions[painId]) {
          region=painId; tab=2; item=0;
        } else if (!fromPain) {
          const area=Object.keys(regions).find(k=>regions[k].points.some(p=>p[0]===code));
          if (area) { region=area; tab=0; item=regions[area].points.findIndex(p=>p[0]===code); }
        }
        previousView={t:api.cam.t.clone(),theta:api.cam.theta,phi:api.cam.phi,dist:api.cam.dist};
        api.bodyMeshes.forEach(m=>{m.material=mat;});
        label.hidden=false;
        $('.panel').scrollTop=0;
        render(true);
      },
      close() {
        api.clinical?.select(null);
        api.anatomy?.select(null);
        motion?.stop();
        label.hidden=true;
        [...api.faceMeshes,...api.bodyMeshes].forEach(m=>{m.material=original;});
        api.goTo(previousView);
      }
    };
  }
  return {init};
})();
