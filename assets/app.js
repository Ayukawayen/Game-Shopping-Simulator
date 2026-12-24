"use strict";
/* Vault 公開版前端：讀同 repo 的 data/world.json，玩家資料存 localStorage。 */

const SAVE_KEY = "vault-save-v1";
const WORLD_CACHE_KEY = "vault-world-cache-v1";
const REFUND_WINDOW_MS = 2 * 60 * 60 * 1000;

let world = null;
let save = loadSave();
let view = "store";           // store | library | wishlist | cart | stats
let genreFilter = "all";
let sortMode = "chart";
let query = "";
let usingCache = false;
let currentDetailId = null;

const gameById = new Map();
const dlcById = new Map();
const bundleById = new Map();

/* ---------------- 存檔 ---------------- */
function emptySave() {
  return { wishlist: [], cart: [], purchases: [], lastSeenWorldDate: null, seenUpdateReportFor: null };
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return emptySave();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return emptySave();
    const s = emptySave();
    if (Array.isArray(parsed.wishlist)) {
      s.wishlist = parsed.wishlist.filter(w => w && typeof w.id === "string")
        .map(w => ({ id: w.id, priceSeen: Number(w.priceSeen) || 0 }));
    }
    if (Array.isArray(parsed.cart)) {
      s.cart = parsed.cart.filter(c => c && typeof c.id === "string" && ["game", "dlc", "bundle"].includes(c.type))
        .map(c => ({ type: c.type, id: c.id }));
    }
    if (Array.isArray(parsed.purchases)) {
      s.purchases = parsed.purchases.filter(p => p && typeof p.itemId === "string");
    }
    if (typeof parsed.lastSeenWorldDate === "string") s.lastSeenWorldDate = parsed.lastSeenWorldDate;
    if (typeof parsed.seenUpdateReportFor === "string") s.seenUpdateReportFor = parsed.seenUpdateReportFor;
    return s;
  } catch (e) {
    return emptySave();
  }
}
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 儲存空間不足時靜默 */ }
}

