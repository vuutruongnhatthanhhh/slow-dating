import type { Gender } from "../letters";
import { bottleInHand, drawHeldRelease, throwAt } from "./bottle-release";

type Point = [x: number, y: number];
type Pose = {
  wrist: Point;
  angle: number;
  lean: number;
  head: number;
};

const rig: Record<Gender, {
  width: number;
  neck: Point;
  shoulder: Point;
  eyes: Point[];
  sleeve: string;
  stripe: string;
  skin: string;
}> = {
  female: {
    width: 200, neck: [72, 132], shoulder: [48, 159], eyes: [[82, 75], [101, 65]],
    sleeve: "#e8c4a2", stripe: "#b66d79", skin: "#eaba8e",
  },
  male: {
    width: 214, neck: [70, 126], shoulder: [53, 160], eyes: [[86, 67], [111, 56]],
    sleeve: "#e8d2a9", stripe: "#82906b", skin: "#e7b78a",
  },
};

// Time, wrist x/y, rod angle, torso lean and head tilt for each fishing pose.
const fishingPoses = [
  [0, 125, 213, -.78, 0, 0],
  [.17, 117, 145, -1.49, -.11, -.06],
  [.32, 168, 176, -.42, .10, .08],
  [.50, 145, 202, -.43, .045, .09],
  [.61, 144, 199, -.54, .055, .10],
  [.78, 120, 137, -1.10, -.09, -.05],
  [.91, 130, 158, -.98, -.06, .04],
  [1, 125, 213, -.78, 0, 0],
];

const releasePoses = [
  [0, 125, 213, -.78, 0, 0],
  [.14, 131, 158, -.34, .02, .12],
  [.27, 158, 179, -.12, .08, .19],
  [.43, 151, 203, -.10, .075, .15],
  [.51, 148, 202, -.36, .045, .08],
  [.58, 115, 141, -.65, -.10, -.055],
  [throwAt, 164, 151, -.26, .12, -.06],
  [.78, 156, 189, .14, .14, .07],
  [1, 125, 213, -.78, 0, 0],
];

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));
const mix = (a: number, b: number, amount: number) => a + (b - a) * amount;
const smooth = (t: number) => t * t * (3 - 2 * t);

function samplePose(poses: number[][], time: number, progress: number, direction: number): Pose {
  const end = poses.findIndex(([key]) => key > progress);
  const next = end === -1 ? poses.length - 1 : end;
  const [start, x, y, angle, lean, head] = poses[next - 1];
  const [finish, endX, endY, endAngle, endLean, endHead] = poses[next];
  const step = smooth(clamp((progress - start) / (finish - start), 0, 1));
  const aim = Math.sin(Math.PI * progress) ** 2;
  const breath = Math.sin(time * 2);
  return {
    wrist: [mix(x, endX, step), mix(y, endY, step) + breath * 2],
    angle: mix(angle, endAngle, step) - direction * aim * 1.25 + breath * .024,
    lean: mix(lean, endLean, step) + breath * .012,
    head: mix(head, endHead, step) + Math.sin(time * 1.23) * .033,
  };
}

function drawSleeve(ctx: CanvasRenderingContext2D, from: Point, to: Point, width: number, color: string, stripe: string) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  ctx.save();
  ctx.translate(...from);
  ctx.rotate(Math.atan2(to[1] - from[1], to[0] - from[0]));
  ctx.beginPath();
  ctx.roundRect(-width / 2, -width / 2, length + width, width, width / 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = stripe;
  for (let i = 12; i < length; i += 17) {
    ctx.fillRect(i, -width / 2, 5, width);
  }
  const shade = ctx.createLinearGradient(0, -width / 2, 0, width / 2);
  shade.addColorStop(0, "#fff8e22a");
  shade.addColorStop(1, "#7c45323d");
  ctx.fillStyle = shade;
  ctx.fillRect(-width / 2, -width / 2, length + width, width);
  ctx.restore();
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = "#754b3d";
  ctx.stroke();
  ctx.restore();
}

