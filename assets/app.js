"use strict";
/* Vault 公開版前端：讀同 repo 的 data/world.json，玩家資料存 localStorage。 */

const SAVE_KEY = "vault-save-v1";
const WORLD_CACHE_KEY = "vault-world-cache-v1";
const REFUND_WINDOW_MS = 2 * 60 * 60 * 1000;

/* ---------------- i18n ----------------
   界面文字走字典翻譯。world.json schema v2：簡介、特賣名稱、更新報告與類型包裹名
   為多語言物件 {zh,en,ja} 跟著介面語言；類型/標籤/DLC 種類存代碼、由 VOCAB 字典顯示；
   遊戲名與發行商名保持原文；包裹（發行商/系列）與 DLC 名稱跟著發行商語言。
   舊格式（字串）仍可讀，fallback 中文，確保過渡安全。 */
const LANG_KEY = "vault-lang-v1";
const LANGS = ["zh", "en", "ja"];
const LANG_LOCALE = { zh: "zh-TW", en: "en-US", ja: "ja-JP" };
const LANG_HTML = { zh: "zh-Hant", en: "en", ja: "ja" };
const I18N = {
  zh: {
    docTitle: "Vault — 模擬買遊戲的遊戲",
    metaDesc: "Vault：只有買，沒有玩的虛構遊戲商店。",
    logoAria: "Vault 商店首頁",
    mainNavAria: "主要導覽",
    navStore: "商店",
    navLibrary: "收藏庫",
    navWishlist: "願望清單",
    navCart: "購物車",
    navStats: "統計",
    searchPlaceholder: "搜尋遊戲、發行商、標籤",
    clockTitle: "世界與現實時間同步，每天 18:30 更新",
    loading: "商店開門中…",
    footerPromise: "買下來的遊戲不會被遊玩，這是本店的承諾。Vault 是虛構商店，所有遊戲、發行商與價格皆為模擬資料。",
    langAria: "語言",
    freeGet: "免費入手",
    coverAria: "{title} 封面",
    comingSoon: "即將推出",
    review95: "壓倒性好評",
    review85: "極度好評",
    review75: "大致好評",
    review65: "褒貶不一",
    reviewLow: "大致負評",
    reviewFormat: "{word} {pct}%（{count}）",
    inLibrary: "已在收藏庫",
    releaseOn: "{date} 發行",
    inCart: "已在購物車",
    addCart: "加入購物車",
    viewAria: "查看 {title}",
    owned: "已擁有",
    listPrice: "定價 {price}",
    wishRemoveTitle: "移出願望清單",
    wishAddTitle: "加入願望清單",
    ownedSuffix: "（已擁有）",
    unreleasedSuffix: "（未發行）",
    listSep: "、",
    bundlePublisher: "發行商合輯",
    bundleSeries: "系列合輯",
    bundleGenre: "類型合輯",
    allOwned: "已全部擁有",
    bundleBoost: "新作發行加碼特價",
    bundleIncludes: "包含 {count} 款：{names}",
    bundleExtra: "額外 {pct}% 折扣 · 只付未擁有的 {count} 款",
    storeName: "Vault 商店",
    saleBanner: "特賣至 {ends}，還剩 {days} 天。買了不玩，也是一種收藏。",
    noSaleBanner: "虛構遊戲上架中。買了不玩，也是一種收藏。",
    nextSale: "下一檔：{name}（{date} 起）",
    saleUntil: "至 {date}",
    saleLaunch: "上市特惠",
    saleDaily: "每日特惠",
    saleWeekend: "週末特惠",
    salePublisher: "{name} 新作發行紀念特賣",
    secDeals: "特別優惠",
    secDealsSub: "折扣最深，囤起來最划算",
    secFresh: "新上架",
    secFreshSub: "剛出爐，還沒開始積灰塵",
    secChart: "熱門銷售榜",
    secChartSub: "大家都在買（但不一定玩）",
    ownedInline: " · 已擁有",
    secBundles: "包裹特價",
    secBundlesSub: "一次囤一整包，只付你還沒擁有的部分",
    secUpcoming: "即將推出",
    secUpcomingSub: "先放進願望清單，預約囤積",
    genreAll: "全部",
    tagFilter: "標籤：{tag}",
    clearTag: "清除標籤篩選",
    sortAria: "排序方式",
    sortChart: "熱門程度",
    sortDiscount: "折扣幅度",
    sortPriceAsc: "價格低到高",
    sortPriceDesc: "價格高到低",
    sortRelease: "發行日期",
    sortTitle: "名稱",
    searchResults: "搜尋結果：「{query}」",
    browseAll: "瀏覽全部遊戲",
    browseSub: "共 {count} 款，慢慢挑，反正買了也不玩",
    browseEmpty: "沒有符合條件的遊戲。換個關鍵字，或等明天新遊戲上架。",
    detailDlcTitle: "此遊戲的 DLC",
    detailDlcNote: "本體都還沒玩，DLC 先買起來放著，也是一種完整。",
    detailDust: "本商店只負責賣，不負責玩。買回去之後，它會與收藏庫裡的其他同伴一起積灰塵。",
    detailMeta: "發行商：{publisher}　·　發行日期：{date}",
    sequelSuffix: "　·　續作",
    closeAria: "關閉",
    wishIn: "♥ 已在願望清單",
    wishAdd: "♡ 加入願望清單",
    bundlesContaining: "包含此遊戲的包裹",
    wishTitle: "願望清單",
    wishSub: "想買但還在等特價的先放這裡。機會難得，雖然買了也不會玩。共 {count} 款。",
    wishEmpty: "願望清單是空的。把想買但還在等特價的遊戲放進來，降價時商店會提醒你。",
    publisherLabel: "發行商 {name}",
    priceDrop: "↓ 已降價：加入時 {seen} → 現在 {now}",
    priceSeen: "加入時價格 {price}",
    remove: "移除",
    cartTitle: "購物車",
    cartSub: "價格永遠以結帳當下的現價計算；放著不買也沒關係，特價結束了它會自己漲回去。",
    cartEmpty: "購物車是空的。特賣不會等人——雖然它每隔幾個月就會回來一次。",
    cartBundleSub: "包裹 · 只付未擁有的 {count} 款（額外 {pct}% 折扣）",
    listTotal: "定價合計",
    saleSaved: "特價省下",
    total: "總計",
    checkout: "一鍵結帳",
    checkoutNote: "點下去就完成購入，不用選付款方式。後悔了嗎？購買後兩小時內可退款。",
    free: "免費",
    receiptTitle: "購買完成！",
    receiptMeta: "收據 · {time} · 已加入收藏庫，開始積灰塵。後悔了嗎？兩小時內可在收藏庫退款",
    receiptSaved: "省下 {amount}",
    totalWithSaved: "總計（{saved}）",
    viaBundleParen: "（{name}）",
    gotoLibrary: "去收藏庫看看",
    keepShopping: "繼續逛商店",
    cartNothingToast: "購物車裡沒有可結帳的項目。",
    countdownHM: "{h} 小時 {m} 分",
    countdownM: "{m} 分鐘",
    libraryTitle: "收藏庫",
    librarySub: "共 {games} 款遊戲、{dlcs} 個 DLC。未遊玩率 100%。它們被買下來的那一刻，任務就已經完成了。",
    libraryEmpty: "收藏庫空空如也——算是還沒開始玩。去商店買第一款吧。",
    purchasedAt: "購入於 {time}",
    viaBundle: "經由 {name}",
    refundLeft: "退款期限還剩 {cd}",
    refundExpired: "已超過退款期限",
    refund: "退款",
    collected: "已收藏",
    play: "遊玩",
    ach1Name: "初次囤積",
    ach1Desc: "完成第一筆購買",
    ach2Name: "小有規模",
    ach2Desc: "擁有 10 款遊戲",
    ach3Name: "收藏大戶",
    ach3Desc: "擁有 25 款遊戲",
    ach4Name: "傳說中的積壓",
    ach4Desc: "擁有 50 款遊戲",
    ach5Name: "五位數玩家",
    ach5Desc: "累計花費 {amount}",
    ach6Name: "特賣獵人",
    ach6Desc: "單筆折扣達 75% 以上",
    ach7Name: "包裹收藏家",
    ach7Desc: "經由包裹入手一款遊戲",
    ach8Name: "DLC 也有份",
    ach8Desc: "擁有 5 個 DLC",
    ach9Name: "願望清單管理員",
    ach9Desc: "願望清單放滿 10 款",
    ach10Name: "冷靜下來",
    ach10Desc: "完成一次退款",
    ach11Name: "免費的最貴",
    ach11Desc: "免費入手一款遊戲",
    ach12Name: "精打細算",
    ach12Desc: "累計省下 {amount}",
    statsTitle: "購買統計",
    statsSub: "囤積的成績單。金錢無限，這裡只看戰績——和灰塵的厚度。",
    statSpent: "累計消費",
    statSaved: "特價省下",
    statOwnedGames: "擁有遊戲",
    statOwnedDlcs: "擁有 DLC",
    statPurchases: "購買次數",
    statRefunds: "退款次數",
    statAvgDiscount: "平均折扣",
    statMaxDiscount: "最大折扣",
    playtimeValue: "0 小時",
    statPlaytime: "遊玩時數（永遠）",
    statUnplayed: "未遊玩率（完美的紀錄）",
    byGenre: "依類型",
    byGenreSub: "哪一類積得最多",
    byPublisher: "依發行商",
    byPublisherSub: "向誰貢獻最多",
    achievements: "成就",
    achUnlocked: "{done} / {total} 已解鎖",
    records: "購買紀錄",
    recordsSub: "共 {count} 筆",
    thItem: "項目",
    thDate: "日期",
    thList: "定價",
    thPaid: "實付",
    thDiscount: "折扣",
    thStatus: "狀態",
    refunded: "已退款",
    noRecords: "尚無購買紀錄。",
    itemsCount: "{count} 項",
    dangerZone: "危險區域",
    resetNote: "重置遊戲會把收藏庫、願望清單、購物車與購買紀錄全部歸零，重新開始囤積。世界資料不受影響，仍每天 18:30（台北時間）更新。",
    resetGame: "重置遊戲",
    clockWorld: "世界日期 <b>{date}</b>",
    clockNext: "下次更新 {time}",
    cacheSuffix: "（離線快取）",
    footerWorld: "世界資料版本 {date}{cache} · 每天 18:30（台北時間）更新",
    toastInCart: "這款已經在購物車裡了。",
    toastOwned: "這款遊戲已經在你的收藏庫裡了。",
    toastNotFound: "找不到這個項目。",
    toastUnreleased: "尚未發行，先放進願望清單吧。",
    toastDlcUnreleased: "這個 DLC 尚未發行。",
    toastBundleOwned: "包裹內容已全部擁有。",
    toastAddedCart: "已將「{title}」加入購物車",
    toastWishRemoved: "已將《{title}》移出願望清單",
    toastWishAdded: "已將《{title}》加入願望清單",
    toastRefundExpired: "已超過兩小時退款期限。",
    toastRefunded: "已退款 {amount}：「{title}」已移出收藏庫",
    playToast: "買了就是玩過了。本商店不提供遊玩功能。",
    resetConfirm: "確定要重置遊戲嗎？收藏庫、願望清單、購物車與購買紀錄都會歸零，重新開始囤積。",
    resetDone: "已歸零。新的囤積，從第一款開始。",
    reportDrops: "願望清單降價",
    reportTitle: "世界更新 · {date}",
    startHoarding: "開始囤積",
    worldFormatError: "世界資料格式不正確",
    cacheToast: "商店暫時連不上，先用上次的快取開門。",
    loadErrorTitle: "商店暫時無法載入",
    loadErrorBody: "世界資料（data/world.json）載入失敗（{msg}），也沒有可用的快取。",
    retry: "重新載入",
    dlcReleased: "已發行"
  },
  en: {
    docTitle: "Vault — The Game of Buying Games",
    metaDesc: "Vault: a fictional game store where you buy games. Playing them is not part of the deal.",
    logoAria: "Vault store home",
    mainNavAria: "Main navigation",
    navStore: "Store",
    navLibrary: "Library",
    navWishlist: "Wishlist",
    navCart: "Cart",
    navStats: "Stats",
    searchPlaceholder: "Search games, publishers, tags",
    clockTitle: "The world runs on real time and updates daily at 18:30",
    loading: "Opening the store…",
    footerPromise: "Games bought here will not be played. That is our promise. Vault is a fictional store; every game, publisher and price is simulated.",
    langAria: "Language",
    freeGet: "Free",
    coverAria: "Cover of {title}",
    comingSoon: "Coming soon",
    review95: "Overwhelmingly Positive",
    review85: "Very Positive",
    review75: "Mostly Positive",
    review65: "Mixed",
    reviewLow: "Mostly Negative",
    reviewFormat: "{word} {pct}% ({count})",
    inLibrary: "In Library",
    releaseOn: "Releases {date}",
    inCart: "In Cart",
    addCart: "Add to Cart",
    viewAria: "View {title}",
    owned: "Owned",
    listPrice: "List {price}",
    wishRemoveTitle: "Remove from wishlist",
    wishAddTitle: "Add to wishlist",
    ownedSuffix: " (owned)",
    unreleasedSuffix: " (unreleased)",
    listSep: ", ",
    bundlePublisher: "Publisher bundle",
    bundleSeries: "Series bundle",
    bundleGenre: "Genre bundle",
    allOwned: "All owned",
    bundleBoost: "New-release bonus sale",
    bundleIncludes: "Includes {count}: {names}",
    bundleExtra: "Extra {pct}% off · pay only for the {count} you don't own yet",
    storeName: "Vault Store",
    saleBanner: "Sale ends {ends}, {days} days left. Buying without playing is still collecting.",
    noSaleBanner: "Fictional games now in stock. Buying without playing is still collecting.",
    nextSale: "Up next: {name} (from {date})",
    saleUntil: "until {date}",
    saleLaunch: "Launch Sale",
    saleDaily: "Daily Deal",
    saleWeekend: "Weekend Deal",
    salePublisher: "{name} New Release Celebration Sale",
    secDeals: "Special Offers",
    secDealsSub: "Deepest discounts, best value per unit of hoard",
    secFresh: "New Releases",
    secFreshSub: "Fresh out of the oven, not yet collecting dust",
    secChart: "Top Sellers",
    secChartSub: "Everyone's buying (playing not guaranteed)",
    ownedInline: " · Owned",
    secBundles: "Bundle Deals",
    secBundlesSub: "Hoard a whole bundle at once; pay only for what you don't own",
    secUpcoming: "Coming Soon",
    secUpcomingSub: "Wishlist now, reserve your future hoard",
    genreAll: "All",
    tagFilter: "Tag: {tag}",
    clearTag: "Clear tag filter",
    sortAria: "Sort by",
    sortChart: "Popularity",
    sortDiscount: "Discount",
    sortPriceAsc: "Price: low to high",
    sortPriceDesc: "Price: high to low",
    sortRelease: "Release date",
    sortTitle: "Name",
    searchResults: "Search results: “{query}”",
    browseAll: "Browse All Games",
    browseSub: "{count} games. Take your time — it's not like you'll play them",
    browseEmpty: "No games match. Try another keyword, or wait for tomorrow's new arrivals.",
    detailDlcTitle: "DLC for this game",
    detailDlcNote: "You haven't played the base game, but owning the DLC too makes the hoard complete.",
    detailDust: "This store sells games; playing them is not our department. Once home, it will gather dust alongside its library companions.",
    detailMeta: "Publisher: {publisher} · Release date: {date}",
    sequelSuffix: " · Sequel",
    closeAria: "Close",
    wishIn: "♥ On Wishlist",
    wishAdd: "♡ Add to Wishlist",
    bundlesContaining: "Bundles containing this game",
    wishTitle: "Wishlist",
    wishSub: "Park the games you're waiting to see on sale. A rare opportunity — even if you'll never play them. {count} in total.",
    wishEmpty: "Your wishlist is empty. Add games you're waiting to see on sale, and we'll flag the price drops.",
    publisherLabel: "Publisher {name}",
    priceDrop: "↓ Price drop: was {seen} when added → now {now}",
    priceSeen: "Price when added: {price}",
    remove: "Remove",
    cartTitle: "Cart",
    cartSub: "Prices are always the current ones at checkout. Leave things sitting if you like — when the sale ends, they'll quietly go back up.",
    cartEmpty: "Your cart is empty. Sales wait for no one — though they do come back every few months.",
    cartBundleSub: "Bundle · pay only for {count} unowned (extra {pct}% off)",
    listTotal: "List total",
    saleSaved: "You save",
    total: "Total",
    checkout: "One-click checkout",
    checkoutNote: "One click and it's yours — no payment method required. Regrets? Refunds are available within two hours.",
    free: "Free",
    receiptTitle: "Purchase complete!",
    receiptMeta: "Receipt · {time} · Added to your library to begin gathering dust. Regrets? Refund from the library within two hours",
    receiptSaved: "saved {amount}",
    totalWithSaved: "Total ({saved})",
    viaBundleParen: " ({name})",
    gotoLibrary: "Visit your library",
    keepShopping: "Keep shopping",
    cartNothingToast: "Nothing in the cart can be checked out.",
    countdownHM: "{h}h {m}m",
    countdownM: "{m} min",
    libraryTitle: "Library",
    librarySub: "{games} games and {dlcs} DLC. Unplayed rate: 100%. The moment they were bought, their mission was complete.",
    libraryEmpty: "Your library is empty — technically, you haven't started not-playing yet. Go buy your first game.",
    purchasedAt: "Purchased {time}",
    viaBundle: "via {name}",
    refundLeft: "Refund window: {cd} left",
    refundExpired: "Refund window expired",
    refund: "Refund",
    collected: "Collected",
    play: "Play",
    ach1Name: "First Hoard",
    ach1Desc: "Complete your first purchase",
    ach2Name: "A Modest Pile",
    ach2Desc: "Own 10 games",
    ach3Name: "Serious Collector",
    ach3Desc: "Own 25 games",
    ach4Name: "Legendary Backlog",
    ach4Desc: "Own 50 games",
    ach5Name: "Five-Figure Player",
    ach5Desc: "Spend {amount} in total",
    ach6Name: "Sale Hunter",
    ach6Desc: "Get 75% or more off a single purchase",
    ach7Name: "Bundle Collector",
    ach7Desc: "Get a game through a bundle",
    ach8Name: "DLC Included",
    ach8Desc: "Own 5 DLC",
    ach9Name: "Wishlist Manager",
    ach9Desc: "Have 10 games on your wishlist",
    ach10Name: "A Moment of Clarity",
    ach10Desc: "Complete a refund",
    ach11Name: "Free Is the Most Expensive",
    ach11Desc: "Get a game for free",
    ach12Name: "Careful Accountant",
    ach12Desc: "Save {amount} in total",
    statsTitle: "Purchase Stats",
    statsSub: "Your hoarding report card. Money is unlimited; only the record matters — and the thickness of the dust.",
    statSpent: "Total spent",
    statSaved: "Saved on sales",
    statOwnedGames: "Games owned",
    statOwnedDlcs: "DLC owned",
    statPurchases: "Purchases",
    statRefunds: "Refunds",
    statAvgDiscount: "Average discount",
    statMaxDiscount: "Biggest discount",
    playtimeValue: "0 hours",
    statPlaytime: "Playtime (forever)",
    statUnplayed: "Unplayed rate (a perfect record)",
    byGenre: "By genre",
    byGenreSub: "Which genre piles up most",
    byPublisher: "By publisher",
    byPublisherSub: "Who you contribute to most",
    achievements: "Achievements",
    achUnlocked: "{done} / {total} unlocked",
    records: "Purchase history",
    recordsSub: "{count} entries",
    thItem: "Item",
    thDate: "Date",
    thList: "List price",
    thPaid: "Paid",
    thDiscount: "Discount",
    thStatus: "Status",
    refunded: "Refunded",
    noRecords: "No purchases yet.",
    itemsCount: "{count} items",
    dangerZone: "Danger Zone",
    resetNote: "Resetting wipes your library, wishlist, cart and purchase history back to zero so the hoarding can begin again. World data is unaffected and still updates daily at 18:30 (Taipei time).",
    resetGame: "Reset game",
    clockWorld: "World date <b>{date}</b>",
    clockNext: "Next update {time}",
    cacheSuffix: " (offline cache)",
    footerWorld: "World data version {date}{cache} · Updates daily at 18:30 (Taipei time)",
    toastInCart: "That's already in your cart.",
    toastOwned: "That game is already in your library.",
    toastNotFound: "Couldn't find that item.",
    toastUnreleased: "Not out yet — wishlist it for now.",
    toastDlcUnreleased: "That DLC isn't out yet.",
    toastBundleOwned: "You already own everything in that bundle.",
    toastAddedCart: "Added “{title}” to your cart",
    toastWishRemoved: "Removed “{title}” from your wishlist",
    toastWishAdded: "Added “{title}” to your wishlist",
    toastRefundExpired: "The two-hour refund window has passed.",
    toastRefunded: "Refunded {amount}: “{title}” removed from your library",
    playToast: "Buying it counts as having played it. This store does not offer playing.",
    resetConfirm: "Reset the game? Your library, wishlist, cart and purchase history will all return to zero, and the hoarding begins anew.",
    resetDone: "Back to zero. A new hoard begins with the first game.",
    reportDrops: "Wishlist price drops",
    reportTitle: "World update · {date}",
    startHoarding: "Start hoarding",
    worldFormatError: "World data is malformed",
    cacheToast: "Can't reach the store right now; opening with the last cached world.",
    loadErrorTitle: "The store couldn't load",
    loadErrorBody: "World data (data/world.json) failed to load ({msg}), and no cache is available.",
    retry: "Reload",
    dlcReleased: "Released"
  },
  ja: {
    docTitle: "Vault — ゲームを買うゲーム",
    metaDesc: "Vault：買うだけで、遊ばない架空のゲームストア。",
    logoAria: "Vault ストアホーム",
    mainNavAria: "メインナビゲーション",
    navStore: "ストア",
    navLibrary: "ライブラリ",
    navWishlist: "ウィッシュリスト",
    navCart: "カート",
    navStats: "統計",
    searchPlaceholder: "ゲーム・パブリッシャー・タグを検索",
    clockTitle: "世界は現実の時間と同期し、毎日18:30に更新されます",
    loading: "開店準備中…",
    footerPromise: "買ったゲームが遊ばれることはありません。それが当店の約束です。Vaultは架空のストアで、ゲームもパブリッシャーも価格もすべてシミュレーションです。",
    langAria: "言語",
    freeGet: "無料で入手",
    coverAria: "{title} のカバー",
    comingSoon: "近日発売",
    review95: "圧倒的に好評",
    review85: "非常に好評",
    review75: "おおむね好評",
    review65: "賛否両論",
    reviewLow: "おおむね不評",
    reviewFormat: "{word} {pct}%（{count}）",
    inLibrary: "ライブラリ所持済み",
    releaseOn: "{date} 発売",
    inCart: "カートに入っています",
    addCart: "カートに入れる",
    viewAria: "{title} を見る",
    owned: "所持済み",
    listPrice: "定価 {price}",
    wishRemoveTitle: "ウィッシュリストから外す",
    wishAddTitle: "ウィッシュリストに入れる",
    ownedSuffix: "（所持済み）",
    unreleasedSuffix: "（未発売）",
    listSep: "、",
    bundlePublisher: "パブリッシャーバンドル",
    bundleSeries: "シリーズバンドル",
    bundleGenre: "ジャンルバンドル",
    allOwned: "すべて所持済み",
    bundleBoost: "新作発売記念セール",
    bundleIncludes: "{count}本入り：{names}",
    bundleExtra: "追加{pct}%オフ・未所持の{count}本分だけ支払い",
    storeName: "Vault ストア",
    saleBanner: "セールは{ends}まで、あと{days}日。買って遊ばないのも、立派なコレクション。",
    noSaleBanner: "架空のゲームが入荷中。買って遊ばないのも、立派なコレクション。",
    nextSale: "次回：{name}（{date}から）",
    saleUntil: "{date}まで",
    saleLaunch: "発売記念セール",
    saleDaily: "日替わりセール",
    saleWeekend: "週末セール",
    salePublisher: "{name} 新作発売記念セール",
    secDeals: "特別オファー",
    secDealsSub: "割引が深いほど、積む価値あり",
    secFresh: "新着",
    secFreshSub: "出たてほやほや、まだ埃をかぶっていません",
    secChart: "人気ランキング",
    secChartSub: "みんな買っています（遊ぶとは限らない）",
    ownedInline: " · 所持済み",
    secBundles: "バンドルセール",
    secBundlesSub: "まとめて積もう。支払いは未所持分だけ",
    secUpcoming: "近日発売",
    secUpcomingSub: "ウィッシュリストに入れて、積みゲーを予約",
    genreAll: "すべて",
    tagFilter: "タグ：{tag}",
    clearTag: "タグ絞り込みを解除",
    sortAria: "並び替え",
    sortChart: "人気順",
    sortDiscount: "割引率順",
    sortPriceAsc: "価格の安い順",
    sortPriceDesc: "価格の高い順",
    sortRelease: "発売日順",
    sortTitle: "名前順",
    searchResults: "検索結果：「{query}」",
    browseAll: "すべてのゲーム",
    browseSub: "全{count}本。ゆっくり選んでどうぞ。どうせ遊びませんから",
    browseEmpty: "条件に合うゲームがありません。キーワードを変えるか、明日の新着を待ちましょう。",
    detailDlcTitle: "このゲームのDLC",
    detailDlcNote: "本編も遊んでいないのにDLCまで買う。それが完全な積みゲーです。",
    detailDust: "当店は売る専門で、遊ぶ担当ではありません。買って帰れば、ライブラリの仲間と一緒に埃をかぶります。",
    detailMeta: "パブリッシャー：{publisher}　·　発売日：{date}",
    sequelSuffix: "　·　続編",
    closeAria: "閉じる",
    wishIn: "♥ ウィッシュリスト入り",
    wishAdd: "♡ ウィッシュリストに入れる",
    bundlesContaining: "このゲームを含むバンドル",
    wishTitle: "ウィッシュリスト",
    wishSub: "セール待ちのゲーム置き場。千載一遇のチャンス、買っても遊びませんが。全{count}本。",
    wishEmpty: "ウィッシュリストは空です。セール待ちのゲームを入れておけば、値下げをお知らせします。",
    publisherLabel: "パブリッシャー {name}",
    priceDrop: "↓ 値下げ：追加時 {seen} → 現在 {now}",
    priceSeen: "追加時の価格 {price}",
    remove: "削除",
    cartTitle: "カート",
    cartSub: "価格は常にチェックアウト時点のもの。放っておいても構いません。セールが終われば勝手に値上がりします。",
    cartEmpty: "カートは空です。セールは待ってくれません。まあ、数か月ごとにまた来ますが。",
    cartBundleSub: "バンドル・未所持{count}本分のみ（追加{pct}%オフ）",
    listTotal: "定価合計",
    saleSaved: "セールで節約",
    total: "合計",
    checkout: "ワンクリック購入",
    checkoutNote: "クリックするだけで購入完了、支払い方法の選択も不要。後悔したら2時間以内に返金できます。",
    free: "無料",
    receiptTitle: "購入完了！",
    receiptMeta: "レシート・{time}・ライブラリに追加され、埃をかぶり始めました。後悔したら2時間以内にライブラリから返金できます",
    receiptSaved: "{amount}節約",
    totalWithSaved: "合計（{saved}）",
    viaBundleParen: "（{name}）",
    gotoLibrary: "ライブラリを見に行く",
    keepShopping: "買い物を続ける",
    cartNothingToast: "カートに購入できるものがありません。",
    countdownHM: "{h}時間{m}分",
    countdownM: "{m}分",
    libraryTitle: "ライブラリ",
    librarySub: "ゲーム{games}本、DLC{dlcs}個。未プレイ率100%。買われた瞬間に、使命は果たされました。",
    libraryEmpty: "ライブラリは空っぽ。つまり、まだ遊んでいないことすら始まっていません。最初の一本を買いましょう。",
    purchasedAt: "購入日時 {time}",
    viaBundle: "{name} 経由",
    refundLeft: "返金期限まであと{cd}",
    refundExpired: "返金期限を過ぎました",
    refund: "返金",
    collected: "所蔵済み",
    play: "プレイ",
    ach1Name: "初めての積みゲー",
    ach1Desc: "初めての購入を完了する",
    ach2Name: "小規模な山",
    ach2Desc: "ゲームを10本所有する",
    ach3Name: "コレクション大戸",
    ach3Desc: "ゲームを25本所有する",
    ach4Name: "伝説の積みゲー",
    ach4Desc: "ゲームを50本所有する",
    ach5Name: "五桁プレイヤー",
    ach5Desc: "累計{amount}使う",
    ach6Name: "セールハンター",
    ach6Desc: "1回の購入で75%以上の割引を受ける",
    ach7Name: "バンドルコレクター",
    ach7Desc: "バンドル経由でゲームを入手する",
    ach8Name: "DLCも忘れずに",
    ach8Desc: "DLCを5個所有する",
    ach9Name: "ウィッシュリスト管理人",
    ach9Desc: "ウィッシュリストに10本入れる",
    ach10Name: "冷静になった",
    ach10Desc: "返金を1回完了する",
    ach11Name: "無料が一番高い",
    ach11Desc: "ゲームを無料で入手する",
    ach12Name: "しっかり節約",
    ach12Desc: "累計{amount}節約する",
    statsTitle: "購入統計",
    statsSub: "積みゲーの成績表。お金は無限、見るのは戦績と埃の厚さだけ。",
    statSpent: "累計消費",
    statSaved: "セールで節約",
    statOwnedGames: "所有ゲーム",
    statOwnedDlcs: "所有DLC",
    statPurchases: "購入回数",
    statRefunds: "返金回数",
    statAvgDiscount: "平均割引率",
    statMaxDiscount: "最大割引率",
    playtimeValue: "0時間",
    statPlaytime: "プレイ時間（永遠に）",
    statUnplayed: "未プレイ率（完璧な記録）",
    byGenre: "ジャンル別",
    byGenreSub: "どのジャンルが一番積まれているか",
    byPublisher: "パブリッシャー別",
    byPublisherSub: "誰に一番貢献しているか",
    achievements: "実績",
    achUnlocked: "{done} / {total} 解放済み",
    records: "購入履歴",
    recordsSub: "全{count}件",
    thItem: "項目",
    thDate: "日付",
    thList: "定価",
    thPaid: "支払額",
    thDiscount: "割引",
    thStatus: "状態",
    refunded: "返金済み",
    noRecords: "購入履歴はまだありません。",
    itemsCount: "{count}件",
    dangerZone: "危険地帯",
    resetNote: "リセットするとライブラリ、ウィッシュリスト、カート、購入履歴がすべてゼロに戻り、積みゲーを最初から始められます。世界データには影響せず、毎日18:30（台北時間）に更新されます。",
    resetGame: "ゲームをリセット",
    clockWorld: "世界日付 <b>{date}</b>",
    clockNext: "次回更新 {time}",
    cacheSuffix: "（オフラインキャッシュ）",
    footerWorld: "世界データバージョン {date}{cache}・毎日18:30（台北時間）更新",
    toastInCart: "すでにカートに入っています。",
    toastOwned: "そのゲームはすでにライブラリにあります。",
    toastNotFound: "その項目が見つかりません。",
    toastUnreleased: "まだ発売されていません。ウィッシュリストに入れておきましょう。",
    toastDlcUnreleased: "そのDLCはまだ発売されていません。",
    toastBundleOwned: "バンドルの中身はすべて所持済みです。",
    toastAddedCart: "「{title}」をカートに入れました",
    toastWishRemoved: "「{title}」をウィッシュリストから外しました",
    toastWishAdded: "「{title}」をウィッシュリストに入れました",
    toastRefundExpired: "2時間の返金期限を過ぎました。",
    toastRefunded: "{amount}を返金しました：「{title}」はライブラリから削除されました",
    playToast: "買った時点で遊んだことになります。当店にプレイ機能はありません。",
    resetConfirm: "ゲームをリセットしますか？ライブラリ、ウィッシュリスト、カート、購入履歴がすべてゼロに戻り、積みゲーが最初から始まります。",
    resetDone: "ゼロに戻りました。新しい積みゲーは最初の一本から。",
    reportDrops: "ウィッシュリストの値下げ",
    reportTitle: "世界更新・{date}",
    startHoarding: "積み始めよう",
    worldFormatError: "世界データの形式が正しくありません",
    cacheToast: "ストアに接続できないため、前回のキャッシュで開店します。",
    loadErrorTitle: "ストアを読み込めませんでした",
    loadErrorBody: "世界データ（data/world.json）の読み込みに失敗し（{msg}）、使えるキャッシュもありません。",
    retry: "再読み込み",
    dlcReleased: "発売済み"
  }
};
function langFromUrl() {
  try {
    const v = new URLSearchParams(location.search).get("lang");
    if (!v) return null;
    const base = v.toLowerCase().split("-")[0];
    return LANGS.includes(base) ? base : null;
  } catch (e) { return null; }
}
function syncLangToUrl(push) {
  try {
    const url = new URL(location.href);
    if (url.searchParams.get("lang") === lang) return;
    url.searchParams.set("lang", lang);
    if (push) history.pushState(null, "", url);
    else history.replaceState(null, "", url);
  } catch (e) { /* file:// 等環境不支援時靜默 */ }
}
let lang = (() => {
  const fromUrl = langFromUrl();
  if (fromUrl) {
    try { localStorage.setItem(LANG_KEY, fromUrl); } catch (e) { /* 靜默 */ }
    return fromUrl;
  }
  try { const v = localStorage.getItem(LANG_KEY); return LANGS.includes(v) ? v : "zh"; }
  catch (e) { return "zh"; }
})();
syncLangToUrl(false);
if (typeof window.addEventListener === "function") window.addEventListener("popstate", () => {
  const fromUrl = langFromUrl();
  if (fromUrl && fromUrl !== lang) setLanguage(fromUrl, false);
});
function t(key, vars) {
  let str = (I18N[lang] && I18N[lang][key]) || I18N.zh[key] || key;
  if (vars) for (const k in vars) str = str.split("{" + k + "}").join(String(vars[k]));
  return str;
}

