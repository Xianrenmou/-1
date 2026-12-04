type Vec3 = [number, number, number];

interface FlightFace {
  p: Vec3[];
  side: 'flat' | 'round' | 'rim';
  tone: number;
}

function buildFlightMesh(flat: boolean): FlightFace[] {
  const faces: FlightFace[] = [];
  const rows = 24;
  const cols = 7;
  const top: Vec3[][] = [];
  const bottom: Vec3[][] = [];

  for (let i = 0; i <= rows; i++) {
    const x = (i / rows * 2 - 1) * 0.99;
    const s = Math.sqrt(1 - x * x);
    const outer = 0.24 - 0.86 * s;
    const inner = 0.24 - 0.29 * s;
    top[i] = [];
    bottom[i] = [];
    for (let j = 0; j <= cols; j++) {
      const t = j / cols;
      const y = outer + (inner - outer) * t;
      const swell = s * Math.sin(t * Math.PI);
      top[i][j] = [x, y, flat ? 0.083 : 0.04 + 0.3 * swell];
      bottom[i][j] = [x, y, flat ? -0.04 - 0.3 * swell : -0.083];
    }
  }

  const add = (p: Vec3[], side: FlightFace['side']) =>
    faces.push({ p, side, tone: Math.sin(faces.length * 8.113) * 3 });

  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      add([top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]], flat ? 'flat' : 'round');
      add([bottom[i][j + 1], bottom[i + 1][j + 1], bottom[i + 1][j], bottom[i][j]], flat ? 'round' : 'flat');
    }
    add([bottom[i][0], bottom[i + 1][0], top[i + 1][0], top[i][0]], 'rim');
    add([top[i][cols], top[i + 1][cols], bottom[i + 1][cols], bottom[i][cols]], 'rim');
  }

  for (const i of [0, rows]) {
    for (let j = 0; j < cols; j++) {
      add(
        i === rows
          ? [top[i][j], bottom[i][j], bottom[i][j + 1], top[i][j + 1]]
          : [top[i][j + 1], bottom[i][j + 1], bottom[i][j], top[i][j]],
        'rim',
      );
    }
  }

  return faces;
}

const FLIGHT_MESHES: Record<'flat' | 'round', FlightFace[]> = {
  flat: buildFlightMesh(true),
  round: buildFlightMesh(false),
};

export interface FlightCallbacks {
  onImpact?: (index: 0 | 1, isSecondaryBounce: boolean) => void;
}

