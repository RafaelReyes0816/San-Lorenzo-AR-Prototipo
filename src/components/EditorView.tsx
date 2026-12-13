import React, { useEffect, useRef, useState } from 'react';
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
import { ResilientImage } from './ResilientImage';
import { SanLorenzoLogo } from './SanLorenzoLogo';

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
const glassCard = 'bg-slate-900/75 border border-slate-800/80 backdrop-blur-md rounded-2xl';
const iconBtn =
  'min-w-9 min-h-9 inline-flex items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/80 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-30 disabled:pointer-events-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/60';
const inputCls =
  'w-full rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-2 text-base sm:text-sm text-white placeholder:text-slate-500 transition-colors focus:border-orange-500/60 focus:outline-none focus:ring-1 focus:ring-orange-500/30';
const ctaCls =
  'w-full py-3.5 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 disabled:opacity-50 disabled:pointer-events-none text-white font-semibold shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2 active:scale-[0.99] transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-300';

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
  const [menuOpen, setMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const addImagesRef = useRef<HTMLInputElement>(null);
  const importMindRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const count = targets.length;
  const allWithinLimit = targets.every((t) => Math.max(t.width, t.height) <= MAX_DIMENSION);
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium max-w-[60%] ${
        isCompiled
          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
          : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isCompiled ? 'bg-emerald-400' : 'bg-amber-400'}`} />
      <span className="truncate">{isCompiled ? compiledLabel || 'Target listo' : 'Sin compilar'}</span>
    </span>
  );

  const downloadButton = isCompiled && (
    <button
      type="button"
      onClick={handleDownloadMind}
      aria-label="Descargar archivo .mind"
      className="shrink-0 min-h-12 px-4 rounded-xl border border-slate-700/80 bg-slate-900/80 text-slate-200 inline-flex items-center justify-center gap-1.5 text-sm font-medium transition-colors hover:bg-slate-800 cursor-pointer"
    >
      {savedFeedback ? <Check className="w-4 h-4 text-emerald-400" /> : <Download className="w-4 h-4" />}
      <span>{savedFeedback ? 'Guardado' : '.mind'}</span>
    </button>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-950 text-slate-200 font-body">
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
      <header className="sticky top-0 z-30 bg-slate-950/85 backdrop-blur-xl border-b border-slate-800/60">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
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
              <h1 className="text-white font-bold text-lg leading-tight truncate">Probador AR</h1>
              <span className="text-orange-400 text-xs font-medium truncate">San Lorenzo · Tarija</span>
              <span className="text-slate-400 text-xs tabular-nums truncate">
                {count} {count === 1 ? 'imagen' : 'imágenes'} · máx. {MAX_DIMENSION} px
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openMindPicker}
              className="hidden sm:inline-flex items-center gap-1.5 bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 rounded-xl px-3 py-2 text-sm transition-colors cursor-pointer"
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
                  className="animate-fade-slide-up absolute right-0 mt-2 w-60 rounded-2xl border border-slate-800 bg-slate-900/95 backdrop-blur-xl shadow-2xl shadow-black/40 p-1.5"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={openMindPicker}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    <FileUp className="w-4 h-4 text-sky-400" />
                    Importar archivo .mind
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setGuideOpen(true);
                    }}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-sky-400" />
                    Guía de escaneo AR
                  </button>
                  <div className="my-1 h-px bg-slate-800" />
                  <button
                    type="button"
                    role="menuitem"
                    disabled={count === 0}
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmClearOpen(true);
                    }}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-rose-400 hover:bg-rose-500/10 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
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
                className={`flex items-center justify-between gap-4 rounded-2xl border-2 border-dashed p-4 transition-all ${
                  isDragging
                    ? 'border-sky-400 bg-sky-950/35 scale-[1.01]'
                    : 'border-sky-500/40 bg-sky-950/15 hover:bg-sky-950/25 hover:border-sky-500/60'
                }`}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="w-11 h-11 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-400 inline-flex items-center justify-center shrink-0">
                    <ImagePlus className="w-5 h-5" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="text-white font-semibold text-sm sm:text-base">
                      {isProcessingFiles ? 'Procesando imágenes…' : 'Agregar imágenes'}
                    </span>
                    <span className="text-slate-400 text-xs sm:text-sm truncate">
                      PNG, JPG o panorámica · 360° en cámara
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-sky-400 shrink-0" />
              </div>
            </label>
          </section>

          {importError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
            >
              <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0" />
              <span className="flex-1">{importError}</span>
              <button
                type="button"
                onClick={() => setImportError(null)}
                aria-label="Cerrar aviso"
                className="text-rose-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {statusBanner && (
            <section aria-live="polite" className={`${glassCard} p-4 flex flex-col gap-2`}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-slate-100">{statusBanner.label}</span>
                <span className="font-mono text-sm text-emerald-400 tabular-nums">{statusBanner.badge}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full w-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400" />
              </div>
            </section>
          )}

          {/* Target list */}
          <section aria-label="Lista de imágenes" className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-white font-semibold text-base sm:text-lg">
                Imágenes objetivo <span className="text-slate-500 tabular-nums">({count})</span>
              </h2>
              {statusPill}
            </div>

            {count > 0 ? (
              <ul className="flex flex-col gap-4">
                {targets.map((target, index) => {
                  const descriptor = compiledBundle?.descriptors.find((d) => d.id === target.id);
                  return (
                    <li
                      key={target.id}
                      className="animate-fade-slide-up bg-slate-900/80 border border-slate-800 rounded-2xl p-4 flex flex-col gap-4 transition-colors hover:border-slate-700"
                    >
                      {/* Card top bar */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="shrink-0 rounded-lg bg-orange-500/15 border border-orange-500/30 px-2 py-0.5 font-mono text-xs text-orange-300 tabular-nums">
                            #{index + 1}
                          </span>
                          <span
                            className="truncate max-w-[120px] sm:max-w-xs text-sm text-slate-300"
                            title={target.fileName}
                          >
                            {target.fileName}
                          </span>
                          <span className="hidden sm:inline shrink-0 font-mono text-xs text-slate-500 tabular-nums">
                            {target.width}×{target.height}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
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
                            className={`${iconBtn} text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 hover:border-rose-500/40`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Card body */}
                      <div className="grid grid-cols-[88px_1fr] sm:grid-cols-[110px_1fr] gap-4 items-center">
                        <div className="flex flex-col gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewTarget(target)}
                            aria-label={`Ampliar vista previa de ${target.title || target.fileName}`}
                            className="group relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-slate-700/60 bg-slate-950 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/60"
                          >
                            <ResilientImage
                              src={target.imageUrl}
                              alt={`Miniatura de ${target.title || target.fileName}`}
                              fallbackLabel={`#${index + 1}`}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-slate-950/50 opacity-0 transition-opacity group-hover:opacity-100">
                              <ZoomIn className="w-5 h-5 text-white" />
                            </span>
                          </button>
                          <span className="sm:hidden text-center font-mono text-[11px] text-slate-500 tabular-nums">
                            {target.width}×{target.height}
                          </span>
                        </div>

                        <div className="flex flex-col gap-3 min-w-0">
                          <label className="flex flex-col">
                            <span className="text-xs text-slate-400 mb-1">Nombre visible</span>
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
                            <span className="text-xs text-slate-400 mb-1">Texto opcional</span>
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
                          {(descriptor || (target.hotspots && target.hotspots.length > 0)) && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {descriptor && (
                                <>
                                  <span className="rounded-md bg-sky-500/10 border border-sky-500/25 px-1.5 py-0.5 font-mono text-[11px] text-sky-300 tabular-nums">
                                    {descriptor.featurePoints} pts
                                  </span>
                                  <span className="rounded-md bg-emerald-500/10 border border-emerald-500/25 px-1.5 py-0.5 font-mono text-[11px] text-emerald-300 tabular-nums">
                                    {descriptor.contrastScore}% contraste
                                  </span>
                                </>
                              )}
                              {target.hotspots && target.hotspots.length > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-orange-500/10 border border-orange-500/25 px-1.5 py-0.5 font-mono text-[11px] text-orange-300 tabular-nums">
                                  <MapPin className="w-3 h-3" aria-hidden="true" />
                                  {target.hotspots.length}{' '}
                                  {target.hotspots.length === 1 ? 'punto 360°' : 'puntos 360°'}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className={`${glassCard} p-8 flex flex-col items-center text-center gap-3`}>
                <span className="w-14 h-14 rounded-2xl bg-slate-800/80 text-slate-500 inline-flex items-center justify-center">
                  <Images className="w-7 h-7" />
                </span>
                <p className="text-white font-semibold">No hay imágenes cargadas</p>
                <p className="text-sm text-slate-400 max-w-xs">
                  Agrega una o más imágenes con buen contraste, o importa un archivo .mind compilado.
                </p>
                <button
                  type="button"
                  onClick={onRestoreDefaults}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 cursor-pointer"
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
          <div className={`${glassCard} p-5 flex flex-col gap-5`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-white font-semibold">Panel de control</h2>
              {statusPill}
            </div>

            {/* Simulated AR viewfinder */}
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
              {targets[0] ? (
                <ResilientImage
                  src={targets[0].imageUrl}
                  alt="Vista previa del primer objetivo"
                  className="absolute inset-0 h-full w-full object-cover opacity-60"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-slate-600">
                  <ScanLine className="w-10 h-10" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/40" />
              <div className="absolute inset-6">
                <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-sky-400 rounded-tl-md" />
                <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-sky-400 rounded-tr-md" />
                <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-sky-400 rounded-bl-md" />
                <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-sky-400 rounded-br-md" />
              </div>
              <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-slate-950/80 border border-slate-700/80 px-2.5 py-0.5 text-[11px] text-slate-300">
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
      <footer className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-slate-950/90 backdrop-blur-xl border-t border-slate-800/80 px-4 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs text-slate-400 text-center mb-2">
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
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 flex flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
              <div className="min-w-0">
                <h3 className="truncate font-semibold text-white">{previewTarget.title || previewTarget.fileName}</h3>
                <p className="truncate font-mono text-xs text-slate-400 tabular-nums">
                  {previewTarget.width}×{previewTarget.height} · {previewTarget.fileName}
                </p>
              </div>
              <button type="button" onClick={() => setPreviewTarget(null)} aria-label="Cerrar vista previa" className={iconBtn}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex max-h-[70vh] items-center justify-center overflow-auto bg-slate-950 p-3">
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
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 font-semibold text-white">
                <BookOpen className="w-5 h-5 text-sky-400" />
                Guía de escaneo AR
              </h3>
              <button type="button" onClick={() => setGuideOpen(false)} aria-label="Cerrar guía" className={iconBtn}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="flex flex-col gap-3 text-sm text-slate-300">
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
              className="w-full rounded-xl bg-sky-500/15 border border-sky-500/30 py-2.5 text-sm font-medium text-sky-300 hover:bg-sky-500/25 cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </Overlay>
      )}

      {/* ---------- Clear confirmation ---------- */}
      {confirmClearOpen && (
        <Overlay label="Confirmar limpieza del proyecto" onClose={() => setConfirmClearOpen(false)}>
          <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-5 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 shrink-0 rounded-xl bg-rose-500/15 text-rose-400 inline-flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-semibold text-white">¿Limpiar proyecto?</h3>
                <p className="mt-1 text-sm text-slate-400">
                  Se quitarán las {count} {count === 1 ? 'imagen' : 'imágenes'} y la compilación actual. Esta acción no se puede deshacer.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="flex-1 rounded-xl border border-slate-700/80 bg-slate-900/80 py-2.5 text-sm text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearTargets();
                  setConfirmClearOpen(false);
                }}
                className="flex-1 rounded-xl bg-rose-500 py-2.5 text-sm font-semibold text-white hover:bg-rose-400 cursor-pointer"
              >
                Sí, limpiar
              </button>
            </div>
          </div>
        </Overlay>
      )}
    </div>
  );
};

// ---- Small presentational helpers ------------------------------------------

const ChecklistItem: React.FC<{ ok: boolean; label: string }> = ({ ok, label }) => (
  <li className="flex items-center gap-2.5">
    <span
      className={`w-5 h-5 shrink-0 rounded-full inline-flex items-center justify-center border ${
        ok ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400' : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
      }`}
    >
      {ok ? <Check className="w-3 h-3" /> : <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
    </span>
    <span className={ok ? 'text-slate-200' : 'text-slate-400'}>{label}</span>
  </li>
);

const GuideTip: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode }> = ({
  icon,
  title,
  children,
}) => (
  <li className="flex items-start gap-3">
    <span className="w-8 h-8 shrink-0 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-400 inline-flex items-center justify-center">
      {icon}
    </span>
    <span>
      <span className="block font-medium text-white">{title}</span>
      <span className="text-slate-400">{children}</span>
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
    className="animate-fade-slide-up fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
  >
    <div onClick={(e) => e.stopPropagation()} className="contents">
      {children}
    </div>
  </div>
);
