export function drawRemoteNameTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  name: string,
  color: string,
  kuhh?: number,
) {
  ctx.save();
  const label = kuhh !== undefined ? `${name} · ${kuhh}` : name;
  ctx.font = '700 11px Inter, system-ui, sans-serif';
  const w = Math.max(46, ctx.measureText(label).width + 14);
  const h = 20;
  ctx.fillStyle = 'rgba(8, 14, 28, 0.85)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + 0.5);
  ctx.restore();
}

export interface RemoteBurst {
  x: number;
  y: number;
  color: string;
  label: string;
  life: number;
  maxLife: number;
}

export function drawRemoteBursts(ctx: CanvasRenderingContext2D, bursts: RemoteBurst[]) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    const t = 1 - b.life / b.maxLife;
    const alpha = Math.max(0, 1 - t);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 12 + t * 38, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, Math.max(2, 8 * (1 - t)), 0, Math.PI * 2);
    ctx.fill();

    if (b.label) {
      ctx.font = '800 12px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(b.label, b.x, b.y - 16 - t * 24);
    }
    ctx.restore();
  }
}
