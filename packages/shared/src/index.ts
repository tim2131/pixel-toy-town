// 前後端共用：常數、驗證規則、資料型別
import { z } from 'zod'

/** 商品示範照片路徑：只能是站內 /photos/ 底下的 .webp 檔 */
export const PHOTO_PATH = z.string().max(80).regex(/^\/photos\/[a-z0-9-]+\.webp$/, '照片路徑不正確')

/* ------------------------------------------------------------ 品牌與示範帳號 */
export const BRAND = { name: '8 Bit 玩具', en: '8 BIT TOYS', slogan: '走進每一棟樓，都是一個玩具世界' } as const
export const DEMO_PASSWORD = 'Demo1234!'
export const ROLES = ['member', 'admin'] as const
export type Role = (typeof ROLES)[number]
export const DEMO_ACCOUNTS = [
  { role: 'member', email: 'member@example.com', label: '會員', name: '林小樂', hint: '購物車與結帳、抽一番賞、賞品櫃申請出貨、收藏與訂單' },
  { role: 'admin', email: 'admin@example.com', label: '管理者', name: '陳店長', hint: '營運總覽、商品與庫存、訂單出貨、一番賞賞池、優惠碼、會員' },
] as const

/* ------------------------------------------------------------ 主題館 */
export const HALLS = ['kaiju', 'mecha', 'space', 'gacha'] as const
export type Hall = (typeof HALLS)[number]
export interface StatDef { k: string; label: string; max?: number; unit?: string }
export const HALL_INFO: Record<Hall, {
  name: string; place: string; en: string; desc: string
  /** 館別專屬數值：商品頁用長條或文字呈現 */
  stats: StatDef[]
  series: string[]
}> = {
  kaiju: {
    name: '怪獸館', place: '廢墟劇場', en: 'KAIJU RUINS',
    desc: '戰後廢墟裡甦醒的巨獸們：軟膠、可動公仔與場景組',
    stats: [{ k: 'size', label: '體型', max: 5 }, { k: 'power', label: '破壞力', max: 5 }, { k: 'rarity', label: '稀有度', max: 5 }],
    series: ['深海甦醒', '火山巨獸', '鋼鐵外殼', '廢墟場景'],
  },
  mecha: {
    name: '機甲館', place: '第七格納庫', en: 'HANGAR 07',
    desc: '組裝模型、合金機體與武裝配件，從零件到出擊',
    stats: [{ k: 'joints', label: '可動關節', unit: '處' }, { k: 'parts', label: '零件數', unit: '件' }, { k: 'level', label: '組裝難度', max: 5 }],
    series: ['先鋒部隊', '重裝工兵', '高速偵察', '武裝配件'],
  },
  space: {
    name: '太空館', place: '軌道站', en: 'ORBIT STATION',
    desc: '火箭、太空人與星際探索：會發光、會轉動的宇宙玩具',
    stats: [{ k: 'light', label: '發光' }, { k: 'mission', label: '任務代號' }, { k: 'level', label: '探索難度', max: 5 }],
    series: ['登月計畫', '深空探測', '星際艦隊', '觀星教具'],
  },
  gacha: {
    name: '扭蛋館', place: '糖果扭蛋屋', en: 'GACHA PARLOR',
    desc: '一盒一驚喜：扭蛋、盲盒、迷你玩偶與吊飾',
    stats: [{ k: 'kinds', label: '系列款數', unit: '款' }, { k: 'secret', label: '隱藏款' }, { k: 'cute', label: '療癒度', max: 5 }],
    series: ['甜點小動物', '夜市小吃', '睡衣精靈', '迷你家電'],
  },
}
export const isHall = (v: unknown): v is Hall => typeof v === 'string' && (HALLS as readonly string[]).includes(v)

export const BADGES = { new: '新品', limited: '限量', preorder: '預購', hot: '熱賣' } as const
export type Badge = keyof typeof BADGES | ''
export const SORTS = { hot: '熱門', new: '最新', price_asc: '價格低到高', price_desc: '價格高到低' } as const
export type Sort = keyof typeof SORTS

