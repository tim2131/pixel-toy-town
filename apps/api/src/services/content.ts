// 示範資料：商品與一番賞（全部為原創虛構的角色與商品）
import { DEFAULT_TYPES, type Art, type Badge, type Hall, type KujiTier, type ProductType } from '@ptt/shared'

export interface SeedProduct {
  hall: Hall; name: string; series: string; price: number; sale?: number; saleDays?: number; featured?: boolean
  stock: number; sold: number; badge: Badge; age: string; size: string; material: string
  summary: string; description: string; stats: Record<string, string | number>; art: Art
  /** 發售日（距今天數，負數＝已發售；沒給就依徽章推算） */
  release?: number
  type?: ProductType
  specs?: Record<string, string | number | boolean>
  /** 購買選項：[名稱, 加價, 庫存]；有選項時商品總庫存＝各選項庫存加總 */
  options?: [string, number, number][]
}

const P = (hall: Hall, rows: Omit<SeedProduct, 'hall'>[]) => rows.map((r) => ({ hall, ...r }))

const RAW_PRODUCTS: SeedProduct[] = [
  ...P('kaiju', [
    { name: '荒頸獸 RUDO 軟膠', series: '店長看板', price: 2480, featured: true, stock: 12, sold: 57, badge: 'new', age: '15+', size: '全長 32 cm・高 21 cm', material: '軟膠（PVC）＋夜光件', release: -6, options: [['標準配色', 0, 8], ['夜光限定色', 400, 4]], specs: { height: 21, joints: '頭、雙手、尾巴', glow: true },
      summary: '本店原創看板怪獸：岩刺項圈、長吻與尾端骨錘，裂縫會夜光', description: '從廢墟大樓後方探出頭的那隻，就是牠。以粗脖巨蜥為靈感重新設計的雙足巨獸：前傾的身體、粗壯的脖子圍著一圈岩刺、長長的吻部，尾巴末端是一顆骨錘。\n\n身上的熔岩裂縫使用夜光軟膠，關燈後會透出橘色微光。頭、雙手、尾巴可轉動。\n\n附贈：瓦礫地台 1 片、號外報紙小卡 1 張。',
      stats: { size: 5, power: 5, rarity: 4 }, art: { kind: 'rudo', seed: 1, palette: ['#4a4038', '#ff7a2f', '#ffd166'] } },
    { name: '荒頸獸 RUDO 1/350 GK 胸像', series: '店長看板', price: 3680, stock: 6, sold: 19, badge: 'limited', age: '15+', size: '高 16 cm（含底座）', material: '樹脂', type: 'gk', release: -20,
      summary: '原型師親手雕刻的樹脂胸像，可選白模或代工塗裝', description: '荒頸獸的胸像 GK，岩刺項圈與脖子上的鱗片紋路都是手工雕刻。白模版需要自行打磨、組裝與上色；代工塗裝版由合作塗裝師完成，約 21 天出貨。\n\n附贈：黑色木紋底座、塗裝參考色票。',
      specs: { scale: '1/350', sculptor: '工作室 SLAB', parts: 14, paint: '白模（未塗裝）', resin: '樹脂（Resin）' },
      options: [['白模（未塗裝）', 0, 4], ['代工塗裝', 1200, 2]],
      stats: { size: 3, power: 5, rarity: 5 }, art: { kind: 'rudo', seed: 2, palette: ['#c9c3b8', '#9a9387', '#eeeae2'] } },
    { name: '荒頸獸手機殼', series: '店長看板', price: 590, stock: 0, sold: 132, badge: 'hot', age: '', size: '依機型', material: 'TPU＋PC', type: 'case', release: -60,
      summary: '背面浮雕印刷荒頸獸剪影，熔岩裂縫是夜光油墨', description: '防摔氣囊四角，背面用 UV 浮雕印刷荒頸獸側面剪影，熔岩裂縫使用夜光油墨，關燈會透出橘光。支援 MagSafe 磁吸。',
      specs: { material: '防摔氣囊殼', magsafe: true, print: 'UV 浮雕＋夜光油墨' }, options: [['iPhone 16', 0, 12], ['iPhone 16 Pro', 0, 9], ['iPhone 16 Pro Max', 50, 3], ['Galaxy S25', 0, 0]],
      stats: { size: 1, power: 1, rarity: 2 }, art: { kind: 'card', seed: 931, palette: ['#2a2420', '#ff7a2f', '#e9c46a'] } },
    { name: '廢墟號外馬克杯', series: '廢墟場景', price: 450, stock: 0, sold: 88, badge: '', age: '', size: '容量 350 ml', material: '陶瓷', type: 'cup', release: -40,
      summary: '杯身印著「巨獸警報」號外版面，像一份舊報紙', description: '仿戰後號外的報紙版面印在杯身，杯底藏了一隻小小的巨獸腳印。陶瓷材質可微波、可用洗碗機。',
      specs: { capacity: 350, material: '陶瓷', microwave: true, dishwasher: true }, options: [['原色', 0, 20], ['夜光色', 80, 6]],
      stats: { size: 1, power: 1, rarity: 1 }, art: { kind: 'plate', seed: 941, palette: ['#e9dfc8', '#3b2d20', '#b23a17'] } },
    { name: '渦潮甲獸 MARU', series: '深海甦醒', price: 1280, featured: true, stock: 18, sold: 142, badge: 'hot', age: '15+', size: '高 23 cm', material: '軟膠（PVC）',
      summary: '殼上長滿珊瑚的深海甲殼巨獸，大鉗子可以開合', description: '在港口外海沉睡百年的甲殼巨獸。背殼上的珊瑚以手工噴漆一顆顆上色，雙鉗與四條步足皆可轉動，放在書桌上就是一座小小的海底廢墟。\n\n附贈：破碎碼頭地台 1 片。',
      stats: { size: 5, power: 4, rarity: 3 }, art: { kind: 'kaiju', seed: 10, palette: ['#2f6f73', '#e0784a', '#f2d6a2'] } },
    { name: '燈籠鰭獸 HOTARU', series: '深海甦醒', price: 980, sale: 790, saleDays: 6, stock: 26, sold: 88, badge: '', age: '15+', size: '高 18 cm', material: '夜光軟膠',
      summary: '頭上的燈籠會在黑暗中發光，關燈後最好看', description: '以夜光材質一體成型，白天吸收光線，夜晚發出淡淡藍綠光。尾鰭關節可調整角度，擺出游動姿勢。',
      stats: { size: 3, power: 2, rarity: 4 }, art: { kind: 'kaiju', seed: 11, palette: ['#1d3557', '#9bf6ff', '#f1fa8c'] } },
    { name: '熔岩犀角獸 GANRO', series: '火山巨獸', price: 1680, stock: 9, sold: 203, badge: 'hot', age: '15+', size: '高 15 cm', material: 'ABS＋PVC',
      summary: '全身 22 處可動，背上的熔岩裂縫用透明件呈現', description: '從火山口爬出的犀角巨獸。背部熔岩裂縫採用透明橘色零件，搭配附贈的 LED 底座會從內部透光。\n\n可動：頭、頸、肩、肘、腕、腰、膝、踝與尾巴，共 22 處。',
      stats: { size: 4, power: 5, rarity: 3 }, art: { kind: 'kaiju', seed: 12, palette: ['#3a2e39', '#ff6b35', '#ffd166'] } },
    { name: '灰燼翼獸 SUSU', series: '火山巨獸', price: 1980, stock: 0, sold: 61, badge: 'limited', age: '15+', size: '翼展 30 cm', material: 'PVC＋金屬骨架',
      summary: '翼膜內含金屬骨架，可以展開成各種飛行姿勢', description: '限量 500 隻，附獨立編號證書。翼膜內藏可彎折的金屬骨架，展開、收合、俯衝都能定型。',
      stats: { size: 4, power: 3, rarity: 5 }, art: { kind: 'kaiju', seed: 13, palette: ['#4a4e69', '#c9ada7', '#ef233c'] } },
    { name: '齒輪甲蟲 BOLT', series: '鋼鐵外殼', price: 2280, stock: 12, sold: 47, badge: '', age: '15+', size: '長 12 cm', material: '鋅合金＋ABS',
      summary: '合金外殼沉甸甸，背殼打開可以看到齒輪內臟', description: '外殼以鋅合金壓鑄，重量約 380 公克。背殼可以掀開，露出以齒輪與管線構成的機械內臟，六隻腳各有 2 處關節。',
      stats: { size: 2, power: 3, rarity: 4 }, art: { kind: 'beetle', seed: 53, palette: ['#5c677d', '#b08968', '#e9c46a'] } },
    { name: '鐵橋爬行獸 RAIL', series: '鋼鐵外殼', price: 1580, sale: 1260, saleDays: 3, stock: 15, sold: 34, badge: 'new', age: '12+', size: '長 28 cm', material: 'PVC',
      summary: '身體是一節節鐵橋，可以和場景組接成一整條街', description: '以廢棄鐵橋為靈感的長身巨獸，身體分為 7 節，節與節之間可以扭轉。尾端接頭與「崩落大樓場景組」相容。',
      stats: { size: 5, power: 4, rarity: 2 }, art: { kind: 'kaiju', seed: 14, palette: ['#6d6875', '#b5838d', '#ffcdb2'] } },
    { name: '崩落大樓場景組', series: '廢墟場景', price: 1880, featured: true, stock: 20, sold: 76, badge: '', age: '12+', size: '底座 25 × 18 cm', material: 'PS＋PVC',
      summary: '1/400 比例的戰後街角，瓦礫、電線桿與路燈都能拆裝', description: '重現戰後街角的崩落大樓、傾倒的電線桿與冒煙瓦礫。零件以卡榫組合免黏膠，附 3 張街道貼紙與 2 盞可發光路燈。',
      stats: { size: 3, power: 1, rarity: 2 }, art: { kind: 'ruin', seed: 71, palette: ['#6b705c', '#a5a58d', '#cb997e'] } },
    { name: '探照燈與防空洞配件包', series: '廢墟場景', price: 680, stock: 40, sold: 120, badge: '', age: '8+', size: '5 件組', material: 'ABS',
      summary: '可轉動的探照燈、沙包牆與防空洞入口，替場景加氣氛', description: '內含探照燈（可轉動並發光）、沙包牆 2 組、防空洞入口與警報喇叭。可以搭配任何巨獸擺出「夜襲」的場面。',
      stats: { size: 1, power: 1, rarity: 1 }, art: { kind: 'lamp', seed: 83, palette: ['#3d405b', '#f2cc8f', '#e07a5f'] } },
  ]),
  ...P('mecha', [
    { name: 'VX-07 先鋒號', series: '先鋒部隊', price: 1480, featured: true, stock: 22, sold: 318, badge: 'hot', age: '12+', size: '1/100・高 18 cm', material: 'PS＋ABS',
      summary: '第七格納庫的招牌機，免黏膠、免上色也很好看', description: '採用多色成型，組完不上色就有完整配色。附光束劍、盾牌、步槍與 4 種手掌。\n\n建議組裝時間：約 3 小時。',
      stats: { joints: 28, parts: 186, level: 2 }, art: { kind: 'mech', seed: 107, palette: ['#e9ecef', '#1d4ed8', '#ef4444'] } },
    { name: 'VX-07S 先鋒號 夜戰型', series: '先鋒部隊', price: 1680, sale: 1380, saleDays: 5, stock: 8, sold: 95, badge: 'limited', age: '12+', size: '1/100・高 18 cm', material: 'PS＋ABS',
      summary: '消光黑配夜光綠線條，附夜戰用感應頭盔', description: '先鋒號的夜戰改裝型。外甲改為消光黑，關節縫隙以夜光綠零件點綴；附可替換的感應頭盔與消音步槍。',
      stats: { joints: 28, parts: 194, level: 2 }, art: { kind: 'mech', seed: 113, palette: ['#212529', '#22c55e', '#6b7280'] } },
    { name: 'TANK-HEAD 掘進者', series: '重裝工兵', price: 2380, stock: 11, sold: 44, badge: '', age: '15+', size: '1/72・長 22 cm', material: 'PS',
      summary: '履帶式工兵機，前方鑽頭可以轉動、手臂可以伸縮', description: '負責清理瓦礫的重裝工兵機。履帶以一節一節組裝、可實際轉動；前方鑽頭搭配附贈齒輪手把可以旋轉。',
      stats: { joints: 16, parts: 312, level: 4 }, art: { kind: 'tank', seed: 127, palette: ['#d4a017', '#374151', '#9ca3af'] } },
    { name: '起重型工兵機 CRANE-9', series: '重裝工兵', price: 1980, stock: 6, sold: 39, badge: '', age: '15+', size: '1/100・高 24 cm', material: 'PS＋金屬線',
      summary: '肩上的吊臂可以真的吊起小零件，附金屬吊線', description: '肩部吊臂可伸展到 30 cm，附真的可以捲動的金屬吊線與吊鉤，能吊起配件包裡的貨櫃。',
      stats: { joints: 22, parts: 248, level: 3 }, art: { kind: 'mech', seed: 131, palette: ['#f59e0b', '#1f2937', '#e5e7eb'] } },
    { name: '燕型偵察機 SWIFT', series: '高速偵察', price: 1280, stock: 24, sold: 58, badge: 'new', age: '12+', size: '1/100・高 16 cm', material: 'PS',
      summary: '人形與飛行形態可以變形，不用拆零件', description: '細長機身搭配後掠主翼，人形與飛行形態之間只要折疊、轉動即可變形，不需替換零件。',
      stats: { joints: 24, parts: 152, level: 3 }, art: { kind: 'mech', seed: 149, palette: ['#f8f9fa', '#0ea5e9', '#f97316'] } },
    { name: '蜂鳥無人機群（3 機組）', series: '高速偵察', price: 880, stock: 30, sold: 72, badge: '', age: '8+', size: '單機寬 6 cm', material: 'PS',
      summary: '三台小型無人機，可以掛在任何機體的背包上', description: '3 台不同顏色的小型無人機，附透明支架與通用掛接座，可以掛在先鋒號、偵察機的背包或手臂上。',
      stats: { joints: 4, parts: 48, level: 1 }, art: { kind: 'drone', seed: 151, palette: ['#e11d48', '#facc15', '#38bdf8'] } },
    { name: '重型光束砲配件組', series: '武裝配件', price: 580, stock: 45, sold: 160, badge: '', age: '8+', size: '長 14 cm', material: 'PS',
      summary: '肩扛式光束砲與彈藥箱，通用 3 mm 接頭', description: '肩扛式光束砲附可展開的支架與 2 個彈藥箱。通用 3 mm 接頭，大部分 1/100 機體都能裝備。',
      stats: { joints: 3, parts: 36, level: 1 }, art: { kind: 'cannon', seed: 163, palette: ['#4b5563', '#a3e635', '#111827'] } },
    { name: 'VX-07 景品公仔「出擊姿勢」', series: '先鋒部隊', price: 690, stock: 14, sold: 88, badge: '', age: '12+', size: '高 18 cm', material: 'PVC', type: 'prize', release: -35,
      summary: '夾娃娃機的人氣景品，完成品直接擺，不用組裝', description: '先鋒號單膝跪地、準備出擊的姿勢，完成品不需組裝。景品非一般零售版，部分商品外盒有輕微壓痕，可在選項中挑選。',
      specs: { line: '先鋒部隊景品 第 1 彈', height: 18, box: '全新未拆' }, options: [['全新未拆', 0, 10], ['盒損（內容物完好）', -150, 4]],
      stats: { joints: 0, parts: 1, level: 1 }, art: { kind: 'mech', seed: 109, palette: ['#e9ecef', '#1d4ed8', '#facc15'] } },
    { name: '格納庫整備架', series: '武裝配件', price: 1180, stock: 0, sold: 52, badge: 'preorder', age: '12+', size: '寬 30 cm', material: 'PS＋ABS', release: 30,
      summary: '可以放兩台 1/100 機體的整備架，附 4 位整備員', description: '雙層整備架，可以同時停放兩台 1/100 機體，附階梯、吊臂與 4 位 1/100 整備員人偶。預購商品，約 30 天後出貨。',
      stats: { joints: 6, parts: 210, level: 3 }, art: { kind: 'rack', seed: 179, palette: ['#facc15', '#111827', '#6b7280'] } },
  ]),
  ...P('space', [
    { name: '月面登陸艇 LUNA-1', series: '登月計畫', price: 1580, featured: true, stock: 16, sold: 189, badge: 'hot', age: '8+', size: '高 20 cm', material: 'ABS',
      summary: '按下按鈕，引擎噴口會亮燈並播放倒數音效', description: '四隻著陸腳可以收合，艙門打開能放入附贈的 2 位太空人。底部按鈕會點亮引擎燈並播放 10 秒倒數音效（使用 3 號電池 2 顆，不附）。',
      stats: { light: '有', mission: 'LUNA-1', level: 2 }, art: { kind: 'rocket', seed: 211, palette: ['#e5e7eb', '#ef4444', '#60a5fa'] } },
    { name: '月球車與太空人組', series: '登月計畫', price: 1280, stock: 21, sold: 66, badge: '', age: '6+', size: '長 15 cm', material: 'ABS＋橡膠輪',
      summary: '橡膠輪胎可以真的推著跑，附 2 位可動太空人', description: '月球車的六個橡膠輪都能轉動，車頂天線可以收合。2 位太空人的頭盔面罩可以掀開。',
      stats: { light: '無', mission: 'ROVER-3', level: 1 }, art: { kind: 'astro', seed: 223, palette: ['#f3f4f6', '#f59e0b', '#1e3a8a'] } },
    { name: '探測衛星 ECHO', series: '深空探測', price: 980, stock: 33, sold: 41, badge: 'new', age: '8+', size: '展開寬 32 cm', material: 'ABS',
      summary: '太陽能板可以展開，天線盤可以 360 度轉動', description: '兩片太陽能板以齒輪連動，轉動側邊旋鈕就能同步展開。天線盤可以 360 度轉動，附透明展示支架。',
      stats: { light: '無', mission: 'ECHO-9', level: 2 }, art: { kind: 'satellite', seed: 239, palette: ['#d1d5db', '#3b82f6', '#fbbf24'] } },
    { name: '星雲投影燈', series: '深空探測', price: 1680, sale: 1290, saleDays: 4, stock: 14, sold: 233, badge: 'hot', age: '6+', size: '直徑 14 cm', material: 'ABS＋PC',
      summary: '把房間變成星空：4 種星雲顏色、可定時關燈', description: '投影星雲與星點到天花板，4 種顏色可以切換，30／60 分鐘定時關燈。USB-C 供電。',
      stats: { light: '有', mission: 'NEBULA', level: 1 }, art: { kind: 'planet', seed: 241, palette: ['#7c3aed', '#ec4899', '#22d3ee'] } },
    { name: '巡航艦 ORION-X', series: '星際艦隊', price: 2680, stock: 5, sold: 28, badge: 'limited', age: '12+', size: '長 36 cm', material: 'ABS＋壓克力',
      summary: '全長 36 cm 的旗艦，艦橋與引擎都會亮燈', description: '限量 300 艘。艦橋、引擎與舷窗共 12 顆 LED，附壓克力展示架與艦名牌。',
      stats: { light: '有', mission: 'ORION-X', level: 4 }, art: { kind: 'ship', seed: 257, palette: ['#cbd5e1', '#0ea5e9', '#f43f5e'] } },
    { name: '小型穿梭機', series: '星際艦隊', price: 780, stock: 38, sold: 90, badge: '', age: '6+', size: '長 12 cm', material: 'ABS',
      summary: '可以停進巡航艦機庫的小穿梭機，後艙門會打開', description: '與巡航艦 ORION-X 的機庫相容。後艙門可以打開，附 1 位駕駛員。',
      stats: { light: '無', mission: 'SHUTTLE', level: 1 }, art: { kind: 'ship', seed: 263, palette: ['#f8fafc', '#f97316', '#334155'] } },
    { name: '行星軌道儀', series: '觀星教具', price: 1380, stock: 19, sold: 57, badge: '', age: '8+', size: '直徑 30 cm', material: '金屬＋木頭',
      summary: '轉動手把，八大行星會依照相對速度繞著太陽轉', description: '以齒輪組模擬行星公轉的相對速度，轉動手把就能看到內行星跑得比外行星快。附中英對照說明書。',
      stats: { light: '無', mission: 'ORRERY', level: 3 }, art: { kind: 'orrery', seed: 271, palette: ['#facc15', '#a16207', '#0f172a'] } },
    { name: '軌道站 ORBIT-7 發光模型', series: '星際艦隊', price: 2980, stock: 0, sold: 0, badge: 'preorder', age: '12+', size: '直徑 28 cm', material: 'ABS＋LED', type: 'kit', release: 52,
      summary: '環形太空站組裝模型，內建 LED 會慢慢旋轉發光，預購中', description: '環形居住區可以轉動，內建 LED 燈條（USB 供電）。預購商品，預計發售日請見發售行事曆。',
      specs: { scale: '1/700', grade: '中階', parts: 236, glue: false }, stats: { light: '有', mission: 'ORBIT-7', level: 3 }, art: { kind: 'satellite', seed: 251, palette: ['#e5e7eb', '#22d3ee', '#f472b6'] } },
    { name: '太空人景品 坐姿公仔', series: '登月計畫', price: 590, stock: 18, sold: 64, badge: 'new', age: '6+', size: '高 12 cm', material: 'PVC', type: 'prize', release: -9,
      summary: '坐在月球石頭上發呆的太空人，景品版', description: '可以放在螢幕旁邊陪你上班的太空人，景品版，完成品。',
      specs: { line: '登月計畫景品', height: 12, box: '全新未拆' }, options: [['全新未拆', 0, 14], ['外盒小壓痕', -80, 4]],
      stats: { light: '無', mission: 'REST', level: 1 }, art: { kind: 'astro', seed: 227, palette: ['#f3f4f6', '#fb923c', '#1e3a8a'] } },
    { name: '夜光星座拼圖 500 片', series: '觀星教具', price: 580, stock: 52, sold: 110, badge: '', age: '8+', size: '完成尺寸 52 × 38 cm', material: '紙板',
      summary: '白天是星空圖，關燈後 88 個星座會發光', description: '印有北半球星空圖，夜光油墨標示 88 個星座的連線，關燈後就能對照找星座。',
      stats: { light: '夜光', mission: 'STARMAP', level: 2 }, art: { kind: 'stars', seed: 283, palette: ['#0f172a', '#fde047', '#38bdf8'] } },
  ]),
  ...P('gacha', [
    { name: '布丁小熊扭蛋', series: '甜點小動物', price: 120, featured: true, stock: 120, sold: 860, badge: 'hot', age: '6+', size: '約 4 cm・全 6 款', material: 'PVC',
      summary: '躲在布丁裡的小熊，焦糖、抹茶、草莓共 6 款', description: '每顆扭蛋隨機一款，共 6 款：焦糖、抹茶、草莓、芋頭、巧克力、香草。單次購買為隨機出貨。',
      stats: { kinds: 6, secret: '無', cute: 5 }, art: { kind: 'capsule', seed: 307, palette: ['#fbbf24', '#f472b6', '#fef3c7'] } },
    { name: '馬卡龍兔盲盒', series: '甜點小動物', price: 280, stock: 64, sold: 412, badge: '', age: '8+', size: '約 7 cm・全 8 款', material: 'PVC＋植絨',
      summary: '植絨質感的馬卡龍兔，耳朵摸起來毛茸茸', description: '全 8 款（含 1 款隱藏），兔耳採植絨加工。盲盒隨機出貨，一中盒 8 盒保證不重複。',
      stats: { kinds: 8, secret: '1 款', cute: 5 }, art: { kind: 'plush', seed: 311, palette: ['#fbcfe8', '#a7f3d0', '#fde68a'] } },
    { name: '迷你雞排攤扭蛋', series: '夜市小吃', price: 150, sale: 120, saleDays: 7, stock: 90, sold: 204, badge: 'new', age: '6+', size: '約 4 cm・全 5 款', material: 'PVC',
      summary: '雞排、鹽酥雞、甜不辣…夜市攤位縮小成手掌大', description: '全 5 款：雞排攤、鹽酥雞攤、甜不辣攤、地瓜球攤、烤玉米攤。招牌上的字都清楚可見。',
      stats: { kinds: 5, secret: '無', cute: 4 }, art: { kind: 'food', seed: 331, palette: ['#f59e0b', '#dc2626', '#fef3c7'] } },
    { name: '珍奶小精靈吊飾', series: '夜市小吃', price: 180, stock: 75, sold: 150, badge: '', age: '6+', size: '約 5 cm', material: 'PVC',
      summary: '會眨眼的珍珠奶茶精靈，可以掛在包包上', description: '杯身裡的珍珠是可以晃動的小球，搖一搖會沙沙作響。附金屬吊環與短鍊。',
      stats: { kinds: 1, secret: '無', cute: 5 }, art: { kind: 'boba', seed: 337, palette: ['#d6a77a', '#3f2a1e', '#fff7ed'] } },
    { name: '睡衣精靈盲盒', series: '睡衣精靈', price: 350, stock: 48, sold: 377, badge: 'limited', age: '8+', size: '約 8 cm・全 8 款', material: 'PVC',
      summary: '抱著枕頭打瞌睡的小精靈，隱藏款會發光', description: '全 8 款，隱藏款「月光精靈」以夜光材質製作，出現機率約 1/96。',
      stats: { kinds: 8, secret: '1 款（夜光）', cute: 5 }, art: { kind: 'plush', seed: 347, palette: ['#c4b5fd', '#93c5fd', '#fef9c3'] } },
    { name: '抱枕精靈', series: '睡衣精靈', price: 680, stock: 25, options: [['S（30 cm）', 0, 12], ['M（45 cm）', 300, 9], ['L（60 cm）', 800, 4]], sold: 98, badge: '', age: '3+', size: '30 cm', material: '短毛絨',
      summary: '大大的睡衣精靈抱枕，可以抱著一起睡', description: '短毛絨布料、內填 PP 棉，可以手洗。適合 3 歲以上。',
      stats: { kinds: 1, secret: '無', cute: 5 }, art: { kind: 'plush', seed: 353, palette: ['#a5b4fc', '#fbcfe8', '#ffffff'] } },
    { name: '迷你電鍋扭蛋', series: '迷你家電', price: 150, stock: 100, sold: 165, badge: '', age: '6+', size: '約 4 cm・全 6 款', material: 'PVC',
      summary: '鍋蓋打得開的迷你電鍋，裡面還有一碗白飯', description: '全 6 款顏色，鍋蓋可以打開，裡面放著一碗白飯（可取出）。',
      stats: { kinds: 6, secret: '無', cute: 4 }, art: { kind: 'cooker', seed: 367, palette: ['#ef4444', '#f9fafb', '#22c55e'] } },
    { name: '復古電視盲盒', series: '迷你家電', price: 320, stock: 0, sold: 0, badge: 'preorder', age: '8+', size: '約 6 cm・全 6 款', material: 'PVC＋貼紙', release: 45,
      summary: '螢幕可以換貼紙的復古電視，預購中', description: '附 6 張可替換的螢幕貼紙（卡通、新聞、彩色測試圖等）。預購商品，約 45 天後出貨。',
      stats: { kinds: 6, secret: '1 款', cute: 4 }, art: { kind: 'tv', seed: 373, palette: ['#a16207', '#86efac', '#1f2937'] } },
  ]),
]