/* ---------------- 小工具 ---------------- */
const $ = sel => document.querySelector(sel);
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function money(n) {
  return "NT$ " + Math.round(Number(n) || 0).toLocaleString("en-US");
}
function fmtDateTime(ms) {
  if (!ms) return "";
  try {
    return new Intl.DateTimeFormat("zh-TW", {
      timeZone: "Asia/Taipei", month: "numeric", day: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: false
    }).format(new Date(ms));
  } catch (e) { return new Date(ms).toLocaleString(); }
}
function fmtDateTimeFull(ms) {
  if (!ms) return "";
  try {
    return new Intl.DateTimeFormat("zh-TW", {
      timeZone: "Asia/Taipei", year: "numeric", month: "numeric", day: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: false
    }).format(new Date(ms));
  } catch (e) { return new Date(ms).toLocaleString(); }
}
function toast(msg, kind) {
  const el = document.createElement("div");
  el.className = "toast" + (kind ? " " + kind : "");
  el.textContent = msg;
  $("#toast-root").appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

/* ---------------- 擁有狀態 ---------------- */
function ownedGameIds() {
  return new Set(save.purchases.filter(p => !p.refunded && p.itemType === "game").map(p => p.itemId));
}
function ownedDlcIds() {
  return new Set(save.purchases.filter(p => !p.refunded && p.itemType === "dlc").map(p => p.itemId));
}
function isOwned(type, id) {
  return type === "game" ? ownedGameIds().has(id) : type === "dlc" ? ownedDlcIds().has(id) : false;
}
function inCart(type, id) { return save.cart.some(c => c.type === type && c.id === id); }
function inWishlist(id) { return save.wishlist.some(w => w.id === id); }

/* ---------------- 價格 ---------------- */
function bundleCalc(bundle) {
  const owned = ownedGameIds();
  const games = bundle.gameIds.map(id => gameById.get(id)).filter(Boolean);
  const released = games.filter(g => g.released);
  const unowned = released.filter(g => !owned.has(g.id));
  const currentTotal = unowned.reduce((s, g) => s + g.currentPrice, 0);
  const listTotal = unowned.reduce((s, g) => s + g.basePrice, 0);
  const price = Math.round(currentTotal * (1 - (bundle.extraPct || 0) / 100));
  return { games, released, unowned, currentTotal, listTotal, price,
           ownedCount: released.length - unowned.length };
}
function cartItemInfo(item) {
  if (item.type === "game") {
    const g = gameById.get(item.id); if (!g) return null;
    return { title: g.title, price: g.currentPrice, listPrice: g.basePrice, game: g };
  }
  if (item.type === "dlc") {
    const d = dlcById.get(item.id); if (!d) return null;
    return { title: d.title, price: d.currentPrice, listPrice: d.basePrice, dlc: d };
  }
  const b = bundleById.get(item.id); if (!b) return null;
  const calc = bundleCalc(b);
  return { title: b.title, price: calc.price, listPrice: calc.listTotal, bundle: b, calc };
}
function priceBlockHtml(basePrice, currentPrice, discountPct) {
  if (currentPrice === 0) {
    return `<div class="price-block"><div class="price-lines no-discount">
      ${basePrice > 0 ? `<div class="list-price">${money(basePrice)}</div>` : ""}
      <div class="current-price free">免費入手</div></div></div>`;
  }
  if (discountPct > 0 && basePrice > currentPrice) {
    return `<div class="price-block"><div class="discount-pct">-${discountPct}%</div>
      <div class="price-lines"><div class="list-price">${money(basePrice)}</div>
      <div class="current-price">${money(currentPrice)}</div></div></div>`;
  }
  return `<div class="price-block"><div class="price-lines no-discount">
    <div class="current-price">${money(currentPrice)}</div></div></div>`;
}

/* ---------------- 程序生成封面 ---------------- */
const MOTIF_SHAPES = {
  blade:   '<path d="M330 30 L370 170 L345 178 L318 60 Z"/><path d="M300 165 L385 150 L390 168 L308 184 Z"/>',
  castle:  '<path d="M300 185 V80 h22 V58 h24 v22 h24 V58 h24 v22 h22 v105 Z"/><rect x="348" y="132" width="26" height="53" fill="rgba(0,0,0,.45)"/>',
  mountain:'<path d="M250 190 L345 55 L405 140 L435 95 L490 190 Z"/><path d="M345 55 L372 92 L345 104 L320 90 Z" fill="rgba(255,255,255,.75)"/>',
  banner:  '<rect x="322" y="35" width="8" height="155"/><path d="M330 40 h95 l-22 30 22 30 h-95 Z"/>',
  house:   '<path d="M300 105 L368 45 L436 105 Z"/><rect x="316" y="105" width="104" height="82"/><rect x="355" y="140" width="26" height="47" fill="rgba(0,0,0,.45)"/>',
  target:  '<circle cx="368" cy="112" r="72"/><circle cx="368" cy="112" r="48" fill="rgba(0,0,0,.35)"/><circle cx="368" cy="112" r="24"/>',
  prism:   '<path d="M368 35 L448 185 H288 Z"/><path d="M368 35 L368 185 L448 185 Z" fill="rgba(255,255,255,.28)"/>',
  dice:    '<rect x="300" y="45" width="135" height="135" rx="20"/><circle cx="338" cy="83" r="14" fill="rgba(0,0,0,.5)"/><circle cx="397" cy="83" r="14" fill="rgba(0,0,0,.5)"/><circle cx="368" cy="112" r="14" fill="rgba(0,0,0,.5)"/><circle cx="338" cy="142" r="14" fill="rgba(0,0,0,.5)"/><circle cx="397" cy="142" r="14" fill="rgba(0,0,0,.5)"/>',
  road:    '<path d="M335 215 L362 60 h14 L410 215 Z"/><path d="M368 75 l3 26 h-7 Z M366 118 l4 34 h-9 Z M363 168 l5 40 h-11 Z" fill="rgba(255,255,255,.8)"/>',
  moon:    '<path d="M405 35 a82 82 0 1 0 42 128 a66 66 0 1 1 -42 -128 Z"/>'
};
function coverSvg(game, uid) {
  const hue = Number(game.hue) || 210;
  const shape = MOTIF_SHAPES[game.motif] || MOTIF_SHAPES.prism;
  const gid = "cg" + uid + game.id.replace(/[^a-z0-9]/gi, "");
  return `<svg viewBox="0 0 460 215" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(game.title)} 封面">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="hsl(${hue},62%,34%)"/>
      <stop offset=".55" stop-color="hsl(${(hue + 40) % 360},58%,20%)"/>
      <stop offset="1" stop-color="hsl(${(hue + 90) % 360},52%,12%)"/>
    </linearGradient></defs>
    <rect width="460" height="215" fill="url(#${gid})"/>
    <g fill="rgba(255,255,255,.16)"><circle cx="60" cy="42" r="3"/><circle cx="130" cy="80" r="2"/>
    <circle cx="90" cy="150" r="2.4"/><circle cx="180" cy="36" r="2"/><circle cx="215" cy="120" r="3"/></g>
    <g fill="hsla(${hue},85%,78%,.9)">${shape}</g>
    <text x="22" y="188" font-size="21" font-weight="700" fill="rgba(255,255,255,.92)"
      font-family="inherit">${esc(game.title.length > 26 ? game.title.slice(0, 26) + "…" : game.title)}</text>
  </svg>`;
}

/* ---------------- 卡片 ---------------- */
function reviewLabel(g) {
  if (!g.released) return "即將推出";
  const pct = g.reviewPct || 0;
  const word = pct >= 95 ? "壓倒性好評" : pct >= 85 ? "極度好評" : pct >= 75 ? "大致好評" : pct >= 65 ? "褒貶不一" : "大致負評";
  return `${word} ${pct}%（${(g.reviewCount || 0).toLocaleString()}）`;
}
function gameCardHtml(g, uid) {
  const owned = isOwned("game", g.id);
  const wished = inWishlist(g.id);
  const carted = inCart("game", g.id);
  let buyBtn;
  if (owned) buyBtn = `<button class="btn" disabled>已在收藏庫</button>`;
  else if (!g.released) buyBtn = `<button class="btn" disabled>${esc(g.releaseDate)} 發行</button>`;
  else if (carted) buyBtn = `<button class="btn btn-ghost on" data-action="goto-cart">已在購物車</button>`;
  else buyBtn = `<button class="btn btn-buy" data-action="add-cart" data-type="game" data-id="${g.id}">加入購物車</button>`;
  return `<article class="game-card">
    <button class="cover" data-action="detail" data-id="${g.id}" aria-label="查看 ${esc(g.title)}">
      ${coverSvg(g, uid)}
      ${owned ? `<span class="owned-flag">已擁有</span>` : ""}
      ${!g.released ? `<span class="release-flag">${esc(g.releaseDate)}</span>` : ""}
    </button>
    <div class="card-body">
      <button class="card-title" data-action="detail" data-id="${g.id}">${esc(g.title)}</button>
      <div class="card-meta">${esc(g.genreLabel)} · ${reviewLabel(g)}${g.saleReason ? " · " + esc(g.saleReason) : ""}</div>
      <p class="card-desc">${esc(g.description)}</p>
      <div class="card-foot">
        ${g.released ? priceBlockHtml(g.basePrice, g.currentPrice, g.discountPct)
                     : `<span class="muted">定價 ${money(g.basePrice)}</span>`}
        <div class="card-actions">
          <button class="btn btn-ghost ${wished ? "on" : ""}" data-action="toggle-wish" data-id="${g.id}"
            title="${wished ? "移出願望清單" : "加入願望清單"}">${wished ? "♥" : "♡"}</button>
          ${buyBtn}
        </div>
      </div>
    </div>
  </article>`;
}
function bundleCardHtml(b) {
  const calc = bundleCalc(b);
  const carted = inCart("bundle", b.id);
  const names = calc.games.map(g => {
    const owned = isOwned("game", g.id);
    return `<span class="${owned ? "owned-name" : ""}">${esc(g.title)}${owned ? "（已擁有）" : g.released ? "" : "（未發行）"}</span>`;
  }).join("、");
  const kindLabel = b.kind === "publisher" ? "發行商合輯" : b.kind === "series" ? "系列合輯" : "類型合輯";
  let btn;
  if (calc.unowned.length === 0) btn = `<button class="btn" disabled>已全部擁有</button>`;
  else if (carted) btn = `<button class="btn btn-ghost on" data-action="goto-cart">已在購物車</button>`;
  else btn = `<button class="btn btn-buy" data-action="add-cart" data-type="bundle" data-id="${b.id}">加入購物車</button>`;
  const pct = calc.listTotal > 0 ? Math.round((1 - calc.price / calc.listTotal) * 100) : 0;
  return `<article class="bundle-card">
    <div class="bundle-kind">${kindLabel}${b.publisherName ? " · " + esc(b.publisherName) : ""}</div>
    <h3>${esc(b.title)}</h3>
    ${b.boosted ? `<span class="boost-flag">新作發行加碼特價</span>` : ""}
    <p class="bundle-games">包含 ${calc.games.length} 款：${names}</p>
    <p class="muted" style="margin:0">額外 ${b.extraPct}% 折扣 · 只付未擁有的 ${calc.unowned.length} 款</p>
    <div class="card-foot">
      ${calc.unowned.length ? priceBlockHtml(calc.listTotal, calc.price, pct) : `<span class="muted">—</span>`}
      ${btn}
    </div>
  </article>`;
}
function sectionHtml(title, sub, inner) {
  return `<section class="section"><div class="section-head"><h2>${esc(title)}</h2>
    ${sub ? `<span class="sub">${esc(sub)}</span>` : ""}</div>${inner}</section>`;
}

/* ---------------- 商店首頁 ---------------- */
function matchesQuery(g) {
  if (!query) return true;
  const q = query.toLowerCase();
  return g.title.toLowerCase().includes(q)
    || (g.publisherName || "").toLowerCase().includes(q)
    || (g.tags || []).some(t => t.toLowerCase().includes(q))
    || (g.genreLabel || "").includes(q);
}
function sortGames(list) {
  const arr = list.slice();
  switch (sortMode) {
    case "price-asc": arr.sort((a, b) => a.currentPrice - b.currentPrice); break;
    case "price-desc": arr.sort((a, b) => b.currentPrice - a.currentPrice); break;
    case "discount": arr.sort((a, b) => b.discountPct - a.discountPct || b.chartScore - a.chartScore); break;
    case "release": arr.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate)); break;
    case "title": arr.sort((a, b) => a.title.localeCompare(b.title)); break;
    default: arr.sort((a, b) => b.chartScore - a.chartScore);
  }
  return arr;
}
function storeHtml() {
  const games = world.games;
  let html = "";

  if (!query) {
    const sale = world.activeSale;
    html += `<div class="sale-banner">
      <h1>${sale ? esc(sale.name) : "Vault 商店"}</h1>
      <p>${sale ? `特賣至 ${esc(sale.endsOn)}，還剩 ${sale.daysLeft} 天。買了不玩，也是一種收藏。`
                : "虛構遊戲上架中。買了不玩，也是一種收藏。"}</p>
      ${world.nextSale ? `<p class="next-sale">下一檔：${esc(world.nextSale.name)}（${esc(world.nextSale.startsOn)} 起）</p>` : ""}
      ${world.publisherSales && world.publisherSales.length ? `<div class="publisher-sales">${
        world.publisherSales.map(s => `<span class="chip">${esc(s.name)}${s.endsOn ? " · 至 " + esc(s.endsOn) : ""}</span>`).join("")
      }</div>` : ""}
    </div>`;

    const deals = games.filter(g => g.released && g.discountPct > 0)
      .sort((a, b) => b.discountPct - a.discountPct || b.chartScore - a.chartScore).slice(0, 8);
    if (deals.length) html += sectionHtml("特別優惠", "折扣最深，囤起來最划算",
      `<div class="card-grid">${deals.map(g => gameCardHtml(g, "deal")).join("")}</div>`);

    const fresh = games.filter(g => g.released)
      .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate)).slice(0, 8);
    if (fresh.length) html += sectionHtml("新上架", "剛出爐，還沒開始積灰塵",
      `<div class="card-grid">${fresh.map(g => gameCardHtml(g, "new")).join("")}</div>`);

    const chart = games.filter(g => g.released)
      .sort((a, b) => b.chartScore - a.chartScore).slice(0, 10);
    if (chart.length) html += sectionHtml("熱門銷售榜", "大家都在買（但不一定玩）",
      `<div class="chart">${chart.map((g, i) => `<div class="chart-row">
        <div class="chart-rank">${i + 1}</div>
        <button class="chart-cover" data-action="detail" data-id="${g.id}">${coverSvg(g, "chart")}</button>
        <div class="chart-main">
          <button class="chart-title" data-action="detail" data-id="${g.id}">${esc(g.title)}</button>
          <div class="card-meta">${esc(g.genreLabel)} · ${reviewLabel(g)}${isOwned("game", g.id) ? " · 已擁有" : ""}</div>
        </div>
        ${priceBlockHtml(g.basePrice, g.currentPrice, g.discountPct)}
      </div>`).join("")}</div>`);

    const bundles = world.bundles.slice()
      .sort((a, b) => (b.boosted - a.boosted) || b.extraPct - a.extraPct).slice(0, 6);
    if (bundles.length) html += sectionHtml("包裹特價", "一次囤一整包，只付你還沒擁有的部分",
      `<div class="card-grid">${bundles.map(bundleCardHtml).join("")}</div>`);

    const upcoming = games.filter(g => !g.released)
      .sort((a, b) => a.releaseDate.localeCompare(b.releaseDate)).slice(0, 8);
    if (upcoming.length) html += sectionHtml("即將推出", "先放進願望清單，預約囤積",
      `<div class="card-grid">${upcoming.map(g => gameCardHtml(g, "soon")).join("")}</div>`);
  }

  const genres = [...new Map(games.map(g => [g.genre, g.genreLabel])).entries()];
  let browse = games.filter(matchesQuery);
  if (genreFilter !== "all") browse = browse.filter(g => g.genre === genreFilter);
  browse = sortGames(browse);
  const controls = `<div class="browse-controls">
    <button class="genre-btn ${genreFilter === "all" ? "active" : ""}" data-action="genre" data-genre="all">全部</button>
    ${genres.map(([id, label]) => `<button class="genre-btn ${genreFilter === id ? "active" : ""}"
      data-action="genre" data-genre="${esc(id)}">${esc(label)}</button>`).join("")}
    <select class="sort-select" id="sort-select" aria-label="排序方式">
      ${[["chart", "熱門程度"], ["discount", "折扣幅度"], ["price-asc", "價格低到高"],
         ["price-desc", "價格高到低"], ["release", "發行日期"], ["title", "名稱"]]
        .map(([v, label]) => `<option value="${v}" ${sortMode === v ? "selected" : ""}>${label}</option>`).join("")}
    </select>
  </div>`;
  html += sectionHtml(query ? `搜尋結果：「${query}」` : "瀏覽全部遊戲",
    `共 ${browse.length} 款，慢慢挑，反正買了也不玩`,
    controls + (browse.length
      ? `<div class="card-grid">${browse.map(g => gameCardHtml(g, "all")).join("")}</div>`
      : `<div class="empty">沒有符合條件的遊戲。換個關鍵字，或等明天新遊戲上架。</div>`));
  return html;
}

