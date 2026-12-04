type Vec3 = [number, number, number];

interface SlipFace {
  p: Vec3[];
  part: 'front' | 'back' | 'side' | 'tip';
  tone: number;
}

function buildBambooSlipMesh(): SlipFace[] {
  const faces: SlipFace[] = [];
  // Elongated bamboo slip: length along X [-1..1], width along Y [-0.145..0.145],
  // thickness along Z [-0.048..0.048] so side edges remain clearly visible when flipping.
  const segments = 12;
  const hw = 0.145;
  const hz = 0.048;

  for (let i = 0; i < segments; i++) {
    const x0 = -1 + (2 * i) / segments;
    const x1 = -1 + (2 * (i + 1)) / segments;
    // Slight bevel taper near the very tip (i === segments - 1)
    const w0 = i === 0 ? hw * 0.88 : hw;
    const w1 = i === segments - 1 ? hw * 0.82 : hw;
    const isTip = i >= segments - 2;

    const top0L: Vec3 = [x0, -w0, hz];
    const top0R: Vec3 = [x0, w0, hz];
    const top1L: Vec3 = [x1, -w1, hz];
    const top1R: Vec3 = [x1, w1, hz];

    const bot0L: Vec3 = [x0, -w0, -hz];
    const bot0R: Vec3 = [x0, w0, -hz];
    const bot1L: Vec3 = [x1, -w1, -hz];
    const bot1R: Vec3 = [x1, w1, -hz];

    const tone = Math.sin((i + 1) * 3.17) * 4;
    // Top face (z+)
    faces.push({ p: [top0L, top1L, top1R, top0R], part: isTip ? 'tip' : 'front', tone });
    // Bottom face (z-)
    faces.push({ p: [bot0R, bot1R, bot1L, bot0L], part: isTip ? 'tip' : 'back', tone });
    // Left side thickness wall (y-)
    faces.push({ p: [bot0L, bot1L, top1L, top0L], part: 'side', tone });
    // Right side thickness wall (y+)
    faces.push({ p: [top0R, top1R, bot1R, bot0R], part: 'side', tone });
  }

  // End caps
  faces.push({
    p: [
      [-1, -hw * 0.88, -hz],
      [-1, -hw * 0.88, hz],
      [-1, hw * 0.88, hz],
      [-1, hw * 0.88, -hz],
    ],
    part: 'side',
    tone: -4,
  });
  faces.push({
    p: [
      [1, hw * 0.82, -hz],
      [1, hw * 0.82, hz],
      [1, -hw * 0.82, hz],
      [1, -hw * 0.82, -hz],
    ],
    part: 'tip',
    tone: 0,
  });

  return faces;
}

const BAMBOO_SLIP_MESH = buildBambooSlipMesh();

export type BambooDrawAudioCue = 'rattle' | 'brush' | 'land' | 'bounce';

export interface BambooFlightCallbacks {
  onCue?: (cue: BambooDrawAudioCue, intensity: number) => void;
}

