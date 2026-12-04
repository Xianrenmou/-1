import { useEffect, useRef } from 'react';

interface AgedBambooSlipProps {
  lotNumber: string;
  interactive?: boolean;
  onClick?: () => void;
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 91.7 + y * 241.3) * 43758.5453123;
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

function renderPhysicalBambooSlip(canvas: HTMLCanvasElement, seed: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Vertical bamboo slip lying lightly on the dark altar wood, with space for grounded contact shadow
  const w = 96;
  const h = 236;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const cx = 50; // shifted slightly right so cast shadow hugs lower-left away from upper-right oil lamp
  const topY = 14;
  const botY = 216;
  const bodyLen = botY - topY;
  // Subtle perspective taper: upper end slightly narrower than near lower end so it rests on the tabletop plane
  const topHalfW = 16.5;
  const botHalfW = 19.2;
  const thicknessLeft = 3.2; // left cut bevel edge thickness
  const thicknessBottom = 3.4; // bottom cut end thickness

  // 1. Tight grounded contact shadow directly under the bamboo slip toward lower-left (never floating)
  const drawContactShadowPass = (dx: number, dy: number, spread: number, alpha: number) => {
    ctx.save();
    ctx.beginPath();
    const r = 7;
    const x0Top = cx - topHalfW + dx - spread;
    const x1Top = cx + topHalfW + dx + spread * 0.45;
    const x0Bot = cx - botHalfW + dx - spread;
    const x1Bot = cx + botHalfW + dx + spread * 0.45;
    const y0 = topY + dy;
    const y1 = botY + thicknessBottom + dy + spread * 0.6;

    ctx.moveTo(x0Top + r, y0);
    ctx.lineTo(x1Top - r, y0);
    ctx.quadraticCurveTo(x1Top, y0, x1Top, y0 + r);
    ctx.lineTo(x1Bot, y1 - r);
    ctx.quadraticCurveTo(x1Bot, y1, x1Bot - r, y1);
    ctx.lineTo(x0Bot + r, y1);
    ctx.quadraticCurveTo(x0Bot, y1, x0Bot, y1 - r);
    ctx.lineTo(x0Top, y0 + r);
    ctx.quadraticCurveTo(x0Top, y0, x0Top + r, y0);
    ctx.closePath();

    ctx.filter = `blur(${Math.max(1.5, spread * 1.4)}px)`;
    ctx.fillStyle = `rgba(6, 3, 1, ${alpha})`;
    ctx.fill();
    ctx.restore();
  };

  // Multi-tight passes hug the desk surface rather than creating a wide floating drop-shadow
  drawContactShadowPass(-4.2, 4.2, 3.2, 0.48);
  drawContactShadowPass(-2.2, 2.5, 1.4, 0.78);

  // 2. Per-pixel aged bamboo slip body with rounded bevel edges, subtle bamboo fibers, and muted central ink bed
  const offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const octx = offscreen.getContext('2d');
  if (!octx) return;

  const img = octx.createImageData(w, h);
  const buf = img.data;

  for (let py = topY; py <= botY + thicknessBottom + 2; py++) {
    const vRaw = (py - topY) / bodyLen;
    const v = Math.max(0, Math.min(1, vRaw));
    const halfW = topHalfW + (botHalfW - topHalfW) * v;

    for (let px = Math.floor(cx - botHalfW - thicknessLeft - 2); px <= Math.ceil(cx + botHalfW + 2); px++) {
      if (px < 0 || px >= w || py < 0 || py >= h) continue;

      // Signed distance to rounded tapered bamboo silhouette (front top face)
      const dxLeft = px - (cx - halfW);
      const dxRight = cx + halfW - px;
      const dyTop = py - topY;
      const dyBot = botY - py;

      // Rounded tip and rounded heel corner radius
      const cornerR = 6.2;
      const inTipBox = dyTop < cornerR;
      const inBotBox = dyBot < cornerR;

      let insideFront = dxLeft >= 0 && dxRight >= 0 && dyTop >= 0 && dyBot >= 0;
      let edgeDist = Math.min(dxLeft, dxRight, dyTop, dyBot);

      if (insideFront && inTipBox && (dxLeft < cornerR || dxRight < cornerR)) {
        const cxCorner = dxLeft < cornerR ? cx - halfW + cornerR : cx + halfW - cornerR;
        const d = Math.hypot(px - cxCorner, py - (topY + cornerR));
        insideFront = d <= cornerR;
        edgeDist = cornerR - d;
      } else if (insideFront && inBotBox && (dxLeft < cornerR || dxRight < cornerR)) {
        const cxCorner = dxLeft < cornerR ? cx - halfW + cornerR : cx + halfW - cornerR;
        const d = Math.hypot(px - cxCorner, py - (botY - cornerR));
        insideFront = d <= cornerR;
        edgeDist = cornerR - d;
      }

      // Check left/bottom thickness side walls (shifted slightly down-left from the front face)
      let insideThickness = false;
      if (!insideFront) {
        const shiftedX = px + thicknessLeft;
        const shiftedY = py - thicknessBottom;
        const sv = Math.max(0, Math.min(1, (shiftedY - topY) / bodyLen));
        const sHalfW = topHalfW + (botHalfW - topHalfW) * sv;
        const sLeft = shiftedX - (cx - sHalfW);
        const sRight = cx + sHalfW - shiftedX;
        const sTop = shiftedY - topY;
        const sBot = botY - shiftedY;

        if (sLeft >= 0 && sRight >= 0 && sTop >= 0 && sBot >= 0) {
          insideThickness = true;
          if (sTop < cornerR && (sLeft < cornerR || sRight < cornerR)) {
            const scx = sLeft < cornerR ? cx - sHalfW + cornerR : cx + sHalfW - cornerR;
            insideThickness = Math.hypot(shiftedX - scx, shiftedY - (topY + cornerR)) <= cornerR;
          } else if (sBot < cornerR && (sLeft < cornerR || sRight < cornerR)) {
            const scx = sLeft < cornerR ? cx - sHalfW + cornerR : cx + sHalfW - cornerR;
            insideThickness = Math.hypot(shiftedX - scx, shiftedY - (botY - cornerR)) <= cornerR;
          }
        }
      }

      if (!insideFront && !insideThickness) continue;

      const u = (px - (cx - halfW)) / (halfW * 2); // 0..1 across width

      if (insideThickness) {
        // Warm deep-shaded cut bamboo edge thickness (matte umber in oil-lamp shadow)
        const fiberSide = smoothNoise(u * 4 + seed, py * 0.22);
        const sideLight = 0.42 + fiberSide * 0.14;
        const r = Math.round(88 * sideLight);
        const g = Math.round(62 * sideLight);
        const b = Math.round(33 * sideLight);
        const idx = (py * w + px) * 4;
        buf[idx] = r;
        buf[idx + 1] = g;
        buf[idx + 2] = b;
        buf[idx + 3] = 255;
        continue;
      }

      // Fine longitudinal bamboo fibers running cleanly down the length (u scaled tightly, v softly)
      const fineFiber = smoothNoise(px * 1.35 + seed * 1.9, py * 0.048);
      const wideTone = smoothNoise(px * 0.28 + 3.4, py * 0.025 + seed);

      // Keep central calligraphy zone smoother & slightly cleaner so bamboo grain never overpowers the ink text
      const centerZone = Math.exp(-Math.pow((u - 0.5) / 0.28, 2)) * (v > 0.15 && v < 0.85 ? 1 : 0);
      const fiberStrength = 1 - centerZone * 0.62;
      const grain = ((fineFiber * 0.62 + wideTone * 0.38) - 0.5) * fiberStrength;

      // Subtle warm directional illumination from upper-right oil lamp (no bright white edge or gold glow)
      const lampGrad = 0.84 + u * 0.16 + (1 - v) * 0.06;
      // Soft rounded-edge falloff along outer 2.6px bevel so borders feel smoothly sanded/worn
      const bevelFade = edgeDist < 2.8 ? 0.72 + 0.28 * (edgeDist / 2.8) : 1;

      // Aged warm amber-tan bamboo base matching chamber_bg.webp lighting
      let r = 164 + grain * 26;
      let g = 128 + grain * 20;
      let b = 78 + grain * 13;

      // Worn muted cinnabar tip on top 7.5% of the slip (softly aged, no bright paint)
      if (v < 0.082) {
        const tipBlend = Math.min(1, (0.082 - v) * 32);
        const worn = wideTone > 0.66 ? 0.28 : 0;
        const tipR = 116 + worn * 20;
        const tipG = 48 + worn * 14;
        const tipB = 34 + worn * 10;
        r = r * (1 - tipBlend) + tipR * tipBlend;
        g = g * (1 - tipBlend) + tipG * tipBlend;
        b = b * (1 - tipBlend) + tipB * tipBlend;
      }

      const totalLight = lampGrad * bevelFade;
      const microSpeck = (hash2(px, py + seed * 11) - 0.5) * 4.5 * fiberStrength;

      r = Math.max(0, Math.min(255, r * totalLight + microSpeck));
      g = Math.max(0, Math.min(255, g * totalLight + microSpeck * 0.8));
      b = Math.max(0, Math.min(255, b * totalLight + microSpeck * 0.6));

      // Smooth anti-aliased edge on rounded contour
      const edgeAlpha = edgeDist < 0.9 ? Math.max(0.25, edgeDist / 0.9) : 1;

      const idx = (py * w + px) * 4;
      buf[idx] = Math.round(r);
      buf[idx + 1] = Math.round(g);
      buf[idx + 2] = Math.round(b);
      buf[idx + 3] = Math.round(255 * edgeAlpha);
    }
  }

  octx.putImageData(img, 0, 0);
  ctx.drawImage(offscreen, 0, 0);
}