/* ------------------------------------------------------------ 訂單 */
export const ORDER_KIND = { shop: '購物', kuji: '一番賞', ship: '賞品出貨' } as const
export type OrderKind = keyof typeof ORDER_KIND
export const ORDER_STATUS = {
  pending: { label: '待付款', tone: 'warn' },
  paid: { label: '待出貨', tone: 'info' },
  shipped: { label: '已出貨', tone: 'ok' },
  delivered: { label: '已送達', tone: 'done' },
  cancelled: { label: '已取消', tone: 'mute' },
} as const
export type OrderStatus = keyof typeof ORDER_STATUS
export const SHIP_METHODS = {
  home: { label: '宅配到府', fee: 100 },
  store: { label: '超商取貨', fee: 60 },
} as const
export type ShipMethod = keyof typeof SHIP_METHODS
/** 購物滿額免運；賞品出貨每筆固定運費 */
export const FREE_SHIPPING = 1500
export const PRIZE_SHIP_FEE = 80
export const MAX_QTY = 10
export const shippingFee = (method: ShipMethod, subtotal: number) => (subtotal >= FREE_SHIPPING ? 0 : SHIP_METHODS[method].fee)

/* ------------------------------------------------------------ 一番賞 */
export const KUJI_TIERS = ['A', 'B', 'C', 'D', 'E', 'F', 'LAST'] as const
export type KujiTier = (typeof KUJI_TIERS)[number]
export const tierLabel = (t: string) => (t === 'LAST' ? 'Last One 賞' : `${t} 賞`)
export const KUJI_STATUS = { open: '開抽中', soldout: '已抽完', closed: '已結束', draft: '準備中' } as const
export type KujiStatus = keyof typeof KUJI_STATUS
export const DRAW_COUNTS = [1, 3, 5, 10] as const
export const PRIZE_STATUS = { kept: '在賞品櫃', requested: '已申請出貨', shipped: '已出貨' } as const

/* ------------------------------------------------------------ 商品類型：存在資料庫、後台可新增與編輯；這裡是開站預設的類型
 * 每個類型有：大分類、專屬欄位（決定上架表單與商品頁規格表）、預設購買選項、購買前提醒 */
