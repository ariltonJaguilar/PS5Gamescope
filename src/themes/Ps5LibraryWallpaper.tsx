import { useLayoutEffect, useRef } from "react";

const FRAME_INTERVAL = 1000 / 30;
const SAMPLES = 220;
const STRANDS = 66;

function noise(seed: number) {
  const bits = Math.imul(seed ^ (seed >>> 15), 0x45d9f3b);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}

// Fixed positions keep the grain stable as the shape moves around the particles.
const particles = Array.from({ length: SAMPLES * STRANDS }, (_, index) => {
  const row = Math.floor(index / STRANDS);
  return {
    row,
    along: noise(index * 3 + 71),
    across: 2 * ((index % STRANDS + noise(index * 5 + 19)) / STRANDS) - 1,
    size: .48 + noise(index * 7 + 13) ** 3 * 1.05,
    brightness: noise(index * 11 + 211),
  };
});

const LIGHT_LEVELS = [.15, .34, .62, .94];

function drawWave(ctx: CanvasRenderingContext2D, width: number, height: number, time: number) {
  ctx.clearRect(0, 0, width, height);

  const sheet = Array.from({ length: SAMPLES + 1 }, (_, index) => {
    const t = index / SAMPLES;
    const bend = t * 8.7;
    const twist = t * 10.4 + .55 * Math.sin(t * 10 - time * .49) + .32 * Math.sin(time * .42);
    const span = .23 + .77 * Math.sin(Math.PI * t) ** .68;
    return {
      x: width * (.818 + .049 * Math.sin(bend + .3) + .022 * Math.cos(bend * 1.82 + time * .37)),
      y: height * (1.05 - t * .94 + .043 * Math.cos(bend + time * .34)),
      dx: width * .137 * span * Math.cos(twist),
      dy: height * .151 * span * Math.sin(twist),
      fold: height * .151 * span * Math.cos(twist + .38),
    };
  });

  const color = ctx.createLinearGradient(width * .7, height, width * .88, 0);
  color.addColorStop(0, "#998dff");
  color.addColorStop(.35, "#76c9ff");
  color.addColorStop(.67, "#b6ebff");
  color.addColorStop(1, "#8acbff");
  const dots = LIGHT_LEVELS.map(() => new Path2D());

  for (const particle of particles) {
    const here = sheet[particle.row];
    const next = sheet[particle.row + 1];
    const u = particle.across;
    const x = here.x + (next.x - here.x) * particle.along + (here.dx + (next.dx - here.dx) * particle.along) * u;
    const y = here.y + (next.y - here.y) * particle.along + (here.dy + (next.dy - here.dy) * particle.along) * u + here.fold * u * u;
    // A fold facing edge-on packs more particles into the same screen space.
    const facing = Math.hypot(here.dx / width, (here.dy + 2 * here.fold * u) / height);
    const edgeLight = Math.abs(u) ** 7 * .28;
    const sparkle = .37 * particle.brightness;
    const light = Math.min(.99, .29 + edgeLight + sparkle - Math.min(.22, facing));
    const size = particle.size * (.88 + light * .37);
    dots[Math.floor(light * LIGHT_LEVELS.length)].rect(x, y, size, size);
  }

  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < dots.length; i++) {
    ctx.globalAlpha = LIGHT_LEVELS[i];
    ctx.fill(dots[i]);
  }

  // Short highlights follow folds instead of tracing the whole silhouette.
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (const [edge, start, end] of [[-1, .15, .34], [1, .5, .64], [-1, .76, .88]]) {
    ctx.beginPath();
    for (let i = Math.floor(start * SAMPLES); i <= end * SAMPLES; i++) {
      const { x, y, dx, dy, fold } = sheet[i];
      const px = x + dx * edge;
      const py = y + dy * edge + fold;
      if (i === Math.floor(start * SAMPLES)) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (const [lineWidth, opacity] of [[12, .035], [5, .1], [1.15, .42]]) {
      ctx.lineWidth = lineWidth;
      ctx.globalAlpha = opacity;
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.fillStyle = "rgba(171, 217, 255, .30)";
  ctx.beginPath();
  for (let i = 0; i < 150; i++) {
    const y = ((noise(i * 7 + 5) + time * .013) % 1) * height;
    const spread = noise(i * 11 + 8);
    const x = width * (.64 + spread * .32 + Math.sin(time * .43 + i) * .009);
    const size = i % 11 === 0 ? 1.45 : .73;
    ctx.rect(x, y, size, size);
  }
  ctx.fill();
}

export function Ps5LibraryWallpaper({ active, animated }: { active: boolean; animated: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const view = canvas?.ownerDocument.defaultView;
    const ctx = canvas?.getContext("2d");
    if (!active || !canvas || !view || !ctx) return;

    const reducedMotion = view.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lastFrame = -Infinity;
    let startTime: number | undefined;

    const resize = () => {
      const width = Math.min(1024, canvas.clientWidth);
      const height = Math.round(canvas.clientHeight * width / Math.max(canvas.clientWidth, 1));
      if (!width || !height) return;
      canvas.width = width;
      canvas.height = height;
      drawWave(ctx, width, height, 0);
    };
    const animate = (now: number) => {
      startTime ??= now;
      if (now - lastFrame >= FRAME_INTERVAL) {
        drawWave(ctx, canvas.width, canvas.height, (now - startTime) / 1000);
        lastFrame = now;
      }
      frame = view.requestAnimationFrame(animate);
    };
    const syncMotion = () => {
      view.cancelAnimationFrame(frame);
      resize();
      if (animated && !reducedMotion.matches) frame = view.requestAnimationFrame(animate);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    reducedMotion.addEventListener("change", syncMotion);
    syncMotion();
    return () => {
      view.cancelAnimationFrame(frame);
      observer.disconnect();
      reducedMotion.removeEventListener("change", syncMotion);
    };
  }, [active, animated]);

  return (
    <div className="cgs-ps5-library-wallpaper" data-active={active} aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
