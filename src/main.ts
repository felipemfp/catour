const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const ctx = canvas.getContext("2d")!;

const VIEW_HEIGHT = 6; // metres visible from top to bottom

function draw(): void {
  const dpr = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * dpr);
  const height = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const scale = height / VIEW_HEIGHT;
  const floor = height - scale;
  ctx.fillStyle = "#c9d2e8";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#11131c";
  ctx.fillRect(0, floor, width, height - floor);
  ctx.fillRect(width * 0.25, floor - 0.3 * scale, 0.5 * scale, 0.3 * scale);
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
