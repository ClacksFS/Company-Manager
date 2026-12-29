export interface WorldOrigin {
  lat: number;
  lon: number;
}

export interface BoundsMeters {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  width: number;
  height: number;
}

export interface RoadSegment {
  id: number;
  highway: string;
  name: string | null;
  ref: string | null;
  oneway: boolean;
  lanes: number | null;
  maxspeed: number | null;
  bridge: boolean;
  junction: string | null;
  surface: string | null;
  length: number;
  points: [number, number][];
}

export interface HighwayLabel {
  ref: string;
  name: string | null;
  highway: string;
  x: number;
  z: number;
  angle: number;
}

export interface StreetLabel {
  name: string;
  ref: string | null;
  highway: string;
  x: number;
  z: number;
  angle: number;
}

export interface GraphEdge {
  from: number;
  to: number;
  roadId: number;
  length: number;
  oneway: boolean;
  highway: string;
}

export interface RoadGraph {
  nodes: Record<string, [number, number]>;
  edges: GraphEdge[];
}

export interface RegionMeta {
  id: string;
  name: string;
  country: string;
  province: string;
  source: string;
  extractedAt: string;
  worldOrigin: WorldOrigin;
  bbox: {
    south: number;
    west: number;
    north: number;
    east: number;
  };
  boundsMeters: BoundsMeters;
  stats: {
    roadSegments: number;
    graphNodes: number;
    graphEdges: number;
    highwayRefs: string[];
    highwayLabels: number;
    streetLabels: number;
  };
}

export interface RegionMapData {
  meta: RegionMeta;
  roads: RoadSegment[];
  highwayLabels: HighwayLabel[];
  streetLabels: StreetLabel[];
  graph: RoadGraph;
}

export interface MapManifestEntry {
  id: string;
  name: string;
  file: string;
  unlocked: boolean;
  boundsMeters: BoundsMeters;
}

export interface MapManifest {
  worldOrigin: WorldOrigin;
  regions: MapManifestEntry[];
}
