import * as THREE from 'three';
import { formatScore } from './format';
import type { EnrichedEvaluation } from '../types/models';

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerRadius: number,
  innerRadius: number,
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i += 1) {
    ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
  ctx.closePath();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = Math.max(0, (img.height - sh) * 0.22);
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function renderHonorCardCanvas(
  canvas: HTMLCanvasElement,
  item: EnrichedEvaluation,
  rankOrder: number,
  portraitImg: HTMLImageElement | null,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  // 1. Deep crimson lacquer base gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#5E0E12');
  bg.addColorStop(0.55, '#43080B');
  bg.addColorStop(1, '#2B0406');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Deep crimson lacquer fill (clean, no white sheen wash)

  // Fine sunburst lines behind top crest
  ctx.save();
  ctx.translate(W / 2, 128);
  ctx.strokeStyle = 'rgba(229, 193, 88, 0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 320, Math.sin(a) * 200);
    ctx.stroke();
  }
  ctx.restore();

  // Outer & inner ceremonial gold borders
  ctx.strokeStyle = '#E5C158';
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 18, 18, W - 36, H - 36, 18);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(229, 193, 88, 0.45)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 30, 30, W - 60, H - 60, 12);
  ctx.stroke();

  // Top crest ribbon
  const topLabel =
    item.evaluation.isExcellence
      ? 'CÁ NHÂN XUẤT SẮC THÁNG'
      : item.evaluation.classification.toUpperCase();
  ctx.fillStyle = '#E5C158';
  ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, topLabel, W - 180), W / 2, 68);

  drawStar(ctx, 84, 68, 5, 13, 6);
  ctx.fillStyle = '#E5C158';
  ctx.fill();
  drawStar(ctx, W - 84, 68, 5, 13, 6);
  ctx.fill();

  // Portrait frame
  const px = 86;
  const py = 104;
  const pw = W - 172;
  const ph = 548;

  // Clip portrait region cleanly (no hazy glow behind border)
  ctx.save();
  drawRoundedRect(ctx, px, py, pw, ph, 14);
  ctx.clip();

  if (portraitImg) {
    drawImageCover(ctx, portraitImg, px, py, pw, ph);
  } else {
    // Dignified crimson/gold monogram fallback when no photo or CORS blocks
    const pBg = ctx.createRadialGradient(
      W / 2,
      py + ph * 0.4,
      30,
      W / 2,
      py + ph * 0.5,
      pw * 0.85,
    );
    pBg.addColorStop(0, '#8C1A20');
    pBg.addColorStop(1, '#3D070A');
    ctx.fillStyle = pBg;
    ctx.fillRect(px, py, pw, ph);

    ctx.strokeStyle = 'rgba(229, 193, 88, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W / 2, py + ph * 0.44, 120, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#E5C158';
    ctx.font = '700 108px "Playfair Display", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getInitials(item.person?.fullName || 'CB'), W / 2, py + ph * 0.45);
  }

  // Bottom vignette inside portrait for crisp badge separation
  const vig = ctx.createLinearGradient(0, py + ph - 130, 0, py + ph);
  vig.addColorStop(0, 'rgba(43, 4, 6, 0)');
  vig.addColorStop(1, 'rgba(43, 4, 6, 0.82)');
  ctx.fillStyle = vig;
  ctx.fillRect(px, py + ph - 130, pw, 130);
  ctx.restore();

  // Portrait border stroke
  ctx.strokeStyle = '#E5C158';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, px, py, pw, ph, 14);
  ctx.stroke();

  // Rank order ribbon badge (top-left of portrait)
  const badgeX = px + 18;
  const badgeY = py + 18;
  ctx.save();
  ctx.fillStyle = '#4A090C';
  drawRoundedRect(ctx, badgeX, badgeY, 92, 46, 8);
  ctx.fill();
  ctx.strokeStyle = '#E5C158';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#FBF5E4';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`#${String(rankOrder).padStart(2, '0')}`, badgeX + 46, badgeY + 24);
  ctx.restore();

  // Divider accent bar
  const divY = 686;
  ctx.fillStyle = 'rgba(229, 193, 88, 0.5)';
  ctx.fillRect(108, divY, W / 2 - 136, 2);
  ctx.fillRect(W / 2 + 28, divY, W / 2 - 136, 2);
  drawStar(ctx, W / 2, divY + 1, 5, 11, 5);
  ctx.fillStyle = '#E5C158';
  ctx.fill();

  // Rank & Team line
  const rankTeam =
    [item.person?.rank, item.department?.name].filter(Boolean).join(' · ') ||
    'Phòng Kỹ thuật Bảo vệ';
  ctx.fillStyle = '#E5C158';
  ctx.font = '600 25px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(truncateText(ctx, rankTeam, W - 110), W / 2, 728);

  // Officer Full Name
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px "Playfair Display", Georgia, serif';
  ctx.fillText(
    truncateText(ctx, item.person?.fullName || 'Cán bộ tuyên dương', W - 96),
    W / 2,
    784,
  );

  // Position
  ctx.fillStyle = 'rgba(251, 245, 228, 0.84)';
  ctx.font = '400 24px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(
    truncateText(ctx, item.person?.position || 'Cán bộ Phòng Kỹ thuật Bảo vệ', W - 110),
    W / 2,
    832,
  );

  // Score plaque at bottom
  const plateW = 360;
  const plateH = 82;
  const plateX = (W - plateW) / 2;
  const plateY = 882;
  const pGrad = ctx.createLinearGradient(plateX, plateY, plateX + plateW, plateY + plateH);
  pGrad.addColorStop(0, '#E5C158');
  pGrad.addColorStop(0.5, '#F6DF90');
  pGrad.addColorStop(1, '#C99A2E');
  ctx.fillStyle = pGrad;
  drawRoundedRect(ctx, plateX, plateY, plateW, plateH, 12);
  ctx.fill();

  ctx.fillStyle = '#4A090C';
  ctx.font = '600 18px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ĐIỂM KPI THÁNG', W / 2, plateY + 24);

  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText(
    `${formatScore(item.evaluation.totalScore)} / ${formatScore(item.evaluation.maxTotalScore)}`,
    W / 2,
    plateY + 58,
  );
}

