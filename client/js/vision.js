// ================= CSAR 3.0 — MÓDULO DE CÂMERA, IA ANATÔMICA REAL (MOVENET 17 KEYPOINTS) E RADAR =================
// Desenvolvido pela FGDeveloper's.
window.CSVision = (() => {
  let smoothedPoses = new Map();
  let displayPoses = new Map();
  let smoothedBoxes = [];
  let detectTimer = null;
  let rafId = null;
  let detectCanvas = null;
  let detectCtx = null;
  let frameCounter = 0;
  let lastRenderTs = 0;
  let detectorKind = null; // 'movenet' | 'cocossd'
  const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  const KP_MIN = 0.28;
  const BONE_PAIRS = [
    ['left_shoulder', 'right_shoulder'],
    ['left_shoulder', 'left_elbow'],
    ['left_elbow', 'left_wrist'],
    ['right_shoulder', 'right_elbow'],
    ['right_elbow', 'right_wrist'],
    ['left_shoulder', 'left_hip'],
    ['right_shoulder', 'right_hip'],
    ['left_hip', 'right_hip'],
    ['left_hip', 'left_knee'],
    ['left_knee', 'left_ankle'],
    ['right_hip', 'right_knee'],
    ['right_knee', 'right_ankle']
  ];

  function stop() {
    if (detectTimer) { clearTimeout(detectTimer); detectTimer = null; }
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    smoothedPoses.clear();
    displayPoses.clear();
    smoothedBoxes = [];
    frameCounter = 0;
    lastRenderTs = 0;
  }

  // Interpolação contínua a 60 FPS entre a última leitura da IA e o frame atual (movimento manteiga em tempo real)
  function stepDisplayPoses(rawTargets, dt) {
    const k = 1 - Math.exp(-Math.min(0.05, dt) * 22);
    const activeIds = new Set();
    const out = [];

    for (const t of rawTargets) {
      if (t.kind !== 'pose') { out.push(t); continue; }
      activeIds.add(t.id);
      const prev = displayPoses.get(t.id);
      if (!prev) {
        const clone = {
          ...t,
          kps: Object.fromEntries(Object.entries(t.kps).map(([n, p]) => [n, { ...p }])),
          head: t.head ? { ...t.head } : null
        };
        displayPoses.set(t.id, clone);
        out.push(clone);
        continue;
      }
      const nextKps = {};
      for (const [n, p] of Object.entries(t.kps)) {
        const op = prev.kps[n];
        nextKps[n] = op ? { x: op.x + (p.x - op.x) * k, y: op.y + (p.y - op.y) * k, score: p.score } : { ...p };
      }
      const nextHead = t.head
        ? (prev.head
          ? {
              x: prev.head.x + (t.head.x - prev.head.x) * k,
              y: prev.head.y + (t.head.y - prev.head.y) * k,
              r: prev.head.r + (t.head.r - prev.head.r) * k
            }
          : { ...t.head })
        : null;
      const merged = {
        ...t,
        kps: nextKps,
        head: nextHead,
        shoulderW: prev.shoulderW + (t.shoulderW - prev.shoulderW) * k,
        x: prev.x + (t.x - prev.x) * k,
        y: prev.y + (t.y - prev.y) * k,
        w: prev.w + (t.w - prev.w) * k,
        h: prev.h + (t.h - prev.h) * k
      };
      displayPoses.set(t.id, merged);
      out.push(merged);
    }

    for (const id of displayPoses.keys()) {
      if (!activeIds.has(id)) displayPoses.delete(id);
    }
    return out;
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

  function mapPoint(srcW, srcH, fxCanvas, x, y) {
    const vw = srcW || 256;
    const vh = srcH || 144;
    const cw = fxCanvas.width;
    const ch = fxCanvas.height;
    const scale = Math.max(cw / vw, ch / vh);
    return {
      x: x * scale + (cw - vw * scale) / 2,
      y: y * scale + (ch - vh * scale) / 2
    };
  }

  function mapVideoBox(srcW, srcH, fxCanvas, bbox) {
    const p1 = mapPoint(srcW, srcH, fxCanvas, bbox[0], bbox[1]);
    const vw = srcW || 256;
    const vh = srcH || 144;
    const scale = Math.max(fxCanvas.width / vw, fxCanvas.height / vh);
    const rawW = bbox[2] * scale;
    const rawH = bbox[3] * scale;
    const trimX = rawW * 0.12;
    return {
      x: p1.x + trimX,
      y: p1.y + rawH * 0.02,
      w: Math.max(28, rawW - trimX * 2),
      h: Math.max(48, rawH * 0.96)
    };
  }

  function dist2D(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function distToSegment(px, py, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-4) return Math.hypot(px - a.x, py - a.y);
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lenSq));
    return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
  }

  /**
   * Converte poses do MoveNet (17 keypoints reais) para estrutura rastreada com suavização EMA por articulação.
   */
  function processMoveNetPoses(poses, srcW, srcH, fxCanvas) {
    const now = performance.now();
    const seenIds = new Set();
    const alpha = 0.42;
    const targets = [];

    for (let i = 0; i < poses.length; i++) {
      const pose = poses[i];
      if (!pose || (pose.score !== undefined && pose.score < 0.22)) continue;
      const tid = pose.id !== undefined ? `p_${pose.id}` : `p_${i}`;
      const prev = smoothedPoses.get(tid);

      const kps = {};
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      let validCount = 0;

      for (const kp of (pose.keypoints || [])) {
        if (!kp || !kp.name || (kp.score || 0) < KP_MIN) continue;
        const m = mapPoint(srcW, srcH, fxCanvas, kp.x, kp.y);
        const old = prev?.kps?.[kp.name];
        const sx = old ? old.x + (m.x - old.x) * alpha : m.x;
        const sy = old ? old.y + (m.y - old.y) * alpha : m.y;
        kps[kp.name] = { x: sx, y: sy, score: kp.score };
        if (sx < minX) minX = sx;
        if (sy < minY) minY = sy;
        if (sx > maxX) maxX = sx;
        if (sy > maxY) maxY = sy;
        validCount++;
      }

      if (validCount < 3) continue;

      // Calcula cabeça REAL a partir de nariz/olhos/orelhas + largura real dos ombros
      const nose = kps.nose;
      const lEye = kps.left_eye;
      const rEye = kps.right_eye;
      const lEar = kps.left_ear;
      const rEar = kps.right_ear;
      const lSh = kps.left_shoulder;
      const rSh = kps.right_shoulder;

      const shoulderW = (lSh && rSh) ? dist2D(lSh, rSh) : Math.max(48, (maxX - minX) * 0.55);
      let head = null;
      const headPts = [nose, lEye, rEye, lEar, rEar].filter(Boolean);
      if (headPts.length > 0) {
        const hx = headPts.reduce((s, p) => s + p.x, 0) / headPts.length;
        const hy = headPts.reduce((s, p) => s + p.y, 0) / headPts.length;
        const earSpan = (lEar && rEar) ? dist2D(lEar, rEar) * 0.62 : 0;
        const eyeSpan = (lEye && rEye) ? dist2D(lEye, rEye) * 1.45 : 0;
        const r = Math.max(18, Math.min(95, Math.max(earSpan, eyeSpan, shoulderW * 0.34)));
        head = { x: hx, y: hy - r * 0.08, r };
      } else if (lSh && rSh) {
        const r = Math.max(18, Math.min(85, shoulderW * 0.34));
        head = { x: (lSh.x + rSh.x) / 2, y: (lSh.y + rSh.y) / 2 - r * 1.55, r };
      }

      const pad = Math.max(16, shoulderW * 0.2);
      const boxX = Math.max(0, (head ? Math.min(minX, head.x - head.r) : minX) - pad * 0.5);
      const boxY = Math.max(0, (head ? Math.min(minY, head.y - head.r) : minY) - pad * 0.3);
      const boxW = Math.max(40, (head ? Math.max(maxX, head.x + head.r) : maxX) - boxX + pad);
      const boxH = Math.max(60, maxY - boxY + pad);

      const entry = {
        id: tid,
        kind: 'pose',
        kps,
        head,
        shoulderW,
        x: boxX,
        y: boxY,
        w: boxW,
        h: boxH,
        score: pose.score || 0.8,
        seenAt: now
      };
      smoothedPoses.set(tid, entry);
      seenIds.add(tid);
      targets.push(entry);
    }

    // Remove poses que sumiram há mais de 320ms (mantém tracking suave em piscadas curtas)
    for (const [id, entry] of smoothedPoses) {
      if (!seenIds.has(id)) {
        if (now - entry.seenAt > 320) smoothedPoses.delete(id);
        else targets.push(entry);
      }
    }
    return targets;
  }

  function smoothBoxes(rawList) {
    if (!rawList.length) { smoothedBoxes = []; return []; }
    const alpha = 0.38;
    const next = rawList.map((raw, idx) => {
      const prev = smoothedBoxes[idx];
      if (!prev) return { ...raw, id: idx, kind: 'box' };
      return {
        id: idx,
        kind: 'box',
        x: prev.x + (raw.x - prev.x) * alpha,
        y: prev.y + (raw.y - prev.y) * alpha,
        w: prev.w + (raw.w - prev.w) * alpha,
        h: prev.h + (raw.h - prev.h) * alpha,
        score: raw.score
      };
    });
    smoothedBoxes = next;
    return next;
  }

  /**
   * Desenho holográfico tático suave acompanhando os 17 keypoints reais a 60 FPS.
   */
  function drawPoseTarget(ctx, target, isLocked, isHead, nowSec) {
    const { kps, head, shoulderW } = target;
    const mainCol = isLocked
      ? (isHead ? 'rgba(255, 59, 48, 0.96)' : 'rgba(255, 149, 0, 0.94)')
      : 'rgba(16, 232, 168, 0.80)';
    const glowCol = isLocked
      ? (isHead ? 'rgba(255, 59, 48, 0.22)' : 'rgba(255, 149, 0, 0.20)')
      : 'rgba(16, 232, 168, 0.16)';

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Silhueta suave do tronco (curvas quadráticas acompanhando ombros e cintura, gradiente translúcido sutil)
    const lSh = kps.left_shoulder, rSh = kps.right_shoulder;
    const lHip = kps.left_hip, rHip = kps.right_hip;
    if (lSh && rSh) {
      const torsoH = shoulderW * 1.18;
      const bL = lHip || { x: lSh.x + (rSh.x - lSh.x) * 0.08, y: lSh.y + torsoH };
      const bR = rHip || { x: rSh.x - (rSh.x - lSh.x) * 0.08, y: rSh.y + torsoH };
      const midTopX = (lSh.x + rSh.x) / 2;
      const midTopY = (lSh.y + rSh.y) / 2;
      const midBotY = (bL.y + bR.y) / 2;
      const waistL = { x: (lSh.x + bL.x) / 2 + (rSh.x - lSh.x) * 0.04, y: (lSh.y + bL.y) / 2 };
      const waistR = { x: (rSh.x + bR.x) / 2 - (rSh.x - lSh.x) * 0.04, y: (rSh.y + bR.y) / 2 };

      const grad = ctx.createLinearGradient(midTopX, midTopY, midTopX, midBotY);
      grad.addColorStop(0, isLocked ? (isHead ? 'rgba(255, 59, 48, 0.14)' : 'rgba(255, 149, 0, 0.14)') : 'rgba(16, 232, 168, 0.10)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.beginPath();
      ctx.moveTo(lSh.x, lSh.y);
      ctx.quadraticCurveTo(midTopX, midTopY - shoulderW * 0.06, rSh.x, rSh.y);
      ctx.quadraticCurveTo(waistR.x, waistR.y, bR.x, bR.y);
      ctx.lineTo(bL.x, bL.y);
      ctx.quadraticCurveTo(waistL.x, waistL.y, lSh.x, lSh.y);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Contorno externo suave dos ombros/tronco
      ctx.strokeStyle = glowCol;
      ctx.lineWidth = isLocked ? 5.5 : 4;
      ctx.stroke();
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = isLocked ? 1.9 : 1.4;
      ctx.stroke();
    }

    // 2. Membros (braços e pernas) com traço tático suave
    const limbPairs = [
      ['left_shoulder', 'left_elbow'], ['left_elbow', 'left_wrist'],
      ['right_shoulder', 'right_elbow'], ['right_elbow', 'right_wrist'],
      ['left_hip', 'left_knee'], ['left_knee', 'left_ankle'],
      ['right_hip', 'right_knee'], ['right_knee', 'right_ankle']
    ];
    const drawLimbs = (col, w) => {
      ctx.beginPath();
      for (const [aN, bN] of limbPairs) {
        const a = kps[aN], b = kps[bN];
        if (a && b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      }
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.stroke();
    };
    drawLimbs(glowCol, isLocked ? 5 : 3.5);
    drawLimbs(mainCol, isLocked ? 1.9 : 1.35);

    // 3. Articulações em anel duplo discreto
    for (const name of ['left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow']) {
      const p = kps[name];
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isLocked ? 3.5 : 2.6, 0, Math.PI * 2);
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // 4. Anel holográfico segmentado na cabeça real (gira suavemente e fecha ao travar Headshot)
    if (head) {
      const pulse = isHead ? 1 + Math.sin(nowSec * 14) * 0.045 : 1;
      const rad = head.r * pulse;
      const spin = nowSec * (isHead ? 1.8 : 0.75);
      const segs = 4;
      const arcSpan = isHead ? 0.92 : 0.68;

      for (let i = 0; i < segs; i++) {
        const a0 = spin + (i * Math.PI * 2) / segs;
        ctx.beginPath();
        ctx.arc(head.x, head.y, rad, a0, a0 + arcSpan);
        ctx.strokeStyle = glowCol;
        ctx.lineWidth = isHead ? 6 : 4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(head.x, head.y, rad, a0, a0 + arcSpan);
        ctx.strokeStyle = isHead ? 'rgba(255, 59, 48, 0.98)' : mainCol;
        ctx.lineWidth = isHead ? 2.3 : 1.65;
        ctx.stroke();
      }

      if (isHead) {
        const cr = Math.max(7, head.r * 0.32);
        ctx.beginPath();
        ctx.moveTo(head.x - cr, head.y); ctx.lineTo(head.x + cr, head.y);
        ctx.moveTo(head.x, head.y - cr); ctx.lineTo(head.x, head.y + cr);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /**
   * Desenho fallback (usado no modo Simulação ou se MoveNet estiver indisponível).
   */
  function drawBoxFallback(ctx, box, isLocked, isHead) {
    const cx = box.x + box.w / 2;
    const headR = Math.min(box.w * 0.24, box.h * 0.115);
    const headCy = box.y + headR * 1.15;
    const strokeColor = isLocked
      ? (isHead ? 'rgba(239, 68, 68, 0.95)' : 'rgba(249, 115, 22, 0.92)')
      : 'rgba(16, 185, 129, 0.65)';
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = isLocked ? 2.1 : 1.5;
    ctx.beginPath();
    ctx.arc(cx, headCy, headR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(box.x + box.w * 0.18, headCy + headR, box.w * 0.64, box.h * 0.68);
    ctx.restore();
  }

  /**
   * Hit-test anatômico REAL: testa círculo da cabeça real + tronco real + segmentos dos membros.
   */
  function hitTestTarget(target, cx, cy) {
    if (target.kind === 'pose') {
      const { head, kps, shoulderW } = target;
      // 1. Headshot real na cabeça rastreada
      if (head) {
        const dH = Math.hypot(cx - head.x, cy - head.y);
        if (dH <= head.r * 1.12 + 6) return { hit: true, head: true };
      }
      // 2. Tronco real (entre linha dos ombros e linha dos quadris/base)
      const lSh = kps.left_shoulder, rSh = kps.right_shoulder;
      const lHip = kps.left_hip, rHip = kps.right_hip;
      if (lSh && rSh) {
        const topMid = { x: (lSh.x + rSh.x) / 2, y: (lSh.y + rSh.y) / 2 };
        const botMid = (lHip && rHip)
          ? { x: (lHip.x + rHip.x) / 2, y: (lHip.y + rHip.y) / 2 }
          : { x: topMid.x, y: topMid.y + shoulderW * 1.25 };
        if (distToSegment(cx, cy, topMid, botMid) <= Math.max(24, shoulderW * 0.56)) {
          return { hit: true, head: false };
        }
      }
      // 3. Membros reais (braços e pernas)
      const limbThick = Math.max(18, (shoulderW || 60) * 0.22);
      for (const [aName, bName] of BONE_PAIRS) {
        const a = kps[aName], b = kps[bName];
        if (a && b && distToSegment(cx, cy, a, b) <= limbThick) {
          return { hit: true, head: false };
        }
      }
      return { hit: false, head: false };
    }

    // Fallback box/simulação
    const midX = target.x + target.w / 2;
    const headR = Math.min(target.w * 0.27, target.h * 0.13) + 8;
    const headCy = target.y + headR * 1.05;
    if (Math.hypot(cx - midX, cy - headCy) <= headR * 1.1) return { hit: true, head: true };
    const dxB = (cx - midX) / (target.w * 0.42 + 8);
    const dyB = (cy - (target.y + target.h * 0.58)) / (target.h * 0.40 + 8);
    if (dxB * dxB + dyB * dyB <= 1.05) return { hit: true, head: false };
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

    // Plota inimigos 3D do Modo Solo (monster.glb) em 360° reais relativos ao olhar do jogador
    const soloPts = window.CSWeapon3D?.getSoloRadarPoints?.() || [];
    for (const pt of soloPts) {
      const bx = r + pt.nx * r * 0.84;
      const by = r + pt.nz * r * 0.84;
      radarCtx.fillStyle = pt.fleeing ? '#22d3ee' : '#f97316';
      radarCtx.beginPath();
      radarCtx.arc(bx, by, pt.fleeing ? 3.8 : 4.6, 0, Math.PI * 2);
      radarCtx.fill();
      radarCtx.strokeStyle = '#ffffff';
      radarCtx.lineWidth = 1.2;
      radarCtx.stroke();
    }
  }

  // Setas direcionais táticas na borda da tela apontando monstros fora do campo de visão 360°
  // laranja = atacando, ciano = fugindo, amarelo pulsante = portal abrindo (de onde o monstro vai nascer)
  function drawSoloThreatArrows(ctx, cw, ch, nowSec) {
    const soloPts = window.CSWeapon3D?.getSoloRadarPoints?.() || [];
    if (!soloPts.length) return;
    const cx = cw / 2;
    const cy = ch / 2;
    const rx = Math.min(cw * 0.40, 420);
    const ry = Math.min(ch * 0.36, 230);
    ctx.font = '700 12px Rajdhani, sans-serif';
    ctx.textAlign = 'center';

    for (const pt of soloPts) {
      if (!pt.offscreen) continue;
      // angle: 0 = frente, +PI/2 = direita, -PI/2 = esquerda, PI = trás
      const dirX = Math.sin(pt.angle);
      const dirY = -Math.cos(pt.angle);
      const pulse = pt.spawning ? 0.65 + 0.35 * Math.sin(nowSec * 9) : 1;
      const rgb = pt.spawning ? '250, 204, 21' : (pt.fleeing ? '34, 211, 238' : '249, 115, 22');

      ctx.save();
      ctx.translate(cx + dirX * rx, cy + dirY * ry);
      ctx.globalAlpha = pulse;
      ctx.save();
      ctx.rotate(Math.atan2(dirY, dirX));
      ctx.fillStyle = `rgba(${rgb}, 0.95)`;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-9, -10);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-9, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.lineWidth = 3;
      const txt = `${Math.round(pt.dist)}m`;
      ctx.strokeText(txt, 0, 26);
      ctx.fillText(txt, 0, 26);
      ctx.restore();
    }
  }
  async function loadDetector(state) {
    if (state.model && detectorKind) return state.model;
    if (typeof window.tf === 'undefined') throw new Error('TF.js indisponível');
    try { await window.tf.ready(); }
    catch { await window.tf.setBackend('cpu'); await window.tf.ready(); }

    const dc = ensureDetectCanvas();

    // 1) Motor principal: MoveNet MultiPose Lightning (17 articulações reais + tracking)
    if (typeof window.poseDetection !== 'undefined') {
      try {
        const det = await window.poseDetection.createDetector(
          window.poseDetection.SupportedModels.MoveNet,
          {
            modelType: window.poseDetection.movenet.modelType.MULTIPOSE_LIGHTNING,
            enableTracking: true,
            enableSmoothing: true,
            minPoseScore: 0.22
          }
        );
        await det.estimatePoses(dc).catch(() => {});
        detectorKind = 'movenet';
        state.model = det;
        return det;
      } catch (e) {
        console.warn('[CSAR IA] MoveNet indisponível, usando fallback COCO-SSD:', e);
      }
    }

    // 2) Fallback: COCO-SSD
    if (typeof window.cocoSsd !== 'undefined') {
      const m = await window.cocoSsd.load({ base: 'lite_mobilenet_v2' });
      await m.detect(dc, 1, 0.5).catch(() => {});
      detectorKind = 'cocossd';
      state.model = m;
      return m;
    }

    throw new Error('Nenhum modelo de IA disponível');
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

    // Modo Solo usa monstros 3D puros em AR 360° — desliga IA MoveNet de pessoas para triplicar FPS no mobile/iOS!
    const isSolo3D = state.mode === 'solo';
    if (isSolo3D) {
      state.detections = [];
      aiPill.className = 'pill-xs online';
      aiPillText.textContent = 'AR 360°';
    } else if (!state.simulationMode) {
      aiPillText.textContent = 'IA...';
      try {
        try { await loadDetector(state); }
        catch {
          await new Promise((r) => setTimeout(r, 1500));
          await loadDetector(state);
        }
        aiPill.className = 'pill-xs online';
        aiPillText.textContent = detectorKind === 'movenet' ? 'IA POSE' : 'IA OK';
      } catch (e) {
        console.warn('[CSAR IA] Falha ao carregar IA:', e);
        aiPill.className = 'pill-xs error';
        aiPillText.textContent = 'Erro IA';
      }
    }

    const runDetect = async () => {
      if (!state.inGame || isSolo3D) return;
      const t0 = performance.now();
      if (!state.simulationMode && state.model && videoEl.readyState >= 2) {
        try {
          const dc = ensureDetectCanvas();
          detectCtx.drawImage(videoEl, 0, 0, dc.width, dc.height);
          if (detectorKind === 'movenet') {
            const poses = await state.model.estimatePoses(dc, { maxPoses: 6, flipHorizontal: false });
            state.detections = processMoveNetPoses(poses, dc.width, dc.height, fxCanvas);
          } else {
            const preds = await state.model.detect(dc, 6, 0.46);
            const mapped = preds
              .filter((p) => p.class === 'person' && p.score >= 0.46)
              .map((p) => ({ ...mapVideoBox(dc.width, dc.height, fxCanvas, p.bbox), score: p.score }));
            state.detections = smoothBoxes(mapped);
          }
        } catch { /* noop */ }
      }
      const elapsed = performance.now() - t0;
      const baseGap = state.isFiring ? (IS_MOBILE ? 180 : 90) : (IS_MOBILE ? 80 : 45);
      const nextDelay = Math.max(baseGap, Math.min(280, Math.round(elapsed * 1.2)));
      detectTimer = setTimeout(runDetect, nextDelay);
    };

    const runRender = (ts = performance.now()) => {
      if (!state.inGame) return;
      const dt = lastRenderTs ? Math.min(0.05, (ts - lastRenderTs) / 1000) : 0.016;
      lastRenderTs = ts;
      const nowSec = ts / 1000;
      const cw = fxCanvas.width, ch = fxCanvas.height, cx = cw / 2, cy = ch / 2;
      fxCtx.clearRect(0, 0, cw, ch);

      if (state.simulationMode && !isSolo3D) {
        state.detections = state.simTargets.map((t, idx) => {
          t.x += t.vx;
          if (t.x < 0.16 || t.x > 0.84) t.vx *= -1;
          const bx = t.x * cw - t.w / 2;
          const by = t.y * ch - t.h / 2;
          return { id: t.id || idx, kind: 'box', x: bx, y: by, w: t.w, h: t.h, score: 0.99 };
        });
      }

      const renderList = isSolo3D ? [] : (state.simulationMode ? state.detections : stepDisplayPoses(state.detections, dt));
      let locked = false;
      let hsLocked = false;
      let lockedTargetId = null;

      if (isSolo3D) {
        locked = Boolean(window.CSWeapon3D?.isSoloCrosshairLocked?.());
        drawSoloThreatArrows(fxCtx, cw, ch, nowSec);
      } else {
        for (let i = 0; i < renderList.length; i++) {
          const target = renderList[i];
          const res = hitTestTarget(target, cx, cy);
          if (res.hit) {
            locked = true;
            lockedTargetId = target.id ?? i;
            if (res.head) hsLocked = true;
          }
          if (target.kind === 'pose') drawPoseTarget(fxCtx, target, res.hit, res.head, nowSec);
          else drawBoxFallback(fxCtx, target, res.hit, res.head);
        }
      }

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
    runRender();
  }

  return { start, stop };
})();
