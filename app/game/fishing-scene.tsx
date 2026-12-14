"use client";

import { useEffect, useRef } from "react";
import type { Gender } from "../letters";
import { heldBottleSize, throwAt } from "./bottle-release";
import { drawCharacter } from "./fishing-character";

export type SceneMotion = { start: number; duration: number } & (
  { kind: "cast"; spot: number; reel: { start: number; duration: number; caught: boolean } | null } | { kind: "release" }
);
type Point = { x: number; y: number };
type Surface = { width: number; height: number; ratio: number };

export const bottleSpots = [
  { x: .06, y: .71, size: 30, angle: -.34 },
  { x: .14, y: .86, size: 46, angle: .40 },
  { x: .18, y: .60, size: 24, angle: -.28 },
  { x: .23, y: .76, size: 38, angle: .38 },
  { x: .30, y: .90, size: 55, angle: -.41 },
  { x: .39, y: .81, size: 39, angle: .31 },
  { x: .45, y: .93, size: 61, angle: -.37 },
  { x: .56, y: .84, size: 37, angle: .30 },
  { x: .63, y: .92, size: 54, angle: -.37 },
  { x: .69, y: .71, size: 32, angle: .32 },
  { x: .76, y: .86, size: 48, angle: .38 },
  { x: .79, y: .59, size: 24, angle: -.41 },
  { x: .85, y: .69, size: 37, angle: -.30 },
  { x: .89, y: .92, size: 59, angle: .35 },
  { x: .94, y: .66, size: 29, angle: -.44 },
];

const releasedSpots = [
  { x: .87, y: .765 },
  { x: .77, y: .725 },
  { x: .935, y: .81 },
];
export const releaseSplash = .84;
const splashAt = releaseSplash;

// The cast pauses at castHold until the letter arrives, then the reel plays the rest.
export const castHold = .62;
export const castWhip = .20;
export const castSplash = .43;
const reelStart = .64;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));
const mix = (a: number, b: number, amount: number) => a + (b - a) * amount;
const ease = (p: number) => p * p * (3 - 2 * p);
const phase = (progress: number, start: number, end: number) => clamp((progress - start) / (end - start), 0, 1);

function motionProgress(motion: SceneMotion, now: number) {
  const progress = clamp((now - motion.start) / motion.duration, 0, 1);
  if (motion.kind === "release") return progress;
  const { reel } = motion;
  return reel ? mix(castHold, 1, clamp((now - reel.start) / reel.duration, 0, 1)) : progress * castHold;
}