export function flyBambooSlip(
  cylinderEl: HTMLElement | null,
  targetEl: HTMLElement | null,
  finished: () => void,
  callbacks?: BambooFlightCallbacks,
): () => void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finished();
    return () => {};
  }

  if (!cylinderEl || !targetEl) {
    finished();
    return () => {};
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    finished();
    return () => {};
  }

  canvas.className = 'flight-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.scale(dpr, dpr);

  const start = performance.now();
  // Wait ~280ms for cylinder's first two gentle rocks, then emerge, flip, land, bounce (~1000ms total)
  const totalDuration = 1000;
  let rafId = 0;
  let cancelled = false;
  const fired = {
    rattle1: false,
    rattle2: false,
    rattle3: false,
    brush: false,
    land: false,
    bounce: false,
  };
  const notifyCue = callbacks?.onCue;

  const drawSlip = (
    cx: number,
    cy: number,
    halfLen: number,
    pitch: number,
    yaw: number,
    roll: number,
  ) => {
    const A = Math.cos(pitch);
    const B = Math.sin(pitch);
    const C = Math.cos(yaw);
    const D = Math.sin(yaw);
    const E = Math.cos(roll);
    const F = Math.sin(roll);

    const rot = (v: Vec3): Vec3 => {
      // Roll around X axis (shows side thickness cleanly), then pitch around Y, then yaw around Z
      const [x0, y0, z0] = v;
      const yr = y0 * A - z0 * B;
      const zr = y0 * B + z0 * A;
      const xp = x0 * C + zr * D;
      const zp = -x0 * D + zr * C;
      return [xp * E - yr * F, xp * F + yr * E, zp];
    };

    const patches: { P: Vec3[]; z: number; fill: string }[] = [];

    for (const face of BAMBOO_SLIP_MESH) {
      const P = face.p.map(rot);
      const U = P[1].map((v, j) => v - P[0][j]);
      const V = P[2].map((v, j) => v - P[0][j]);
      const nx = U[1] * V[2] - U[2] * V[1];
      const ny = U[2] * V[0] - U[0] * V[2];
      const nz = U[0] * V[1] - U[1] * V[0];
      if (nz <= 0) continue;

      const len = Math.hypot(nx, ny, nz) || 1;
      const l = Math.max(0, (nx * 0.47 - ny * 0.56 + nz * 0.68) / len);

      const baseRgb =
        face.part === 'tip'
          ? [84, 33, 23]
          : face.part === 'side'
            ? [62, 43, 22]
            : face.part === 'back'
              ? [94, 67, 36]
              : [118, 84, 46];

      const delta = l * 32 + face.tone;
      const rgb = baseRgb
        .map((c, j) =>
          Math.min(242, Math.max(20, Math.round(c + delta * (j === 0 ? 1 : j === 1 ? 0.88 : 0.68)))),
        )
        .join(',');

      patches.push({
        P,
        z: P.reduce((sum, v) => sum + v[2], 0) / 4,
        fill: `rgb(${rgb})`,
      });
    }

    patches.sort((left, right) => left.z - right.z);

    for (const patch of patches) {
      ctx.beginPath();
      patch.P.forEach((v, idx) => {
        const k = 4.2 / (4.2 - v[2]);
        const sx = cx + v[0] * halfLen * k;
        const sy = cy + v[1] * halfLen * k;
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.fillStyle = patch.fill;
      ctx.strokeStyle = patch.fill;
      ctx.lineWidth = 0.55;
      ctx.fill();
      ctx.stroke();
    }
  };

  const cleanup = () => {
    canvas.remove();
  };

  const frame = (now: number) => {
    if (cancelled) return;
    const elapsed = now - start;
    const p = Math.max(0, Math.min(1, elapsed / totalDuration));

    // Three light, uneven-interval bamboo clicks while the cylinder rocks, followed by soft rim brush
    if (!fired.rattle1 && p >= 0.04) {
      fired.rattle1 = true;
      notifyCue?.('rattle', 0.82);
    }
    if (!fired.rattle2 && p >= 0.135) {
      fired.rattle2 = true;
      notifyCue?.('rattle', 1.0);
    }
    if (!fired.rattle3 && p >= 0.2) {
      fired.rattle3 = true;
      notifyCue?.('rattle', 0.65);
    }
    if (!fired.brush && p >= 0.255) {
      fired.brush = true;
      notifyCue?.('brush', 1.0);
    }
    // Primary table touchdown (p = 0.78) and lighter bounce touchdown (p = 0.92)
    if (!fired.land && p >= 0.78) {
      fired.land = true;
      notifyCue?.('land', 1.0);
    }
    if (!fired.bounce && p >= 0.92) {
      fired.bounce = true;
      notifyCue?.('bounce', 0.34);
    }

    ctx.clearRect(0, 0, width, height);

    const cylBox = cylinderEl.getBoundingClientRect();
    const tgtBox = targetEl.getBoundingClientRect();

    // Mouth origin (top center of the cylinder)
    const mouthX = cylBox.left + cylBox.width * 0.48;
    const mouthY = cylBox.top + cylBox.height * 0.14;

    // Tabletop landing center
    const restX = tgtBox.left + tgtBox.width * 0.5;
    const restY = tgtBox.top + tgtBox.height * 0.5;
    const halfLen = Math.max(36, tgtBox.width * 0.48);
    const leansLeft = restX < mouthX;

    // Phase 1 (0..0.12): cylinder begins rocking while slip is still inside
    if (p >= 0.12) {
      let x = mouthX;
      let y = mouthY;
      let heightAboveTable = 0;
      const emergeRoll = leansLeft ? 1.44 : -1.42;
      const midRoll = leansLeft ? 0.86 : -0.87;
      let roll = emergeRoll;
      let pitch = 0.35; // slight tilt showing side edge
      let yaw = leansLeft ? -0.18 : 0.18;
      let alpha = 1;

      if (p < 0.36) {
        // Slide out of cylinder mouth upward and slightly toward table center
        const u = (p - 0.12) / 0.24;
        const easeOut = 1 - Math.pow(1 - u, 2);
        alpha = Math.min(1, u / 0.28);
        x = mouthX + (restX - mouthX) * 0.22 * easeOut;
        y = mouthY - 26 * easeOut;
        roll = emergeRoll + (midRoll - emergeRoll) * easeOut;
        pitch = 0.35 + u * 1.1;
        yaw = (leansLeft ? -1 : 1) * (0.18 + 0.2 * u);
      } else if (p < 0.78) {
        // Arc and flip from mouth area onto the foreground table, clearly showing side thickness
        const u = (p - 0.36) / 0.42;
        const startX = mouthX + (restX - mouthX) * 0.22;
        const startY = mouthY - 26;
        x = startX + (restX - startX) * u;
        const baseLineY = startY + (restY - startY) * u;
        const arcLift = 4 * u * (1 - u) * 38;
        y = baseLineY - arcLift;
        heightAboveTable = (1 - u) * 36 + arcLift * 0.6;
        // Full roll + axial flip so side thickness walls catch the light mid-flight
        roll = midRoll + (-0.05 - midRoll) * u;
        pitch = 1.45 + Math.PI * 1.45 * u;
        yaw = (leansLeft ? -0.38 : 0.38) * (1 - u);
      } else if (p < 0.93) {
        // First table contact at p=0.78 -> small light bounce on the wood
        const u = (p - 0.78) / 0.15;
        const bounce = Math.sin(u * Math.PI) * 10;
        x = restX;
        y = restY - bounce;
        heightAboveTable = bounce;
        roll = -0.05;
        pitch = 1.45 + Math.PI * 1.45 + Math.sin(u * Math.PI) * 0.22;
        // Snap pitch cleanly to resting flat face (nearest multiple of 2*PI)
        const targetFlat = Math.round((1.45 + Math.PI * 1.45) / (Math.PI * 2)) * Math.PI * 2;
        pitch = (1.45 + Math.PI * 1.45) * (1 - u) + targetFlat * u;
        yaw = 0;
      } else {
        // Settle cleanly onto resting DOM slip
        x = restX;
        y = restY;
        heightAboveTable = 0;
        roll = -0.05;
        pitch = 0;
        yaw = 0;
        alpha = Math.max(0, (1 - p) / 0.07);
      }

      ctx.save();
      ctx.globalAlpha = alpha;

      // Ground contact shadow on the tabletop below the slip
      const shadowY = restY + 6;
      const shadowX = p < 0.36 ? x + 4 : restX * Math.min(1, (p - 0.36) / 0.42) + x * Math.max(0, 1 - (p - 0.36) / 0.42);
      const shadowSpread = halfLen * (0.98 + heightAboveTable * 0.005);
      const shadowOpacity = Math.max(0.08, 0.38 - heightAboveTable * 0.005);
      ctx.save();
      ctx.translate(shadowX, shadowY);
      ctx.scale(1, 0.22);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, shadowSpread);
      grad.addColorStop(0, `rgba(12, 6, 3, ${shadowOpacity})`);
      grad.addColorStop(1, 'rgba(12, 6, 3, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-shadowSpread, -shadowSpread, shadowSpread * 2, shadowSpread * 2);
      ctx.restore();

      drawSlip(x, y, halfLen * (1 + heightAboveTable * 0.0012), pitch, yaw, roll);
      ctx.restore();
    }

    if (elapsed < totalDuration) {
      rafId = requestAnimationFrame(frame);
    } else {
      cleanup();
      finished();
    }
  };

  rafId = requestAnimationFrame(frame);

  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
    cleanup();
  };
}
