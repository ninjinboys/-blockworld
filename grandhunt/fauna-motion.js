import * as THREE from "three";

const tau = Math.PI*2;
const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;
const blend = THREE.MathUtils.lerp;
const bronzeGreen = new THREE.Color(0x849270);
const barkGreen = new THREE.Color(0x547148);
const camouflageGreen = new THREE.Color(0x8d9b70);
const advancing = new Set(["rush","lunge","hop","roll","swoop","erupt","drag","uppercut"]);
const bites = new Set(["bite","snap","drag","swallow","lunge","erupt","tongue","jet","ember"]);
const projectMouth = new Set(["tongue","jet","ember"]);
const claws = new Set(["swipe","claws","slam","log","talons"]);
const stingBend = [-1.25,.05,-.08,.10,.03];
const gaitProfile = {
  boar:[1.02,.65,8.7,1.9], wolf:[1.12,.58,12.3,2.4], bear:[1.04,.72,8.5,2.8],
  chameleon:[1.06,.71,8.4,1.3], scorpion:[1.41,.67,5.5,1.0],
  armadillo:[1.53,.69,5.6,1.15], hyena:[1.12,.59,10.3,2.1], croc:[1.61,.71,5.2,1.35],
  crab:[1.51,.65,5.8,1.2], frog:[1.22,.65,6,1.9], salamander:[1.44,.72,4.7,1.2],
  beetle:[1.34,.68,6.4,1.25], sabertooth:[.91,.60,12,2.5], owl:[1.67,.70,7.8,1.3],
  shark:[.90,.60,0,0],
};

function footCycle(phase,support,length,height,cycle) {
  if (phase < support) {
    const push = smooth(phase,support*.80,support);
    return cycle.set(length*(1-2*phase/support),height*.18*push,-.16*push);
  }
  const swing = (phase-support)/(1-support);
  const rise = Math.sin(swing*Math.PI)**1.4;
  const toe = -.16*(1-smooth(swing,0,.38))+.21*Math.sin(Math.PI*swing);
  return cycle.set(length*(2*smooth(swing,0,1)-1),height*(rise+.18*(1-smooth(swing,0,.3))),toe);
}