export const TYPE_FAMILIES = { toy: '玩具模型', life: '生活周邊', other: '其他' } as const
export type TypeFamily = keyof typeof TYPE_FAMILIES
export type ProductType = string
export interface SpecField { key: string; label: string; kind: 'text' | 'number' | 'select' | 'bool'; options?: string[]; hint?: string; unit?: string }
export interface TypeDef { code: string; name: string; family: TypeFamily; fields: SpecField[]; presets: { label: string; priceDelta: number }[]; note: string; count?: number }
const F = (key: string, label: string, kind: SpecField['kind'] = 'text', extra: Partial<SpecField> = {}): SpecField => ({ key, label, kind, ...extra })
export const DEFAULT_TYPES: TypeDef[] = [
  { code: 'figure', name: 'PVC 完成品', family: 'toy', fields: [F('scale', '比例', 'text', { hint: '例如 1/7、無比例' }), F('height', '高度', 'number', { unit: 'cm' }), F('maker', '製造商')],
    presets: [{ label: '一般版', priceDelta: 0 }, { label: '限定版（附特典）', priceDelta: 500 }], note: '' },
  { code: 'gk', name: 'GK 樹脂套件', family: 'toy', fields: [F('scale', '比例', 'text', { hint: '例如 1/350' }), F('sculptor', '原型師'), F('parts', '零件數', 'number', { unit: '件' }),
    F('paint', '塗裝狀態', 'select', { options: ['白模（未塗裝）', '已塗裝完成品'] }), F('resin', '材質', 'select', { options: ['樹脂（Resin）', '軟膠樹脂', '3D 列印光固化'] })],
    presets: [{ label: '白模（未塗裝）', priceDelta: 0 }, { label: '代工塗裝', priceDelta: 1200 }], note: 'GK 為樹脂組裝套件，白模版需自行打磨、組裝與上色，適合有經驗的玩家。' },
  { code: 'prize', name: '景品', family: 'toy', fields: [F('line', '景品系列', 'text', { hint: '例如：夜市景品第 3 彈' }), F('height', '高度', 'number', { unit: 'cm' }), F('box', '盒況說明', 'select', { options: ['全新未拆', '外盒小壓痕', '盒損（內容物完好）'] })],
    presets: [{ label: '全新未拆', priceDelta: 0 }, { label: '盒損（內容物完好）', priceDelta: -150 }], note: '景品為遊樂場夾娃娃機等通路的獎品版本，非一般零售版，盒況請以選項說明為準。' },
  { code: 'kit', name: '組裝模型', family: 'toy', fields: [F('scale', '比例', 'select', { options: ['1/144', '1/100', '1/72', '1/60', '1/700', '無比例'] }), F('grade', '難度', 'select', { options: ['入門', '中階', '進階'] }),
    F('parts', '零件數', 'number', { unit: '件' }), F('glue', '需要膠水', 'bool')], presets: [], note: '' },
  { code: 'sofubi', name: '軟膠', family: 'toy', fields: [F('height', '高度', 'number', { unit: 'cm' }), F('joints', '可動部位', 'text', { hint: '例如：頭、雙手、尾巴' }), F('glow', '夜光件', 'bool')],
    presets: [{ label: '標準配色', priceDelta: 0 }, { label: '夜光限定色', priceDelta: 400 }], note: '' },
  { code: 'diecast', name: '合金', family: 'toy', fields: [F('scale', '比例'), F('weight', '重量', 'number', { unit: 'g' }), F('height', '高度', 'number', { unit: 'cm' })], presets: [], note: '' },
  { code: 'blindbox', name: '盲盒／扭蛋', family: 'toy', fields: [F('kinds', '全套款數', 'number', { unit: '款' }), F('secret', '隱藏款', 'text', { hint: '例如：1 款（夜光）' }), F('odds', '隱藏款機率', 'text', { hint: '例如 1/48' }), F('perBox', '一盒入數', 'number', { unit: '入' })],
    presets: [{ label: '單抽 1 盒', priceDelta: 0 }, { label: '整盒（不重複全套）', priceDelta: 0 }], note: '盲盒單抽不能指定款式；整盒為全套不重複。' },
  { code: 'plush', name: '絨毛玩偶', family: 'toy', fields: [F('size', '尺寸'), F('washable', '可水洗', 'bool'), F('fill', '填充物', 'text', { hint: '例如 PP 棉' })],
    presets: [{ label: 'S（20 cm）', priceDelta: 0 }, { label: 'M（35 cm）', priceDelta: 300 }, { label: 'L（60 cm）', priceDelta: 800 }], note: '' },
  { code: 'scene', name: '場景配件', family: 'toy', fields: [F('scale', '適用比例'), F('pieces', '件數', 'number', { unit: '件' })], presets: [], note: '' },
  { code: 'case', name: '手機殼', family: 'life', fields: [F('material', '材質', 'select', { options: ['TPU 軟殼', 'PC 硬殼', '防摔氣囊殼'] }), F('magsafe', '支援 MagSafe', 'bool'), F('print', '印刷方式', 'text', { hint: '例如 UV 浮雕印刷' })],
    presets: [{ label: 'iPhone 16', priceDelta: 0 }, { label: 'iPhone 16 Pro', priceDelta: 0 }, { label: 'iPhone 16 Pro Max', priceDelta: 50 }, { label: 'Galaxy S25', priceDelta: 0 }], note: '下單前請確認手機型號，客製印刷商品不接受因型號選錯退換。' },
  { code: 'cup', name: '水杯', family: 'life', fields: [F('capacity', '容量', 'number', { unit: 'ml' }), F('material', '材質', 'select', { options: ['陶瓷', '玻璃', '304 不鏽鋼', 'Tritan 塑膠'] }), F('microwave', '可微波', 'bool'), F('dishwasher', '可用洗碗機', 'bool')],
    presets: [{ label: '原色', priceDelta: 0 }, { label: '夜光色', priceDelta: 80 }], note: '' },
  { code: 'goods', name: '周邊小物', family: 'life', fields: [F('size', '尺寸')], presets: [], note: '' },
  { code: 'other', name: '其他', family: 'other', fields: [], presets: [], note: '' },
]
export const typeName = (types: TypeDef[] | undefined, code: string) => types?.find((t) => t.code === code)?.name ?? (DEFAULT_TYPES.find((t) => t.code === code)?.name ?? code)
const fieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-zA-Z0-9]{0,15}$/, '欄位代號為英文字母開頭，最多 16 碼'),
  label: z.string().trim().min(1, '請輸入欄位名稱').max(12, '欄位名稱最多 12 個字'),
  kind: z.enum(['text', 'number', 'select', 'bool']),
  options: z.array(z.string().trim().min(1).max(30)).max(12).optional(),
  hint: z.string().trim().max(30).optional(),
  unit: z.string().trim().max(6).optional(),
}).refine((f) => f.kind !== 'select' || (f.options?.length ?? 0) >= 2, { message: '單選欄位至少要 2 個選項', path: ['options'] })
export const typeSchema = z.object({
  code: z.string().regex(/^[a-z][a-z0-9_]{1,15}$/, '類型代號為 2～16 碼小寫英文、數字或底線，例如 keychain'),
  name: z.string().trim().min(2, '名稱至少 2 個字').max(12, '名稱最多 12 個字'),
  family: z.enum(Object.keys(TYPE_FAMILIES) as [TypeFamily, ...TypeFamily[]]),
  fields: z.array(fieldSchema).max(10, '專屬欄位最多 10 個').refine((a) => new Set(a.map((f) => f.key)).size === a.length, '欄位代號不能重複'),
  presets: z.array(z.object({ label: z.string().trim().min(1).max(30), priceDelta: z.coerce.number().int().min(-99999).max(99999) })).max(12).default([]),
  note: z.string().trim().max(200).default(''),
})
export const NEWS_CATEGORIES = { news: '公告', event: '活動', release: '新品', restock: '補貨', kuji: '一番賞' } as const
export type NewsCategory = keyof typeof NEWS_CATEGORIES
export const MESSAGE_TOPICS = { order: '訂單問題', kuji: '一番賞', product: '商品詢問', other: '其他' } as const
export type MessageTopic = keyof typeof MESSAGE_TOPICS