/* ---------------- 遊戲詳情 ---------------- */
function openDetail(gameId) {
  currentDetailId = gameId;
  const g = gameById.get(gameId);
  if (!g) return;
  const owned = isOwned("game", g.id);
  const wished = inWishlist(g.id);
  const carted = inCart("game", g.id);
  const dlcs = world.dlcs.filter(d => d.gameId === g.id)
    .sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  const bundles = world.bundles.filter(b => b.gameIds.includes(g.id));

  let buyBtn;
  if (owned) buyBtn = `<button class="btn btn-big" disabled>已在收藏庫</button>`;
  else if (!g.released) buyBtn = `<button class="btn btn-big" disabled>${esc(g.releaseDate)} 發行</button>`;
  else if (carted) buyBtn = `<button class="btn btn-big btn-ghost on" data-action="goto-cart">已在購物車</button>`;
  else buyBtn = `<button class="btn btn-big btn-buy" data-action="add-cart" data-type="game" data-id="${g.id}">加入購物車</button>`;

  const dlcHtml = dlcs.length ? `<h3>此遊戲的 DLC</h3><p class="muted">本體都還沒玩，DLC 先買起來放著，也是一種完整。</p>` + dlcs.map(d => {
    const dOwned = isOwned("dlc", d.id);
    const dCarted = inCart("dlc", d.id);
    let btn;
    if (dOwned) btn = `<button class="btn" disabled>已擁有</button>`;
    else if (!d.released) btn = `<button class="btn" disabled>${esc(d.releaseDate)}</button>`;
    else if (dCarted) btn = `<button class="btn btn-ghost on" data-action="goto-cart">已在購物車</button>`;
    else btn = `<button class="btn btn-buy" data-action="add-cart" data-type="dlc" data-id="${d.id}">加入購物車</button>`;
    return `<div class="dlc-row"><div>
      <div style="color:#fff">${esc(d.title)}</div>
      <div class="muted">${esc(d.kind)} · ${d.released ? "已發行" : esc(d.releaseDate) + " 發行"}${d.saleReason ? " · " + esc(d.saleReason) : ""}</div>
    </div><div style="display:flex;gap:10px;align-items:center">
      ${d.released ? priceBlockHtml(d.basePrice, d.currentPrice, d.discountPct) : ""}
      ${btn}</div></div>`;
  }).join("") : "";

  const bundleHtml = bundles.length ? `<h3>包含此遊戲的包裹</h3>
    <div class="card-grid">${bundles.map(bundleCardHtml).join("")}</div>` : "";

  openModal(`<div class="modal-cover">${coverSvg(g, "detail")}</div>
  <div class="modal-body">
    <div class="modal-head"><h2 style="font-size:26px">${esc(g.title)}</h2>
      <button class="close-btn" data-action="close-modal" aria-label="關閉">✕</button></div>
    <div class="card-meta">${esc(g.genreLabel)} · ${reviewLabel(g)}</div>
    <p style="margin:0">${esc(g.description)}</p>
    <p class="muted" style="margin:0">本商店只負責賣，不負責玩。買回去之後，它會與收藏庫裡的其他同伴一起積灰塵。</p>
    <div class="muted">發行商：${esc(g.publisherName)}　·　發行日期：${esc(g.releaseDate)}${g.sequelOf ? "　·　續作" : ""}</div>
    <div class="tag-row">${(g.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>
    <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
      ${g.released ? priceBlockHtml(g.basePrice, g.currentPrice, g.discountPct)
                   : `<span class="muted">定價 ${money(g.basePrice)}</span>`}
      ${g.saleReason ? `<span class="muted">${esc(g.saleReason)}</span>` : ""}
      <span style="flex:1"></span>
      <button class="btn btn-ghost ${wished ? "on" : ""}" data-action="toggle-wish" data-id="${g.id}">
        ${wished ? "♥ 已在願望清單" : "♡ 加入願望清單"}</button>
      ${buyBtn}
    </div>
    ${dlcHtml}
    ${bundleHtml}
  </div>`);
}
function openModal(innerHtml) {
  $("#modal-root").innerHTML = `<div class="modal-backdrop" data-action="backdrop">
    <div class="modal" role="dialog" aria-modal="true">${innerHtml}</div></div>`;
}
function closeModal() { $("#modal-root").innerHTML = ""; currentDetailId = null; }

