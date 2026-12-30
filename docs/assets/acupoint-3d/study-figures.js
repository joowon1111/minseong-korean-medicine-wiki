/* Original posture and movement schematics. A dotted limb is the starting
 * position. Rotation in the transverse plane is shown from above. */
window.AcuFigure = (() => {
  const head = (x,y,r=10) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--panel)" stroke="currentColor" stroke-width="2.5"/>`;
  const line = (d,style='body') => d ? `<path class="fig-${style}" d="${d}"/>` : '';
  const posture = {
    raise:['앉아서 팔 벌리기','어깨를 으쓱하지 않고 편한 높이까지만 팔을 벌립니다.',88,18,'M88 30V81M67 41Q88 33 109 41M67 43L64 83 M73 79H103','M109 42L151 42 198 42','M109 42L112 87','M132 84Q150 75 153 54'],
    rest:['앉아서 어깨 이완','고개를 바로 세우고 팔을 몸 옆에 편히 내립니다.',120,17,'M120 29V82M96 40Q120 33 144 40M104 79H136','M96 42L93 86M144 42L147 86','','M164 43V68'],
    nod:['앉아서 턱 살짝 당기기','등을 세우고 뒷목에 힘이 들어가지 않게 고개를 조금 숙입니다.',131,22,'M110 41V77L153 78M112 43L126 71L149 73','M111 42L121 30','M110 42V14','M124 6Q150 6 151 29'],
    prone:['엎드려 이완','얼굴과 몸통을 편하게 받치고 양쪽 다리를 나란히 둡니다.',30,57,'M43 54Q78 45 117 51L160 57 205 59 219 65M53 56L80 63H103','M88 50Q104 47 120 51','','','M12 72H228M17 68H43'],
    side:['옆으로 누워 위쪽 다리 굽히기','아래쪽 다리는 펴고 위쪽 무릎을 몸 앞으로 가져옵니다.',30,33,'M43 34H111L167 37H213M54 37L70 60H43','M111 34L147 80 195 62','','M159 46Q161 58 150 66'],
    sideStraight:['옆으로 누워 다리 펴기','어깨와 골반을 나란히 포개고 다리를 편안히 폅니다.',30,41,'M43 43L114 46L159 55H212M57 47L74 57H45','M114 40L160 41H211','','','M13 65H226M16 55H42'],
    sit:['앉아서 무릎 굽히기','허벅지를 받치고 발바닥을 바닥에 편히 놓습니다.',82,15,'M82 28V55L141 55M87 31L109 46H134','M141 55V87H161','','M166 56Q167 71 152 76','M60 62H118V91M65 62V91M46 93H192'],
    bendKnee:['엎드려 무릎 살짝 굽히기','발목을 받쳐 허벅지 뒤쪽과 종아리의 힘을 뺍니다.',30,57,'M43 54Q78 45 117 51L160 57M53 56L80 63H103','M160 57L207 39 221 44','M160 57L207 59','M188 55Q188 42 181 33','M12 72H228M17 68H43M188 69L204 47L219 69']
  };
  const shoulder = 'M86 28V83M63 40Q86 33 109 40M63 42L60 85';
  const pelvis = 'M95 10V34M81 34H110M81 35L80 87';
  const neck = 'M63 65Q100 55 137 65M100 60V89';
  const spine = 'M86 53V88M77 54L95 54';
  const knee = 'M55 13V41H109';
  const movements = {
    abduct:[86,16,shoulder,'M109 41L186 41','M109 41L112 87','M134 83Q152 73 154 53'],
    adduct:[86,16,shoulder,'M109 41L112 87','M109 41L186 41','M154 53Q152 73 134 83'],
    shrug:[86,16,'M86 28V86M63 41L60 85','M63 41L109 31 114 79','M86 41H109','M135 58V21'],
    forward:[86,16,shoulder,'M109 41L156 74','M109 41L109 91','M120 88Q140 87 148 76','옆에서 본 모습 · 앞쪽으로 들기'],
    backward:[86,16,shoulder,'M109 41L85 90','M109 41L109 91','M107 94Q93 94 86 86','옆에서 본 모습 · 뒤쪽으로 보내기'],
    inward:[0,0,'M56 72H124','M124 72V10','M124 72L176 34','M169 27Q159 12 134 13','위에서 본 모습'],
    out:[0,0,'M56 72H124','M124 72L176 34','M124 72V10','M134 13Q159 12 169 27','위에서 본 모습'],
    tilt:[117,24,neck,'M100 59L111 36','M100 60V18','M102 8Q129 5 137 29'],
    extendNeck:[82,24,neck,'M100 59L88 36','M100 60V17','M106 9Q77 4 65 29','옆모습 · 오른쪽이 앞'],
    bend:[134,16,'M76 72H125M83 72V88M119 72V88','M101 70L128 29','M101 70V11','M107 12Q129 12 145 40'],
    extend:[61,14,spine,'M86 54L68 26','M86 54L123 15','M116 9Q94 2 79 13','옆모습 · 오른쪽이 앞'],
    hipBack:[0,0,'M110 8V36L113 88','M110 36L56 76','M110 36L103 87','M93 84Q70 79 65 58','옆모습 · 오른쪽이 앞'],
    hipFront:[0,0,'M110 8V36L106 88','M110 36L164 76','M110 36L116 87','M129 84Q151 79 155 58','옆모습 · 오른쪽이 앞'],
    hipOut:[0,0,pelvis,'M110 35L164 79','M110 35V87','M123 83Q146 82 151 57'],
    hipRotate:[0,0,'M74 72V19','M133 72L178 35','M133 72V13','M144 15Q163 14 174 26','위에서 본 발끝 방향'],
    straight:[0,0,knee,'M109 41H174L179 28','M109 41V87H124','M122 81Q145 78 149 53'],
    flex:[0,0,knee,'M109 41V87H124','M109 41H174L179 28','M149 53Q145 78 122 81']
  };
  for (const key of ['same','opposite','turnAway','turnTo']) {
    const same = key === 'same' || key === 'turnTo';
    const neckTurn = key === 'same' || key === 'opposite';
    movements[key]=[0,0,neckTurn?'M78 63H162':'M96 76H144',
      (neckTurn?'':same?'M85 39L155 83':'M85 83L155 39')+(same?'M120 61L158 23':'M120 61L82 23'),
      'M120 61V9',same?'M130 11Q150 9 162 21':'M110 11Q90 9 78 21',
      '위에서 본 '+(neckTurn?'얼굴':'몸통')+' · 그림 오른쪽 근육 수축'];
  }
  return (key, action) => {
    const pose = posture[key];
    const [x,y,body,active,initial,arrow,support] = pose ? pose.slice(2) : movements[key];
    const title = pose ? pose[0] : action;
    return `<figure><svg viewBox="0 0 240 98" role="img" aria-label="${title}">
      <defs><marker id="study-tip" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="4" markerHeight="4" orient="auto"><path fill="var(--accent)" d="M0 0L8 4L0 8Z"/></marker></defs>
      ${pose ? line(support,'support') : ''}${line(initial,'ghost')}${line(body)}${line(active,'active')}${x ? head(x,y) : ''}
      ${line(arrow,'arrow')}</svg><figcaption>${pose ? title : support || '점선은 시작 자세입니다.'}</figcaption></figure>
      ${pose ? '<p>'+pose[1]+'</p>' : ''}`;
  };
})();