/* ------------------------------------------------------------ 集章 */
export const STAMPS = {
  hall_kaiju: { label: '怪獸館', hint: '走進怪獸館' },
  hall_mecha: { label: '機甲館', hint: '走進機甲館' },
  hall_space: { label: '太空館', hint: '走進太空館' },
  hall_gacha: { label: '扭蛋館', hint: '走進扭蛋館' },
  kuji: { label: '一番賞', hint: '抽一次一番賞' },
  egg_vending: { label: '販賣機', hint: '調查街角的販賣機' },
  egg_sign: { label: '霓虹招牌', hint: '調查會閃的霓虹招牌' },
  egg_cat: { label: '屋頂的貓', hint: '找到地圖上的貓' },
} as const
export type StampCode = keyof typeof STAMPS
/** 集滿四館章送的個人優惠碼 */
export const STAMP_REWARD = { value: 150, minSpend: 1000, days: 30 } as const
export const stampSchema = z.object({ code: z.enum(Object.keys(STAMPS) as [StampCode, ...StampCode[]]) })

/* ------------------------------------------------------------ 驗證規則 */
const email = z.string().trim().toLowerCase().email('電子信箱格式不正確').max(120)
const password = z.string().min(8, '密碼至少 8 個字元').max(64, '密碼最多 64 個字元')
  .regex(/[A-Za-z]/, '密碼需包含英文字母').regex(/\d/, '密碼需包含數字')
