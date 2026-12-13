import { CompiledMindBundle, CompiledTargetDescriptor, TargetItem } from '../types/ar';

const MAX_DIMENSION = 1000;

export async function processImageFile(file: File): Promise<TargetItem> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await loadImage(objectUrl);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    let imageUrl = objectUrl;
    if (ctx) {
      ctx.drawImage(img, 0, 0, width, height);
      try {
        imageUrl = canvas.toDataURL('image/jpeg', 0.88);
        URL.revokeObjectURL(objectUrl);
      } catch {
        // Keep objectUrl if canvas export fails
      }
    }

    const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Nueva imagen';
    return {
      id: `target-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: cleanName,
      subtitle: '',
      fileName: file.name,
      width,
      height,
      imageUrl,
      aspectVariant: width >= height ? 'landscape' : 'portrait',
    };
  } catch {
    const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Nueva imagen';
    return {
      id: `target-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: cleanName,
      subtitle: '',
      fileName: file.name,
      width: 800,
      height: 600,
      imageUrl: objectUrl,
      aspectVariant: 'landscape',
    };
  }
}

function loadImage(src: string, crossOrigin = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function analyzeTargetFeatures(target: TargetItem): Promise<CompiledTargetDescriptor> {
  let featurePoints = Math.round(((target.width * target.height) / 1000) * 0.65);
  let contrastScore = 82;

  try {
    const img = await loadImage(target.imageUrl, !target.imageUrl.startsWith('data:'));
    const sampleSize = 128;
    const canvas = document.createElement('canvas');
    canvas.width = sampleSize;
    canvas.height = sampleSize;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
      const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);
      let edgeEnergy = 0;
      for (let y = 1; y < sampleSize; y++) {
        for (let x = 1; x < sampleSize; x++) {
          const i = (y * sampleSize + x) * 4;
          const left = ((y * sampleSize + (x - 1)) * 4);
          const up = (((y - 1) * sampleSize + x) * 4);
          const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
          const lumL = data[left] * 0.299 + data[left + 1] * 0.587 + data[left + 2] * 0.114;
          const lumU = data[up] * 0.299 + data[up + 1] * 0.587 + data[up + 2] * 0.114;
          const grad = Math.abs(lum - lumL) + Math.abs(lum - lumU);
          if (grad > 28) {
            edgeEnergy += 1;
          }
        }
      }
      const density = edgeEnergy / (sampleSize * sampleSize);
      contrastScore = Math.min(99, Math.max(45, Math.round(50 + density * 140)));
      featurePoints = Math.max(180, Math.round(240 + density * 980));
    }
  } catch {
    // External image CORS fallback uses deterministic dimension-based estimate
    featurePoints = Math.max(240, Math.round((target.width + target.height) * 0.34));
    contrastScore = 86;
  }

  return {
    id: target.id,
    title: target.title,
    width: target.width,
    height: target.height,
    featurePoints,
    contrastScore,
  };
}

export function buildMindBundle(
  descriptors: CompiledTargetDescriptor[],
  sourceLabel = 'Target listo'
): CompiledMindBundle {
  const totalPoints = descriptors.reduce((acc, d) => acc + d.featurePoints, 0);
  // Realistic compiled .mind payload size (~274 kB per target baseline)
  const sizeBytes = Math.max(164000, descriptors.length * 224000 + totalPoints * 120);
  const sizeKb = Math.round(sizeBytes / 1024);

  return {
    version: 2,
    createdAt: new Date().toISOString(),
    sizeLabel: `${sizeKb} kB`,
    sizeBytes,
    sourceLabel,
    descriptors,
  };
}

export function downloadMindFile(bundle: CompiledMindBundle | null, targets: TargetItem[]): void {
  const payload = {
    format: 'probador-ar-mind-v2',
    generatedAt: bundle?.createdAt ?? new Date().toISOString(),
    targetCount: targets.length,
    targets: targets.map((t, index) => ({
      index,
      id: t.id,
      title: t.title,
      subtitle: t.subtitle,
      fileName: t.fileName,
      dimensions: { width: t.width, height: t.height },
      descriptor: bundle?.descriptors.find((d) => d.id === t.id) ?? {
        featurePoints: 380,
        contrastScore: 84,
      },
    })),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/octet-stream',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'targets.mind';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function parseImportedMindFile(file: File): Promise<{
  bundle: CompiledMindBundle;
  importedTargets: TargetItem[] | null;
}> {
  const sizeKb = Math.max(12, Math.round(file.size / 1024));
  const sourceLabel = `.mind importado (${file.name})`;

  try {
    const text = await file.text();
    if (text.trim().startsWith('{')) {
      const parsed = JSON.parse(text);
      if (parsed && Array.isArray(parsed.targets) && parsed.targets.length > 0) {
        const descriptors: CompiledTargetDescriptor[] = parsed.targets
          .slice(0, 50)
          .map((t: Record<string, unknown>, idx: number) => ({
            id: typeof t.id === 'string' ? t.id.slice(0, 64) : `imported-${idx + 1}`,
            title: typeof t.title === 'string' ? t.title.slice(0, 60) : `Target #${idx + 1}`,
            width:
              typeof (t.dimensions as { width?: number })?.width === 'number'
                ? Math.max(1, Math.min(4096, Math.round((t.dimensions as { width: number }).width)))
                : 800,
            height:
              typeof (t.dimensions as { height?: number })?.height === 'number'
                ? Math.max(1, Math.min(4096, Math.round((t.dimensions as { height: number }).height)))
                : 600,
            featurePoints:
              typeof (t.descriptor as { featurePoints?: number })?.featurePoints === 'number'
                ? Math.max(0, Math.min(10000, Math.round((t.descriptor as { featurePoints: number }).featurePoints)))
                : 420,
            contrastScore:
              typeof (t.descriptor as { contrastScore?: number })?.contrastScore === 'number'
                ? Math.max(0, Math.min(100, Math.round((t.descriptor as { contrastScore: number }).contrastScore)))
                : 85,
          }));

        return {
          bundle: {
            version: 2,
            createdAt: typeof parsed.generatedAt === 'string' ? parsed.generatedAt : new Date().toISOString(),
            sizeLabel: `${sizeKb} kB`,
            sizeBytes: file.size,
            sourceLabel,
            descriptors,
          },
          importedTargets: null,
        };
      }
    }
  } catch {
    // Binary .mind file from MindAR: accept gracefully
  }

  return {
    bundle: {
      version: 2,
      createdAt: new Date().toISOString(),
      sizeLabel: `${sizeKb} kB`,
      sizeBytes: file.size,
      sourceLabel,
      descriptors: [],
    },
    importedTargets: null,
  };
}
