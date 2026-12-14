import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Camera,
  Check,
  ChevronRight,
  Download,
  FileUp,
  Focus,
  ImagePlus,
  Images,
  MapPin,
  MoreHorizontal,
  RotateCcw,
  ScanLine,
  Sun,
  Trash2,
  TriangleAlert,
  X,
  ZoomIn,
} from 'lucide-react';
import { CompiledMindBundle, TargetItem } from '../types/ar';
import { downloadMindFile, parseImportedMindFile, processImageFile } from '../utils/mindCompiler';
import { LocationPickerModal } from './LocationPickerModal';
import { ResilientImage } from './ResilientImage';
import { SanLorenzoLogo } from './SanLorenzoLogo';
import type { MapPlace } from './PlacesMap';

interface EditorViewProps {
  targets: TargetItem[];
  isCompiled: boolean;
  compiledLabel: string;
  compiledBundle: CompiledMindBundle | null;
  statusBanner: { label: string; badge: string } | null;
  onAddTargets: (newTargets: TargetItem[]) => void;
  onRemoveTarget: (id: string) => void;
  onMoveTarget: (index: number, direction: -1 | 1) => void;
  onClearTargets: () => void;
  onUpdateTarget: (id: string, patch: Partial<Pick<TargetItem, 'title' | 'subtitle'>>) => void;
  onUpdateTargetLocation: (id: string, coords: { lat: number; lng: number } | null) => void;
  onRestoreDefaults: () => void;
  onImportMind: (bundle: CompiledMindBundle) => void;
  onStartCompile: () => void;
  onOpenCamera: () => void;
  onBackToExplore?: () => void;
}

