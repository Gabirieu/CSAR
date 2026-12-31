// ================= CSAR 3.0 — MÓDULO DE CÂMERA, IA (SILHUETA SUAVE) E RADAR =================
window.CSVision = (() => {
  let smoothedTargets = [];
  let detectTimer = null;
  let rafId = null;
  let detectCanvas = null;
  let detectCtx = null;
  let frameCounter = 0;
  let lastRenderTime = 0;
  const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  function stop() {
    if (detectTimer) { clearTimeout(detectTimer); detectTimer = null; }
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    smoothedTargets = [];
    frameCounter = 0;
    lastRenderTime = 0;
  }

  function ensureDetectCanvas() {
    if (!detectCanvas) {
      detectCanvas = document.createElement('canvas');
      detectCanvas.width = 256;
      detectCanvas.height = 144;
      detectCtx = detectCanvas.getContext('2d', { alpha: false, willReadFrequently: false });
    }
    return detectCanvas;
  }

  function mapVideoBox(srcW, srcH, fxCanvas, bbox) {
    const vw = srcW || 256;
    const vh = srcH || 144;
    const cw = fxCanvas.width;
    const ch = fxCanvas.height;
    const scale = Math.max(cw / vw, ch / vh);
    const rawW = bbox[2] * scale;
    const rawH = bbox[3] * scale;
    const rawX = bbox[0] * scale + (cw - vw * scale) / 2;
    const rawY = bbox[1] * scale + (ch - vh * scale) / 2;

    // Estreita horizontalmente 12% para remover folga excessiva de fundo do COCO-SSD
    const trimX = rawW * 0.12;
    return {
      x: rawX + trimX,
      y: rawY + rawH * 0.02,
      w: Math.max(28, rawW - trimX * 2),
      h: Math.max(48, rawH * 0.96)
    };
  }

  /**
   * Suavização temporal (EMA) entre frames da IA para eliminar tremidos/saltos.
   */
  function smoothDetections(rawList) {
    if (!rawList.length) {
      smoothedTargets = [];
      return [];
    }
    const alpha = 0.36;
    const next = rawList.map((raw, idx) => {
      const prev = smoothedTargets[idx];
      if (!prev) return { ...raw, id: idx };
      return {
        id: idx,
        x: prev.x + (raw.x - prev.x) * alpha,
        y: prev.y + (raw.y - prev.y) * alpha,
        w: prev.w + (raw.w - prev.w) * alpha,
        h: prev.h + (raw.h - prev.h) * alpha,
        score: raw.score
      };
    });
    smoothedTargets = next;
    return next;
  }

  /**
   * Desenha contorno anatômico suave (silhueta cabeça + ombros + tronco)
   * em vez de um quadrado gigante bruto.
   */
  function drawSmoothSilhouette(ctx, box, isLocked, isHead) {
    const cx = box.x + box.w / 2;
    const headR = Math.min(box.w * 0.24, box.h * 0.115);
    const headCy = box.y + headR * 1.15;
    const neckY = headCy + headR * 0.95;
    const shoulderY = box.y + box.h * 0.27;
    const waistY = box.y + box.h * 0.62;
    const bottomY = box.y + box.h * 0.97;

    const strokeColor = isLocked
      ? (isHead ? 'rgba(239, 68, 68, 0.95)' : 'rgba(249, 115, 22, 0.92)')
      : 'rgba(16, 185, 129, 0.65)';
    const haloColor = isLocked
      ? (isHead ? 'rgba(239, 68, 68, 0.24)' : 'rgba(249, 115, 22, 0.20)')
      : 'rgba(16, 185, 129, 0.16)';

    // Duplo traço leve (sem ctx.shadowBlur, que derruba FPS no iOS Safari)
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const tracePath = () => {
      ctx.beginPath();
      ctx.arc(cx, headCy, headR, Math.PI * 0.72, Math.PI * 2.28);
      ctx.moveTo(cx - headR * 0.65, neckY);
      ctx.quadraticCurveTo(cx - box.w * 0.44, shoulderY, cx - box.w * 0.36, waistY);
      ctx.quadraticCurveTo(cx - box.w * 0.32, bottomY, cx - box.w * 0.14, bottomY);
      ctx.moveTo(cx + headR * 0.65, neckY);
      ctx.quadraticCurveTo(cx + box.w * 0.44, shoulderY, cx + box.w * 0.36, waistY);
      ctx.quadraticCurveTo(cx + box.w * 0.32, bottomY, cx + box.w * 0.14, bottomY);
    };

    tracePath();
    ctx.strokeStyle = haloColor;
    ctx.lineWidth = isLocked ? 5.5 : 4;
    ctx.stroke();

    tracePath();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = isLocked ? 2.1 : 1.5;
    ctx.stroke();

    if (isHead) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.95)';
      ctx.lineWidth = 1.6;
      ctx.arc(cx, headCy, headR * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Teste de colisão anatômico (elipse da cabeça + elipse do tronco) — muito mais preciso que caixa quadrada.
   */
  function hitTestSilhouette(box, cx, cy) {
    const midX = box.x + box.w / 2;
    const headR = Math.min(box.w * 0.27, box.h * 0.13) + 8;
    const headCy = box.y + headR * 1.05;
    const dxH = (cx - midX) / headR;
    const dyH = (cy - headCy) / headR;
    if (dxH * dxH + dyH * dyH <= 1.15) {
      return { hit: true, head: true };
    }

    const bodyRx = box.w * 0.42 + 8;
    const bodyRy = box.h * 0.40 + 8;
    const bodyCy = box.y + box.h * 0.58;
    const dxB = (cx - midX) / bodyRx;
    const dyB = (cy - bodyCy) / bodyRy;
    if (dxB * dxB + dyB * dyB <= 1.05) {
      return { hit: true, head: false };
    }
    return { hit: false, head: false };
  }

  function drawRadar(radarCanvas, radarCtx, fxCanvas, detections) {
    const w = radarCanvas.width, h = radarCanvas.height, r = w / 2;
    radarCtx.clearRect(0, 0, w, h);

    radarCtx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    radarCtx.lineWidth = 1;
    radarCtx.beginPath();
    radarCtx.arc(r, r, r * 0.42, 0, Math.PI * 2);
    radarCtx.arc(r, r, r * 0.78, 0, Math.PI * 2);
    radarCtx.moveTo(r, 4); radarCtx.lineTo(r, h - 4);
    radarCtx.moveTo(4, r); radarCtx.lineTo(w - 4, r);
    radarCtx.stroke();

    const fovGrad = radarCtx.createRadialGradient(r, r, 2, r, r, r * 0.85);
    fovGrad.addColorStop(0, 'rgba(249, 115, 22, 0.26)');
    fovGrad.addColorStop(1, 'rgba(249, 115, 22, 0.02)');
    radarCtx.fillStyle = fovGrad;
    radarCtx.beginPath();
    radarCtx.moveTo(r, r);
    radarCtx.arc(r, r, r * 0.85, -Math.PI * 0.72, -Math.PI * 0.28);
    radarCtx.closePath();
    radarCtx.fill();

    radarCtx.fillStyle = '#10b981';
    radarCtx.beginPath();
    radarCtx.moveTo(r, r - 6);
    radarCtx.lineTo(r + 4.5, r + 4);
    radarCtx.lineTo(r, r + 1.8);
    radarCtx.lineTo(r - 4.5, r + 4);
    radarCtx.closePath();
    radarCtx.fill();

    const cw = fxCanvas.width || 1, ch = fxCanvas.height || 1;
    detections.forEach((box) => {
      const nx = ((box.x + box.w / 2) / cw) * 2 - 1;
      const dist = Math.max(0.22, Math.min(0.84, 1 - (box.h / ch)));
      const bx = r + nx * r * 0.58;
      const by = r - dist * r * 0.78;
      radarCtx.fillStyle = '#ef4444';
      radarCtx.beginPath();
      radarCtx.arc(bx, by, 4, 0, Math.PI * 2);
      radarCtx.fill();
      radarCtx.strokeStyle = 'rgba(255,255,255,0.75)';
      radarCtx.lineWidth = 1;
      radarCtx.stroke();
    });
  }

  async function start({ state, videoEl, simBgEl, fxCanvas, fxCtx, radarCanvas, radarCtx, aiPill, aiPillText, crosshairEl }) {
    stop();
    fxCanvas.width = window.innerWidth;
    fxCanvas.height = window.innerHeight;
    aiPill.className = 'pill-xs';
    aiPillText.textContent = 'Câmera...';

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Sem câmera');
      state.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: IS_MOBILE ? 854 : 1280 },
          height: { ideal: IS_MOBILE ? 480 : 720 },
          frameRate: { ideal: 30, max: 30 }
        },
        audio: false
      });
      videoEl.srcObject = state.stream;
      await videoEl.play();
      state.simulationMode = false;
      simBgEl.style.display = 'none';
    } catch {
      state.simulationMode = true;
      simBgEl.style.display = 'block';
      aiPill.className = 'pill-xs error';
      aiPillText.textContent = 'Simulação';
      state.simTargets = [
        { id: 'sim-0', x: 0.25, y: 0.50, vx: 0.0022, w: 86, h: 168 },
        { id: 'sim-1', x: 0.75, y: 0.52, vx: -0.0018, w: 78, h: 156 }
      ];
    }

    if (!state.simulationMode) {
      aiPillText.textContent = 'IA...';
      const loadAI = async () => {
        if (typeof window.tf === 'undefined' || typeof window.cocoSsd === 'undefined') {
          throw new Error('TF.js/COCO-SSD indisponível');
        }
        try {
          await window.tf.ready();
        } catch {
          await window.tf.setBackend('cpu');
          await window.tf.ready();
        }
        const m = await window.cocoSsd.load({ base: 'lite_mobilenet_v2' });
        // Warm-up em 256x144 para eliminar engasgo no primeiro frame de detecção
        const dc = ensureDetectCanvas();
        await m.detect(dc, 1, 0.5).catch(() => {});
        return m;
      };
      try {
        if (!state.model) {
          try { state.model = await loadAI(); }
          catch {
            await new Promise((r) => setTimeout(r, 1500));
            state.model = await loadAI();
          }
        }
        aiPill.className = 'pill-xs online';
        aiPillText.textContent = 'IA OK';
      } catch (e) {
        console.warn('[CSAR IA] Falha ao carregar COCO-SSD:', e);
        aiPill.className = 'pill-xs error';
        aiPillText.textContent = 'Erro IA';
      }
    }

    const runDetect = async () => {
      if (!state.inGame) return;
      const t0 = performance.now();
      if (!state.simulationMode && state.model && videoEl.readyState >= 2) {
        try {
          // Downscale para 256x144 (25x menos pixels na GPU mobile, sem perda de precisão no lite_mobilenet_v2)
          const dc = ensureDetectCanvas();
          detectCtx.drawImage(videoEl, 0, 0, dc.width, dc.height);
          const preds = await state.model.detect(dc, 6, 0.46);
          const mapped = preds
            .filter((p) => p.class === 'person' && p.score >= 0.46)
            .map((p) => ({ ...mapVideoBox(dc.width, dc.height, fxCanvas, p.bbox), score: p.score }));
          state.detections = smoothDetections(mapped);
        } catch { /* noop */ }
      }
      // Intervalo adaptativo: prioriza 60 FPS durante disparo automático e evita travar o celular
      const elapsed = performance.now() - t0;
      if (!state.inGame) return;
      const baseGap = state.isFiring ? (IS_MOBILE ? 420 : 260) : (IS_MOBILE ? 260 : 160);
      const nextDelay = Math.max(baseGap, Math.min(600, Math.round(elapsed * 2.2)));
      detectTimer = setTimeout(runDetect, nextDelay);
    };

    const runRender = (frameTime) => {
      if (!state.inGame) return;
      if (IS_MOBILE && frameTime - lastRenderTime < 32) {
        rafId = requestAnimationFrame(runRender);
        return;
      }
      lastRenderTime = frameTime;
      const cw = fxCanvas.width, ch = fxCanvas.height, cx = cw / 2, cy = ch / 2;
      fxCtx.clearRect(0, 0, cw, ch);

      if (state.simulationMode) {
        state.detections = state.simTargets.map((t, idx) => {
          t.x += t.vx;
          if (t.x < 0.16 || t.x > 0.84) t.vx *= -1;
          const bx = t.x * cw - t.w / 2;
          const by = t.y * ch - t.h / 2;
          return { id: t.id || idx, x: bx, y: by, w: t.w, h: t.h, score: 0.99 };
        });
      }

      let locked = false;
      let hsLocked = false;
      let lockedTargetId = null;

      state.detections.forEach((box) => {
        const res = hitTestSilhouette(box, cx, cy);
        if (res.hit) {
          locked = true;
          lockedTargetId = box.id ?? 0;
          if (res.head) hsLocked = true;
        }
        drawSmoothSilhouette(fxCtx, box, res.hit, res.head);
      });

      if (state.targetLocked !== locked) {
        crosshairEl.classList.toggle('locked', locked);
      }
      state.targetLocked = locked;
      state.headshotLocked = hsLocked;
      state.lockedTargetId = lockedTargetId;

      for (let i = state.shells.length - 1; i >= 0; i--) {
        const s = state.shells[i];
        s.x += s.vx; s.y += s.vy; s.vy += 0.45; s.rot += s.vrot; s.life -= 0.04;
        if (s.life <= 0) { state.shells.splice(i, 1); continue; }
        fxCtx.save();
        fxCtx.translate(s.x, s.y);
        fxCtx.rotate(s.rot);
        fxCtx.fillStyle = `rgba(245, 158, 11, ${s.life})`;
        fxCtx.fillRect(-4, -1.5, 8, 3);
        fxCtx.restore();
      }

      if (!IS_MOBILE || (frameCounter++ & 3) === 0) drawRadar(radarCanvas, radarCtx, fxCanvas, state.detections);
      rafId = requestAnimationFrame(runRender);
    };

    runDetect();
    rafId = requestAnimationFrame(runRender);
  }

  return { start, stop };
})();