const phone = z.string().trim().regex(/^09\d{2}-?\d{3}-?\d{3}$/, '手機格式不正確，例如 0912-345-678')
const name = z.string().trim().min(2, '請輸入姓名').max(20, '姓名最多 20 個字')
const address = z.string().trim().min(6, '請輸入完整地址').max(120, '地址最多 120 個字')
const id = z.coerce.number().int().positive()

export const loginSchema = z.object({ email, password: z.string().min(1, '請輸入密碼').max(128), remember: z.boolean().optional(), owner: z.boolean().optional() })
export const registerSchema = z.object({
  email, password, confirm: z.string(), name,
  agree: z.literal(true, { message: '請先閱讀並同意服務條款' }),
}).refine((d) => d.confirm === d.password, { message: '兩次輸入的密碼不一樣', path: ['confirm'] })
export const profileSchema = z.object({ name, phone: z.union([phone, z.literal('')]), address: z.union([address, z.literal('')]) })
export const changePasswordSchema = z.object({ current: z.string().min(1, '請輸入目前密碼'), next: password, confirm: z.string() })
  .refine((d) => d.confirm === d.next, { message: '兩次輸入的密碼不一樣', path: ['confirm'] })
  .refine((d) => d.current !== d.next, { message: '新密碼不能跟目前密碼一樣', path: ['next'] })

export const cartSetSchema = z.object({ productId: id, optionId: z.coerce.number().int().min(0).default(0), qty: z.coerce.number().int().min(0).max(MAX_QTY, `每樣商品最多 ${MAX_QTY} 件`) })
export const cartMergeSchema = z.object({ items: z.array(z.object({ productId: id, optionId: z.coerce.number().int().min(0).default(0), qty: z.coerce.number().int().min(1).max(MAX_QTY) })).max(50) })
export const couponCheckSchema = z.object({ code: z.string().trim().toUpperCase().min(1, '請輸入優惠碼').max(20) })
const shipInfo = {
  shipMethod: z.enum(['home', 'store'], { message: '請選擇運送方式' }),
  recipient: name, phone, address,
  note: z.string().trim().max(120, '備註最多 120 個字').default(''),
}
export const checkoutSchema = z.object({ ...shipInfo, coupon: z.string().trim().toUpperCase().max(20).default('') })
export const paySchema = z.object({ card: z.literal('test', { message: '示範環境只能使用模擬付款' }) })
export const kujiDrawSchema = z.object({ count: z.coerce.number().int().refine((n) => (DRAW_COUNTS as readonly number[]).includes(n), '抽數只能選 1、3、5、10'), version: z.coerce.number().int().min(0) })
export const shipPrizesSchema = z.object({ ids: z.array(id).min(1, '請先勾選要出貨的賞品').max(100), ...shipInfo })