/** 商品示意照片（apps/web/public/photos/）：商品是虛構的，照片只示意「這類商品大概的樣子」；來源與授權見網站「素材來源」頁 */
export const PRODUCT_PHOTOS: Record<string, string> = {
  '荒頸獸 RUDO 軟膠': 'rudo-figure',
  '荒頸獸 RUDO 1/350 GK 胸像': 'rudo-bust',
  '荒頸獸手機殼': 'phone-case',
  '廢墟號外馬克杯': 'mug',
  '渦潮甲獸 MARU': 'maru',
  '燈籠鰭獸 HOTARU': 'hotaru',
  '熔岩犀角獸 GANRO': 'ganro',
  '灰燼翼獸 SUSU': 'susu',
  '齒輪甲蟲 BOLT': 'bolt',
  '鐵橋爬行獸 RAIL': 'rail',
  '崩落大樓場景組': 'ruin-diorama',
  '探照燈與防空洞配件包': 'searchlight',
  'VX-07 先鋒號': 'vx07',
  'VX-07S 先鋒號 夜戰型': 'vx07s',
  'TANK-HEAD 掘進者': 'tank-head',
  '起重型工兵機 CRANE-9': 'crane9',
  '燕型偵察機 SWIFT': 'swift',
  '蜂鳥無人機群（3 機組）': 'drones',
  '重型光束砲配件組': 'beam-cannon',
  'VX-07 景品公仔「出擊姿勢」': 'vx07-prize',
  '格納庫整備架': 'hangar-rack',
  '月面登陸艇 LUNA-1': 'luna1',
  '月球車與太空人組': 'rover',
  '探測衛星 ECHO': 'echo',
  '星雲投影燈': 'nebula-lamp',
  '巡航艦 ORION-X': 'orion-x',
  '小型穿梭機': 'shuttle',
  '行星軌道儀': 'orrery',
  '軌道站 ORBIT-7 發光模型': 'orbit7',
  '太空人景品 坐姿公仔': 'astronaut',
  '夜光星座拼圖 500 片': 'puzzle',
  '布丁小熊扭蛋': 'pudding-bear',
  '馬卡龍兔盲盒': 'macaron-bunny',
  '迷你雞排攤扭蛋': 'mini-food',
  '珍奶小精靈吊飾': 'boba-charm',
  '睡衣精靈盲盒': 'pajama-box',
  '抱枕精靈': 'plush',
  '迷你電鍋扭蛋': 'rice-cooker',
  '復古電視盲盒': 'retro-tv',
}

