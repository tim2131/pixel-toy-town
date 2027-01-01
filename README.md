# 8 Bit 玩具 8 BIT TOYS

> 走進每一棟樓，就是一個玩具世界。

8-bit 遊戲畫面風格的玩具電商。首頁是一張可以操控人偶走動的像素小鎮地圖，每棟建築是一個「主題館」，進去後是完全不同風格的場景與商品；每館都有可以線上抽的一番賞。
這是作品集示範網站，**全部角色、怪獸、商品、店家都是原創虛構**，付款是模擬付款，不會收任何真的卡號。

## 示範帳號

每位訪客進站會拿到一份獨立的示範資料（沙盒），隨便操作都不會影響別人，30 天後會自動換一份新的。密碼都是 `Demo1234!`，登入頁可以直接點選帳號。

| 帳號 | 角色 | 可以做的事 |
| --- | --- | --- |
| member@example.com（林小樂） | 會員 | 購物車與結帳、抽一番賞、賞品櫃申請出貨、收藏、到貨通知、評價、集章 |
| admin@example.com（陳店長） | 管理者 | 營運總覽、商品與庫存、商品類型、訂單出貨、一番賞賞池、優惠碼、會員、消息、評價審核、客服信箱 |

## 功能

**前台**
- 像素小鎮地圖：用方向鍵、WASD 或點擊地圖操控人偶，走到建築門口就進館；手機平板像掌上遊戲機，左手方向鍵（按著滑動就能轉向）、右手按鈕，長按不會跳出瀏覽器的複製選單；鏡頭跟著人偶移動，有日夜兩種模式；站在車子或腳踏車旁按 F（手機平板按畫面上的按鈕）可以把車開走，汽車只能開在馬路上，被拉下車的駕駛會氣得跳腳再走掉；停好的車和腳踏車會留在原地，進館再出來都還在；不想玩地圖可以按「直接進館」，到獨立的一頁看四館入口、一番賞與特價
- 四個主題館，各自一種畫風與開場動畫：怪獸館（戰後廢墟、新聞片質感，巨尾掃過玩具舖；寫實算圖的荒頸獸噴火前背棘會逐節加熱發光）、機甲館（第七格納庫：頂燈逐排亮起、感測器眼上線，接著出庫、走兩步、舉砲開火）、太空館（軌道站發射艙：太陽從行星邊緣升起）、扭蛋館（糖果扭蛋屋：霓虹招牌亮起、大扭蛋機跑馬燈）
- 機甲、太空、扭蛋三館的頁首與開場是 Blender 在同一個場景、同一組燈光下算出的幾張實景圖（全暗、第一道光、全亮、主體燈光小圖），網頁端只用 CSS 的透明度與縮放交疊播放，交給瀏覽器的合成執行緒，不用 mix-blend-mode，手機也不掉格
- 商品：規格選項、庫存、特價倒數、館別專屬規格表、評價（買過才能寫）、到貨通知、收藏
- 一番賞：即時配率表、抽 1／3／5／10 抽、各館專屬開獎動畫、賞品櫃與合併出貨
- 購物車（未登入先存在瀏覽器，登入後自動合併）→ 結帳 → 模擬付款；優惠碼
- 會員中心：訂單、賞品櫃、集章冊（逛完四館送優惠碼）、收藏、到貨通知、站內通知、客服留言、個人資料
- 資訊頁：最新消息、發售行事曆、購物說明、常見問題、一番賞規則、關於、聯絡我們、隱私權、服務條款
- 導覽員「皮可」：依目前頁面給建議、幫忙挑商品
- PWA：可加到手機桌面，離線時顯示離線頁

**管理後台**
- 營運總覽（營收、各館占比、熱賣、一番賞進度、庫存偏低）
- 商品（含圖片上傳、規格與庫存）、商品類型（自訂專屬欄位與預設規格）
- 訂單（待出貨 → 已出貨 → 已送達、取消並還原庫存、批次出貨）
- 一番賞（配率、補籤、開抽／結束）、優惠碼、會員（停權）、最新消息（可排程發布）、評價審核、客服信箱（回覆會通知會員）、操作紀錄

## 技術

- **前端**：React 19、React Router 7、Vite 7、TypeScript、SCSS；小鎮地圖與怪獸館場景用 Canvas 2D；機甲、太空、扭蛋三館是 Blender 算好的實景圖，用 CSS 交疊播放
- **後端**：Node.js、Express 5、mysql2；資料庫 MySQL 8／MariaDB／TiDB
- **共用**：`packages/shared` 是前後端共用的驗證規則（zod）、常數與型別，兩邊永遠一致
- **部署**：Vercel（前端靜態檔＋API 函式），也可以用 Docker 單一映像

## 資安

