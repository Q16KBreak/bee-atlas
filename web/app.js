const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const fmt = (n) => n.toLocaleString("zh-CN"),
  pct = (n) => +(100 * n).toFixed(3) + "%";
const bee = (c = "#ffbe33", s = 38) =>
  `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 22 22" shape-rendering="crispEdges"><path fill="#a4cecf" d="M7 8V3h5v2h2V2h5v5h-3v2z"/><path fill="#f7ffff" d="M8 4h3v3H8zm7-1h3v3h-3z"/><path fill="#46392e" d="M1 5h2v2h2V5h2v3h10v1h2v2h2v2h-2v2h-2v2h-3v2h-2v-2H7v2H5v-2H3v-2H1z"/><path fill="${/^#[a-f0-9]{6}$/i.test(c) ? c : "#ffc447"}" d="M2 8h7v8H4v-2H2zm10 1h2v7h-2zm5 1h1v5h-1z"/><path fill="#fff" opacity=".35" d="M2 8h7v2H2zm10 1h2v2h-2z"/><path fill="#302c2b" d="M3 10h2v3H3zm4 0h2v3H7z"/><path fill="#ef8756" d="M3 13h2v1H3zm4 0h2v1H7z"/><path fill="#fff" d="M3 10h1v1H3zm4 0h1v1H7z"/></svg>`;
$("#logo").innerHTML = bee("#ffbe33", 42);
$("#art").innerHTML =
  `<svg viewBox="0 0 400 226" width="100%" height="100%" preserveAspectRatio="xMaxYMax meet"><defs><pattern id="honey" width="70" height="40" patternUnits="userSpaceOnUse"><path d="M12 0h23l12 20-12 20H12L0 20zM47 20h23" stroke="#e6b651" fill="none" stroke-width="2"/></pattern><g id="flower" shape-rendering="crispEdges"><path fill="#759650" d="M0 0h6v70H0zM-14 22H0v9h-14zm20 17h15v9H6z"/><path fill="#fffefa" d="M-14-5h34V6h-34zM-3-16H9v33H-3z"/><path fill="#eba32a" d="M-3-5H9V6H-3z"/></g></defs><path fill="url(#honey)" opacity=".32" d="M70 84 205 3h195v223H130z"/><circle cx="247" cy="113" r="85" fill="#ffda72"/><path d="M0 160q64-68 90-11t-33 6q-1-58 100-42" fill="none" stroke="#b68832" stroke-width="3" stroke-dasharray="5 7"/><svg x="147" y="15" width="181" height="181">${bee("#ffbb2b", 181)}</svg><path fill="#abc47a" d="M35 226v-14h43v-14h56v12h92v-19h45v-12h64v-14h65v61z"/><use href="#flower" x="116" y="181"/><use href="#flower" x="310" y="164"/><use href="#flower" x="368" y="143"/><path fill="#799955" d="M178 226v-9h63v-9h77v-13h82v31z"/></svg>`;
let book,
  root,
  qty,
  report,
  tab = "tree",
  hits = [],
  focus = -1,
  fold = new Set(),
  timer;
const key = "bee-atlas-v1";
let state = { stock: {}, past: [], choice: {} };
try {
  Object.assign(state, JSON.parse(localStorage.getItem(key)) || {});
} catch {}
function toast(t) {
  $("#toast").textContent = t;
  $("#toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").hidden = true), 2600);
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    toast("浏览器不允许保存，请检查隐私设置。");
  }
}
const name = (k) => esc(book[k].name),
  icon = (k, s) => bee(book[k].color, s),
  num = (n, limit = 999999999) =>
    Math.min(limit, Math.max(0, Math.floor(+n || 0)));
