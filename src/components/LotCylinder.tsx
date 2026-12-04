import { useEffect, useRef, type Ref } from 'react';

// Deterministic hash for natural wood grain & lacquer patina without flicker
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function renderPhotorealisticCylinder(canvas: HTMLCanvasElement, dpr: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = CYLINDER_W;
  const h = CYLINDER_H;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const cx = 84;
  const topY = 66;
  const botY = 216;
  const rxTop = 40;
  const ryTop = 10.5;
  const rxBot = 36;
  const ryBot = 10;

  // 1. Directional contact shadow cast slightly left-forward (lamp is on the rear-right)
  const drawSoftEllipse = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    alpha: number,
    rot = 0,
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.18, 0, 0, rx);
    g.addColorStop(0, `rgba(6, 3, 1, ${alpha})`);
    g.addColorStop(0.58, `rgba(8, 4, 2, ${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(8, 4, 2, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawSoftEllipse(cx - 14, botY + 5, 58, 15, 0.72, -0.06);
  drawSoftEllipse(cx - 4, botY + 3, 40, 11, 0.88, -0.02);

  // 2. Interior dark cavity behind the bamboo slips
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, topY, rxTop - 3, ryTop - 1.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#0d0603';
  ctx.fill();
  ctx.restore();

  // 3. Weathered bamboo slips packed inside (clipped cleanly to the inner mouth bottom)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, topY + ryTop * 0.55);
  ctx.ellipse(cx, topY, rxTop - 3.5, ryTop - 1.5, 0, 0, Math.PI, false);
  ctx.lineTo(0, topY + ryTop * 0.55);
  ctx.closePath();
  ctx.clip();

  const slips = [
    { dx: -24, len: 38, angle: -0.19, w: 6.2, shade: 0.42 },
    { dx: -16, len: 46, angle: -0.11, w: 6.5, shade: 0.52 },
    { dx: -9, len: 41, angle: -0.05, w: 6.0, shade: 0.48 },
    { dx: -2, len: 50, angle: 0.02, w: 6.6, shade: 0.62 },
    { dx: 6, len: 43, angle: 0.08, w: 6.3, shade: 0.58 },
    { dx: 13, len: 48, angle: 0.14, w: 6.4, shade: 0.72 },
    { dx: 21, len: 39, angle: 0.21, w: 6.1, shade: 0.66 },
    { dx: -12, len: 34, angle: -0.08, w: 5.8, shade: 0.36 },
    { dx: 3, len: 36, angle: 0.04, w: 6.0, shade: 0.44 },
    { dx: 17, len: 33, angle: 0.16, w: 5.9, shade: 0.5 },
  ];

  slips.forEach((s, idx) => {
    ctx.save();
    ctx.translate(cx + s.dx, topY + 3);
    ctx.rotate(s.angle);

    // Subtle cylindrical lighting across each bamboo stick (warm amber catch on right side)
    const stickGrad = ctx.createLinearGradient(-s.w / 2, 0, s.w / 2, 0);
    const l = s.shade;
    stickGrad.addColorStop(0, `rgb(${Math.round(52 * l)}, ${Math.round(37 * l)}, ${Math.round(21 * l)})`);
    stickGrad.addColorStop(0.55, `rgb(${Math.round(118 * l)}, ${Math.round(88 * l)}, ${Math.round(52 * l)})`);
    stickGrad.addColorStop(0.88, `rgb(${Math.round(168 * l)}, ${Math.round(126 * l)}, ${Math.round(74 * l)})`);
    stickGrad.addColorStop(1, `rgb(${Math.round(112 * l)}, ${Math.round(80 * l)}, ${Math.round(45 * l)})`);

    ctx.fillStyle = stickGrad;
    ctx.beginPath();
    ctx.roundRect(-s.w / 2, -s.len, s.w, s.len + 6, [1.6, 1.6, 0, 0]);
    ctx.fill();

    // Worn red/lacquer tip on some slips, heavily muted for low-light shrine feel
    if (idx % 2 === 0) {
      const tipGrad = ctx.createLinearGradient(-s.w / 2, -s.len, s.w / 2, -s.len);
      tipGrad.addColorStop(0, 'rgba(62, 22, 16, 0.72)');
      tipGrad.addColorStop(0.7, 'rgba(116, 44, 30, 0.78)');
      tipGrad.addColorStop(1, 'rgba(72, 26, 18, 0.7)');
      ctx.fillStyle = tipGrad;
      ctx.fillRect(-s.w / 2, -s.len, s.w, 6.5);
    }

    // Soft ambient occlusion darkening toward the bottom mouth opening
    const ao = ctx.createLinearGradient(0, -14, 0, 4);
    ao.addColorStop(0, 'rgba(12, 6, 3, 0)');
    ao.addColorStop(1, 'rgba(10, 5, 2, 0.88)');
    ctx.fillStyle = ao;
    ctx.fillRect(-s.w / 2 - 0.5, -14, s.w + 1, 18);

    ctx.restore();
  });
  ctx.restore();

  // 4. Aged wooden cylinder body via per-pixel cylindrical lighting + wood grain & lacquer patina
  const offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const octx = offscreen.getContext('2d');
  if (!octx) return;

  const img = octx.createImageData(w, h);
  const buf = img.data;

  for (let py = Math.floor(topY - ryTop - 2); py <= Math.ceil(botY + ryBot + 2); py++) {
    if (py < 0 || py >= h) continue;
    const tY = Math.max(0, Math.min(1, (py - topY) / (botY - topY)));
    const halfW = rxTop + (rxBot - rxTop) * tY;
    const curveRy = ryTop + (ryBot - ryTop) * tY;
    const curveCenterY = topY + (botY - topY) * tY;

    for (let px = Math.floor(cx - halfW - 2); px <= Math.ceil(cx + halfW + 2); px++) {
      if (px < 0 || px >= w) continue;

      const u = (px - cx) / halfW; // -1..1 across cylinder width
      if (Math.abs(u) > 1) continue;

      // Cylindrical front surface boundary (elliptical front lower edge & elliptical front top rim)
      const arcDepth = Math.sqrt(Math.max(0, 1 - u * u)) * curveRy;
      const topFrontEdge = topY + Math.sqrt(Math.max(0, 1 - u * u)) * ryTop;
      const botFrontEdge = botY + arcDepth;

      if (py < topFrontEdge || py > botFrontEdge) continue;

      // Cylindrical normal in XZ plane: nx = u, nz = sqrt(1 - u^2)
      const nz = Math.sqrt(Math.max(0.001, 1 - u * u));
      // Light from rear-right oil lamp + gentle top ambient fill:
      // Light vector ~ (0.76, -0.34, 0.55)
      const lambert = Math.max(0, u * 0.74 + nz * 0.56);
      // Warm rim reflection near right side (u ~ 0.62..0.92)
      const spec = Math.pow(Math.max(0, u * 0.8 + nz * 0.58), 11) * 0.42;
      // Subtle ambient occlusion near the bottom table contact and top carved grooves
      const bottomAO = Math.max(0, Math.min(1, (botFrontEdge - py) / 14));
      const aoFactor = 0.55 + 0.45 * bottomAO;

      // Organic vertical wood grain + lacquer wear along circumference
      const cylAngle = Math.asin(u);
      const grain = smoothNoise(cylAngle * 22 + 3.1, tY * 4.5);
      const fineFiber = smoothNoise(cylAngle * 68, tY * 14);
      const lacquerWear = smoothNoise(cylAngle * 7.5 + 11.4, tY * 6.2 + 2.7);
      // Subtle lathe-turned wooden ring grooves near upper & lower third
      const arcY = py - arcDepth;
      const relBodyY = (arcY - topY) / (botY - topY);
      const ringGroove1 = Math.exp(-Math.pow((relBodyY - 0.19) * 38, 2));
      const ringGroove2 = Math.exp(-Math.pow((relBodyY - 0.84) * 38, 2));
      const groove = (ringGroove1 + ringGroove2) * 0.48;

      // Slight rounded lip highlight right at the front top rim
      const distFromTopRim = py - topFrontEdge;
      const rimFactor = distFromTopRim < 4 ? (1 - distFromTopRim / 4) * 0.35 : 0;

      // Dark aged reddish-brown lacquered wood matching chamber_bg.webp
      const woodMix = grain * 0.55 + fineFiber * 0.3 + lacquerWear * 0.15;
      const baseR = 38 + woodMix * 36 + (lacquerWear > 0.62 ? 12 : 0);
      const baseG = 19 + woodMix * 19 + (lacquerWear > 0.62 ? 6 : 0);
      const baseB = 11 + woodMix * 11;

      const light = (0.24 + lambert * 0.92 - groove * 0.32 + rimFactor * 0.45) * aoFactor;

      let r = baseR * light + spec * 195;
      let g = baseG * light + spec * 124;
      let b = baseB * light + spec * 56;

      // Subtle dark rim vignette right at outer left/right edge for crisp natural integration
      const edgeFade = Math.min(1, (1 - Math.abs(u)) * 12);
      const alpha = Math.round(255 * Math.min(1, edgeFade, (botFrontEdge - py) * 1.4));

      // Micro patina noise
      const speck = (hash2(px, py) - 0.5) * 6;
      r = Math.max(0, Math.min(255, r + speck));
      g = Math.max(0, Math.min(255, g + speck * 0.7));
      b = Math.max(0, Math.min(255, b + speck * 0.5));

      const idx = (py * w + px) * 4;
      buf[idx] = Math.round(r);
      buf[idx + 1] = Math.round(g);
      buf[idx + 2] = Math.round(b);
      buf[idx + 3] = alpha;
    }

    void curveCenterY;
  }

  octx.putImageData(img, 0, 0);
  ctx.drawImage(offscreen, 0, 0);

  // 5. Rear rim edge of mouth opening (soft wooden lip, no hard ink border)
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, topY, rxTop - 1.5, ryTop - 0.5, 0, Math.PI, Math.PI * 2, false);
  const backRimGrad = ctx.createLinearGradient(cx - rxTop, topY, cx + rxTop, topY);
  backRimGrad.addColorStop(0, 'rgba(26, 13, 8, 0.85)');
  backRimGrad.addColorStop(0.75, 'rgba(92, 52, 29, 0.85)');
  backRimGrad.addColorStop(1, 'rgba(64, 34, 18, 0.85)');
  ctx.strokeStyle = backRimGrad;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

interface LotCylinderProps {
  cylinderRef?: Ref<HTMLDivElement>;
  visible: boolean;
  shaking: boolean;
}

const CYLINDER_W = 160;
const CYLINDER_H = 248;
let cachedCylinderCanvas: HTMLCanvasElement | null = null;
let cachedCylinderDpr = 0;

function getCachedCylinderBitmap(dpr: number): HTMLCanvasElement | null {
  if (cachedCylinderCanvas && cachedCylinderDpr === dpr) {
    return cachedCylinderCanvas;
  }
  const off = document.createElement('canvas');
  renderPhotorealisticCylinder(off, dpr);
  cachedCylinderCanvas = off;
  cachedCylinderDpr = dpr;
  return off;
}

export function LotCylinder({ cylinderRef, visible, shaking }: LotCylinderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cached = getCachedCylinderBitmap(dpr);
    if (!cached) return;
    canvas.width = cached.width;
    canvas.height = cached.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(cached, 0, 0);
  }, []);

  return (
    <div
      ref={cylinderRef}
      className={`lot-cylinder-wrap ${visible ? 'is-visible' : ''} ${shaking ? 'is-shaking' : ''}`}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
      />
    </div>
  );
}
