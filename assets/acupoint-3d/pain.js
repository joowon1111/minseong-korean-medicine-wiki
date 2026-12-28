/* Body-region navigation uses the existing archive, not a diagnostic score. */
(function (root) {
  'use strict';
  const condition = (slug, label) => ({ href: '/conditions/' + slug + '/', label });
  const symptom = (text, ...links) => ({ text, links });
  const article = (href, label) => ({ href, label });
  const regions = [
    { id: 'head', label: '머리', at: [0,163,3], symptoms: [
      symptom('머리가 욱신거리고 메스꺼워요', condition('migraine','편두통의 증상·치료 보기')),
      symptom('머리를 띠처럼 조이고 목·어깨도 뻐근해요', condition('tension-headache','긴장형두통 보기')),
      symptom('목에서 뒤통수로 통증이 올라와요', condition('cervicogenic-headache','경추성두통 보기'), condition('occipital-neuralgia','후두신경통과 비교하기'))
    ], safety: '갑자기 벼락 치듯 시작한 두통, 마비·말 어눌함·의식 변화가 동반되면 119 또는 응급진료를 우선하세요.', guide: 'headache' },
    { id: 'jaw', label: '턱·얼굴', at: [5,155,4], symptoms: [
      symptom('입을 벌리거나 씹을 때 턱이 아파요', condition('temporomandibular-disorder','턱관절장애의 감별·치료 보기')),
      symptom('아침에 턱이 뻐근하고 이를 꽉 물어요', condition('jaw-clenching-bruxism','이갈이·이악물기 보기')),
      symptom('얼굴이 전기 오듯 짧게 찌릿해요', condition('trigeminal-neuralgia','삼차신경통 보기'), condition('facial-pain','안면통증 원인 비교하기')),
      symptom('턱이 걸리고 입을 벌리거나 다물기 어려워요', condition('temporomandibular-disorder','턱 잠김·입 벌어짐 제한의 평가와 관리 보기'))
    ], guide: 'temporomandibular-disorder' },
    { id: 'neck', label: '목·뒷목', at: [0,146,-3], symptoms: [
      symptom('목이 뻣뻣하고 돌릴 때 아파요', condition('neck-pain','목통증의 원인·치료 보기')),
      symptom('목에서 어깨·팔까지 아프고 저려요', condition('cervical-disc-herniation','목디스크·경추 신경근병증 보기'), condition('arm-numbness','팔·손 저림 비교하기'), condition('thoracic-outlet-symptoms','팔을 들 때 심해지는 저림·흉곽출구 증상 보기')),
      symptom('교통사고 뒤 목이 아프고 뻣뻣해요', condition('traffic-accident-sequelae','교통사고 후유증과 경과 보기'))
    ], guide: 'neck-pain' },
    { id: 'shoulder', label: '어깨', at: [20,138,0], symptoms: [
      symptom('팔을 들거나 옷을 입을 때 어깨가 아파요', condition('overhead-shoulder-pain','팔 들 때 어깨통증 보기'), condition('rotator-cuff-pain','회전근개 통증 비교하기')),
      symptom('팔이 굳어서 뒤로 돌리기도 힘들어요', condition('frozen-shoulder','오십견의 가동범위·치료 보기')),
      symptom('어깨가 밤에 아프고 옆으로 눕기 힘들어요', condition('shoulder-pain','어깨통증의 원인·치료 보기')),
      symptom('넘어지거나 다친 뒤 어깨에 힘이 빠지고 팔을 들기 어려워요', condition('rotator-cuff-pain','외상 뒤 회전근개·골절·탈구 감별과 진료 시점 보기'))
    ], guide: 'shoulder-pain' },
    { id: 'elbow', label: '팔꿈치·팔', at: [24,113,0], symptoms: [
      symptom('물건을 들거나 쥘 때 팔꿈치 바깥쪽이 아파요', condition('tennis-elbow','테니스엘보 보기')),
      symptom('팔꿈치 안쪽이 아프고 손을 쓰면 심해져요', condition('golfer-elbow','골프엘보 보기')),
      symptom('팔에서 손가락까지 저리고 찌릿해요', condition('arm-numbness','팔·손 저림의 분포와 원인 보기'), condition('thoracic-outlet-symptoms','팔을 들 때 심해지는 저림·흉곽출구 증상 보기')),
      symptom('팔꿈치를 굽히면 약지·새끼손가락이 저려요', article('/nerve-entrapment/ulnar-entrapment/','척골신경 포착의 감별·치료·손 기능 회복 보기'))
    ], safety: '한쪽 팔이 갑자기 붓거나 파래지면 즉시 응급실로 가세요. 손이 갑자기 차고 창백하며 심하게 아프거나 갑작스러운 숨참·가슴통증이 있으면 119에 연락하세요.', guide: 'arm-numbness' },
    { id: 'wrist', label: '손목·손', at: [27,87,3], symptoms: [
      symptom('손목을 짚거나 움직일 때 아파요', condition('wrist-pain','손목통증 보기')),
      symptom('엄지 쪽 손목이 아프고 들 때 불편해요', condition('dequervain','드퀘르벵 건초염 보기')),
      symptom('밤에 손이 저리고 손을 털면 덜해요', condition('carpal-tunnel','손목터널증후군 보기')),
      symptom('손가락을 굽혔다 펼 때 걸려요', condition('trigger-finger','방아쇠수지 보기')),
      symptom('손목 새끼손가락 쪽이 비틀거나 짚을 때 아파요', article('/conditions/wrist-pain/#tfcc','TFCC·척측 손목통증의 평가와 재활 보기')),
      symptom('손가락 관절이 붓고 아침에 오래 뻣뻣해요', condition('rheumatoid-arthritis','손가락 관절 부종·염증성 관절염 감별 보기'), condition('morning-stiffness','아침강직의 지속시간과 원인 비교하기'))
    ], guide: 'wrist-pain' },
    { id: 'back', label: '등·날개뼈', at: [0,127,-12], back: true, symptoms: [
      symptom('날개뼈 사이와 등이 뻐근해요', condition('thoracic-back-pain','등통증·흉추통증 보기'), condition('scapular-pain','견갑골 주변 통증 보기')),
      symptom('갈비뼈를 따라 띠 모양으로 찌릿해요', condition('intercostal-neuralgia','늑간신경통 보기')),
      symptom('한쪽 피부가 화끈거리고 물집이 생겼어요', condition('shingles','대상포진 보기'))
    ], guide: 'thoracic-back-pain' },
    { id: 'chest', label: '가슴·갈비뼈', at: [0,130,11], symptoms: [
      symptom('가슴이 답답하고 조이는 느낌이에요', condition('chest-tightness','가슴답답함의 원인·위험신호 보기')),
      symptom('갈비뼈를 따라 아프거나 찌릿해요', condition('intercostal-neuralgia','늑간신경통 보기'), condition('thoracic-back-pain','등·흉곽 통증과 비교하기')),
      symptom('옆구리와 갈비뼈 아래가 아파요', condition('flank-pain','옆구리통증의 원인 보기')),
      symptom('누르거나 몸을 돌리고 숨을 깊이 쉴 때 갈비뼈가 아파요', condition('intercostal-neuralgia','흉벽·갈비뼈 통증의 감별·위험신호·회복운동 보기'))
    ], safety: '가슴 통증·압박감에 숨참·식은땀·실신이 동반되면 119 또는 응급진료를 우선하세요.', guide: 'chest-tightness' },
    { id: 'abdomen', label: '배·아랫배', at: [0,110,11], symptoms: [
      symptom('배가 아프고 쥐어짜는 느낌이에요', condition('abdominal-pain','복통의 위치·원인·위험신호 보기')),
      symptom('식후에 더부룩하고 명치가 불편해요', condition('dyspepsia','소화불량 보기')),
      symptom('생리할 때 아랫배가 아파요', condition('dysmenorrhea','생리통·월경통 보기')),
      symptom('배가 아프면서 설사·변비가 반복되고 배변 전후로 달라져요', condition('ibs','배변 관련 복통·과민성대장증후군 감별과 관리 보기'))
    ], safety: '갑작스러운 극심한 복통, 실신·의식 저하, 피를 토함·검은변·많은 혈변이 있으면 119 또는 응급실로 가세요. 임신 가능성이 있고 아랫배 통증과 질출혈·심한 어지럼이 함께 있어도 즉시 응급 평가를 받으세요.',
    safetySameDay: '오른쪽 아랫배로 모이며 심해지는 통증, 발열·황달, 반복 구토·소변 감소가 있으면 오늘 진료받으세요.',
    safetyAnchor: '_2', guide: 'abdominal-pain' },
    { id: 'lowback', label: '허리', at: [0,108,-10], back: true, symptoms: [
      symptom('허리를 삐끗했거나 움직일 때 아파요', condition('low-back-pain','허리통증·요통의 원인·치료 보기')),
      symptom('허리에서 다리까지 저리고 당겨요', condition('lumbar-disc-herniation','허리디스크 보기'), condition('sciatica','좌골신경통 보기')),
      symptom('걸으면 다리가 아프고 쉬면 나아져요', condition('standing-leg-back-pain','서거나 걸을 때 허리·다리 통증 보기'), condition('lumbar-spinal-stenosis','요추관협착증 비교하기')),
      symptom('오래 앉아 있으면 허리가 아파요', condition('low-back-pain-sitting','앉을 때 허리통증 보기'))
    ], safety: '새로운 대소변 조절 이상, 회음부 감각저하, 빠르게 진행하는 다리 힘 빠짐은 응급 평가가 필요합니다.', guide: 'low-back-pain' },
    { id: 'hip', label: '골반·엉덩이', at: [12,89,-9], back: true, symptoms: [
      symptom('엉덩이가 깊숙이 아프고 앉으면 심해져요', condition('buttock-pain','엉덩이통증 보기'), condition('piriformis-syndrome','이상근증후군과 비교하기')),
      symptom('사타구니·고관절이 아프고 다리 돌리기가 힘들어요', condition('hip-pain','고관절통증 보기')),
      symptom('골반이나 회음부가 묵직하고 아파요', condition('pelvic-pain','골반통의 원인 비교하기')),
      symptom('옆으로 눕거나 계단을 오를 때 엉덩이 바깥쪽이 아파요', { href: '/conditions/hip-pain/#lateral-hip-rehab', label: '옆엉덩이 통증의 감별·단계별 재활 보기' })
    ], guide: 'hip-pain' },
    { id: 'thigh', label: '허벅지', at: [8,66,5], symptoms: [
      symptom('허벅지가 당기거나 걸을 때 아파요', condition('thigh-pain','허벅지통증 보기')),
      symptom('허벅지 뒤가 뻣뻣하고 당겨요', condition('hamstring-tightness','햄스트링 당김 보기')),
      symptom('엉덩이에서 허벅지 뒤로 통증이 내려와요', condition('sciatica','좌골신경통 보기')),
      symptom('허벅지 앞가쪽 피부가 화끈거리고 옷이 스치면 불편해요', article('/nerve-entrapment/meralgia-paresthetica/','외측대퇴피신경 포착의 감별·압박 조절·활동 회복 보기'))
    ], guide: 'thigh-pain' },
    { id: 'knee', label: '무릎', at: [8,46,3], symptoms: [
      symptom('계단을 오르내릴 때 무릎이 아파요', condition('stairs-knee-pain','계단에서 무릎통증 보기')),
      symptom('쪼그려 앉거나 일어날 때 아파요', condition('squatting-knee-pain','쪼그릴 때 무릎통증 보기')),
      symptom('무릎이 붓고 뻣뻣하거나 시큰해요', condition('knee-pain','무릎통증의 원인·치료 보기')),
      symptom('무릎이 걸려서 끝까지 펴기 어려워요', article('/conditions/knee-pain/#swelling-locking-giving-way','무릎 잠김·부종·반월상연골 감별 보기')),
      symptom('무릎이 휘청거리거나 꺾이고 힘이 빠져요', article('/conditions/knee-pain/#swelling-locking-giving-way','인대·근력·통증 억제에 따른 무릎 불안정 비교하기'))
    ], guide: 'knee-pain' },
    { id: 'calf', label: '종아리', at: [8,28,-8], symptoms: [
      symptom('종아리에 쥐가 나고 단단하게 뭉쳐요', condition('calf-cramp','종아리경련 보기')),
      symptom('다리가 무겁고 저녁에 부어요', condition('leg-heaviness','다리 무거움 보기'), condition('leg-swelling-evening','저녁 다리 부종 보기')),
      symptom('허리부터 종아리까지 저리고 아파요', condition('sciatica','좌골신경통 보기')),
      symptom('걸으면 종아리가 아프고 서서 쉬면 가라앉아요', article('/conditions/leg-heaviness/#claudication','혈관성·신경성 보행통 감별과 원인별 운동 보기'))
    ], safety: '한쪽 종아리가 갑자기 붓고 뜨겁고 아프면 당일 혈전 평가가 필요합니다. 숨참·가슴통증이 동반되거나 발이 갑자기 차고 창백하며 심하게 아프면 119 또는 응급진료를 받으세요.', guide: 'calf-cramp' },
    { id: 'ankle', label: '발목', at: [8,8,0], symptoms: [
      symptom('발목을 접질린 뒤 붓고 아파요', condition('ankle-pain','발목통증·염좌 보기')),
      symptom('발목이 자주 꺾이고 불안해요', condition('ankle-instability','발목 불안정성 보기')),
      symptom('뒤꿈치 위 아킬레스건이 아파요', condition('achilles-pain','아킬레스건 통증 보기')),
      symptom('발목 안쪽에서 발바닥으로 저리고 화끈거려요', article('/nerve-entrapment/tarsal-tunnel/','족근관·경골신경 포착의 감별·보행 재활 보기'))
    ], guide: 'ankle-pain' },
    { id: 'foot', label: '발·뒤꿈치', at: [8,3,7], symptoms: [
      symptom('아침 첫발을 디딜 때 뒤꿈치가 아파요', condition('morning-first-step-foot-pain','아침 첫발 통증 보기'), condition('plantar-fasciitis','족저근막염 비교하기')),
      symptom('뒤꿈치가 아프고 걷기가 불편해요', condition('heel-pain','뒤꿈치통증 보기')),
      symptom('발과 발가락이 저리거나 화끈거려요', condition('foot-numbness','발저림의 원인 보기')),
      symptom('서거나 걸으면 발바닥이 타는 듯하고 발목 안쪽도 저려요', article('/nerve-entrapment/tarsal-tunnel/','발바닥 저림·족근관과 족저근막·허리 원인 비교하기'))
    ], guide: 'heel-pain' }
  ];

  // Coordinates belong to this reference model; boundaries are navigation zones.
  function classify({x, y, z}) {
    const ax = Math.abs(x);
    if (y > 150) return y < 159 && z > -1 ? 'jaw' : 'head';
    if (y > 139 && ax < 12) return 'neck';
    if (y > 130 && ax >= 12) return 'shoulder';
    if (ax > 19 && y > 74) return y < 96 ? 'wrist' : 'elbow';
    if (y > 119) return z < 0 ? 'back' : 'chest';
    if (y > 96) return z < 0 ? 'lowback' : 'abdomen';
    if (y > 80) return 'hip';
    if (y > 54) return 'thigh';
    if (y > 40) return 'knee';
    if (y > 12) return 'calf';
    return y > 6 ? 'ankle' : 'foot';
  }

  // Share wording, link and accessible markup with the model-failure list.
  function safetyNotice(region) {
    if (!region.safety) return null;
    const notice = document.createElement('aside');
    notice.className = 'pain-safety';
    notice.setAttribute('aria-label', region.label + ' 위험신호');
    function paragraph(label, text) {
      const p = document.createElement('p');
      if (label) {
        const title = document.createElement('strong');
        title.textContent = label;
        p.append(title, document.createTextNode(' '));
      }
      p.append(document.createTextNode(text));
      notice.append(p);
    }
    paragraph(region.safetySameDay ? '즉시 응급진료' : '', region.safety);
    if (region.safetySameDay) paragraph('당일 진료', region.safetySameDay);
    const link = document.createElement('a');
    link.href = '/conditions/' + region.guide + '/' + (region.safetyAnchor ? '#' + region.safetyAnchor : '');
    link.target = '_top';
    link.textContent = region.safetySameDay ? '복통의 응급·당일 진료 기준 자세히 보기 →' : '위험신호 자세히 보기 →';
    notice.append(link);
    return notice;
  }

  function init(api) {
    const $ = s => document.querySelector(s);
    const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const initial = new URL(location.href).searchParams;
    let selected = regions.find(r => r.id === initial.get('region')) || null;
    let active = Number(initial.get('symptom'));
    if (!initial.has('symptom') || !selected || !selected.symptoms[active]) active = -1;
    let layers = null;
    const baseColor = new THREE.Color(0xd8d5cb), chosenColor = new THREE.Color('#b65c34');
    const surfaces = [...api.bodyMeshes, ...api.faceMeshes];
    const tintData = surfaces.map(mesh => {
      const pos = mesh.geometry.attributes.position, colors = new Float32Array(pos.count * 3), zones = [];
      for (let i=0;i<pos.count;i++) zones.push(classify({x:pos.getX(i),y:pos.getY(i),z:pos.getZ(i)}));
      mesh.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
      return {mesh, colors, zones};
    });
    function tint() {
      const pain = api.state.mode === 'pain';
      surfaces[0].material.vertexColors = pain;
      surfaces[0].material.color.set(pain ? 0xffffff : baseColor);
      surfaces[0].material.needsUpdate = true;
      tintData.forEach(({mesh,colors,zones}) => {
        zones.forEach((id,i) => { const c = selected && selected.id === id ? chosenColor : baseColor; colors.set([c.r,c.g,c.b],i*3); });
        mesh.geometry.attributes.color.needsUpdate = true;
      });
    }
    function syncRoute() {
      const url = new URL(location.href);
      ['mode','region','symptom','point'].forEach(k => url.searchParams.delete(k));
      if (api.state.mode === 'pain') {
        url.searchParams.set('mode','pain');
        if (selected) url.searchParams.set('region',selected.id);
        if (active >= 0) url.searchParams.set('symptom',String(active));
      } else {
        // The viewer owns acupoint selection and its parent message.
        api.selectRaw(api.state.sel ?? 0, {preserveRoute:false});
        return;
      }
      history.replaceState(null,'',url);
      $('#share-status').textContent=''; $('#share-fallback').hidden=true;
      if (parent !== window) parent.postMessage({type:'minseong-pain-select',region:selected?.id || '',symptom:active},location.origin);
    }
    // Keep the original controls connected while the selected detail changes.
    $('#pain-regions').innerHTML = regions.map(r => `<button type="button" data-region="${r.id}" aria-pressed="false" aria-controls="pain-detail">${r.label}</button>`).join('');
    $('#pain-skip').addEventListener('click', () => {
      $('#pain-detail [data-symptom]')?.focus();
    });
    function render() {
      $('#pain-regions').querySelectorAll('[data-region]').forEach(button => {
        button.setAttribute('aria-pressed', String(selected?.id === button.dataset.region));
      });
      $('#pain-skip').hidden = !selected;
      if (!selected) {
        $('#pain-detail').innerHTML='<h2>아픈 부위를 골라 주세요</h2><p>정면·후면으로 돌려 몸을 누르거나, 부위 이름을 선택하세요.</p>';
        return;
      }
      const r = selected;
      $('#pain-detail').innerHTML = `<h2>${r.label} 통증</h2><p>지금 느끼는 증상과 가까운 문장을 누르세요.</p><div class="pain-symptoms">${r.symptoms.map((s,i) => `<button type="button" data-symptom="${i}" aria-expanded="${active === i}" aria-controls="pain-answer-${i}">${esc(s.text)}</button><div class="pain-answer" id="pain-answer-${i}" ${active === i ? '' : 'hidden'}><p>아래 문서에서 원인 구분, 치료와 생활관리를 확인하세요.</p>${s.links.map(l => `<a href="${l.href}" target="_top">${esc(l.label)} →</a>`).join('')}</div>`).join('')}</div><div class="pain-more"><button type="button" data-pain-focus>모형에서 보기</button><a href="/conditions/${r.guide}/" target="_top">${r.label} 전체 안내 →</a></div>`;
      const notice = safetyNotice(r);
      if (notice) $('#pain-detail').insertBefore(notice, r.safetySameDay ? $('#pain-detail .pain-symptoms') : null);
    }
    function focusRegion() {
      if (!selected) return;
      const r = selected;
      api.goTo({t:new THREE.Vector3(...r.at),dist:r.id === 'head' || r.id === 'jaw' ? 80 : 112,theta:r.back ? Math.PI : 0,phi:Math.PI/2});
      api.showStage();
    }
    function selectRegion(id, fromBody = false) {
      const r = regions.find(r => r.id === id); if (!r) return;
      selected=r; active=-1; render(); tint(); syncRoute();
      $('#pain-stage-hint').textContent=r.label+' 선택됨 · 증상 문장에서 관련 자료를 찾아보세요';
      $('#pain-selection-status').textContent=r.label+' 선택됨 · 증상 '+r.symptoms.length+'개';
      if (fromBody && innerWidth <= 860) $('#pain-detail').scrollIntoView({block:'start',behavior:'auto'});
    }
    function setMode(mode, initialLoad = false) {
      if (mode !== 'pain' && mode !== 'acu' && !(mode === 'study' && api.study)) return;
      const prior = api.state.mode;
      if (prior === 'study' && mode === prior) return;
      if (prior === 'study') api.study.close();
      if (mode !== 'acu' && api.state.mode === 'acu') {
        layers = Object.fromEntries(['xray','bones','muscle','organs','hair'].map(k => [k,api.state[k]]));
        Object.keys(layers).forEach(k => { api.state[k]=false; }); api.updateSkin();
      } else if (mode === 'acu' && layers) { Object.assign(api.state,layers); api.updateSkin(); }
      api.setMode(mode); document.body.dataset.mode=mode;
      document.querySelectorAll('[data-mode]').forEach(b => { if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed',b.dataset.mode===mode); });
      $('#pane-study').hidden=mode!=='study';
      $('#pane-acu').hidden=mode!=='acu'; $('#pane-pain').hidden=mode!=='pain'; $('#pain-stage-hint').hidden=mode!=='pain';
      $('#stage').setAttribute('aria-label',mode==='pain' ? '3D 인체 통증 부위 선택' : '3D 경혈 모형');
      tint(); render();
      if (mode === 'study') {
        api.study.open(prior, selected?.id);
        return;
      }
      if (!initialLoad || mode === 'pain') syncRoute();
      if (mode === 'pain') api.goTo(api.VIEWS.full());
    }
    document.querySelector('.mode-switch').addEventListener('click',e => { const b=e.target.closest('button[data-mode]'); if(b) setMode(b.dataset.mode); });
    $('#pain-regions').addEventListener('click',e => { const b=e.target.closest('[data-region]'); if(b) selectRegion(b.dataset.region); });
    $('#pain-detail').addEventListener('click',e => {
      const b=e.target.closest('button'); if(!b) return;
      if (b.hasAttribute('data-pain-focus')) { focusRegion(); return; }
      if (b.hasAttribute('data-symptom')) {
        const i=Number(b.dataset.symptom); active=active===i ? -1 : i;
        // Preserve keyboard focus while updating the disclosure state.
        $('#pain-detail').querySelectorAll('[data-symptom]').forEach(el => { const open=Number(el.dataset.symptom)===active; el.setAttribute('aria-expanded',open); document.getElementById(el.getAttribute('aria-controls')).hidden=!open; });
        syncRoute();
      }
    });
    window.addEventListener('acu:body-pick',e => { if(api.state.mode==='pain') selectRegion(classify(e.detail),true); });
    $('#today-point').addEventListener('click',() => { if(api.state.mode==='pain') setMode('acu'); });
    setMode(initial.get('mode')==='pain' ? 'pain' : 'acu',true);
  }
  function fallback() {
    document.body.dataset.mode='pain';
    document.querySelector('.mode-switch').hidden=true;
    document.getElementById('pane-acu').hidden=true;
    document.getElementById('pane-pain').hidden=false;
    document.getElementById('pain-regions').hidden=true;
    document.getElementById('pain-skip').hidden=true;
    const params = new URL(location.href).searchParams;
    const shared = root.frameElement?.dataset;
    const region = params.get('mode') === 'pain' ? params.get('region') : shared?.painRegion;
    const selected = regions.find(r => r.id === region);
    const index = params.has('symptom') ? Number(params.get('symptom')) : Number(shared?.painSymptom ?? -1);
    let destination = null;
    document.querySelector('.pain-intro').textContent='부위별 증상·치료 안내';
    const detail=document.getElementById('pain-detail'); detail.replaceChildren();
    regions.forEach(r=>{
      const group=document.createElement('details'), title=document.createElement('summary');title.textContent=r.label;group.append(title);
      const body=document.createElement('div');body.className='pain-answer';
      if (r === selected) { group.open = true; destination = title; }
      r.symptoms.forEach((s,i)=>{
        const p=document.createElement('p');p.textContent=s.text;body.append(p);
        if (r === selected && Number.isInteger(index) && i === index) {
          p.className='pain-shared-symptom';p.tabIndex=-1;destination=p;
        }
        s.links.forEach(l=>{const a=document.createElement('a');a.href=l.href;a.target='_top';a.textContent=l.label+' →';body.append(a);});
      });
      const notice = safetyNotice(r);
      if (notice) body.insertBefore(notice, r.safetySameDay ? body.firstChild : null);
      group.append(body);detail.append(group);
    });
    if (destination) {
      destination.focus({preventScroll:true});
      destination.scrollIntoView({block:'center'});
    }
  }
  const exports = { regions, classify, init, fallback };
  if (typeof module !== 'undefined' && module.exports) module.exports=exports;
  else root.PainExplorer=exports;
})(typeof window !== 'undefined' ? window : globalThis);
