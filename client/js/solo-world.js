// Mundo 3D do Modo Solo AR 360° (monstros, portais, câmera de giroscópio, IA de cerco e acerto).
// Toda a geometria vive em um "mundo do jogador": o rig aplica a rotação inversa do olhar e o grupo
// desloca o mundo pela posição do jogador. A matemática pura fica em solo-math.js (testada em Node).
// Desenvolvido pela FGDeveloper's.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  ATTACK_RADIUS, GROUND_Y, MIN_ENEMY_RADIUS,
  approachAngle, assignSurroundSlots, bearingLabel, bodySpheres, clamp, createStepDetector,
  deviceToHeadingPitch, enforceMinRadius, faceYaw, forwardVector, fromPolar, pickHit, pickSpawnPoint,
  relativeBearing, rightVector, separateEnemies, toPolar, wrapPi
} from './solo-math.js';

// Cortes reais de monster.glb (30 FPS), medidos pelo osso hips_01
const CLIP_DEFS = {
  idle: [0, 58], walk: [60, 119], run: [120, 179], jump: [185, 245],
  crouch: [255, 295], attack: [332, 420], death: [435, 468], emerge: [470, 520]
};
const PORTAL_TELEGRAPH = 0.9;  // portal abre antes do monstro surgir (aviso de direção)
const EMERGE_TIME = 1.65;
const SINK_TIME = 1.2;
const RADAR_RANGE = 14;
const NOT_HITTABLE = new Set(['portal', 'entering', 'retreat_portal', 'death']);
const TOUCH_IGNORE = 'button, .ctrl-btn, .modal-backdrop, .match-strip, .room-tag, #hud-editor-overlay';

export class SoloWorld {
  constructor({ scene, camera, template, createPortalTexture, isMobile, callbacks = {}, rng = Math.random }) {
    this.scene = scene;
    this.camera = camera;
    this.template = template;
    this.makePortalTexture = createPortalTexture;
    this.isMobile = isMobile;
    this.cb = callbacks;
    this.rng = rng;

    this.enemies = [];
    this.seq = 1;
    this.spawnTimer = 0.5;
    this.pacing = 'buildup';
    this.threat = 0;
    this.slotTimer = 0;
    this.frame = 0;
    this.locked = false;

    this.px = 0; this.pz = 0; this.walkBudget = 0;
    this.heading = 0; this.pitch = 0;
    this.gyroHeading = 0; this.gyroPitch = 0; this.gyroActive = false; this._lastDeviceHeading = null;
    this.dragHeading = 0; this.dragPitch = 0;
    this.keys = { w: false, a: false, s: false, d: false };
    this.drag = { id: null, x: 0, y: 0 };

    this.rig = new THREE.Group();
    this.rig.rotation.order = 'XYZ';
    this.group = new THREE.Group();
    this.rig.add(this.group);
    this.floorPlane = new THREE.Plane();
    this._n = new THREE.Vector3();
    this._p = new THREE.Vector3();
    this._inv = new THREE.Matrix4();
    this._o = new THREE.Vector3();
    this._d = new THREE.Vector3();
    this._detectStep = createStepDetector();

    const base = template?.animations?.[0];
    this.clips = {};
    if (base) {
      for (const [name, [a, b]] of Object.entries(CLIP_DEFS)) {
        const sub = THREE.AnimationUtils.subclip(base, `monster_${name}`, a, b, 30);
        if (sub && sub.duration > 0) this.clips[name] = sub;
      }
    }
  }

  get crosshairLocked() { return this.locked; }

  // ---------------------------------------------------------------- ciclo de vida
  start() {
    this.scene.add(this.rig);
    this._bindInput();
    this._spawnEnemy(true);
  }

  stop() {
    this._unbindInput();
    for (const e of this.enemies) this._disposeEnemy(e);
    this.enemies = [];
    this.scene.remove(this.rig);
  }