export function AgedBambooSlip({ lotNumber, interactive = false, onClick }: AgedBambooSlipProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const seed = lotNumber.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) || 1;
    if (canvasRef.current) {
      renderPhysicalBambooSlip(canvasRef.current, seed);
    }
  }, [lotNumber]);

  const isNumericLot = /^\d+$/.test(lotNumber);

  const slipBody = (
    <div className="relative h-full w-full select-none">
      <canvas ref={canvasRef} className="block h-full w-full" />
      <span
        className="font-shrine-serif pointer-events-none absolute inset-x-0 top-[21%] bottom-[13%] flex flex-col items-center justify-center gap-[0.18rem] pl-[3%] leading-none font-medium text-[#201209]/92"
      >
        <span className="text-[0.82rem]">第</span>
        {isNumericLot ? (
          <span className="text-[0.82rem] tracking-[-0.03em] tabular-nums">{lotNumber}</span>
        ) : (
          <span className="flex flex-col items-center gap-[0.06rem] text-[0.78rem]">
            {Array.from(lotNumber).map((ch, idx) => (
              <span key={`${ch}-${idx}`}>{ch}</span>
            ))}
          </span>
        )}
        <span className="text-[0.82rem]">签</span>
      </span>
    </div>
  );

  if (interactive && onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`查看第 ${lotNumber} 签签文`}
        className="pointer-events-auto block h-full w-full min-w-[44px] cursor-pointer rounded-md border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-[1.015] active:scale-[0.985]"
      >
        {slipBody}
      </button>
    );
  }

  return (
    <div role="img" aria-label={`第 ${lotNumber} 签竹签`} className="h-full w-full">
      {slipBody}
    </div>
  );
}