/* 固定詞彙代碼字典：world.json 存代碼，顯示依介面語言。舊格式中文標籤可反查代碼。 */
const VOCAB = {
  genre: {
    action: { zh: "動作", en: "Action", ja: "アクション" },
    adventure: { zh: "冒險", en: "Adventure", ja: "アドベンチャー" },
    rpg: { zh: "角色扮演", en: "RPG", ja: "RPG" },
    sim: { zh: "模擬經營", en: "Simulation & Management", ja: "シミュレーション・経営" },
    strategy: { zh: "策略", en: "Strategy", ja: "ストラテジー" },
    shooter: { zh: "射擊", en: "Shooter", ja: "シューター" },
    puzzle: { zh: "益智", en: "Puzzle", ja: "パズル" },
    roguelike: { zh: "Roguelike", en: "Roguelike", ja: "ローグライク" },
    racing: { zh: "賽車", en: "Racing", ja: "レース" },
    horror: { zh: "恐怖", en: "Horror", ja: "ホラー" }
  },
  tag: {
    "story-rich": { zh: "劇情豐富", en: "Story Rich", ja: "ストーリー重視" },
    atmosphere: { zh: "氛圍", en: "Atmospheric", ja: "雰囲気" },
    multiplayer: { zh: "多人", en: "Multiplayer", ja: "マルチプレイ" },
    "controller-support": { zh: "支援控制器", en: "Controller Support", ja: "コントローラー対応" },
    "co-op": { zh: "合作", en: "Co-op", ja: "協力プレイ" },
    "pixel-art": { zh: "像素風格", en: "Pixel Art", ja: "ピクセルアート" },
    replayable: { zh: "重玩性高", en: "Replay Value", ja: "リプレイ性" },
    exploration: { zh: "探索", en: "Exploration", ja: "探索" },
    "female-protagonist": { zh: "女性主角", en: "Female Protagonist", ja: "女性主人公" },
    adventure: { zh: "冒險", en: "Adventure", ja: "アドベンチャー" },
    "single-player": { zh: "單人", en: "Single Player", ja: "シングルプレイ" },
    "open-world": { zh: "開放世界", en: "Open World", ja: "オープンワールド" },
    action: { zh: "動作", en: "Action", ja: "アクション" },
    "hack-and-slash": { zh: "砍殺", en: "Hack and Slash", ja: "ハック＆スラッシュ" },
    rpg: { zh: "角色扮演", en: "RPG", ja: "RPG" },
    fantasy: { zh: "奇幻", en: "Fantasy", ja: "ファンタジー" },
    "fast-paced": { zh: "快節奏", en: "Fast-Paced", ja: "ハイスピード" },
    "great-soundtrack": { zh: "原聲帶出色", en: "Great Soundtrack", ja: "サウンドトラック" },
    "hand-drawn": { zh: "手繪風格", en: "Hand-Drawn", ja: "手描き風" },
    simulation: { zh: "模擬", en: "Simulation", ja: "シミュレーション" },
    management: { zh: "經營", en: "Management", ja: "経営" },
    cozy: { zh: "療癒", en: "Cozy", ja: "癒し" },
    strategy: { zh: "策略", en: "Strategy", ja: "ストラテジー" },
    tactics: { zh: "戰棋", en: "Tactics", ja: "タクティクス" },
    "empire-building": { zh: "經營帝國", en: "Empire Building", ja: "帝国経営" },
    shooter: { zh: "射擊", en: "Shooter", ja: "シューター" },
    "first-person": { zh: "第一人稱", en: "First-Person", ja: "一人称" },
    puzzle: { zh: "益智", en: "Puzzle", ja: "パズル" },
    roguelike: { zh: "Roguelike", en: "Roguelike", ja: "ローグライク" },
    "dungeon-crawling": { zh: "地城探索", en: "Dungeon Crawler", ja: "ダンジョン探索" },
    "puzzle-solving": { zh: "解謎", en: "Puzzle Solving", ja: "謎解き" },
    logic: { zh: "邏輯", en: "Logic", ja: "ロジック" },
    "deck-building": { zh: "牌組構築", en: "Deck Building", ja: "デッキ構築" },
    racing: { zh: "賽車", en: "Racing", ja: "レース" },
    "competitive-racing": { zh: "競速", en: "Competitive Racing", ja: "スピードレース" },
    horror: { zh: "恐怖", en: "Horror", ja: "ホラー" },
    "psychological-horror": { zh: "心理恐怖", en: "Psychological Horror", ja: "サイコホラー" },
    relaxing: { zh: "放鬆", en: "Relaxing", ja: "リラックス" },
    "multiple-endings": { zh: "多重結局", en: "Multiple Endings", ja: "マルチエンディング" },
    "sim-management": { zh: "模擬經營", en: "Simulation & Management", ja: "シミュレーション・経営" },
    "turn-based": { zh: "回合制", en: "Turn-Based", ja: "ターン制" },
    building: { zh: "建造", en: "Building", ja: "建築" },
    "seasonal-events": { zh: "季節活動", en: "Seasonal Events", ja: "季節イベント" },
    dueling: { zh: "決鬥", en: "Dueling", ja: "決闘" }
  },
  dlcKind: {
    expansion: { zh: "擴充包", en: "Expansion", ja: "拡張パック" },
    soundtrack: { zh: "原聲帶", en: "Soundtrack", ja: "サウンドトラック" },
    "season-pass": { zh: "季票", en: "Season Pass", ja: "シーズンパス" },
    "art-book": { zh: "美術設定集", en: "Art Book", ja: "設定資料集" },
    "character-pack": { zh: "角色包", en: "Character Pack", ja: "キャラクターパック" }
  }
};
const LEGACY_VOCAB = {};
for (const group of Object.keys(VOCAB)) {
  LEGACY_VOCAB[group] = {};
  for (const [code, names] of Object.entries(VOCAB[group])) LEGACY_VOCAB[group][names.zh] = code;
}
function vocabLabel(group, codeOrLabel) {
  if (!codeOrLabel) return "";
  const code = VOCAB[group][codeOrLabel] ? codeOrLabel : LEGACY_VOCAB[group][codeOrLabel];
  if (!code) return String(codeOrLabel);
  const names = VOCAB[group][code];
  return names[lang] || names.zh || code;
}
function loc(v) {
  if (v == null) return "";
  if (typeof v === "string") return v;
  return v[lang] || v.zh || v.en || v.ja || "";
}
function locLines(v) {
  if (Array.isArray(v)) return v;
  if (v && typeof v === "object") return v[lang] || v.zh || v.en || v.ja || [];
  return [];
}
const publisherById = new Map();
function publisherNameById(id) {
  const p = publisherById.get(id);
  return p ? p.name : "";
}
function saleReasonText(r) {
  if (!r) return "";
  if (typeof r === "string") return r;
  switch (r.type) {
    case "season": return world && world.activeSale ? loc(world.activeSale.name) : "";
    case "launch": return t("saleLaunch");
    case "daily": return t("saleDaily");
    case "weekend": return t("saleWeekend");
    case "publisher": return t("salePublisher", { name: publisherNameById(r.publisherId) });
    default: return "";
  }
}
function publisherSaleName(s) {
  if (s.name && typeof s.name === "string" && !s.publisherId) return s.name;
  return t("salePublisher", { name: publisherNameById(s.publisherId) || s.name || "" });
}
function bundleTitle(b) {
  if (b.title && typeof b.title === "object") return loc(b.title);
  if (typeof b.title === "string" && b.title) return b.title;
  const pub = b.publisherId ? publisherById.get(b.publisherId)
    : (world.publishers || []).find(p => p.name === b.publisherName);
  const plang = (pub && pub.lang) || "en";
  if (b.kind === "series") {
    const base = b.seriesName || b.publisherName || "";
    return plang === "ja" ? base + " シリーズコレクション" : plang === "zh" ? base + " 系列合輯" : base + " Series Collection";
  }
  const base = b.publisherName || (pub && pub.name) || "";
  return plang === "ja" ? base + " コンプリートコレクション" : plang === "zh" ? base + " 完整收藏包" : base + " Complete Collection";
}