function loadArt(file: string) {
  const art = new Image();
  art.src = `/art/${file}.webp`;
  return art;
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, alpha: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius / 5, 0, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(244, 248, 210, ${alpha})`;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawWater(ctx: CanvasRenderingContext2D, width: number, height: number, boat: Point, scale: number, time: number) {
  ctx.save();
  ctx.translate(boat.x, boat.y + 25 * scale);
  ctx.scale(292 * scale, 20 * scale);
  const shadow = ctx.createRadialGradient(0, 0, .10, 0, 0, 1);
  shadow.addColorStop(0, "#2f674b9e");
  shadow.addColorStop(1, "#2f674b00");
  ctx.fillStyle = shadow;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  for (let i = 0; i < 17; i++) {
    const depth = ((i * 7) % 17) / 17;
    const x = width * ((i * .382 + .23) % 1) + Math.sin(time * .43 + i) * 12;
    const y = height * (.55 + depth * .42) + Math.sin(time * .65 + i * 3) * 3;
    ring(ctx, x, y, 8 + depth * 31, .11 + (Math.sin(time * .85 + i) + 1) * .095);
  }
  for (let i = 0; i < 3; i++) {
    const ripple = (time * .26 + i / 3) % 1;
    const length = (211 + ripple * 115) * scale;
    ctx.beginPath();
    ctx.moveTo(boat.x - length, boat.y + (8 + ripple * 32) * scale);
    ctx.bezierCurveTo(
      boat.x - length * .45, boat.y + (27 + ripple * 39) * scale,
      boat.x + length * .47, boat.y + (25 + ripple * 31) * scale,
      boat.x + length, boat.y + (7 + ripple * 30) * scale,
    );
    ctx.strokeStyle = `rgba(243, 244, 213, ${(1 - ripple) * .47})`;
    ctx.lineWidth = 1.35;
    ctx.stroke();
  }
}

function drawBottle(ctx: CanvasRenderingContext2D, art: HTMLImageElement, point: Point, size: number, angle: number, floating: boolean) {
  if (!art.complete || !art.naturalWidth) return;
  if (floating) ring(ctx, point.x, point.y + size * .25, size * .55, .39);
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(angle);
  ctx.globalAlpha = floating ? .91 : 1;
  ctx.drawImage(art, -size * .46, -size * .50, size * .92, size);
  ctx.restore();
}

function releasedBottle(surface: Surface, time: number, slot: number) {
  const point = releasedSpots[slot];
  return {
    x: surface.width * point.x + Math.sin(time * .9 + slot) * 5,
    y: surface.height * point.y + Math.sin(time * 2 + slot) * 2.5,
  };
}

function drawBottleRelease(
  ctx: CanvasRenderingContext2D,
  art: HTMLImageElement,
  launch: Point,
  target: Point,
  scale: number,
  size: number,
  lift: number,
  progress: number,
  angle: number,
) {
  if (progress < throwAt) return;
  if (progress < splashAt) {
    const flight = phase(progress, throwAt, splashAt);
    const point = {
      x: mix(launch.x, target.x, flight),
      y: mix(launch.y, target.y, flight) - Math.sin(flight * Math.PI) * lift,
    };
    drawBottle(ctx, art, point, mix(heldBottleSize * .74 * scale, size, flight), .26 + flight * (Math.PI * 2 + angle - .26), false);
    return;
  }

  const impact = phase(progress, splashAt, 1);
  const fade = 1 - impact;
  const bob = Math.sin(impact * Math.PI * 2) * fade * 9 * scale;
  drawBottle(ctx, art, { x: target.x, y: target.y + bob }, size, angle + fade * Math.sin(impact * Math.PI * 3) * .5, true);
  for (let i = 0; i < 2; i++) {
    ring(ctx, target.x, target.y + size * .23, (6 + impact * 32 + i * 8) * scale, fade * (.65 - i * .16));
  }
  ctx.fillStyle = `rgba(248, 251, 223, ${fade * .82})`;
  for (let i = 0; i < 5; i++) {
    const x = target.x + (i - 2) * (4 + impact * 11) * scale;
    const y = target.y + 6 * scale - Math.sin(impact * Math.PI) * (24 - Math.abs(i - 2) * 5) * scale;
    ctx.beginPath();
    ctx.ellipse(x, y, (1 + fade) * scale, (1.5 + fade * 2) * scale, (i - 2) * .25, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoat(ctx: CanvasRenderingContext2D, sprite: HTMLImageElement, front: boolean) {
  if (!sprite.complete || !sprite.naturalWidth) return;
  ctx.save();
  ctx.translate(-325, -152);
  ctx.scale(650 / 790, 650 / 790);
  if (front) {
    // Trace the near gunwale so the hull covers the character's feet and seat.
    ctx.beginPath();
    ctx.moveTo(-6, 79);
    ctx.bezierCurveTo(82, 121, 242, 116, 399, 111);
    ctx.bezierCurveTo(558, 107, 728, 100, 758, 37);
    ctx.lineTo(800, -3);
    ctx.lineTo(800, 228);
    ctx.lineTo(-6, 228);
    ctx.closePath();
    ctx.clip();
  }
  ctx.drawImage(sprite, 0, 0, 790, 218);
  ctx.restore();
}

function floatPosition(base: Point, target: Point, tip: Point, progress: number, lift: number): Point {
  if (progress < castWhip) return base;
  if (progress < castSplash) {
    const arc = phase(progress, castWhip, castSplash);
    return { x: mix(base.x, target.x, arc), y: mix(base.y, target.y, arc) - Math.sin(arc * Math.PI) * lift * .70 };
  }
  if (progress < reelStart) return target;
  const pull = ease(phase(progress, reelStart, .94));
  return { x: mix(target.x, tip.x + 14, pull), y: mix(target.y, tip.y + lift * .43, pull) };
}

function drawLine(ctx: CanvasRenderingContext2D, tip: Point, float: Point, progress: number) {
  const loose = progress >= reelStart ? 7 : 23;
  const middleX = mix(tip.x, float.x, .69);
  const middleY = mix(tip.y, float.y, .55) - loose;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(middleX, middleY, float.x, float.y);
  ctx.strokeStyle = "#584b40a8";
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.strokeStyle = "#fff4cb9e";
  ctx.lineWidth = .8;
  ctx.stroke();
}

function drawFloat(ctx: CanvasRenderingContext2D, point: Point, time: number, scale: number) {
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(Math.sin(time * 2.5) * .18);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.ellipse(0, 3, 9, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#f9e6cc";
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#c37486";
  ctx.fillRect(-10, -9, 20, 12);
  ctx.restore();
  ctx.strokeStyle = "#845b4c";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  surface: Surface,
  art: { boat: HTMLImageElement; character: HTMLImageElement; bottle: HTMLImageElement },
  gender: Gender,
  time: number,
  progress: number,
  motion: SceneMotion | null,
  bottleCount: number,
  releasedCount: number,
) {
  const { width, height, ratio } = surface;
  const spot = motion?.kind === "cast" ? motion.spot : undefined;
  const hooked = motion?.kind === "cast" && motion.reel?.caught === true && progress >= reelStart;
  const releasing = motion?.kind === "release";
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const scale = Math.min(width / 840, height / 575, 1.20);
  const pitch = Math.sin(time * 1.48) * .022 + Math.sin(Math.PI * progress) * .016;
  const boat = { x: width * .45 + Math.sin(time * 1.1) * 4 * scale, y: height * .675 + Math.sin(time * 1.48) * 5.8 * scale };
  const bottleScale = clamp(width / 820, .62, 1.12);
  const bottles = bottleSpots.map((item, index) => ({
    ...item,
    point: {
      x: item.x * width + Math.sin(time * .75 + index) * (4 + item.y * 3),
      y: item.y * height + Math.sin(time * 1.67 + index * 1.22) * (1.7 + item.y * 2),
    },
    angle: item.angle + Math.sin(time * 1.35 + index) * .10,
  }));
  const visibleBottles = bottles.slice(0, bottleCount);
  const chosen = spot === undefined ? null : bottles[spot];
  const leftward = chosen ? clamp((boat.x - chosen.point.x + 55 * scale) / (290 * scale), 0, 1) : 0;
  drawWater(ctx, width, height, boat, scale, time);

  visibleBottles.forEach((item, index) => {
    if (item.y < .78 && !(index === spot && hooked)) {
      drawBottle(ctx, art.bottle, item.point, item.size * bottleScale, item.angle, true);
    }
  });
  ctx.save();
  ctx.translate(boat.x, boat.y);
  ctx.rotate(pitch);
  ctx.scale(scale, scale);
  drawBoat(ctx, art.boat, false);
  const tip = drawCharacter(ctx, art.character, gender, {
    time, progress, direction: leftward, ratio, release: releasing, bottle: art.bottle,
  });
  drawBoat(ctx, art.boat, true);
  ctx.restore();
  visibleBottles.forEach((item, index) => {
    if (item.y >= .78 && !(index === spot && hooked)) {
      drawBottle(ctx, art.bottle, item.point, item.size * bottleScale, item.angle, true);
    }
  });
  const releaseSlot = releasedCount % releasedSpots.length;
  const releaseSize = 49 * bottleScale;
  for (let slot = 0; slot < Math.min(releasedCount, releasedSpots.length); slot++) {
    if (releasing && slot === releaseSlot && progress >= splashAt) continue;
    const angle = .12 + Math.sin(time * 1.5 + slot) * .1;
    drawBottle(ctx, art.bottle, releasedBottle(surface, time, slot), releaseSize, angle, true);
  }
  if (releasing) {
    drawBottleRelease(ctx, art.bottle, tip, releasedBottle(surface, time, releaseSlot), scale, releaseSize,
      Math.min(height * .23, width * .28), progress, .12 + Math.sin(time * 1.5 + releaseSlot) * .1);
    return;
  }

  const idle = { x: Math.min(boat.x + 270 * scale, width - 17), y: boat.y + Math.sin(time * 3.1) * 3 };
  const cork = chosen ? {
    x: chosen.point.x + Math.sin(chosen.angle) * chosen.size * bottleScale * .42,
    y: chosen.point.y - Math.cos(chosen.angle) * chosen.size * bottleScale * .42,
  } : idle;
  const float = chosen ? floatPosition(idle, cork, tip, progress, 114 * scale) : idle;
  drawLine(ctx, tip, float, progress);
  if (chosen && hooked) {
    const tilt = chosen.angle * (1 - phase(progress, reelStart, .90)) + Math.sin(time * 7) * .17;
    const size = (chosen.size + 6 * phase(progress, reelStart, .94)) * bottleScale;
    drawBottle(ctx, art.bottle, {
      x: float.x - Math.sin(tilt) * size * .42,
      y: float.y + Math.cos(tilt) * size * .42,
    }, size, tilt, false);
  } else {
    drawFloat(ctx, float, time, clamp(scale, .63, 1));
  }
  if (chosen) {
    for (const splash of [castSplash, reelStart]) {
      if (progress >= splash && progress <= splash + .18) {
        const spread = phase(progress, splash, splash + .18);
        ring(ctx, chosen.point.x, chosen.point.y + 3, (10 + spread * 35) * bottleScale, (1 - spread) * .7);
      }
    }
  }
}

export default function FishingScene({ gender, motion, bottleCount, releasedCount }: {
  gender: Gender;
  motion: SceneMotion | null;
  bottleCount: number;
  releasedCount: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useRef({ motion, bottleCount, releasedCount });
  const redraw = useRef<(() => void) | null>(null);

  useEffect(() => {
    active.current = { motion, bottleCount, releasedCount };
    redraw.current?.();
  }, [motion, bottleCount, releasedCount]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const ctx = context;
    const art = { boat: loadArt("rowboat"), character: loadArt(`character-${gender}-rig`), bottle: loadArt("bottle") };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const viewport: Surface = { width: 0, height: 0, ratio: 1 };
    const start = performance.now();
    let animation = 0;

    function draw(now: number) {
      if (!viewport.width || !viewport.height) return;
      const { motion, bottleCount, releasedCount } = active.current;
      const current = reduced.matches ? null : motion;
      const progress = current ? motionProgress(current, now) : 0;
      drawFrame(ctx, viewport, art, gender, reduced.matches ? 0 : (now - start) / 1000, progress, current, bottleCount, releasedCount);
    }

    function tick(now: number) {
      draw(now);
      animation = window.requestAnimationFrame(tick);
    }

    function updateAnimation() {
      window.cancelAnimationFrame(animation);
      if (reduced.matches) draw(performance.now());
      else animation = window.requestAnimationFrame(tick);
    }

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      Object.assign(viewport, { width, height, ratio });
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      draw(performance.now());
    });
    observer.observe(element);
    for (const asset of Object.values(art)) asset.onload = () => draw(performance.now());
    reduced.addEventListener("change", updateAnimation);
    redraw.current = () => { if (reduced.matches) draw(performance.now()); };
    updateAnimation();
    return () => {
      window.cancelAnimationFrame(animation);
      observer.disconnect();
      reduced.removeEventListener("change", updateAnimation);
      redraw.current = null;
      for (const asset of Object.values(art)) asset.onload = null;
    };
  }, [gender]);

  return <canvas ref={canvas} className="fishing-canvas" role="img" aria-label="Nhân vật ngồi câu chai thư trên thuyền" />;
}
