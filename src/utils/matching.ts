export interface StaffMember {
  id: string;
  fullName: string;
  department: string;
  workMode: "onsite" | "remote";
  wishlistNotes?: string;
  isActive?: boolean;
}

export interface MatchPair {
  id: string;
  giverId: string;
  receiverId: string;
  status: "pending" | "sent" | "received";
  giverMarkedSentAt: string | null;
  receivedAt: string | null;
  lastRemindedAt: string | null;
  thankYouNote?: string;
}

export interface LockedPairRule {
  id: string;
  giverId: string;
  receiverId: string;
}

export interface ExclusionRule {
  id: string;
  giverId: string;
  receiverId: string;
  mutual: boolean;
}

export interface MatchingOptions {
  lockedPairs?: LockedPairRule[];
  exclusions?: ExclusionRule[];
}

function edgeKey(giverId: string, receiverId: string): string {
  return `${giverId}::${receiverId}`;
}

export function buildForbiddenSet(exclusions: ExclusionRule[] = []): Set<string> {
  const forbidden = new Set<string>();
  for (const ex of exclusions) {
    forbidden.add(edgeKey(ex.giverId, ex.receiverId));
    if (ex.mutual) {
      forbidden.add(edgeKey(ex.receiverId, ex.giverId));
    }
  }
  return forbidden;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeMatch(giverId: string, receiverId: string): MatchPair {
  return {
    id: `m-${giverId}-${receiverId}`,
    giverId,
    receiverId,
    status: "pending",
    giverMarkedSentAt: null,
    receivedAt: null,
    lastRemindedAt: null,
  };
}

export function generateMatches(staff: StaffMember[], options: MatchingOptions = {}): MatchPair[] {
  const { lockedPairs = [], exclusions = [] } = options;
  const active = staff.filter((s) => s.isActive !== false);
  if (active.length < 3) {
    throw new Error("At least 3 participants are required to avoid reciprocal matches.");
  }

  const activeIds = new Set(active.map((s) => s.id));
  const forbidden = buildForbiddenSet(exclusions);
  const activeLocks = lockedPairs.filter((lp) => activeIds.has(lp.giverId) && activeIds.has(lp.receiverId));
  const hasActiveExclusions = exclusions.some(
    (ex) => activeIds.has(ex.giverId) && activeIds.has(ex.receiverId)
  );

  if (activeLocks.length === 0 && !hasActiveExclusions) {
    const shuffled = shuffleArray(active);
    return shuffled.map((giver, index) => {
      const receiver = shuffled[(index + 1) % shuffled.length];
      return makeMatch(giver.id, receiver.id);
    });
  }

  const lockedOut = new Map<string, string>();
  const lockedIn = new Map<string, string>();
  for (const lp of activeLocks) {
    if (lp.giverId === lp.receiverId) throw new Error("A staff member cannot be locked to themselves.");
    if (lockedOut.has(lp.giverId)) throw new Error("Duplicate locked giver.");
    if (lockedIn.has(lp.receiverId)) throw new Error("Duplicate locked receiver.");
    if (forbidden.has(edgeKey(lp.giverId, lp.receiverId))) {
      throw new Error("A locked pairing conflicts with an exclusion rule.");
    }
    lockedOut.set(lp.giverId, lp.receiverId);
    lockedIn.set(lp.receiverId, lp.giverId);
  }
  for (const [g, r] of lockedOut.entries()) {
    if (lockedOut.get(r) === g) {
      throw new Error("Reciprocal locked pairings are not allowed.");
    }
  }

  const visited = new Set<string>();
  const chains: string[][] = [];
  const fixedEdges: [string, string][] = [];

  for (const member of active) {
    if (lockedIn.has(member.id) || visited.has(member.id)) continue;
    const chain: string[] = [];
    let curr: string | undefined = member.id;
    while (curr && !visited.has(curr)) {
      visited.add(curr);
      chain.push(curr);
      curr = lockedOut.get(curr);
    }
    chains.push(chain);
  }

  for (const member of active) {
    if (visited.has(member.id)) continue;
    const cycle: string[] = [];
    let curr: string | undefined = member.id;
    while (curr && !visited.has(curr)) {
      visited.add(curr);
      cycle.push(curr);
      curr = lockedOut.get(curr);
    }
    if (cycle.length < 3) throw new Error("Locked pairings cannot form a loop of fewer than 3 people.");
    for (let i = 0; i < cycle.length; i++) {
      fixedEdges.push([cycle[i], cycle[(i + 1) % cycle.length]]);
    }
  }

  const remainingCount = chains.reduce((sum, c) => sum + c.length, 0);
  if (remainingCount === 0) return fixedEdges.map(([g, r]) => makeMatch(g, r));
  if (remainingCount < 3) {
    throw new Error("Locked loops leave fewer than 3 remaining participants.");
  }

  const allEdges: [string, string][] = [...fixedEdges];
  for (const chain of chains) {
    for (let i = 0; i < chain.length - 1; i++) {
      allEdges.push([chain[i], chain[i + 1]]);
    }
  }

  const M = chains.length;
  const canConnect = (i: number, j: number): boolean => {
    const tail = chains[i][chains[i].length - 1];
    const head = chains[j][0];
    return tail !== head && !forbidden.has(edgeKey(tail, head));
  };

  if (M === 1) {
    if (!canConnect(0, 0)) throw new Error("No valid matching exists for current constraints.");
    allEdges.push([chains[0][chains[0].length - 1], chains[0][0]]);
    return allEdges.map(([g, r]) => makeMatch(g, r));
  }

  const next = new Int32Array(M).fill(-1);
  const usedIn = new Uint8Array(M);
  const adj: number[][] = Array.from({ length: M }, (_, i) => {
    const targets: number[] = [];
    for (let j = 0; j < M; j++) {
      if (!canConnect(i, j)) continue;
      if (i === j && chains[i].length < 3) continue;
      targets.push(j);
    }
    return shuffleArray(targets);
  });

  let steps = 0;
  const maxSteps = 60000;

  const closesInvalidCycle = (u: number, v: number): boolean => {
    if (u === v) return chains[u].length < 3;
    let totalLen = 0;
    let cur = v;
    while (cur !== -1) {
      totalLen += chains[cur].length;
      if (cur === u) return totalLen < 3;
      cur = next[cur];
    }
    return false;
  };

  const backtrack = (assigned: number): boolean => {
    if (++steps > maxSteps) return false;
    if (assigned === M) return true;
    let bestU = -1;
    let bestCandidates: number[] = [];
    let bestCount = Infinity;
    for (let u = 0; u < M; u++) {
      if (next[u] !== -1) continue;
      const valid = adj[u].filter((v) => !usedIn[v] && !closesInvalidCycle(u, v));
      if (valid.length === 0) return false;
      if (valid.length < bestCount) {
        bestCount = valid.length;
        bestU = u;
        bestCandidates = valid;
        if (bestCount === 1) break;
      }
    }
    for (const v of shuffleArray(bestCandidates)) {
      next[bestU] = v;
      usedIn[v] = 1;
      if (backtrack(assigned + 1)) return true;
      next[bestU] = -1;
      usedIn[v] = 0;
    }
    return false;
  };

  if (!backtrack(0)) {
    throw new Error("No valid non-reciprocal matching exists with the current locked pairs and exclusions.");
  }

  for (let i = 0; i < M; i++) {
    const fromChain = chains[i];
    const toChain = chains[next[i]];
    allEdges.push([fromChain[fromChain.length - 1], toChain[0]]);
  }

  return allEdges.map(([g, r]) => makeMatch(g, r));
}

export function spliceLateJoiner(
  matches: MatchPair[],
  newStaffId: string,
  options: MatchingOptions = {}
): MatchPair[] {
  const { lockedPairs = [], exclusions = [] } = options;
  const lockedEdgeSet = new Set(lockedPairs.map((lp) => edgeKey(lp.giverId, lp.receiverId)));
  const forbidden = buildForbiddenSet(exclusions);

  const isSafe = (m: MatchPair) =>
    !lockedEdgeSet.has(edgeKey(m.giverId, m.receiverId)) &&
    !forbidden.has(edgeKey(m.giverId, newStaffId)) &&
    !forbidden.has(edgeKey(newStaffId, m.receiverId));

  const target = matches.find((m) => m.status === "pending" && isSafe(m)) || matches.find(isSafe);
  if (!target) {
    throw new Error("No unlocked, exclusion-safe match available to splice into.");
  }

  const originalReceiverId = target.receiverId;
  target.receiverId = newStaffId;

  return [...matches, makeMatch(newStaffId, originalReceiverId)];
}