  // ---------------------------------------------------------------- entrada do jogador
  _bindInput() {
    // Giroscópio: o mundo fica preso ao ambiente real; virar o celular à direita move os monstros à esquerda
    this._onOrient = (ev) => {
      if (ev.alpha == null || ev.beta == null || ev.gamma == null) return;
      const { heading, pitch } = deviceToHeadingPitch(ev.alpha, ev.beta, ev.gamma);
      this.gyroActive = true;
      this.gyroPitch = clamp(pitch, -1.2, 1.2);
      if (this._lastDeviceHeading === null) { this._lastDeviceHeading = heading; return; }
      if (Math.abs(pitch) < 1.35) { // olhando para o chão/teto o rumo é instável: congela
        this.gyroHeading += wrapPi(heading - this._lastDeviceHeading);
        this._lastDeviceHeading = heading;
      }
    };
    // Passos reais (acelerômetro) aproximam "correr e se distanciar" sem WebXR
    this._onMotion = (ev) => {
      const a = ev.accelerationIncludingGravity;
      if (!a || a.x == null) return;
      if (this._detectStep(Math.hypot(a.x, a.y, a.z), performance.now()) && !this.cb.isFiring?.()) {
        this.walkBudget = Math.min(3, this.walkBudget + 0.72);
      }
    };
    this._screen = document.getElementById('game-screen');
    this._onDown = (e) => {
      if (e.target.closest?.(TOUCH_IGNORE)) return;
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    this._onMove = (e) => {
      if (this.drag.id === null || e.pointerId !== this.drag.id) return;
      const sens = this.isMobile ? 0.0058 : 0.0042;
      this.dragHeading += (e.clientX - this.drag.x) * sens;          // arrastar para a direita = olhar à direita
      this.dragPitch = clamp(this.dragPitch - (e.clientY - this.drag.y) * sens * 0.85, -1.0, 1.0);
      this.drag.x = e.clientX; this.drag.y = e.clientY;
    };
    this._onUp = (e) => { if (e.pointerId === this.drag.id) this.drag.id = null; };
    this._onKey = (down) => (e) => {
      if (e.target?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') this.keys.w = down;
      else if (k === 's' || k === 'arrowdown') this.keys.s = down;
      else if (k === 'a' || k === 'arrowleft') this.keys.a = down;
      else if (k === 'd' || k === 'arrowright') this.keys.d = down;
    };
    this._kd = this._onKey(true);
    this._ku = this._onKey(false);
    window.addEventListener('deviceorientation', this._onOrient, { passive: true });
    window.addEventListener('devicemotion', this._onMotion, { passive: true });
    this._screen?.addEventListener('pointerdown', this._onDown, { passive: true });
    window.addEventListener('pointermove', this._onMove, { passive: true });
    window.addEventListener('pointerup', this._onUp, { passive: true });
    window.addEventListener('pointercancel', this._onUp, { passive: true });
    window.addEventListener('keydown', this._kd);
    window.addEventListener('keyup', this._ku);
  }

  _unbindInput() {
    window.removeEventListener('deviceorientation', this._onOrient);
    window.removeEventListener('devicemotion', this._onMotion);
    this._screen?.removeEventListener('pointerdown', this._onDown);
    window.removeEventListener('pointermove', this._onMove);
    window.removeEventListener('pointerup', this._onUp);
    window.removeEventListener('pointercancel', this._onUp);
    window.removeEventListener('keydown', this._kd);
    window.removeEventListener('keyup', this._ku);
  }

  // ---------------------------------------------------------------- atualização por quadro
  update(dtRaw) {
    const dt = Math.min(dtRaw, 0.05);
    this._updateView(dt);
    this._updateDirector(dt);

    for (const e of [...this.enemies]) this._stepEnemy(e, dt);

    // Nunca sobrepor monstros nem entrar no jogador
    const movers = this.enemies.filter((e) => e.state === 'approach' || e.state === 'flank' || e.state === 'jump' || e.state === 'attack' || e.state === 'flee');
    separateEnemies(movers, 1.5);
    for (const e of movers) {
      const p = enforceMinRadius(this.px, this.pz, e.x, e.z, MIN_ENEMY_RADIUS);
      e.x = p.x; e.z = p.z;
    }
    for (const e of this.enemies) {
      e.root.position.set(e.x, e.baseY - e.sink, e.z);
      if (e.portal) e.portal.mesh.position.set(e.x, GROUND_Y + 0.03, e.z);
    }

    this.enemies = this.enemies.filter((e) => {
      if (e.state === 'death' && e.timer <= 0) { this._disposeEnemy(e); return false; }
      return true;
    });

    this.slotTimer -= dt;
    if (this.slotTimer <= 0) { this._refreshSlots(); this.slotTimer = 1.2; }

    if ((++this.frame % 3) === 0) this.locked = Boolean(this._aim());
  }

  _updateView(dt) {
    const targetH = this.gyroHeading + this.dragHeading;
    const targetP = clamp(this.gyroPitch + this.dragPitch, -1.2, 1.2);
    const k = 1 - Math.exp(-dt * (this.gyroActive ? 30 : 16));
    this.heading += (targetH - this.heading) * k;
    this.pitch += (targetP - this.pitch) * k;

    const f = forwardVector(this.heading);
    const r = rightVector(this.heading);
    const fw = (this.keys.w ? 1 : 0) - (this.keys.s ? 1 : 0);
    const sd = (this.keys.d ? 1 : 0) - (this.keys.a ? 1 : 0);
    if (fw || sd) {
      const m = 4.2 * dt;
      this.px += (f.x * fw + r.x * sd) * m;
      this.pz += (f.z * fw + r.z * sd) * m;
    }
    if (this.walkBudget > 0) {
      const s = Math.min(this.walkBudget, 2.6 * dt);
      this.px += f.x * s; this.pz += f.z * s;
      this.walkBudget -= s;
    }

    // mundo = inverso do olhar: Rx(-pitch) · Ry(heading)
    this.rig.rotation.set(-this.pitch, this.heading, 0);
    this.group.position.set(-this.px, 0, -this.pz);
    this.rig.updateMatrixWorld(true);
    // plano do piso em espaço de mundo (usado pelo corte GPU do portal)
    this._n.set(0, 1, 0).applyQuaternion(this.rig.quaternion);
    this._p.set(0, GROUND_Y + 0.02, 0).applyMatrix4(this.group.matrixWorld);
    this.floorPlane.setFromNormalAndCoplanarPoint(this._n, this._p);
  }

  // Diretor de ritmo: acumula ameaça, pico, respiro
  _updateDirector(dt) {
    const alive = this.enemies.filter((e) => e.state !== 'death');
    if (this.pacing === 'buildup') {
      this.threat = Math.min(100, this.threat + dt * (6 + alive.length * 3.5));
      if (this.threat >= 70) this.pacing = 'peak';
    } else if (this.pacing === 'peak') {
      this.threat = Math.min(100, this.threat + dt * 3);
      if (this.threat >= 96) this.pacing = 'relax';
    } else {
      this.threat = Math.max(0, this.threat - dt * 16);
      if (this.threat <= 20) this.pacing = 'buildup';
    }
    this.spawnTimer -= dt;
    const cap = this.pacing === 'relax' ? 1 : (this.isMobile ? 2 : 3);
    if (this.spawnTimer <= 0 && alive.length < cap) {
      this._spawnEnemy(false);
      this.spawnTimer = this.pacing === 'peak' ? 1.6 : 2.6;
    }
  }

  // ---------------------------------------------------------------- inimigos
  _spawnEnemy(frontBias) {
    if (!this.template) return null;
    const others = this.enemies.filter((e) => e.state !== 'death').map((e) => ({ x: e.x, z: e.z }));
    const sp = pickSpawnPoint({ px: this.px, pz: this.pz, heading: this.heading, rng: this.rng, frontBias, others });

    const root = SkeletonUtils.clone(this.template.scene);
    const meshes = [];
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.frustumCulled = false; // o esqueleto animado sai do volume de bind; evita sumiço no canto da tela
      obj.material = Array.isArray(obj.material) ? obj.material.map((m) => m.clone()) : obj.material.clone();
      meshes.push(obj);
    });
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const scale = 1.65 / (Math.max(size.x, size.y, size.z) || 1);
    root.scale.setScalar(scale);
    root.visible = false;
    this.group.add(root);

    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const [name, clip] of Object.entries(this.clips)) actions[name] = mixer.clipAction(clip);