function legSolver() {
  const reach = new THREE.Vector3(), foot = new THREE.Vector3(), ankle = new THREE.Vector3();
  const bend = new THREE.Vector3(), joint = new THREE.Vector3(), axis = new THREE.Vector3();
  const next = new THREE.Vector3(), direction = new THREE.Vector3(), along = new THREE.Vector3();
  const upperInverse = new THREE.Quaternion(), lowerInverse = new THREE.Quaternion(), flex = new THREE.Quaternion();
  const roll = new THREE.Quaternion();
  const pitch = new THREE.Vector3(0,0,1);
  return (leg, target, bodyInverse, heelPitch) => {
    const { root,knee,hock,paw,upper,lower,heel,upperLength:a,lowerLength:b } = leg;
    const c = heel.length(), max = a+b-.24, min = Math.abs(a-b)+.20;
    foot.copy(target).sub(root.position);
    // At full extension, shorten the reach along the ground before lifting the foot.
    const fullest = max+c-.10;
    if (foot.lengthSq()>fullest*fullest) {
      const horizontal = Math.hypot(foot.x,foot.z);
      const limit = Math.sqrt(Math.max(0,fullest*fullest-foot.y*foot.y));
      const ratio = horizontal>.001 ? Math.min(1,limit/horizontal) : 0;
      foot.set(foot.x*ratio,clamp(foot.y,-fullest,fullest),foot.z*ratio);
    }
    ankle.copy(heel).negate().applyAxisAngle(pitch,heelPitch*.63).applyQuaternion(bodyInverse);
    reach.copy(foot).add(ankle);
    const distance = reach.length();
    if (distance>max || distance<min) {
      // The hock follows the foot. Adjust its angle inside the reachable range.
      const d = Math.max(.01,foot.length());
      const bound = clamp(distance,min,max);
      along.copy(foot).multiplyScalar(1/d);
      const axial = clamp((bound*bound - d*d - c*c)/(2*d),-c,c);
      ankle.addScaledVector(along,-ankle.dot(along)).normalize();
      if (ankle.lengthSq()<.001) ankle.copy(leg.bend).addScaledVector(along,-leg.bend.dot(along)).normalize();
      ankle.multiplyScalar(Math.sqrt(Math.max(0,c*c-axial*axial))).addScaledVector(along,axial);
      reach.copy(foot).add(ankle);
    }
    const length = Math.max(.01,reach.length());
    axis.copy(reach).multiplyScalar(1/length);
    bend.copy(leg.bend).addScaledVector(axis,-leg.bend.dot(axis)).normalize();
    const base = (a*a-b*b+length*length)/(2*length);
    joint.copy(axis).multiplyScalar(base).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-base*base)));
    root.quaternion.setFromUnitVectors(direction.copy(upper).normalize(),next.copy(joint).normalize());
    upperInverse.copy(root.quaternion).invert();
    next.copy(reach).sub(joint).normalize().applyQuaternion(upperInverse);
    knee.quaternion.setFromUnitVectors(direction.copy(lower).normalize(),next);
    lowerInverse.copy(knee.quaternion).invert().multiply(upperInverse);
    next.copy(ankle).negate().normalize().applyQuaternion(lowerInverse);
    hock.quaternion.setFromUnitVectors(direction.copy(heel).normalize(),next);
    flex.setFromAxisAngle(pitch,heelPitch);
    roll.copy(hock.quaternion).invert().multiply(lowerInverse);
    paw.quaternion.copy(roll).multiply(bodyInverse).multiply(flex);
  };
}

