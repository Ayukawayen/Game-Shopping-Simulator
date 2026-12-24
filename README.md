# Vault — Game Shopping Simulator（公開版）

模擬買遊戲的遊戲：只有買，沒有玩。虛構商店 Vault，版面配置參照大型遊戲商店，不使用任何第三方商店的名稱與商標。

## 架構

- **前端**：靜態頁面（`index.html` + `assets/`），由 GitHub Pages 從 `main` 分支根目錄發佈。
- **世界資料**：`data/world.json` 是全域世界快照（世界日期、發行商、遊戲、DLC、包裹、特賣與活動、當日更新報告）。前端開啟時以相對路徑讀取同 repo 的這份資料，不連任何外部 API。
- **世界更新**：每天正午 12:00（Asia/Taipei）由排程處理一次：推進世界日期、發行商上架（偶爾大量上架）、DLC 與續作、特賣開始/結束、價格重算、包裹加碼事件，並把新快照 commit 回 `data/world.json`。玩家不能改變世界時間；平常開啟只讀最近一次正午的快照。
- **玩家資料**：收藏庫、願望清單、購物車、購買紀錄與統計存在玩家自己瀏覽器的 localStorage（key `vault-save-v1`），不進 repo、不上傳。購物車價格永遠是目前世界快照的現價；結帳一鍵完成；購買後兩小時內可退款；金錢無限，不顯示餘額。
- **ID 穩定性**：遊戲/DLC/包裹/發行商 ID 只增不改、不重用，玩家存檔才能跨世界更新對應。
- **快取**：GitHub Pages 有 CDN 快取，前端抓 `data/world.json` 時帶版本參數並以 `no-cache` 讀取；抓取失敗時用 localStorage 裡上一份成功快取。

## 資料格式

`data/world.json`（schemaVersion 1）：

- `worldDate`、`generatedAtMs`、`nextUpdateAtMs`
- `activeSale`、`nextSale`、`publisherSales`
- `publishers[]`：`id`、`name`（原文名）
- `games[]`：`id`、原文名 `title`、簡介 `description`、`tags`、定價 `basePrice`、現價 `currentPrice`、`discountPct`、`saleReason`、發行商 `publisherId`/`publisherName`、`releaseDate`、`released`、封面參數 `hue`/`motif`、評價與熱門度欄位
- `dlcs[]`：`id`、`gameId`、`title`、`kind`、定價/現價、`releaseDate`、`released`
- `bundles[]`：`id`、`title`、`kind`、`gameIds`、`extraPct`、`boosted`（實際價格由前端依玩家未擁有部分計算）
- `events[]`、`updateReport`：當日事件與更新報告（前端顯示一次）

初始快照來自私人版 Vault 空間 2026-12-24 正午的世界狀態，已剔除玩家個人欄位（收藏、購物車、願望清單、購買紀錄）。
