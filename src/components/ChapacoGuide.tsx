import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TargetItem } from '../types/ar';

interface ChapacoGuideProps {
  target: TargetItem;
  expanded: boolean;
  onToggleExpand: () => void;
  placeCounter?: string;
}

/**
 * Friendly minimalist SVG avatar of a traditional Tarija / San Lorenzo chapaco
 * guide wearing a wide-brimmed hat and terracotta poncho.
 */
export const ChapacoAvatar: React.FC<{ speaking?: boolean; size?: 'sm' | 'lg' }> = ({
  speaking = false,
  size = 'lg',
}) => {
  const boxCls = size === 'lg' ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-11 h-11';
  return (
    <div
      className={`relative shrink-0 ${boxCls} ${size === 'lg' ? 'guide-float' : ''}`}
      aria-hidden="true"
    >
      <div
        className={`absolute inset-0 rounded-full blur-md transition-opacity ${
          speaking ? 'bg-orange-500/45 opacity-100' : 'bg-sky-400/25 opacity-75'
        }`}
      />
      <div className="relative w-full h-full rounded-full bg-gradient-to-b from-slate-800 to-slate-950 border-2 border-orange-400/80 shadow-lg shadow-orange-500/20 overflow-hidden flex items-end justify-center">
        <svg viewBox="0 0 96 96" className="w-full h-full" fill="none">
          <circle cx="48" cy="44" r="34" fill="rgba(56,189,248,0.10)" />
          <path d="M16 96 C20 68 32 62 48 62 C64 62 76 68 80 96 Z" fill="#EA580C" />
          <path d="M23 84 H73" stroke="#FDBA74" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
          <path d="M20 90 H76" stroke="#7C2D12" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
          <path d="M38 63 L48 74 L58 63 Z" fill="#F8FAFC" />
          <rect x="43" y="54" width="10" height="10" rx="4" fill="#E5B28A" />
          <circle cx="48" cy="43" r="14" fill="#F1C29B" />
          <circle cx="34" cy="44" r="2.5" fill="#E5B28A" />
          <circle cx="62" cy="44" r="2.5" fill="#E5B28A" />
          <circle cx="43" cy="42" r="1.8" fill="#1E293B" />
          <circle cx="53" cy="42" r="1.8" fill="#1E293B" />
          <path
            d="M42 48 Q45 46 48 48 Q51 46 54 48"
            stroke="#334155"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {speaking ? (
            <ellipse cx="48" cy="51.5" rx="3.2" ry="2.2" fill="#9A3412" />
          ) : (
            <path d="M44 51 Q48 54 52 51" stroke="#9A3412" strokeWidth="1.8" strokeLinecap="round" />
          )}
          <ellipse cx="48" cy="31" rx="26" ry="5.5" fill="#D6B588" stroke="#92400E" strokeWidth="1.4" />
          <path d="M32 30 C33 18 39 15 48 15 C57 15 63 18 64 30 Z" fill="#E7CFA8" stroke="#92400E" strokeWidth="1.4" />
          <path d="M33 27.5 Q48 30.5 63 27.5" stroke="#EA580C" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      </div>
      {speaking && (
        <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-emerald-500 text-slate-950 p-0.5 shadow-md">
          <Volume2 className="w-3 h-3 animate-pulse" />
        </span>
      )}
    </div>
  );
};

function pickSpanishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang.toLowerCase().startsWith('es-bo')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('es-ar')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('es-419')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('es')) ??
    null
  );
}

