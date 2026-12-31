import { curve, type Blob } from "../cat/draw";
import type { Leg } from "../cat/rig";
import type { Point } from "../game/types";
import { NOSE, SIZE, solveDog, type DogPose } from "./poses";

/** Pale, so that it stands out from the wall, from the dark things and from the cat. */
const COAT = "#dccba8";
/** The legs on the far side. */
const FAR = "#a8987f";
const PATCH = "#8b5f47";
const DARK = "#2a2030";
const COLLAR = "#e5484d";
const TAG = "#ffd65a";
const TONGUE = "#ee8f98";
/** The rig's joints are the centres of the paws. */
const PAW = 0.021;
/** How much of its height a dog loses that is pressed flat. */
const FLATTENS = 0.5;

/**
 * Draws the dog with what it stands on at `y`, and with its nose at `x` while it runs, in canvas pixels.
 * Everything of one colour is filled in one go: many small fills take longer.
 */
export function drawDog(ctx: CanvasRenderingContext2D, pose: DogPose, x: number, y: number, scale: number): void {
  const { hip, mid, chest, head, legs } = solveDog(pose);
  const [hindNear, hindFar, frontNear, frontFar] = legs as [Leg, Leg, Leg, Leg];
  const fill = (colour: string, add: () => void) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    add();
    ctx.fill();
  };
  /** Adds what is measured from a point of the body, turned by an angle. */
  const from = (at: Point, angle: number, add: () => void) => {
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(angle);
    add();
    ctx.restore();
  };
  const onHead = (add: () => void) => from(head, pose.headTilt, add);
  /** The lower jaw hangs from below the eye. */
  const gape = -0.08 - 0.9 * pose.jaw;
  const onJaw = (add: () => void) => onHead(() => from({ x: 0.022, y: -0.022 }, gape, add));
  const neck = { x: chest.x + (head.x - chest.x) * 0.55, y: chest.y + (head.y - chest.y) * 0.5 };
  const onNeck = (add: () => void) => from(neck, Math.atan2(head.y - chest.y, head.x - chest.x), add);

  ctx.save();
  ctx.translate(x - NOSE * scale, y);
  ctx.scale(scale * SIZE, -scale * SIZE * (1 - FLATTENS * pose.flat));
  ctx.rotate(pose.tilt);
  ctx.translate(0, PAW);
  fill(FAR, () => { hindLeg(ctx, hindFar); frontLeg(ctx, frontFar); });
  if (pose.jaw > 0.05) fill(DARK, () => onHead(() => {
    ctx.moveTo(0.015, -0.01);
    ctx.lineTo(0.088, -0.012);
    ctx.lineTo(0.022 + 0.06 * Math.cos(gape), -0.022 + 0.06 * Math.sin(gape));
  }));
  fill(COAT, () => {
    tail(ctx, { x: hip.x - 0.045, y: hip.y + 0.035 }, pose.tail);
    limb(ctx, curve([
      { x: hip.x - 0.018, y: hip.y, r: 0.056 }, { ...hip, r: 0.064 }, { ...mid, y: mid.y + 0.004, r: 0.058 },
      { x: chest.x, y: chest.y - 0.004, r: 0.076 }, { ...neck, r: 0.056 }, { ...head, r: 0.05 },
    ], 2));
    hindLeg(ctx, hindNear);
    frontLeg(ctx, frontNear);
    onHead(() => limb(ctx, [{ x: 0.02, y: 0.002, r: 0.04 }, { x: 0.088, y: -0.008, r: 0.022 }]));
    onJaw(() => limb(ctx, [{ x: 0, y: -0.006, r: 0.02 }, { x: 0.056, y: -0.002, r: 0.011 }]));
  });
  if (pose.jaw > 0.2) fill(TONGUE, () => onJaw(() => limb(ctx, [{ x: 0.045, y: 0.007, r: 0.01 }, { x: 0.06, y: 0.007, r: 0.011 }, { x: 0.071, y: -0.012, r: 0.011 }])));
  fill(COLLAR, () => onNeck(() => ctx.roundRect(-0.004, -0.056, 0.024, 0.112, 0.01)));
  fill(TAG, () => onNeck(() => limb(ctx, [{ x: 0.012, y: -0.064, r: 0.014 }])));
  fill("#fff", () => onHead(() => limb(ctx, [{ x: 0.026, y: 0.02, r: 0.0145 }])));
  fill(DARK, () => onHead(() => { // nose and pupil
    limb(ctx, [{ x: 0.102, y: 0.002, r: 0.015 }]);
    limb(ctx, [{ x: 0.031, y: 0.021, r: 0.0085 }]);
  }));
  fill(PATCH, () => {
    // A saddle, inside the outline of the back.
    limb(ctx, curve([
      { x: hip.x + 0.02, y: hip.y + 0.03, r: 0.027 }, { x: mid.x, y: mid.y + 0.029, r: 0.03 }, { x: mid.x + 0.055, y: (mid.y + chest.y) / 2 + 0.036, r: 0.024 },
    ], 2));
    // A long ear that hangs from the top of the head, down whichever way the head points.
    onHead(() => from({ x: -0.016, y: 0.034 }, pose.ear - pose.headTilt * 0.8, () => {
      ctx.moveTo(-0.016, 0.01);
      ctx.bezierCurveTo(-0.05, -0.03, -0.042, -0.1, -0.012, -0.102);
      ctx.bezierCurveTo(0.022, -0.1, 0.026, -0.04, 0.018, 0.008);
      ctx.quadraticCurveTo(0, 0.022, -0.016, 0.01);
    }));
  });
  ctx.restore();
}

function hindLeg(ctx: CanvasRenderingContext2D, { root, knee, ankle, toe, tip }: Leg): void {
  limb(ctx, [{ ...root, r: 0.056 }, { ...knee, r: 0.034 }, { ...ankle, r: 0.018 }, { ...toe, r: PAW }, { ...tip, r: 0.018 }]);
}

function frontLeg(ctx: CanvasRenderingContext2D, { root, knee, ankle, toe, tip }: Leg): void {
  limb(ctx, [{ ...root, r: 0.044 }, { ...knee, r: 0.027 }, { ...ankle, r: 0.018 }, { ...toe, r: PAW }, { ...tip, r: 0.018 }]);
}

/** Short and thick, bent upwards like a sabre. */
function tail(ctx: CanvasRenderingContext2D, root: Point, angle: number): void {
  const blobs: Blob[] = [{ ...root, r: 0.024 }];
  for (let i = 1; i < 5; i++) {
    const last = blobs[i - 1]!;
    const turned = angle - (i - 1) * 0.2;
    blobs.push({ x: last.x + Math.cos(turned) * 0.036, y: last.y + Math.sin(turned) * 0.036, r: 0.024 - i * 0.0035 });
  }
  limb(ctx, blobs);
}

/** Adds a line of circles and everything between neighbours to the path. */
function limb(ctx: CanvasRenderingContext2D, blobs: Blob[]): void {
  blobs.forEach((a, i) => {
    const b = blobs[i + 1];
    const gap = b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
    if (b && gap > Math.abs(a.r - b.r)) {
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const spread = Math.acos((a.r - b.r) / gap);
      ctx.moveTo(a.x + Math.cos(angle + spread) * a.r, a.y + Math.sin(angle + spread) * a.r);
      ctx.arc(a.x, a.y, a.r, angle + spread, angle - spread + Math.PI * 2);
      ctx.arc(b.x, b.y, b.r, angle - spread, angle + spread);
      ctx.closePath();
    } else if (!b || a.r > b.r) {
      ctx.moveTo(a.x + a.r, a.y);
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
    }
  });
}