function applyStaticI18n() {
  document.documentElement.lang = LANG_HTML[lang];
  document.title = t("docTitle");
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute("content", t("metaDesc"));
  const logo = document.querySelector(".logo");
  if (logo) logo.setAttribute("aria-label", t("logoAria"));
  const nav = document.querySelector(".main-nav");
  if (nav) nav.setAttribute("aria-label", t("mainNavAria"));
  const labels = { store: "navStore", library: "navLibrary", wishlist: "navWishlist", cart: "navCart", stats: "navStats" };
  document.querySelectorAll("[data-nav-label]").forEach(el => {
    el.textContent = t(labels[el.dataset.navLabel]);
  });
  const search = $("#search-input");
  if (search) search.placeholder = t("searchPlaceholder");
  const clock = $("#world-clock");
  if (clock) clock.title = t("clockTitle");
  const loading = $("#loading-text");
  if (loading) loading.textContent = t("loading");
  const footer = $("#footer-promise");
  if (footer) footer.textContent = t("footerPromise");
  const sel = $("#lang-select");
  if (sel) { sel.value = lang; sel.setAttribute("aria-label", t("langAria")); }
}
function setLanguage(next, pushUrl = true) {
  if (!LANGS.includes(next)) return;
  lang = next;
  try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* 靜默 */ }
  syncLangToUrl(pushUrl);
  applyStaticI18n();
  if (world) render();
  if (currentDetailId) openDetail(currentDetailId);
}

