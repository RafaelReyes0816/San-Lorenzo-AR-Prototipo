import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  Hand,
  MapPin,
  MapPinPlus,
  Minus,
  Pause,
  Play,
  Plus,
  QrCode,
  Share2,
  Smartphone,
  Sparkles,
  Trash2,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { CAMERA_FEED_SCENE_URL } from '../data/defaultTargets';
import { CompiledMindBundle, HotspotKind, TargetHotspot, TargetItem } from '../types/ar';
import { captureArPostcard, downloadPostcard, sharePostcard } from '../utils/arPhotoCapture';
import { downloadMindFile } from '../utils/mindCompiler';
import { useDeviceOrientation } from '../hooks/useDeviceOrientation';
import { ChapacoGuide } from './ChapacoGuide';
import { ResilientImage } from './ResilientImage';

const Sphere360Viewer = lazy(() => import('./Sphere360Viewer'));

interface CameraViewProps {
  targets: TargetItem[];
  compiledBundle: CompiledMindBundle | null;
  discoveredIds?: string[];
  initialTargetIndex?: number;
  initial360Mode?: boolean;
  adminMode?: boolean;
  onBack: () => void;
  onDiscoverPlace?: (targetId: string) => void;
  onAddHotspot: (targetId: string, hotspot: TargetHotspot) => void;
  onRemoveHotspot: (targetId: string, hotspotId: string) => void;
}

type SimMode = { kind: 'target'; index: number } | { kind: 'scan' } | { kind: 'err' };

const HOTSPOT_LABEL_MAX = 50;
const HOTSPOT_DESC_MAX = 220;
const MIN_FOV = 40;
const MAX_FOV = 95;
const DEFAULT_FOV = 75;

function shortPlaceName(title: string, fallbackIndex: number): string {
  const clean = title.trim();
  if (!clean) return `Lugar ${fallbackIndex + 1}`;
  if (clean.toLowerCase().includes('iglesia')) return 'Iglesia';
  if (clean.toLowerCase().includes('moto')) return 'Moto Méndez';
  if (clean.toLowerCase().includes('plaza')) return 'Plaza';
  if (clean.toLowerCase().includes('guadalquivir') || clean.toLowerCase().includes('río')) return 'Guadalquivir';
  return clean.length > 14 ? `${clean.slice(0, 13)}…` : clean;
}

