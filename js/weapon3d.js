// ================= CS:AR 3D WEAPON RENDERER (THREE.JS + GLTFLOADER) =================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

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

class Weapon3DEngine {
  constructor() {
    this.canvas = document.getElementById('weapon-3d-canvas');
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.05, 60);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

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

    // 3D Tracer pool (fast streaks from barrel tip to crosshair center)
    this.tracers = [];
    this.tracerGeo = new THREE.BoxGeometry(0.012, 0.012, 0.9);

    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.loadingPromises = new Map();
    this.thumbnails = new Map();
    this.preview = null; // { renderer, scene, camera, root, rafId, activeId }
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
      for (const slot of ['idle', 'fire', 'reload', 'draw']) {
        const range = weaponCfg.subclips[slot];
        if (Array.isArray(range) && range.length === 2) {
          const sub = THREE.AnimationUtils.subclip(baseClip, `${weaponCfg.id}_${slot}`, range[0], range[1], fps);
          if (sub && sub.duration > 0) {
            namedActions[slot] = mixer.clipAction(sub);
          }
        }
      }
      // Holster reutiliza o subclip de draw em reverso (guardar a arma)
      if (weaponCfg.subclips.draw) {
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
    const cfg = window.CSWeapons?.[weaponId];
    if (!cfg || !containerEl) return;

    if (!this.preview) {
      const pRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      pRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      pRenderer.setSize(300, 112);
      pRenderer.outputColorSpace = THREE.SRGBColorSpace;
      pRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      pRenderer.toneMappingExposure = 1.2;

      const pScene = new THREE.Scene();
      pScene.add(new THREE.HemisphereLight(0xf1f5f9, 0x1e293b, 1.5));
      const pKey = new THREE.DirectionalLight(0xffffff, 2.0);
      pKey.position.set(2, 3, 2.5);
      pScene.add(pKey);
      const pRim = new THREE.DirectionalLight(0xf97316, 0.9);
      pRim.position.set(-2.5, 1, -2);
      pScene.add(pRim);

      const pCam = new THREE.PerspectiveCamera(36, 300 / 112, 0.05, 40);
      pCam.position.set(0, 0.14, 1.55);
      pCam.lookAt(0, 0, 0);

      this.preview = { renderer: pRenderer, scene: pScene, camera: pCam, root: null, rafId: null, activeId: null };
    }

    this.preview.activeId = weaponId;
    containerEl.innerHTML = '';
    this.preview.renderer.domElement.style.width = '100%';
    this.preview.renderer.domElement.style.height = '100%';
    this.preview.renderer.domElement.style.objectFit = 'contain';
    containerEl.appendChild(this.preview.renderer.domElement);

    // Carrega o GLB sob demanda para o preview (sem afetar a arma equipada)
    try {
      const gltf = await new Promise((resolve, reject) => {
        this.loader.load(cfg.file, resolve, undefined, reject);
      });
      if (!this.preview || this.preview.activeId !== weaponId) return;

      if (this.preview.root) {
        this.preview.scene.remove(this.preview.root);
      }

      const model = gltf.scene;
      this._sanitizeModel(model, cfg);
      const { mixer: pMixer, namedActions: pActs } = this._buildStandardActions(model, gltf, cfg);
      if (pActs.idle) {
        pActs.idle.reset().play();
        pMixer.update(0.05);
      }

      const box = this._computeVisibleBox(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const pScale = (cfg.previewScale || 1.35) / maxDim;
      const pivot = new THREE.Group();
      model.scale.setScalar(pScale);
      model.position.sub(center.multiplyScalar(pScale));
      pivot.add(model);
      // Enquadramento lateral 3/4 de vitrine
      pivot.rotation.set(0.08, Math.PI * 0.42, 0);
      this.preview.scene.add(pivot);
      this.preview.root = pivot;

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

    // Se já houver outra arma equipada, reproduz animação de Holster antes de trocar
    if (this.current && this.current.id !== weaponCfg.id) {
      this.playAction('holster', false);
      await new Promise((r) => setTimeout(r, 170));
      if (this.current) this.pivot.remove(this.current.group);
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

  playAction(type, loop = false, onFinish = null) {
    if (!this.current) return false;
    const { namedActions, reverseSlots } = this.current;
    const nextAction = namedActions[type];
    if (!nextAction) return false;

    clearTimeout(this._actionTimer);

    const isReverse = reverseSlots?.has(type);
    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    nextAction.clampWhenFinished = !loop;

    if (isReverse) {
      nextAction.time = nextAction.getClip().duration;
      nextAction.timeScale = -1.6;
    } else {
      nextAction.timeScale = 1.0;
    }

    if (this.current.activeAction && this.current.activeAction !== nextAction) {
      this.current.activeAction.crossFadeTo(nextAction, 0.12, true);
    }
    nextAction.play();
    this.current.activeAction = nextAction;

    if (!loop && onFinish) {
      const speed = Math.abs(nextAction.timeScale) || 1;
      const durMs = Math.max(120, ((nextAction.getClip().duration || 0.4) / speed) * 1000 - 80);
      this._actionTimer = setTimeout(() => {
        if (this.current?.activeAction === nextAction) {
          onFinish();
        }
      }, durMs);
    }
    return true;
  }

  _spawnTracer() {
    const start = this.muzzleFlash.position.clone().add(this.pivot.position);
    const target = new THREE.Vector3(0, 0, -18);
    const dir = target.clone().sub(start).normalize();

    const isSniper = this.current?.cfg?.category === 'sniper';
    const mat = new THREE.MeshBasicMaterial({
      color: isSniper ? 0x00e5ff : 0xffd166,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending
    });
    const mesh = new THREE.Mesh(this.tracerGeo, mat);
    mesh.position.copy(start);
    mesh.lookAt(target);
    this.scene.add(mesh);

    this.tracers.push({ mesh, dir, speed: isSniper ? 110 : 85, life: 0.11 });
  }

  triggerFire() {
    const cfg = this.current?.cfg;
    const cat = cfg?.category || 'rifle';
    this.recoilZ = cat === 'sniper' ? 0.16 : cat === 'shotgun' ? 0.14 : 0.095;
    this.recoilPitch = cat === 'sniper' ? 0.22 : cat === 'shotgun' ? 0.19 : 0.13;
    this.shakeAmount = Math.min(0.06, this.shakeAmount + (cfg?.shake || 0.012));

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
    }, 55);

    this._spawnTracer();
    this.playAction('fire', false, () => this.playAction('idle', true));
  }

  triggerReload(ms) {
    this.reloadDip = 1.0;
    this.playAction('reload', false, () => this.playAction('idle', true));
    setTimeout(() => { this.reloadDip = 0; }, ms);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    if (this.current?.mixer) {
      this.current.mixer.update(dt);
    }

    // Atualiza tracers 3D
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.mesh.position.addScaledVector(tr.dir, tr.speed * dt);
      tr.life -= dt;
      tr.mesh.material.opacity = Math.max(0, tr.life * 9);
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        tr.mesh.material.dispose();
        this.tracers.splice(i, 1);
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

    // Sway procedural suave + recuperação de recuo + inclinação de recarga
    this.recoilZ = THREE.MathUtils.lerp(this.recoilZ, 0, dt * 16);
    this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, dt * 14);
    const targetDipY = this.reloadDip ? -0.18 : 0;
    const targetDipRot = this.reloadDip ? -0.26 : 0;

    this.pivot.position.x = Math.sin(t * 1.6) * 0.007;
    this.pivot.position.y = THREE.MathUtils.lerp(this.pivot.position.y, Math.cos(t * 3.2) * 0.005 + targetDipY, dt * 8);
    this.pivot.position.z = this.recoilZ;
    this.pivot.rotation.x = this.recoilPitch;
    this.pivot.rotation.z = THREE.MathUtils.lerp(this.pivot.rotation.z, targetDipRot, dt * 8);

    this.renderer.render(this.scene, this.camera);
  }
}

window.CSWeapon3D = new Weapon3DEngine();
window.dispatchEvent(new Event('cs-weapon3d-ready'));
