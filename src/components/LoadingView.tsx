import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, X } from 'lucide-react';
import { CompilePhase, CompiledMindBundle, TargetItem } from '../types/ar';
import { analyzeTargetFeatures, buildMindBundle } from '../utils/mindCompiler';
import { ResilientImage } from './ResilientImage';

interface LoadingViewProps {
  targets: TargetItem[];
  onCancel: () => void;
  onCompilationDone: (bundle: CompiledMindBundle) => void;
  onOpenCamera: () => void;
}

interface PhaseConfig {
  ring: string;
  title: string;
  subtitle: string;
  label: string;
  pctText: string;
  width: string;
  barPulse: boolean;
  barSuccess: boolean;
  badge: string;
  badgeSuccess: boolean;
  ready: boolean;
}

export const LoadingView: React.FC<LoadingViewProps> = ({
  targets,
  onCancel,
  onCompilationDone,
  onOpenCamera,
}) => {
  const [phase, setPhase] = useState<CompilePhase>('prep');
  const manualOverrideRef = useRef(false);
  const [computedBundle, setComputedBundle] = useState<CompiledMindBundle | null>(null);
  const [completedIndex, setCompletedIndex] = useState<number>(-1);
  const completedCallbackFired = useRef(false);

  // Run real feature extraction across targets on mount
  useEffect(() => {
    let cancelled = false;
    completedCallbackFired.current = false;

    const runPipeline = async () => {
      // Phase 1: Prep (WebGL / compiler init)
      await new Promise((r) => setTimeout(r, 550));
      if (cancelled) return;

      if (!manualOverrideRef.current) {
        setPhase('feat');
      }

      // Phase 2: Analyze each target on canvas
      const descriptors = [];
      for (let i = 0; i < targets.length; i++) {
        if (cancelled) return;
        const descriptor = await analyzeTargetFeatures(targets[i]);
        descriptors.push(descriptor);
        if (!cancelled) {
          setCompletedIndex(i);
        }
        await new Promise((r) => setTimeout(r, 380));
      }

      if (cancelled) return;
      if (!manualOverrideRef.current) {
        setPhase('track');
      }

      // Phase 3: Package .mind tracking bundle
      await new Promise((r) => setTimeout(r, 650));
      if (cancelled) return;

      const bundle = buildMindBundle(descriptors, 'Target listo');
      setComputedBundle(bundle);

      if (!manualOverrideRef.current) {
        setPhase('done');
        if (!completedCallbackFired.current) {
          completedCallbackFired.current = true;
          onCompilationDone(bundle);
        }
      }
    };

    void runPipeline();
    return () => {
      cancelled = true;
    };
    // Run once per LoadingView mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bundleSizeText = computedBundle?.sizeLabel ?? '548 kB';

  const phaseConfig: Record<CompilePhase, PhaseConfig> = useMemo(
    () => ({
      prep: {
        ring: 'WebGL',
        title: 'Preparando compilador…',
        subtitle: 'Inicializando el motor de visión en el navegador.',
        label: 'Cargando módulo de compilación',
        pctText: 'Indet.',
        width: '30%',
        barPulse: true,
        barSuccess: false,
        badge: 'Preparando',
        badgeSuccess: false,
        ready: false,
      },
      feat: {
        ring: '42 %',
        title: 'Extrayendo características…',
        subtitle: 'Analizando puntos clave de tus imágenes para el seguimiento 360° en cámara.',
        label: 'Procesando hilo principal',
        pctText: '42 %',
        width: '42%',
        barPulse: false,
        barSuccess: false,
        badge: 'Compilando',
        badgeSuccess: false,
        ready: false,
      },
      track: {
        ring: '88 %',
        title: 'Generando tracking…',
        subtitle: 'Empaquetando datos de seguimiento en el trabajador en segundo plano.',
        label: 'Worker · generando .mind',
        pctText: '88 %',
        width: '88%',
        barPulse: false,
        barSuccess: false,
        badge: 'Casi listo',
        badgeSuccess: false,
        ready: false,
      },
      done: {
        ring: '100 %',
        title: 'Entorno 360° listo',
        subtitle: `Target compilado (${bundleSizeText}). Ya puedes iniciar la cámara inmersiva.`,
        label: 'Compilación completada',
        pctText: '100 %',
        width: '100%',
        barPulse: false,
        barSuccess: true,
        badge: 'Completado',
        badgeSuccess: true,
        ready: true,
      },
    }),
    [bundleSizeText]
  );

  const current = phaseConfig[phase];

  const handleSelectPhaseTab = (selected: CompilePhase) => {
    manualOverrideRef.current = true;
    setPhase(selected);
    if (selected === 'done' && !completedCallbackFired.current) {
      completedCallbackFired.current = true;
      const fallbackBundle =
        computedBundle ??
        buildMindBundle(
          targets.map((t) => ({
            id: t.id,
            title: t.title,
            width: t.width,
            height: t.height,
            featurePoints: 412,
            contrastScore: 86,
          })),
          'Target listo'
        );
      setComputedBundle(fallbackBundle);
      onCompilationDone(fallbackBundle);
    }
  };

  const getItemStatus = (idx: number): { text: string; className: string } => {
    if (phase === 'prep') {
      return { text: 'En cola', className: 'font-mono text-xs text-slate-400 shrink-0' };
    }
    if (phase === 'done') {
      return { text: 'Listo', className: 'font-mono text-xs text-emerald-400 shrink-0' };
    }
    if (phase === 'track') {
      if (idx < targets.length - 1) {
        return { text: 'Listo', className: 'font-mono text-xs text-emerald-400 shrink-0' };
      }
      return { text: 'Empaquetando', className: 'font-mono text-xs text-sky-400 shrink-0' };
    }
    // feat phase
    if (!manualOverrideRef.current && completedIndex >= idx) {
      return { text: 'Listo', className: 'font-mono text-xs text-emerald-400 shrink-0' };
    }
    if (idx === 0 && targets.length > 1) {
      return { text: 'Listo', className: 'font-mono text-xs text-emerald-400 shrink-0' };
    }
    return { text: 'En curso', className: 'font-mono text-xs text-orange-400 shrink-0' };
  };

  const barClass = current.barSuccess
    ? 'h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full transition-all duration-300'
    : current.barPulse
      ? 'h-full bg-sky-400 rounded-full animate-pulse transition-all duration-300'
      : 'h-full bg-gradient-to-r from-orange-500 to-amber-500 rounded-full transition-all duration-300';

  return (
    <div className="min-h-screen max-w-lg md:max-w-2xl mx-auto flex flex-col justify-between bg-slate-950 text-slate-200 md:border-x md:border-slate-800/60">
      {/* Top Task Flow Header */}
      <header className="px-4 pt-4 pb-2 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 px-3.5 py-2 rounded-xl bg-slate-900/80 text-slate-200 border border-slate-700/80 inline-flex items-center gap-1.5 text-sm font-medium transition-colors hover:bg-slate-800 hover:text-white cursor-pointer whitespace-nowrap"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span>Cancelar</span>
        </button>

        <span
          role="status"
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium whitespace-nowrap ${
            current.badgeSuccess
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-sky-500/10 border-sky-500/30 text-sky-400'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${current.badgeSuccess ? 'bg-emerald-400' : 'bg-sky-400'}`}
          />
          <span>{current.badge}</span>
        </span>
      </header>

      {/* Center Loading Stage */}
      <main className="flex-1 px-4 py-6 flex flex-col justify-center gap-6">
        {/* Optical Ring + Title */}
        <section className="flex flex-col items-center text-center gap-4">
          <div className="relative w-28 h-28 flex items-center justify-center">
            <div
              className={`orbit-ring absolute inset-0 rounded-full border-2 border-dashed ${
                current.badgeSuccess ? 'border-emerald-400/60' : 'border-orange-500/60'
              }`}
            />
            <div className="w-20 h-20 rounded-full bg-slate-900/90 border border-slate-700/80 shadow-lg shadow-orange-500/10 flex flex-col items-center justify-center">
              <span
                className={`font-mono text-sm font-semibold tabular-nums ${
                  current.badgeSuccess ? 'text-emerald-400' : 'text-orange-400'
                }`}
              >
                {current.ring}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <h1 className="text-xl sm:text-2xl font-bold text-white text-balance">
              {current.title}
            </h1>
            <p className="text-sm text-slate-400 text-pretty max-w-sm mx-auto">
              {current.subtitle}
            </p>
          </div>
        </section>

        {/* Linear Progress Card */}
        <section aria-live="polite" className="flex flex-col gap-4">
          <div className="bg-slate-900/75 border border-slate-800/80 backdrop-blur-md rounded-2xl p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-200">{current.label}</span>
              <span
                className={`font-mono text-sm tabular-nums ${
                  current.barSuccess ? 'text-emerald-400' : 'text-orange-400'
                }`}
              >
                {current.pctText}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div className={barClass} style={{ width: current.width }} />
            </div>
          </div>

          {/* Per-Target Queue */}
          <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 flex flex-col gap-3">
            {targets.map((target, idx) => {
              const status = getItemStatus(idx);
              return (
                <React.Fragment key={target.id}>
                  {idx > 0 && <div className="h-px bg-slate-800/80" />}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ResilientImage
                        src={target.imageUrl}
                        alt={target.title}
                        className="w-10 h-10 rounded-xl object-cover shrink-0 border border-slate-700/60 bg-slate-950"
                      />
                      <span className="text-sm font-medium text-slate-100 truncate">
                        {target.title}
                      </span>
                    </div>
                    <span className={status.className}>{status.text}</span>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </section>

        {/* Practical Tip */}
        <p className="text-xs text-slate-400 text-center max-w-sm mx-auto text-pretty">
          Consejo: si compilas en PC y descargas el archivo .mind, podrás abrir la cámara al instante en tu celular.
        </p>
      </main>

      {/* Bottom Action + State Preview Switcher */}
      <footer className="px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-3">
        <button
          type="button"
          disabled={!current.ready}
          onClick={onOpenCamera}
          className={
            current.ready
              ? 'w-full py-3.5 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white font-semibold shadow-lg shadow-orange-500/25 inline-flex items-center justify-center gap-2 active:scale-[0.99] transition cursor-pointer whitespace-nowrap'
              : 'w-full py-3.5 rounded-xl bg-slate-900 text-slate-500 border border-slate-800 inline-flex items-center justify-center gap-2 cursor-not-allowed whitespace-nowrap'
          }
        >
          <Compass className="w-5 h-5" aria-hidden="true" />
          <span>Abrir cámara 360°</span>
        </button>

        <div
          className="bg-slate-900/90 rounded-xl border border-slate-800 p-1 grid grid-cols-4 gap-1"
          role="tablist"
          aria-label="Simular etapa de carga"
        >
          {(
            [
              { key: 'prep', label: 'Inicio' },
              { key: 'feat', label: '42 %' },
              { key: 'track', label: '88 %' },
              { key: 'done', label: 'Listo' },
            ] as const
          ).map((tab) => {
            const active = phase === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectPhaseTab(tab.key)}
                className={
                  active
                    ? 'min-h-9 px-2 py-1.5 rounded-lg bg-gradient-to-r from-orange-500 to-orange-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap'
                    : 'min-h-9 px-2 py-1.5 rounded-lg text-slate-400 text-xs font-medium hover:bg-slate-800 hover:text-slate-200 cursor-pointer whitespace-nowrap'
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