/* ---------------- 願望清單 ---------------- */
function wishlistHtml() {
  const items = save.wishlist.map(w => ({ w, g: gameById.get(w.id) })).filter(x => x.g);
  let html = `<h1 class="page-title">願望清單</h1>
    <p class="page-sub">想買但還在等特價的先放這裡。機會難得，雖然買了也不會玩。共 ${items.length} 款。</p>`;
  if (!items.length) return html + `<div class="empty">願望清單是空的。把想買但還在等特價的遊戲放進來，降價時商店會提醒你。</div>`;
  html += `<div class="list-rows">` + items.map(({ w, g }) => {
    const owned = isOwned("game", g.id);
    const dropped = g.released && g.currentPrice < w.priceSeen;
    const carted = inCart("game", g.id);
    let btn;
    if (owned) btn = `<button class="btn" disabled>已擁有</button>`;
    else if (!g.released) btn = `<button class="btn" disabled>${esc(g.releaseDate)} 發行</button>`;
    else if (carted) btn = `<button class="btn btn-ghost on" data-action="goto-cart">已在購物車</button>`;
    else btn = `<button class="btn btn-buy" data-action="add-cart" data-type="game" data-id="${g.id}">加入購物車</button>`;
    return `<div class="list-row">
      <button class="list-cover" data-action="detail" data-id="${g.id}">${coverSvg(g, "wish")}</button>
      <div class="list-main">
        <button class="list-title" data-action="detail" data-id="${g.id}">${esc(g.title)}</button>
        <div class="card-meta">${esc(g.genreLabel)} · ${reviewLabel(g)} · 發行商 ${esc(g.publisherName)}</div>
        <p class="card-desc">${esc(g.description)}</p>
        ${dropped ? `<div class="drop-note">↓ 已降價：加入時 ${money(w.priceSeen)} → 現在 ${money(g.currentPrice)}</div>`
                  : `<div class="muted">加入時價格 ${money(w.priceSeen)}</div>`}
      </div>
      <div class="list-side">
        ${g.released ? priceBlockHtml(g.basePrice, g.currentPrice, g.discountPct)
                     : `<span class="muted">定價 ${money(g.basePrice)}</span>`}
        <div style="display:flex;gap:6px">${btn}
          <button class="btn btn-danger" data-action="toggle-wish" data-id="${g.id}">移除</button></div>
      </div>
    </div>`;
  }).join("") + `</div>`;
  return html;
}