export function flyBlocks(
  cupElements: [HTMLElement | null, HTMLElement | null],
  a: boolean,
  b: boolean,
  finished: () => void,
  callbacks?: FlightCallbacks,
): () => void {
  const notifyImpact = callbacks?.onImpact;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const t1 = window.setTimeout(() => notifyImpact?.(0, false), 25);
    const t2 = window.setTimeout(() => notifyImpact?.(1, false), 102);
    finished();
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }

  const [cupA, cupB] = cupElements;
  if (!cupA || !cupB) {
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

  const forms: [boolean, boolean] = [a, b];
  const start = performance.now();
  const duration = 780;
  const offset = 77;
  const hand: [HTMLElement, HTMLElement] = [cupA, cupB];
  const lifts = [142, 166];
  const landed: [boolean, boolean] = [false, false];
  let settleTimer = 0;
  let rafId = 0;
  let cancelled = false;

  const drawBlock = (
    mesh: FlightFace[],
    x: number,
    y: number,
    unit: number,
    p: number,
    index: number,
  ) => {
    const yaw = (index === 0 ? -1 : 1) * (0.32 + Math.sin(p * Math.PI) * 0.46);
    const roll =
      (index === 0 ? -0.28 : 0.31) + (index === 0 ? -1 : 1) * 0.41 * Math.sin(p * Math.PI * 2);
    const pitch = 0.64 + (index === 0 ? 1 : -1) * Math.PI * 2 * p;
    const A = Math.cos(pitch);
    const B = Math.sin(pitch);
    const C = Math.cos(yaw);
    const D = Math.sin(yaw);
    const E = Math.cos(roll);
    const F = Math.sin(roll);

    const rot = (v: Vec3): Vec3 => {
      const [u, vv, w] = v;
      const py = vv * A - w * B;
      const pz = vv * B + w * A;
      const px = u * C + pz * D;
      return [px * E - py * F, px * F + py * E, -u * D + pz * C];
    };

    const patches: { P: Vec3[]; z: number; fill: string }[] = [];

    for (const face of mesh) {
      const P = face.p.map(rot);
      const U = P[1].map((v, j) => v - P[0][j]);
      const V = P[2].map((v, j) => v - P[0][j]);
      const nx = U[1] * V[2] - U[2] * V[1];
      const ny = U[2] * V[0] - U[0] * V[2];
      const nz = U[0] * V[1] - U[1] * V[0];
      if (nz <= 0) continue;

      const len = Math.hypot(nx, ny, nz) || 1;
      const l = Math.max(0, (nx * 0.47 - ny * 0.56 + nz * 0.68) / len);
      const shine = face.side === 'round' ? Math.pow(l, 12) * 29 : 0;
      const color =
        face.side === 'rim'
          ? [70, 30, 21]
          : face.side === 'flat'
            ? [108, 40, 31]
            : [123, 40, 31];
      const delta = l * 49 + face.tone;
      const rgb = color
        .map((c, j) =>
          Math.min(255, Math.round(c + delta * (j === 0 ? 1 : j === 1 ? 0.69 : 0.49) + shine)),
        )
        .join(',');
      patches.push({
        P,
        z: P.reduce((t, v) => t + v[2], 0) / 4,
        fill: `rgb(${rgb})`,
      });
    }

    patches.sort((left, right) => left.z - right.z);

    for (const patch of patches) {
      ctx.beginPath();
      patch.P.forEach((v, j) => {
        const k = 3.7 / (3.7 - v[2]);
        if (j === 0) {
          ctx.moveTo(x + v[0] * unit * k, y + v[1] * unit * k);
        } else {
          ctx.lineTo(x + v[0] * unit * k, y + v[1] * unit * k);
        }
      });
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle = patch.fill;
      ctx.lineWidth = 0.65;
      ctx.fill();
      ctx.stroke();
    }
  };

  const cleanup = () => {
    hand.forEach((el) => {
      el.style.opacity = '';
    });
    canvas.remove();
  };

  const frame = (now: number) => {
    if (cancelled) return;
    const t = now - start;
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < 2; i++) {
      const dt = t - i * offset;
      const p = Math.max(0, Math.min(1, dt / duration));
      if (dt < 0) continue;

      if (!landed[i] && p >= 0.94) {
        landed[i] = true;
        notifyImpact?.(i as 0 | 1, false);
        if (i === 1) {
          settleTimer = window.setTimeout(() => {
            if (!cancelled) {
              notifyImpact?.(1, true);
            }
          }, 72);
        }
      }

      const el = hand[i];
      el.dataset.face = forms[i] ? 'flat' : 'round';
      if (p >= 1) {
        el.style.opacity = '';
        continue;
      }

      const box = el.getBoundingClientRect();
      const cx = box.left + box.width * 0.5;
      const cy = box.top + box.height * 0.54;
      const lift = 4 * p * (1 - p) * Math.min(lifts[i], cy * 0.61);
      const scale = el.offsetWidth * 0.47;
      const approach = Math.min(1, Math.max(0, (1 - p) / 0.13));
      const fadein = Math.min(1, p / 0.045);
      const blend = Math.min(approach, fadein);
      el.style.opacity = String(1 - blend);

      ctx.save();
      ctx.globalAlpha = blend;
      const shadow = ctx.createRadialGradient(cx, cy + 18, 0, cx, cy + 18, scale * 0.9);
      shadow.addColorStop(0, `rgba(18,8,4,${0.48 - lift * 0.0019})`);
      shadow.addColorStop(1, 'rgba(18,8,4,0)');

      ctx.save();
      ctx.translate(cx, cy + 18);
      ctx.scale(1, 0.29);
      ctx.translate(-cx, -cy - 18);
      ctx.fillStyle = shadow;
      ctx.fillRect(cx - scale, cy + 18 - scale, 2 * scale, 2 * scale);
      ctx.restore();

      drawBlock(
        FLIGHT_MESHES[forms[i] ? 'flat' : 'round'],
        cx + Math.sin(p * Math.PI) * (i === 0 ? -26 : 28),
        cy - lift,
        scale * (1 + lift * 0.0009),
        p,
        i,
      );
      ctx.restore();
    }

    if (t < duration + offset) {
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
    window.clearTimeout(settleTimer);
    cleanup();
  };
}