export function createHonorCardTexture(
  item: EnrichedEvaluation,
  rankOrder: number,
  maxAnisotropy: number,
  onLoaded: () => void,
): { texture: THREE.CanvasTexture; dispose: () => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;

  renderHonorCardCanvas(canvas, item, rankOrder, null);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  let cancelled = false;
  const rawUrl = item.person?.avatarUrl?.trim();
  if (rawUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (cancelled) return;
      renderHonorCardCanvas(canvas, item, rankOrder, img);
      texture.needsUpdate = true;
      onLoaded();
    };
    img.onerror = () => {
      // Keep monogram fallback cleanly if remote image fails or blocks CORS
    };
    img.src = rawUrl;
  }

  return {
    texture,
    dispose: () => {
      cancelled = true;
      texture.dispose();
    },
  };
}

export function createCardBackTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 684;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bg.addColorStop(0, '#5A0D11');
    bg.addColorStop(1, '#260305');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(229, 193, 88, 0.65)';
    ctx.lineWidth = 6;
    drawRoundedRect(ctx, 20, 20, canvas.width - 40, canvas.height - 40, 18);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(229, 193, 88, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 118, 0, Math.PI * 2);
    ctx.stroke();

    drawStar(ctx, canvas.width / 2, canvas.height / 2, 5, 76, 30);
    ctx.fillStyle = '#C99A2E';
    ctx.fill();

    ctx.fillStyle = '#E5C158';
    ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GƯƠNG SÁNG KỸ THUẬT BẢO VỆ', canvas.width / 2, canvas.height / 2 + 165);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function createStageFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const rad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size / 2);
    rad.addColorStop(0, '#6E1318');
    rad.addColorStop(0.52, '#47090C');
    rad.addColorStop(0.85, '#2A0406');
    rad.addColorStop(1, '#1A0203');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, size, size);

    // Subtle concentric brass inlays
    [130, 230, 340, 445, 480].forEach((r, idx) => {
      ctx.strokeStyle =
        idx === 4 ? 'rgba(229, 193, 88, 0.75)' : 'rgba(229, 193, 88, 0.24)';
      ctx.lineWidth = idx === 4 ? 8 : 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Subtle radial lines
    ctx.strokeStyle = 'rgba(229, 193, 88, 0.1)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 130, cy + Math.sin(a) * 130);
      ctx.lineTo(cx + Math.cos(a) * 445, cy + Math.sin(a) * 445);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 10, cx, cx, cx);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
    grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