/* ---------------- 購物車 ---------------- */
function cartHtml() {
  let html = `<h1 class="page-title">購物車</h1>
    <p class="page-sub">價格永遠以結帳當下的現價計算；放著不買也沒關係，特價結束了它會自己漲回去。</p>`;
  const rows = save.cart.map(item => ({ item, info: cartItemInfo(item) })).filter(x => x.info);
  if (!rows.length) return html + `<div class="empty">購物車是空的。特賣不會等人——雖然它每隔幾個月就會回來一次。</div>`;
  let total = 0, listTotal = 0;
  html += `<div class="list-rows">` + rows.map(({ item, info }) => {
    total += info.price; listTotal += info.listPrice;
    const g = item.type === "game" ? info.game
      : item.type === "dlc" ? gameById.get(info.dlc.gameId)
      : gameById.get(info.bundle.gameIds.find(id => gameById.has(id)));
    const sub = item.type === "game" ? `${esc(info.game.genreLabel)} · ${esc(info.game.publisherName)}`
      : item.type === "dlc" ? `DLC · ${esc(info.dlc.kind)}`
      : `包裹 · 只付未擁有的 ${info.calc.unowned.length} 款（額外 ${info.bundle.extraPct}% 折扣）`;
    const pct = info.listPrice > 0 ? Math.round((1 - info.price / info.listPrice) * 100) : 0;
    return `<div class="list-row">
      ${g ? `<button class="list-cover" data-action="detail" data-id="${g.id}">${coverSvg(g, "cart")}</button>`
          : `<div class="list-cover"></div>`}
      <div class="list-main">
        <div class="list-title" style="cursor:default">${esc(info.title)}</div>
        <div class="card-meta">${sub}</div>
      </div>
      <div class="list-side">
        ${priceBlockHtml(info.listPrice, info.price, pct)}
        <button class="btn btn-danger" data-action="remove-cart" data-type="${item.type}" data-id="${item.id}">移除</button>
      </div>
    </div>`;
  }).join("") + `</div>`;
  const savedAmt = listTotal - total;
  html += `<div class="cart-summary">
    <div class="row"><span>定價合計</span><span>${money(listTotal)}</span></div>
    ${savedAmt > 0 ? `<div class="row saved-note"><span>特價省下</span><span>-${money(savedAmt)}</span></div>` : ""}
    <div class="row total"><span>總計</span><span>${total === 0 ? "免費" : money(total)}</span></div>
    <div style="display:flex;justify-content:flex-end;margin-top:6px">
      <button class="btn btn-buy btn-big" data-action="checkout">一鍵結帳</button>
    </div>
    <div class="muted">點下去就完成購入，不用選付款方式。後悔了嗎？購買後兩小時內可退款。</div>
  </div>`;
  return html;
}
function checkout() {
  const now = Date.now();
  const receipt = [];
  const remainingCart = [];
  let nextId = save.purchases.reduce((m, p) => Math.max(m, p.id || 0), 0) + 1;
  const addPurchase = (itemType, itemId, gameId, title, pricePaid, listPrice, viaBundle) => {
    const discountPct = listPrice > 0 ? Math.round((1 - pricePaid / listPrice) * 100) : 0;
    const p = { id: nextId++, itemId, itemType, gameId, title, pricePaid, listPrice,
      discountPct, purchasedAtMs: now, refundDeadlineMs: now + REFUND_WINDOW_MS,
      refunded: false, viaBundle: viaBundle || null };
    save.purchases.push(p);
    receipt.push(p);
  };
  for (const item of save.cart) {
    const info = cartItemInfo(item);
    if (!info) continue;
    if (item.type === "game") {
      if (isOwned("game", item.id) || !info.game.released) { remainingCart.push(item); continue; }
      addPurchase("game", item.id, item.id, info.title, info.price, info.listPrice, null);
    } else if (item.type === "dlc") {
      if (isOwned("dlc", item.id) || !info.dlc.released) { remainingCart.push(item); continue; }
      addPurchase("dlc", item.id, info.dlc.gameId, info.title, info.price, info.listPrice, null);
    } else {
      const calc = info.calc;
      if (!calc.unowned.length) continue; // 已全部擁有，直接移出購物車
      // 包裹價格依各遊戲現價比例分攤，逐項入庫
      let allocated = 0;
      calc.unowned.forEach((g, i) => {
        let share;
        if (i === calc.unowned.length - 1) share = calc.price - allocated;
        else {
          share = calc.currentTotal > 0 ? Math.round(calc.price * g.currentPrice / calc.currentTotal) : 0;
          allocated += share;
        }
        addPurchase("game", g.id, g.id, g.title, share, g.basePrice, info.title);
      });
    }
  }
  save.cart = remainingCart;
  const boughtGameIds = new Set(receipt.filter(p => p.itemType === "game").map(p => p.itemId));
  save.wishlist = save.wishlist.filter(w => !boughtGameIds.has(w.id));
  persist();
  if (!receipt.length) { toast("購物車裡沒有可結帳的項目。", "bad"); render(); return; }
  const totalPaid = receipt.reduce((s, p) => s + p.pricePaid, 0);
  const totalList = receipt.reduce((s, p) => s + p.listPrice, 0);
  openModal(`<div class="modal-body">
    <div class="modal-head"><h2>購買完成！</h2>
      <button class="close-btn" data-action="close-modal" aria-label="關閉">✕</button></div>
    <p class="muted" style="margin:0">收據 · ${fmtDateTimeFull(now)} · 已加入收藏庫，開始積灰塵。後悔了嗎？兩小時內可在收藏庫退款</p>
    <div>${receipt.map(p => `<div class="receipt-row">
      <span>${esc(p.title)}${p.viaBundle ? `<span class="muted">（${esc(p.viaBundle)}）</span>` : ""}</span>
      <span>${p.pricePaid === 0 ? "免費" : money(p.pricePaid)}</span></div>`).join("")}
    </div>
    <div class="receipt-row" style="font-weight:700;color:#fff;border-bottom:0">
      <span>總計${totalList > totalPaid ? `（省下 ${money(totalList - totalPaid)}）` : ""}</span>
      <span>${totalPaid === 0 ? "免費" : money(totalPaid)}</span></div>
    <div style="display:flex;gap:10px;justify-content:flex-end">
      <button class="btn btn-ghost" data-action="goto-library">去收藏庫看看</button>
      <button class="btn btn-buy" data-action="close-modal">繼續逛商店</button>
    </div>
  </div>`);
  render();
}

