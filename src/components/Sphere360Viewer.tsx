import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { TargetHotspot } from '../types/ar';

interface Sphere360ViewerProps {
  imageUrl: string;
  hotspots: TargetHotspot[];
  selectedHotspotId: string | null;
  yawRef: React.MutableRefObject<number>;
  pitchRef: React.MutableRefObject<number>;
  fov: number;
  motionEnabled: boolean;
  autoRotate: boolean;
  placingHotspot: boolean;
  onFovChange: (nextFov: number) => void;
  onAzimuthChange: (azimuthDeg: number) => void;
  onHotspotClick: (hotspot: TargetHotspot) => void;
  onPlaceHotspot?: (anchor: { yaw: number; yPct: number }) => void;
  onTapEmpty?: () => void;
}

const MIN_FOV = 40;
const MAX_FOV = 95;
const SPHERE_RADIUS = 500;
const HOTSPOT_RADIUS = 460;

function normalizeYaw(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function loadTextureImage(src: string): Promise<HTMLImageElement> {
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

/**
 * Samples average RGB along a horizontal band of an image so non-360° photos
 * blend seamlessly into the upper sky cap and lower ground cap of the 360° dome.
 */
function sampleBandColor(
  ctx: CanvasRenderingContext2D,
  w: number,
  y: number,
  h: number
): string {
  try {
    const data = ctx.getImageData(0, y, w, h).data;
    let r = 0;
    let g = 0;
    let b = 0;
    const step = 16;
    let count = 0;
    for (let i = 0; i < data.length; i += 4 * step) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }
    if (count === 0) return '#0f172a';
    return `rgb(${Math.round(r / count)}, ${Math.round(g / count)}, ${Math.round(b / count)})`;
  } catch {
    return '#0f172a';
  }
}

/**
 * Builds a Three.js texture for the 360° sphere.
 * - True 2:1 equirectangular panoramas (aspect >= 1.9) are mapped 1:1 untouched.
 * - Standard real photographs are wrapped seamlessly into a 2048×1024 mirrored
 *   sky-dome equirectangular canvas so rotating 360° has zero harsh seams.
 */
function createEquirectangularTexture(img: HTMLImageElement): THREE.Texture {
  const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
  if (ratio >= 1.9 && ratio <= 2.2) {
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  const outW = 2048;
  const outH = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const fallback = new THREE.Texture(img);
    fallback.colorSpace = THREE.SRGBColorSpace;
    fallback.needsUpdate = true;
    return fallback;
  }

  // Band height covering the equatorial horizon (~76% of sphere vertical span)
  const bandTop = Math.round(outH * 0.12);
  const bandH = Math.round(outH * 0.76);
  const halfW = outW / 2;

  // Place primary image centered around u = 0.5 (x = 512..1536)
  // Left & right flanks mirror the halves so wraparound at u=0 / u=1 has zero seam
  ctx.drawImage(img, outW * 0.25, bandTop, halfW, bandH);
  // Left flank (x = 0..512): mirrored left half of image
  ctx.save();
  ctx.translate(outW * 0.25, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(img, 0, 0, img.naturalWidth * 0.5, img.naturalHeight, 0, bandTop, outW * 0.25, bandH);
  ctx.restore();
  // Right flank (x = 1536..2048): mirrored right half of image
  ctx.save();
  ctx.translate(outW, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(
    img,
    img.naturalWidth * 0.5,
    0,
    img.naturalWidth * 0.5,
    img.naturalHeight,
    0,
    bandTop,
    outW * 0.25,
    bandH
  );
  ctx.restore();

  // Sample sky & ground colors from the real photo for natural polar caps
  const skyColor = sampleBandColor(ctx, outW, bandTop + 4, 16);
  const groundColor = sampleBandColor(ctx, outW, bandTop + bandH - 20, 16);

  // Upper sky dome blend
  const skyGrad = ctx.createLinearGradient(0, 0, 0, bandTop + 70);
  skyGrad.addColorStop(0, '#0c1e3a');
  skyGrad.addColorStop(0.62, skyColor);
  skyGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = skyColor;
  ctx.fillRect(0, 0, outW, bandTop + 2);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, outW, bandTop + 70);

  // Lower ground cap blend
  const groundTop = bandTop + bandH;
  const groundGrad = ctx.createLinearGradient(0, groundTop - 70, 0, outH);
  groundGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
  groundGrad.addColorStop(0.38, groundColor);
  groundGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = groundColor;
  ctx.fillRect(0, groundTop - 2, outW, outH - groundTop + 2);
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, groundTop - 70, outW, outH - groundTop + 70);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function hotspotToWorldVector(yawDeg: number, yPct: number, out: THREE.Vector3): THREE.Vector3 {
  const lat = THREE.MathUtils.degToRad((50 - yPct) * 1.4);
  const lon = THREE.MathUtils.degToRad(yawDeg);
  out.set(
    HOTSPOT_RADIUS * Math.cos(lat) * Math.sin(lon),
    HOTSPOT_RADIUS * Math.sin(lat),
    -HOTSPOT_RADIUS * Math.cos(lat) * Math.cos(lon)
  );
  return out;
}

export const Sphere360Viewer: React.FC<Sphere360ViewerProps> = ({
  imageUrl,
  hotspots,
  selectedHotspotId,
  yawRef,
  pitchRef,
  fov,
  motionEnabled,
  autoRotate,
  placingHotspot,
  onFovChange,
  onAzimuthChange,
  onHotspotClick,
  onPlaceHotspot,
  onTapEmpty,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const hotspotElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const materialRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const [dragging, setDragging] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Refs synced with latest props for the 60fps WebGL loop
  const propsRef = useRef({
    hotspots,
    fov,
    motionEnabled,
    autoRotate,
    placingHotspot,
    selectedHotspotId,
    onAzimuthChange,
  });
  propsRef.current = {
    hotspots,
    fov,
    motionEnabled,
    autoRotate,
    placingHotspot,
    selectedHotspotId,
    onAzimuthChange,
  };

  // Multi-pointer drag, pinch-to-zoom, and inertia refs
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);
  const dragDistanceRef = useRef(0);
  const velYawRef = useRef(0);
  const lastDragTsRef = useRef(0);
  const isDraggingRef = useRef(false);

  // Initialize WebGL Three.js Scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(propsRef.current.fov, width / height, 1, 1100);
    cameraRef.current = camera;

    const geometry = new THREE.SphereGeometry(SPHERE_RADIUS, 64, 40);
    // Invert the sphere on X so texture renders on the inside looking out
    geometry.scale(-1, 1, 1);

    const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
    materialRef.current = material;

    const mesh = new THREE.Mesh(geometry, material);
    // Align u = 0.5 (center of image) with yaw = 180° (+Z)
    mesh.rotation.y = Math.PI / 2;
    scene.add(mesh);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(container);
    window.addEventListener('resize', handleResize);

    const lookTarget = new THREE.Vector3();
    const camForward = new THREE.Vector3();
    const hsWorld = new THREE.Vector3();
    const hsDir = new THREE.Vector3();
    const hsProjected = new THREE.Vector3();
    let lastReportedAzimuth = -1;
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);

      const {
        hotspots: currHotspots,
        fov: targetFov,
        motionEnabled: gyroOn,
        autoRotate: autoRot,
        placingHotspot: placing,
        selectedHotspotId: selId,
        onAzimuthChange: emitAzimuth,
      } = propsRef.current;

      // Smooth FOV transitions
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * 0.22;
        camera.updateProjectionMatrix();
      }

      // Apply inertia or gentle auto-rotation when not dragging or using gyro
      if (!gyroOn && !isDraggingRef.current && !placing && !selId) {
        if (Math.abs(velYawRef.current) > 0.025) {
          yawRef.current += velYawRef.current;
          velYawRef.current *= 0.92;
        } else {
          velYawRef.current = 0;
          if (autoRot) {
            yawRef.current += 0.14;
          }
        }
      }

      pitchRef.current = Math.max(-72, Math.min(72, pitchRef.current));

      const lat = THREE.MathUtils.degToRad(pitchRef.current);
      const lon = THREE.MathUtils.degToRad(yawRef.current);
      lookTarget.set(
        SPHERE_RADIUS * Math.cos(lat) * Math.sin(lon),
        SPHERE_RADIUS * Math.sin(lat),
        -SPHERE_RADIUS * Math.cos(lat) * Math.cos(lon)
      );
      camera.lookAt(lookTarget);
      camera.updateMatrixWorld();

      renderer.render(scene, camera);

      // Update azimuth badge only when integer degree changes (avoids React thrash)
      const az = Math.round(normalizeYaw(yawRef.current)) % 360;
      if (az !== lastReportedAzimuth) {
        lastReportedAzimuth = az;
        emitAzimuth(az);
      }

      // Project 3D hotspot anchors directly onto DOM buttons at 60fps
      camera.getWorldDirection(camForward);
      const w = container.clientWidth;
      const h = container.clientHeight;

      for (const hs of currHotspots) {
        const el = hotspotElsRef.current.get(hs.id);
        if (!el) continue;

        hotspotToWorldVector(hs.yaw, hs.yPct, hsWorld);
        hsDir.copy(hsWorld).normalize();
        const inFront = camForward.dot(hsDir) > 0.12;

        if (!inFront) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        hsProjected.copy(hsWorld).project(camera);
        const sx = (hsProjected.x * 0.5 + 0.5) * w;
        const sy = (-hsProjected.y * 0.5 + 0.5) * h;

        if (sx < -80 || sx > w + 80 || sy < 52 || sy > h - 76) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
        } else {
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
          el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
        }
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', handleResize);
      if (material.map) {
        material.map.dispose();
      }
      material.dispose();
      geometry.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      cameraRef.current = null;
      materialRef.current = null;
    };
  }, [yawRef, pitchRef]);

  // Swap texture whenever imageUrl changes
  useEffect(() => {
    let cancelled = false;
    void loadTextureImage(imageUrl)
      .then((img) => {
        if (cancelled || !materialRef.current) return;
        const nextTex = createEquirectangularTexture(img);
        const prevTex = materialRef.current.map;
        materialRef.current.map = nextTex;
        materialRef.current.needsUpdate = true;
        if (prevTex) prevTex.dispose();
      })
      .catch(() => {
        // Keep current texture if load fails
      });
    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  const computeTapAnchor = (clientX: number, clientY: number): { yaw: number; yPct: number } | null => {
    const container = containerRef.current;
    const camera = cameraRef.current;
    if (!container || !camera) return null;

    const rect = container.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    const dir = raycaster.ray.direction;

    const yaw = normalizeYaw(THREE.MathUtils.radToDeg(Math.atan2(dir.x, -dir.z)));
    const latDeg = THREE.MathUtils.radToDeg(Math.asin(Math.max(-0.99, Math.min(0.99, dir.y))));
    const yPct = Math.max(8, Math.min(92, 50 - latDeg / 1.4));

    return {
      yaw: Math.round(yaw * 10) / 10,
      yPct: Math.round(yPct * 10) / 10,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    velYawRef.current = 0;

    if (pointersRef.current.size === 1) {
      isDraggingRef.current = true;
      setDragging(true);
      dragDistanceRef.current = 0;
      pinchDistRef.current = null;
      lastDragTsRef.current = performance.now();
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;

    const next = { x: e.clientX, y: e.clientY };
    pointersRef.current.set(e.pointerId, next);

    // Two-finger pinch-to-zoom adjusts WebGL camera FOV
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (pinchDistRef.current && pinchDistRef.current > 0) {
        const deltaFov = (pinchDistRef.current - dist) * 0.16;
        onFovChange(Math.max(MIN_FOV, Math.min(MAX_FOV, propsRef.current.fov + deltaFov)));
      }
      pinchDistRef.current = dist;
      dragDistanceRef.current += 20;
      return;
    }

    if (!isDraggingRef.current || motionEnabled) return;

    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    dragDistanceRef.current += Math.hypot(dx, dy);

    const sensitivity = (propsRef.current.fov / 75) * 0.18;
    const deltaYaw = -dx * sensitivity;
    const deltaPitch = dy * sensitivity;

    yawRef.current += deltaYaw;
    pitchRef.current = Math.max(-72, Math.min(72, pitchRef.current + deltaPitch));

    const now = performance.now();
    const dt = Math.max(8, now - lastDragTsRef.current);
    velYawRef.current = (deltaYaw / dt) * 16;
    lastDragTsRef.current = now;
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasTap = pointersRef.current.size === 1 && dragDistanceRef.current < 8;
    pointersRef.current.delete(e.pointerId);

    if (pointersRef.current.size < 2) {
      pinchDistRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      isDraggingRef.current = false;
      setDragging(false);
      if (wasTap && placingHotspot && onPlaceHotspot) {
        velYawRef.current = 0;
        const anchor = computeTapAnchor(e.clientX, e.clientY);
        if (anchor) onPlaceHotspot(anchor);
      } else if (wasTap && onTapEmpty) {
        onTapEmpty();
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = e.deltaY > 0 ? 5 : -5;
    onFovChange(Math.max(MIN_FOV, Math.min(MAX_FOV, propsRef.current.fov + delta)));
  };

  if (webglUnavailable) {
    return (
      <div className="absolute inset-0 w-full h-full z-0">
        <img
          src={imageUrl}
          alt="Vista del lugar en modo compatible"
          className="w-full h-full object-cover"
        />
        <span className="absolute top-18 left-1/2 -translate-x-1/2 z-20 rounded-full bg-slate-950/85 border border-slate-700 px-3 py-1 text-[11px] text-slate-300">
          Modo compatible (sin WebGL)
        </span>
      </div>
    );
  }

  return (
    <>
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onWheel={handleWheel}
        className="absolute inset-0 w-full h-full z-0 select-none touch-none"
        style={{
          cursor: placingHotspot
            ? 'crosshair'
            : motionEnabled
              ? 'default'
              : dragging
                ? 'grabbing'
                : 'grab',
        }}
        aria-label="Visor esférico 360 grados en WebGL"
      />

      {/* 3D-projected interactive hotspots */}
      {hotspots.length > 0 && (
        <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
          {hotspots.map((hs) => {
            const isPortal = hs.kind === 'portal';
            const isSelected = selectedHotspotId === hs.id;
            return (
              <button
                key={hs.id}
                type="button"
                ref={(el) => {
                  if (el) hotspotElsRef.current.set(hs.id, el);
                  else hotspotElsRef.current.delete(hs.id);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onHotspotClick(hs);
                }}
                style={{ opacity: 0, pointerEvents: 'none' }}
                aria-label={isPortal ? `Ir a ${hs.label}` : `Punto de interés: ${hs.label}`}
                className={`absolute top-0 left-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-xl backdrop-blur-md transition-colors cursor-pointer ${
                  isPortal
                    ? 'bg-orange-500/92 border-orange-200/80 text-white hover:bg-orange-400 shadow-orange-500/35'
                    : isSelected
                      ? 'bg-sky-400 border-white text-slate-950 shadow-sky-400/40'
                      : 'bg-slate-950/85 border-sky-400/75 text-sky-100 hover:bg-sky-500/30 shadow-sky-500/25'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 animate-pulse ${
                    isPortal ? 'bg-white' : isSelected ? 'bg-slate-950' : 'bg-sky-400'
                  }`}
                />
                {isPortal ? (
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="max-w-[148px] truncate">{hs.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
};

export default Sphere360Viewer;
