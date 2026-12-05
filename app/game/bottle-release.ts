type Point = [x: number, y: number];

export const throwAt = .65;
export const heldBottleSize = 66;

const rest: Point = [157, 233];

function transition(progress: number, from: number, to: number) {
  const t = Math.max(0, Math.min(1, (progress - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

export function bottleInHand(grip: Point): Point {
  return [grip[0] + 10, grip[1] + 2];
}

function drawOpenBottle(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(-7, -25);
  ctx.lineTo(-7, -17);
  ctx.bezierCurveTo(-8, -12, -19, -13, -19, -2);
  ctx.lineTo(-18, 22);
  ctx.quadraticCurveTo(-17, 29, -8, 30);
  ctx.lineTo(9, 30);
  ctx.quadraticCurveTo(18, 29, 19, 21);
  ctx.lineTo(19, -2);
  ctx.bezierCurveTo(19, -13, 8, -13, 7, -17);
  ctx.lineTo(7, -25);
  ctx.closePath();
  const glass = ctx.createLinearGradient(-19, 0, 19, 0);
  glass.addColorStop(0, "#74a689");
  glass.addColorStop(.4, "#e2efc1bd");
  glass.addColorStop(1, "#72a787eb");
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = "#527762";
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -25, 9, 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#608171";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-13, 4);
  ctx.quadraticCurveTo(-14, 12, -12, 18);
  ctx.strokeStyle = "#fff7dcbd";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.stroke();
}

export function drawHeldRelease(ctx: CanvasRenderingContext2D, art: HTMLImageElement, grip: Point, progress: number) {
  if (progress >= throwAt) return;
  const inserting = transition(progress, .15, .43);
  const sealing = transition(progress, .39, .50);
  const holding = transition(progress, .49, .56);
  const [heldX, heldY] = bottleInHand(grip);
  const x = rest[0] + (heldX - rest[0]) * holding;
  const y = rest[1] + (heldY - rest[1]) * holding;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(holding * .26);
  if (sealing === 1 && art.complete && art.naturalWidth) {
    ctx.drawImage(art, -heldBottleSize * .46, -heldBottleSize / 2, heldBottleSize * .92, heldBottleSize);
  } else {
    drawOpenBottle(ctx);
    if (sealing > 0) {
      ctx.beginPath();
      ctx.roundRect(-7, -43 + sealing * 13, 14, 9, 2);
      ctx.fillStyle = "#cf9b67";
      ctx.strokeStyle = "#906043";
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();

  if (progress >= .46) return;
  const paperX = grip[0] + 9 + (x - grip[0] - 9) * inserting;
  const paperY = grip[1] - 18 + (y - grip[1] + 15) * inserting;
  ctx.save();
  ctx.translate(paperX, paperY);
  ctx.rotate(-.24 + inserting * .31);
  ctx.scale(1 - inserting * .66, 1 - inserting * .18);
  ctx.globalAlpha = 1 - transition(progress, .38, .46);
  ctx.beginPath();
  ctx.roundRect(-17, -20, 34, 40, 3);
  ctx.fillStyle = "#fff5d2";
  ctx.fill();
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = "#ab745c";
  ctx.stroke();
  ctx.beginPath();
  for (const [lineY, length] of [[-9, 18], [-2, 19], [5, 13]]) {
    ctx.moveTo(-9, lineY);
    ctx.lineTo(-9 + length, lineY);
  }
  ctx.strokeStyle = "#b28470";
  ctx.lineWidth = 1.65;
  ctx.stroke();
  ctx.restore();
}