export const ChapacoGuide: React.FC<ChapacoGuideProps> = ({
  target,
  expanded,
  onToggleExpand,
  placeCounter,
}) => {
  const [showFact, setShowFact] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const storyText =
    target.story ||
    target.subtitle ||
    'Este es uno de los puntos históricos y culturales de San Lorenzo, Tarija.';

  useEffect(() => {
    setShowFact(false);
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [target.id, speechSupported]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleSpeech = () => {
    if (!speechSupported) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const spoken = [
      target.title,
      storyText,
      showFact && target.funFact ? `Dato curioso: ${target.funFact}` : '',
    ]
      .filter(Boolean)
      .join('. ');

    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.lang = 'es-BO';
    utterance.rate = 0.96;
    const voice = pickSpanishVoice();
    if (voice) utterance.voice = voice;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  // Default compact bar: keeps 75%+ of the live camera / landmark completely open!
  if (!expanded) {
    return (
      <section
        aria-label={`Resumen de ${target.title}`}
        className="pointer-events-auto animate-fade-slide-up w-full max-w-md rounded-2xl bg-slate-950/82 backdrop-blur-xl border border-slate-700/75 px-3 py-2.5 shadow-2xl shadow-black/50 flex items-center gap-3"
      >
        <button
          type="button"
          onClick={onToggleExpand}
          aria-label={`Leer historia completa de ${target.title}`}
          className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
        >
          <ChapacoAvatar speaking={isSpeaking} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white truncate">{target.title}</h2>
              {placeCounter && (
                <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                  {placeCounter}
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-orange-300">
              <span>{isSpeaking ? 'Narrando historia…' : 'Toca para leer la historia'}</span>
              <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </span>
          </div>
        </button>

        {speechSupported && (
          <button
            type="button"
            onClick={handleToggleSpeech}
            aria-label={isSpeaking ? 'Detener narración' : `Escuchar historia de ${target.title}`}
            title={isSpeaking ? 'Detener voz' : 'Escuchar historia'}
            className={`w-10 h-10 rounded-xl shrink-0 inline-flex items-center justify-center transition cursor-pointer ${
              isSpeaking
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/30'
                : 'bg-gradient-to-r from-orange-500 to-orange-600 text-white hover:from-orange-400 hover:to-orange-500 shadow-md shadow-orange-500/25'
            }`}
          >
            {isSpeaking ? (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        )}
      </section>
    );
  }

  // Expanded story sheet: clean, focused, zero duplicate 360° or nav buttons
  return (
    <section
      aria-label={`Relato histórico de ${target.title}`}
      className="pointer-events-auto animate-fade-slide-up w-full max-w-md rounded-3xl bg-slate-950/92 backdrop-blur-xl border border-orange-500/40 p-4 sm:p-5 shadow-2xl shadow-black/60 flex flex-col gap-3.5"
    >
      <div className="flex items-start gap-3">
        <ChapacoAvatar speaking={isSpeaking} size="lg" />
        <div className="min-w-0 flex-1 flex flex-col gap-1">
          <div className="flex items-center flex-wrap gap-1.5">
            <span className="inline-flex items-center rounded-full bg-orange-500/15 border border-orange-500/35 px-2.5 py-0.5 text-[11px] font-semibold text-orange-300">
              Guía Chapaco
            </span>
            {target.era && (
              <span className="inline-flex items-center rounded-full bg-sky-500/15 border border-sky-500/30 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
                {target.era}
              </span>
            )}
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white leading-snug">
            {target.title}
          </h2>
          {target.locationTag && (
            <span className="text-xs text-slate-400">{target.locationTag}</span>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleExpand}
          aria-label="Minimizar historia"
          className="w-8 h-8 rounded-full bg-slate-900 border border-slate-700/80 text-slate-400 hover:text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
        >
          <ChevronDown className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <p className="text-sm leading-relaxed text-slate-100 text-pretty">
        “{storyText}”
      </p>

      {showFact && target.funFact && (
        <div className="animate-fade-slide-up rounded-2xl bg-sky-500/10 border border-sky-400/30 px-3.5 py-2.5 text-xs sm:text-sm text-sky-100">
          <span className="font-semibold text-sky-300">¿Sabías que…? </span>
          {target.funFact}
        </div>
      )}

      <div className="flex items-center gap-2 pt-0.5">
        {speechSupported && (
          <button
            type="button"
            onClick={handleToggleSpeech}
            className={`flex-1 min-h-11 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              isSpeaking
                ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25'
                : 'bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white shadow-lg shadow-orange-500/25'
            }`}
          >
            {isSpeaking ? (
              <>
                <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Detener voz</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Escuchar historia</span>
              </>
            )}
          </button>
        )}

        {target.funFact && (
          <button
            type="button"
            onClick={() => setShowFact((prev) => !prev)}
            aria-pressed={showFact}
            className={`min-h-11 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              showFact
                ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                : 'bg-slate-900/90 border-slate-700/80 text-sky-300 hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Dato curioso</span>
          </button>
        )}
      </div>
    </section>
  );
};
