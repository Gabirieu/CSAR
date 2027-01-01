// ================= CS:AR 3D WEAPON & SOLO ENEMY RENDERER (THREE.JS + GLTFLOADER) =================
// Desenvolvido pela FGDeveloper's.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SoloWorld } from './solo-world.js';

function createMuzzleTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;

  const grad = ctx.createRadialGradient(cx, cx, 4, cx, cx, cx);
  grad.addColorStop(0, 'rgba(255, 255, 240, 1)');
  grad.addColorStop(0.28, 'rgba(255, 205, 80, 0.92)');
  grad.addColorStop(0.6, 'rgba(255, 120, 20, 0.42)');
  grad.addColorStop(1, 'rgba(255, 80, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Star spikes
  ctx.save();
  ctx.translate(cx, cx);
  ctx.fillStyle = 'rgba(255, 248, 200, 0.92)';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, -cx * 0.92);
    ctx.lineTo(7, -10);
    ctx.lineTo(-7, -10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPortalTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;

  // Vórtice escuro no centro + anel energético laranja/vermelho brilhante
  const grad = ctx.createRadialGradient(cx, cx, 8, cx, cx, cx);
  grad.addColorStop(0.0, 'rgba(8, 5, 16, 0.96)');
  grad.addColorStop(0.45, 'rgba(30, 8, 22, 0.92)');
  grad.addColorStop(0.68, 'rgba(239, 68, 68, 0.88)');
  grad.addColorStop(0.80, 'rgba(249, 115, 22, 0.98)');
  grad.addColorStop(0.90, 'rgba(253, 224, 71, 0.65)');
  grad.addColorStop(1.0, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cx);
  for (let i = 0; i < 12; i++) {
    ctx.rotate((Math.PI * 2) / 12);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(251, 146, 60, 0.85)' : 'rgba(239, 68, 68, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, cx * 0.72, 0, 0.42);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

class Weapon3DEngine {
  constructor() {
    this.isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    this.canvas = document.getElementById('weapon-3d-canvas');
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.05, 60);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: !this.isMobile,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.15 : 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.localClippingEnabled = true;

    // Tactical studio lighting
    this.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.35));

    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(1.5, 2.5, 2.0);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x00e5ff, 0.65);
    rim.position.set(-2.0, 1.0, -1.5);
    this.scene.add(rim);

    // Dynamic muzzle light
    this.muzzleLight = new THREE.PointLight(0xffaa33, 0, 4.8);
    this.muzzleLight.position.set(0.25, -0.05, -1.4);
    this.scene.add(this.muzzleLight);

    // 3D Muzzle Flash sprite + crossed glow planes attached to weapon pivot
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);

    const flashTex = createMuzzleTexture();
    const flashMat = new THREE.SpriteMaterial({
      map: flashTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.muzzleFlash = new THREE.Sprite(flashMat);
    this.muzzleFlash.scale.set(0.26, 0.26, 1);
    this.muzzleFlash.visible = false;
    this.pivot.add(this.muzzleFlash);

    // 3D Tracer pool reutilizável (zero alloc / zero GC durante rajadas automáticas)
    this.tracerGeo = new THREE.BoxGeometry(0.012, 0.012, 0.9);
    this.tracerPool = [];
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending
      });
      const mesh = new THREE.Mesh(this.tracerGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.tracerPool.push({ mesh, dir: new THREE.Vector3(), speed: 85, life: 0, active: false });
    }
    this._tmpStart = new THREE.Vector3();
    this._tmpTarget = new THREE.Vector3(0, 0, -18);
    this.gameActive = false;

    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.loadingPromises = new Map();
    this.thumbnails = new Map();
    this.thumbQueueRunning = false;
    this.preview = null; // { renderer, scene, camera, root, rafId, activeId }
    this.menuChar = null; // { renderer, scene, camera, mixer, root, clock, rafId, mouseX }
    this.current = null; // { id, group, mixer, namedActions, activeAction, cfg }
    this.clock = new THREE.Clock();

    this.recoilZ = 0;
    this.recoilPitch = 0;
    this.reloadDip = 0;
    this.shakeAmount = 0;
    this.hidden = false;
    this._actionTimer = null;
    this._muzzleTimer = null;

    window.addEventListener('resize', () => this.resize());
    this.animate();
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setVisible(visible) {
    this.hidden = !visible;
    this.pivot.visible = visible;
    // Em Modo Solo com inimigos 3D ativos, mantém o canvas visível no scope (aplica zoom ótico 3D 2.2x) e esconde só a arma!
    if (this.soloActive) {
      if (this.renderer?.domElement) this.renderer.domElement.style.visibility = 'visible';
      this.camera.fov = visible ? 52 : 24;
      this.camera.updateProjectionMatrix();
      if (!visible) {
        this.muzzleLight.intensity = 0;
        this.muzzleFlash.visible = false;
      }
      return;
    }
    if (this.renderer?.domElement) {
      this.renderer.domElement.style.visibility = visible ? 'visible' : 'hidden';
    }
    if (!visible && this.renderer) {
      this.muzzleLight.intensity = 0;
      this.muzzleFlash.visible = false;
      this.renderer.clear();
    }
  }

  _sanitizeModel(root, weaponCfg) {
    const hidePrefixes = weaponCfg?.hideMeshes || ['Plane', 'Circle'];
    root.traverse((obj) => {
      if (obj.isMesh) {
        const nm = obj.name || '';
        if (hidePrefixes.some((p) => nm.startsWith(p))) {
          obj.visible = false;
        }
      }
    });
  }

  _computeVisibleBox(root) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const tmp = new THREE.Box3();
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.visible) return;
      if (obj.isSkinnedMesh && obj.skeleton) {
        obj.skeleton.update();
      }
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      tmp.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
      if (isFinite(tmp.min.x) && isFinite(tmp.max.x)) {
        box.union(tmp);
      }
    });
    if (box.isEmpty()) box.setFromObject(root);
    return box;
  }

  _buildStandardActions(root, gltf, weaponCfg) {
    const mixer = new THREE.AnimationMixer(root);
    const namedActions = {};
    const reverseSlots = new Set();

    // Apenas os 5 estados padronizados: draw, idle, fire, reload, holster
    const ALLOWED = ['draw', 'idle', 'fire', 'reload', 'holster'];

    if (weaponCfg.clips && gltf.animations.length > 0) {
      for (const slot of ALLOWED) {
        const spec = weaponCfg.clips[slot];
        if (!spec) continue;
        const isRev = spec.endsWith(':reverse');
        const clipName = isRev ? spec.replace(':reverse', '') : spec;
        const clip = THREE.AnimationClip.findByName(gltf.animations, clipName);
        if (clip) {
          namedActions[slot] = mixer.clipAction(clip);
          if (isRev) reverseSlots.add(slot);
        }
      }
    }

    if (weaponCfg.subclips && gltf.animations.length > 0) {
      const baseClip = gltf.animations[0];
      const fps = weaponCfg.subclips.fps || 30;
      for (const slot of ['idle', 'fire', 'fire2', 'reload', 'reloadEmpty', 'draw', 'holster']) {
        const range = weaponCfg.subclips[slot];
        if (Array.isArray(range) && range.length === 2) {
          const sub = THREE.AnimationUtils.subclip(baseClip, `${weaponCfg.id}_${slot}`, range[0], range[1], fps);
          if (sub && sub.duration > 0) {
            namedActions[slot] = mixer.clipAction(sub);
          }
        }
      }
      // Fallback: se o modelo não tiver subclip 'holster' explícito, reutiliza 'draw' em reverso
      if (!namedActions.holster && weaponCfg.subclips.draw) {
        const range = weaponCfg.subclips.draw;
        const subH = THREE.AnimationUtils.subclip(baseClip, `${weaponCfg.id}_holster`, range[0], range[1], fps);
        if (subH && subH.duration > 0) {
          namedActions.holster = mixer.clipAction(subH);
          reverseSlots.add('holster');
        }
      }
    }

    return { mixer, namedActions, reverseSlots };
  }

  async _loadWeaponEntry(weaponCfg, onStatus) {
    if (this.cache.has(weaponCfg.id)) return this.cache.get(weaponCfg.id);
    if (this.loadingPromises.has(weaponCfg.id)) return this.loadingPromises.get(weaponCfg.id);

    const promise = (async () => {
      onStatus && onStatus(`Carregando 3D: ${weaponCfg.shortName}...`);
      const gltf = await new Promise((resolve, reject) => {
        this.loader.load(weaponCfg.file, resolve, undefined, reject);
      });

      const root = gltf.scene;
      this._sanitizeModel(root, weaponCfg);
      const { mixer, namedActions, reverseSlots } = this._buildStandardActions(root, gltf, weaponCfg);

      // Aplica o frame de idle antes de medir o Box3 (corrige SkinnedMeshes como csar-3d-08)
      if (namedActions.idle) {
        namedActions.idle.reset().play();
        mixer.update(0.05);
      }

      const box = this._computeVisibleBox(root);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const targetSize = 0.85 * (weaponCfg.transform?.scale || 1.0);
      const normScale = targetSize / maxDim;

      const wrapper = new THREE.Group();
      root.scale.setScalar(normScale);
      root.position.sub(center.multiplyScalar(normScale));
      wrapper.add(root);

      const pos = weaponCfg.transform?.pos || [0.26, -0.28, -0.78];
      const rot = weaponCfg.transform?.rot || [0, Math.PI, 0];
      wrapper.position.set(pos[0], pos[1], pos[2]);
      wrapper.rotation.set(rot[0], rot[1], rot[2]);

      const entry = {
        id: weaponCfg.id,
        group: wrapper,
        mixer,
        namedActions,
        reverseSlots,
        activeAction: null,
        cfg: weaponCfg
      };

      this.cache.set(weaponCfg.id, entry);
      this.loadingPromises.delete(weaponCfg.id);
      onStatus && onStatus('3D OK');
      return entry;
    })().catch((err) => {
      this.loadingPromises.delete(weaponCfg.id);
      throw err;
    });

    this.loadingPromises.set(weaponCfg.id, promise);
    return promise;
  }

  /**
   * Pré-carrega em segundo plano as armas mais usadas para troca instantânea sem delay.
   */
  preloadWeapons(ids = []) {
    const queue = ids.filter((id) => window.CSWeapons?.[id] && !this.cache.has(id));
    const step = () => {
      const nextId = queue.shift();
      if (!nextId) return;
      this._loadWeaponEntry(window.CSWeapons[nextId]).catch(() => {}).finally(() => {
        if (queue.length > 0) setTimeout(step, 350);
      });
    };
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => step(), { timeout: 2500 });
    } else {
      setTimeout(step, 1200);
    }
  }

  _resolvePreviewCfg(itemId) {
    if (window.CSWeapons?.[itemId]) return window.CSWeapons[itemId];
    const supplies = {
      supply_armor: { file: 'assets/models/supplies/armor-kit.glb', previewScale: 1.42, isSupply: true },
      supply_ammo: { file: 'assets/models/supplies/ammo-crate.glb', previewScale: 1.38, isSupply: true }
    };
    return supplies[itemId] || null;
  }

  /**
   * Ajusta a câmera para enquadrar 100% da esfera envolvente do modelo em qualquer ângulo 360°,
   * aceitando raio explícito (essencial para SkinnedMesh cujo Box3 padrão ignora a pose).
   */
  _fitCameraToObject(cam, object, padding = 1.24, yBias = 0.12, explicitRadius = null) {
    let r = explicitRadius;
    if (!r) {
      const box = new THREE.Box3().setFromObject(object);
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      r = Math.max(sphere.radius, 0.05);
    }
    const vFov = THREE.MathUtils.degToRad(cam.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * cam.aspect);
    const distV = (r * padding) / Math.sin(vFov / 2);
    const distH = (r * padding) / Math.sin(hFov / 2);
    const dist = Math.max(distV, distH);
    cam.position.set(0, r * yBias, dist);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
  }

  /**
   * Pré-carrega miniaturas 3D reais para TODAS as armas e suprimentos da Loja em segundo plano
   * usando enquadramento exato por esfera envolvente (zero cortes).
   */
  async preloadAllThumbnails() {
    if (this.thumbQueueRunning) return;
    this.thumbQueueRunning = true;

    const allIds = [...Object.keys(window.CSWeapons || {}), 'supply_armor', 'supply_ammo']
      .filter((id) => !this.thumbnails.has(id));
    if (allIds.length === 0) {
      this.thumbQueueRunning = false;
      return;
    }

    const tw = 320, th = 210;
    const offRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    offRenderer.setPixelRatio(1);
    offRenderer.setSize(tw, th);
    offRenderer.outputColorSpace = THREE.SRGBColorSpace;
    offRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    offRenderer.toneMappingExposure = 1.3;

    const offScene = new THREE.Scene();
    offScene.add(new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 1.65));
    const kLight = new THREE.DirectionalLight(0xffffff, 2.2);
    kLight.position.set(2, 3, 2.5);
    offScene.add(kLight);
    const rLight = new THREE.DirectionalLight(0xf97316, 1.0);
    rLight.position.set(-2.5, 1, -2);
    offScene.add(rLight);

    const offCam = new THREE.PerspectiveCamera(34, tw / th, 0.05, 60);

    for (const id of allIds) {
      if (this.thumbnails.has(id)) continue;
      const cfg = this._resolvePreviewCfg(id);
      if (!cfg) continue;
      try {
        const gltf = await new Promise((resolve, reject) => {
          this.loader.load(cfg.file, resolve, undefined, reject);
        });
        const model = gltf.scene;
        if (!cfg.isSupply) {
          this._sanitizeModel(model, cfg);
          const { mixer: m, namedActions: acts } = this._buildStandardActions(model, gltf, cfg);
          if (acts.idle) { acts.idle.reset().play(); m.update(0.05); }
        }

        const box = cfg.isSupply ? new THREE.Box3().setFromObject(model) : this._computeVisibleBox(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 1.0 / maxDim;

        const pivot = new THREE.Group();
        model.scale.setScalar(scale);
        model.position.sub(center.multiplyScalar(scale));
        pivot.add(model);
        pivot.rotation.set(cfg.isSupply ? 0.16 : 0.06, cfg.isSupply ? Math.PI * 0.24 : Math.PI * 0.44, 0);
        offScene.add(pivot);

        // Enquadramento matemático exato (usa raio real pós-normalização, compatível com SkinnedMesh)
        const normRadius = Math.max(0.55, (size.length() * scale) * 0.56);
        this._fitCameraToObject(offCam, pivot, cfg.isSupply ? 1.15 : 1.26, 0.1, normRadius);
        offRenderer.render(offScene, offCam);
        const dataUrl = offRenderer.domElement.toDataURL('image/png');
        this.thumbnails.set(id, dataUrl);
        window.dispatchEvent(new CustomEvent('cs-thumb-ready', { detail: { weaponId: id } }));

        offScene.remove(pivot);
      } catch {
        // segue para próximo item
      }
      await new Promise((r) => setTimeout(r, 40));
    }

    offRenderer.dispose();
    this.thumbQueueRunning = false;
  }

  /**
   * Renderiza o personagem 3D animado (assets/models/characters/soldier.glb) no Menu Principal.
   */
  async initMenuCharacter(canvasEl) {
    if (!canvasEl || this.menuChar) return;
    const w = canvasEl.clientWidth || 460;
    const h = canvasEl.clientHeight || 540;

    const mRenderer = new THREE.WebGLRenderer({ canvas: canvasEl, alpha: true, antialias: true, powerPreference: 'high-performance' });
    mRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    mRenderer.setSize(w, h, false);
    mRenderer.outputColorSpace = THREE.SRGBColorSpace;
    mRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    mRenderer.toneMappingExposure = 1.25;

    const mScene = new THREE.Scene();
    mScene.add(new THREE.HemisphereLight(0xf1f5f9, 0x0f172a, 1.35));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2.2, 3.5, 3.0);
    mScene.add(key);
    const rimOrange = new THREE.DirectionalLight(0xf97316, 1.45);
    rimOrange.position.set(-2.5, 1.8, -1.5);
    mScene.add(rimOrange);
    const rimCyan = new THREE.DirectionalLight(0x22d3ee, 0.75);
    rimCyan.position.set(2.5, 0.8, -2.0);
    mScene.add(rimCyan);

    const mCam = new THREE.PerspectiveCamera(36, w / h, 0.1, 50);
    mCam.position.set(0, 1.0, 3.45);
    mCam.lookAt(0, 0.96, 0);

    const stateObj = { renderer: mRenderer, scene: mScene, camera: mCam, mixer: null, root: null, clock: new THREE.Clock(), rafId: null, mouseX: 0, active: true };
    this.menuChar = stateObj;

    window.addEventListener('pointermove', (e) => {
      if (!stateObj.active) return;
      stateObj.mouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.45;
    });

    window.addEventListener('resize', () => {
      if (!stateObj.active || !canvasEl.clientWidth || !canvasEl.clientHeight) return;
      mCam.aspect = canvasEl.clientWidth / canvasEl.clientHeight;
      mCam.updateProjectionMatrix();
      mRenderer.setSize(canvasEl.clientWidth, canvasEl.clientHeight, false);
    });

    try {
      const gltf = await new Promise((resolve, reject) => {
        this.loader.load('assets/models/characters/soldier.glb', resolve, undefined, reject);
      });
      const root = gltf.scene;
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const scale = 1.92 / (size.y || 1);
      root.scale.setScalar(scale);
      root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

      const pivot = new THREE.Group();
      pivot.add(root);
      pivot.rotation.y = -0.28;
      mScene.add(pivot);
      stateObj.root = pivot;

      if (gltf.animations && gltf.animations.length > 0) {
        const mixer = new THREE.AnimationMixer(root);
        const base = gltf.animations[0];

        // Subclips interiores limpos (evitando frame 0 e picos de fronteira que causavam T-pose)
        const makeClip = (name, s, e) => {
          const c = THREE.AnimationUtils.subclip(base, name, s, e, 30);
          return c && c.duration > 0.15 ? c : null;
        };
        const clips = {
          idle: makeClip('op_idle', 18, 56),
          aim: makeClip('op_aim', 76, 102),
          inspect: makeClip('op_inspect', 128, 174),
          jog: makeClip('op_jog', 248, 294)
        };
        const acts = {};
        for (const [k, c] of Object.entries(clips)) {
          if (!c) continue;
          const a = mixer.clipAction(c);
          a.setLoop(k === 'idle' ? THREE.LoopRepeat : THREE.LoopOnce, k === 'idle' ? Infinity : 1);
          a.clampWhenFinished = k !== 'idle';
          acts[k] = a;
        }

        let currentAct = acts.idle || mixer.clipAction(base);
        currentAct.reset().play();
        mixer.update(0.05);
        stateObj.mixer = mixer;

        // Sequência suave no lugar: idle -> aim -> idle -> inspect -> idle -> jog (sem nunca entrar em T-pose)
        const sequence = ['aim', 'inspect', 'jog'].filter((k) => acts[k]);
        let seqIdx = 0;
        let phaseTimer = 0;
        let phase = 'idle';

        stateObj.updatePlaylist = (dt) => {
          if (!acts.idle || sequence.length === 0) return;
          phaseTimer += dt;
          if (phase === 'idle' && phaseTimer >= 3.4) {
            const nextKey = sequence[seqIdx % sequence.length];
            seqIdx++;
            const nextAct = acts[nextKey];
            if (nextAct && nextAct !== currentAct) {
              nextAct.reset().play();
              currentAct.crossFadeTo(nextAct, 0.35, true);
              currentAct = nextAct;
              phase = 'action';
              phaseTimer = 0;
              stateObj.actionDur = Math.max(0.7, (nextAct.getClip().duration || 1.1) - 0.25);
            }
          } else if (phase === 'action' && phaseTimer >= (stateObj.actionDur || 1.0)) {
            acts.idle.reset().play();
            currentAct.crossFadeTo(acts.idle, 0.35, true);
            currentAct = acts.idle;
            phase = 'idle';
            phaseTimer = 0;
          }
        };
      }

      // Garante enquadramento exato cabeça-aos-pés com folga vertical (zero corte)
      const posedBox = new THREE.Box3().setFromObject(pivot);
      const posedSize = posedBox.getSize(new THREE.Vector3());
      const posedCenter = posedBox.getCenter(new THREE.Vector3());
      const vFov = THREE.MathUtils.degToRad(mCam.fov);
      const neededDist = ((posedSize.y * 1.14) / 2) / Math.tan(vFov / 2);
      mCam.position.set(0, posedCenter.y + 0.04, Math.max(3.15, neededDist));
      mCam.lookAt(0, posedCenter.y, 0);
      mCam.updateProjectionMatrix();

      const loop = () => {
        if (!stateObj.active) return;
        const dt = Math.min(stateObj.clock.getDelta(), 0.05);
        if (stateObj.updatePlaylist) stateObj.updatePlaylist(dt);
        if (stateObj.mixer) stateObj.mixer.update(dt);
        if (stateObj.root) {
          stateObj.root.rotation.y = THREE.MathUtils.lerp(stateObj.root.rotation.y, -0.28 + stateObj.mouseX, dt * 4);
        }
        mRenderer.render(mScene, mCam);
        stateObj.rafId = requestAnimationFrame(loop);
      };
      stateObj.rafId = requestAnimationFrame(loop);
    } catch {
      // fallback silencioso
    }
  }

  setMenuCharacterActive(flag) {
    if (!this.menuChar) return;
    this.menuChar.active = Boolean(flag);
    if (!flag && this.menuChar.rafId) {
      cancelAnimationFrame(this.menuChar.rafId);
      this.menuChar.rafId = null;
    } else if (flag && !this.menuChar.rafId && this.menuChar.root) {
      this.menuChar.clock.getDelta();
      const st = this.menuChar;
      const loop = () => {
        if (!st.active) return;
        const dt = Math.min(st.clock.getDelta(), 0.05);
        if (st.updatePlaylist) st.updatePlaylist(dt);
        if (st.mixer) st.mixer.update(dt);
        if (st.root) st.root.rotation.y = THREE.MathUtils.lerp(st.root.rotation.y, -0.28 + st.mouseX, dt * 4);
        st.renderer.render(st.scene, st.camera);
        st.rafId = requestAnimationFrame(loop);
      };
      st.rafId = requestAnimationFrame(loop);
    }
  }

  /**
   * Retorna a miniatura PNG já capturada de uma arma (se disponível).
   */
  getThumbnail(weaponId) {
    return this.thumbnails.get(weaponId) || null;
  }

  /**
   * Renderiza um preview 3D real giratório da arma dentro do inspetor da Loja
   * e captura automaticamente uma miniatura PNG para o card da Loja.
   */
  async renderShopPreview(weaponId, containerEl) {
    const cfg = this._resolvePreviewCfg(weaponId);
    if (!cfg || !containerEl) return;

    const pw = Math.max(240, Math.round(containerEl.clientWidth || 340));
    const ph = Math.max(180, Math.round(containerEl.clientHeight || 230));

    if (!this.preview) {
      const pRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      pRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      pRenderer.setSize(pw, ph, false);
      pRenderer.outputColorSpace = THREE.SRGBColorSpace;
      pRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      pRenderer.toneMappingExposure = 1.28;

      const pScene = new THREE.Scene();
      pScene.add(new THREE.HemisphereLight(0xf1f5f9, 0x1e293b, 1.6));
      const pKey = new THREE.DirectionalLight(0xffffff, 2.15);
      pKey.position.set(2, 3, 2.5);
      pScene.add(pKey);
      const pRim = new THREE.DirectionalLight(0xf97316, 1.0);
      pRim.position.set(-2.5, 1, -2);
      pScene.add(pRim);

      const pCam = new THREE.PerspectiveCamera(35, pw / ph, 0.05, 60);

      this.preview = { renderer: pRenderer, scene: pScene, camera: pCam, root: null, rafId: null, activeId: null };
    } else {
      this.preview.renderer.setSize(pw, ph, false);
      this.preview.camera.aspect = pw / ph;
      this.preview.camera.updateProjectionMatrix();
    }

    this.preview.activeId = weaponId;
    // Limpa imediatamente o modelo anterior para não ficar "fantasma" durante o carregamento
    if (this.preview.root) {
      this.preview.scene.remove(this.preview.root);
      this.preview.root = null;
      this.preview.renderer.render(this.preview.scene, this.preview.camera);
    }
    containerEl.innerHTML = '';
    this.preview.renderer.domElement.style.width = '100%';
    this.preview.renderer.domElement.style.height = '100%';
    this.preview.renderer.domElement.style.display = 'block';
    containerEl.appendChild(this.preview.renderer.domElement);

    try {
      const gltf = await new Promise((resolve, reject) => {
        this.loader.load(cfg.file, resolve, undefined, reject);
      });
      if (!this.preview || this.preview.activeId !== weaponId) return;

      if (this.preview.root) {
        this.preview.scene.remove(this.preview.root);
      }

      const model = gltf.scene;
      if (!cfg.isSupply) {
        this._sanitizeModel(model, cfg);
        const { mixer: pMixer, namedActions: pActs } = this._buildStandardActions(model, gltf, cfg);
        if (pActs.idle) {
          pActs.idle.reset().play();
          pMixer.update(0.05);
        }
      }

      const box = cfg.isSupply ? new THREE.Box3().setFromObject(model) : this._computeVisibleBox(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const pScale = 1.0 / maxDim;
      const pivot = new THREE.Group();
      model.scale.setScalar(pScale);
      model.position.sub(center.multiplyScalar(pScale));
      pivot.add(model);
      pivot.rotation.set(cfg.isSupply ? 0.16 : 0.06, cfg.isSupply ? Math.PI * 0.24 : Math.PI * 0.42, 0);
      this.preview.scene.add(pivot);
      this.preview.root = pivot;

      // Enquadramento matemático exato pela esfera envolvente (compatível com SkinnedMesh em 360°)
      const normRadius = Math.max(0.55, (size.length() * pScale) * 0.58);
      this._fitCameraToObject(this.preview.camera, pivot, cfg.isSupply ? 1.18 : 1.32, 0.1, normRadius);

      // Renderiza 1 frame e salva miniatura real para os cards da loja
      this.preview.renderer.render(this.preview.scene, this.preview.camera);
      if (!this.thumbnails.has(weaponId)) {
        try {
          this.thumbnails.set(weaponId, this.preview.renderer.domElement.toDataURL('image/png'));
          window.dispatchEvent(new CustomEvent('cs-thumb-ready', { detail: { weaponId } }));
        } catch { /* noop */ }
      }

      if (!this.preview.rafId) {
        const spin = () => {
          if (!this.preview || !this.preview.activeId) return;
          if (this.preview.root) this.preview.root.rotation.y += 0.012;
          this.preview.renderer.render(this.preview.scene, this.preview.camera);
          this.preview.rafId = requestAnimationFrame(spin);
        };
        this.preview.rafId = requestAnimationFrame(spin);
      }
    } catch {
      // fallback silencioso mantém silhueta
    }
  }

  stopShopPreview() {
    if (!this.preview) return;
    this.preview.activeId = null;
    if (this.preview.rafId) {
      cancelAnimationFrame(this.preview.rafId);
      this.preview.rafId = null;
    }
  }

  async equip(weaponCfg, onStatus) {
    if (!weaponCfg) return;
    this.resize();
    clearTimeout(this._actionTimer);

    // Se já houver outra arma equipada, reproduz animação completa de Holster antes de trocar
    if (this.current && this.current.id !== weaponCfg.id) {
      const oldGroup = this.current.group;
      await new Promise((resolve) => {
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(); } };
        const started = this.playAction('holster', false, finish, { targetMs: 300 });
        if (!started) finish();
        else setTimeout(finish, 380);
      });
      this.pivot.remove(oldGroup);
    } else if (this.current) {
      this.pivot.remove(this.current.group);
    }

    const entry = await this._loadWeaponEntry(weaponCfg, onStatus);
    this.current = entry;
    this.pivot.add(entry.group);
    this.pivot.visible = !this.hidden;

    // Posiciona Muzzle Flash e luz na ponta do cano calibrada da arma
    const pos = weaponCfg.transform?.pos || [0.32, -0.32, -0.84];
    const mo = weaponCfg.muzzleOffset || [0, 0.08, -0.52];
    const fx = pos[0] + mo[0];
    const fy = pos[1] + mo[1];
    const fz = pos[2] + mo[2];
    this.muzzleFlash.position.set(fx, fy, fz);
    this.muzzleLight.position.set(fx, fy, fz - 0.15);

    this.playAction('draw', false, () => this.playAction('idle', true));
  }

  playAction(type, loop = false, onFinish = null, options = {}) {
    if (!this.current) return false;
    const { namedActions, reverseSlots } = this.current;
    const nextAction = namedActions[type];
    if (!nextAction) return false;

    clearTimeout(this._actionTimer);

    if (this._finishListener && this.current?.mixer) {
      this.current.mixer.removeEventListener('finished', this._finishListener);
      this._finishListener = null;
    }

    const isReverse = reverseSlots?.has(type);
    const isIdle = type === 'idle' && loop;
    nextAction.enabled = true;
    nextAction.reset();

    // Idle usa LoopPingPong em câmera lenta (0.25x): respiração linear e suave sem saltos em TODAS as armas
    if (isIdle) {
      nextAction.setLoop(THREE.LoopPingPong, Infinity);
    } else {
      nextAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    }
    nextAction.clampWhenFinished = !loop;

    const clipDur = nextAction.getClip()?.duration || 0.5;
    if (isReverse) {
      nextAction.time = clipDur;
      const revScale = options.targetMs && options.targetMs > 120
        ? THREE.MathUtils.clamp(clipDur / (options.targetMs / 1000), 1.0, 2.6)
        : 1.45;
      nextAction.timeScale = -revScale;
    } else if (isIdle) {
      nextAction.timeScale = clipDur < 0.2 ? 0.0 : 0.25;
    } else if (options.targetMs && options.targetMs > 120) {
      // Ajusta a velocidade (0.75x..4.0x) para concluir 100% da animação em sincronia exata com o áudio/HUD sem nunca cortar no meio
      nextAction.timeScale = THREE.MathUtils.clamp(clipDur / (options.targetMs / 1000), 0.75, 4.0);
    } else {
      nextAction.timeScale = type === 'fire' ? 1.15 : 1.0;
    }

    const fadeSec = isIdle ? 0.14 : (type === 'draw' || type === 'holster' ? 0.04 : 0.07);
    if (this.current.activeAction && this.current.activeAction !== nextAction) {
      this.current.activeAction.crossFadeTo(nextAction, fadeSec, true);
    }
    nextAction.play();
    this.current.activeAction = nextAction;

    if (!loop && onFinish) {
      const mixer = this.current.mixer;
      let fired = false;
      const done = () => {
        if (fired) return;
        fired = true;
        clearTimeout(this._actionTimer);
        if (this._finishListener && mixer) {
          mixer.removeEventListener('finished', this._finishListener);
          this._finishListener = null;
        }
        if (this.current?.activeAction === nextAction) onFinish();
      };
      // Usa o evento real 'finished' do AnimationMixer para NUNCA cortar reload/holster/draw antes do último frame
      if (mixer) {
        this._finishListener = (ev) => {
          if (ev.action === nextAction) done();
        };
        mixer.addEventListener('finished', this._finishListener);
      }
      const speed = Math.abs(nextAction.timeScale) || 1;
      const expectedMs = Math.max(120, (clipDur / speed) * 1000);
      // Fallback de segurança apenas se a aba ficar em background
      this._actionTimer = setTimeout(done, Math.round(expectedMs + 420));
    }
    return true;
  }

  setGameActive(flag) {
    this.gameActive = Boolean(flag);
    if (!this.gameActive) {
      this.muzzleLight.intensity = 0;
      this.muzzleFlash.visible = false;
      for (const tr of this.tracerPool) { tr.active = false; tr.mesh.visible = false; }
      this.renderer.clear();
    }
  }

  _spawnTracer() {
    const slot = this.tracerPool.find((t) => !t.active) || this.tracerPool[0];
    this._tmpStart.copy(this.muzzleFlash.position).add(this.pivot.position);
    slot.dir.copy(this._tmpTarget).sub(this._tmpStart).normalize();

    const isSniper = this.current?.cfg?.category === 'sniper';
    slot.mesh.material.color.setHex(isSniper ? 0x00e5ff : 0xffd166);
    slot.mesh.material.opacity = 0.9;
    slot.mesh.position.copy(this._tmpStart);
    slot.mesh.lookAt(this._tmpTarget);
    slot.mesh.visible = !this.hidden;
    slot.speed = isSniper ? 110 : 85;
    slot.life = 0.11;
    slot.active = true;
  }

  triggerFire() {
    const cfg = this.current?.cfg;
    const cat = cfg?.category || 'rifle';
    this.recoilZ = cat === 'sniper' ? 0.16 : cat === 'shotgun' ? 0.14 : 0.095;
    this.recoilPitch = cat === 'sniper' ? 0.22 : cat === 'shotgun' ? 0.19 : 0.13;
    this.shakeAmount = Math.min(0.055, this.shakeAmount + (cfg?.shake || 0.012));

    // Sincroniza luz + sprite 3D de Muzzle Flash na ponta do cano
    this.muzzleLight.intensity = cat === 'sniper' || cat === 'shotgun' ? 8.5 : 6.2;
    this.muzzleFlash.visible = !this.hidden;
    const flashSize = cat === 'sniper' || cat === 'shotgun' ? 0.34 : 0.24;
    this.muzzleFlash.scale.set(flashSize, flashSize, 1);
    this.muzzleFlash.material.rotation = Math.random() * Math.PI * 2;

    clearTimeout(this._muzzleTimer);
    this._muzzleTimer = setTimeout(() => {
      this.muzzleLight.intensity = 0;
      this.muzzleFlash.visible = false;
    }, 48);

    this._spawnTracer();
    // Suporte a disparo alternado (ex.: Double Shorty atira um lado de cada vez) e ciclo combinado (ex.: Crossbow)
    const hasAlt = Boolean(this.current?.namedActions?.fire2);
    const fireSlot = hasAlt ? ((this._fireToggle = !this._fireToggle) ? 'fire' : 'fire2') : 'fire';
    const fireOpts = cfg?.fireCycleMs ? { targetMs: cfg.fireCycleMs } : {};
    const fireAct = this.current?.namedActions?.[fireSlot];
    if (fireAct && this.current.activeAction === fireAct && !cfg?.fireCycleMs) {
      clearTimeout(this._actionTimer);
      fireAct.reset();
      fireAct.timeScale = 1.25;
      fireAct.play();
      const durMs = Math.max(120, ((fireAct.getClip().duration || 0.3) / 1.25) * 1000);
      this._actionTimer = setTimeout(() => {
        if (this.current?.activeAction === fireAct) this.playAction('idle', true);
      }, durMs);
    } else {
      this.playAction(fireSlot, false, () => this.playAction('idle', true), fireOpts);
    }
  }

  triggerReload(ms, isEmpty = false) {
    const dur = Math.max(600, Number(ms) || 1500);
    clearTimeout(this._reloadDipTimer);
    this.reloadDip = 1.0;
    const slot = (isEmpty && this.current?.namedActions?.reloadEmpty) ? 'reloadEmpty' : 'reload';
    this.playAction(slot, false, () => this.playAction('idle', true), { targetMs: dur });
    this._reloadDipTimer = setTimeout(() => { this.reloadDip = 0; }, dur);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    // Não queima GPU fora da partida; no Modo Solo continua renderizando inimigos 3D mesmo no scope
    if (!this.gameActive || (!this.current && !this.soloActive) || (this.hidden && !this.soloActive)) return;
    const t = this.clock.elapsedTime;

    if (this.current?.mixer && !this.hidden) {
      this.current.mixer.update(dt);
    }
    if (this.soloActive) {
      this.solo?.update(dt);
    }

    // Atualiza tracers 3D do pool (zero GC)
    for (let i = 0; i < this.tracerPool.length; i++) {
      const tr = this.tracerPool[i];
      if (!tr.active) continue;
      tr.mesh.position.addScaledVector(tr.dir, tr.speed * dt);
      tr.life -= dt;
      tr.mesh.material.opacity = Math.max(0, tr.life * 9);
      if (tr.life <= 0) {
        tr.active = false;
        tr.mesh.visible = false;
      }
    }

    // Camera shake proporcional à classe da arma
    if (this.shakeAmount > 0.0005) {
      this.camera.position.x = (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.y = (Math.random() - 0.5) * this.shakeAmount;
      this.camera.rotation.z = (Math.random() - 0.5) * this.shakeAmount * 1.4;
      this.shakeAmount = THREE.MathUtils.lerp(this.shakeAmount, 0, dt * 18);
    } else {
      this.camera.position.set(0, 0, 0);
      this.camera.rotation.z = 0;
      this.shakeAmount = 0;
    }

    // Sway procedural calmo + recuperação suave de recuo + leve assentamento na recarga
    this.recoilZ = THREE.MathUtils.lerp(this.recoilZ, 0, dt * 15);
    this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, dt * 13);
    const targetDipY = this.reloadDip ? -0.03 : 0;
    const targetDipRot = this.reloadDip ? -0.05 : 0;

    this.pivot.position.x = Math.sin(t * 1.1) * 0.0045;
    this.pivot.position.y = THREE.MathUtils.lerp(this.pivot.position.y, Math.cos(t * 2.2) * 0.003 + targetDipY, dt * 7);
    this.pivot.position.z = this.recoilZ;
    this.pivot.rotation.x = this.recoilPitch;
    this.pivot.rotation.z = THREE.MathUtils.lerp(this.pivot.rotation.z, targetDipRot, dt * 7);

    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Pré-carrega armas equipadas e monster.glb ainda na tela de carregamento (sem travar in-game).
   */
  async preloadMatchAssets(weaponIds = [], includeMonster = false, onProgress = null) {
    const tasks = [];
    const seen = new Set();
    for (const id of weaponIds) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const cfg = window.CSWeapons?.[id];
      if (!cfg?.glb) continue;
      tasks.push(async () => {
        if (!this.cache.has(id) && !this.pending.has(id)) {
          await this._loadWeaponAsset(id, cfg).catch(() => {});
        }
      });
    }
    if (includeMonster) {
      tasks.push(async () => {
        if (!this._monsterTemplate) {
          this._monsterTemplate = await new Promise((resolve, reject) => {
            this.loader.load('assets/models/characters/monster.glb', resolve, undefined, reject);
          }).catch(() => null);
        }
      });
    }
    const total = Math.max(1, tasks.length);
    let done = 0;
    for (const run of tasks) {
      await run();
      done++;
      if (typeof onProgress === 'function') onProgress(Math.round((done / total) * 100));
    }
  }

  /**
   * Solicita permissão de giroscópio no iOS 13+ (precisa rodar dentro de gesto do usuário).
   */
  async requestGyroPermission() {
    try {
      let granted = true;
      for (const Ctor of [typeof DeviceOrientationEvent !== 'undefined' ? DeviceOrientationEvent : null, typeof DeviceMotionEvent !== 'undefined' ? DeviceMotionEvent : null]) {
        if (Ctor && typeof Ctor.requestPermission === 'function') {
          granted = (await Ctor.requestPermission()) === 'granted' && granted;
        }
      }
      return granted;
    } catch {
      return false;
    }
  }

  /**
   * Inicia o mundo 360° AR do Modo Solo. Toda a lógica (câmera, IA, acerto, radar) vive em solo-world.js.
   */
  async startSoloEnemies(callbacks = {}) {
    this.stopSoloEnemies();
    this.soloActive = true;
    try {
      if (!this._monsterTemplate) {
        this._monsterTemplate = await new Promise((resolve, reject) => {
          this.loader.load('assets/models/characters/monster.glb', resolve, undefined, reject);
        });
      }
      if (!this.soloActive) return;
      this.solo = new SoloWorld({
        scene: this.scene,
        camera: this.camera,
        template: this._monsterTemplate,
        createPortalTexture: () => createPortalTexture(),
        isMobile: this.isMobile,
        callbacks
      });
      this.solo.start();
    } catch (err) {
      console.warn('[CSAR Solo 3D] Falha ao iniciar o mundo Solo:', err);
    }
  }

  isSoloCrosshairLocked() {
    return Boolean(this.soloActive && this.solo?.crosshairLocked);
  }

  raycastSoloShot(damage, headshotDamage) {
    return this.solo ? this.solo.shoot(damage, headshotDamage) : { hit: false };
  }

  getSoloRadarPoints() {
    return this.solo ? this.solo.radarPoints() : [];
  }

  stopSoloEnemies() {
    this.soloActive = false;
    if (this.solo) {
      this.solo.stop();
      this.solo = null;
    }
    this.camera.fov = 52;
    this.camera.updateProjectionMatrix();
  }
  disposeSoloMonster() {
    this.stopSoloEnemies();
  }
}

window.CSWeapon3D = new Weapon3DEngine();
window.dispatchEvent(new Event('cs-weapon3d-ready'));