let world = null;
let save = loadSave();
let view = "store";           // store | library | wishlist | cart | stats
let genreFilter = "all";
let tagFilter = null;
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
/* 固定匯率顯示換算：底層一律以新台幣整數計算（價格、總額、統計、存檔），
   只在顯示時依介面語言換算。NT$30 = US$1、NT$1 = ¥5，固定不隨市場調整。
   總額由底層總額換算，不加總各行顯示值，避免尾數累積誤差。 */
function money(n) {
  const twd = Math.round(Number(n) || 0);
  if (lang === "en") return "US$ " + (twd / 30).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (lang === "ja") return "¥ " + (twd * 5).toLocaleString("ja-JP");
  return "NT$ " + twd.toLocaleString("en-US");
}
function fmtDateTime(ms) {
  if (!ms) return "";
  try {
    return new Intl.DateTimeFormat(LANG_LOCALE[lang], {
      timeZone: "Asia/Taipei", month: "numeric", day: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: false
    }).format(new Date(ms));
  } catch (e) { return new Date(ms).toLocaleString(); }
}
function fmtDateTimeFull(ms) {
  if (!ms) return "";
  try {
    return new Intl.DateTimeFormat(LANG_LOCALE[lang], {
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
  return { title: bundleTitle(b), price: calc.price, listPrice: calc.listTotal, bundle: b, calc };
}
function priceBlockHtml(basePrice, currentPrice, discountPct) {
  if (currentPrice === 0) {
    return `<div class="price-block"><div class="price-lines no-discount">
      ${basePrice > 0 ? `<div class="list-price">${money(basePrice)}</div>` : ""}
      <div class="current-price free">${t("freeGet")}</div></div></div>`;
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
  return `<svg viewBox="0 0 460 215" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(t("coverAria", { title: game.title }))}">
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
  if (!g.released) return t("comingSoon");
  const pct = g.reviewPct || 0;
  const word = pct >= 95 ? t("review95") : pct >= 85 ? t("review85") : pct >= 75 ? t("review75") : pct >= 65 ? t("review65") : t("reviewLow");
  return t("reviewFormat", { word, pct, count: (g.reviewCount || 0).toLocaleString(LANG_LOCALE[lang]) });
}
function gameCardHtml(g, uid) {
  const owned = isOwned("game", g.id);
  const wished = inWishlist(g.id);
  const carted = inCart("game", g.id);
  let buyBtn;
  if (owned) buyBtn = `<button class="btn" disabled>${t("inLibrary")}</button>`;
  else if (!g.released) buyBtn = `<button class="btn" disabled>${t("releaseOn", { date: esc(g.releaseDate) })}</button>`;
  else if (carted) buyBtn = `<button class="btn btn-ghost on" data-action="goto-cart">${t("inCart")}</button>`;
  else buyBtn = `<button class="btn btn-buy" data-action="add-cart" data-type="game" data-id="${g.id}">${t("addCart")}</button>`;
  return `<article class="game-card">
    <button class="cover" data-action="detail" data-id="${g.id}" aria-label="${esc(t("viewAria", { title: g.title }))}">
      ${coverSvg(g, uid)}
      ${owned ? `<span class="owned-flag">${t("owned")}</span>` : ""}
      ${!g.released ? `<span class="release-flag">${esc(g.releaseDate)}</span>` : ""}
    </button>
    <div class="card-body">
      <button class="card-title" data-action="detail" data-id="${g.id}">${esc(g.title)}</button>
      <div class="card-meta">${esc(vocabLabel("genre", g.genre || g.genreLabel))} · ${reviewLabel(g)}${g.saleReason ? " · " + esc(saleReasonText(g.saleReason)) : ""}</div>
      <p class="card-desc">${esc(loc(g.description))}</p>
      <div class="card-foot">
        ${g.released ? priceBlockHtml(g.basePrice, g.currentPrice, g.discountPct)
                     : `<span class="muted">${t("listPrice", { price: money(g.basePrice) })}</span>`}
        <div class="card-actions">
          <button class="btn btn-ghost ${wished ? "on" : ""}" data-action="toggle-wish" data-id="${g.id}"
            title="${wished ? t("wishRemoveTitle") : t("wishAddTitle")}">${wished ? "♥" : "♡"}</button>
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
    return `<span class="${owned ? "owned-name" : ""}">${esc(g.title)}${owned ? t("ownedSuffix") : g.released ? "" : t("unreleasedSuffix")}</span>`;
  }).join(t("listSep"));
  const kindLabel = b.kind === "publisher" ? t("bundlePublisher") : b.kind === "series" ? t("bundleSeries") : t("bundleGenre");
  let btn;
  if (calc.unowned.length === 0) btn = `<button class="btn" disabled>${t("allOwned")}</button>`;
  else if (carted) btn = `<button class="btn btn-ghost on" data-action="goto-cart">${t("inCart")}</button>`;
  else btn = `<button class="btn btn-buy" data-action="add-cart" data-type="bundle" data-id="${b.id}">${t("addCart")}</button>`;
  const pct = calc.listTotal > 0 ? Math.round((1 - calc.price / calc.listTotal) * 100) : 0;
  return `<article class="bundle-card">
    <div class="bundle-kind">${kindLabel}${b.publisherName ? " · " + esc(b.publisherName) : ""}</div>
    <h3>${esc(bundleTitle(b))}</h3>
    ${b.boosted ? `<span class="boost-flag">${t("bundleBoost")}</span>` : ""}
    <p class="bundle-games">${t("bundleIncludes", { count: calc.games.length, names })}</p>
    <p class="muted" style="margin:0">${t("bundleExtra", { pct: b.extraPct, count: calc.unowned.length })}</p>
    <div class="card-foot">
      ${calc.unowned.length ? priceBlockHtml(calc.listTotal, calc.price, pct) : `<span class="muted">—</span>`}
      ${btn}
    </div>
  </article>`;
}
function sectionHtml(title, sub, inner, id) {
  return `<section class="section"${id ? ` id="${id}"` : ""}><div class="section-head"><h2>${esc(title)}</h2>
    ${sub ? `<span class="sub">${esc(sub)}</span>` : ""}</div>${inner}</section>`;
}

/* ---------------- 商店首頁 ---------------- */
function matchesQuery(g) {
  if (!query) return true;
  const q = query.toLowerCase();
  return g.title.toLowerCase().includes(q)
    || (g.publisherName || "").toLowerCase().includes(q)
    || loc(g.description).toLowerCase().includes(q)
    || (g.tags || []).some(tag => vocabLabel("tag", tag).toLowerCase().includes(q))
    || vocabLabel("genre", g.genre || g.genreLabel).toLowerCase().includes(q);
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
      <h1>${sale ? esc(loc(sale.name)) : t("storeName")}</h1>
      <p>${sale ? t("saleBanner", { ends: esc(sale.endsOn), days: sale.daysLeft })
                : t("noSaleBanner")}</p>
      ${world.nextSale ? `<p class="next-sale">${t("nextSale", { name: esc(loc(world.nextSale.name)), date: esc(world.nextSale.startsOn) })}</p>` : ""}
      ${world.publisherSales && world.publisherSales.length ? `<div class="publisher-sales">${
        world.publisherSales.map(s => `<span class="chip">${esc(publisherSaleName(s))}${s.endsOn ? " · " + t("saleUntil", { date: esc(s.endsOn) }) : ""}</span>`).join("")
      }</div>` : ""}
    </div>`;

    const deals = games.filter(g => g.released && g.discountPct > 0)
      .sort((a, b) => b.discountPct - a.discountPct || b.chartScore - a.chartScore).slice(0, 8);
    if (deals.length) html += sectionHtml(t("secDeals"), t("secDealsSub"),
      `<div class="card-grid">${deals.map(g => gameCardHtml(g, "deal")).join("")}</div>`);

    const fresh = games.filter(g => g.released)
      .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate)).slice(0, 8);
    if (fresh.length) html += sectionHtml(t("secFresh"), t("secFreshSub"),
      `<div class="card-grid">${fresh.map(g => gameCardHtml(g, "new")).join("")}</div>`);

    const chart = games.filter(g => g.released)
      .sort((a, b) => b.chartScore - a.chartScore).slice(0, 10);
    if (chart.length) html += sectionHtml(t("secChart"), t("secChartSub"),
      `<div class="chart">${chart.map((g, i) => `<div class="chart-row">
        <div class="chart-rank">${i + 1}</div>
        <button class="chart-cover" data-action="detail" data-id="${g.id}">${coverSvg(g, "chart")}</button>
        <div class="chart-main">
          <button class="chart-title" data-action="detail" data-id="${g.id}">${esc(g.title)}</button>
          <div class="card-meta">${esc(vocabLabel("genre", g.genre || g.genreLabel))} · ${reviewLabel(g)}${isOwned("game", g.id) ? t("ownedInline") : ""}</div>
        </div>
        ${priceBlockHtml(g.basePrice, g.currentPrice, g.discountPct)}
      </div>`).join("")}</div>`);

    const bundles = world.bundles.slice()
      .sort((a, b) => (b.boosted - a.boosted) || b.extraPct - a.extraPct).slice(0, 6);
    if (bundles.length) html += sectionHtml(t("secBundles"), t("secBundlesSub"),
      `<div class="card-grid">${bundles.map(bundleCardHtml).join("")}</div>`);

    const upcoming = games.filter(g => !g.released)
      .sort((a, b) => a.releaseDate.localeCompare(b.releaseDate)).slice(0, 8);
    if (upcoming.length) html += sectionHtml(t("secUpcoming"), t("secUpcomingSub"),
      `<div class="card-grid">${upcoming.map(g => gameCardHtml(g, "soon")).join("")}</div>`);
  }

  const genres = [...new Map(games.map(g => [g.genre, vocabLabel("genre", g.genre || g.genreLabel)])).entries()];
  let browse = games.filter(matchesQuery);
  if (genreFilter !== "all") browse = browse.filter(g => g.genre === genreFilter);
  if (tagFilter) browse = browse.filter(g => (g.tags || []).includes(tagFilter));
  browse = sortGames(browse);
  const controls = `<div class="browse-controls">
    <button class="genre-btn ${genreFilter === "all" ? "active" : ""}" data-action="genre" data-genre="all">${t("genreAll")}</button>
    ${genres.map(([id, label]) => `<button class="genre-btn ${genreFilter === id ? "active" : ""}"
      data-action="genre" data-genre="${esc(id)}">${esc(label)}</button>`).join("")}
    ${tagFilter ? `<button class="genre-btn active" data-action="clear-tag" title="${t("clearTag")}">${t("tagFilter", { tag: esc(vocabLabel("tag", tagFilter)) })} ✕</button>` : ""}
    <select class="sort-select" id="sort-select" aria-label="${t("sortAria")}">
      ${[["chart", t("sortChart")], ["discount", t("sortDiscount")], ["price-asc", t("sortPriceAsc")],
         ["price-desc", t("sortPriceDesc")], ["release", t("sortRelease")], ["title", t("sortTitle")]]
        .map(([v, label]) => `<option value="${v}" ${sortMode === v ? "selected" : ""}>${label}</option>`).join("")}
    </select>
  </div>`;
  html += sectionHtml(query ? t("searchResults", { query }) : t("browseAll"),
    t("browseSub", { count: browse.length }),
    controls + (browse.length
      ? `<div class="card-grid">${browse.map(g => gameCardHtml(g, "all")).join("")}</div>`
      : `<div class="empty">${t("browseEmpty")}</div>`), "browse-all");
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
  if (owned) buyBtn = `<button class="btn btn-big" disabled>${t("inLibrary")}</button>`;
  else if (!g.released) buyBtn = `<button class="btn btn-big" disabled>${t("releaseOn", { date: esc(g.releaseDate) })}</button>`;
  else if (carted) buyBtn = `<button class="btn btn-big btn-ghost on" data-action="goto-cart">${t("inCart")}</button>`;
  else buyBtn = `<button class="btn btn-big btn-buy" data-action="add-cart" data-type="game" data-id="${g.id}">${t("addCart")}</button>`;

  const dlcHtml = dlcs.length ? `<h3>${t("detailDlcTitle")}</h3><p class="muted">${t("detailDlcNote")}</p>` + dlcs.map(d => {
    const dOwned = isOwned("dlc", d.id);
    const dCarted = inCart("dlc", d.id);
    let btn;
    if (dOwned) btn = `<button class="btn" disabled>${t("owned")}</button>`;
    else if (!d.released) btn = `<button class="btn" disabled>${esc(d.releaseDate)}</button>`;
    else if (dCarted) btn = `<button class="btn btn-ghost on" data-action="goto-cart">${t("inCart")}</button>`;
    else btn = `<button class="btn btn-buy" data-action="add-cart" data-type="dlc" data-id="${d.id}">${t("addCart")}</button>`;
    return `<div class="dlc-row"><div>
      <div style="color:#fff">${esc(d.title)}</div>
      <div class="muted">${esc(vocabLabel("dlcKind", d.kind))} · ${d.released ? t("dlcReleased") : t("releaseOn", { date: esc(d.releaseDate) })}${d.saleReason ? " · " + esc(saleReasonText(d.saleReason)) : ""}</div>
    </div><div style="display:flex;gap:10px;align-items:center">
      ${d.released ? priceBlockHtml(d.basePrice, d.currentPrice, d.discountPct) : ""}
      ${btn}</div></div>`;
  }).join("") : "";

  const bundleHtml = bundles.length ? `<h3>${t("bundlesContaining")}</h3>
    <div class="card-grid">${bundles.map(bundleCardHtml).join("")}</div>` : "";

  openModal(`<div class="modal-cover">${coverSvg(g, "detail")}</div>
  <div class="modal-body">
    <div class="modal-head"><h2 style="font-size:26px">${esc(g.title)}</h2>
      <button class="close-btn" data-action="close-modal" aria-label="${t("closeAria")}">✕</button></div>
    <div class="card-meta">${esc(vocabLabel("genre", g.genre || g.genreLabel))} · ${reviewLabel(g)}</div>
    <p style="margin:0">${esc(loc(g.description))}</p>
    <p class="muted" style="margin:0">${t("detailDust")}</p>
    <div class="muted">${t("detailMeta", { publisher: esc(g.publisherName), date: esc(g.releaseDate) })}${g.sequelOf ? t("sequelSuffix") : ""}</div>
    <div class="tag-row">${(g.tags || []).map(tag => `<button class="tag tag-btn" data-action="tag" data-tag="${esc(tag)}">${esc(vocabLabel("tag", tag))}</button>`).join("")}</div>
    <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
      ${g.released ? priceBlockHtml(g.basePrice, g.currentPrice, g.discountPct)
                   : `<span class="muted">${t("listPrice", { price: money(g.basePrice) })}</span>`}
      ${g.saleReason ? `<span class="muted">${esc(saleReasonText(g.saleReason))}</span>` : ""}
      <span style="flex:1"></span>
      <button class="btn btn-ghost ${wished ? "on" : ""}" data-action="toggle-wish" data-id="${g.id}">
        ${wished ? t("wishIn") : t("wishAdd")}</button>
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
  let html = `<h1 class="page-title">${t("wishTitle")}</h1>
    <p class="page-sub">${t("wishSub", { count: items.length })}</p>`;
  if (!items.length) return html + `<div class="empty">${t("wishEmpty")}</div>`;
  html += `<div class="list-rows">` + items.map(({ w, g }) => {
    const owned = isOwned("game", g.id);
    const dropped = g.released && g.currentPrice < w.priceSeen;
    const carted = inCart("game", g.id);
    let btn;
    if (owned) btn = `<button class="btn" disabled>${t("owned")}</button>`;
    else if (!g.released) btn = `<button class="btn" disabled>${t("releaseOn", { date: esc(g.releaseDate) })}</button>`;
    else if (carted) btn = `<button class="btn btn-ghost on" data-action="goto-cart">${t("inCart")}</button>`;
    else btn = `<button class="btn btn-buy" data-action="add-cart" data-type="game" data-id="${g.id}">${t("addCart")}</button>`;
    return `<div class="list-row">
      <button class="list-cover" data-action="detail" data-id="${g.id}">${coverSvg(g, "wish")}</button>
      <div class="list-main">
        <button class="list-title" data-action="detail" data-id="${g.id}">${esc(g.title)}</button>
        <div class="card-meta">${esc(vocabLabel("genre", g.genre || g.genreLabel))} · ${reviewLabel(g)} · ${t("publisherLabel", { name: esc(g.publisherName) })}</div>
        <p class="card-desc">${esc(loc(g.description))}</p>
        ${dropped ? `<div class="drop-note">${t("priceDrop", { seen: money(w.priceSeen), now: money(g.currentPrice) })}</div>`
                  : `<div class="muted">${t("priceSeen", { price: money(w.priceSeen) })}</div>`}
      </div>
      <div class="list-side">
        ${g.released ? priceBlockHtml(g.basePrice, g.currentPrice, g.discountPct)
                     : `<span class="muted">${t("listPrice", { price: money(g.basePrice) })}</span>`}
        <div style="display:flex;gap:6px">${btn}
          <button class="btn btn-danger" data-action="toggle-wish" data-id="${g.id}">${t("remove")}</button></div>
      </div>
    </div>`;
  }).join("") + `</div>`;
  return html;
}

/* ---------------- 購物車 ---------------- */
function cartHtml() {
  let html = `<h1 class="page-title">${t("cartTitle")}</h1>
    <p class="page-sub">${t("cartSub")}</p>`;
  const rows = save.cart.map(item => ({ item, info: cartItemInfo(item) })).filter(x => x.info);
  if (!rows.length) return html + `<div class="empty">${t("cartEmpty")}</div>`;
  let total = 0, listTotal = 0;
  html += `<div class="list-rows">` + rows.map(({ item, info }) => {
    total += info.price; listTotal += info.listPrice;
    const g = item.type === "game" ? info.game
      : item.type === "dlc" ? gameById.get(info.dlc.gameId)
      : gameById.get(info.bundle.gameIds.find(id => gameById.has(id)));
    const sub = item.type === "game" ? `${esc(vocabLabel("genre", info.game.genre || info.game.genreLabel))} · ${esc(info.game.publisherName)}`
      : item.type === "dlc" ? `DLC · ${esc(vocabLabel("dlcKind", info.dlc.kind))}`
      : t("cartBundleSub", { count: info.calc.unowned.length, pct: info.bundle.extraPct });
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
        <button class="btn btn-danger" data-action="remove-cart" data-type="${item.type}" data-id="${item.id}">${t("remove")}</button>
      </div>
    </div>`;
  }).join("") + `</div>`;
  const savedAmt = listTotal - total;
  html += `<div class="cart-summary">
    <div class="row"><span>${t("listTotal")}</span><span>${money(listTotal)}</span></div>
    ${savedAmt > 0 ? `<div class="row saved-note"><span>${t("saleSaved")}</span><span>-${money(savedAmt)}</span></div>` : ""}
    <div class="row total"><span>${t("total")}</span><span>${total === 0 ? t("free") : money(total)}</span></div>
    <div style="display:flex;justify-content:flex-end;margin-top:6px">
      <button class="btn btn-buy btn-big" data-action="checkout">${t("checkout")}</button>
    </div>
    <div class="muted">${t("checkoutNote")}</div>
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
  if (!receipt.length) { toast(t("cartNothingToast"), "bad"); render(); return; }
  const totalPaid = receipt.reduce((s, p) => s + p.pricePaid, 0);
  const totalList = receipt.reduce((s, p) => s + p.listPrice, 0);
  openModal(`<div class="modal-body">
    <div class="modal-head"><h2>${t("receiptTitle")}</h2>
      <button class="close-btn" data-action="close-modal" aria-label="${t("closeAria")}">✕</button></div>
    <p class="muted" style="margin:0">${t("receiptMeta", { time: fmtDateTimeFull(now) })}</p>
    <div>${receipt.map(p => `<div class="receipt-row">
      <span>${esc(p.title)}${p.viaBundle ? `<span class="muted">${t("viaBundleParen", { name: esc(p.viaBundle) })}</span>` : ""}</span>
      <span>${p.pricePaid === 0 ? t("free") : money(p.pricePaid)}</span></div>`).join("")}
    </div>
    <div class="receipt-row" style="font-weight:700;color:#fff;border-bottom:0">
      <span>${totalList > totalPaid ? t("totalWithSaved", { saved: t("receiptSaved", { amount: money(totalList - totalPaid) }) }) : t("total")}</span>
      <span>${totalPaid === 0 ? t("free") : money(totalPaid)}</span></div>
    <div style="display:flex;gap:10px;justify-content:flex-end">
      <button class="btn btn-ghost" data-action="goto-library">${t("gotoLibrary")}</button>
      <button class="btn btn-buy" data-action="close-modal">${t("keepShopping")}</button>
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
  return h > 0 ? t("countdownHM", { h, m }) : t("countdownM", { m });
}
function libraryHtml() {
  const owned = save.purchases.filter(p => !p.refunded);
  const games = owned.filter(p => p.itemType === "game");
  const dlcs = owned.filter(p => p.itemType === "dlc");
  let html = `<h1 class="page-title">${t("libraryTitle")}</h1>
    <p class="page-sub">${t("librarySub", { games: games.length, dlcs: dlcs.length })}</p>`;
  if (!owned.length) return html + `<div class="empty">${t("libraryEmpty")}</div>`;
  const rowHtml = p => {
    const g = gameById.get(p.gameId);
    const cd = refundCountdown(p);
    return `<div class="list-row">
      ${g ? `<button class="list-cover" data-action="detail" data-id="${g.id}">${coverSvg(g, "lib")}</button>`
          : `<div class="list-cover"></div>`}
      <div class="list-main">
        <div class="list-title" style="cursor:default">${esc(p.title)}</div>
        <div class="card-meta">${p.itemType === "dlc" ? "DLC · " : ""}${t("purchasedAt", { time: fmtDateTimeFull(p.purchasedAtMs) })}
          · ${p.pricePaid === 0 ? t("freeGet") : money(p.pricePaid)}${p.viaBundle ? " · " + t("viaBundle", { name: esc(p.viaBundle) }) : ""}</div>
        ${cd ? `<div class="muted">${t("refundLeft", { cd })}</div>` : `<div class="muted">${t("refundExpired")}</div>`}
      </div>
      <div class="list-side">
        ${cd ? `<button class="btn btn-danger" data-action="refund" data-purchase="${p.id}">${t("refund")}</button>`
             : `<span class="muted">${t("collected")}</span>`}
        <button class="btn btn-ghost" data-action="play">${t("play")}</button>
      </div>
    </div>`;
  };
  const sorted = owned.slice().sort((a, b) => b.purchasedAtMs - a.purchasedAtMs);
  html += `<div class="list-rows">${sorted.map(rowHtml).join("")}</div>`;
  return html;
}

/* ---------------- 統計 ---------------- */
const ACHIEVEMENTS = [
  { nameKey: "ach1Name", descKey: "ach1Desc", test: s => s.purchaseCount >= 1  },
  { nameKey: "ach2Name", descKey: "ach2Desc", test: s => s.ownedGames >= 10  },
  { nameKey: "ach3Name", descKey: "ach3Desc", test: s => s.ownedGames >= 25  },
  { nameKey: "ach4Name", descKey: "ach4Desc", test: s => s.ownedGames >= 50  },
  { nameKey: "ach5Name", descKey: "ach5Desc", test: s => s.totalSpent >= 10000  },
  { nameKey: "ach6Name", descKey: "ach6Desc", test: s => s.biggestDiscountPct >= 75  },
  { nameKey: "ach7Name", descKey: "ach7Desc", test: s => s.bundleCount >= 1  },
  { nameKey: "ach8Name", descKey: "ach8Desc", test: s => s.ownedDlcs >= 5  },
  { nameKey: "ach9Name", descKey: "ach9Desc", test: s => s.wishlistCount >= 10  },
  { nameKey: "ach10Name", descKey: "ach10Desc", test: s => s.refundCount >= 1  },
  { nameKey: "ach11Name", descKey: "ach11Desc", test: s => s.freeCount >= 1  },
  { nameKey: "ach12Name", descKey: "ach12Desc", test: s => s.totalSaved >= 10000  }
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
    const gcode = g.genre || g.genreLabel;
    const ge = byGenre.get(gcode) || { label: vocabLabel("genre", gcode), count: 0, spent: 0 };
    ge.count++; ge.spent += p.pricePaid; byGenre.set(gcode, ge);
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
  if (!rows.length) return `<div class="empty">${t("noRecords")}</div>`;
  const max = Math.max(...rows.map(r => r.spent), 1);
  return rows.map(r => `<div class="bar-row">
    <span class="bar-label" title="${esc(r.label)}">${esc(r.label)}</span>
    <div class="bar-track"><div class="bar-fill" style="width:${Math.round(r.spent / max * 100)}%"></div></div>
    <span class="bar-value">${t("itemsCount", { count: r.count })} · ${money(r.spent)}</span></div>`).join("");
}
function statsHtml() {
  const s = computeStats();
  const boxes = [
    [money(s.totalSpent), t("statSpent")], [money(s.totalSaved), t("statSaved")],
    [s.ownedGames, t("statOwnedGames")], [s.ownedDlcs, t("statOwnedDlcs")],
    [s.purchaseCount, t("statPurchases")], [s.refundCount, t("statRefunds")],
    [s.avgDiscountPct + "%", t("statAvgDiscount")], [s.biggestDiscountPct + "%", t("statMaxDiscount")],
    [t("playtimeValue"), t("statPlaytime")], ["100%", t("statUnplayed")]
  ];
  let html = `<h1 class="page-title">${t("statsTitle")}</h1>
    <p class="page-sub">${t("statsSub")}</p>
    <div class="stat-grid">${boxes.map(([num, label]) =>
      `<div class="stat-box"><div class="num">${num}</div><div class="label">${label}</div></div>`).join("")}</div>`;
  html += sectionHtml(t("byGenre"), t("byGenreSub"), barRowsHtml(s.byGenre));
  html += sectionHtml(t("byPublisher"), t("byPublisherSub"), barRowsHtml(s.byPublisher.slice(0, 10)));
  html += sectionHtml(t("achievements"), t("achUnlocked", { done: ACHIEVEMENTS.filter(a => a.test(s)).length, total: ACHIEVEMENTS.length }),
    `<div class="ach-grid">${ACHIEVEMENTS.map(a => {
      const un = a.test(s);
      return `<div class="ach ${un ? "unlocked" : ""}">
        <div class="ach-name">${un ? "★" : "☆"} ${esc(t(a.nameKey))}</div>
        <div class="ach-desc">${esc(t(a.descKey, { amount: money(10000) }))}</div></div>`;
    }).join("")}</div>`);
  const records = save.purchases.slice().sort((a, b) => b.purchasedAtMs - a.purchasedAtMs);
  html += sectionHtml(t("records"), t("recordsSub", { count: records.length }),
    records.length ? `<div class="table-wrap"><table class="record-table">
      <thead><tr><th>${t("thItem")}</th><th>${t("thDate")}</th><th>${t("thList")}</th><th>${t("thPaid")}</th><th>${t("thDiscount")}</th><th>${t("thStatus")}</th></tr></thead>
      <tbody>${records.map(p => `<tr>
        <td>${esc(p.title)}${p.viaBundle ? `<div class="muted">${esc(p.viaBundle)}</div>` : ""}</td>
        <td>${fmtDateTimeFull(p.purchasedAtMs)}</td>
        <td>${money(p.listPrice)}</td>
        <td>${p.pricePaid === 0 ? t("free") : money(p.pricePaid)}</td>
        <td>${p.discountPct ? "-" + p.discountPct + "%" : "—"}</td>
        <td>${p.refunded ? t("refunded") : t("collected")}</td></tr>`).join("")}</tbody></table></div>`
    : `<div class="empty">${t("noRecords")}</div>`);
  html += `<section class="section"><div class="section-head"><h2>${t("dangerZone")}</h2></div>
    <p class="muted">${t("resetNote")}</p>
    <button class="btn btn-danger" data-action="reset">${t("resetGame")}</button></section>`;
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
    `${t("clockWorld", { date: esc(world.worldDate) })}<br>${t("clockNext", { time: fmtDateTime(world.nextUpdateAtMs) })}`;
  $("#footer-world").textContent =
    t("footerWorld", { date: world.worldDate, cache: usingCache ? t("cacheSuffix") : "" });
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
  if (inCart(type, id)) { toast(t("toastInCart")); return; }
  if (type !== "bundle" && isOwned(type, id)) { toast(t("toastOwned"), "bad"); return; }
  const info = cartItemInfo({ type, id });
  if (!info) { toast(t("toastNotFound"), "bad"); return; }
  if (type === "game" && !info.game.released) { toast(t("toastUnreleased"), "bad"); return; }
  if (type === "dlc" && !info.dlc.released) { toast(t("toastDlcUnreleased"), "bad"); return; }
  if (type === "bundle" && !info.calc.unowned.length) { toast(t("toastBundleOwned"), "bad"); return; }
  save.cart.push({ type, id });
  persist();
  toast(t("toastAddedCart", { title: info.title }), "good");
  render();
  if (currentDetailId) openDetail(currentDetailId);
}
function toggleWish(id) {
  const g = gameById.get(id);
  if (!g) return;
  if (inWishlist(id)) {
    save.wishlist = save.wishlist.filter(w => w.id !== id);
    toast(t("toastWishRemoved", { title: g.title }));
  } else {
    save.wishlist.push({ id, priceSeen: g.currentPrice });
    toast(t("toastWishAdded", { title: g.title }), "good");
  }
  persist();
  render();
  if (currentDetailId) openDetail(currentDetailId);
}
function refund(purchaseId) {
  const p = save.purchases.find(x => x.id === purchaseId);
  if (!p || p.refunded) return;
  if (Date.now() > p.refundDeadlineMs) { toast(t("toastRefundExpired"), "bad"); render(); return; }
  p.refunded = true;
  persist();
  toast(t("toastRefunded", { amount: p.pricePaid === 0 ? t("free") : money(p.pricePaid), title: p.title }), "good");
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
    case "play": toast(t("playToast")); break;
    case "genre": genreFilter = el.dataset.genre; render(); break;
    case "tag":
      tagFilter = el.dataset.tag; genreFilter = "all"; query = "";
      { const si = $("#search-input"); if (si) si.value = ""; }
      closeModal(); setView("store");
      requestAnimationFrame(() => {
        const el = document.getElementById("browse-all");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      break;
    case "clear-tag": tagFilter = null; render(); break;
    case "close-modal": case "backdrop": closeModal(); break;
    case "retry-load": loadWorld(); break;
    case "reset":
      if (window.confirm(t("resetConfirm"))) {
        const keepDate = save.lastSeenWorldDate;
        save = emptySave();
        save.lastSeenWorldDate = keepDate;
        save.seenUpdateReportFor = world ? world.worldDate : null;
        persist(); closeModal(); toast(t("resetDone"), "good"); render();
      }
      break;
  }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeModal();
});
$("#lang-select").addEventListener("change", e => setLanguage(e.target.value));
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
      if (report.title) lines.push(`<p style="color:#fff;font-weight:700">${esc(loc(report.title))}</p>`);
      const list = locLines(report.lines || report.items || report.events || []);
      if (Array.isArray(list) && list.length) {
        lines.push(`<ul>${list.map(x => `<li>${esc(typeof x === "string" ? x : (x.text || x.title || JSON.stringify(x)))}</li>`).join("")}</ul>`);
      }
      if (report.text) lines.push(`<p>${esc(report.text)}</p>`);
      reportHtml = lines.join("") || `<p>${esc(JSON.stringify(report))}</p>`;
    }
  }
  const eventsHtml = Array.isArray(world.events) && world.events.length
    ? `<ul>${world.events.map(x => `<li>${esc(typeof x === "string" || (x && (x.zh || x.en || x.ja)) ? loc(x) : (x.text || x.title || ""))}</li>`).join("")}</ul>` : "";
  const dropsHtml = drops.length ? `<h3>${t("reportDrops")}</h3>
    ${drops.map(({ w, g }) => `<div class="receipt-row"><span>${esc(g.title)}</span>
      <span class="drop-note">${money(w.priceSeen)} → ${money(g.currentPrice)}</span></div>`).join("")}` : "";
  openModal(`<div class="modal-body">
    <div class="modal-head"><h2>${t("reportTitle", { date: esc(world.worldDate) })}</h2>
      <button class="close-btn" data-action="close-modal" aria-label="${t("closeAria")}">✕</button></div>
    ${reportHtml}${eventsHtml}${dropsHtml}
    <div style="display:flex;justify-content:flex-end">
      <button class="btn btn-buy" data-action="close-modal">${t("startHoarding")}</button></div>
  </div>`);
}

/* ---------------- 載入世界 ---------------- */
function applyWorld(data, fromCache) {
  world = data;
  usingCache = !!fromCache;
  gameById.clear(); dlcById.clear(); bundleById.clear(); publisherById.clear();
  (world.publishers || []).forEach(p => publisherById.set(p.id, p));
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
  $("#app").innerHTML = `<div class="loading"><div class="loading-mark">V</div><p>${t("loading")}</p></div>`;
  try {
    const res = await fetch(`data/world.json?v=${Date.now()}`, { cache: "no-cache" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (!data || !Array.isArray(data.games)) throw new Error(t("worldFormatError"));
    try { localStorage.setItem(WORLD_CACHE_KEY, JSON.stringify(data)); } catch (e) { /* 快取失敗不影響遊玩 */ }
    applyWorld(data, false);
  } catch (err) {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(WORLD_CACHE_KEY)); } catch (e) { cached = null; }
    if (cached && Array.isArray(cached.games)) {
      applyWorld(cached, true);
      toast(t("cacheToast"), "bad");
    } else {
      $("#app").innerHTML = `<div class="error-box">
        <h2>${t("loadErrorTitle")}</h2>
        <p class="muted">${t("loadErrorBody", { msg: esc(err.message) })}</p>
        <button class="btn btn-buy btn-big" data-action="retry-load">${t("retry")}</button></div>`;
    }
  }
}
applyStaticI18n();
loadWorld();