export const PRODUCTS: SeedProduct[] = RAW_PRODUCTS.map((p) => (PRODUCT_PHOTOS[p.name] ? { ...p, art: { ...p.art, photo: `/photos/${PRODUCT_PHOTOS[p.name]}.webp` } } : p))

export interface SeedKuji {
  hall: Hall; name: string; tagline: string; price: number
  prizes: { tier: KujiTier; name: string; spec: string; qty: number; art: Art }[]
  /** 示範資料裡已經被其他人抽走的比例 */
  drawn: number
}

export const KUJI: SeedKuji[] = [
  { hall: 'kaiju', name: '巨獸襲來一番賞', tagline: '探照燈亮起的那一刻，巨獸就在你身後', price: 350, drawn: 0.42, prizes: [
    { tier: 'A', name: '渦潮甲獸 MARU 巨型雕像', spec: '高 35 cm', qty: 1, art: { kind: 'kaiju', seed: 910, palette: ['#2f6f73', '#e0784a', '#f2d6a2'] } },
    { tier: 'B', name: '熔岩犀角獸 夜光版', spec: '高 15 cm', qty: 2, art: { kind: 'kaiju', seed: 912, palette: ['#3a2e39', '#9bf6ff', '#ffd166'] } },
    { tier: 'C', name: '崩落街角地台', spec: '20 × 15 cm', qty: 3, art: { kind: 'ruin', seed: 971, palette: ['#6b705c', '#a5a58d', '#cb997e'] } },
    { tier: 'D', name: '巨獸壓克力鑰匙圈', spec: '全 6 款', qty: 14, art: { kind: 'charm', seed: 914, palette: ['#e0784a', '#2f6f73', '#ffffff'] } },
    { tier: 'E', name: '戰後新聞徽章', spec: '全 8 款', qty: 24, art: { kind: 'badge', seed: 915, palette: ['#cb997e', '#3d405b', '#f4f1de'] } },
    { tier: 'F', name: '廢墟劇場貼紙組', spec: '全 10 款', qty: 36, art: { kind: 'sticker', seed: 916, palette: ['#6b705c', '#e07a5f', '#f4f1de'] } },
    { tier: 'LAST', name: '金色巨獸 MARU', spec: '高 23 cm・電鍍', qty: 1, art: { kind: 'kaiju', seed: 990, palette: ['#b8860b', '#ffd700', '#fff8dc'] } },
  ] },
  { hall: 'mecha', name: '出擊！第七格納庫一番賞', tagline: '閘門開啟，請駕駛員就位', price: 400, drawn: 0.3, prizes: [
    { tier: 'A', name: 'VX-07 先鋒號 1/60 合金版', spec: '高 30 cm', qty: 1, art: { kind: 'mech', seed: 1107, palette: ['#e9ecef', '#1d4ed8', '#ef4444'] } },
    { tier: 'B', name: '先鋒號 頭部胸像', spec: '高 12 cm・發光', qty: 2, art: { kind: 'bust', seed: 1113, palette: ['#e9ecef', '#1d4ed8', '#facc15'] } },
    { tier: 'C', name: '迷你整備架', spec: '寬 15 cm', qty: 4, art: { kind: 'rack', seed: 1179, palette: ['#facc15', '#111827', '#6b7280'] } },
    { tier: 'D', name: '機體壓克力立牌', spec: '全 5 款', qty: 13, art: { kind: 'stand', seed: 1114, palette: ['#1d4ed8', '#f8fafc', '#ef4444'] } },
    { tier: 'E', name: '駕駛員金屬吊牌', spec: '全 6 款', qty: 20, art: { kind: 'tag', seed: 1115, palette: ['#9ca3af', '#111827', '#22c55e'] } },
    { tier: 'F', name: '機體設定卡', spec: '全 12 款', qty: 30, art: { kind: 'card', seed: 1116, palette: ['#0f172a', '#22c55e', '#e5e7eb'] } },
    { tier: 'LAST', name: '鍍金先鋒號', spec: '1/100・電鍍', qty: 1, art: { kind: 'mech', seed: 1199, palette: ['#b8860b', '#ffd700', '#fff8dc'] } },
  ] },
  { hall: 'space', name: '軌道站補給一番賞', tagline: '補給艙已對接，打開看看收到什麼', price: 320, drawn: 0.55, prizes: [
    { tier: 'A', name: '星雲投影燈 特大版', spec: '直徑 22 cm', qty: 1, art: { kind: 'planet', seed: 1241, palette: ['#7c3aed', '#ec4899', '#22d3ee'] } },
    { tier: 'B', name: '月面登陸艇 金屬色版', spec: '高 20 cm', qty: 2, art: { kind: 'rocket', seed: 1211, palette: ['#cbd5e1', '#0ea5e9', '#f43f5e'] } },
    { tier: 'C', name: '漂浮太空人公仔', spec: '高 10 cm', qty: 5, art: { kind: 'astro', seed: 1223, palette: ['#f3f4f6', '#f59e0b', '#1e3a8a'] } },
    { tier: 'D', name: '行星杯墊', spec: '全 8 款', qty: 16, art: { kind: 'coaster', seed: 1214, palette: ['#f59e0b', '#3b82f6', '#ef4444'] } },
    { tier: 'E', name: '星圖小毛巾', spec: '全 4 款', qty: 22, art: { kind: 'towel', seed: 1215, palette: ['#0f172a', '#fde047', '#38bdf8'] } },
    { tier: 'F', name: '任務徽章貼紙', spec: '全 10 款', qty: 34, art: { kind: 'sticker', seed: 1216, palette: ['#1e3a8a', '#f43f5e', '#f8fafc'] } },
    { tier: 'LAST', name: '月球夜燈', spec: '直徑 15 cm', qty: 1, art: { kind: 'moon', seed: 1299, palette: ['#fef9c3', '#d6d3d1', '#78716c'] } },
  ] },
  { hall: 'gacha', name: '糖果屋派對一番賞', tagline: '轉一下把手，今天的驚喜是什麼口味？', price: 300, drawn: 0.36, prizes: [
    { tier: 'A', name: '巨大布丁熊抱枕', spec: '50 cm', qty: 1, art: { kind: 'plush', seed: 1307, palette: ['#fbbf24', '#f472b6', '#fef3c7'] } },
    { tier: 'B', name: '馬卡龍兔玩偶', spec: '25 cm', qty: 2, art: { kind: 'plush', seed: 1311, palette: ['#fbcfe8', '#a7f3d0', '#fde68a'] } },
    { tier: 'C', name: '甜點餐盤', spec: '直徑 18 cm', qty: 6, art: { kind: 'plate', seed: 1312, palette: ['#fde68a', '#f9a8d4', '#ffffff'] } },
    { tier: 'D', name: '糖果吊飾', spec: '全 6 款', qty: 18, art: { kind: 'charm', seed: 1313, palette: ['#f472b6', '#a78bfa', '#fef3c7'] } },
    { tier: 'E', name: '小動物毛巾', spec: '全 5 款', qty: 25, art: { kind: 'towel', seed: 1314, palette: ['#a7f3d0', '#fbcfe8', '#fde68a'] } },
    { tier: 'F', name: '泡泡貼紙', spec: '全 12 款', qty: 38, art: { kind: 'sticker', seed: 1315, palette: ['#c4b5fd', '#f9a8d4', '#ffffff'] } },
    { tier: 'LAST', name: '糖果王冠熊（隱藏版）', spec: '30 cm', qty: 1, art: { kind: 'plush', seed: 1399, palette: ['#fbbf24', '#ffd700', '#f472b6'] } },
  ] },
]

