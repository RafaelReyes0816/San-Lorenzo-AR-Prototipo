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
      return { text: 'En cola', className: 'text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-faint shrink-0' };
    }
    if (phase === 'done') {
      return { text: 'Listo', className: 'text-[11px] font-semibold uppercase tracking-[0.06em] text-sun shrink-0' };
    }
    if (phase === 'track') {
      if (idx < targets.length - 1) {
        return { text: 'Listo', className: 'text-[11px] font-semibold uppercase tracking-[0.06em] text-sun shrink-0' };
      }
      return { text: 'Empaquetando', className: 'text-[11px] font-semibold uppercase tracking-[0.06em] text-valley-soft shrink-0' };
    }
    // feat phase
    if (!manualOverrideRef.current && completedIndex >= idx) {
      return { text: 'Listo', className: 'text-[11px] font-semibold uppercase tracking-[0.06em] text-sun shrink-0' };
    }
    if (idx === 0 && targets.length > 1) {
      return { text: 'Listo', className: 'text-[11px] font-semibold uppercase tracking-[0.06em] text-sun shrink-0' };
    }
    return { text: 'En curso', className: 'text-[11px] font-semibold uppercase tracking-[0.06em] text-adobe-soft shrink-0' };
  };

  const barClass = current.barSuccess
    ? 'h-full bg-sun transition-all duration-300'
    : current.barPulse
      ? 'h-full bg-valley animate-pulse transition-all duration-300'
      : 'h-full bg-adobe transition-all duration-300';

  return (
    <div className="min-h-screen max-w-lg md:max-w-2xl mx-auto flex flex-col justify-between bg-night text-ink md:border-x md:border-rule/60">
      {/* Top Task Flow Header */}
      <header className="px-5 pt-4 pb-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="sl-btn sl-btn--quiet !min-h-9 !px-3 !py-1.5 !text-[13px]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span>Cancelar</span>
        </button>

        <span
          role="status"
          className={`sl-eyebrow ${
            current.badgeSuccess ? '!text-sun' : '!text-valley-soft'
          }`}
        >
          {current.badge}
        </span>
      </header>
      <div className="sl-rule" />

      {/* Center Loading Stage */}
      <main className="flex-1 px-5 py-7 flex flex-col justify-center gap-7">
        {/* Plate being pressed */}
        <section className="flex flex-col items-center text-center gap-5">
          <div className="relative w-32 h-32 flex items-center justify-center">
            <div
              className={`orbit-ring absolute inset-0 rounded-full border border-dashed ${
                current.badgeSuccess ? 'border-sun/60' : 'border-adobe/60'
              }`}
            />
            <div className="w-24 h-24 rounded-full border border-rule flex flex-col items-center justify-center gap-1">
              <span
                className={`font-display text-[26px] font-semibold leading-none tabular-nums ${
                  current.badgeSuccess ? 'text-sun' : 'text-ink'
                }`}
              >
                {current.ring}
              </span>
              <span className="sl-eyebrow">progreso</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 w-full">
            <h1 className="font-display text-[26px] sm:text-[30px] font-semibold leading-tight text-ink text-balance">
              {current.title}
            </h1>
            <p className="text-[13.5px] leading-relaxed text-ink-dim text-pretty max-w-sm mx-auto">
              {current.subtitle}
            </p>
          </div>
        </section>

        {/* Linear Progress */}
        <section aria-live="polite" className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] text-ink-dim">{current.label}</span>
              <span
                className={`text-[13px] font-semibold tabular-nums ${
                  current.badgeSuccess ? 'text-sun' : 'text-adobe-soft'
                }`}
              >
                {current.pctText}
              </span>
            </div>
            <div className="w-full h-1 bg-night-3 overflow-hidden">
              <div className={barClass} style={{ width: current.width }} />
            </div>
          </div>

          {/* Per-Target Queue */}
          <ul className="flex flex-col">
            {targets.map((target, idx) => {
              const status = getItemStatus(idx);
              return (
                <li
                  key={target.id}
                  className="flex items-center justify-between gap-3 py-2.5 border-t border-rule-soft first:border-t-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ResilientImage
                      src={target.imageUrl}
                      alt={target.title}
                      className="w-8 h-8 object-cover shrink-0 border border-rule bg-night"
                    />
                    <span className="text-[13px] text-ink truncate">{target.title}</span>
                  </div>
                  <span className={status.className}>{status.text}</span>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Practical Tip */}
        <p className="text-[12px] leading-relaxed text-ink-faint text-center max-w-sm mx-auto text-pretty">
          Si compilas en la computadora y descargas el archivo .mind, podrás abrir la
          cámara al instante en tu celular.
        </p>
      </main>

      {/* Bottom Action + State Preview Switcher */}
      <footer className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-3">
        <button
          type="button"
          disabled={!current.ready}
          onClick={onOpenCamera}
          className={`sl-btn w-full ${
            current.ready ? 'sl-btn--primary' : '!bg-night-2 !text-ink-faint !border-rule'
          }`}
        >
          <Compass className="w-4 h-4" aria-hidden="true" />
          <span>Abrir cámara 360°</span>
        </button>

        <div
          className="grid grid-cols-4 gap-px bg-rule-soft border border-rule-soft"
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
                className={`min-h-9 px-2 py-1.5 text-[11.5px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-adobe text-white'
                    : 'bg-night text-ink-dim hover:text-ink hover:bg-night-2'
                }`}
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
