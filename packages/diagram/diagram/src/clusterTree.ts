/**
 * Which cluster holds what, settled once for both readers of clusters: the scene
 * graph a layout runs over, and the data a diagram is built from.
 *
 * A cluster names nodes and other clusters. A node belongs to the first cluster that
 * names it and a cluster to the first cluster that names it, in source order; a
 * membership that would make a cluster its own ancestor is ignored, and so is an
 * id that is neither. A cluster with no node anywhere inside it is dropped.
 */

/** A cluster as declared: its id and the ids it names. */
export interface DeclaredCluster {
  id: string;
  members: readonly string[];
}

/** A cluster with its place in the tree settled. */
export interface NestedCluster {
  id: string;
  /** The nodes and clusters directly inside, in the order they were named. */
  direct: string[];
  /** Every node inside, through any nested cluster, in that same order. */
  members: string[];
  /** The cluster this one is directly inside. */
  parent?: string;
}

/** Who holds what before empty clusters are dropped: each claimed member's cluster, and each cluster's own members. */
export interface ClusterClaims {
  /** The cluster each node and cluster is directly inside. */
  parentOf: Map<string, string>;
  /** By cluster id: the nodes and clusters it holds directly, in the order they were named. */
  direct: Map<string, string[]>;
}

/** Settles which cluster holds each member, by the rule above, keeping clusters with nothing inside. */
export function claimClusters(declared: readonly DeclaredCluster[], isNode: (id: string) => boolean): ClusterClaims {
  const clusterIds = new Set(declared.map((g) => g.id));
  const parentOf = new Map<string, string>();
  const direct = new Map<string, string[]>();

  const isAncestorOrSelf = (candidate: string, of: string): boolean => {
    for (let at: string | undefined = of; at !== undefined; at = parentOf.get(at)) {
      if (at === candidate) return true;
    }
    return false;
  };

  for (const cluster of declared) {
    const own: string[] = [];
    for (const id of cluster.members) {
      if (isNode(id)) {
        if (parentOf.has(id)) continue;
        parentOf.set(id, cluster.id);
        own.push(id);
      } else if (clusterIds.has(id) && !parentOf.has(id) && !isAncestorOrSelf(id, cluster.id)) {
        parentOf.set(id, cluster.id);
        own.push(id);
      }
    }
    direct.set(cluster.id, own);
  }
  return { parentOf, direct };
}

export function nestClusters(
  declared: readonly DeclaredCluster[],
  isNode: (id: string) => boolean,
): NestedCluster[] {
  const clusterIds = new Set(declared.map((g) => g.id));
  const { parentOf, direct } = claimClusters(declared, isNode);

  const flat = new Map<string, string[]>();
  const flatten = (id: string): string[] => {
    const known = flat.get(id);
    if (known !== undefined) return known;
    const out: string[] = [];
    for (const member of direct.get(id)!) {
      if (clusterIds.has(member)) out.push(...flatten(member));
      else out.push(member);
    }
    flat.set(id, out);
    return out;
  };

  const live = new Set(declared.filter((g) => flatten(g.id).length > 0).map((g) => g.id));
  return declared.filter((g) => live.has(g.id)).map((g) => {
    const parent = parentOf.get(g.id);
    return {
      id: g.id,
      direct: direct.get(g.id)!.filter((id) => !clusterIds.has(id) || live.has(id)),
      members: flat.get(g.id)!,
      ...(parent !== undefined ? { parent } : {}),
    };
  });
}
