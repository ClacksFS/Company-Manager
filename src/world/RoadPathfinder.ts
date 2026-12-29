import type { GraphEdge, RegionMapData } from '../types/map';

export interface DirectedEdge {
  to: number;
  length: number;
  highway: string;
}

export class RoadPathfinder {
  public readonly nodes = new Map<number, [number, number]>();
  public readonly adjacency = new Map<number, DirectedEdge[]>();

  constructor(region: RegionMapData) {
    for (const [idStr, coords] of Object.entries(region.graph.nodes)) {
      const id = Number(idStr);
      this.nodes.set(id, coords);
      this.adjacency.set(id, []);
    }

    const addEdge = (from: number, to: number, edge: GraphEdge) => {
      if (from === to || edge.length < 0.1) return;
      const list = this.adjacency.get(from);
      if (!list) return;
      if (!list.some((e) => e.to === to)) {
        list.push({ to, length: edge.length, highway: edge.highway });
      }
    };

    for (const edge of region.graph.edges) {
      addEdge(edge.from, edge.to, edge);
      if (!edge.oneway) {
        addEdge(edge.to, edge.from, edge);
      }
    }
  }

  /**
   * Finds the nearest graph node that has at least one outgoing road connection.
   */
  public findNearestConnectedNode(x: number, z: number): number | null {
    let bestId: number | null = null;
    let bestDistSq = Infinity;

    for (const [id, [nx, nz]] of this.nodes.entries()) {
      const out = this.adjacency.get(id);
      if (!out || out.length === 0) continue;
      const dx = nx - x;
      const dz = nz - z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestId = id;
      }
    }
    return bestId;
  }

  /**
   * Computes shortest path between two graph nodes using A* search.
   * Returns an ordered array of node IDs [startId, ..., goalId], or null if unreachable.
   */
  public findPath(startId: number, goalId: number): number[] | null {
    if (startId === goalId) return [startId];
    const goalCoords = this.nodes.get(goalId);
    if (!goalCoords || !this.nodes.has(startId)) return null;

    const heuristic = (id: number): number => {
      const c = this.nodes.get(id);
      if (!c) return 0;
      return Math.hypot(c[0] - goalCoords[0], c[1] - goalCoords[1]);
    };

    const gScore = new Map<number, number>([[startId, 0]]);
    const fScore = new Map<number, number>([[startId, heuristic(startId)]]);
    const cameFrom = new Map<number, number>();
    const openSet = new Set<number>([startId]);
    const closedSet = new Set<number>();

    while (openSet.size > 0) {
      // Pick node in openSet with lowest fScore (graph has ~1.4k nodes so linear scan is <0.2ms)
      let current = -1;
      let lowestF = Infinity;
      for (const id of openSet) {
        const f = fScore.get(id) ?? Infinity;
        if (f < lowestF) {
          lowestF = f;
          current = id;
        }
      }

      if (current === goalId) {
        const path: number[] = [current];
        let cursor = current;
        while (cameFrom.has(cursor)) {
          cursor = cameFrom.get(cursor)!;
          path.push(cursor);
        }
        path.reverse();
        return path;
      }

      openSet.delete(current);
      closedSet.add(current);

      const currentG = gScore.get(current) ?? Infinity;
      const neighbors = this.adjacency.get(current) ?? [];

      for (const edge of neighbors) {
        if (closedSet.has(edge.to)) continue;
        const tentativeG = currentG + edge.length;
        if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
          cameFrom.set(edge.to, current);
          gScore.set(edge.to, tentativeG);
          fScore.set(edge.to, tentativeG + heuristic(edge.to));
          openSet.add(edge.to);
        }
      }
    }

    return null;
  }

  public getEdge(from: number, to: number): DirectedEdge | undefined {
    return this.adjacency.get(from)?.find((e) => e.to === to);
  }
}