export const COUPONS = [
  { code: 'WELCOME100', kind: 'amount', value: 100, minSpend: 800, usageLimit: 0, expires: 90, active: true },
  { code: '8BIT10', kind: 'percent', value: 10, minSpend: 1000, usageLimit: 200, expires: 30, active: true },
  { code: 'SUMMER2026', kind: 'amount', value: 200, minSpend: 2000, usageLimit: 100, expires: -20, active: true },
] as const

/* ------------------------------------------------------------ 依造型與材質推算商品類型、規格與預設選項 */
const GOODS = ['boba', 'charm', 'badge', 'sticker', 'stand', 'tag', 'card', 'coaster', 'towel', 'plate', 'stars', 'planet', 'orrery']
export { DEFAULT_TYPES }
export function typeOf(p: SeedProduct): ProductType {
  if (p.type) return p.type
  const k = p.art.kind
  if (['ruin', 'lamp', 'rack'].includes(k)) return 'scene'
  if (p.material.includes('合金')) return 'diecast'
  if (p.hall === 'mecha' && ['mech', 'tank', 'drone', 'cannon'].includes(k)) return 'kit'
  if (p.material.includes('軟膠')) return 'sofubi'
  if (['capsule', 'food', 'cooker', 'tv'].includes(k) || /盲盒|扭蛋/.test(p.name)) return 'blindbox'
  if (k === 'plush') return p.name.includes('盲盒') ? 'blindbox' : 'plush'
  if (GOODS.includes(k)) return 'goods'
  return 'figure'
}
const num = (s: string, re: RegExp) => { const m = s.match(re); return m ? Number(m[1]) : undefined }
export function specsOf(p: SeedProduct, t: ProductType): Record<string, string | number | boolean> {
  if (p.specs) return p.specs
  const st = p.stats, h = num(p.size, /高\s*(\d+)/)
  const clean = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as Record<string, string | number | boolean>
  switch (t) {
    case 'kit': return clean({ scale: p.size.match(/1\/\d+/)?.[0] ?? '無比例', grade: Number(st.level) >= 4 ? '進階' : Number(st.level) >= 3 ? '中階' : '入門', parts: st.parts, glue: false })
    case 'blindbox': return clean({ kinds: num(p.size, /全\s*(\d+)\s*款/) ?? st.kinds, secret: st.secret, odds: st.secret && st.secret !== '無' ? '1/48' : undefined, perBox: num(p.size, /全\s*(\d+)\s*款/) ?? st.kinds })
    case 'sofubi': return clean({ height: h, joints: '頭、雙手', glow: p.material.includes('夜光') })
    case 'diecast': return clean({ scale: '無比例', weight: 180, height: h })
    case 'plush': return clean({ size: p.size, washable: true, fill: 'PP 棉' })
    case 'scene': return clean({ scale: '1/350～1/700', pieces: num(p.size, /(\d+)\s*件/) })
    case 'goods': return clean({ size: p.size })
    default: return clean({ scale: '無比例', height: h })
  }
}
/** 盲盒預設兩個選項：單抽與整盒（整盒＝全套不重複，打 95 折） */
export function optionsOf(p: SeedProduct, t: ProductType): [string, number, number][] {
  if (p.options) return p.options
  if (t === 'blindbox' && p.badge !== 'preorder') {
    const n = Number(specsOf(p, t).perBox ?? 6)
    const boxes = Math.max(1, Math.floor(p.stock / n / 3))
    return [['單抽 1 盒', 0, p.stock - boxes * n], [`整盒 ${n} 入（全套不重複）`, Math.round(p.price * n * 0.95) - p.price, boxes]]
  }
  return []
}
/** 發售日（距今天數） */
export const releaseOf = (p: SeedProduct, i: number) => p.release ?? (p.badge === 'preorder' ? 30 : p.badge === 'new' ? -(3 + (i % 9)) : -(45 + i * 9))