export function faunaPose(rig, skin, kind) {
  const {root,body} = rig;
  const inverse = new THREE.Quaternion(), target = new THREE.Vector3(), cycle = new THREE.Vector3();
  const solveLeg = legSolver();
  const [frequency,support,lift,bob] = gaitProfile[kind];
  const manyLegs = rig.legs.length>4;
  const jawRest = { boar:-.014, wolf:.014, bear:-.021, hyena:.025, sabertooth:-.017,
    chameleon:-.018, shark:-.062, croc:-.034, armadillo:-.026, salamander:-.017, frog:-.026 };
  const headRest = rig.head?.position.clone(), tailRest = rig.tail?.position.clone();
  let previous, lastTime, lastPace, lastX, lastY, gaitMix=0, corpse=0;
  let stepForward = 1, stepAcross = 0;
  const camoColors = kind==="chameleon"
    ? [skin.surface,skin.base,skin.shade,skin.pale,skin.armor].map(material=>[material,material.color.clone()]) : [];

  return (actor,time,terrainOffset) => {
    const { action, progress:p, altitude, buried, camouflage } = actor.faunaState;
    const phase = actor.phase, down = phase==="down";
    const windup=phase==="windup", active=phase==="active", recover=phase==="recover";
    const moving = actor.walking || phase==="approach" || active && advancing.has(action);
    const changed = actor!==previous;
    const dt = changed ? 1/60 : clamp(time-lastTime,0,.10);
    const travel = changed ? 0 : Math.max(0,actor.pace-lastPace);
    if (changed) {
      stepForward = 1;
      stepAcross = 0;
    } else {
      const x=actor.x-lastX, z=actor.y-lastY, distance=Math.hypot(x,z);
      if (distance>.035) {
        const cos=Math.cos(actor.angle), sin=Math.sin(actor.angle);
        const match=1-Math.exp(-dt*13);
        stepForward=blend(stepForward,(x*cos+z*sin)/distance,match);
        stepAcross=blend(stepAcross,(z*cos-x*sin)/distance,match);
      }
    }
    lastX=actor.x;
    lastY=actor.y;
    const steps = moving && !down && (changed || travel>.001 || !dt);
    const distanceVelocity = changed || !dt ? 1 : clamp((travel/dt)/4.5,.36,1);
    gaitMix = changed ? Number(steps) : blend(gaitMix,steps ? distanceVelocity : 0,1-Math.exp(-dt*(steps ? 17 : 11)));
    corpse = changed ? Number(down) : blend(corpse,Number(down),1-Math.exp(-dt*9));
    previous=actor;
    lastTime=time;
    lastPace=actor.pace;

    const phaseStep = actor.pace*frequency;
    const gather = windup ? smooth(p,0,1) : active ? 1-smooth(p,0,.34) : 0;
    const blow = active ? smooth(p,.035,.32)*(1-.52*smooth(p,.48,1)) : recover ? .48*(1-smooth(p,0,1)) : 0;
    const release = active ? smooth(p,.06,.3)*(1-smooth(p,.52,.95)) : 0;
    const settling = windup ? 0 : recover ? 1-smooth(p,0,1) : 0;
    const air = smooth(altitude,4,48);
    const swimming = kind==="croc" && actor.inWater;
    const displacement = kind==="shark" ? buried ? -82 : windup ? blend(-82,-27,smooth(p,.78,1)) :
      active ? blend(-27,0,smooth(p,0,.19)) : -65*smooth(p,.36,1) : swimming ? -15 : 0;
    const rollAction = action==="roll";
    const curled = rollAction ? windup ? smooth(p,.33,.92) : active ? 1 : recover ? 1-smooth(p,0,.43) : 0 : 0;

    let pitch = .035*Math.sin(phaseStep*2-.6)*gaitMix;
    let dip = -bob*(.25+.75*Math.cos(phaseStep*2))*gaitMix + Math.sin(time*2.25)*.73*(1-gaitMix);
    let lean = Math.sin(phaseStep+.25)*.044*gaitMix;
    let look = .035*Math.sin(time*1.8);
    let brace = .0;
    if (action==="rush") {
      pitch -= .145*gather + .085*blow;
      look -= .125*gather + .065*blow;
      dip -= 3.2*gather;
    }
    if (kind==="bear" && claws.has(action)) {
      const strength = action==="slam" ? 1 : .72;
      pitch += strength*(.51*gather-.18*blow);
      dip += 4*gather-5*blow;
      brace = 5*gather+3*blow;
      look -= .17*gather+.13*blow;
    }
    if (action==="lunge" || action==="hop") {
      pitch += (action==="hop" ? .16 : .092)*gather-.10*blow;
      dip -= (action==="hop" ? 6.8 : 4.4)*gather + 3.8*settling;
      look -= .11*gather;
    }
    if (action==="uppercut") {
      pitch += .38*blow-.125*gather;
      dip -= 2.4*gather;
      look += .21*blow-.064*gather;
    }
    if (action==="erupt" || action==="swoop") pitch += .16*gather-.26*blow;
    if (action==="sting") {
      lean += .08*gather-.12*blow;
      pitch -= .12*blow;
      dip -= 2*gather;
      brace += 3.5;
    }
    if (action==="jet" || action==="ember" || action==="tongue" || action==="gust") {
      pitch -= .08*gather+.09*blow;
      dip -= 1.65*gather;
      look += .20*gather-.10*blow;
    }
    if (action==="drag" || action==="bite" || action==="snap" || action==="swallow") {
      look += .10*gather-.22*blow;
      dip -= 3.8*blow;
    }
    if (phase==="feeding") {
      pitch=-.086;
      look=-.29+Math.sin(time*5.4)*.047;
    }
    if (phase==="roost") look=-.14;
    const liftAboveGround = altitude + displacement;
    root.position.x = actor.x;
    root.position.z = actor.y;
    root.scale.setScalar(actor.leader ? 1.085 : 1);
    body.rotation.set(blend(lean,1.16,corpse), actor.turn*.045*blow*Number(action==="swipe"),pitch*(1-corpse),"YXZ");
    body.position.set(Math.sin(pitch)*11,blend(liftAboveGround+dip,actor.quest.radius*.24-6,corpse),0);
    if (rig.head) {
      rig.head.rotation.z = blend(look - pitch*.25 - curled*.86,-.20,corpse);
      rig.head.rotation.y = (action==="swipe" || action==="claws" ? actor.turn*.26*blow : Math.sin(time*.89)*.06)*(1-corpse);
    }
    if (rig.jaw) {
      let open=jawRest[kind] ?? -.02;
      if (phase==="feeding") open -= .18*Math.abs(Math.sin(time*5.4));
      if (bites.has(action)) {
        const gulp = action==="swallow" || action==="erupt";
        const spread = gulp ? .67 : .49;
        if (projectMouth.has(action)) open -= .33*gather + .41*release;
        else if (active) {
          const contact = action==="lunge" || action==="erupt" ? .64 : .25;
          open -= spread*(1-smooth(p,.055,contact));
        } else open -= spread*gather + .048*settling;
      }
      rig.jaw.rotation.z=blend(open,-.17,corpse);
    }
    rig.ears.forEach((ear,index)=>{
      const baseYaw = (index===0 ? -.37 : .37);
      ear.rotation.y = baseYaw + (kind==="bear" ? .055 : .105)*Math.sin(time*2.7+index*1.4)+.22*gather;
    });
    rig.turrets.forEach((turret,index)=>{
      const focus = kind==="chameleon" && action==="tongue" ? (index===0 ? -.28 : .28)*gather : 0;
      turret.rotation.y = (focus+Math.sin(time*1.77+index*1.82)*.33*(1-gather))*(1-corpse);
    });
    if (rig.tail) {
      const waveTime = (kind==="shark" || swimming) ? time*4.95 : phaseStep*.65+time*.88;
      const undulation = kind==="shark" ? .36 : swimming ? .41 : kind==="croc" ? .22 : .14;
      rig.tail.rotation.y = Math.sin(waveTime)*undulation*(1-corpse);
      rig.tail.rotation.z = (kind==="chameleon" ? .15*gather : -.17*blow*Number(action==="lunge")) + .36*curled;
      if (rig.tailTip) rig.tailTip.rotation.y=Math.sin(waveTime-.73)*undulation*.97*(1-corpse);
    }

    inverse.copy(body.quaternion).invert();
    for (const leg of rig.legs) {
      const { foot,side,row } = leg;
      const stagger = manyLegs ? row*.46+(side<0 ? .5 : 0) :
        (side<0 ? .5 : 0) + row*(kind==="bear" ? .34 : kind==="frog" ? .62 : .47);
      const sample = (phaseStep/tau+stagger)%1;
      const stride = Math.min(leg.swing,support*Math.PI/(frequency*.085));
      footCycle(sample,support,stride,lift,cycle);
      const swing = cycle.x*gaitMix*(1-air)*(swimming ? .31 : 1);
      const raise = cycle.y*gaitMix*(1-air);
      target.copy(foot);
      target.x += swing*stepForward;
      target.z += swing*stepAcross+side*(brace+(leg.shell ? .23 : .12)*raise);
      target.y += liftAboveGround + raise;
      if (terrainOffset && !swimming && !down) {
        target.y += terrainOffset(target.x,target.z)*(1-air)*(1-curled);
      }
      if (kind==="frog" && action==="hop") {
        target.x += row===1 ? -11*gather-14*release : 5*gather+12*release;
        target.y += row===1 ? 20*release : 12*release;
      } else if (claws.has(action) && row===0 && !manyLegs) {
        const paw = action==="slam" || side===-1 && action==="log" || side===actor.turn;
        const rise = kind==="bear" ? 32 : kind==="owl" ? 11 : 12;
        target.x += (paw ? 15 : 3)*blow;
        target.y += paw ? rise*gather+12*release : rise*.38*gather;
      }
      target.x += air*(row ? -11 : 8) + curled*(row ? 12 : -13);
      target.y += air*(row ? 6 : 9)+8*curled;
      if (swimming) target.y += 7+3*Math.sin(time*3.8+row*1.2+side);
      target.sub(body.position).applyQuaternion(inverse);
      target.x = blend(target.x,foot.x+(row ? 6 : -5),corpse);
      target.y = blend(target.y,foot.y+17,corpse);
      target.z = blend(target.z,foot.z+side*5,corpse);
      solveLeg(leg,target,inverse,(cycle.z*gaitMix - air*.46)* (1-corpse));
    }

    if (rig.branch) rig.branch.visible = !down && action==="log" && (active || windup && p>.49);
    if (rig.roll) {
      const rolled = curled > .93 && !down;
      rig.head.position.set(headRest.x-21*curled,headRest.y-9*curled,headRest.z);
      rig.tail.position.set(tailRest.x+19*curled,tailRest.y+14*curled,tailRest.z);
      rig.tail.rotation.z+=.92*curled;
      body.visible=!rolled;
      rig.roll.visible=rolled;
      rig.roll.rotation.z=-actor.pace/(.085*39)+gather*.38;
    }
    if (rig.tongue) {
      const extension = active && action==="tongue" ? smooth(p,.02,.22)*(1-smooth(p,.56,.98)) : 0;
      rig.tongue.visible=extension>.03 && !down;
      rig.tongue.scale.x=.13+1.65*extension;
      const colors=[camouflageGreen,bronzeGreen,barkGreen,bronzeGreen,barkGreen];
      camoColors.forEach(([material,base],i)=>material.color.copy(base).lerp(colors[i],camouflage*(i===0 ? .64 : .28)));
    }
    if (rig.sac) {
      const focus=action==="jet" || action==="swallow" || action==="ember";
      const swell=(focus ? .52*gather+.27*release : 0)+.034*Math.sin(time*2.22);
      rig.sac.scale.copy(rig.sacRest).multiplyScalar(1+swell);
    }
    rig.pincers.forEach(({arm,pinch,side,shield})=>{
      const closing = action==="pincer" && active;
      arm.rotation.z=(shield ? .18 : .04)+.26*gather-.14*blow;
      arm.rotation.y=side*((shield ? .05 : -.14)+.30*gather-.33*blow);
      pinch.rotation.y=side*((shield ? .12 : .20)+.48*gather-(closing ? .36*blow : 0));
    });
    for (let i=0;i<rig.spine.length;i++) {
      const delay = Math.sin(time*2.1-i*.71)*.032;
      const sting = action==="sting" ? .10*gather + stingBend[i]*blow : 0;
      rig.spine[i].rotation.z=delay + sting;
      rig.spine[i].rotation.y=.07*Math.sin(time*1.9-i*.44)+actor.turn*.09*release;
    }
    if (rig.sting) rig.sting.rotation.z = action==="sting" ? .12*gather+.78*blow : 0;

    const spread = action==="swoop" ? windup ? smooth(p,0,.55) : active ? 1 : recover ? 1-smooth(p,0,.75) : 0 :
      action==="gust" ? Math.min(1,.95*gather+release) : air*.76;
    const flap = Math.sin(time*(action==="gust" ? 12.4 : 6.7));
    for (const {wing,elbow,wrist,side} of rig.wings) {
      wing.rotation.x=side*(.02*(1-spread)+spread*(.22*flap+.15*blow) + corpse*.33);
      wing.rotation.y=side*blend(-1.40,-.07,spread);
      elbow.rotation.x=side*(.10*(1-spread)+spread*.17*Math.sin(time*7.5-.78));
      elbow.rotation.y=side*blend(-.62,.075,spread);
      wrist.rotation.x=side*spread*.19*Math.sin(time*7.5-1.50);
      wrist.rotation.y=side*blend(.62,-.08,spread);
    }
  };
}