/* ---------------- 收藏庫 ---------------- */
function refundCountdown(p) {
  const left = p.refundDeadlineMs - Date.now();
  if (left <= 0) return null;
  const mins = Math.floor(left / 60000);
  const h = Math.floor(mins / 60), m = mins % 60;
  return h > 0 ? `${h} 小時 ${m} 分` : `${m} 分鐘`;
}
function libraryHtml() {
  const owned = save.purchases.filter(p => !p.refunded);
  const games = owned.filter(p => p.itemType === "game");
  const dlcs = owned.filter(p => p.itemType === "dlc");
  let html = `<h1 class="page-title">收藏庫</h1>
    <p class="page-sub">共 ${games.length} 款遊戲、${dlcs.length} 個 DLC。未遊玩率 100%。它們被買下來的那一刻，任務就已經完成了。</p>`;
  if (!owned.length) return html + `<div class="empty">收藏庫空空如也——算是還沒開始玩。去商店買第一款吧。</div>`;
  const rowHtml = p => {
    const g = gameById.get(p.gameId);
    const cd = refundCountdown(p);
    return `<div class="list-row">
      ${g ? `<button class="list-cover" data-action="detail" data-id="${g.id}">${coverSvg(g, "lib")}</button>`
          : `<div class="list-cover"></div>`}
      <div class="list-main">
        <div class="list-title" style="cursor:default">${esc(p.title)}</div>
        <div class="card-meta">${p.itemType === "dlc" ? "DLC · " : ""}購入於 ${fmtDateTimeFull(p.purchasedAtMs)}
          · ${p.pricePaid === 0 ? "免費入手" : money(p.pricePaid)}${p.viaBundle ? " · 經由 " + esc(p.viaBundle) : ""}</div>
        ${cd ? `<div class="muted">退款期限還剩 ${cd}</div>` : `<div class="muted">已超過退款期限</div>`}
      </div>
      <div class="list-side">
        ${cd ? `<button class="btn btn-danger" data-action="refund" data-purchase="${p.id}">退款</button>`
             : `<span class="muted">已收藏</span>`}
        <button class="btn btn-ghost" data-action="play">遊玩</button>
      </div>
    </div>`;
  };
  const sorted = owned.slice().sort((a, b) => b.purchasedAtMs - a.purchasedAtMs);
  html += `<div class="list-rows">${sorted.map(rowHtml).join("")}</div>`;
  return html;
}

/* ---------------- 統計 ---------------- */
const ACHIEVEMENTS = [
  { name: "初次囤積", desc: "完成第一筆購買", test: s => s.purchaseCount >= 1 },
  { name: "小有規模", desc: "擁有 10 款遊戲", test: s => s.ownedGames >= 10 },
  { name: "收藏大戶", desc: "擁有 25 款遊戲", test: s => s.ownedGames >= 25 },
  { name: "傳說中的積壓", desc: "擁有 50 款遊戲", test: s => s.ownedGames >= 50 },
  { name: "五位數玩家", desc: "累計花費 NT$ 10,000", test: s => s.totalSpent >= 10000 },
  { name: "特賣獵人", desc: "單筆折扣達 75% 以上", test: s => s.biggestDiscountPct >= 75 },
  { name: "包裹收藏家", desc: "經由包裹入手一款遊戲", test: s => s.bundleCount >= 1 },
  { name: "DLC 也有份", desc: "擁有 5 個 DLC", test: s => s.ownedDlcs >= 5 },
  { name: "願望清單管理員", desc: "願望清單放滿 10 款", test: s => s.wishlistCount >= 10 },
  { name: "冷靜下來", desc: "完成一次退款", test: s => s.refundCount >= 1 },
  { name: "免費的最貴", desc: "免費入手一款遊戲", test: s => s.freeCount >= 1 },
  { name: "精打細算", desc: "累計省下 NT$ 10,000", test: s => s.totalSaved >= 10000 }
];
function computeStats() {
  const active = save.purchases.filter(p => !p.refunded);
  const refunded = save.purchases.filter(p => p.refunded);
  const totalSpent = active.reduce((s, p) => s + p.pricePaid, 0);
  const totalSaved = active.reduce((s, p) => s + Math.max(0, p.listPrice - p.pricePaid), 0);
  const byGenre = new Map(), byPublisher = new Map();
  for (const p of active) {
    const g = gameById.get(p.gameId);
    if (!g) continue;
    const ge = byGenre.get(g.genreLabel) || { label: g.genreLabel, count: 0, spent: 0 };
    ge.count++; ge.spent += p.pricePaid; byGenre.set(g.genreLabel, ge);
    const pu = byPublisher.get(g.publisherName) || { label: g.publisherName, count: 0, spent: 0 };
    pu.count++; pu.spent += p.pricePaid; byPublisher.set(g.publisherName, pu);
  }
  return {
    totalSpent, totalSaved,
    ownedGames: active.filter(p => p.itemType === "game").length,
    ownedDlcs: active.filter(p => p.itemType === "dlc").length,
    purchaseCount: active.length,
    refundCount: refunded.length,
    refundedAmount: refunded.reduce((s, p) => s + p.pricePaid, 0),
    avgDiscountPct: active.length
      ? Math.round(active.reduce((s, p) => s + (p.discountPct || 0), 0) / active.length) : 0,
    biggestDiscountPct: active.reduce((m, p) => Math.max(m, p.discountPct || 0), 0),
    freeCount: active.filter(p => p.pricePaid === 0).length,
    bundleCount: active.filter(p => p.viaBundle).length,
    wishlistCount: save.wishlist.length,
    byGenre: [...byGenre.values()].sort((a, b) => b.spent - a.spent),
    byPublisher: [...byPublisher.values()].sort((a, b) => b.spent - a.spent)
  };
}
function barRowsHtml(rows) {
  if (!rows.length) return `<div class="empty">尚無購買紀錄。</div>`;
  const max = Math.max(...rows.map(r => r.spent), 1);
  return rows.map(r => `<div class="bar-row">
    <span class="bar-label" title="${esc(r.label)}">${esc(r.label)}</span>
    <div class="bar-track"><div class="bar-fill" style="width:${Math.round(r.spent / max * 100)}%"></div></div>
    <span class="bar-value">${r.count} 項 · ${money(r.spent)}</span></div>`).join("");
}
function statsHtml() {
  const s = computeStats();
  const boxes = [
    [money(s.totalSpent), "累計消費"], [money(s.totalSaved), "特價省下"],
    [s.ownedGames, "擁有遊戲"], [s.ownedDlcs, "擁有 DLC"],
    [s.purchaseCount, "購買次數"], [s.refundCount, "退款次數"],
    [s.avgDiscountPct + "%", "平均折扣"], [s.biggestDiscountPct + "%", "最大折扣"],
    ["0 小時", "遊玩時數（永遠）"], ["100%", "未遊玩率（完美的紀錄）"]
  ];
  let html = `<h1 class="page-title">購買統計</h1>
    <p class="page-sub">囤積的成績單。金錢無限，這裡只看戰績——和灰塵的厚度。</p>
    <div class="stat-grid">${boxes.map(([num, label]) =>
      `<div class="stat-box"><div class="num">${num}</div><div class="label">${label}</div></div>`).join("")}</div>`;
  html += sectionHtml("依類型", "哪一類積得最多", barRowsHtml(s.byGenre));
  html += sectionHtml("依發行商", "向誰貢獻最多", barRowsHtml(s.byPublisher.slice(0, 10)));
  html += sectionHtml("成就", `${ACHIEVEMENTS.filter(a => a.test(s)).length} / ${ACHIEVEMENTS.length} 已解鎖`,
    `<div class="ach-grid">${ACHIEVEMENTS.map(a => {
      const un = a.test(s);
      return `<div class="ach ${un ? "unlocked" : ""}">
        <div class="ach-name">${un ? "★" : "☆"} ${esc(a.name)}</div>
        <div class="ach-desc">${esc(a.desc)}</div></div>`;
    }).join("")}</div>`);
  const records = save.purchases.slice().sort((a, b) => b.purchasedAtMs - a.purchasedAtMs);
  html += sectionHtml("購買紀錄", `共 ${records.length} 筆`,
    records.length ? `<div class="table-wrap"><table class="record-table">
      <thead><tr><th>項目</th><th>日期</th><th>定價</th><th>實付</th><th>折扣</th><th>狀態</th></tr></thead>
      <tbody>${records.map(p => `<tr>
        <td>${esc(p.title)}${p.viaBundle ? `<div class="muted">${esc(p.viaBundle)}</div>` : ""}</td>
        <td>${fmtDateTimeFull(p.purchasedAtMs)}</td>
        <td>${money(p.listPrice)}</td>
        <td>${p.pricePaid === 0 ? "免費" : money(p.pricePaid)}</td>
        <td>${p.discountPct ? "-" + p.discountPct + "%" : "—"}</td>
        <td>${p.refunded ? "已退款" : "已收藏"}</td></tr>`).join("")}</tbody></table></div>`
    : `<div class="empty">尚無購買紀錄。</div>`);
  html += `<section class="section"><div class="section-head"><h2>危險區域</h2></div>
    <p class="muted">重置遊戲會把收藏庫、願望清單、購物車與購買紀錄全部歸零，重新開始囤積。世界資料不受影響，仍每天 18:30（台北時間）更新。</p>
    <button class="btn btn-danger" data-action="reset">重置遊戲</button></section>`;
  return html;
}

