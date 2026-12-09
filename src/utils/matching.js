/**
 * Core Matching Algorithm (Constrained Non-Reciprocal Derangement)
 * Guarantees:
 *  - No self-matches (A -> A impossible)
 *  - No reciprocal pairs (A -> B implies B !-> A) for N >= 3
 *  - Honors all Locked Pairings (forced Giver -> Receiver)
 *  - Honors all Exclusions (one-way or mutual forbidden pairings)
 *  - Prefers a single Hamiltonian cycle when possible; falls back to valid >=3-cycle cover
 */

function edgeKey(giverId, receiverId) {
  return `${giverId}::${receiverId}`;
}

export function buildForbiddenSet(exclusions = []) {
  const forbidden = new Set();
  for (const ex of exclusions) {
    if (!ex || !ex.giverId || !ex.receiverId) continue;
    forbidden.add(edgeKey(ex.giverId, ex.receiverId));
    if (ex.mutual) {
      forbidden.add(edgeKey(ex.receiverId, ex.giverId));
    }
  }
  return forbidden;
}

function cryptoRandomInt(maxExclusive) {
  if (maxExclusive <= 1) return 0;
  if (typeof globalThis.crypto?.getRandomValues !== "function") {
    throw new Error("Cryptographically secure random generator is unavailable.");
  }
  const arr = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  let r;
  do {
    globalThis.crypto.getRandomValues(arr);
    r = arr[0];
  } while (r >= limit);
  return r % maxExclusive;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createMatchId() {
  if (typeof globalThis.crypto?.getRandomValues !== "function") {
    throw new Error("Cryptographically secure random generator is unavailable.");
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  const ts = BigInt(Date.now());
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function makeMatch(giverId, receiverId) {
  return {
    id: createMatchId(giverId, receiverId),
    giverId,
    receiverId,
    status: "pending", // 'pending' | 'sent' | 'received'
    giverMarkedSentAt: null,
    giverMarkedSentAtIso: null,
    receivedAt: null,
    receivedAtIso: null,
    lastRemindedAt: null,
    lastRemindedAtIso: null,
    thankYouNote: "",
  };
}

/**
 * Checks whether a directed graph on M nodes is strongly connected.
 */
function isStronglyConnected(M, adj, revAdj) {
  if (M <= 1) return true;
  const bfs = (graph) => {
    const seen = new Uint8Array(M);
    const queue = [0];
    seen[0] = 1;
    let count = 1;
    for (let qi = 0; qi < queue.length; qi++) {
      const u = queue[qi];
      for (const v of graph[u]) {
        if (!seen[v]) {
          seen[v] = 1;
          count++;
          queue.push(v);
        }
      }
    }
    return count === M;
  };
  return bfs(adj) && bfs(revAdj);
}

/**
 * Attempts to find a randomized Hamiltonian cycle over M supernodes (M >= 3)
 * using Warnsdorff ordering with random tie-breaking.
 */
function findHamiltonianCycle(M, adj, adjSets, maxSteps = 60000) {
  // Pick the most constrained node as start (random tie-breaking)
  const order = shuffleArray(Array.from({ length: M }, (_, i) => i));
  order.sort((a, b) => adj[a].length - adj[b].length);
  const start = order[0];

  const visited = new Uint8Array(M);
  const path = new Array(M);
  visited[start] = 1;
  path[0] = start;
  let steps = 0;

  function dfs(depth, curr) {
    if (++steps > maxSteps) return false;
    if (depth === M) {
      return adjSets[curr].has(start);
    }

    // Collect unvisited neighbors of curr
    const candidates = [];
    for (const nxt of adj[curr]) {
      if (!visited[nxt]) candidates.push(nxt);
    }
    if (candidates.length === 0) return false;

    // Score by onward unvisited degree (Warnsdorff heuristic) with random jitter
    const scored = candidates.map((nxt) => {
      let onward = 0;
      for (const nn of adj[nxt]) {
        if (!visited[nn]) onward++;
      }
      return { nxt, onward, rand: Math.random() };
    });
    scored.sort((a, b) => a.onward - b.onward || a.rand - b.rand);

    for (const { nxt } of scored) {
      // Prune dead-end before last step
      if (depth < M - 1) {
        let canContinue = false;
        for (const nn of adj[nxt]) {
          if (!visited[nn]) {
            canContinue = true;
            break;
          }
        }
        if (!canContinue) continue;
      }

      visited[nxt] = 1;
      path[depth] = nxt;
      if (dfs(depth + 1, nxt)) return true;
      visited[nxt] = 0;
    }

    return false;
  }

  return dfs(1, start) ? path : null;
}

/**
 * Fallback solver: finds a randomized cycle cover (bijection next[0..M-1])
 * where every cycle has total staff length >= 3 and no forbidden edges are used.
 */
function findValidCycleCover(chains, allowedMatrix, maxSteps = 60000) {
  const M = chains.length;
  const next = new Int32Array(M).fill(-1);
  const usedIn = new Uint8Array(M);
  let steps = 0;

  // Precompute randomized adjacency lists per chain
  const adj = Array.from({ length: M }, (_, i) => {
    const targets = [];
    for (let j = 0; j < M; j++) {
      if (allowedMatrix[i][j]) targets.push(j);
    }
    return shuffleArray(targets);
  });

  function closesInvalidCycle(u, v) {
    if (u === v) {
      return chains[u].length < 3;
    }
    let totalLen = 0;
    let cur = v;
    while (cur !== -1) {
      totalLen += chains[cur].length;
      if (cur === u) {
        return totalLen < 3;
      }
      cur = next[cur];
    }
    return false;
  }

  function backtrack(assignedCount) {
    if (++steps > maxSteps) return false;
    if (assignedCount === M) return true;

    // MRV: pick unassigned node u with fewest currently valid targets
    let bestU = -1;
    let bestCandidates = null;
    let bestCount = Infinity;

    for (let u = 0; u < M; u++) {
      if (next[u] !== -1) continue;
      const valid = [];
      for (const v of adj[u]) {
        if (usedIn[v]) continue;
        if (closesInvalidCycle(u, v)) continue;
        valid.push(v);
      }
      if (valid.length === 0) return false;
      if (valid.length < bestCount) {
        bestCount = valid.length;
        bestU = u;
        bestCandidates = valid;
        if (bestCount === 1) break;
      }
    }

    const shuffledCandidates = shuffleArray(bestCandidates);
    for (const v of shuffledCandidates) {
      next[bestU] = v;
      usedIn[v] = 1;
      if (backtrack(assignedCount + 1)) return true;
      next[bestU] = -1;
      usedIn[v] = 0;
    }

    return false;
  }

  return backtrack(0) ? Array.from(next) : null;
}

/**
 * Generates non-reciprocal matches respecting optional lockedPairs and exclusions.
 */
export function generateMatches(staffList, options = {}) {
  const { lockedPairs = [], exclusions = [] } = options;
  const active = staffList.filter((s) => s.isActive !== false);
  if (active.length < 3) {
    throw new Error("At least 3 active staff members are required to generate non-reciprocal matches.");
  }

  const activeIds = new Set(active.map((s) => s.id));
  const forbidden = buildForbiddenSet(exclusions);

  // Fast path: no constraints at all -> O(N) Fisher-Yates single cycle
  const activeLocks = lockedPairs.filter((lp) => activeIds.has(lp.giverId) && activeIds.has(lp.receiverId));
  const hasActiveExclusions = exclusions.some(
    (ex) => activeIds.has(ex.giverId) && activeIds.has(ex.receiverId)
  );

  if (activeLocks.length === 0 && !hasActiveExclusions) {
    const shuffled = shuffleArray(active);
    return shuffled.map((giver, idx) => {
      const receiver = shuffled[(idx + 1) % shuffled.length];
      return makeMatch(giver.id, receiver.id);
    });
  }

  // Validate locked pairs & build lock maps
  const lockedOut = new Map();
  const lockedIn = new Map();

  for (const lp of activeLocks) {
    if (lp.giverId === lp.receiverId) {
      throw new Error("A staff member cannot be locked to themselves.");
    }
    if (lockedOut.has(lp.giverId)) {
      throw new Error("A staff member cannot be locked to give to multiple receivers.");
    }
    if (lockedIn.has(lp.receiverId)) {
      throw new Error("A staff member cannot be locked to receive from multiple givers.");
    }
    if (forbidden.has(edgeKey(lp.giverId, lp.receiverId))) {
      throw new Error("A locked pairing conflicts with an exclusion rule.");
    }
    lockedOut.set(lp.giverId, lp.receiverId);
    lockedIn.set(lp.receiverId, lp.giverId);
  }

  // Check for reciprocal 2-cycles in locked pairs
  for (const [giverId, receiverId] of lockedOut.entries()) {
    if (lockedOut.get(receiverId) === giverId) {
      throw new Error("Reciprocal locked pairings (A → B and B → A) are not allowed.");
    }
  }

  // Decompose locked graph into open chains and closed cycles
  const visited = new Set();
  const chains = []; // Array of arrays of staffIds: [head, ..., tail]
  const fixedEdges = []; // [giverId, receiverId] from closed locked cycles

  // 1. Open chains start at nodes with no locked incoming edge
  for (const member of active) {
    if (lockedIn.has(member.id) || visited.has(member.id)) continue;
    const chain = [];
    let curr = member.id;
    while (curr && !visited.has(curr)) {
      visited.add(curr);
      chain.push(curr);
      curr = lockedOut.get(curr);
    }
    chains.push(chain);
  }

  // 2. Remaining unvisited nodes must belong to closed locked cycles
  for (const member of active) {
    if (visited.has(member.id)) continue;
    const cycle = [];
    let curr = member.id;
    while (curr && !visited.has(curr)) {
      visited.add(curr);
      cycle.push(curr);
      curr = lockedOut.get(curr);
    }
    if (cycle.length < 3) {
      throw new Error("Locked pairings cannot form a self-match or reciprocal 2-person loop.");
    }
    for (let i = 0; i < cycle.length; i++) {
      fixedEdges.push([cycle[i], cycle[(i + 1) % cycle.length]]);
    }
  }

  // Check remaining nodes outside closed cycles
  const remainingCount = chains.reduce((sum, c) => sum + c.length, 0);
  if (remainingCount === 0) {
    return fixedEdges.map(([g, r]) => makeMatch(g, r));
  }
  if (remainingCount < 3) {
    throw new Error(
      "Cannot complete matching: locked loops leave fewer than 3 remaining participants."
    );
  }

  // Collect all internal locked edges inside open chains
  const allEdges = [...fixedEdges];
  for (const chain of chains) {
    for (let i = 0; i < chain.length - 1; i++) {
      allEdges.push([chain[i], chain[i + 1]]);
    }
  }

  const M = chains.length;
  const canConnect = (i, j) => {
    const tail = chains[i][chains[i].length - 1];
    const head = chains[j][0];
    if (tail === head) return false;
    return !forbidden.has(edgeKey(tail, head));
  };

  if (M === 1) {
    if (!canConnect(0, 0)) {
      throw new Error("No valid non-reciprocal matching exists with the current locked pairs and exclusions.");
    }
    const tail = chains[0][chains[0].length - 1];
    const head = chains[0][0];
    allEdges.push([tail, head]);
    return allEdges.map(([g, r]) => makeMatch(g, r));
  }

  if (M === 2) {
    if (canConnect(0, 1) && canConnect(1, 0)) {
      allEdges.push([chains[0][chains[0].length - 1], chains[1][0]]);
      allEdges.push([chains[1][chains[1].length - 1], chains[0][0]]);
      return allEdges.map(([g, r]) => makeMatch(g, r));
    }
    if (chains[0].length >= 3 && chains[1].length >= 3 && canConnect(0, 0) && canConnect(1, 1)) {
      allEdges.push([chains[0][chains[0].length - 1], chains[0][0]]);
      allEdges.push([chains[1][chains[1].length - 1], chains[1][0]]);
      return allEdges.map(([g, r]) => makeMatch(g, r));
    }
    throw new Error("No valid non-reciprocal matching exists with the current locked pairs and exclusions.");
  }

  // M >= 3: Build adjacency for Hamiltonian cycle (no self-edges i === j)
  const adj = Array.from({ length: M }, () => []);
  const revAdj = Array.from({ length: M }, () => []);
  const adjSets = Array.from({ length: M }, () => new Set());
  const allowedMatrix = Array.from({ length: M }, () => new Uint8Array(M));

  for (let i = 0; i < M; i++) {
    for (let j = 0; j < M; j++) {
      if (!canConnect(i, j)) continue;
      if (i === j) {
        if (chains[i].length >= 3) allowedMatrix[i][j] = 1;
      } else {
        allowedMatrix[i][j] = 1;
        adj[i].push(j);
        revAdj[j].push(i);
        adjSets[i].add(j);
      }
    }
  }

  // Attempt A: Single Hamiltonian cycle across all M chains
  if (isStronglyConnected(M, adj, revAdj)) {
    const cyclePath = findHamiltonianCycle(M, adj, adjSets);
    if (cyclePath) {
      for (let i = 0; i < M; i++) {
        const fromChain = chains[cyclePath[i]];
        const toChain = chains[cyclePath[(i + 1) % M]];
        allEdges.push([fromChain[fromChain.length - 1], toChain[0]]);
      }
      return allEdges.map(([g, r]) => makeMatch(g, r));
    }
  }

  // Attempt B: General valid cycle cover (every cycle has >= 3 staff)
  const coverNext = findValidCycleCover(chains, allowedMatrix);
  if (coverNext) {
    for (let i = 0; i < M; i++) {
      const fromChain = chains[i];
      const toChain = chains[coverNext[i]];
      allEdges.push([fromChain[fromChain.length - 1], toChain[0]]);
    }
    return allEdges.map(([g, r]) => makeMatch(g, r));
  }

  throw new Error("No valid non-reciprocal matching exists with the current locked pairs and exclusions.");
}

/**
 * Evaluates current matches against lockedPairs and exclusions for UI feedback.
 */
export function evaluateMatchingRules(matches = [], lockedPairs = [], exclusions = []) {
  const activeEdges = new Map();
  for (const m of matches) {
    activeEdges.set(edgeKey(m.giverId, m.receiverId), m.id);
  }

  const satisfiedLockIds = new Set();
  const unsatisfiedLockIds = new Set();
  const lockedMatchIds = new Set();

  for (const lp of lockedPairs) {
    const matchId = activeEdges.get(edgeKey(lp.giverId, lp.receiverId));
    if (matchId) {
      satisfiedLockIds.add(lp.id);
      lockedMatchIds.add(matchId);
    } else {
      unsatisfiedLockIds.add(lp.id);
    }
  }

  const violatedExclusionIds = new Set();
  const violatedMatchIds = new Set();

  for (const ex of exclusions) {
    const forwardMatch = activeEdges.get(edgeKey(ex.giverId, ex.receiverId));
    const reverseMatch = ex.mutual ? activeEdges.get(edgeKey(ex.receiverId, ex.giverId)) : null;
    if (forwardMatch) {
      violatedExclusionIds.add(ex.id);
      violatedMatchIds.add(forwardMatch);
    }
    if (reverseMatch) {
      violatedExclusionIds.add(ex.id);
      violatedMatchIds.add(reverseMatch);
    }
  }

  const pendingChangesCount = unsatisfiedLockIds.size + violatedExclusionIds.size;

  return {
    satisfiedLockIds,
    unsatisfiedLockIds,
    lockedMatchIds,
    violatedExclusionIds,
    violatedMatchIds,
    pendingChangesCount,
    isInSync: pendingChangesCount === 0,
  };
}

/**
 * Safely splices a late joiner into an existing locked chain without reshuffling,
 * avoiding locked pairings and exclusions.
 */
export function spliceLateJoiner(matches, newStaffId, options = {}) {
  const { lockedPairs = [], exclusions = [] } = options;
  const lockedEdgeSet = new Set(lockedPairs.map((lp) => edgeKey(lp.giverId, lp.receiverId)));
  const forbidden = buildForbiddenSet(exclusions);

  const isSafeTarget = (m) =>
    !lockedEdgeSet.has(edgeKey(m.giverId, m.receiverId)) &&
    !forbidden.has(edgeKey(m.giverId, newStaffId)) &&
    !forbidden.has(edgeKey(newStaffId, m.receiverId));

  const target =
    matches.find((m) => m.status === "pending" && isSafeTarget(m)) ||
    matches.find((m) => isSafeTarget(m));

  if (!target) {
    throw new Error(
      "No unlocked, exclusion-safe link available to splice into. Unlock and re-roll matches instead."
    );
  }

  const originalReceiverId = target.receiverId;
  target.receiverId = newStaffId;

  const newMatch = makeMatch(newStaffId, originalReceiverId);
  return [...matches, newMatch];
}

/**
 * Removes a dropout and stitches their giver directly to their receiver.
 * If direct stitching violates an exclusion, attempts a safe 2-opt swap with an unlocked pending link.
 */
export function removeAndStitchDropout(matches, dropoutStaffId, options = {}) {
  const { lockedPairs = [], exclusions = [] } = options;
  const incoming = matches.find((m) => m.receiverId === dropoutStaffId);
  const outgoing = matches.find((m) => m.giverId === dropoutStaffId);

  if (!incoming || !outgoing) {
    return matches.filter((m) => m.giverId !== dropoutStaffId && m.receiverId !== dropoutStaffId);
  }

  if (incoming.giverId === outgoing.receiverId) {
    throw new Error("Cannot stitch dropout: fewer than 3 participants would remain.");
  }

  const forbidden = buildForbiddenSet(exclusions);
  const lockedEdgeSet = new Set(lockedPairs.map((lp) => edgeKey(lp.giverId, lp.receiverId)));
  const giverA = incoming.giverId;
  const receiverB = outgoing.receiverId;

  const createsReciprocal = (g, r, remaining) =>
    remaining.some((m) => m.giverId === r && m.receiverId === g);

  const remaining = matches.filter((m) => m.id !== outgoing.id);

  if (!forbidden.has(edgeKey(giverA, receiverB)) && !createsReciprocal(giverA, receiverB, remaining)) {
    incoming.receiverId = receiverB;
    if (incoming.status === "received") {
      incoming.status = "pending";
      incoming.receivedAt = null;
    }
    return remaining;
  }

  // Try 2-opt swap with another unlocked link (C -> D) => (A -> D) and (C -> B)
  const swapCandidate = remaining.find((m) => {
    if (m.id === incoming.id) return false;
    if (lockedEdgeSet.has(edgeKey(m.giverId, m.receiverId))) return false;
    const c = m.giverId;
    const d = m.receiverId;
    if (giverA === d || c === receiverB) return false;
    if (forbidden.has(edgeKey(giverA, d)) || forbidden.has(edgeKey(c, receiverB))) return false;
    if (giverA === receiverB || c === d) return false;
    // Ensure neither new edge creates a 2-cycle
    const others = remaining.filter((x) => x.id !== incoming.id && x.id !== m.id);
    if (d === c && giverA === receiverB) return false;
    if (giverA === c && d === receiverB) return false;
    if (others.some((x) => (x.giverId === d && x.receiverId === giverA) || (x.giverId === receiverB && x.receiverId === c))) {
      return false;
    }
    return true;
  });

  if (swapCandidate) {
    const oldD = swapCandidate.receiverId;
    incoming.receiverId = oldD;
    swapCandidate.receiverId = receiverB;
    [incoming, swapCandidate].forEach((m) => {
      if (m.status === "received") {
        m.status = "pending";
        m.receivedAt = null;
      }
    });
    return remaining;
  }

  throw new Error(
    "Cannot safely stitch around this dropout without violating an exclusion rule. Unlock and re-roll matches."
  );
}