export const CameraView: React.FC<CameraViewProps> = ({
  targets,
  compiledBundle,
  discoveredIds = [],
  initialTargetIndex = 0,
  initial360Mode = false,
  adminMode = false,
  onBack,
  onDiscoverPlace,
  onAddHotspot,
  onRemoveHotspot,
}) => {
  const safeInitialIndex = targets.length > 0 ? Math.min(initialTargetIndex, targets.length - 1) : 0;
  const [simMode, setSimMode] = useState<SimMode>(
    targets.length > 0 ? { kind: 'target', index: safeInitialIndex } : { kind: 'scan' }
  );
  const [is360Immersive, setIs360Immersive] = useState(initial360Mode);

  // 3D WebGL Sphere angles (mutable refs for 60fps zero-re-render camera updates)
  const yawRef = useRef<number>(180);
  const pitchRef = useRef<number>(0);
  const [azimuthDeg, setAzimuthDeg] = useState<number>(180);
  const [fov, setFov] = useState<number>(DEFAULT_FOV);
  const [hudVisible, setHudVisible] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [savedMind, setSavedMind] = useState(false);

  // Hotspots UI state
  const [placingHotspot, setPlacingHotspot] = useState(false);
  const [draftAnchor, setDraftAnchor] = useState<{ yaw: number; yPct: number } | null>(null);
  const [draftKind, setDraftKind] = useState<HotspotKind>('info');
  const [draftLabel, setDraftLabel] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftLinkTargetId, setDraftLinkTargetId] = useState('');
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [sceneToast, setSceneToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Clean Pokémon GO–style AR state (guide starts COMPACT so 75%+ of camera is open!)
  const [guideExpanded, setGuideExpanded] = useState(false);
  const [cameraFlash, setCameraFlash] = useState(false);
  const [capturingPhoto, setCapturingPhoto] = useState(false);
  const [capturedPostcard, setCapturedPostcard] = useState<{
    dataUrl: string;
    placeTitle: string;
  } | null>(null);
  const [arPinInfo, setArPinInfo] = useState<{ label: string; description: string } | null>(null);

  // Quaternion device-orientation target
  const motionTargetRef = useRef({ yaw: 180, pitch: 0 });
  const motionFrameRef = useRef<number | null>(null);

  const {
    supported: motionSupported,
    status: motionStatus,
    enabled: motionEnabled,
    enable: enableMotion,
    disable: disableMotion,
  } = useDeviceOrientation({
    onDelta: ({ deltaYaw, deltaPitch }) => {
      motionTargetRef.current = {
        yaw: motionTargetRef.current.yaw + deltaYaw,
        pitch: Math.max(-72, Math.min(72, motionTargetRef.current.pitch + deltaPitch)),
      };
    },
  });

  // Optional live device camera stream in Guía AR / Scan mode
  const [liveCameraActive, setLiveCameraActive] = useState(false);
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const activeTargetIndex = simMode.kind === 'target' ? simMode.index : 0;
  const activeTarget = targets[activeTargetIndex] ?? targets[0];
  const isTargetMode = simMode.kind === 'target' && Boolean(activeTarget);
  const activeHotspots = activeTarget?.hotspots ?? [];
  const selectedHotspot = activeHotspots.find((h) => h.id === selectedHotspotId) ?? null;

  useEffect(() => {
    if (simMode.kind === 'target' && simMode.index >= targets.length) {
      setSimMode(targets.length > 0 ? { kind: 'target', index: 0 } : { kind: 'scan' });
    }
  }, [simMode, targets.length]);

  useEffect(() => {
    if (videoRef.current && liveStream) {
      videoRef.current.srcObject = liveStream;
    }
  }, [liveStream, liveCameraActive]);

  useEffect(() => {
    return () => {
      if (liveStream) {
        liveStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [liveStream]);

  // Reset transient overlays when switching modes or targets
  useEffect(() => {
    setSelectedHotspotId(null);
    setPlacingHotspot(false);
    setDraftAnchor(null);
    setArPinInfo(null);
    setGuideExpanded(false);
  }, [activeTarget?.id, is360Immersive, simMode.kind]);

  // Mark current place as discovered whenever the user visits it in AR
  useEffect(() => {
    if (isTargetMode && activeTarget && onDiscoverPlace) {
      onDiscoverPlace(activeTarget.id);
    }
  }, [isTargetMode, activeTarget?.id, onDiscoverPlace]);

  // Escape closes overlays
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setDraftAnchor(null);
      setPlacingHotspot(false);
      setSelectedHotspotId(null);
      setCapturedPostcard(null);
      setArPinInfo(null);
      setGuideExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Motion is only meaningful in the 360° sphere view
  useEffect(() => {
    if (!is360Immersive || simMode.kind !== 'target') {
      disableMotion();
    }
  }, [is360Immersive, simMode.kind, disableMotion]);

  // Smoothly interpolate WebGL sphere camera toward the quaternion gyro target
  useEffect(() => {
    if (!motionEnabled) {
      if (motionFrameRef.current !== null) {
        cancelAnimationFrame(motionFrameRef.current);
        motionFrameRef.current = null;
      }
      return;
    }

    motionTargetRef.current = { yaw: yawRef.current, pitch: pitchRef.current };
    setAutoRotate(false);

    const tick = () => {
      const diffYaw = motionTargetRef.current.yaw - yawRef.current;
      const diffPitch = motionTargetRef.current.pitch - pitchRef.current;
      if (Math.abs(diffYaw) > 0.01) yawRef.current += diffYaw * 0.28;
      if (Math.abs(diffPitch) > 0.01) pitchRef.current += diffPitch * 0.28;
      motionFrameRef.current = requestAnimationFrame(tick);
    };

    motionFrameRef.current = requestAnimationFrame(tick);
    return () => {
      if (motionFrameRef.current !== null) {
        cancelAnimationFrame(motionFrameRef.current);
        motionFrameRef.current = null;
      }
    };
  }, [motionEnabled]);

  const stopLiveCamera = () => {
    if (liveStream) {
      liveStream.getTracks().forEach((track) => track.stop());
      setLiveStream(null);
    }
    setLiveCameraActive(false);
  };

  const requestLiveCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setSimMode({ kind: 'err' });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      setLiveStream(stream);
      setLiveCameraActive(true);
    } catch {
      setLiveCameraActive(false);
      setSimMode({ kind: 'err' });
    }
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const triggerSceneToast = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setSceneToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setSceneToast(null);
    }, 2200);
  };

  const recenter360 = () => {
    yawRef.current = 180;
    pitchRef.current = 0;
    motionTargetRef.current = { yaw: 180, pitch: 0 };
    setFov(DEFAULT_FOV);
  };

  const adjustZoom = (deltaFov: number) => {
    setFov((prev) => Math.max(MIN_FOV, Math.min(MAX_FOV, Math.round(prev + deltaFov))));
  };

  const handleDownloadMind = () => {
    downloadMindFile(compiledBundle, targets);
    setSavedMind(true);
    window.setTimeout(() => setSavedMind(false), 1600);
  };

  const handlePlaceHotspot = (anchor: { yaw: number; yPct: number }) => {
    if (!activeTarget) return;
    const otherTarget = targets.find((t) => t.id !== activeTarget.id);
    setDraftAnchor(anchor);
    setDraftKind('info');
    setDraftLabel('');
    setDraftDescription('');
    setDraftLinkTargetId(otherTarget?.id ?? '');
    setPlacingHotspot(false);
  };

  const handleSaveHotspot = () => {
    if (!activeTarget || !draftAnchor) return;
    const cleanLabel = draftLabel.trim().slice(0, HOTSPOT_LABEL_MAX);
    if (!cleanLabel) return;

    const newHotspot: TargetHotspot = {
      id: `hs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel,
      description: draftDescription.trim().slice(0, HOTSPOT_DESC_MAX),
      kind: draftKind,
      yaw: draftAnchor.yaw,
      yPct: draftAnchor.yPct,
      linkTargetId: draftKind === 'portal' && draftLinkTargetId ? draftLinkTargetId : undefined,
    };
    onAddHotspot(activeTarget.id, newHotspot);
    setDraftAnchor(null);
    triggerSceneToast(`Punto «${cleanLabel}» guardado`);
  };

  const handleHotspotClick = (hs: TargetHotspot) => {
    if (hs.kind === 'portal' && hs.linkTargetId) {
      const destIdx = targets.findIndex((t) => t.id === hs.linkTargetId);
      if (destIdx >= 0) {
        setSimMode({ kind: 'target', index: destIdx });
        recenter360();
        triggerSceneToast(`Recorrido → ${targets[destIdx].title || `Lugar #${destIdx + 1}`}`);
        return;
      }
    }
    setSelectedHotspotId((curr) => (curr === hs.id ? null : hs.id));
  };

  const stepPlace = (delta: -1 | 1) => {
    if (targets.length <= 1) return;
    const nextIdx = (activeTargetIndex + delta + targets.length) % targets.length;
    setSimMode({ kind: 'target', index: nextIdx });
    recenter360();
  };

  const handleCapturePhoto = async () => {
    if (!activeTarget || capturingPhoto) return;
    setCapturingPhoto(true);
    setCameraFlash(true);
    window.setTimeout(() => setCameraFlash(false), 180);

    try {
      const dataUrl = await captureArPostcard({
        videoEl: liveCameraActive ? videoRef.current : null,
        fallbackImageUrl: activeTarget.imageUrl,
        placeTitle: activeTarget.title,
        era: activeTarget.era,
      });
      if (onDiscoverPlace) {
        onDiscoverPlace(activeTarget.id);
      }
      setCapturedPostcard({ dataUrl, placeTitle: activeTarget.title });
    } catch {
      triggerSceneToast('No se pudo generar la foto AR');
    } finally {
      setCapturingPhoto(false);
    }
  };

  const handleSharePostcard = async () => {
    if (!capturedPostcard) return;
    const shared = await sharePostcard(capturedPostcard.dataUrl, capturedPostcard.placeTitle);
    if (!shared) {
      downloadPostcard(capturedPostcard.dataUrl, capturedPostcard.placeTitle);
      triggerSceneToast('Postal AR guardada en tu dispositivo');
    }
  };

  const otherTargets = targets.filter((t) => t.id !== activeTarget?.id);
  const showLiveCamToggle = simMode.kind === 'scan' || (isTargetMode && !is360Immersive);
  const backgroundPreviewUrl = activeTarget?.imageUrl || CAMERA_FEED_SCENE_URL;
  const canWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const zoomPercent = Math.round((DEFAULT_FOV / fov) * 100);
  const nextPlace = targets.length > 1 ? targets[(activeTargetIndex + 1) % targets.length] : null;

  // Max 2 clean, well-spaced floating AR pins — hidden automatically whenever story/detail is open!
  const showFloatingPins = isTargetMode && !is360Immersive && !guideExpanded && !arPinInfo && Boolean(activeTarget);
  const firstInfoHotspot = activeTarget?.hotspots?.find((h) => h.kind === 'info') ?? null;

  return (
    <div className="min-h-screen max-w-lg md:max-w-2xl lg:max-w-3xl mx-auto relative flex flex-col justify-between overflow-hidden bg-slate-950 text-slate-200 md:border-x md:border-slate-800/60">
      {/* Live Device Camera or Real San Lorenzo Backdrop (Guía AR / Scan / Error) */}
      {(!isTargetMode || !is360Immersive) && (
        liveCameraActive && liveStream ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <ResilientImage
            src={backgroundPreviewUrl}
            alt={activeTarget ? `Vista real de ${activeTarget.title}` : 'Vista de San Lorenzo, Tarija'}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )
      )}

      {/* Real WebGL Spherical 360° Viewer (Three.js, lazy-loaded only when entering 360°) */}
      {isTargetMode && is360Immersive && activeTarget && (
        <Suspense
          fallback={
            <div className="absolute inset-0 w-full h-full z-0">
              <ResilientImage
                src={activeTarget.imageUrl}
                alt={`Cargando vista 360° de ${activeTarget.title}`}
                className="w-full h-full object-cover opacity-70"
              />
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-950/85 border border-sky-500/40 px-4 py-1.5 text-xs font-medium text-sky-200 backdrop-blur-md">
                Cargando visor 360°…
              </span>
            </div>
          }
        >
          <Sphere360Viewer
            imageUrl={activeTarget.imageUrl}
            hotspots={activeHotspots}
            selectedHotspotId={selectedHotspotId}
            yawRef={yawRef}
            pitchRef={pitchRef}
            fov={fov}
            motionEnabled={motionEnabled}
            autoRotate={autoRotate}
            placingHotspot={placingHotspot}
            onFovChange={setFov}
            onAzimuthChange={setAzimuthDeg}
            onHotspotClick={handleHotspotClick}
            onPlaceHotspot={handlePlaceHotspot}
            onTapEmpty={() => setSelectedHotspotId(null)}
          />
        </Suspense>
      )}

      {/* Subtle AR Viewfinder Corners + Max 2 Clean Floating Pins (never overlap story!) */}
      {showFloatingPins && (
        <>
          <div className="pointer-events-none absolute inset-x-5 top-20 bottom-44 z-10">
            <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-sky-400/60 rounded-tl-xl" />
            <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-sky-400/60 rounded-tr-xl" />
            <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-sky-400/60 rounded-bl-xl" />
            <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-sky-400/60 rounded-br-xl" />
          </div>

          <div className="pointer-events-none absolute inset-x-4 top-22 z-20 flex items-center justify-between gap-2">
            {firstInfoHotspot ? (
              <button
                type="button"
                onClick={() =>
                  setArPinInfo({
                    label: firstInfoHotspot.label,
                    description: firstInfoHotspot.description,
                  })
                }
                className="pointer-events-auto guide-float inline-flex items-center gap-1.5 rounded-full bg-slate-950/80 border border-sky-400/75 px-3 py-1.5 text-xs font-semibold text-sky-100 shadow-lg backdrop-blur-md hover:bg-sky-500/25 cursor-pointer max-w-[52%]"
              >
                <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0 animate-pulse" />
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{firstInfoHotspot.label}</span>
              </button>
            ) : (
              <span />
            )}

            {nextPlace && (
              <button
                type="button"
                onClick={() => {
                  stepPlace(1);
                  triggerSceneToast(`Punto descubierto: ${nextPlace.title}`);
                }}
                className="pointer-events-auto guide-float inline-flex items-center gap-1.5 rounded-full bg-orange-500/90 border border-orange-200/80 px-3 py-1.5 text-xs font-semibold text-white shadow-lg shadow-orange-500/30 backdrop-blur-md hover:bg-orange-400 cursor-pointer max-w-[44%]"
              >
                {discoveredIds.includes(nextPlace.id) ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-200" aria-hidden="true" />
                ) : (
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{shortPlaceName(nextPlace.title, activeTargetIndex + 1)}</span>
              </button>
            )}
          </div>
        </>
      )}

      {/* Camera Flash Effect on Photo Capture */}
      {cameraFlash && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 bg-white/85 transition-opacity duration-150"
        />
      )}

      {/* Subtle top/bottom legibility scrims (lighter so the real place shines through!) */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-slate-950/80 to-transparent pointer-events-none z-10" />
      <div className="absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-transparent pointer-events-none z-10" />

      {/* Minimal Top Bar: Inicio | Cámara | 360° (single 360° button on screen!) */}
      <header className="relative z-20 px-4 pt-4 pb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopLiveCamera();
            onBack();
          }}
          className="min-h-10 px-3 py-1.5 rounded-xl bg-slate-900/80 backdrop-blur-md text-slate-200 border border-slate-700/80 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium transition-colors hover:bg-slate-800 hover:text-white cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{adminMode ? 'Editar' : 'Inicio'}</span>
        </button>

        {/* Discreet compass pill in 360° mode */}
        {isTargetMode && is360Immersive && hudVisible && (
          <span className="px-2.5 py-1 rounded-full bg-slate-950/75 backdrop-blur-md border border-slate-700/70 font-mono text-[11px] text-sky-300 tabular-nums">
            {azimuthDeg}° · 360°
          </span>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {showLiveCamToggle && (
            <button
              type="button"
              onClick={liveCameraActive ? stopLiveCamera : () => void requestLiveCamera()}
              aria-label={liveCameraActive ? 'Usar foto del lugar' : 'Activar cámara real'}
              className={`min-h-10 px-3 py-1.5 rounded-xl backdrop-blur-md border inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                liveCameraActive
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/60'
                  : 'bg-slate-900/80 text-sky-300 border-sky-500/40 hover:bg-sky-950/50'
              }`}
            >
              {liveCameraActive ? (
                <>
                  <VideoOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Cámara activa</span>
                </>
              ) : (
                <>
                  <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Cámara</span>
                </>
              )}
            </button>
          )}

          {isTargetMode && (
            <button
              type="button"
              onClick={() => setIs360Immersive((prev) => !prev)}
              className="min-h-10 px-3 py-1.5 rounded-xl bg-slate-900/80 backdrop-blur-md text-orange-300 border border-orange-500/45 hover:bg-orange-500/15 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {is360Immersive ? (
                <>
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Guía AR</span>
                </>
              ) : (
                <>
                  <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>360°</span>
                </>
              )}
            </button>
          )}

          {isTargetMode && is360Immersive && (
            <button
              type="button"
              onClick={() => setHudVisible((prev) => !prev)}
              aria-label={hudVisible ? 'Ocultar controles' : 'Mostrar controles'}
              title={hudVisible ? 'Ocultar controles' : 'Mostrar controles'}
              className="w-10 h-10 rounded-xl bg-slate-900/80 backdrop-blur-md text-slate-300 border border-slate-700/80 inline-flex items-center justify-center transition-colors hover:border-sky-400/60 hover:text-white cursor-pointer"
            >
              {hudVisible ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
            </button>
          )}

          {adminMode && isTargetMode && is360Immersive && (
            <button
              type="button"
              onClick={() => {
                setSelectedHotspotId(null);
                setPlacingHotspot((prev) => !prev);
              }}
              aria-pressed={placingHotspot}
              aria-label={placingHotspot ? 'Cancelar colocación de punto' : 'Añadir punto de interés 360°'}
              className={`min-h-10 px-2.5 rounded-xl backdrop-blur-md border inline-flex items-center gap-1 text-xs font-medium transition-colors cursor-pointer ${
                placingHotspot
                  ? 'bg-orange-500 text-white border-orange-300'
                  : 'bg-slate-900/80 text-orange-300 border-orange-500/40'
              }`}
            >
              <MapPinPlus className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">{placingHotspot ? 'Toca 360°' : 'Punto'}</span>
            </button>
          )}

          {adminMode && (
            <button
              type="button"
              onClick={handleDownloadMind}
              aria-label="Descargar archivo .mind"
              className="w-10 h-10 rounded-xl bg-slate-900/80 backdrop-blur-md text-slate-300 border border-slate-700/80 inline-flex items-center justify-center cursor-pointer"
            >
              {savedMind ? (
                <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Download className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </header>

      {/* Scene Transition Toast */}
      {sceneToast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-slide-up fixed top-18 left-1/2 -translate-x-1/2 z-40 rounded-full bg-slate-900/95 border border-sky-500/40 px-4 py-1.5 text-xs font-medium text-sky-200 shadow-xl backdrop-blur-md"
        >
          {sceneToast}
        </div>
      )}

      {/* Placement Mode Banner (Admin) */}
      {placingHotspot && isTargetMode && is360Immersive && (
        <div className="relative z-20 mx-auto mt-1 px-4">
          <div className="animate-fade-slide-up inline-flex items-center gap-2 rounded-full bg-orange-500/20 border border-orange-400/60 backdrop-blur-md px-4 py-1.5 text-xs font-medium text-orange-200">
            <MapPinPlus className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
            <span>Toca cualquier lugar del 360° para fijar un punto</span>
          </div>
        </div>
      )}

      {/* Center Stage: completely breathable by default! */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-end px-4 py-3 gap-2.5 pointer-events-none">
        {/* Tapped Floating Pin Info Bubble (Guía AR) */}
        {isTargetMode && !is360Immersive && arPinInfo && (
          <div className="pointer-events-auto animate-fade-slide-up w-full max-w-md rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-sky-400/50 px-4 py-3 shadow-xl flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                {arPinInfo.label}
              </span>
              <p className="mt-1 text-xs sm:text-sm text-slate-200 leading-relaxed">
                {arPinInfo.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setArPinInfo(null)}
              aria-label="Cerrar detalle del punto"
              className="w-7 h-7 rounded-lg bg-slate-800 text-slate-300 hover:text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Selected 360° Hotspot Info Card */}
        {isTargetMode && is360Immersive && selectedHotspot && activeTarget && (
          <div
            role="dialog"
            aria-label={`Información de ${selectedHotspot.label}`}
            className="pointer-events-auto animate-fade-slide-up my-auto w-full max-w-sm rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-sky-500/40 p-4 shadow-2xl flex flex-col gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 inline-flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white truncate">{selectedHotspot.label}</h3>
                  <span className="text-[11px] text-slate-400">San Lorenzo · Historia</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHotspotId(null)}
                aria-label="Cerrar ficha"
                className="w-8 h-8 rounded-lg border border-slate-700/80 bg-slate-800/80 text-slate-300 inline-flex items-center justify-center hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {selectedHotspot.description && (
              <p className="text-sm text-slate-200 leading-relaxed text-pretty">
                {selectedHotspot.description}
              </p>
            )}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800">
              {adminMode ? (
                <button
                  type="button"
                  onClick={() => {
                    onRemoveHotspot(activeTarget.id, selectedHotspot.id);
                    setSelectedHotspotId(null);
                    triggerSceneToast('Punto eliminado');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Eliminar
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setSelectedHotspotId(null)}
                className="rounded-xl bg-sky-500/15 border border-sky-500/30 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/25 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

        {/* Scan Mode Banner */}
        {simMode.kind === 'scan' && (
          <div className="pointer-events-auto my-auto max-w-xs rounded-2xl bg-slate-900/90 backdrop-blur-md border border-slate-700/80 px-5 py-5 text-center flex flex-col items-center gap-3">
            <QrCode className="w-8 h-8 text-sky-400" aria-hidden="true" />
            <p className="text-sm font-semibold text-white text-balance">
              Apunta la cámara a un punto de San Lorenzo
            </p>
            <button
              type="button"
              onClick={liveCameraActive ? stopLiveCamera : () => void requestLiveCamera()}
              className="min-h-10 px-4 py-2 rounded-xl bg-sky-500/15 text-sky-300 border border-sky-500/30 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-sky-500/25 cursor-pointer"
            >
              {liveCameraActive ? <VideoOff className="w-4 h-4" aria-hidden="true" /> : <Video className="w-4 h-4" aria-hidden="true" />}
              <span>{liveCameraActive ? 'Usar vista demo' : 'Activar cámara real'}</span>
            </button>
          </div>
        )}

        {/* Camera Error Card */}
        {simMode.kind === 'err' && (
          <div className="pointer-events-auto my-auto max-w-xs rounded-2xl bg-rose-950/90 backdrop-blur-md border border-rose-500/40 px-5 py-5 text-center flex flex-col items-center gap-3">
            <VideoOff className="w-8 h-8 text-rose-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-rose-200">No se pudo abrir la cámara</h2>
            <p className="text-xs text-rose-300/90 text-pretty">
              Asegúrate de abrir por https:// y permitir acceso a la cámara, o continúa con la vista demostrativa.
            </p>
            <button
              type="button"
              onClick={() => setSimMode({ kind: 'target', index: 0 })}
              className="min-h-10 px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-semibold hover:bg-orange-400 cursor-pointer"
            >
              Continuar con demo
            </button>
          </div>
        )}

        {/* Compact/Expandable Chapaco Guide (always cleanly anchored above shutter) */}
        {isTargetMode && !is360Immersive && activeTarget && (
          <ChapacoGuide
            target={activeTarget}
            expanded={guideExpanded}
            onToggleExpand={() => {
              setArPinInfo(null);
              setGuideExpanded((prev) => !prev);
            }}
            placeCounter={targets.length > 1 ? `${activeTargetIndex + 1}/${targets.length}` : undefined}
          />
        )}
      </main>

      {/* Bottom Controls: Clean & Uncluttered */}
      <footer className="relative z-20 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-2.5">
        {/* Guía AR Footer: Prev ‹  [ Photo Shutter ]  › Next */}
        {isTargetMode && !is360Immersive && activeTarget && (
          <div className="flex items-center justify-center gap-6">
            <button
              type="button"
              disabled={targets.length <= 1}
              onClick={() => stepPlace(-1)}
              aria-label="Lugar anterior"
              className="w-11 h-11 rounded-full bg-slate-900/80 backdrop-blur-md border border-slate-700/80 text-slate-200 hover:border-orange-400/60 hover:text-white disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={capturingPhoto}
              onClick={() => void handleCapturePhoto()}
              aria-label={`Sacar foto AR de ${activeTarget.title}`}
              title="Sacar Foto Postal AR"
              className="group relative w-16 h-16 rounded-full border-4 border-orange-400/90 bg-slate-950/60 backdrop-blur-md p-1.5 shadow-xl shadow-orange-500/30 active:scale-90 transition cursor-pointer disabled:opacity-50"
            >
              <span className="w-full h-full rounded-full bg-white group-hover:bg-orange-50 inline-flex items-center justify-center text-slate-950">
                <Camera className="w-6 h-6" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              disabled={targets.length <= 1}
              onClick={() => stepPlace(1)}
              aria-label="Siguiente lugar"
              className="w-11 h-11 rounded-full bg-slate-900/80 backdrop-blur-md border border-slate-700/80 text-slate-200 hover:border-orange-400/60 hover:text-white disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* 360° Mode Clean Bottom Dock (leaves entire 360° sphere unobstructed!) */}
        {isTargetMode && is360Immersive && activeTarget && hudVisible && (
          <div className="w-full max-w-md flex flex-col items-center gap-2 animate-fade-slide-up">
            {/* Sensor feedback only when an error/warning applies */}
            {motionSupported && motionStatus === 'insecure' && (
              <span role="status" className="rounded-xl bg-rose-950/90 border border-rose-500/40 px-3 py-1 text-xs text-rose-200 text-center">
                El giroscopio requiere <strong>https://</strong>.
              </span>
            )}
            {motionSupported && motionStatus === 'denied' && (
              <span role="status" className="rounded-xl bg-rose-950/90 border border-rose-500/40 px-3 py-1 text-xs text-rose-200 text-center">
                Permiso denegado. Arrastra con el dedo para girar 360°.
              </span>
            )}
            {motionSupported && motionStatus === 'unavailable' && (
              <span role="status" className="rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-1 text-xs text-slate-300 text-center">
                Sin giroscopio detectado. Arrastra con el dedo para girar.
              </span>
            )}

            {/* Single compact control bar: Motion + Zoom + AutoRotate */}
            <div className="flex items-center justify-center flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (motionEnabled) disableMotion();
                  else void enableMotion();
                }}
                disabled={!motionSupported || motionStatus === 'requesting'}
                aria-pressed={motionEnabled}
                className={
                  motionEnabled
                    ? 'min-h-10 px-3.5 py-1.5 rounded-full bg-emerald-500 text-slate-950 font-semibold border border-emerald-400 shadow-lg shadow-emerald-500/30 inline-flex items-center gap-1.5 text-xs cursor-pointer'
                    : 'min-h-10 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-sky-500 to-cyan-500 text-slate-950 font-semibold shadow-lg shadow-sky-500/25 inline-flex items-center gap-1.5 text-xs cursor-pointer disabled:opacity-50'
                }
              >
                {motionEnabled ? <Hand className="w-4 h-4" aria-hidden="true" /> : <Smartphone className="w-4 h-4" aria-hidden="true" />}
                <span>
                  {motionStatus === 'requesting'
                    ? 'Activando…'
                    : motionEnabled
                      ? 'Sensor activo'
                      : 'Mover celular'}
                </span>
              </button>

              <div className="inline-flex items-center rounded-full bg-slate-900/85 backdrop-blur-md border border-slate-700/80 p-0.5">
                <button
                  type="button"
                  onClick={() => adjustZoom(10)}
                  disabled={fov >= MAX_FOV}
                  aria-label="Alejar vista 360°"
                  className="w-9 h-9 rounded-full text-slate-200 hover:bg-slate-800 disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={recenter360}
                  aria-label="Centrar vista 360°"
                  className="px-2 h-9 rounded-full text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
                  <span className="font-mono text-[11px] tabular-nums">{zoomPercent}%</span>
                </button>
                <button
                  type="button"
                  onClick={() => adjustZoom(-10)}
                  disabled={fov <= MIN_FOV}
                  aria-label="Acercar vista 360°"
                  className="w-9 h-9 rounded-full text-slate-200 hover:bg-slate-800 disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setAutoRotate((prev) => !prev)}
                disabled={motionEnabled}
                aria-pressed={autoRotate}
                aria-label={autoRotate ? 'Pausar rotación automática' : 'Rotación automática'}
                className={`w-10 h-10 rounded-full backdrop-blur-md border inline-flex items-center justify-center cursor-pointer disabled:opacity-40 ${
                  autoRotate
                    ? 'bg-orange-500/25 text-orange-300 border-orange-400/60'
                    : 'bg-slate-900/85 text-slate-200 border-slate-700/80 hover:border-sky-400/60'
                }`}
              >
                {autoRotate ? <Pause className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>

            {/* Compact Place Switcher Row in 360° */}
            <div className="w-full rounded-2xl bg-slate-950/82 backdrop-blur-xl border border-slate-800 px-2 py-1.5 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={targets.length <= 1}
                onClick={() => stepPlace(-1)}
                aria-label="Lugar anterior"
                className="w-9 h-9 rounded-xl text-slate-300 hover:bg-slate-800 disabled:opacity-30 inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <div className="min-w-0 text-center">
                <h2 className="text-xs sm:text-sm font-semibold text-white truncate">{activeTarget.title}</h2>
                <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                  {activeTargetIndex + 1} / {targets.length}
                </span>
              </div>
              <button
                type="button"
                disabled={targets.length <= 1}
                onClick={() => stepPlace(1)}
                aria-label="Siguiente lugar"
                className="w-9 h-9 rounded-xl text-slate-300 hover:bg-slate-800 disabled:opacity-30 inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Technical State Switcher: shown ONLY in Admin Mode */}
        {adminMode && (
          <div
            className="w-full bg-slate-900/90 backdrop-blur-md rounded-xl border border-slate-800 p-1 flex items-center gap-1 overflow-x-auto no-scrollbar"
            role="tablist"
            aria-label="Simular estado de cámara"
          >
            {targets.map((target, idx) => {
              const active = simMode.kind === 'target' && simMode.index === idx;
              return (
                <button
                  key={target.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSimMode({ kind: 'target', index: idx });
                    recenter360();
                  }}
                  className={
                    active
                      ? 'flex-1 min-w-[72px] min-h-8 px-2 py-1 rounded-lg bg-orange-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap truncate'
                      : 'flex-1 min-w-[72px] min-h-8 px-2 py-1 rounded-lg text-slate-400 text-xs font-medium hover:bg-slate-800 cursor-pointer whitespace-nowrap truncate'
                  }
                >
                  {shortPlaceName(target.title, idx)}
                </button>
              );
            })}
            <button
              type="button"
              role="tab"
              aria-selected={simMode.kind === 'scan'}
              onClick={() => setSimMode({ kind: 'scan' })}
              className={
                simMode.kind === 'scan'
                  ? 'min-w-[68px] min-h-8 px-2 py-1 rounded-lg bg-sky-500/25 text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap'
                  : 'min-w-[68px] min-h-8 px-2 py-1 rounded-lg text-slate-400 text-xs font-medium hover:bg-slate-800 cursor-pointer whitespace-nowrap'
              }
            >
              Escanear
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={simMode.kind === 'err'}
              onClick={() => {
                stopLiveCamera();
                setSimMode({ kind: 'err' });
              }}
              className={
                simMode.kind === 'err'
                  ? 'min-w-[56px] min-h-8 px-2 py-1 rounded-lg bg-rose-500/25 text-rose-200 text-xs font-semibold cursor-pointer whitespace-nowrap'
                  : 'min-w-[56px] min-h-8 px-2 py-1 rounded-lg text-slate-400 text-xs font-medium hover:bg-slate-800 cursor-pointer whitespace-nowrap'
              }
            >
              Error
            </button>
          </div>
        )}
      </footer>

      {/* Captured AR Postcard Preview Modal */}
      {capturedPostcard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Postal AR de ${capturedPostcard.placeTitle}`}
          onClick={() => setCapturedPostcard(null)}
          className="animate-fade-slide-up fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-orange-500/40 bg-slate-900 p-4 flex flex-col gap-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">¡Postal AR capturada!</h3>
                <p className="text-xs text-emerald-400 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Sello desbloqueado en tu Pasaporte
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCapturedPostcard(null)}
                aria-label="Cerrar postal"
                className="w-9 h-9 rounded-xl border border-slate-700/80 bg-slate-800/80 text-slate-300 inline-flex items-center justify-center hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
              <img
                src={capturedPostcard.dataUrl}
                alt={`Postal AR de ${capturedPostcard.placeTitle}`}
                className="w-full max-h-[58vh] object-contain block"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  downloadPostcard(capturedPostcard.dataUrl, capturedPostcard.placeTitle);
                  triggerSceneToast('Foto guardada en tu dispositivo');
                }}
                className="flex-1 min-h-11 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-lg shadow-orange-500/25 cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Guardar foto
              </button>

              {canWebShare && (
                <button
                  type="button"
                  onClick={() => void handleSharePostcard()}
                  className="min-h-11 px-4 rounded-xl bg-sky-500/15 border border-sky-500/35 text-sky-300 hover:bg-sky-500/25 text-sm font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                  Compartir
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Hotspot Creation Modal (Admin mode) */}
      {draftAnchor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Nuevo punto de interés 360°"
          onClick={() => setDraftAnchor(null)}
          className="animate-fade-slide-up fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-500/30 text-orange-400 inline-flex items-center justify-center">
                  <MapPinPlus className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-white">Nuevo punto 360°</h3>
                  <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                    Ángulo {Math.round(draftAnchor.yaw)}° · Altura {Math.round(draftAnchor.yPct)}%
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDraftAnchor(null)}
                aria-label="Cancelar nuevo punto"
                className="w-9 h-9 rounded-xl border border-slate-700/80 bg-slate-800/80 text-slate-300 inline-flex items-center justify-center hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDraftKind('info')}
                className={`rounded-xl border px-3 py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  draftKind === 'info'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                Ficha informativa
              </button>
              <button
                type="button"
                disabled={otherTargets.length === 0}
                onClick={() => setDraftKind('portal')}
                className={`rounded-xl border px-3 py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40 disabled:pointer-events-none ${
                  draftKind === 'portal'
                    ? 'bg-orange-500/20 border-orange-400 text-orange-200'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                Salto a escena
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <label className="flex flex-col">
                <span className="text-xs text-slate-400 mb-1">Título del punto</span>
                <input
                  type="text"
                  value={draftLabel}
                  maxLength={HOTSPOT_LABEL_MAX}
                  onChange={(e) => setDraftLabel(e.target.value.slice(0, HOTSPOT_LABEL_MAX))}
                  placeholder={draftKind === 'portal' ? 'Ej. Ir a la Plaza Principal' : 'Ej. Torre Colonial — Siglo XVIII'}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-2 text-base sm:text-sm text-white placeholder:text-slate-500 focus:border-orange-500/60 focus:outline-none focus:ring-1 focus:ring-orange-500/30"
                />
              </label>

              {draftKind === 'portal' && otherTargets.length > 0 && (
                <label className="flex flex-col">
                  <span className="text-xs text-slate-400 mb-1">Escena destino</span>
                  <select
                    value={draftLinkTargetId}
                    onChange={(e) => setDraftLinkTargetId(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-2 text-base sm:text-sm text-white focus:border-orange-500/60 focus:outline-none"
                  >
                    {otherTargets.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title || t.fileName}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="flex flex-col">
                <span className="text-xs text-slate-400 mb-1">Descripción (opcional)</span>
                <textarea
                  rows={3}
                  value={draftDescription}
                  maxLength={HOTSPOT_DESC_MAX}
                  onChange={(e) => setDraftDescription(e.target.value.slice(0, HOTSPOT_DESC_MAX))}
                  placeholder="Historia, dato cultural o indicación para el visitante…"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-2 text-base sm:text-sm text-white placeholder:text-slate-500 focus:border-orange-500/60 focus:outline-none focus:ring-1 focus:ring-orange-500/30 resize-none"
                />
              </label>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDraftAnchor(null)}
                className="flex-1 rounded-xl border border-slate-700/80 bg-slate-900/80 py-2.5 text-sm text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!draftLabel.trim()}
                onClick={handleSaveHotspot}
                className="flex-1 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 disabled:opacity-40 disabled:pointer-events-none py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                Guardar punto
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
