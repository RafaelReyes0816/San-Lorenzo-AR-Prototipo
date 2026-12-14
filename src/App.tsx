import { useEffect, useRef, useState } from 'react';
import { CameraView } from './components/CameraView';
import { EditorView } from './components/EditorView';
import { ExploreView } from './components/ExploreView';
import { LoadingView } from './components/LoadingView';
import { DEFAULT_TARGETS } from './data/defaultTargets';
import { AppScreen, CompiledMindBundle, TargetHotspot, TargetItem } from './types/ar';
import { loadAppState, PersistedAppState, saveAppState } from './utils/storage';

const SAVE_DEBOUNCE_MS = 250;

/** Releases fallback `blob:` thumbnails (processImageFile keeps one if canvas export fails). */
function revokeBlobUrl(target: TargetItem): void {
  if (target.imageUrl.startsWith('blob:')) {
    URL.revokeObjectURL(target.imageUrl);
  }
}

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('explore');
  const [cameraOrigin, setCameraOrigin] = useState<'explore' | 'editor'>('explore');
  const [cameraInitialIndex, setCameraInitialIndex] = useState<number>(0);
  const [cameraInitial360, setCameraInitial360] = useState<boolean>(false);

  const [targets, setTargets] = useState<TargetItem[]>(DEFAULT_TARGETS);
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);
  const [isCompiled, setIsCompiled] = useState<boolean>(false);
  const [compiledLabel, setCompiledLabel] = useState<string>('Sin compilar');
  const [compiledBundle, setCompiledBundle] = useState<CompiledMindBundle | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ label: string; badge: string } | null>(null);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  const userModifiedRef = useRef<boolean>(false);
  const latestPayloadRef = useRef<PersistedAppState>({
    targets,
    isCompiled,
    compiledLabel,
    compiledBundle,
    discoveredIds,
  });
  const pendingSaveRef = useRef<boolean>(false);

  latestPayloadRef.current = {
    targets,
    isCompiled,
    compiledLabel,
    compiledBundle,
    discoveredIds,
  };

  // Hydrate persisted state from IndexedDB.
  useEffect(() => {
    let active = true;
    void loadAppState().then((persisted) => {
      if (!active) return;
      if (persisted && !userModifiedRef.current) {
        setTargets(persisted.targets);
        setIsCompiled(persisted.isCompiled);
        setCompiledLabel(persisted.compiledLabel);
        setCompiledBundle(persisted.compiledBundle);
        setDiscoveredIds(persisted.discoveredIds ?? []);
      }
      setIsHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Debounced persistence to IndexedDB after hydration completes and user makes changes.
  useEffect(() => {
    if (!isHydrated || !userModifiedRef.current) return;
    pendingSaveRef.current = true;
    const timer = window.setTimeout(() => {
      pendingSaveRef.current = false;
      void saveAppState(latestPayloadRef.current);
    }, SAVE_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [isHydrated, targets, isCompiled, compiledLabel, compiledBundle, discoveredIds]);

  // Flush any pending debounced write on pagehide and release blob URLs on unmount.
  useEffect(() => {
    const flushPendingSave = () => {
      if (pendingSaveRef.current) {
        pendingSaveRef.current = false;
        void saveAppState(latestPayloadRef.current);
      }
    };
    window.addEventListener('pagehide', flushPendingSave);
    return () => {
      window.removeEventListener('pagehide', flushPendingSave);
      flushPendingSave();
      latestPayloadRef.current.targets.forEach(revokeBlobUrl);
    };
  }, []);

  const markDirty = () => {
    userModifiedRef.current = true;
    setIsCompiled(false);
    setCompiledLabel('Sin compilar');
    setCompiledBundle(null);
    setStatusBanner(null);
  };

  const handleAddTargets = (newTargets: TargetItem[]) => {
    setTargets((prev) => [...prev, ...newTargets]);
    markDirty();
  };

  const handleRemoveTarget = (id: string) => {
    setTargets((prev) => {
      prev.filter((item) => item.id === id).forEach(revokeBlobUrl);
      return prev.filter((item) => item.id !== id);
    });
    markDirty();
  };

  const handleClearTargets = () => {
    setTargets((prev) => {
      prev.forEach(revokeBlobUrl);
      return [];
    });
    markDirty();
  };

  const handleMoveTarget = (index: number, direction: -1 | 1) => {
    setTargets((prev) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return copy;
    });
    markDirty();
  };

  const handleUpdateTarget = (
    id: string,
    patch: Partial<Pick<TargetItem, 'title' | 'subtitle'>>
  ) => {
    userModifiedRef.current = true;
    setTargets((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  /** Asigna (o quita) la ubicación del lugar en el mapa. */
  const handleUpdateTargetLocation = (
    id: string,
    coords: { lat: number; lng: number } | null
  ) => {
    userModifiedRef.current = true;
    setTargets((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (!coords) {
          const { lat: _lat, lng: _lng, ...rest } = item;
          return rest;
        }
        return { ...item, lat: coords.lat, lng: coords.lng };
      })
    );
  };

  const handleAddHotspot = (targetId: string, hotspot: TargetHotspot) => {
    userModifiedRef.current = true;
    setTargets((prev) =>
      prev.map((item) =>
        item.id === targetId
          ? { ...item, hotspots: [...(item.hotspots ?? []), hotspot] }
          : item
      )
    );
  };

  const handleRemoveHotspot = (targetId: string, hotspotId: string) => {
    userModifiedRef.current = true;
    setTargets((prev) =>
      prev.map((item) =>
        item.id === targetId
          ? {
              ...item,
              hotspots: (item.hotspots ?? []).filter((hs) => hs.id !== hotspotId),
            }
          : item
      )
    );
  };

  const handleRestoreDefaults = () => {
    setTargets((prev) => {
      prev.forEach(revokeBlobUrl);
      return DEFAULT_TARGETS;
    });
    markDirty();
  };

  const handleImportMind = (bundle: CompiledMindBundle) => {
    userModifiedRef.current = true;
    setCompiledBundle(bundle);
    setIsCompiled(true);
    setCompiledLabel(bundle.sourceLabel);
    setStatusBanner({
      label: `Archivo ${bundle.sourceLabel} cargado`,
      badge: bundle.sizeLabel,
    });
  };

  const handleStartCompile = () => {
    if (targets.length === 0) return;
    setScreen('loading');
  };

  const handleCompilationDone = (bundle: CompiledMindBundle) => {
    userModifiedRef.current = true;
    setCompiledBundle(bundle);
    setIsCompiled(true);
    setCompiledLabel(bundle.sourceLabel);
    setStatusBanner({
      label: `Compilación completada (${bundle.sizeLabel})`,
      badge: '100 %',
    });
  };

  const handleDiscoverPlace = (targetId: string) => {
    setDiscoveredIds((prev) => {
      if (prev.includes(targetId)) return prev;
      userModifiedRef.current = true;
      return [...prev, targetId];
    });
  };

  const handleStartPlaceAR = (index: number, startIn360 = false) => {
    const place = targets[index];
    if (place) {
      handleDiscoverPlace(place.id);
    }
    setCameraOrigin('explore');
    setCameraInitialIndex(index);
    setCameraInitial360(startIn360);
    setScreen('camera');
  };

  const handleOpenCameraFromAdmin = () => {
    setCameraOrigin('editor');
    setCameraInitialIndex(0);
    setCameraInitial360(true);
    setScreen('camera');
  };

  const handleBackFromCamera = () => {
    if (cameraOrigin === 'editor') {
      if (isCompiled) {
        setStatusBanner({
          label: 'Target en caché reutilizado',
          badge: '100 %',
        });
      }
      setScreen('editor');
    } else {
      setScreen('explore');
    }
  };

  if (screen === 'explore') {
    return (
      <ExploreView
        targets={targets}
        discoveredIds={discoveredIds}
        onStartPlaceAR={handleStartPlaceAR}
        onOpenAdminEditor={() => setScreen('editor')}
      />
    );
  }

  if (screen === 'loading') {
    return (
      <LoadingView
        targets={targets}
        onCancel={() => setScreen('editor')}
        onCompilationDone={handleCompilationDone}
        onOpenCamera={handleOpenCameraFromAdmin}
      />
    );
  }

  if (screen === 'camera') {
    return (
      <CameraView
        targets={targets}
        compiledBundle={compiledBundle}
        discoveredIds={discoveredIds}
        initialTargetIndex={cameraInitialIndex}
        initial360Mode={cameraInitial360}
        adminMode={cameraOrigin === 'editor'}
        onBack={handleBackFromCamera}
        onDiscoverPlace={handleDiscoverPlace}
        onAddHotspot={handleAddHotspot}
        onRemoveHotspot={handleRemoveHotspot}
      />
    );
  }

  return (
    <EditorView
      targets={targets}
      isCompiled={isCompiled}
      compiledLabel={compiledLabel}
      compiledBundle={compiledBundle}
      statusBanner={statusBanner}
      onAddTargets={handleAddTargets}
      onRemoveTarget={handleRemoveTarget}
      onMoveTarget={handleMoveTarget}
      onClearTargets={handleClearTargets}
      onUpdateTarget={handleUpdateTarget}
      onUpdateTargetLocation={handleUpdateTargetLocation}
      onRestoreDefaults={handleRestoreDefaults}
      onImportMind={handleImportMind}
      onStartCompile={handleStartCompile}
      onOpenCamera={handleOpenCameraFromAdmin}
      onBackToExplore={() => setScreen('explore')}
    />
  );
}
