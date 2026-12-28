// Productive Bees 13.14.0: one type gene per bee, uniform integer purity
// 10..37 at typeGenePurity=33. The indexer keeps overflow between eggs.
function beesForEggs(eggs) {
  if (!eggs) return 0;
  const target = 100 * eggs;
  function enough(n) {
    if (37 * n < target) return false;
    if (10 * n >= target) return true;
    // Discrete Fourier inversion of the sum of n uniform rolls. Use a
    // square wave with its rising edge between target-1 and target. Its
    // next edges lie outside the support or >140 sqrt(n) from the mean
    // (Hoeffding tail < 1e-23), keeping even large orders inexpensive.
    const offset = 23.5 * n - target + 0.5;
    const radius = Math.min(13.5 * n, 140 * Math.sqrt(n));
    const half = 2 * Math.ceil((Math.abs(offset) + radius + 1) / 2);
    let probability = 0.5;
    for (let k = 1; k < half; k += 2) {
      const angle = Math.PI * k / half;
      const sine = Math.sin(angle / 2);
      const roll = Math.sin(14 * angle) / (28 * sine);
      probability += Math.sin(offset * angle) * roll ** n / (half * sine);
    }
    return probability >= 0.95;
  }
  // The distribution is symmetric; below the mean requirement cannot suffice.
  let low = Math.ceil(target / 23.5);
  let high = low + Math.ceil(3 * Math.sqrt(low)) + 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (enough(mid)) high = mid;
    else low = mid + 1;
  }
  return low;
}

// Resolve dependency choices first, then combine all requests before expanding a bee.
function plan(book, root, quantity, stock = {}, choices = {}, options = {}) {
  const { eggStock = {}, lines = {} } = options;
  // A recipe producing an egg does not mean another recipe consumes it.
  const breedingTargets = new Set();
  for (const bee of Object.values(book))
    for (const route of bee.routes)
      for (const [id, , role] of route.deps)
        if (book[id]?.selfBreed && (role === "蜂蛋" || role === "制蛋"))
          breedingTargets.add(id);
  const supplied = (k) => book[k].selfBreed && !!lines[k];
  const graph = {},
    path = new Set(),
    order = [],
    needs = {},
    materials = {},
    gear = new Set(),
    eggs = {};
  const retained = (role) => role === "亲本" || role === "协作";
  function visit(id) {
    if (path.has(id)) return false;
    if (graph[id]) return true;
    path.add(id);
    const source = book[id];
    const routes = source.routes.slice();
    // Reciprocal mushroom conversions need one wild founder, not a chain
    // of detours through other colours before reaching the same wild nest.
    const founder =
      path.size > 1 &&
      routes.some(
        (r) => r.kind === "喂养转换" && r.deps.some(([k]) => path.has(k)),
      );
    const priority = (r) =>
      id === root && r.kind === "蜂蛋"
        ? r.id === choices[id]
          ? -20
          : -15
        : r.id === choices[id]
          ? -10
          : founder &&
              r.kind === "特殊" &&
              !r.deps.length &&
              !routes.some((x) =>
                x.deps.some(([k]) => stock[k] && !path.has(k)),
              )
            ? -1
            : [
                "繁殖",
                "喂养转换",
                "蜂蛋",
                "诱集",
                "钓鱼",
                "交易",
                "特殊",
              ].indexOf(r.kind);
    const rank = (r) =>
      r.deps.reduce(
        (sum, [k]) =>
          sum +
          (stock[k] || supplied(k)
            ? 0
            : book[k].routes.some((x) => !x.deps.length)
              ? 1
              : 2),
        0,
      );
    routes.sort((a, b) => priority(a) - priority(b) || rank(a) - rank(b));
    const r = routes.find(
      (r) => supplied(id) || r.deps.every(([k]) => visit(k)),
    );
    path.delete(id);
    if (!r && routes.length && id !== root) return false;
    graph[id] = r || {
      id: "无可展开配方",
      kind: "特殊",
      deps: [],
      notes: ["无可用的非循环路径，请核对 JEI 或补录库存。"],
      items: {},
      gear: [],
    };
    order.push(id);
    return true;
  }
  visit(root);
  const need = (k) => (needs[k] ??= { consume: 0, keep: 0, eggs: 0 });
  if (breedingTargets.has(root)) need(root).eggs = quantity;
  else need(root).keep = quantity;
  const rows = {};
  for (const id of order.slice().reverse()) {
    if (!needs[id]) continue;
    const { consume, keep, eggs: requested } = needs[id];
    const r = graph[id],
      have = stock[id] || 0;
    const stored = eggStock[id] || 0;
    const missing = Math.max(0, requested - stored);
    const ready = supplied(id);
    const recipeEgg = r.kind === "蜂蛋" || r.kind === "交易";
    // An intermediate egg producer needs one pair, not a pair per consumer.
    // For a finished egg order, use a direct egg recipe without hatching it.
    const line =
      breedingTargets.has(id) &&
      (ready ||
        (missing > 0 && (id !== root || !recipeEgg || have >= 2)) ||
        (consume > 0 &&
          consume + keep > have + Math.max(0, stored - requested)));
    const direct = !line && recipeEgg ? missing : 0;
    const geneBees = direct ? 0 : beesForEggs(missing);
    const convert = line ? 0 : geneBees;
    const total = line ? 2 : consume + keep + convert;
    // Reserve eggs for explicit orders before using any surplus as live bees.
    const hatch = ready
      ? 0
      : Math.min(Math.max(0, stored - requested), Math.max(0, total - have));
    const left = ready ? 0 : Math.max(0, total - have - hatch);
    const times = Math.ceil((left + direct) / (r.yield || 1));
    // A breeding pair or a running line is not an egg in storage.
    const pending = missing > 0 || (!ready && (left > 0 || hatch > 0));
    const row = (rows[id] = {
      id,
      total,
      have,
      left,
      requested,
      missing,
      hatch,
      direct,
      convert,
      geneBees,
      ready,
      line,
      pending,
      r,
      times,
      keep,
      consume,
      children: [],
      items: {},
    });
    if (!times) continue;
    for (const [k, n, role] of r.deps) {
      let count = retained(role) ? n : n * times;
      if (role === "蜂蛋" || role === "制蛋") {
        // Accept cached catalogs that encoded an egg as four consumed bees.
        if (role === "制蛋") count /= 4;
        eggs[k] = (eggs[k] || 0) + count;
        need(k).eggs += count;
        row.children.push({ k, count, role: "蜂蛋" });
        continue;
      }
      if (retained(role)) need(k).keep = Math.max(need(k).keep, count);
      else need(k).consume += count;
      row.children.push({ k, count, role });
    }
    for (const [k, n] of Object.entries(r.items)) {
      row.items[k] = n * times;
      materials[k] = (materials[k] || 0) + n * times;
    }
    r.gear.forEach((g) => gear.add(g));
  }
  const steps = order.filter((k) => rows[k]?.pending);
  steps.forEach((k, i) => (rows[k].step = i + 1));
  return {
    breedingTargets,
    graph,
    rows,
    steps,
    materials,
    gear: [...gear],
    eggs,
    setup: steps.filter(
      (k) => rows[k].line && !rows[k].ready && rows[k].left > 0,
    ),
  };
}
if (typeof module !== "undefined") module.exports = Object.assign(plan, { beesForEggs });