/* 後台 */
const optionSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  label: z.string().trim().min(1, '請輸入選項名稱').max(30, '選項名稱最多 30 個字'),
  priceDelta: z.coerce.number().int().min(-99999).max(99999),
  stock: z.coerce.number().int().min(0, '庫存不能是負數').max(9999),
})
export const productSchema = z.object({
  hall: z.enum(HALLS, { message: '請選擇主題館' }),
  type: z.string().regex(/^[a-z][a-z0-9_]{1,15}$/, '請選擇商品類型'),
  customSpecs: z.array(z.tuple([z.string().trim().min(1, '請輸入名稱').max(12, '名稱最多 12 個字'), z.string().trim().min(1, '請輸入內容').max(60, '內容最多 60 個字')])).max(8, '自訂規格最多 8 行').default([]),
  specs: z.record(z.string().max(16), z.union([z.string().trim().max(40), z.number(), z.boolean()])).default({}),
  options: z.array(optionSchema).max(12, '選項最多 12 個').default([]),
  releaseAt: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式不正確'), z.literal('')]).default(''),
  name: z.string().trim().min(2, '商品名稱至少 2 個字').max(40, '最多 40 個字'),
  series: z.string().trim().max(30).default(''),
  price: z.coerce.number().int().min(10, '價格至少 10 元').max(99999, '價格最多 99,999 元'),
  /** 特價：留空代表不特價；截止時間留空代表不限期 */
  salePrice: z.union([z.coerce.number().int().min(1, '特價至少 1 元'), z.literal('')]).default(''),
  saleEndsAt: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, '請選擇特價截止時間'), z.literal('')]).default(''),
  featured: z.boolean().default(false),
  imageId: z.union([z.coerce.number().int().positive(), z.null()]).default(null),
  art: z.object({ kind: z.string().max(16), seed: z.coerce.number().int().min(0).max(999999), palette: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(4).optional(), photo: PHOTO_PATH.optional() }),
  stock: z.coerce.number().int().min(0, '庫存不能是負數').max(9999),
  badge: z.enum(['', 'new', 'limited', 'preorder', 'hot']).default(''),
  age: z.string().trim().max(10).default(''),
  size: z.string().trim().max(30).default(''),
  material: z.string().trim().max(30).default(''),
  summary: z.string().trim().min(4, '一句話介紹至少 4 個字').max(80, '最多 80 個字'),
  description: z.string().trim().min(10, '商品介紹至少 10 個字').max(800, '最多 800 個字'),
  stats: z.record(z.string(), z.union([z.string().max(20), z.number()])).default({}),
  status: z.enum(['active', 'hidden']),
}).refine((d) => d.salePrice === '' || d.salePrice < d.price, { message: '特價要低於原價', path: ['salePrice'] })
  .refine((d) => new Set(d.options.map((o) => o.label)).size === d.options.length, { message: '選項名稱不能重複', path: ['options'] })
  .refine((d) => d.options.every((o) => priceOfOption(d.salePrice === '' ? d.price : d.salePrice, o.priceDelta) >= 1), { message: '加價後的價格至少要 1 元', path: ['options'] })
