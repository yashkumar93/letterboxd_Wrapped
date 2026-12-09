"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";

export type ParticleMode = "recycle" | "exit" | "settle" | "static";
export type ParticleVariant = "hero" | "panel" | "compact";

export interface ParticleConfig {
  count: number;
  gravity: number;
  wind: number;
  sway: number;
  speed: [number, number];
  size: [number, number];
  opacity: [number, number];
  rotation: [number, number];
  mode: ParticleMode;
  pointerRadius: number;
  maxDpr: number;
}

export const DEFAULT_PARTICLE_CONFIG: ParticleConfig = {
  count: 54,
  gravity: 7,
  wind: -3,
  sway: 16,
  speed: [8, 18],
  size: [2.2, 6.0],
  opacity: [0.16, 0.48],
  rotation: [-0.8, 0.8],
  mode: "recycle",
  pointerRadius: 110,
  maxDpr: 2,
};

const VARIANT_PRESETS: Record<ParticleVariant, Partial<ParticleConfig>> = {
  hero: {},
  panel: {
    mode: "static",
    count: 38,
    size: [2.0, 5.0],
    opacity: [0.12, 0.36],
    pointerRadius: 100,
  },
  compact: {
    mode: "static",
    count: 28,
    size: [1.8, 4.4],
    opacity: [0.1, 0.3],
    pointerRadius: 90,
  },
};

const REFERENCE_AREA = 1100 * 520;
const MAX_DT_SECONDS = 0.05;
const EDGE_FADE_PX = 18;
const SETTLE_BUCKET_PX = 8;
const DEFAULT_QUIET_SELECTORS =
  "h1, h2, h3, p, blockquote, pre, summary, label, button, input, select, textarea, table, .metrics, .axes, .wall, .preview, .passport-map, .galaxy";

interface AtmosphereState {
  paused: boolean;
  skin: string;
}

const AtmosphereContext = createContext<AtmosphereState>({
  paused: false,
  skin: "35mm",
});

/** Shares global pause state (Calm mode, modal dialogs, busy work) and active skin with nested sections. */
export function AtmosphereProvider({
  paused,
  skin,
  children,
}: {
  paused: boolean;
  skin: string;
  children: ReactNode;
}) {
  const value = useMemo(() => ({ paused, skin }), [paused, skin]);
  return (
    <AtmosphereContext.Provider value={value}>
      {children}
    </AtmosphereContext.Provider>
  );
}

export function useAtmosphere() {
  return useContext(AtmosphereContext);
}

type Rgb = { r: number; g: number; b: number };
type SpriteKind = "moteAccent" | "moteInk" | "speck" | "fleck";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVx: number;
  baseVy: number;
  size: number;
  baseOpacity: number;
  angle: number;
  angularVelocity: number;
  swayPhase: number;
  swayFreq: number;
  shimmerPhase: number;
  shimmerFreq: number;
  depth: number;
  kind: SpriteKind;
  settled: boolean;
}

interface QuietRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  weight: number;
}

interface PointerState {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lastX: number;
  lastY: number;
  lastTime: number;
  expiresAt: number;
}

interface SpriteSet {
  moteAccent: HTMLCanvasElement;
  moteInk: HTMLCanvasElement;
  speck: HTMLCanvasElement;
  accentCss: string;
  inkCss: string;
}

function createRng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rangeValue(rand: () => number, [min, max]: [number, number]): number {
  return min + rand() * (max - min);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function parseCssColor(raw: string, fallback: Rgb): Rgb {
  const value = raw.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const token = hex[1];
    if (token.length === 3) {
      return {
        r: parseInt(token[0] + token[0], 16),
        g: parseInt(token[1] + token[1], 16),
        b: parseInt(token[2] + token[2], 16),
      };
    }
    return {
      r: parseInt(token.slice(0, 2), 16),
      g: parseInt(token.slice(2, 4), 16),
      b: parseInt(token.slice(4, 6), 16),
    };
  }
  const rgb = /^rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)/i.exec(value);
  if (rgb) {
    return {
      r: clamp(Number(rgb[1]), 0, 255),
      g: clamp(Number(rgb[2]), 0, 255),
      b: clamp(Number(rgb[3]), 0, 255),
    };
  }
  return fallback;
}