/* ---------------- 渲染 ---------------- */
function render() {
  if (!world) return;
  document.querySelectorAll(".nav-btn").forEach(b =>
    b.classList.toggle("active", b.dataset.nav === view));
  const fmtCount = n => n > 999 ? "999+" : String(n);
  $("#library-badge").textContent =
    fmtCount(save.purchases.filter(p => !p.refunded).length);
  $("#wishlist-badge").textContent = fmtCount(save.wishlist.length);
  const badge = $("#cart-badge");
  badge.textContent = fmtCount(save.cart.length);
  badge.hidden = save.cart.length === 0;
  $("#world-clock").innerHTML =
    `世界日期 <b>${esc(world.worldDate)}</b><br>下次更新 ${fmtDateTime(world.nextUpdateAtMs)}`;
  $("#footer-world").textContent =
    `世界資料版本 ${world.worldDate}${usingCache ? "（離線快取）" : ""} · 每天 18:30（台北時間）更新`;
  const app = $("#app");
  app.innerHTML = view === "store" ? storeHtml()
    : view === "library" ? libraryHtml()
    : view === "wishlist" ? wishlistHtml()
    : view === "cart" ? cartHtml()
    : statsHtml();
  const sortSel = $("#sort-select");
  if (sortSel) sortSel.addEventListener("change", e => { sortMode = e.target.value; render(); });
}
function setView(v) {
  view = v;
  closeModal();
  render();
  window.scrollTo({ top: 0 });
}