// ---- Upload hardening -------------------------------------------------------
const ALLOWED_IMAGE_TYPES: Record<string, readonly string[]> = {
  'image/png': ['png'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/webp': ['webp'],
};
const MAX_IMAGE_BYTES = 25 * 1024 * 1024; // 25 MB before downscale to 1000 px
const MAX_MIND_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_DIMENSION = 1000;
const TITLE_MAX = 60;
const SUBTITLE_MAX = 140;

function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

function isAllowedImage(file: File): boolean {
  const exts = ALLOWED_IMAGE_TYPES[file.type];
  return Boolean(exts) && exts.includes(fileExtension(file.name)) && file.size > 0 && file.size <= MAX_IMAGE_BYTES;
}

function isAllowedMind(file: File): boolean {
  return fileExtension(file.name) === 'mind' && file.size > 0 && file.size <= MAX_MIND_BYTES;
}

// ---- Shared class strings ---------------------------------------------------
// El taller tiene su propio lenguaje: superficies mates, ángulos vivos y
// controles densos. Nada de desenfoque ni de sombras blandas.
const benchCard = 'bg-[#17181f] border border-rule-soft rounded-lg';
const iconBtn =
  'min-w-8 min-h-8 inline-flex items-center justify-center rounded-md border border-rule bg-[#17181f] text-ink-dim transition-colors hover:bg-night-3 hover:text-ink disabled:opacity-30 disabled:pointer-events-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-adobe-soft';
const inputCls =
  'w-full rounded-md border border-rule bg-[#12131a] px-2.5 py-1.5 text-[13px] text-ink placeholder:text-ink-faint transition-colors focus:border-adobe/70 focus:outline-none';
const ctaCls =
  'w-full min-h-11 px-4 rounded-md bg-adobe hover:bg-adobe-soft disabled:opacity-50 disabled:pointer-events-none text-white font-semibold flex items-center justify-center gap-2 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-adobe-soft';

export const EditorView: React.FC<EditorViewProps> = ({
  targets,
  isCompiled,
  compiledLabel,
  compiledBundle,
  statusBanner,
  onAddTargets,
  onRemoveTarget,
  onMoveTarget,
  onClearTargets,
  onUpdateTarget,
  onUpdateTargetLocation,
  onRestoreDefaults,
  onImportMind,
  onStartCompile,
  onOpenCamera,
  onBackToExplore,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<TargetItem | null>(null);
  const [locationTarget, setLocationTarget] = useState<TargetItem | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const addImagesRef = useRef<HTMLInputElement>(null);
  const importMindRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const count = targets.length;
  const allWithinLimit = targets.every((t) => Math.max(t.width, t.height) <= MAX_DIMENSION);
  const mappedPlaces = useMemo<MapPlace[]>(
    () =>
      targets
        .map((target, index) => ({ target, index }))
        .filter(
          (place) =>
            typeof place.target.lat === 'number' && typeof place.target.lng === 'number'
        ),
    [targets]
  );
  const primaryLabel = isCompiled ? 'Abrir cámara AR' : 'Compilar y abrir cámara';
  const primaryAction = isCompiled ? onOpenCamera : onStartCompile;

  // Close the contextual menu on outside click.
  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [menuOpen]);

  // Escape closes any open overlay.
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      setGuideOpen(false);
      setConfirmClearOpen(false);
      setPreviewTarget(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Drop the preview if its target is removed.
  useEffect(() => {
    if (previewTarget && !targets.some((t) => t.id === previewTarget.id)) {
      setPreviewTarget(null);
    }
  }, [targets, previewTarget]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const all = Array.from(fileList);
    const imageFiles = all.filter(isAllowedImage);
    const rejected = all.length - imageFiles.length;
    setImportError(
      rejected > 0
        ? `${rejected} ${rejected === 1 ? 'archivo no válido fue ignorado' : 'archivos no válidos fueron ignorados'} (solo PNG, JPG o WEBP de hasta 25 MB).`
        : null
    );
    if (imageFiles.length === 0) {
      if (addImagesRef.current) addImagesRef.current.value = '';
      return;
    }

    setIsProcessingFiles(true);
    try {
      const processed = await Promise.all(imageFiles.map((file) => processImageFile(file)));
      onAddTargets(processed);
    } finally {
      setIsProcessingFiles(false);
      if (addImagesRef.current) {
        addImagesRef.current.value = '';
      }
    }
  };

  const handleImportMindChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    if (!isAllowedMind(file)) {
      setImportError('Archivo no válido: selecciona un .mind de hasta 50 MB.');
      if (importMindRef.current) importMindRef.current.value = '';
      return;
    }
    try {
      const { bundle } = await parseImportedMindFile(file);
      onImportMind(bundle);
    } catch {
      setImportError('No se pudo leer el archivo .mind seleccionado.');
    } finally {
      if (importMindRef.current) {
        importMindRef.current.value = '';
      }
    }
  };

  const handleDownloadMind = () => {
    downloadMindFile(compiledBundle, targets);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1600);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFilesSelected(e.dataTransfer.files);
  };

  const openMindPicker = () => {
    setMenuOpen(false);
    importMindRef.current?.click();
  };

  const statusPill = (
    <span
      className={`sl-chip max-w-[60%] ${
        isCompiled ? '!text-sun !border-sun/40' : '!text-ink-faint'
      }`}
    >
      <span className="truncate">{isCompiled ? compiledLabel || 'Target listo' : 'Sin compilar'}</span>
    </span>
  );

  const downloadButton = isCompiled && (
    <button
      type="button"
      onClick={handleDownloadMind}
      aria-label="Descargar archivo .mind"
      className="shrink-0 min-h-10 px-3 rounded-md border border-rule bg-[#17181f] text-ink inline-flex items-center justify-center gap-1.5 text-[13px] font-medium transition-colors hover:bg-night-3 cursor-pointer"
    >
      {savedFeedback ? <Check className="w-4 h-4 text-sun" /> : <Download className="w-4 h-4" />}
      <span>{savedFeedback ? 'Guardado' : '.mind'}</span>
    </button>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#0f1016] text-ink font-body">
      {/* Hidden .mind picker shared by header button and menu */}
      <input
        ref={importMindRef}
        type="file"
        accept=".mind"
        onChange={handleImportMindChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      {/* ---------- Header ---------- */}
      <header className="sticky top-0 z-30 bg-[#0f1016] border-b border-rule-soft">
        <div className="max-w-6xl mx-auto px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {onBackToExplore && (
              <button
                type="button"
                onClick={onBackToExplore}
                aria-label="Volver al inicio de San Lorenzo AR"
                className={iconBtn}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <SanLorenzoLogo />
            <div className="flex flex-col min-w-0">
              <h1 className="font-display text-[17px] font-semibold leading-none text-ink truncate">
                Taller de prencompresión
              </h1>
              <span className="mt-1.5 text-[11px] leading-none text-ink-faint truncate">
                Probador AR. San Lorenzo, Tarija.
              </span>
              <span className="mt-1 text-[11px] leading-none text-ink-dim tabular-nums truncate">
                {count} {count === 1 ? 'imagen cargada' : 'imágenes cargadas'}. Máximo {MAX_DIMENSION} px.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openMindPicker}
              className="hidden sm:inline-flex items-center gap-1.5 bg-[#17181f] hover:bg-night-3 border border-rule text-ink rounded-md px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer"
            >
              <FileUp className="w-4 h-4" />
              Importar .mind
            </button>

            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Más opciones"
                className={iconBtn}
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="animate-fade-slide-up absolute right-0 mt-2 w-60 rounded-lg border border-rule bg-[#17181f] shadow-2xl shadow-black/50 p-1"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={openMindPicker}
                    className="w-full flex items-center gap-3 rounded-md px-3 py-2 text-[13px] text-ink hover:bg-night-3 cursor-pointer"
                  >
                    <FileUp className="w-4 h-4 text-valley-soft" />
                    Importar archivo .mind
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setGuideOpen(true);
                    }}
                    className="w-full flex items-center gap-3 rounded-md px-3 py-2 text-[13px] text-ink hover:bg-night-3 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-valley-soft" />
                    Guía de escaneo AR
                  </button>
                  <div className="my-1 h-px bg-rule-soft" />
                  <button
                    type="button"
                    role="menuitem"
                    disabled={count === 0}
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmClearOpen(true);
                    }}
                    className="w-full flex items-center gap-3 rounded-md px-3 py-2 text-[13px] text-brick hover:bg-brick/10 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Limpiar proyecto
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ---------- Main layout ---------- */}
      <div className="max-w-6xl mx-auto px-4 py-6 pb-36 lg:pb-10 flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
        {/* Left column: images */}
        <main className="lg:col-span-8 flex flex-col gap-5 min-w-0">
          {/* Dropzone */}
          <section aria-label="Agregar imágenes objetivo">
            <label
              className="block cursor-pointer"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <input
                ref={addImagesRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                onChange={(e) => void handleFilesSelected(e.target.files)}
                className="sr-only"
              />
              <div
                className={`flex items-center justify-between gap-4 rounded-lg border border-dashed p-3.5 transition-colors ${
                  isDragging
                    ? 'border-valley-soft bg-valley-deep/40'
                    : 'border-rule bg-[#17181f] hover:border-valley/60 hover:bg-[#1b1c25]'
                }`}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="w-9 h-9 rounded-md bg-valley/12 border border-valley/30 text-valley-soft inline-flex items-center justify-center shrink-0">
                    <ImagePlus className="w-5 h-5" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="text-ink font-semibold text-[14px]">
                      {isProcessingFiles ? 'Procesando imágenes…' : 'Agregar imágenes'}
                    </span>
                    <span className="text-ink-dim text-[12px] truncate">
                      PNG, JPG o panorámica para ver en 360°
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-valley-soft shrink-0" />
              </div>
            </label>
          </section>

          {importError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-brick/30 bg-brick/10 px-3 py-2.5 text-[13px] text-brick"
            >
              <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0" />
              <span className="flex-1">{importError}</span>
              <button
                type="button"
                onClick={() => setImportError(null)}
                aria-label="Cerrar aviso"
                className="text-brick hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {statusBanner && (
            <section aria-live="polite" className={`${benchCard} p-4 flex flex-col gap-2`}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-ink">{statusBanner.label}</span>
                <span className="font-mono text-sm text-sun tabular-nums">{statusBanner.badge}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-night-3 overflow-hidden">
                <div className="h-full w-full rounded-full bg-gradient-to-r from-sun to-sun" />
              </div>
            </section>
          )}

          {/* Target list */}
          <section aria-label="Lista de imágenes" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-[19px] font-semibold text-ink">
                Imágenes objetivo
                <span className="ml-2 text-[13px] text-ink-faint tabular-nums">{count}</span>
              </h2>
              {statusPill}
            </div>

            {count > 0 ? (
              <ul className="flex flex-col gap-2">
                {targets.map((target, index) => {
                  const descriptor = compiledBundle?.descriptors.find((d) => d.id === target.id);
                  const hasCoords =
                    typeof target.lat === 'number' && typeof target.lng === 'number';
                  return (
                    <li
                      key={target.id}
                      className="bg-[#17181f] border border-rule-soft rounded-lg p-3 flex flex-col gap-3 transition-colors hover:border-rule"
                    >
                      {/* Card top bar */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="shrink-0 w-6 text-[12px] font-semibold text-ink-faint tabular-nums">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <span
                            className="truncate max-w-[120px] sm:max-w-xs text-[13px] text-ink-dim"
                            title={target.fileName}
                          >
                            {target.fileName}
                          </span>
                          <span className="hidden sm:inline shrink-0 text-[11px] text-ink-faint tabular-nums">
                            {target.width}×{target.height}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => onMoveTarget(index, -1)}
                            aria-label={`Mover imagen ${index + 1} arriba`}
                            className={iconBtn}
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={index === count - 1}
                            onClick={() => onMoveTarget(index, 1)}
                            aria-label={`Mover imagen ${index + 1} abajo`}
                            className={iconBtn}
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveTarget(target.id)}
                            aria-label={`Quitar imagen ${index + 1}`}
                            className={`${iconBtn} text-brick hover:text-brick hover:bg-brick/10 hover:border-brick/40`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Card body */}
                      <div className="grid grid-cols-[72px_1fr] sm:grid-cols-[92px_1fr] gap-3 items-start">
                        <div className="flex flex-col gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewTarget(target)}
                            aria-label={`Ampliar vista previa de ${target.title || target.fileName}`}
                            className="group relative aspect-[3/4] w-full overflow-hidden rounded-md border border-rule bg-night cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-adobe-soft"
                          >
                            <ResilientImage
                              src={target.imageUrl}
                              alt={`Miniatura de ${target.title || target.fileName}`}
                              fallbackLabel={`#${index + 1}`}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-night/60 opacity-0 transition-opacity group-hover:opacity-100">
                              <ZoomIn className="w-4 h-4 text-ink" />
                            </span>
                          </button>
                          <span className="sm:hidden text-center text-[10.5px] text-ink-faint tabular-nums">
                            {target.width}×{target.height}
                          </span>
                        </div>

                        <div className="flex flex-col gap-2.5 min-w-0">
                          <label className="flex flex-col">
                            <span className="sl-eyebrow mb-1">Nombre visible</span>
                            <input
                              type="text"
                              value={target.title ?? ''}
                              maxLength={TITLE_MAX}
                              onChange={(e) =>
                                onUpdateTarget(target.id, { title: e.target.value.slice(0, TITLE_MAX) })
                              }
                              placeholder="Nombre de la imagen"
                              className={inputCls}
                            />
                          </label>
                          <label className="flex flex-col">
                            <span className="sl-eyebrow mb-1">Texto opcional</span>
                            <input
                              type="text"
                              value={target.subtitle ?? ''}
                              maxLength={SUBTITLE_MAX}
                              onChange={(e) =>
                                onUpdateTarget(target.id, { subtitle: e.target.value.slice(0, SUBTITLE_MAX) })
                              }
                              placeholder="Descripción breve al detectar"
                              className={inputCls}
                            />
                          </label>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {hasCoords ? (
                              <>
                                <span className="sl-chip !text-valley-soft">
                                  <MapPin className="w-3 h-3" aria-hidden="true" />
                                  {target.lat!.toFixed(4)}, {target.lng!.toFixed(4)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setLocationTarget(target)}
                                  className="sl-chip !text-ink-dim hover:!text-ink hover:!border-valley-soft/60 transition-colors cursor-pointer"
                                >
                                  Cambiar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onUpdateTargetLocation(target.id, null)}
                                  className="sl-chip !text-brick hover:!border-brick/50 transition-colors cursor-pointer"
                                >
                                  Quitar
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setLocationTarget(target)}
                                className="inline-flex items-center gap-1 rounded-md border border-dashed border-rule px-1.5 py-0.5 text-[11px] font-semibold text-ink-dim hover:text-valley-soft hover:border-valley-soft/60 transition-colors cursor-pointer"
                              >
                                <MapPin className="w-3 h-3" aria-hidden="true" />
                                Ubicar en el mapa
                              </button>
                            )}
                            {descriptor && (
                              <>
                                <span className="sl-chip !text-valley-soft">
                                  {descriptor.featurePoints} pts
                                </span>
                                <span className="sl-chip !text-sun">
                                  {descriptor.contrastScore}% contraste
                                </span>
                              </>
                            )}
                            {target.hotspots && target.hotspots.length > 0 && (
                              <span className="sl-chip !text-adobe-soft">
                                <MapPin className="w-3 h-3" aria-hidden="true" />
                                {target.hotspots.length}{' '}
                                {target.hotspots.length === 1 ? 'punto 360°' : 'puntos 360°'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className={`${benchCard} p-8 flex flex-col items-center text-center gap-3`}>
                <span className="w-11 h-11 rounded-md bg-night-3 text-ink-faint inline-flex items-center justify-center">
                  <Images className="w-5 h-5" />
                </span>
                <p className="text-ink font-semibold text-[15px]">No hay imágenes cargadas</p>
                <p className="text-[13px] text-ink-dim max-w-xs leading-relaxed">
                  Agrega una o más imágenes con buen contraste, o importa un archivo .mind
                  compilado.
                </p>
                <button
                  type="button"
                  onClick={onRestoreDefaults}
                  className="mt-1 sl-btn sl-btn--quiet"
                >
                  <RotateCcw className="w-4 h-4" />
                  Cargar ejemplos
                </button>
              </div>
            )}
          </section>
        </main>

        {/* Right column: control panel (desktop) */}
        <aside className="hidden lg:flex lg:col-span-4 sticky top-24 flex-col gap-4">
          <div className={`${benchCard} p-5 flex flex-col gap-5`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[17px] font-semibold text-ink">Panel de control</h2>
              {statusPill}
            </div>

            {/* Simulated AR viewfinder */}
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-rule bg-night">
              {targets[0] ? (
                <ResilientImage
                  src={targets[0].imageUrl}
                  alt="Vista previa del primer objetivo"
                  className="absolute inset-0 h-full w-full object-cover opacity-60"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-ink-faint">
                  <ScanLine className="w-10 h-10" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-night/80 via-transparent to-night/40" />
              <div className="absolute inset-6">
                <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-valley-soft rounded-tl-md" />
                <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-valley-soft rounded-tr-md" />
                <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-valley-soft rounded-bl-md" />
                <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-valley-soft rounded-br-md" />
              </div>
              <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-night/80 border border-rule/80 px-2.5 py-0.5 text-[11px] text-ink-dim">
                Visor AR · vista previa
              </span>
            </div>

            {/* Checklist */}
            <ul className="flex flex-col gap-2.5 text-sm">
              <ChecklistItem ok={count > 0} label={`${count} ${count === 1 ? 'imagen cargada' : 'imágenes cargadas'}`} />
              <ChecklistItem ok={count > 0 && allWithinLimit} label={`Resolución óptima (máx. ${MAX_DIMENSION} px)`} />
              <ChecklistItem ok={isCompiled} label={`Estado: ${isCompiled ? 'Compilado' : 'Sin compilar'}`} />
            </ul>

            <div className="flex items-stretch gap-2">
              <button type="button" disabled={count === 0} onClick={primaryAction} className={ctaCls}>
                <Camera className="w-5 h-5" />
                {primaryLabel}
              </button>
              {downloadButton}
            </div>
          </div>
        </aside>
      </div>

      {/* ---------- Mobile dock ---------- */}
      <footer className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0f1016] border-t border-rule-soft px-4 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="max-w-6xl mx-auto">
          <p className="text-[11px] text-ink-faint text-center mb-2">
            {count === 0
              ? 'Agrega imágenes para comenzar'
              : isCompiled
                ? `Compilado · ${count} ${count === 1 ? 'objetivo' : 'objetivos'}`
                : `Listo para compilar · ${count} ${count === 1 ? 'objetivo' : 'objetivos'}`}
          </p>
          <div className="flex items-stretch gap-2">
            <button type="button" disabled={count === 0} onClick={primaryAction} className={ctaCls}>
              <Camera className="w-5 h-5" />
              {primaryLabel}
            </button>
            {downloadButton}
          </div>
        </div>
      </footer>

      {/* ---------- Preview lightbox ---------- */}
      {previewTarget && (
        <Overlay label={`Vista previa de ${previewTarget.title || previewTarget.fileName}`} onClose={() => setPreviewTarget(null)}>
          <div className="w-full max-w-xl overflow-hidden rounded-lg border border-rule bg-[#17181f] flex flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3">
              <div className="min-w-0">
                <h3 className="truncate font-semibold text-white">{previewTarget.title || previewTarget.fileName}</h3>
                <p className="truncate font-mono text-xs text-ink-dim tabular-nums">
                  {previewTarget.width}×{previewTarget.height} · {previewTarget.fileName}
                </p>
              </div>
              <button type="button" onClick={() => setPreviewTarget(null)} aria-label="Cerrar vista previa" className={iconBtn}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex max-h-[70vh] items-center justify-center overflow-auto bg-night p-3">
              <ResilientImage
                src={previewTarget.imageUrl}
                alt={previewTarget.title || previewTarget.fileName}
                className="max-h-[65vh] max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </Overlay>
      )}

      {/* ---------- AR scanning guide ---------- */}
      {guideOpen && (
        <Overlay label="Guía de escaneo AR" onClose={() => setGuideOpen(false)}>
          <div className="w-full max-w-md rounded-lg border border-rule bg-[#17181f] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 font-semibold text-white">
                <BookOpen className="w-5 h-5 text-valley-soft" />
                Guía de escaneo AR
              </h3>
              <button type="button" onClick={() => setGuideOpen(false)} aria-label="Cerrar guía" className={iconBtn}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="flex flex-col gap-3 text-sm text-ink-dim">
              <GuideTip icon={<Sun className="w-4 h-4" />} title="Buena iluminación">
                Evita reflejos y sombras fuertes sobre la imagen impresa.
              </GuideTip>
              <GuideTip icon={<Focus className="w-4 h-4" />} title="Enfoque estable">
                Mantén el celular a 20–40 cm y quieto un par de segundos.
              </GuideTip>
              <GuideTip icon={<ScanLine className="w-4 h-4" />} title="Imágenes con detalle">
                Prefiere fotos con bordes y texturas; las superficies lisas se detectan peor.
              </GuideTip>
              <GuideTip icon={<ImagePlus className="w-4 h-4" />} title="Resolución adecuada">
                Las imágenes se reducen a {MAX_DIMENSION} px; no hace falta subir archivos enormes.
              </GuideTip>
            </ul>
            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="w-full rounded-xl bg-valley/15 border border-valley/30 py-2.5 text-sm font-medium text-valley-soft hover:bg-valley/25 cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </Overlay>
      )}

      {/* ---------- Clear confirmation ---------- */}
      {confirmClearOpen && (
        <Overlay label="Confirmar limpieza del proyecto" onClose={() => setConfirmClearOpen(false)}>
          <div className="w-full max-w-sm rounded-lg border border-rule bg-[#17181f] p-5 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 shrink-0 rounded-xl bg-brick/15 text-brick inline-flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-semibold text-white">¿Limpiar proyecto?</h3>
                <p className="mt-1 text-sm text-ink-dim">
                  Se quitarán las {count} {count === 1 ? 'imagen' : 'imágenes'} y la compilación actual. Esta acción no se puede deshacer.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="flex-1 rounded-xl border border-rule/80 bg-night-2/80 py-2.5 text-sm text-ink hover:bg-night-3 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearTargets();
                  setConfirmClearOpen(false);
                }}
                className="flex-1 rounded-xl bg-brick py-2.5 text-sm font-semibold text-white hover:bg-brick cursor-pointer"
              >
                Sí, limpiar
              </button>
            </div>
          </div>
        </Overlay>
      )}
      {/* ---------- Location picker ---------- */}
      {locationTarget && (
        <LocationPickerModal
          target={locationTarget}
          places={mappedPlaces}
          onClose={() => setLocationTarget(null)}
          onSave={(lat, lng) => {
            onUpdateTargetLocation(locationTarget.id, { lat, lng });
            setLocationTarget(null);
          }}
          onClear={() => {
            onUpdateTargetLocation(locationTarget.id, null);
            setLocationTarget(null);
          }}
        />
      )}
    </div>
  );
};

// ---- Small presentational helpers ------------------------------------------

const ChecklistItem: React.FC<{ ok: boolean; label: string }> = ({ ok, label }) => (
  <li className="flex items-center gap-2.5">
    <span
      className={`w-5 h-5 shrink-0 rounded-full inline-flex items-center justify-center border ${
        ok ? 'bg-sun/15 border-sun/40 text-sun' : 'bg-sun/10 border-sun/30 text-sun-soft'
      }`}
    >
      {ok ? <Check className="w-3 h-3" /> : <span className="w-1.5 h-1.5 rounded-full bg-sun-soft" />}
    </span>
    <span className={ok ? 'text-ink' : 'text-ink-dim'}>{label}</span>
  </li>
);

const GuideTip: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode }> = ({
  icon,
  title,
  children,
}) => (
  <li className="flex items-start gap-3">
    <span className="w-8 h-8 shrink-0 rounded-lg bg-valley/10 border border-valley/25 text-valley-soft inline-flex items-center justify-center">
      {icon}
    </span>
    <span>
      <span className="block font-medium text-white">{title}</span>
      <span className="text-ink-dim">{children}</span>
    </span>
  </li>
);

const Overlay: React.FC<{ label: string; onClose: () => void; children: React.ReactNode }> = ({
  label,
  onClose,
  children,
}) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label={label}
    onClick={onClose}
    className="animate-fade-slide-up fixed inset-0 z-50 flex items-center justify-center bg-night/88 p-4"
  >
    <div onClick={(e) => e.stopPropagation()} className="contents">
      {children}
    </div>
  </div>
);
