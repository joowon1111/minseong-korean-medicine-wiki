/* One pass on selection. The viewer supplies the only animation clock. */
window.AcuMotion = (() => {
  'use strict';
  const V=THREE.Vector3, rad=Math.PI/180;
  // Name, framing center, horizontal/vertical spans, azimuth, elevation.
  // The framing covers the swept limb as well as its final position.
  const views={
    raise:['앉아서 팔 벌리기',29,130,-2,137,112,35,14],
    rest:['앉아서 어깨 이완',4,132,0,86,86,163,13],
    nod:['고개 살짝 숙이기',1,146,0,58,65,137,10],
    prone:['엎드려 힘 빼기',0,91,-9,195,109,84,47],
    side:['옆으로 누워 다리 굽히기',23,94,14,174,126,177,60],
    sideStraight:['옆으로 누워 다리 펴기',22,94,8,176,114,5,62],
    sit:['앉아서 무릎 굽히기',5,66,43,113,115,57,17],
    bendKnee:['엎드려 무릎 굽히기',4,93,-48,118,87,78,42],
    abduct:['팔 벌리기',31,131,-1,132,110,57,19],
    adduct:['팔 모으기',31,131,-1,132,110,57,19],
    forward:['팔 앞으로 들기',20,127,10,104,104,78,14],
    backward:['팔 뒤로 보내기',20,127,-12,104,104,104,14],
    inward:['위팔 안쪽돌림',20,123,7,100,99,52,24],
    out:['위팔 바깥돌림',20,123,7,100,99,126,36],
    shrug:['어깨 올리기',4,141,-2,72,76,160,14],
    same:['같은 쪽으로 고개 돌리기',0,150,1,68,67,125,19],
    opposite:['반대쪽으로 고개 돌리기',0,150,1,68,67,18,15],
    extendNeck:['고개 뒤로 젖히기',0,148,0,63,62,114,5],
    tilt:['목 옆으로 기울이기',0,148,0,68,65,19,8],
    bend:['몸통 옆으로 기울이기',8,125,0,109,123,167,9],
    extend:['몸통 펴기',0,122,7,92,120,120,7],
    turnAway:['몸통 반대쪽 돌림',0,124,1,104,117,30,25],
    turnTo:['몸통 같은 쪽 돌림',0,124,1,104,117,40,25],
    hipBack:['넓적다리 뒤로 보내기',0,60,-9,91,132,120,5],
    hipOut:['넓적다리 벌리기',17,61,-2,113,140,154,5],
    hipRotate:['넓적다리 바깥돌림',6,52,2,81,130,124,24],
    hipFront:['넓적다리 앞으로 들기',5,59,18,116,136,65,6],
    straight:['무릎 펴기',6,62,44,120,132,30,39],
    flex:['무릎 굽히기',4,101,-44,118,101,70,38]
  };
  function init(api,landmark) {
    const $=s=>document.querySelector(s);
    const stage=$('#stage'), dock=$('#motion-dock');
    const play=$('#motion-play'), seek=$('#motion-seek'), speed=$('#motion-speed');
    const percent=$('#motion-progress'), title=$('#motion-title'), buttons=$('#motion-views');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let rig, key, focus, preset, elapsed=0, playing=false, startAt=0, last=0, scale=1, view=0;
    const duration=3400;
    function pause() {
      playing=false;
      play.textContent=elapsed>=1?'다시 재생':'재생';
      play.dataset.running='false';
    }
    function resume(delay=0) {
      if(elapsed>=1) apply(0);
      playing=true;startAt=performance.now()+delay;last=startAt;
      play.textContent='일시정지';play.dataset.running='true';
    }
    function apply(progress) {
      elapsed=Math.min(1,Math.max(0,progress));
      const before=view===1?focus():null;
      rig.set(key,elapsed*elapsed*(3-2*elapsed));
      landmark.copy(focus());
      api.anatomy?.follow();
      if(before) api.track(landmark.clone().sub(before));
      seek.value=Math.round(100*elapsed);
      percent.textContent=seek.value+'%';
      if(elapsed===1)pause();
    }
    function frame(now) {
      if(!key || !playing || now<=startAt)return;
      const delta=now-last;
      if (delta<30) return;
      last=now;
      apply(elapsed+Math.min(160,delta)*scale/duration);
    }
    function look(n,ms=440) {
      view=n;
      let [,x,y,z,width,height,yaw,elev]=preset;
      const lying=['prone','bendKnee','side','sideStraight','flex'].includes(key);
      if(n===2) {
        x=0;y=88;z=0;width=148;height=201;
        if(lying){width=204;height=115;z=key.startsWith('side')?14:0;}
        else if(['sit','straight','rest','raise','nod'].includes(key)){z=26;width=169;}
      }
      if(n===1) {
        width=height=36;yaw=focus.yaw;elev=focus.elev;
      }
      const c=$('#gl');
      api.goTo({t:n===1?focus():new V(x,y,z),theta:yaw*rad,phi:(90-elev)*rad,
        dist:Math.max(height*1.94,width*1.94*c.clientHeight/Math.max(c.clientWidth,1))},ms);
      for(const b of buttons.children)b.setAttribute('aria-pressed',String(Number(b.value)===view));
    }
    function stop() {
      pause(); key=null;view=0;
      stage.classList.remove('moving');
      buttons.hidden=dock.hidden=true;
      rig?.reset();
    }
    function show(next,anchor,name,yaw,elevation,isPoint) {
      if(!views[next]){stop();return;}
      if(!rig)rig=window.AcuRig.init(api);
      key=next; view=0;
      preset=views[key].slice();
      // Some landmarks share a motion but are on opposite surfaces.
      if(key==='raise' && name.includes('TE14'))preset[6]=148;
      if(key==='sit' && name.includes('SP9')) {preset[6]=-30;preset[7]=12;}
      if(key==='rest' && name.includes('GB21')) {preset[6]=136;preset[7]=42;}
      if(key==='sit' && name.includes('SP10')) {preset[6]=-24;preset[7]=32;}
      if(key==='adduct' && yaw>rad*90)preset[6]=148;
      if(key==='hipOut' && yaw<rad*100)preset[6]=43;
      if(key==='abduct' && yaw>rad*100)preset[6]=148;
      stage.classList.add('moving');
      buttons.hidden=dock.hidden=false;
      title.textContent=name+' · '+views[key][0];
      seek.setAttribute('aria-label',views[key][0]+' 진행률');
      $('#motion-legend').textContent=isPoint?'경혈 위치':'청록 기시 → 갈색 정지';
      api.anatomy?.legend();
      focus=rig.anchor(anchor);
      focus.yaw=yaw/rad;focus.elev=elevation/rad;
      if(key==='prone'||key==='bendKnee') {focus.yaw=86;focus.elev=68;}
      if(key.startsWith('side')){focus.yaw=key==='side'?175:8;focus.elev=68;}
      if(key==='sit'){
        focus.yaw=name.includes('SP9')?-29:42;focus.elev=35;
        if(name.includes('SP10')){focus.yaw=-22;focus.elev=65;}
      }
      if(key==='straight'){focus.yaw=28;focus.elev=48;}
      if(key==='flex'){focus.yaw=73;focus.elev=58;}
      if(key==='raise'){focus.elev=44;}
      if(key==='hipOut' && yaw<rad*100){focus.yaw=49;focus.elev=22;}
      if(key==='out'){focus.yaw=143;focus.elev=18;}
      apply(0);pause();look(0);
      api.showStage();
      if(!reduced.matches && !document.hidden)resume(490);
    }
    play.addEventListener('click',()=>playing?pause():resume());
    seek.addEventListener('input',()=>{pause();apply(Number(seek.value)/100);pause();});
    speed.addEventListener('click',()=>{
      scale=scale===1?0.5:1;
      speed.textContent=scale+'×';
      speed.setAttribute('aria-pressed',String(scale!==1));
    });
    buttons.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(b)look(Number(b.value));
    });
    $('#motion-restart').addEventListener('click',()=>{pause();apply(0);pause();});
    const manual=()=>{
      if(!key)return;
      view=-1;
      for(const b of buttons.children)b.setAttribute('aria-pressed','false');
    };
    $('#gl').addEventListener('pointerdown',manual);
    $('#gl').addEventListener('wheel',manual,{passive:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
    reduced.addEventListener?.('change',()=>{if(reduced.matches)pause();});
    new ResizeObserver(()=>{if(key && view!==-1)look(view,120);}).observe(stage);
    return {frame,show,stop,refocus:()=>{if(key)look(0);}};
  }
  return {init};
})();