- 登入：JWT 放在 httpOnly、SameSite=Lax Cookie；每次請求回資料庫確認帳號狀態與版本號（停權、改密碼立刻全部登出）；閒置登出；密碼 bcrypt
- 密碼連錯 5 次鎖定 15 分鐘；帳號不存在與密碼錯誤回同樣訊息
- CSRF：雙重提交 Token＋來源網域檢查
- 依 IP 限流（全站、登入、建立沙盒、客服表單；IPv6 以 /56 計算）
- 所有輸入以 zod 驗證；SQL 全部參數化；站內連結只接受站內路徑（擋 `javascript:` 與 `//外站`）
- 圖片上傳依檔案內容判斷格式（只收 JPG／PNG／WebP），回應加 `nosniff`
- 每位訪客的資料以沙盒隔離，JWT 綁定沙盒
- 回應標頭：CSP、frame-ancestors none、HSTS（正式環境）、nosniff；不回傳 `X-Powered-By`
- 客服表單有隱藏欄位擋機器人（機器人會以為送出成功）

## 專案結構

```
apps/web        React 前台＋後台（e2e/ 是 Playwright 測試）
apps/api        Express API（test/ 是 vitest 測試）
packages/shared 前後端共用的驗證規則、常數、型別
api/            Vercel 函式進入點
docs/PLAN.md    企劃
```

## 本機開發

需要 Node.js 20.6+、MySQL 8 或 MariaDB。

```bash
npm install
cp .env.example .env          # 依需要修改 DATABASE_URL
npm run db:setup              # 建立資料表
npm run dev -w @ptt/api       # API  http://localhost:4300
npm run dev -w @ptt/web       # 網站 http://localhost:5174（/api 轉給 :4300）
```

也可以用 Docker：`docker compose -f docker-compose.dev.yml up`（改程式自動更新），或 `docker compose up --build` 試跑正式版映像（http://localhost:4210）。

## 測試

```bash
npm test -w @ptt/api          # API 測試 61 項：前台功能、後台、資安（需要測試資料庫 ptt_test）
npm run test:e2e -w @ptt/web  # Playwright 冒煙測試 24 項（桌機＋手機；需要先啟動開發伺服器）
npm run typecheck             # 型別檢查
```

## 說明

本專案為個人作品集，以 AI 協作開發（Claude）。

### 素材授權

- 怪獸館的荒頸獸：身體改作自〈[Tyrant King - Tyrannosaurus](https://sketchfab.com/3d-models/tyrant-king-tyrannosaurus-6465a297fa784598adc49f6e0042d449)〉by Marcel Schanz、手臂改作自〈[Muscular Lizardman](https://sketchfab.com/3d-models/muscular-lizardman-a4daa89bdf204a9cb04f23b18fa1e0c9)〉by Roch，兩者皆為授權 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。改作內容：改成巨獸體型（加粗軀幹、加長上身、加粗縮短雙腿、腳趾收短）、移植並重新擺放手臂（手指彎成爪、指尖收尖）、加上岩片背棘與頸部刺鱗、白眼、公仔分色塗裝，用自製的關節綁定（IK 走路、尾巴彈簧鏈）做成動畫，在 Blender 重新打光，輸出成 `apps/web/public/kaiju/` 的影格。
- 機甲館的 VX-07 系列商品圖、機甲館頁首與開場的格納庫場景（場景為原創，Blender 算圖）：機體改作自〈[Light Assault Mech](https://sketchfab.com/3d-models/light-assault-mech-d1ca5065b5184646bc7028597d0ce049)〉by Lagst（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)），重新塗裝、修正骨架（硬殼零件改成剛體綁定、拿掉轉檔壞掉的軟管）、加上感測器眼、重新打光。
- 太空館的發射艙、火箭與扭蛋館的扭蛋屋、扭蛋機：原創場景，以 Blender 程序建模與算圖（AI 協作）。
- 商品示意照片（`apps/web/public/photos/`）：32 張來自 Unsplash（Unsplash License）與 Wikimedia Commons（公有領域／CC0／CC BY／CC BY-SA），去背後合成到各館首頁的場景做成宣傳圖；品牌標誌已打霧。逐張的作者、出處與授權在網站的「素材來源」頁（`/credits`，資料在 `apps/web/src/lib/credits.ts`）。商品本身都是虛構的，照片只示意同類商品的外觀。
- 像素中文字型：[Fusion Pixel Font](https://github.com/TakWolf/fusion-pixel-font)（12px Proportional TC），授權 SIL OFL 1.1，授權全文在 `apps/web/src/fonts/FUSION-PIXEL-LICENSE.txt`；已拆成常用字／罕用字兩包。
- 其餘商品、角色、品牌與圖像皆為原創虛構。