const common = /蜜蜡|花粉堆/;
function goods(k) {
  return book[k].products
    .slice()
    .sort((a, b) => +common.test(a[0]) - +common.test(b[0]));
}
function closeMatches() {
  $("#matches").hidden = true;
  $("#q").setAttribute("aria-expanded", "false");
  $("#q").removeAttribute("aria-activedescendant");
  focus = -1;
}
function search() {
  const q = $("#q").value.trim().toLowerCase();
  focus = -1;
  const rank = (s) => {
    s = s.toLowerCase();
    return !q ? 1 : s === q ? 0 : s.startsWith(q) ? 1 : s.includes(q) ? 2 : 10;
  };
  hits = Object.keys(book)
    .map((k) => {
      let b = book[k],
        p = goods(k).sort((a, b) => rank(a[0]) - rank(b[0]));
      let score = Math.min(
        rank(b.name),
        rank(b.name.replace(/蜜蜂$/, "")),
        rank(k),
        ...p.map((v) => rank(v[0])),
      );
      return { k, score, p: p[0]?.[0] || "基础蜂 / 功能蜂" };
    })
    .filter((v) => v.score < 10)
    .sort(
      (a, b) =>
        a.score - b.score || book[a.k].name.length - book[b.k].name.length,
    );
  if (!hits.length && q.length > 1 && /[锭粒粉块矿]$/.test(q)) {
    const base = q.slice(0, -1);
    hits = Object.keys(book)
      .filter(
        (k) =>
          book[k].name.toLowerCase().replace(/蜜蜂$/, "") === base ||
          goods(k).some(([n]) =>
            n
              .split(" / ")
              .some(
                (x) =>
                  x.replace(/^粗/, "").replace(/[锭粒粉块矿]$/, "") === base,
              ),
          ),
      )
      .map((k) => ({ k, p: "相关产物：" + (goods(k)[0]?.[0] || "见详情") }));
  }
  const menu = $("#matches");
  $("#q").setAttribute("aria-expanded", "true");
  $("#q").removeAttribute("aria-activedescendant");
  menu.hidden = false;
  menu.innerHTML =
    hits
      .map(
        ({ k, p }, i) =>
          `<button type="button" id="match-${i}" role="option" aria-selected="false" tabindex="-1" data-go="${esc(k)}">${icon(k, 32)}<strong>${name(k)}</strong><span>${esc(p)}</span></button>`,
      )
      .join("") ||
    '<p role="option" aria-disabled="true">没有找到匹配项。试试简短名称，例如「铁」「末影」。</p>';
}
function go(k, n = 1) {
  if (!book[k]) return;
  root = k;
  qty = Math.max(1, num(n, 9999));
  state.past = [{ k, n: qty }, ...state.past.filter((a) => a.k !== k)].slice(
    0,
    200,
  );
  fold.clear();
  save();
  $("#panel").close();
  $("#q").value = "";
  closeMatches();
  render();
}
function setStock(k, v) {
  v = num(v);
  if (v) state.stock[k] = v;
  else delete state.stock[k];
  save();
  render();
}
const kind = (r) =>
  `<em class="k${["繁殖", "喂养转换", "蜂蛋"].indexOf(r.kind) + 1}">${esc(r.kind)}</em>`;
const list = (items) =>
  Object.entries(items)
    .map(
      ([k, n]) =>
        `<div class="line"><span>${esc(k)}</span><b>× ${fmt(n)}</b></div>`,
    )
    .join("");
