interface CapturePostcardOptions {
  videoEl: HTMLVideoElement | null;
  fallbackImageUrl: string;
  placeTitle: string;
  era?: string;
}

function loadBitmapImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:') && !src.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLImageElement,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): void {
  const srcRatio = srcW / Math.max(1, srcH);
  const dstRatio = dstW / Math.max(1, dstH);

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcRatio > dstRatio) {
    sw = srcH * dstRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / dstRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, dstW, dstH);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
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

/** Draws the Chapaco Guide badge directly onto the postcard canvas. */
function drawChapacoSticker(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  ctx.save();
  // Glow ring
  ctx.shadowColor = 'rgba(249, 115, 22, 0.55)';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#FB923C';
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Clip inside circle
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
  ctx.clip();

  const scale = (radius * 2) / 96;
  ctx.translate(cx - radius, cy - radius);
  ctx.scale(scale, scale);

  // Poncho
  ctx.fillStyle = '#EA580C';
  ctx.beginPath();
  ctx.moveTo(16, 96);
  ctx.bezierCurveTo(20, 68, 32, 62, 48, 62);
  ctx.bezierCurveTo(64, 62, 76, 68, 80, 96);
  ctx.closePath();
  ctx.fill();

  // Poncho stripe
  ctx.strokeStyle = '#FDBA74';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(23, 84);
  ctx.lineTo(73, 84);
  ctx.stroke();

  // Neckerchief
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(38, 63);
  ctx.lineTo(48, 74);
  ctx.lineTo(58, 63);
  ctx.closePath();
  ctx.fill();

  // Neck + Head
  ctx.fillStyle = '#E5B28A';
  ctx.fillRect(43, 54, 10, 10);
  ctx.fillStyle = '#F1C29B';
  ctx.beginPath();
  ctx.arc(48, 43, 14, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(43, 42, 1.9, 0, Math.PI * 2);
  ctx.arc(53, 42, 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Mustache + smile
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(42, 48);
  ctx.quadraticCurveTo(45, 46, 48, 48);
  ctx.quadraticCurveTo(51, 46, 54, 48);
  ctx.stroke();

  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(44, 51);
  ctx.quadraticCurveTo(48, 54.5, 52, 51);
  ctx.stroke();

  // Chapaco hat
  ctx.fillStyle = '#D6B588';
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(48, 31, 26, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#E7CFA8';
  ctx.beginPath();
  ctx.moveTo(32, 30);
  ctx.bezierCurveTo(33, 18, 39, 15, 48, 15);
  ctx.bezierCurveTo(57, 15, 63, 18, 64, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hat ribbon
  ctx.strokeStyle = '#EA580C';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(33, 27.5);
  ctx.quadraticCurveTo(48, 30.5, 63, 27.5);
  ctx.stroke();

  ctx.restore();
}

/**
 * Captures the live camera frame (or demo landmark photo) and composites
 * an official San Lorenzo AR postcard with the Chapaco Guide sticker.
 */
export async function captureArPostcard({
  videoEl,
  fallbackImageUrl,
  placeTitle,
  era,
}: CapturePostcardOptions): Promise<string> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D no disponible');
  }

  // Base background
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, width, height);

  if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
    drawCover(ctx, videoEl, videoEl.videoWidth, videoEl.videoHeight, width, height);
  } else {
    try {
      const img = await loadBitmapImage(fallbackImageUrl);
      drawCover(ctx, img, img.naturalWidth, img.naturalHeight, width, height);
    } catch {
      // Keep clean dark slate backdrop if image fails
    }
  }

  // Top & bottom cinematic legibility gradients
  const topGrad = ctx.createLinearGradient(0, 0, 0, 260);
  topGrad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  topGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, 260);

  const botGrad = ctx.createLinearGradient(0, height - 460, 0, height);
  botGrad.addColorStop(0, 'rgba(2, 6, 23, 0)');
  botGrad.addColorStop(0.55, 'rgba(2, 6, 23, 0.78)');
  botGrad.addColorStop(1, 'rgba(2, 6, 23, 0.96)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, height - 460, width, 460);

  // Subtle AR corner brackets
  const pad = 42;
  const arm = 48;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  // TL
  ctx.beginPath();
  ctx.moveTo(pad, pad + arm);
  ctx.lineTo(pad, pad);
  ctx.lineTo(pad + arm, pad);
  // TR
  ctx.moveTo(width - pad - arm, pad);
  ctx.lineTo(width - pad, pad);
  ctx.lineTo(width - pad, pad + arm);
  // BL
  ctx.moveTo(pad, height - pad - arm);
  ctx.lineTo(pad, height - pad);
  ctx.lineTo(pad + arm, height - pad);
  // BR
  ctx.moveTo(width - pad - arm, height - pad);
  ctx.lineTo(width - pad, height - pad);
  ctx.lineTo(width - pad, height - pad - arm);
  ctx.stroke();

  // Top-left official pill badge
  drawRoundedRect(ctx, 64, 64, 396, 58, 29);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.7)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#FB923C';
  ctx.beginPath();
  ctx.arc(96, 93, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('SAN LORENZO AR · TARIJA', 120, 101);

  // Bottom text block
  const safeTitle = (placeTitle || 'San Lorenzo, Tarija').slice(0, 42);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 46px system-ui, -apple-system, sans-serif';
  ctx.fillText(safeTitle, 64, height - 154, width - 290);

  const subline = [era, 'Postal de Realidad Aumentada'].filter(Boolean).join(' · ');
  ctx.fillStyle = '#7DD3FC';
  ctx.font = '500 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(subline, 64, height - 106, width - 290);

  const today = new Date().toLocaleDateString('es-BO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 21px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Recuerdo visitado · ${today}`, 64, height - 66);

  // Chapaco Guide sticker bottom-right
  drawChapacoSticker(ctx, width - 146, height - 144, 82);

  return canvas.toDataURL('image/jpeg', 0.92);
}

export function downloadPostcard(dataUrl: string, placeTitle: string): void {
  const slug =
    placeTitle
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'lugar';

  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = `san-lorenzo-ar-${slug}.jpg`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export async function sharePostcard(dataUrl: string, placeTitle: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const file = new File([blob], 'san-lorenzo-ar.jpg', { type: 'image/jpeg' });
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: `${placeTitle} — San Lorenzo AR`,
        text: `Descubrí ${placeTitle} en San Lorenzo, Tarija con Realidad Aumentada.`,
        files: [file],
      });
      return true;
    }
  } catch {
    // User canceled or browser blocked file share
  }
  return false;
}