    const e = {
      id: `monster-${this.seq++}`, root, meshes, mixer, actions, clip: null, clipName: '',
      x: sp.x, z: sp.z, baseY: -box.min.y * scale + GROUND_Y, sink: 0,
      height: Math.max(1.2, size.y * scale), yaw: 0,
      hp: 100, maxHp: 100, state: 'portal', timer: PORTAL_TELEGRAPH,
      orbitDir: this.rng() < 0.5 ? -1 : 1, attackCd: 0.4, attacks: 0,
      flash: 0, stagger: 0, fledOnce: false, slot: null, portal: null, speedMul: 0.92 + this.rng() * 0.2
    };
    e.yaw = faceYaw(e.x, e.z, this.px, this.pz);
    root.rotation.y = e.yaw;
    root.position.set(e.x, e.baseY, e.z);
    this._setClipping(e, true);
    this._openPortal(e);
    this.enemies.push(e);
    this._refreshSlots();
    this._warn(e);
    return e;
  }

  _warn(e) {
    const rel = relativeBearing(this.px, this.pz, this.heading, e.x, e.z);
    this.cb.onSpawnWarning?.({ enemyId: e.id, angle: rel.angle, dist: rel.dist, label: bearingLabel(rel.angle) });
  }

  _openPortal(e) {
    if (e.portal) return;
    this._portalTex ||= this.makePortalTexture();
    const mat = new THREE.MeshBasicMaterial({ map: this._portalTex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1.2, 28), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(e.x, GROUND_Y + 0.03, e.z);
    mesh.scale.setScalar(0.05);
    this.group.add(mesh);
    e.portal = { mesh, mat };
  }

  _closePortal(e) {
    if (!e.portal) return;
    this.group.remove(e.portal.mesh);
    e.portal.mesh.geometry.dispose();
    e.portal.mat.dispose();
    e.portal = null;
  }

  _setClipping(e, on) {
    const planes = on ? [this.floorPlane] : [];
    for (const m of e.meshes) {
      for (const mat of (Array.isArray(m.material) ? m.material : [m.material])) mat.clippingPlanes = planes;
    }
  }

  _play(e, name, loop = true, speed = 1) {
    const next = e.actions[name] || e.actions.idle;
    if (!next) return;
    if (loop) { e.loco = name; e.locoSpeed = speed; }
    if (e.clip === next) { next.timeScale = speed; return; }
    next.enabled = true;
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.timeScale = speed;
    if (e.clip) e.clip.crossFadeTo(next, 0.14, true);
    next.play();
    e.clip = next;
    e.clipName = name;
  }

  _face(e, dt, tx, tz) {
    e.yaw = approachAngle(e.yaw, faceYaw(e.x, e.z, tx, tz), 9 * dt);
    e.root.rotation.y = e.yaw;
  }

  _refreshSlots() {
    const list = this.enemies
      .filter((e) => e.state !== 'death' && e.state !== 'retreat_portal')
      .map((e) => ({ id: e.id, theta: toPolar(this.px, this.pz, e.x, e.z).theta }));
    const slots = assignSurroundSlots(list);
    for (const e of this.enemies) e.slot = slots.get(e.id) ?? null;
  }

  _startRetreat(e) {
    e.state = 'retreat_portal';
    e.timer = SINK_TIME;
    this._openPortal(e);
    this._setClipping(e, true);
    this._play(e, 'crouch', true, 1.2);
  }

  _stepEnemy(e, dt) {
    e.mixer.update(dt);
    e.timer -= dt;
    e.attackCd = Math.max(0, e.attackCd - dt);

    if (e.flash > 0) {
      e.flash = Math.max(0, e.flash - dt);
      const v = e.flash > 0 ? 0.6 : 0;
      for (const m of e.meshes) for (const mat of (Array.isArray(m.material) ? m.material : [m.material])) mat.emissive?.setRGB(v, 0, 0);
    }
    if (e.stagger > 0) {
      e.stagger -= dt;
      if (e.stagger <= 0 && e.state !== 'death' && e.loco) { e.clip = null; this._play(e, e.loco, true, e.locoSpeed); }
    }
    if (e.state === 'death') return;

    const slow = e.stagger > 0 ? 0.25 : 1;
    const pol = toPolar(this.px, this.pz, e.x, e.z);
    let r = pol.r;
    let theta = pol.theta;
    let moved = false;

    switch (e.state) {
      case 'portal': {
        const p = clamp(1 - e.timer / PORTAL_TELEGRAPH, 0, 1);
        e.portal.mesh.scale.setScalar(Math.min(1.28, p * 1.6));
        e.portal.mesh.rotation.z += dt * 3.8;
        this._face(e, dt, this.px, this.pz);
        if (e.timer <= 0) {
          e.state = 'entering';
          e.timer = EMERGE_TIME;
          e.root.visible = true;
          this._play(e, 'emerge', false, 1.05);
        }
        break;
      }
      case 'entering': {
        const p = 1 - Math.max(0, e.timer / EMERGE_TIME);
        e.portal.mesh.scale.setScalar(p < 0.78 ? 1.28 : Math.max(0.01, (1 - p) * 5.6));
        e.portal.mesh.rotation.z += dt * 3.8;
        e.portal.mat.opacity = p < 0.8 ? 0.95 : Math.max(0, (1 - p) * 4.5);
        this._face(e, dt, this.px, this.pz);
        if (e.timer <= 0) {
          this._setClipping(e, false);
          this._closePortal(e);
          e.state = 'approach';
          e.timer = 2.2 + this.rng() * 1.2;
          this._play(e, r > 9 ? 'walk' : 'run', true, 1.2);
        }
        break;
      }
      case 'approach': {
        r -= (r > 9 ? 2.9 : 3.7) * e.speedMul * slow * dt;
        if (e.slot !== null) theta = approachAngle(theta, e.slot, 0.5 * dt);
        moved = true;
        this._face(e, dt, this.px, this.pz);
        this._play(e, r > 9 ? 'walk' : 'run', true, 1.2);
        if (r <= ATTACK_RADIUS) {
          e.state = 'attack'; e.attackCd = 0.4; e.attacks = 0;
          this._play(e, 'attack', true, 1.2);
        } else if (r > 18) {
          this._startRetreat(e); // jogador se afastou muito: o monstro some por um portal e ressurge perto
        } else if (e.timer <= 0 && r > 4.2 && r < 8.5) {
          e.orbitDir = this.rng() < 0.5 ? -1 : 1;
          if (this.rng() < 0.35) { e.state = 'jump'; e.timer = 1.1; this._play(e, 'jump', true, 1.25); }
          else { e.state = 'flank'; e.timer = 1.6 + this.rng() * 1.2; this._play(e, 'run', true, 1.25); }
        }
        break;
      }
      case 'flank': {
        theta += e.orbitDir * (3.4 / Math.max(r, 2)) * slow * dt; // órbita em volta do jogador
        r += (clamp(r, 4, 6) - r) * Math.min(1, dt * 1.2);
        moved = true;
        this._face(e, dt, this.px, this.pz);
        if (e.timer <= 0) { e.state = 'approach'; e.timer = 2 + this.rng(); this._play(e, 'run', true, 1.2); }
        break;
      }
      case 'jump': {
        r -= 5.4 * slow * dt;
        theta += e.orbitDir * 0.5 * dt;
        moved = true;
        this._face(e, dt, this.px, this.pz);
        if (r <= ATTACK_RADIUS) { e.state = 'attack'; e.attackCd = 0.3; e.attacks = 0; this._play(e, 'attack', true, 1.2); }
        else if (e.timer <= 0) { e.state = 'approach'; e.timer = 1.6; this._play(e, 'run', true, 1.2); }
        break;
      }
      case 'attack': {
        r += (2.45 - r) * Math.min(1, dt * 4);
        if (e.slot !== null) theta = approachAngle(theta, e.slot, 0.3 * dt);
        moved = true;
        this._face(e, dt, this.px, this.pz);
        if (r > 3.7) { e.state = 'approach'; e.timer = 2; this._play(e, 'run', true, 1.2); }
        else if (e.attackCd <= 0 && e.stagger <= 0) {
          e.attackCd = 1.05;
          e.attacks++;
          this.cb.onEnemyAttack?.({ enemyId: e.id, damage: 16 });
          if (e.attacks >= 3) { // bate e corre: vira de costas e foge para curar
            e.attacks = 0;
            if (this.rng() < 0.55) { e.state = 'flee'; e.timer = 2.8; this._play(e, 'run', true, 1.35); }
            else { e.state = 'flank'; e.timer = 1.8; e.orbitDir = this.rng() < 0.5 ? -1 : 1; this._play(e, 'run', true, 1.25); }
          }
        }
        break;
      }
      case 'flee': {
        r += 4.8 * slow * dt;
        theta += e.orbitDir * 0.25 * dt;
        moved = true;
        this._face(e, dt, e.x + (e.x - this.px), e.z + (e.z - this.pz)); // de costas para o jogador
        if (r >= 10.5 || (e.timer <= 0 && r >= 6.5)) this._startRetreat(e);
        break;
      }
      case 'retreat_portal': {
        const p = 1 - Math.max(0, e.timer / SINK_TIME);
        e.sink = p * 2.1;
        e.portal.mesh.scale.setScalar(p < 0.72 ? Math.min(1.25, 0.25 + p * 1.8) : Math.max(0.01, (1 - p) * 4.5));
        e.portal.mesh.rotation.z -= dt * 4.4;
        e.portal.mat.opacity = p < 0.75 ? 0.95 : Math.max(0, (1 - p) * 4);
        if (e.timer <= 0) this._relocate(e);
        break;
      }
      default: break;
    }

    if (moved) {
      const p = fromPolar(this.px, this.pz, Math.max(MIN_ENEMY_RADIUS, r), theta);
      e.x = p.x; e.z = p.z;
    }
  }

  // Monstro curado ressurge em outro ângulo 360° com novo aviso de direção
  _relocate(e) {
    this._closePortal(e);
    e.hp = Math.min(e.maxHp, e.hp + 45);
    e.sink = 0;
    const others = this.enemies.filter((o) => o !== e && o.state !== 'death').map((o) => ({ x: o.x, z: o.z }));
    const sp = pickSpawnPoint({ px: this.px, pz: this.pz, heading: this.heading, rng: this.rng, others });
    e.x = sp.x; e.z = sp.z;
    e.root.visible = false;
    e.state = 'portal';
    e.timer = PORTAL_TELEGRAPH;
    e.yaw = faceYaw(e.x, e.z, this.px, this.pz);
    e.root.rotation.y = e.yaw;
    this._openPortal(e);
    this._setClipping(e, true);
    this._refreshSlots();
    this._warn(e);
  }

  _disposeEnemy(e) {
    try { e.mixer.stopAllAction(); } catch { /* noop */ }
    this._closePortal(e);
    this.group.remove(e.root);
    for (const m of e.meshes) for (const mat of (Array.isArray(m.material) ? m.material : [m.material])) mat.dispose();
  }

  // ---------------------------------------------------------------- acerto e mira
  _targets() {
    const k = this.isMobile ? 1.2 : 1.05; // tolerância de mira maior no toque
    return this.enemies
      .filter((e) => !NOT_HITTABLE.has(e.state))
      .map((e) => ({ id: e.id, spheres: bodySpheres(e.x, e.z, e.height, k) }));
  }

  _aim() {
    this._inv.copy(this.group.matrixWorld).invert();
    this._o.set(0, 0, 0).applyMatrix4(this._inv);
    this._d.set(0, 0, -1).transformDirection(this._inv);
    return pickHit(this._o, this._d, this._targets());
  }

  /** Dispara um tiro no centro da tela. Retorna o resultado para o HUD/placar. */
  shoot(damage, headshotDamage) {
    const hit = this._aim();
    if (!hit) return { hit: false };
    const e = this.enemies.find((x) => x.id === hit.id);
    if (!e || e.state === 'death') return { hit: false };

    const dmg = Math.max(1, Math.round(hit.headshot ? headshotDamage : damage));
    e.hp = Math.max(0, e.hp - dmg);
    e.flash = 0.14;

    if (e.hp <= 0) {
      e.state = 'death';
      e.timer = 1.45;
      this._setClipping(e, false);
      this._closePortal(e);
      this._play(e, 'death', false, 1.15);
      this._refreshSlots();
      return { hit: true, enemyId: e.id, isHeadshot: hit.headshot, part: hit.part, damage: dmg, remainingHp: 0, eliminated: true };
    }

    e.stagger = 0.3;
    this._play(e, 'crouch', false, 1.7);
    if (e.hp <= e.maxHp * 0.45 && !e.fledOnce) { // ferido: vira de costas e corre para o portal
      e.fledOnce = true;
      e.state = 'flee';
      e.timer = 2.8;
      e.orbitDir = this.rng() < 0.5 ? -1 : 1;
      e.loco = 'run'; e.locoSpeed = 1.35;
    } else if (e.state === 'approach' || e.state === 'attack') {
      e.state = 'flank';
      e.timer = 1.2;
      e.orbitDir = this.rng() < 0.5 ? -1 : 1;
      e.loco = 'run'; e.locoSpeed = 1.25;
    }
    return { hit: true, enemyId: e.id, isHeadshot: hit.headshot, part: hit.part, damage: dmg, remainingHp: e.hp, eliminated: false };
  }

  // ---------------------------------------------------------------- HUD
  /** Posições relativas ao olhar do jogador para radar e setas de borda (frente = topo do radar). */
  radarPoints() {
    return this.enemies
      .filter((e) => e.state !== 'death')
      .map((e) => {
        const rel = relativeBearing(this.px, this.pz, this.heading, e.x, e.z);
        return {
          nx: clamp(rel.right / RADAR_RANGE, -0.92, 0.92),
          nz: clamp(-rel.forward / RADAR_RANGE, -0.92, 0.92),
          angle: rel.angle,
          dist: rel.dist,
          offscreen: Math.abs(rel.angle) > 0.62,
          fleeing: e.state === 'flee' || e.state === 'retreat_portal',
          spawning: e.state === 'portal' || e.state === 'entering'
        };
      });
  }

  debugSnapshot() {
    return {
      heading: this.heading, pitch: this.pitch, px: this.px, pz: this.pz, locked: this.locked,
      enemies: this.enemies.map((e) => {
        const rel = relativeBearing(this.px, this.pz, this.heading, e.x, e.z);
        return { id: e.id, state: e.state, hp: e.hp, dist: +rel.dist.toFixed(2), angle: +rel.angle.toFixed(2), visible: e.root.visible };
      })
    };
  }
}