function readPalette(host: HTMLElement): { accent: Rgb; ink: Rgb } {
  const styles = getComputedStyle(host);
  return {
    accent: parseCssColor(styles.getPropertyValue("--accent"), {
      r: 255,
      g: 153,
      b: 117,
    }),
    ink: parseCssColor(styles.getPropertyValue("--ink"), {
      r: 250,
      g: 243,
      b: 229,
    }),
  };
}

function makeGlowSprite(
  core: Rgb,
  halo: Rgb,
  haloStop: number,
  sizePx = 48,
): HTMLCanvasElement {
  const sprite = document.createElement("canvas");
  sprite.width = sizePx;
  sprite.height = sizePx;
  const ctx = sprite.getContext("2d");
  if (!ctx) return sprite;

  const center = sizePx / 2;
  const grad = ctx.createRadialGradient(center, center, 0, center, center, center);
  grad.addColorStop(0, `rgba(${core.r}, ${core.g}, ${core.b}, 1)`);
  grad.addColorStop(
    haloStop,
    `rgba(${halo.r}, ${halo.g}, ${halo.b}, 0.42)`,
  );
  grad.addColorStop(1, `rgba(${halo.r}, ${halo.g}, ${halo.b}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, sizePx, sizePx);
  return sprite;
}

function buildSprites(host: HTMLElement): SpriteSet {
  const { accent, ink } = readPalette(host);
  return {
    moteAccent: makeGlowSprite(ink, accent, 0.38),
    moteInk: makeGlowSprite(ink, ink, 0.28),
    speck: makeGlowSprite(ink, accent, 0.16),
    accentCss: `rgb(${accent.r}, ${accent.g}, ${accent.b})`,
    inkCss: `rgb(${ink.r}, ${ink.g}, ${ink.b})`,
  };
}

function isLowPowerEnvironment(width: number): {
  compact: boolean;
  lowPower: boolean;
} {
  if (typeof window === "undefined") {
    return { compact: false, lowPower: false };
  }
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  const cores = nav.hardwareConcurrency ?? 8;
  const memory = nav.deviceMemory ?? 8;
  const saveData = nav.connection?.saveData ?? false;
  return {
    compact: coarse || width < 520,
    lowPower: cores <= 4 || memory <= 4 || saveData,
  };
}

function computeTargetCount(
  width: number,
  height: number,
  config: ParticleConfig,
  densityScale: number,
  isStaticArrangement: boolean,
): number {
  if (width < 80 || height < 72) return 0;
  const area = width * height;
  const scaled = config.count * (area / REFERENCE_AREA) * densityScale;
  const { compact, lowPower } = isLowPowerEnvironment(width);

  let maxCount = Math.min(config.count, 64);
  let adjusted = scaled;
  if (compact) {
    maxCount = Math.min(maxCount, 22);
    adjusted *= 0.65;
  }
  if (lowPower) {
    maxCount = Math.min(maxCount, 18);
    adjusted *= 0.55;
  }

  const minCount = area > 40000 ? Math.min(6, maxCount) : 2;
  const activeCount = clamp(Math.round(adjusted), minCount, maxCount);
  if (isStaticArrangement) {
    return clamp(Math.round(activeCount * 0.4), 3, 16);
  }
  return activeCount;
}

function measureQuietZones(
  host: HTMLElement,
  selectors: string,
): QuietRect[] {
  const hostRect = host.getBoundingClientRect();
  if (hostRect.width <= 0 || hostRect.height <= 0) return [];

  const rects: QuietRect[] = [];
  const elements = host.querySelectorAll(selectors);
  for (let i = 0; i < elements.length && rects.length < 48; i++) {
    const el = elements[i] as HTMLElement;
    if (el.closest("[data-ambient-particles]")) continue;
    // Skip descendants inside already-covered dense groups to avoid redundant checks.
    const parentGroup = el.parentElement?.closest(".wall, .metrics, .axes, table");
    if (parentGroup && parentGroup !== el && host.contains(parentGroup)) continue;

    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;

    const isControl = /^(INPUT|SELECT|TEXTAREA|BUTTON|LABEL|FORM|TABLE|PRE)$/i.test(
      el.tagName,
    ) || el.classList.contains("preview");

    rects.push({
      left: r.left - hostRect.left,
      top: r.top - hostRect.top,
      right: r.right - hostRect.left,
      bottom: r.bottom - hostRect.top,
      weight: isControl ? 0.28 : 0.42,
    });
  }
  return rects;
}

function computeQuietFactor(
  x: number,
  y: number,
  quietRects: QuietRect[],
): number {
  let factor = 1;
  const feather = 16;
  for (let i = 0; i < quietRects.length; i++) {
    const r = quietRects[i];
    if (
      x < r.left - feather ||
      x > r.right + feather ||
      y < r.top - feather ||
      y > r.bottom + feather
    ) {
      continue;
    }
    const dx = Math.max(0, r.left - x, x - r.right);
    const dy = Math.max(0, r.top - y, y - r.bottom);
    const dist = Math.hypot(dx, dy);
    if (dist <= 0) {
      factor = Math.min(factor, r.weight);
    } else if (dist < feather) {
      const t = dist / feather;
      const blended = r.weight + (1 - r.weight) * t;
      factor = Math.min(factor, blended);
    }
  }
  return factor;
}

function pickSeedPosition(
  width: number,
  height: number,
  yOverride: number | null,
  quietRects: QuietRect[],
  rand: () => number,
): { x: number; y: number } {
  let bestX = rand() * width;
  let bestY = yOverride ?? rand() * height;
  if (!quietRects.length) return { x: bestX, y: bestY };

  // Bias lightly toward calmer margins without fully starving the central canvas.
  let bestQuiet = computeQuietFactor(bestX, bestY, quietRects);
  if (bestQuiet < 0.5 && rand() < 0.72) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const cx = rand() * width;
      const cy = yOverride ?? rand() * height;
      const cq = computeQuietFactor(cx, cy, quietRects);
      if (cq > bestQuiet) {
        bestX = cx;
        bestY = cy;
        bestQuiet = cq;
      }
    }
  }
  return { x: bestX, y: bestY };
}

function pickKind(rand: () => number): SpriteKind {
  const roll = rand();
  if (roll < 0.38) return "moteAccent";
  if (roll < 0.68) return "moteInk";
  if (roll < 0.86) return "speck";
  return "fleck";
}

function spawnParticle(
  width: number,
  height: number,
  config: ParticleConfig,
  quietRects: QuietRect[],
  rand: () => number,
  aboveEdge = false,
): Particle {
  const depth = 0.35 + rand() * 0.65;
  const size = rangeValue(rand, config.size) * (0.75 + 0.35 * depth);
  const speed = rangeValue(rand, config.speed) * (0.65 + 0.45 * depth);
  const yStart = aboveEdge
    ? config.gravity >= 0
      ? -size * 2 - rand() * 18
      : height + size * 2 + rand() * 18
    : null;
  const pos = pickSeedPosition(width, height, yStart, quietRects, rand);
  const baseVx = config.wind * (0.65 + 0.55 * depth);
  const baseVy =
    (config.gravity >= 0 ? 1 : -1) * speed * 0.42 +
    config.gravity * (0.55 + 0.6 * depth);

  return {
    x: pos.x,
    y: pos.y,
    vx: baseVx,
    vy: baseVy,
    baseVx,
    baseVy,
    size,
    baseOpacity: rangeValue(rand, config.opacity),
    angle: rand() * Math.PI * 2,
    angularVelocity: rangeValue(rand, config.rotation),
    swayPhase: rand() * Math.PI * 2,
    swayFreq: 0.55 + rand() * 0.75,
    shimmerPhase: rand() * Math.PI * 2,
    shimmerFreq: 0.7 + rand() * 1.1,
    depth,
    kind: pickKind(rand),
    settled: false,
  };
}

function computeEdgeAlpha(
  x: number,
  y: number,
  width: number,
  height: number,
): number {
  const edgeX = Math.min(x, width - x);
  const edgeY = Math.min(y, height - y);
  const fadeX = clamp(edgeX / EDGE_FADE_PX, 0, 1);
  const fadeY = clamp(edgeY / EDGE_FADE_PX, 0, 1);
  return Math.min(fadeX, fadeY);
}

export interface AmbientSectionParticlesProps {
  config?: Partial<ParticleConfig>;
  variant?: ParticleVariant;
  paused?: boolean;
  seed?: number | string;
  densityScale?: number;
  quietSelectors?: string;
  hostRef?: RefObject<HTMLElement | null>;
  className?: string;
}

/**
 * Bounded, section-scoped 2D canvas particle layer.
 * Pauses off-screen, in hidden tabs, during calm/reduced-motion/modals,
 * scales density by container area, and cleans up all loops and observers on unmount.
 */
export function AmbientSectionParticles({
  config: configOverrides,
  variant = "hero",
  paused: localPaused = false,
  seed,
  densityScale = 1,
  quietSelectors = DEFAULT_QUIET_SELECTORS,
  hostRef,
  className = "",
}: AmbientSectionParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const atmosphere = useAtmosphere();
  const isPaused = localPaused || atmosphere.paused;

  const mergedConfig: ParticleConfig = useMemo(
    () => ({
      ...DEFAULT_PARTICLE_CONFIG,
      ...VARIANT_PRESETS[variant],
      ...configOverrides,
    }),
    [variant, configOverrides],
  );

  // Store dynamic props in refs updated after commit so the single lifecycle effect does not restart loops unnecessarily.
  const configRef = useRef(mergedConfig);
  const pausedRef = useRef(isPaused);
  const densityScaleRef = useRef(densityScale);
  const quietSelectorsRef = useRef(quietSelectors);

  const syncControlRef = useRef<(() => void) | null>(null);
  const refreshPaletteRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const host = hostRef?.current ?? canvas.parentElement;
    if (!host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let disposed = false;
    let rafId: number | null = null;
    let lastTime = performance.now();
    let width = 0;
    let height = 0;
    let dpr = 1;
    let isIntersecting = typeof IntersectionObserver === "undefined";
    let isDocVisible = !document.hidden;
    let isDetailsOpen =
      host.tagName === "DETAILS" ? (host as HTMLDetailsElement).open : true;

    const motionQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    let isReducedMotion = motionQuery?.matches ?? false;
    let isHostCalm = Boolean(host.closest(".calm"));

    const resolvedSeed =
      typeof seed === "number"
        ? seed
        : hashString(
            String(seed ?? host.className) + ":" + (host.tagName || "SECTION"),
          );
    const rand = createRng(resolvedSeed);
    let particles: Particle[] = [];
    let quietRects: QuietRect[] = [];
    let pileCols: number[] = [];
    let sprites = buildSprites(host);

    const pointer: PointerState = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      lastX: 0,
      lastY: 0,
      lastTime: 0,
      expiresAt: 0,
    };

    const resetPile = () => {
      const cols = Math.max(1, Math.ceil(width / SETTLE_BUCKET_PX));
      pileCols = new Array(cols).fill(0);
    };

    const isStaticState = () =>
      configRef.current.mode === "static" ||
      isReducedMotion ||
      isHostCalm ||
      pausedRef.current;

    const rebuildPool = (deterministic: boolean) => {
      const cfg = configRef.current;
      const target = computeTargetCount(
        width,
        height,
        cfg,
        densityScaleRef.current,
        deterministic,
      );
      if (target <= 0) {
        particles = [];
        return;
      }
      if (deterministic) {
        const detRand = createRng(resolvedSeed ^ Math.round(width * 31 + height));
        particles = Array.from({ length: target }, () =>
          spawnParticle(width, height, cfg, quietRects, detRand, false),
        );
        return;
      }
      if (particles.length > target) {
        particles.length = target;
      } else {
        while (particles.length < target) {
          particles.push(
            spawnParticle(width, height, cfg, quietRects, rand, false),
          );
        }
      }
    };

    const renderFrame = (isCalmStatic: boolean) => {
      if (width <= 0 || height <= 0) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (!isDetailsOpen || particles.length === 0) return;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const shimmer = isCalmStatic
          ? 0.88
          : 0.78 + 0.22 * Math.sin(p.shimmerPhase);
        const edge = p.settled
          ? 1
          : computeEdgeAlpha(p.x, p.y, width, height);
        const quiet = computeQuietFactor(p.x, p.y, quietRects);
        const alpha = clamp(
          p.baseOpacity * shimmer * edge * quiet * (isCalmStatic ? 0.72 : 1),
          0,
          0.72,
        );
        if (alpha <= 0.01) continue;

        ctx.globalAlpha = alpha;
        if (p.kind === "fleck") {
          const turnScale = isCalmStatic
            ? 0.65
            : 0.35 + 0.65 * Math.abs(Math.cos(p.shimmerPhase * 0.7));
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.scale(1, 0.42 * turnScale + 0.14);
          ctx.fillStyle = p.depth > 0.65 ? sprites.inkCss : sprites.accentCss;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.75, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          const sprite =
            p.kind === "moteAccent"
              ? sprites.moteAccent
              : p.kind === "moteInk"
                ? sprites.moteInk
                : sprites.speck;
          const radius =
            p.kind === "speck" ? p.size * 1.15 : p.size * 2.15;
          ctx.drawImage(
            sprite,
            p.x - radius,
            p.y - radius,
            radius * 2,
            radius * 2,
          );
        }
      }
      ctx.globalAlpha = 1;
    };

    const stepSimulation = (dt: number, now: number) => {
      const cfg = configRef.current;
      const pointerRadius = cfg.pointerRadius;
      const pointerActive =
        pointer.active &&
        (pointer.expiresAt === 0 || now <= pointer.expiresAt);
      if (pointer.expiresAt !== 0 && now > pointer.expiresAt) {
        pointer.active = false;
      }

      const maxPileHeight = Math.min(26, height * 0.12);
      const drag = Math.min(1, 2.6 * dt);
      let anyUnsettled = false;

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (p.settled) {
          if (pointerActive) {
            const dx = p.x - pointer.x;
            const dy = p.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist < pointerRadius * 0.75) {
              p.settled = false;
              p.vx = (dx / Math.max(1, dist)) * 18;
              p.vy = -14;
              anyUnsettled = true;
            }
          }
          continue;
        }

        anyUnsettled = true;
        p.vx += (p.baseVx - p.vx) * drag;
        p.vy += (p.baseVy - p.vy) * drag;

        if (pointerActive) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.5 && dist < pointerRadius) {
            const falloff = Math.pow(1 - dist / pointerRadius, 2);
            const push = 92 * falloff * dt;
            p.vx = clamp(
              p.vx + (dx / dist) * push + pointer.vx * 0.03 * falloff,
              -85,
              85,
            );
            p.vy = clamp(
              p.vy + (dy / dist) * push + pointer.vy * 0.03 * falloff,
              -85,
              85,
            );
          }
        }

        p.swayPhase += p.swayFreq * dt;
        p.shimmerPhase += p.shimmerFreq * dt;
        p.angle += p.angularVelocity * dt;

        const swayVx = Math.cos(p.swayPhase) * cfg.sway * 0.55;
        p.x += (p.vx + swayVx) * dt;
        p.y += p.vy * dt;

        const margin = p.size * 2.5 + 8;

        if (cfg.mode === "settle") {
          const col = clamp(
            Math.floor(p.x / SETTLE_BUCKET_PX),
            0,
            Math.max(0, pileCols.length - 1),
          );
          const floorY = height - p.size * 0.5 - (pileCols[col] ?? 0);
          if (p.y >= floorY) {
            p.y = floorY;
            p.x = clamp(p.x, p.size, Math.max(p.size, width - p.size));
            p.vx = 0;
            p.vy = 0;
            p.angularVelocity = 0;
            p.settled = true;
            const added = p.size * 0.5;
            if ((pileCols[col] ?? 0) < maxPileHeight) {
              pileCols[col] = Math.min(maxPileHeight, (pileCols[col] ?? 0) + added);
            } else {
              // Spread gently to neighboring columns when pile reaches height cap.
              if (col > 0) {
                pileCols[col - 1] = Math.min(
                  maxPileHeight,
                  pileCols[col - 1] + added * 0.5,
                );
              }
              if (col + 1 < pileCols.length) {
                pileCols[col + 1] = Math.min(
                  maxPileHeight,
                  pileCols[col + 1] + added * 0.5,
                );
              }
            }
          } else if (p.x < -margin) {
            p.x = width + margin * 0.5;
          } else if (p.x > width + margin) {
            p.x = -margin * 0.5;
          }
          continue;
        }

        const outVertical =
          (cfg.gravity >= 0 && p.y > height + margin) ||
          (cfg.gravity < 0 && p.y < -margin);
        const outHorizontal = p.x < -margin || p.x > width + margin;

        if (cfg.mode === "exit") {
          if (outVertical || outHorizontal) {
            particles.splice(i, 1);
          }
          continue;
        }

        // recycle mode
        if (outVertical) {
          const next = spawnParticle(
            width,
            height,
            cfg,
            quietRects,
            rand,
            true,
          );
          particles[i] = next;
        } else if (p.x < -margin) {
          p.x = width + margin * 0.5;
        } else if (p.x > width + margin) {
          p.x = -margin * 0.5;
        }
      }

      if (cfg.mode === "exit" && particles.length === 0) {
        cancelFrame();
      } else if (cfg.mode === "settle" && !anyUnsettled && !pointerActive) {
        cancelFrame();
      }
    };

    const cancelFrame = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const tick = (now: number) => {
      rafId = null;
      if (disposed) return;

      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = clamp(rawDt, 0, MAX_DT_SECONDS);

      stepSimulation(dt, now);
      renderFrame(false);

      if (shouldAnimate()) {
        scheduleFrame();
      }
    };

    const scheduleFrame = () => {
      if (rafId !== null || disposed) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const shouldAnimate = () =>
      !disposed &&
      isIntersecting &&
      isDocVisible &&
      isDetailsOpen &&
      !isReducedMotion &&
      !isHostCalm &&
      !pausedRef.current &&
      configRef.current.mode !== "static" &&
      particles.length > 0 &&
      width > 0 &&
      height > 0;

    const syncLoop = () => {
      if (disposed) return;
      isHostCalm = Boolean(host.closest(".calm"));

      if (!isDetailsOpen || width <= 0 || height <= 0) {
        cancelFrame();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        canvas.dataset.ambientState = "collapsed";
        return;
      }

      if (isStaticState()) {
        cancelFrame();
        canvas.dataset.ambientState =
          configRef.current.mode === "static"
            ? "static-mode"
            : isReducedMotion
              ? "static-reduced"
              : isHostCalm
                ? "static-calm"
                : pausedRef.current
                  ? "static-paused"
                  : "static";
        if (isReducedMotion || isHostCalm || configRef.current.mode === "static") {
          rebuildPool(true);
          renderFrame(true);
        } else {
          // Freeze current simulation state while a modal or background task is open.
          renderFrame(false);
        }
        return;
      }

      if (particles.length === 0 && configRef.current.mode !== "exit") {
        rebuildPool(false);
      }

      if (shouldAnimate()) {
        canvas.dataset.ambientState = "running";
        scheduleFrame();
      } else {
        canvas.dataset.ambientState = !isIntersecting ? "offscreen" : "paused";
        cancelFrame();
      }
    };

    const measureAndResize = () => {
      if (disposed) return;
      const prevW = width;
      const prevH = height;
      const rect = host.getBoundingClientRect();
      const nextW = Math.max(0, Math.round(rect.width));
      const nextH = Math.max(0, Math.round(rect.height));
      const nextDpr = Math.min(
        window.devicePixelRatio || 1,
        configRef.current.maxDpr,
      );

      width = nextW;
      height = nextH;
      dpr = nextDpr;

      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));

      quietRects = isDetailsOpen
        ? measureQuietZones(host, quietSelectorsRef.current)
        : [];

      if (width <= 0 || height <= 0 || !isDetailsOpen) {
        particles = [];
        syncLoop();
        return;
      }

      if (prevW > 0 && prevH > 0 && particles.length > 0) {
        const sx = width / prevW;
        const sy = height / prevH;
        for (let i = 0; i < particles.length; i++) {
          particles[i].x = clamp(particles[i].x * sx, 0, width);
          particles[i].y = clamp(particles[i].y * sy, 0, height);
          particles[i].settled = false;
        }
      }
      resetPile();
      rebuildPool(isStaticState());
      syncLoop();
      if (shouldAnimate()) {
        renderFrame(false);
      }
    };

    syncControlRef.current = () => {
      if (disposed) return;
      if (!isStaticState() && particles.length === 0 && configRef.current.mode !== "exit") {
        rebuildPool(false);
      } else if (isStaticState() && (isReducedMotion || isHostCalm || configRef.current.mode === "static")) {
        rebuildPool(true);
      }
      syncLoop();
    };

    refreshPaletteRef.current = () => {
      if (disposed) return;
      sprites = buildSprites(host);
      if (isStaticState()) {
        renderFrame(isReducedMotion || isHostCalm || configRef.current.mode === "static");
      }
    };

    const updatePointer = (event: PointerEvent, temporary: boolean) => {
      const rect = host.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const now = performance.now();
      const elapsed = Math.max(0.008, (now - pointer.lastTime) / 1000);
      if (pointer.active) {
        pointer.vx = clamp((x - pointer.lastX) / elapsed, -240, 240);
        pointer.vy = clamp((y - pointer.lastY) / elapsed, -240, 240);
      } else {
        pointer.vx = 0;
        pointer.vy = 0;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.lastX = x;
      pointer.lastY = y;
      pointer.lastTime = now;
      pointer.active = true;
      pointer.expiresAt = temporary ? now + 300 : 0;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        updatePointer(event, true);
      } else {
        updatePointer(event, false);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      updatePointer(event, event.pointerType === "touch");
    };
    const onPointerLeave = () => {
      pointer.active = false;
      pointer.vx = 0;
      pointer.vy = 0;
    };

    const onVisibilityChange = () => {
      isDocVisible = !document.hidden;
      syncLoop();
    };

    const onMotionChange = (event: MediaQueryListEvent) => {
      isReducedMotion = event.matches;
      rebuildPool(isStaticState());
      syncLoop();
    };

    const onDetailsToggle = () => {
      if (host.tagName !== "DETAILS") return;
      isDetailsOpen = (host as HTMLDetailsElement).open;
      if (isDetailsOpen) {
        // Measure after details layout expands.
        requestAnimationFrame(() => {
          if (!disposed) measureAndResize();
        });
      } else {
        syncLoop();
      }
    };

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => measureAndResize());
      resizeObserver.observe(host);
    }

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (let i = 0; i < entries.length; i++) {
            isIntersecting = entries[i].isIntersecting;
          }
          syncLoop();
        },
        { threshold: 0.01 },
      );
      intersectionObserver.observe(host);
    }

    let mutationObserver: MutationObserver | null = null;
    const themeRoot = host.closest("[data-skin]") ?? host;
    if (typeof MutationObserver !== "undefined") {
      mutationObserver = new MutationObserver(() => {
        sprites = buildSprites(host);
        isHostCalm = Boolean(host.closest(".calm"));
        syncLoop();
      });
      mutationObserver.observe(themeRoot, {
        attributes: true,
        attributeFilter: ["data-skin", "class"],
      });
    }

    let dprQuery: MediaQueryList | null = null;
    const onDprChange = () => {
      watchDpr();
      measureAndResize();
    };
    const watchDpr = () => {
      dprQuery?.removeEventListener?.("change", onDprChange);
      if (typeof window.matchMedia !== "function") return;
      dprQuery = window.matchMedia(
        `(resolution: ${window.devicePixelRatio || 1}dppx)`,
      );
      dprQuery.addEventListener?.("change", onDprChange);
    };
    watchDpr();

    host.addEventListener("pointermove", onPointerMove, { passive: true });
    host.addEventListener("pointerdown", onPointerDown, { passive: true });
    host.addEventListener("pointerleave", onPointerLeave);
    host.addEventListener("pointercancel", onPointerLeave);
    if (host.tagName === "DETAILS") {
      host.addEventListener("toggle", onDetailsToggle);
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    motionQuery?.addEventListener?.("change", onMotionChange);

    measureAndResize();

    return () => {
      disposed = true;
      cancelFrame();
      syncControlRef.current = null;
      refreshPaletteRef.current = null;
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      mutationObserver?.disconnect();
      dprQuery?.removeEventListener?.("change", onDprChange);
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerdown", onPointerDown);
      host.removeEventListener("pointerleave", onPointerLeave);
      host.removeEventListener("pointercancel", onPointerLeave);
      if (host.tagName === "DETAILS") {
        host.removeEventListener("toggle", onDetailsToggle);
      }
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery?.removeEventListener?.("change", onMotionChange);
      particles = [];
      quietRects = [];
      pileCols = [];
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [hostRef, seed]);

  useEffect(() => {
    configRef.current = mergedConfig;
    pausedRef.current = isPaused;
    densityScaleRef.current = densityScale;
    quietSelectorsRef.current = quietSelectors;
    syncControlRef.current?.();
  }, [isPaused, mergedConfig, densityScale, quietSelectors]);

  useEffect(() => {
    refreshPaletteRef.current?.();
  }, [atmosphere.skin]);

  return (
    <canvas
      ref={canvasRef}
      data-ambient-particles="true"
      aria-hidden="true"
      role="presentation"
      tabIndex={-1}
      className={className}
    />
  );
}

/** Backwards-compatible alias mapping legacy Particles props onto AmbientSectionParticles. */
export function Particles({
  className = "",
  quantity,
  size,
  vx,
  vy,
}: {
  className?: string;
  quantity?: number;
  staticity?: number;
  ease?: number;
  size?: number;
  refresh?: boolean;
  color?: string;
  vx?: number;
  vy?: number;
}) {
  const config = useMemo<Partial<ParticleConfig>>(
    () => ({
      ...(quantity !== undefined ? { count: quantity } : {}),
      ...(size !== undefined ? { size: [Math.max(1.5, size), Math.max(3, size * 2.5)] } : {}),
      ...(vx !== undefined ? { wind: vx * 20 } : {}),
      ...(vy !== undefined ? { gravity: vy * 20 } : {}),
    }),
    [quantity, size, vx, vy],
  );
  return <AmbientSectionParticles className={className} config={config} />;
}

export default AmbientSectionParticles;