function check(k, total) {
  return `<input aria-label="已完成 ${name(k)}" type="checkbox" data-done="${esc(k)}" data-total="${total}" ${(state.stock[k] || 0) >= total ? "checked" : ""}>`;
}
const donors = [
  [
    "产量",
    "很高",
    "productivity.very_high",
    "kamikaz",
    "戴蜂巢头盔受击，及时捕捉。",
  ],
  ["耐力", "强", "endurance.strong", "draconic"],
  ["天气", "任何", "weather_tolerance.any", "water"],
  ["性格", "友好", "temper.passive", "slimy"],
  [
    "行为",
    "昼夜双行",
    "behavior.nocturnal",
    "zombie",
    "暗处蜂箱等夜行蜂入住，白天拴在室外训练。",
  ],
];
function traitGuide() {
  const rows = donors
    .map(([label, goal, trait, target, tip]) => {
      const k = "productivebees:" + target,
        b = book[k];
      if (!b?.traits?.includes(trait) || !b.routes.length) return "";
      const route = b.routes[0],
        probability = route.chance;
      const summary =
        tip ||
        [
          route.kind,
          ...route.gear,
          ...Object.keys(route.items),
          ...route.notes,
        ].join(" · ");
      return `<button class="donor" data-go="${k}" ${root === k ? 'aria-current="true"' : ""}>
      ${icon(k, 31)}<span><span class="trait">${label} · ${goal}</span> <strong>${name(k)}</strong>
      <small>${esc(summary)}${probability > 0 && probability < 1 ? " " + pct(probability) : ""}</small></span><span>›</span></button>`;
    })
    .join("");
  if (!rows) return;
  const card = document.createElement("details");
  card.className = "card genetics";
  const mobile = matchMedia("(max-width:850px)").matches;
  card.open = state.traitsOpen ?? !mobile;
  const alternatives = [
    ["obsidian", "endurance.strong", "取强耐力"],
    ["skeletal", "behavior.nocturnal", "训练昼夜双行"],
  ]
    .map(([id, trait, use]) => {
      const k = "productivebees:" + id;
      return book[k]?.traits?.includes(trait)
        ? `可用<button data-go="${k}">${name(k)}</button>${use}。`
        : "";
    })
    .join("");
  card.innerHTML = `<summary>满属性速查 <small>点蜂名看路线</small></summary>${rows}<p class="hint">${alternatives}</p>`;
  card.ontoggle = () => {
    if (card.isConnected) {
      state.traitsOpen = card.open;
      save();
    }
  };
  if (mobile) $(".grid").before(card);
  else $("aside").prepend(card);
}
function render() {
  const focused = document.activeElement;
  const target = $("#view").contains(focused) ? focused : null;
  report = plan(book, root, qty, state.stock, state.choice);
  const { rows, steps, materials, gear, eggs } = report;
  $("#stored").textContent = Object.keys(state.stock).length;
  const seen = new Set();
  function row(k, edge = null) {
    const {
      r,
      total,
      left,
      have,
      times,
      items,
      children,
      step,
      keep,
      consume,
    } = rows[k];
    const id = esc(k),
      b = book[k],
      done = !left,
      dup = seen.has(k),
      closed = fold.has(k);
    seen.add(k);
    const badge =
      tab === "tree" && b.selfBreed
        ? '<span class="self-breed" title="两只同种蜜蜂可繁殖出同种后代，路线用量不计扩群。">种内繁殖</span>'
        : "";
    if (dup)
      return `<div class="ref">↳ ${name(k)} ${badge} · ${edge.role} × ${fmt(edge.count)} · ${step ? "已合并至步骤 " + step : "蜂库已有"}</div>`;
    const more = tab === "tree" && children.length > 0;
    const dep = children
      .map(
        ({ role, count, k }) =>
          `${name(k)}${role === "制蛋" ? "蛋 × " + fmt(count / 4) + "（" + fmt(count) + " 只）" : " × " + fmt(count) + " · " + role}`,
      )
      .join(" ＋ ");
    const info = [
      dep,
      ...r.gear.map(esc),
      ...Object.entries(items).map(([s, n]) => esc(s) + " × " + fmt(n)),
      ...r.notes.map(esc),
      r.chance != null && r.chance < 1 ? "成功率 " + pct(r.chance) : "",
    ].filter(Boolean);
    const feeds =
      r.kind === "繁殖"
        ? "<p>每次喂食：" +
          r.deps
            .map(
              ([id]) =>
                name(id) + " → " + esc(book[id].food) + " × " + book[id].feed,
            )
            .join("；") +
          "</p>"
        : "";
    const matrix = r.grid
      ? "<table><caption>工作台 · 每次合成</caption>" +
        r.grid
          .map(
            (line) =>
              "<tr>" +
              line.map((x) => "<td>" + esc(x) + "</td>").join("") +
              "</tr>",
          )
          .join("") +
        "</table>"
      : "";
    const alt =
      b.routes.length > 1
        ? `<select data-opt="${id}" aria-label="切换${name(k)}配方">${b.routes.map((x, i) => `<option value="${esc(x.id)}" ${x.id === r.id ? "selected" : ""}>${i + 1} · ${esc(x.kind)} ${x.gear.map(esc).join(" / ") || x.deps.map((d) => name(d[0])).join(" + ")}</option>`).join("")}</select>`
        : "";
    return `<div class="node ${done ? "done" : ""}"><div class="nodeTop">${more ? `<button class="fold" data-fold="${id}" aria-label="折叠或展开">${closed ? "＋" : "−"}</button>` : ""}${check(k, total)}${icon(k, 35)}<strong>${name(k)}</strong>${done ? '<em class="k1">已完成</em>' : kind(r)}${badge}<div class="spacer"></div><b>${done ? "已有 " + fmt(have) : "缺 " + fmt(left) + " 只"}</b></div>
  ${done ? "" : `<div class="info"><div class="meta">步骤 ${step} · ${r.kind === "特殊" ? "特殊获取" : fmt(times) + " 次"}${have ? " · 已有 " + fmt(have) + " / " + fmt(total) : ""}${consume && keep ? " · 另留种 " + keep + " 只" : ""}${edge && edge.role === "制蛋" ? " · 用于制蛋" : ""}</div>${info.join("　·　")}${alt}</div>`}
  <details><summary>${done ? "调整数量" : "库存与配方详情"}</summary><label>已有 <input type="number" min="0" max="999999999" data-stock="${id}" value="${have}"> 只</label>${feeds}${matrix}<p>${esc(b.hint)} ${b.flower ? "采蜜条件：" + esc(b.flower) : ""}</p><code>${esc(r.id)}</code></details></div>${more && !closed ? `<div class="branch">${children.map((e) => row(e.k, e)).join("")}</div>` : ""}`;
  }
  const title = book[root];
  const products = goods(root);
  $("#view").innerHTML =
    `<div class="target"><div class="avatar">${icon(root, 54)}</div><div><h2>${name(root)}</h2><div class="muted">${esc(products[0]?.[0] || "基础蜂 / 功能蜂")} · ${esc(root)}</div></div><div class="spacer"></div><div class="quantity">目标只数 <div><button data-adjust="-1" aria-label="减少">−</button><input aria-label="目标蜜蜂数量" type="number" id="qty" value="${qty}" min="1" max="9999"><button data-adjust="1" aria-label="增加">＋</button></div></div></div>
 <div class="grid"><section class="card"><div class="bar"><div class="tabs"><button class="${tab === "tree" ? "on" : ""}" data-tab="tree">族谱树</button><button class="${tab === "steps" ? "on" : ""}" data-tab="steps">从头制作</button></div><span class="muted">${steps.length} 步待完成</span></div><p class="hint">${tab === "tree" ? "从成品追溯来源，勾选已有蜜蜂可收起分支。" : "从第 1 步开始，重复用到的亲本只需准备一次。"}</p><div class="tree">${tab === "tree" || !steps.length ? row(root) : steps.map((k) => row(k)).join("")}</div></section>
 <aside><section class="card"><div class="bar"><h3>待备资源</h3><button id="copy">复制清单</button></div>${steps.length ? "" : "<p>目标已完成，蜂库数量足够。</p>"}${list(materials) || (!steps.length ? "" : "<p>无已知定量耗材，请看特殊来源。</p>")}${Object.keys(eggs).length ? "<h4>中间蜂蛋 · 已按 4 只折算</h4>" + list(Object.fromEntries(Object.entries(eggs).map(([k, n]) => [book[k].name + "蛋", n]))) : ""}${gear.length ? '<h4>需准备 · 可复用</h4><div class="chips">' + gear.map((v) => "<span>" + esc(v) + "</span>").join("") + "</div>" : ""}<p class="hint">只按成功次数统计，不含失败损耗。斜线分隔的同类材料任选其一。</p></section>
 <section class="card"><h3>采蜜与产物</h3><p>${title.flower ? "采蜜条件：" + esc(title.flower) : "未指定采蜜方块，请参考游戏内说明。"}</p>${products.map(([x, m, n, p]) => `<div class="line"><span>${esc(x)}${n !== 1 ? " × " + fmt(n) : ""}</span><small>${esc(m)} · ${pct(p)}</small></div>`).join("")}<p class="hint">${esc(title.hint)}</p></section><button id="rules">查看计算规则与限制 →</button></aside></div>`;
  traitGuide();
  for (const button of document.querySelectorAll("[data-tab]"))
    button.setAttribute("aria-pressed", String(button.dataset.tab === tab));
  for (const button of document.querySelectorAll("[data-fold]"))
    button.setAttribute(
      "aria-expanded",
      String(!fold.has(button.dataset.fold)),
    );
  if (target) {
    const attr = [
      "data-tab",
      "data-fold",
      "data-done",
      "data-adjust",
      "data-opt",
      "data-stock",
      "id",
    ].find((a) => target.hasAttribute(a));
    if (attr) {
      const next = $("#view").querySelector(
        `[${attr}="${CSS.escape(target.getAttribute(attr))}"]`,
      );
      if (next?.closest("details")) next.closest("details").open = true;
      (next || $(".tabs .on")).focus({ preventScroll: true });
    }
  }
  if (title.training) {
    const tip = document.createElement("p");
    tip.className = "training";
    tip.textContent = "夜行性 → 昼夜双行性：" + title.training;
    $(".tree").before(tip);
  }
}
function panel(mode) {
  const dialog = $("#panel"),
    drawer = $("#drawer");
  dialog.dataset.mode = mode;
  $("#title").textContent = {
    history: "查询历史",
    store: "我的蜂库",
    help: "计算规则与限制",
  }[mode];
  if (mode === "help")
    drawer.innerHTML =
      "<p>数量指目标蜜蜂只数，不是产物件数。默认按异种繁殖 → 喂养转换 → 蜂蛋 → 特殊来源选择。可切换配方；循环依赖会尝试其他路径。</p><p>每次繁殖按两只亲本各喂一次，默认按花估算，有专用饲料时优先计入。亲本和协作蜂跨步骤复用并保留一只。喂养消耗原蜂。所有输入蜂蛋按每蛋消耗 4 只对应蜂折算，不额外计算制蛋设备和辅料。</p><p>勾选表示已有该步骤所需的总数。蜂库在此浏览器的不同查询间共享，不会自动扣除游戏中消耗的蜂，请手动校正。取消勾选会将该种数量清零。</p><p>仅按成功次数计。巢、机器、采蜜条件单列，不含建造成本。诱集未指定诱饵时按蜜蜂小食估算。特殊机制、空岛可达性、动态脚本与未解析材料请核对 JEI。</p>";
  else {
    const history = mode === "history",
      a = history
        ? state.past
        : Object.entries(state.stock).map(([k, n]) => ({ k, n }));
    drawer.innerHTML =
      '<p class="muted">仅保存在当前浏览器。勾选后，其它查询也会扣减已有数量。</p>' +
      a
        .filter((x) => book[x.k])
        .map(
          ({ k, n }) =>
            `<div class="line">${check(k, n)}<button class="entry" data-go="${esc(k)}" data-n="${history ? n : 1}">${icon(k, 29)}${name(k)}</button>${history ? `<b>× ${fmt(n)}</b><button aria-label="移除历史" data-del="${esc(k)}">×</button>` : `<input aria-label="${name(k)}库存" type="number" value="${n}" min="0" data-stock="${esc(k)}">`}</div>`,
        )
        .join("") +
      (a.length
        ? '<button id="clear">清空' + (history ? "历史" : "蜂库") + "</button>"
        : "<p>暂无记录</p>");
  }
  if (!dialog.open) dialog.showModal();
}
const dialog = $("#panel");
document.addEventListener("click", async (e) => {
  const el = e.target.closest("button");
  if (!e.target.closest("#search")) closeMatches();
  if (!el) return;
  const d = el.dataset;
  if (d.go) {
    go(d.go, d.n || 1);
    if (el.closest(".genetics")) $(".grid").scrollIntoView({ block: "start" });
    return;
  }
  if (d.adjust) go(root, qty + Number(d.adjust));
  if (d.tab) {
    tab = d.tab;
    render();
  }
  if (d.fold) {
    fold.has(d.fold) ? fold.delete(d.fold) : fold.add(d.fold);
    render();
  }
  if (d.del) {
    state.past = state.past.filter((a) => a.k !== d.del);
    save();
    panel("history");
  }
  if (el.classList.contains("close")) dialog.close();
  if (["history", "store"].includes(el.id)) panel(el.id);
  if (["help", "rules"].includes(el.id)) panel("help");
  if (el.id === "clear" && confirm("确认清空？")) {
    if (dialog.dataset.mode === "history") state.past = [];
    else state.stock = {};
    save();
    render();
    panel(dialog.dataset.mode);
  }
  if (el.id === "copy") {
    const text = [
      book[root].name + " × " + qty,
      ...Object.entries(report.materials).map(([k, n]) => k + " × " + n),
      "设备：" + report.gear.join("、"),
      ...report.steps.map(
        (k, i) =>
          i +
          1 +
          ". " +
          book[k].name +
          " × " +
          report.rows[k].left +
          " · " +
          report.rows[k].r.kind,
      ),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast("清单已复制");
    } catch {
      // Clipboard API requires HTTPS or localhost. Keep LAN HTTP usable.
      const a = document.createElement("textarea");
      a.value = text;
      document.body.append(a);
      a.select();
      try {
        if (document.execCommand("copy")) toast("清单已复制");
        else prompt("复制清单", text);
      } finally {
        a.remove();
        el.focus({ preventScroll: true });
      }
    }
  }
});
document.addEventListener("change", (e) => {
  const el = e.target,
    d = el.dataset;
  if (el.id === "qty") go(root, el.value);
  if (d.done) setStock(d.done, el.checked ? d.total : 0);
  if (d.stock) setStock(d.stock, el.value);
  if (d.opt) {
    state.choice[d.opt] = el.value;
    save();
    render();
    if (report.rows[d.opt]?.r.id !== el.value)
      toast("该配方会形成循环，已改用其它来源");
  }
  if (dialog.open) panel(dialog.dataset.mode);
});
fetch("/data.json")
  .then((r) => r.json())
  .then((data) => {
    book = data.bees;
    $(".pack").textContent = data.pack;
    $("#count").textContent =
      "PRODUCTIVE BEES　/　" + Object.keys(book).length + " 种蜜蜂";
    $("#quick").innerHTML =
      "常用 " +
      ["diamond", "iron", "energized_steel", "allthemodium", "netherite"]
        .map((v) => "productivebees:" + v)
        .filter((k) => book[k])
        .map(
          (k) =>
            `<button data-go="${k}">${name(k).replace(/蜜蜂$/, "")}</button>`,
        )
        .join("");
    const q = $("#q");
    q.oninput = search;
    q.onfocus = search;
    q.onclick = () => {
      if ($("#matches").hidden) search();
    };
    $("#search").addEventListener("focusout", (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) closeMatches();
    });
    q.onkeydown = (e) => {
      if (e.isComposing) return;
      if (e.key === "Escape" || e.key === "Tab") closeMatches();
      if (["ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        if ($("#matches").hidden) search();
        if (!hits.length) return;
        focus =
          focus === -1 && e.key === "ArrowUp"
            ? hits.length - 1
            : (focus + (e.key === "ArrowUp" ? -1 : 1) + hits.length) %
              hits.length;
        let a = [...$("#matches").children];
        a.forEach((el, i) => {
          el.classList.toggle("active", focus === i);
          el.setAttribute("aria-selected", String(focus === i));
        });
        q.setAttribute("aria-activedescendant", a[focus].id);
        a[focus].scrollIntoView({ block: "nearest" });
      }
    };
    $("#search").onsubmit = (e) => {
      e.preventDefault();
      if (!q.value.trim() && focus < 0) {
        q.focus();
        search();
        return;
      }
      if (hits.length) go(hits[Math.max(0, focus)].k);
      else search();
    };
    const last = state.past.find((x) => book[x.k]);
    root =
      last?.k ||
      (book["productivebees:diamond"]
        ? "productivebees:diamond"
        : Object.keys(book)[0]);
    qty = last?.n || 1;
    render();
  })
  .catch((e) => {
    $("#view").textContent = "无法加载配方，请刷新页面或检查服务。";
    console.error(e);
  });
