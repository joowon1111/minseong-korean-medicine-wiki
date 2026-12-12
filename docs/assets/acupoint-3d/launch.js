/* Start the large 3D assets only on the requested map, preserving instant navigation. */
(function () {
  'use strict';
  const ready = new WeakSet();
  const listeners = new Map();
  const regions = new Set(['head','jaw','neck','shoulder','elbow','wrist','back','chest','abdomen','lowback','hip','thigh','knee','calf','ankle','foot']);
  const limits = {LU:11,LI:20,ST:45,SP:21,HT:9,SI:19,BL:67,KI:27,PC:9,TE:23,GB:44,LR:14,GV:28,CV:24};
  function validCode(value) {
    const match = /^(LU|LI|ST|SP|HT|SI|BL|KI|PC|TE|GB|LR|GV|CV)([1-9][0-9]?)$/.exec(value || '');
    return match && Number(match[2]) <= limits[match[1]] ? value : null;
  }
  function validSymptomIndex(value) {
    const n=Number(value);
    // The embedded explorer validates membership in the chosen region.
    return /^(0|[1-9][0-9]*)$/.test(value || '') && Number.isSafeInteger(n) ? n : -1;
  }
  function init() {
    for (const [root,handler] of listeners) if (!root.isConnected) { window.removeEventListener('message',handler); listeners.delete(root); }
    document.querySelectorAll('[data-acupoint-3d]').forEach(root => {
      if (ready.has(root)) return;
      ready.add(root);
      const frame=root.querySelector('[data-map-frame]'), start=root.querySelector('[data-map-start]');
      const fullscreen=root.querySelector('[data-map-fullscreen]'), direct=root.querySelector('[data-map-direct]');
      const status=root.querySelector('[data-map-status]');
      const painStart=root.querySelector('[data-map-pain]');
      const params=new URL(location.href).searchParams;
      let code=validCode(params.get('point')), pain=false;
      // Every page visit starts with acupoints; pain mode is an explicit button action.
      const initialUrl=new URL(location.href);
      ['mode','region','symptom'].forEach(k=>initialUrl.searchParams.delete(k));
      if(initialUrl.href!==location.href) history.replaceState(null,'',initialUrl);
      let region=regions.has(params.get('region')) ? params.get('region') : '';
      let symptom=validSymptomIndex(params.get('symptom'));
      // Preserve a shared pain destination for model failure while starting in acupoints.
      if (params.get('mode') === 'pain' && region) {
        frame.dataset.painRegion=region;
        frame.dataset.painSymptom=String(symptom);
      }
      function target() {
        const url=new URL('/assets/acupoint-3d/index.html?v=20261207-regions',location.origin);
        if(pain) { url.searchParams.set('mode','pain'); if(region) url.searchParams.set('region',region); if(symptom>=0) url.searchParams.set('symptom',String(symptom)); }
        else if(code) url.searchParams.set('point',code);
        return url;
      }
      function open() {
        if (frame.hasAttribute('src')) return;
        frame.src=target().href; frame.hidden=false; start.hidden=true; if(painStart) painStart.hidden=true; fullscreen.hidden=false;
        status.textContent='모형을 불러오는 중입니다. 경혈 또는 통증 부위를 선택할 수 있습니다.';
      }
      direct.href=target().href;
      start.addEventListener('click',open);
      if(painStart) painStart.addEventListener('click',()=>{pain=true;code=null;direct.href=target().href;open();});
      frame.addEventListener('load',()=>{status.textContent='‘경혈 찾기’ 또는 ‘통증 부위로 찾기’를 선택하세요. 몸을 돌려 부위를 누르거나 이름 버튼으로 찾을 수 있습니다.';});
      fullscreen.addEventListener('click',async()=>{try {if(root.requestFullscreen) await root.requestFullscreen();else window.open(target().href,'_blank','noopener');}catch(_){status.textContent='전체 화면을 열 수 없습니다. ‘넓은 화면으로 열기’를 이용하세요.';}});
      const onMessage=event=>{
        if(!root.isConnected) {window.removeEventListener('message',onMessage);listeners.delete(root);return;}
        if(event.origin!==location.origin || event.source!==frame.contentWindow) return;
        const url=new URL(location.href);
        if(event.data?.type==='minseong-acupoint-select') {
          const next=validCode(event.data.code); if(!next) return;
          code=next;pain=false;region='';symptom=-1;
          ['mode','region','symptom'].forEach(k=>url.searchParams.delete(k));url.searchParams.set('point',code);
        } else if(event.data?.type==='minseong-pain-select') {
          if(event.data.region!=='' && !regions.has(event.data.region)) return;
          const n=event.data.symptom; if(!Number.isSafeInteger(n) || n < -1) return;
          pain=true;code=null;region=event.data.region;symptom=n;
          ['point','region','symptom'].forEach(k=>url.searchParams.delete(k));url.searchParams.set('mode','pain');
          if(region) url.searchParams.set('region',region);if(symptom>=0) url.searchParams.set('symptom',String(symptom));
        } else return;
        history.replaceState(null,'',url);
        direct.href=target().href;
      };
      window.addEventListener('message',onMessage);
      listeners.set(root,onMessage);
      open();
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
  if(typeof document$!=='undefined') document$.subscribe(init);
})();
