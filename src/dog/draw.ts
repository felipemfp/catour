import { curve, type Blob } from "../cat/draw";
import type { Leg } from "../cat/rig";
import type { Point } from "../game/types";
import { NOSE, SIZE, solveDog, type DogPose } from "./poses";

/** A black and rust Doberman. The rust, the collar and the light on its back tell it from the cat and from dark things. */
const COAT = "#25232e";
const RUST = "#c9763a";
/** The legs and the ear on the far side. */
const [FAR, FAR_RUST] = ["#17161f", "#8a5230"];
const SHINE = "#5f6a9c";
const DARK = "#0d0b12";
const COLLAR = "#e5484d";
const TAG = "#ffd65a";
const TONGUE = "#ee8f98";
/** The rig's joints are the centres of the paws. */
const PAW = 0.019;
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
  /** The ears stand up, lean back when it runs, and lie flat when it is on its belly. */
  const ears = 0.1 + 0.5 * Math.min(1, Math.max(0, -pose.ear / 1.5)) + 0.9 * pose.flat - 0.7 * pose.headTilt;
  const ear = (x: number, wide: number) => onHead(() => from({ x, y: 0.024 }, ears, () => {
    // In the direction of every other shape: where two of opposite directions meet, a fill leaves a hole.
    ctx.moveTo(wide, -0.004);
    ctx.quadraticCurveTo(wide * 1.1, 0.045, 0.004, 0.092);
    ctx.quadraticCurveTo(-wide * 0.9, 0.05, -wide, -0.008);
  }));

  fill(FAR, () => { hindLeg(ctx, hindFar); frontLeg(ctx, frontFar); ear(0.006, 0.018); });
  fill(FAR_RUST, () => { sock(ctx, hindFar); sock(ctx, frontFar); });
  if (pose.jaw > 0.05) fill(DARK, () => onHead(() => {
    ctx.moveTo(0.015, -0.01);
    ctx.lineTo(0.098, -0.012);
    ctx.lineTo(0.022 + 0.07 * Math.cos(gape), -0.022 + 0.07 * Math.sin(gape));
  }));
  fill(RUST, () => onJaw(() => limb(ctx, [{ x: 0, y: -0.004, r: 0.016 }, { x: 0.066, y: -0.002, r: 0.009 }])));
  fill(COAT, () => {
    tail(ctx, { x: hip.x - 0.035, y: hip.y + 0.028 }, pose.tail);
    // A deep chest, a narrow waist and a long neck.
    limb(ctx, curve([
      { x: hip.x - 0.012, y: hip.y + 0.004, r: 0.048 }, { ...hip, y: hip.y + 0.006, r: 0.052 }, { ...mid, y: mid.y + 0.011, r: 0.049 },
      { x: chest.x - 0.012, y: chest.y - 0.004, r: 0.07 }, { x: chest.x + 0.012, y: chest.y + 0.006, r: 0.062 }, { ...neck, r: 0.038 }, { ...head, r: 0.036 },
    ], 2));
    hindLeg(ctx, hindNear);
    frontLeg(ctx, frontNear);
    onHead(() => limb(ctx, [{ x: 0.004, y: 0.004, r: 0.036 }, { x: 0.045, y: -0.001, r: 0.022 }, { x: 0.101, y: -0.004, r: 0.0145 }]));
    ear(-0.018, 0.02);
  });
  /** The breast is against the ground when it lies flat. */
  const breast = Math.max(0, 1 - 2.5 * pose.flat);
  fill(RUST, () => {
    sock(ctx, hindNear);
    sock(ctx, frontNear);
    // The side of the muzzle, a spot above the eye, and one on the breast.
    onHead(() => limb(ctx, [{ x: 0.03, y: -0.014, r: 0.012 }, { x: 0.086, y: -0.01, r: 0.0085 }]));
    onHead(() => limb(ctx, [{ x: 0.03, y: 0.027, r: 0.0065 }]));
    limb(ctx, [{ x: chest.x + 0.045, y: chest.y - 0.012, r: 0.022 * breast }, { x: chest.x + 0.054, y: chest.y + 0.014, r: 0.013 * breast }]);
  });
  if (pose.jaw > 0.2) fill(TONGUE, () => onJaw(() => limb(ctx, [{ x: 0.05, y: 0.007, r: 0.008 }, { x: 0.066, y: 0.007, r: 0.009 }, { x: 0.077, y: -0.01, r: 0.009 }])));
  // The light of the moon along its back.
  fill(SHINE, () => limb(ctx, curve([
    { x: hip.x - 0.02, y: hip.y + 0.047, r: 0.004 }, { x: mid.x, y: mid.y + 0.052, r: 0.005 }, { x: chest.x - 0.012, y: chest.y + 0.057, r: 0.004 },
  ], 2)));
  fill(COLLAR, () => onNeck(() => ctx.roundRect(-0.006, -0.043, 0.02, 0.086, 0.008)));
  fill(TAG, () => onNeck(() => limb(ctx, [{ x: 0.006, y: -0.05, r: 0.012 }])));
  fill("#fff", () => onHead(() => limb(ctx, [{ x: 0.026, y: 0.011, r: 0.0105 }])));
  fill(DARK, () => onHead(() => { // nose and pupil
    limb(ctx, [{ x: 0.107, y: 0.002, r: 0.0125 }]);
    limb(ctx, [{ x: 0.03, y: 0.011, r: 0.0065 }]);
  }));
  ctx.restore();
}

function hindLeg(ctx: CanvasRenderingContext2D, { root, knee, ankle, toe, tip }: Leg): void {
  limb(ctx, [{ ...root, r: 0.048 }, { ...knee, r: 0.027 }, { ...ankle, r: 0.0135 }, { ...toe, r: PAW }, { ...tip, r: 0.015 }]);
}

function frontLeg(ctx: CanvasRenderingContext2D, { root, knee, ankle, toe, tip }: Leg): void {
  limb(ctx, [{ ...root, r: 0.038 }, { ...knee, r: 0.021 }, { ...ankle, r: 0.014 }, { ...toe, r: PAW }, { ...tip, r: 0.015 }]);
}

/** The lower part of a leg, in the other colour. */
function sock(ctx: CanvasRenderingContext2D, { knee, ankle, toe, tip }: Leg): void {
  limb(ctx, [{ x: (knee.x + ankle.x * 2) / 3, y: (knee.y + ankle.y * 2) / 3, r: 0.0165 }, { ...ankle, r: 0.0145 }, { ...toe, r: PAW }, { ...tip, r: 0.015 }]);
}

/** Thin, bent upwards like a sabre. */
function tail(ctx: CanvasRenderingContext2D, root: Point, angle: number): void {
  const blobs: Blob[] = [{ ...root, r: 0.017 }];
  for (let i = 1; i < 5; i++) {
    const last = blobs[i - 1]!;
    const turned = angle - (i - 1) * 0.2;
    blobs.push({ x: last.x + Math.cos(turned) * 0.036, y: last.y + Math.sin(turned) * 0.036, r: 0.017 - i * 0.0025 });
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
