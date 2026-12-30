/* BodyParts3D reference frame: Y up, +Z anterior, +X subject's left.
 * Build the weighted joint bindings once. Solve distal joints first in
 * bind space, then carry their vertices through the parent transforms. */
window.AcuRig = (() => {
  'use strict';
  const rad = Math.PI/180;
  const smooth = (a,b,x) => {
    const t = Math.max(0,Math.min(1,(x-a)/(b-a)));
    return t*t*(3-2*t);
  };
  function bind(mesh,face) {
    const rest=mesh.geometry, geo=rest.clone();
    const src=rest.attributes.position, dst=geo.attributes.position;
    const norm=geo.attributes.normal, weights=[];
    geo.setAttribute('restSkin',src);
    dst.setUsage(THREE.DynamicDrawUsage);
    norm.setUsage(THREE.DynamicDrawUsage);
    for (let i=0;i<src.count;i++) {
      const x=src.getX(i), y=src.getY(i), z=src.getZ(i), a=Math.abs(x);
      // The hands hang beside the pelvis. Keep them out of the leg chain.
      const armEdge= y<100 ? 18.8 : 15.25+Math.max(0,118-y)*0.155;
      const arm=!face && y>70 && y<146 && a>armEdge-3.5;
      const upper=arm ? smooth(armEdge-3.5,armEdge+3.5,a) : 0;
      const armW=arm ? (y<118 ? +(a>armEdge) :
        smooth(13.1,19.8,a)*smooth(145,136,y)) : 0;
      const hand=arm && y<118 && a>armEdge;
      const leg=!hand && !face && y<101;
      weights.push({
        s:x>=0?1:-1, spine:hand ? 1 : smooth(94,121,y),
        head:smooth(143,154,y)*smooth(13,6,a),
        shoulder:hand ? 1 : upper*smooth(149,140,y),
        arm:armW, elbow:hand?smooth(118,106,y):0,
        axilla:arm?smooth(137,120,y)*smooth(110,119,y)*smooth(7,0,Math.abs(a-15.6)):0,
        thigh:leg?smooth(99,79,y)*smooth(0,5,a+Math.max(0,82-y)):0,
        shin:leg?smooth(54,40,y):0, foot:leg?smooth(13,5,y):0
      });
    }
    // Smooth the bind field along the mesh rather than across air gaps.
    if (!face) {
      const idx=geo.index.array, n=src.count, count=new Uint16Array(n);
      for (const i of idx) count[i]+=2;
      for (const field of ['arm','shoulder','thigh','axilla']) {
        const sum=new Float32Array(n);
        for (let pass=0;pass<4;pass++) {
          sum.fill(0);
          for(let i=0;i<idx.length;i+=3) {
            const a=idx[i],b=idx[i+1],c=idx[i+2];
            sum[a]+=weights[b][field]+weights[c][field];
            sum[b]+=weights[a][field]+weights[c][field];
            sum[c]+=weights[a][field]+weights[b][field];
          }
          for(let i=0;i<n;i++) if(count[i]) weights[i][field]=0.48*weights[i][field]+0.52*sum[i]/count[i];
        }
      }
    }
    const folds=[];
    if (!face) {
      // Only soften folds in the joint bands. Work on the current frame,
      // never the previous frame, so seeking in either direction is exact.
      const near=Array.from({length:src.count},()=>[]);
      const index=geo.index.array;
      for(let j=0;j<index.length;j+=3){
        const a=index[j],b=index[j+1],c=index[j+2];
        near[a].push(b*3,c*3);near[b].push(a*3,c*3);near[c].push(a*3,b*3);
      }
      weights.forEach((w,i)=>{
        const x=Math.abs(src.getX(i)),y=src.getY(i);
        const arm=smooth(7,15,x)*smooth(148,138,y)*smooth(110,121,y);
        const hip=smooth(105,95,y)*smooth(73,82,y)*smooth(20,16,x);
        const knee=smooth(58,50,y)*smooth(36,44,y);
        if((arm||hip||knee)&&near[i].length)folds.push({i:i*3,side:w.s,arm,hip,knee,near:near[i]});
      });
    }
    const scratch=new Float32Array(dst.array.length);
    function relax(q) {
      const v=dst.array;
      const amount=(angle,limit)=>Math.min(1,Math.abs(angle)/limit);
      for(const f of folds){
        const left=f.side>0;
        f.mix=0.6*(f.arm*amount(left?q.arm:q.otherArm,66)+
          f.hip*amount(left?q.hip:q.otherHip,77)+0.55*f.knee*amount(left?q.knee:q.otherKnee,78));
      }
      for(let pass=0;pass<7;pass++){
        for(const f of folds) {
          if(!f.mix)continue;
          const i=f.i;
          let x=0,y=0,z=0;
          for(const j of f.near){x+=v[j];y+=v[j+1];z+=v[j+2];}
          const a=f.mix/f.near.length, b=1-f.mix;
          scratch[i]=v[i]*b+x*a;
          scratch[i+1]=v[i+1]*b+y*a;
          scratch[i+2]=v[i+2]*b+z*a;
        }
        for(const f of folds) if(f.mix){
          const i=f.i;
          v[i]=scratch[i];v[i+1]=scratch[i+1];v[i+2]=scratch[i+2];
        }
      }
    }
    return {mesh,rest,geo,weights,src,dst,norm,relax};
  }

  // Rotate through a fraction of the joint angle at the joint margins.
  // Unlike blending end positions this preserves the radius of a bent limb.
  function rotate(p,axis,a,x,y,z) {
    if (!a) return;
    const c=Math.cos(a*rad),s=Math.sin(a*rad);
    const u=p.x-x,v=p.y-y,w=p.z-z;
    if(axis===0) {p.y=y+c*v-s*w; p.z=z+s*v+c*w;}
    if(axis===1) {p.x=x+c*u+s*w; p.z=z-s*u+c*w;}
    if(axis===2) {p.x=x+c*u-s*v; p.y=y+s*u+c*v;}
  }
  function deform(p,w,q) {
    const s=w.s, left=s>0;
    if(w.thigh) {
      const flex=left?q.knee:q.otherKnee;
      if(w.foot) rotate(p,0,w.foot*q.ankle,8*s,7,-3);
      if(w.shin) rotate(p,0,flex*w.shin,7.8*s,46.7,-2.7);
      if(left) {
        rotate(p,1,q.roll*w.thigh,8.4,88.5,-2.6);
        rotate(p,2,q.spread*w.thigh,8.4,88.5,-2.6);
      }
      rotate(p,0,(left?q.hip:q.otherHip)*w.thigh,8.4*s,88.5,-2.6);
      if(q.seat) rotate(p,1,(left?5:-9)*w.thigh,8.4*s,88.5,-2.6);
    }
    if(w.shoulder) {
      const raise=left?q.arm:q.otherArm;
      const swing=left?q.swing:q.otherSwing;
      if(w.elbow) rotate(p,0,(left?q.elbow:q.otherElbow)*w.elbow,22.1*s,111.6,-4.4);
      if(left && q.external) rotate(p,1,q.external*w.arm,21,136,-4);
      if(w.arm) {
        // The rest mesh closes low at the axilla. Lift the fold progressively
        // as the scapula rotates so it stays close to the shoulder girdle.
        const lift=Math.max(0,raise)/78;
        p.y+=w.axilla*lift*10;
        rotate(p,0,swing*w.arm,18.6*s,136,-4);
        rotate(p,2,raise*s*w.arm,18.7*s,136.2,-4);
        p.y+=lift*w.shoulder*2.1;
      }
      p.y+=(left?q.shrug:q.otherShrug)*w.shoulder;
    }
    if(w.head) {
      rotate(p,0,q.nod*w.head,0,148,-3);
      rotate(p,1,q.turn*w.head,0,148,-3);
      rotate(p,2,q.tilt*w.head,0,148,-3);
    }
    if(w.spine) {
      rotate(p,0,q.trunk*w.spine,0,99,0);
      rotate(p,2,q.bend*w.spine,0,99,0);
      rotate(p,1,q.twist*w.spine,0,99,0);
    }
    if(q.prone) rotate(p,0,90,0,90,0);
    if(q.side) rotate(p,2,90,0,90,0);
    return p;
  }

  // Each clip is a small, representative motion, not a prescription of ROM.
  function pose(key,t) {
    const q={arm:0,otherArm:0,elbow:0,otherElbow:0,swing:0,otherSwing:0,
      shrug:0,otherShrug:0,external:0,nod:0,tilt:0,turn:0,trunk:0,bend:0,twist:0,
      hip:0,otherHip:0,knee:0,otherKnee:0,spread:0,roll:0,ankle:0};
    if(['raise','rest','nod','sit','straight'].includes(key)) {
      q.seat=true; q.hip=q.otherHip=-86; q.knee=q.otherKnee=86;
      q.elbow=q.otherElbow=-15;
    }
    switch(key) {
      case 'raise': q.arm=77*t; q.elbow=-4; break;
      case 'rest':
        q.arm=q.otherArm=17*(1-t)-3;
        q.shrug=q.otherShrug=3.8*(1-t);
        q.elbow=q.otherElbow=-22*(1-t);break;
      case 'nod': q.nod=18*t; break;
      case 'sit': q.knee=16+70*t; break;
      case 'prone':
      case 'bendKnee':
        q.prone=true; q.turn=34; q.ankle=38;
        q.knee=key==='bendKnee'?6+26*t:25-19*t;
        q.otherKnee=key==='bendKnee'?6:q.knee;
        q.arm=q.otherArm=key==='prone'?12*(1-t):0;
        break;
      case 'side':
      case 'sideStraight':
        q.side=true; q.otherArm=-11; q.arm=-18;
        q.swing=-29; q.otherSwing=-36;
        q.elbow=-49; q.otherElbow=-44;
        q.hip=key==='side'?-62*t:-28*(1-t);
        q.knee=key==='side'?78*t:41*(1-t);
        q.spread=0; break;
      case 'abduct': q.arm=76*t;break;
      case 'adduct': q.arm=72*(1-t);break;
      case 'inward': q.elbow=-82; q.external=49*(1-t); break;
      case 'forward': q.swing=-50*t; break;
      case 'backward': q.swing=26*t; break;
      case 'out': q.elbow=-82; q.external=49*t; break;
      case 'shrug': q.shrug=5*t; break;
      case 'same': q.turn=43*t; break;
      case 'opposite': q.turn=-43*t; break;
      case 'extendNeck': q.nod=-21*t; break;
      case 'tilt': q.tilt=-22*t; break;
      case 'bend': q.bend=-16*t; q.arm=22*t; break;
      case 'extend': q.trunk=22-26*t; break;
      case 'turnAway': q.twist=-31*t; break;
      case 'turnTo': q.twist=31*t; break;
      case 'hipBack': q.hip=16*t; break;
      case 'hipOut': q.spread=32*t; q.arm=24*t;break;
      case 'hipRotate': q.roll=38*t;break;
      case 'hipFront': q.hip=-42*t; q.knee=25*t; break;
      case 'straight': q.knee=86-74*t;break;
      case 'flex': q.prone=true; q.turn=34; q.knee=6+74*t; q.otherKnee=6; q.ankle=38; break;
      default: throw new Error('Unknown study pose');
    }
    return q;
  }
  function supports(scene) {
    const group=new THREE.Group();
    const pad=new THREE.MeshStandardMaterial({color:0x778e9b,roughness:0.92});
    const base=new THREE.MeshStandardMaterial({color:0x516777,roughness:0.9});
    function part(geo,mat,x,y,z) {
      const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);group.add(m);return m;
    }
    const seat=part(new THREE.CylinderGeometry(17,16,4,48),pad,0,76,4);
    const leg=part(new THREE.CylinderGeometry(3,4,35,24),base,0,56.5,4);
    const foot=part(new THREE.CylinderGeometry(16,17,2,36),base,0,39,4);
    const table=part(new THREE.BoxGeometry(64,5,190),pad,0,75,-5);
    const pillow=part(new THREE.SphereGeometry(1,24,12),pad,0,75,0);
    const roll=part(new THREE.CylinderGeometry(5.3,5.3,30,24),pad,0,83,-82);
    roll.rotation.z=Math.PI/2;
    group.visible=false; scene.add(group);
    return q=>{
      group.visible=!!(q.seat||q.prone||q.side);
      seat.visible=leg.visible=foot.visible=!!q.seat;
      table.visible=pillow.visible=!!(q.prone||q.side);
      roll.visible=!!q.prone;
      if(q.side) {
        table.scale.set(2.94,1,0.45); table.position.set(4,69.8,16);
        pillow.position.set(-72,77,1); pillow.scale.set(14,6,15);
      } else if(q.prone) {
        table.scale.set(1.16,1,1);table.position.set(0,75.2,-4);
        pillow.position.set(0,78,70);pillow.scale.set(13,4,14);
      }
    };
  }

  function init(api) {
    const buffers=[...api.bodyMeshes.map(m=>bind(m,false)),...api.faceMeshes.map(m=>bind(m,true))];
    const setSupport=supports(api.scene), tmp=new THREE.Vector3();
    let current;
    function set(key,t) {
      current=pose(key,t);setSupport(current);
      for(const {mesh,geo,weights,src,dst,norm,relax} of buffers) {
        mesh.geometry=geo;mesh.frustumCulled=false;
        for(let i=0;i<src.count;i++){
          deform(tmp.fromBufferAttribute(src,i),weights[i],current);
          dst.setXYZ(i,tmp.x,tmp.y,tmp.z);
        }
        relax(current);
        dst.needsUpdate=true;
        geo.computeVertexNormals();
        norm.needsUpdate=true;
      }
      api.anatomy?.pose(current,deform);
      api.clinical?.pose(current,deform);
    }
    // Bind the landmark to a triangle in the original surface, then use
    // its barycentric coordinates to follow the deformed triangle exactly.
    function anchor(position) {
      const {src,dst,geo}=buffers[0], index=geo.index.array;
      const tri=new THREE.Triangle(), bary=new THREE.Vector3(), closest=new THREE.Vector3();
      let best=Infinity, offset=0;
      for(let i=0;i<index.length;i+=3) {
        if(Math.abs(src.getY(index[i])-position.y)>12)continue;
        tri.a.fromBufferAttribute(src,index[i]);
        tri.b.fromBufferAttribute(src,index[i+1]);
        tri.c.fromBufferAttribute(src,index[i+2]);
        tri.closestPointToPoint(position,closest);
        const dist=closest.distanceToSquared(position);
        if(dist<best && tri.getArea()>0.00001){
          best=dist;offset=i;tri.getBarycoord(closest,bary);
        }
      }
      return ()=>new THREE.Vector3().fromBufferAttribute(dst,index[offset]).multiplyScalar(bary.x)
        .addScaledVector(tmp.fromBufferAttribute(dst,index[offset+1]),bary.y)
        .addScaledVector(tmp.fromBufferAttribute(dst,index[offset+2]),bary.z);
    }
    function reset() {
      setSupport({});
      for(const {mesh,rest} of buffers){mesh.geometry=rest;mesh.frustumCulled=true;}
    }
    return {set,anchor,reset};
  }
  return {init};
})();