/* ---------------- 動作 ---------------- */
function addToCart(type, id) {
  if (inCart(type, id)) { toast("這款已經在購物車裡了。"); return; }
  if (type !== "bundle" && isOwned(type, id)) { toast("這款遊戲已經在你的收藏庫裡了。", "bad"); return; }
  const info = cartItemInfo({ type, id });
  if (!info) { toast("找不到這個項目。", "bad"); return; }
  if (type === "game" && !info.game.released) { toast("尚未發行，先放進願望清單吧。", "bad"); return; }
  if (type === "dlc" && !info.dlc.released) { toast("這個 DLC 尚未發行。", "bad"); return; }
  if (type === "bundle" && !info.calc.unowned.length) { toast("包裹內容已全部擁有。", "bad"); return; }
  save.cart.push({ type, id });
  persist();
  toast(`已將「${info.title}」加入購物車`, "good");
  render();
  if (currentDetailId) openDetail(currentDetailId);
}
function toggleWish(id) {
  const g = gameById.get(id);
  if (!g) return;
  if (inWishlist(id)) {
    save.wishlist = save.wishlist.filter(w => w.id !== id);
    toast(`已將《${g.title}》移出願望清單`);
  } else {
    save.wishlist.push({ id, priceSeen: g.currentPrice });
    toast(`已將《${g.title}》加入願望清單`, "good");
  }
  persist();
  render();
  if (currentDetailId) openDetail(currentDetailId);
}
function refund(purchaseId) {
  const p = save.purchases.find(x => x.id === purchaseId);
  if (!p || p.refunded) return;
  if (Date.now() > p.refundDeadlineMs) { toast("已超過兩小時退款期限。", "bad"); render(); return; }
  p.refunded = true;
  persist();
  toast(`已退款 ${p.pricePaid === 0 ? "免費" : money(p.pricePaid)}：「${p.title}」已移出收藏庫`, "good");
  render();
}
document.addEventListener("click", e => {
  const nav = e.target.closest("[data-nav]");
  if (nav) { setView(nav.dataset.nav); return; }
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;
  if (action === "backdrop" && e.target !== el) return;
  switch (action) {
    case "detail": openDetail(el.dataset.id); break;
    case "add-cart": addToCart(el.dataset.type, el.dataset.id); break;
    case "toggle-wish": toggleWish(el.dataset.id); break;
    case "remove-cart":
      save.cart = save.cart.filter(c => !(c.type === el.dataset.type && c.id === el.dataset.id));
      persist(); render(); break;
    case "goto-cart": setView("cart"); break;
    case "goto-library": setView("library"); break;
    case "checkout": checkout(); break;
    case "refund": refund(Number(el.dataset.purchase)); break;
    case "play": toast("買了就是玩過了。本商店不提供遊玩功能。"); break;
    case "genre": genreFilter = el.dataset.genre; render(); break;
    case "close-modal": case "backdrop": closeModal(); break;
    case "retry-load": loadWorld(); break;
    case "reset":
      if (window.confirm("確定要重置遊戲嗎？收藏庫、願望清單、購物車與購買紀錄都會歸零，重新開始囤積。")) {
        const keepDate = save.lastSeenWorldDate;
        save = emptySave();
        save.lastSeenWorldDate = keepDate;
        save.seenUpdateReportFor = world ? world.worldDate : null;
        persist(); closeModal(); toast("已歸零。新的囤積，從第一款開始。", "good"); render();
      }
      break;
  }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeModal();
});
$("#search-input").addEventListener("input", e => {
  query = e.target.value.trim();
  if (view !== "store") view = "store";
  render();
});
setInterval(() => { if (world && view === "library") render(); }, 30000);

/* ---------------- 世界更新報告 ---------------- */
function maybeShowUpdateReport() {
  const isNewer = !save.lastSeenWorldDate || world.worldDate > save.lastSeenWorldDate;
  const drops = save.wishlist
    .map(w => ({ w, g: gameById.get(w.id) }))
    .filter(x => x.g && x.g.released && x.g.currentPrice < x.w.priceSeen);
  const report = world.updateReport;
  const shouldShow = isNewer && save.seenUpdateReportFor !== world.worldDate
    && (report || drops.length);
  save.lastSeenWorldDate = world.worldDate;
  if (!shouldShow) { persist(); return; }
  save.seenUpdateReportFor = world.worldDate;
  persist();
  let reportHtml = "";
  if (report) {
    if (typeof report === "string") reportHtml = `<p>${esc(report)}</p>`;
    else {
      const lines = [];
      if (report.title) lines.push(`<p style="color:#fff;font-weight:700">${esc(report.title)}</p>`);
      const list = report.lines || report.items || report.events || [];
      if (Array.isArray(list) && list.length) {
        lines.push(`<ul>${list.map(x => `<li>${esc(typeof x === "string" ? x : (x.text || x.title || JSON.stringify(x)))}</li>`).join("")}</ul>`);
      }
      if (report.text) lines.push(`<p>${esc(report.text)}</p>`);
      reportHtml = lines.join("") || `<p>${esc(JSON.stringify(report))}</p>`;
    }
  }
  const eventsHtml = Array.isArray(world.events) && world.events.length
    ? `<ul>${world.events.map(x => `<li>${esc(typeof x === "string" ? x : (x.text || x.title || ""))}</li>`).join("")}</ul>` : "";
  const dropsHtml = drops.length ? `<h3>願望清單降價</h3>
    ${drops.map(({ w, g }) => `<div class="receipt-row"><span>${esc(g.title)}</span>
      <span class="drop-note">${money(w.priceSeen)} → ${money(g.currentPrice)}</span></div>`).join("")}` : "";
  openModal(`<div class="modal-body">
    <div class="modal-head"><h2>世界更新 · ${esc(world.worldDate)}</h2>
      <button class="close-btn" data-action="close-modal" aria-label="關閉">✕</button></div>
    ${reportHtml}${eventsHtml}${dropsHtml}
    <div style="display:flex;justify-content:flex-end">
      <button class="btn btn-buy" data-action="close-modal">開始囤積</button></div>
  </div>`);
}

/* ---------------- 載入世界 ---------------- */
function applyWorld(data, fromCache) {
  world = data;
  usingCache = !!fromCache;
  gameById.clear(); dlcById.clear(); bundleById.clear();
  (world.games || []).forEach(g => gameById.set(g.id, g));
  (world.dlcs || []).forEach(d => dlcById.set(d.id, d));
  (world.bundles || []).forEach(b => bundleById.set(b.id, b));
  // 清掉存檔中已不存在的項目參照
  save.cart = save.cart.filter(c => cartItemInfo(c));
  save.wishlist = save.wishlist.filter(w => gameById.has(w.id));
  persist();
  render();
  maybeShowUpdateReport();
}
async function loadWorld() {
  $("#app").innerHTML = `<div class="loading"><div class="loading-mark">V</div><p>商店開門中…</p></div>`;
  try {
    const res = await fetch(`data/world.json?v=${Date.now()}`, { cache: "no-cache" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (!data || !Array.isArray(data.games)) throw new Error("世界資料格式不正確");
    try { localStorage.setItem(WORLD_CACHE_KEY, JSON.stringify(data)); } catch (e) { /* 快取失敗不影響遊玩 */ }
    applyWorld(data, false);
  } catch (err) {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(WORLD_CACHE_KEY)); } catch (e) { cached = null; }
    if (cached && Array.isArray(cached.games)) {
      applyWorld(cached, true);
      toast("商店暫時連不上，先用上次的快取開門。", "bad");
    } else {
      $("#app").innerHTML = `<div class="error-box">
        <h2>商店暫時無法載入</h2>
        <p class="muted">世界資料（data/world.json）載入失敗（${esc(err.message)}），也沒有可用的快取。</p>
        <button class="btn btn-buy btn-big" data-action="retry-load">重新載入</button></div>`;
    }
  }
}
loadWorld();