export const priceOfOption = (base: number, delta: number) => base + delta
export const stockSchema = z.object({ delta: z.coerce.number().int().min(-9999).max(9999).refine((n) => n !== 0, '請輸入要增減的數量') })
export const orderStatusSchema = z.object({
  status: z.enum(['shipped', 'delivered', 'cancelled']),
  trackingNo: z.string().trim().max(20).optional(),
})
export const kujiBoxStatusSchema = z.object({ status: z.enum(['open', 'closed']) })
export const kujiRestockSchema = z.object({ prizeId: id, qty: z.coerce.number().int().min(1, '至少補 1 籤').max(200) })
export const couponSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/, '優惠碼為 3～20 個英文字母或數字'),
  kind: z.enum(['amount', 'percent']),
  value: z.coerce.number().int().min(1, '請輸入折扣'),
  minSpend: z.coerce.number().int().min(0).max(99999).default(0),
  usageLimit: z.coerce.number().int().min(0).max(99999).default(0),
  expiresAt: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal('')]).default(''),
  active: z.boolean(),
}).refine((d) => d.kind !== 'percent' || d.value <= 90, { message: '百分比折扣最多 90%', path: ['value'] })
export const userStatusSchema = z.object({ status: z.enum(['active', 'suspended']) })
export const newsSchema = z.object({
  category: z.enum(Object.keys(NEWS_CATEGORIES) as [NewsCategory, ...NewsCategory[]]),
  title: z.string().trim().min(4, '標題至少 4 個字').max(60, '標題最多 60 個字'),
  summary: z.string().trim().max(140, '摘要最多 140 個字').default(''),
  body: z.string().trim().min(10, '內文至少 10 個字').max(3000, '內文最多 3,000 個字'),
  hall: z.union([z.enum(HALLS), z.literal('')]).default(''),
  link: z.union([z.string().trim().regex(/^\/(?!\/)[A-Za-z0-9/_?=&#.-]{0,119}$/, '連結請填站內路徑，例如 /hall/kaiju'), z.literal('')]).default(''),
  pinned: z.boolean().default(false),
  status: z.enum(['published', 'draft']),
  publishAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, '請選擇發布時間'),
})
export const reviewSchema = z.object({ rating: z.coerce.number().int().min(1, '請選擇星數').max(5), body: z.string().trim().max(400, '最多 400 個字').default('') })
export const reviewStatusSchema = z.object({ status: z.enum(['visible', 'hidden']) })
export const contactSchema = z.object({
  name, email, topic: z.enum(Object.keys(MESSAGE_TOPICS) as [MessageTopic, ...MessageTopic[]], { message: '請選擇問題類型' }),
  orderNo: z.union([z.string().trim().toUpperCase().regex(/^PT\d{10,12}$/, '訂單編號格式不正確，例如 PT2612160001'), z.literal('')]).default(''),
  body: z.string().trim().min(10, '內容至少 10 個字').max(1000, '內容最多 1,000 個字'),
  // 隱藏欄位（防機器人）：有填就假裝成功、不存，所以這裡不能擋，否則機器人會知道被抓到
  website: z.string().max(500).optional(),
})
export const replySchema = z.object({ reply: z.string().trim().min(2, '請輸入回覆內容').max(1000), status: z.enum(['new', 'done']) })

/* ------------------------------------------------------------ 型別 */
export interface Me { email: string; name: string; phone: string; address: string; role: Role; createdAt: string }
export interface Paged<T> { data: T[]; total: number; page: number; pages: number; per: number; counts?: Record<string, number> }
/** 像素圖產生參數：kind 決定畫哪一種玩具，seed 決定細節，palette 為主色 */
/** 商品示範照片：只允許站內 /photos/ 底下的 webp（不能指到外部網址） */
export interface Art { kind: string; seed: number; palette?: string[]; photo?: string }
export interface ProductCard {
  id: number; sku: string; hall: Hall; name: string; series: string
  /** price 為原價；salePrice 有值代表目前特價中（已由伺服器判斷是否過期） */
  price: number; salePrice: number | null; saleEndsAt: string | null; featured: boolean
  stock: number; sold: number; badge: Badge; summary: string; art: Art; image: string | null
  type: ProductType; releaseAt: string | null; rating: number; reviews: number; hasOptions: boolean
}
/** 實際售價 */
export const priceOf = (p: { price: number; salePrice: number | null }) => p.salePrice ?? p.price
export const discountPct = (p: { price: number; salePrice: number | null }) => (p.salePrice ? Math.round((1 - p.salePrice / p.price) * 100) : 0)
export interface ProductOption { id: number; label: string; priceDelta: number; stock: number }
export interface ProductDetail extends ProductCard {
  age: string; size: string; material: string; description: string; stats: Record<string, string | number>; status: string; favorite?: boolean
  specs: Record<string, string | number | boolean>; options: ProductOption[]; customSpecs: [string, string][]
  typeInfo?: TypeDef
  /** 目前登入者：是否登記了到貨通知、能不能寫評價（買過）、自己的評價 */
  alert?: boolean; canReview?: boolean
}
export interface Review { id: number; rating: number; body: string; name: string; createdAt: string; mine?: boolean; status?: string }
export interface NewsItem { id: number; category: NewsCategory; title: string; summary: string; body?: string; hall: Hall | ''; link: string; pinned: boolean; publishAt: string; status?: string }
export interface Notice { id: number; kind: string; text: string; link: string; read: boolean; createdAt: string }
export interface KujiPrize { id: number; tier: KujiTier; name: string; spec: string; qtyTotal: number; qtyLeft: number; art: Art }
export interface KujiBox {
  id: number; hall: Hall; name: string; tagline: string; price: number; status: KujiStatus; maxPerDraw: number; version: number
  total: number; left: number; prizes: KujiPrize[]
}
export interface DrawResult { ticketNo: number; prize: KujiPrize; lastOne?: boolean }
