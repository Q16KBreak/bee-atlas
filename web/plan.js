// Resolve dependency choices first, then combine all requests before expanding a bee.
function plan(book, root, quantity, stock = {}, choices = {}, options = {}) {
  const { goal, eggStock = {}, lines = {} } = options;
  const auto = goal === "eggs" || goal === "line";
  const building = goal === "line" && book[root].selfBreed;
  const supplied = (k) => auto && book[k].selfBreed && !!lines[k];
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
      auto && id === root && !building && r.kind === "蜂蛋"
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
  if (auto && !building) need(root).eggs = quantity;
  else need(root).keep = building ? 2 : quantity;
  const rows = {};
  for (const id of order.slice().reverse()) {
    if (!needs[id]) continue;
    const { consume, keep, eggs: requested } = needs[id];
    const r = graph[id],
      have = stock[id] || 0;
    const stored = auto ? eggStock[id] || 0 : 0;
    const missing = Math.max(0, requested - stored);
    const ready = supplied(id);
    const recipeEgg = r.kind === "蜂蛋" || r.kind === "交易";
    // An intermediate egg producer needs one pair, not a pair per consumer.
    // For a finished egg order, use a direct egg recipe without hatching it.
    const line =
      auto &&
      book[id].selfBreed &&
      (ready ||
        (id === root && building) ||
        (missing > 0 && (id !== root || !recipeEgg)) ||
        (consume > 0 &&
          consume + keep > have + Math.max(0, stored - requested)));
    const direct = !line && recipeEgg ? missing : 0;
    const convert = line || recipeEgg ? 0 : missing * 4;
    const total = line ? 2 : consume + keep + convert;
    // Reserve eggs for explicit orders before using any surplus as live bees.
    const hatch = ready
      ? 0
      : Math.min(Math.max(0, stored - requested), Math.max(0, total - have));
    const left = ready ? 0 : Math.max(0, total - have - hatch);
    const times = Math.ceil((left + direct) / (r.yield || 1));
    const pending = auto
      ? line
        ? !ready
        : !!(times || hatch || convert)
      : left > 0;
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
        if (auto) need(k).eggs += count;
        else need(k).consume += count * 4;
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
    rows,
    steps,
    materials,
    gear: [...gear],
    eggs,
    auto,
    building,
    setup: steps.filter((k) => rows[k].line),
  };
}
if (typeof module !== "undefined") module.exports = plan;