function armJoints(model: (typeof rig)[Gender], target: Point) {
  const [sx, sy] = model.shoulder;
  const first = 63;
  const second = 56;
  const angle = Math.atan2(target[1] - sy, target[0] - sx);
  const distance = clamp(Math.hypot(target[0] - sx, target[1] - sy), 20, first + second - 3);
  const offset = Math.acos((first ** 2 + distance ** 2 - second ** 2) / (2 * first * distance));
  const elbow: Point = [sx + first * Math.cos(angle + offset), sy + first * Math.sin(angle + offset)];
  const grip: Point = [sx + distance * Math.cos(angle), sy + distance * Math.sin(angle)];
  const cuff: Point = [mix(elbow[0], grip[0], .84), mix(elbow[1], grip[1], .84)];
  return { elbow, grip, cuff };
}

export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLImageElement,
  gender: Gender,
  { time, progress, direction, ratio, release, bottle }: {
    time: number;
    progress: number;
    direction: number;
    ratio: number;
    release: boolean;
    bottle: HTMLImageElement;
  },
) {
  const model = rig[gender];
  const pose = samplePose(release ? releasePoses : fishingPoses, time, progress, direction);
  const split = model.neck[1] + 6;

  ctx.save();
  ctx.translate(-125, -306);
  ctx.scale(.74, .74);
  const seatedTransform = ctx.getTransform();
  // The hips stay seated as the torso shifts and the head turns independently.
  ctx.translate(90, 255);
  ctx.rotate(pose.lean);
  ctx.translate(-90, -255);
  if (sprite.complete && sprite.naturalWidth) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-10, split - 4, model.width + 20, 420 - split);
    ctx.clip();
    ctx.drawImage(sprite, 0, 0, model.width, 408);
    ctx.restore();

    ctx.save();
    ctx.translate(...model.neck);
    ctx.rotate(pose.head);
    ctx.translate(-model.neck[0], -model.neck[1]);
    ctx.beginPath();
    ctx.rect(-10, -10, model.width + 20, split + 10);
    ctx.clip();
    ctx.drawImage(sprite, 0, 0, model.width, 408);
    const betweenBlinks = time % 4.4;
    if (betweenBlinks > 4.2) {
      const blink = Math.sin(((betweenBlinks - 4.2) / .2) * Math.PI);
      ctx.globalAlpha = blink;
      for (const [x, y] of model.eyes) {
        ctx.beginPath();
        ctx.ellipse(x, y, 6, 7, .15, 0, 2 * Math.PI);
        ctx.fillStyle = model.skin;
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x - 4, y);
        ctx.quadraticCurveTo(x + 1, y + 4, x + 4, y - 1);
        ctx.strokeStyle = "#6c4539";
        ctx.lineWidth = 1.65;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  const { elbow, grip, cuff } = armJoints(model, pose.wrist);
  drawSleeve(ctx, model.shoulder, elbow, 36, model.sleeve, model.stripe);
  drawSleeve(ctx, elbow, cuff, 28, model.sleeve, model.stripe);
  if (release) drawHeldRelease(ctx, bottle, grip, progress);
  ctx.translate(...grip);
  ctx.rotate(pose.angle);
  const tension = Math.sin(progress * Math.PI) ** 2;
  const bend = 35 + tension * 39;
  if (!release) drawRod(ctx, bend);
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 10, -.12, 0, 2 * Math.PI);
  ctx.fillStyle = model.skin;
  ctx.fill();
  ctx.strokeStyle = "#805441";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  let tip = ctx.getTransform().transformPoint({ x: 313, y: -bend });
  if (release && progress >= throwAt) {
    const launchPose = samplePose(releasePoses, time, throwAt, 0);
    const [x, y] = bottleInHand(armJoints(model, launchPose.wrist).grip);
    // Keep the bottle's flight anchored to the pose where the hand lets go.
    tip = seatedTransform.translate(90, 255).rotate(launchPose.lean * 180 / Math.PI).translate(-90, -255)
      .transformPoint({ x, y });
  }
  ctx.restore();
  return { x: tip.x / ratio, y: tip.y / ratio };
}

function drawRod(ctx: CanvasRenderingContext2D, bend: number) {
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.bezierCurveTo(108, 6, 217, -7, 313, -bend);
  ctx.strokeStyle = "#644534";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = "#b5875a";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(23, 0);
  ctx.lineWidth = 9;
  ctx.strokeStyle = "#855847";
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(27, 10, 9, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#826049";
  ctx.fill();
  ctx.strokeStyle = "#e0b88b";
  ctx.lineWidth = 2;
  ctx.stroke();
}
