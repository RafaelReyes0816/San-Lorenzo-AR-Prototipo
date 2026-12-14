export type AppScreen = 'explore' | 'editor' | 'loading' | 'camera';

export type CompilePhase = 'prep' | 'feat' | 'track' | 'done';

export type HotspotKind = 'info' | 'portal';

export interface TargetHotspot {
  id: string;
  label: string;
  description: string;
  kind: HotspotKind;
  /** Horizontal anchor on the 360° strip in degrees [0, 360). */
  yaw: number;
  /** Vertical anchor on the image in percentage [8, 92]. */
  yPct: number;
  /** Target ID to navigate to when kind === 'portal'. */
  linkTargetId?: string;
}

export interface TargetItem {
  id: string;
  title: string;
  subtitle: string;
  fileName: string;
  width: number;
  height: number;
  imageUrl: string;
  aspectVariant?: 'landscape' | 'portrait';
  hotspots?: TargetHotspot[];
  /** WGS84 latitude. Present when the place can be shown on the map. */
  lat?: number;
  /** WGS84 longitude. Present when the place can be shown on the map. */
  lng?: number;
  /** Optional cultural guide metadata for San Lorenzo AR prototype */
  era?: string;
  locationTag?: string;
  story?: string;
  funFact?: string;
}

export interface CompiledTargetDescriptor {
  id: string;
  title: string;
  width: number;
  height: number;
  featurePoints: number;
  contrastScore: number;
}

export interface CompiledMindBundle {
  version: number;
  createdAt: string;
  sizeLabel: string;
  sizeBytes: number;
  sourceLabel: string;
  descriptors: CompiledTargetDescriptor[];
}
