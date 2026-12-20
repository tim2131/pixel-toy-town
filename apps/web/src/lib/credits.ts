// 素材來源：第三方 3D 模型與商品示意照片的作者、出處與授權（素材來源頁與商品頁共用）
// 商品都是虛構的，照片只是「這類商品大概長這樣」的示意；原創角色（荒頸獸、VX-07 系列）用我們改作的 3D 模型棚拍。

export interface ModelCredit { title: string; author: string; url: string; license: string; licenseUrl: string; use: string }
export interface PhotoCredit { file: string; product: string; author: string; source: 'Unsplash' | 'Wikimedia Commons' | '本站 3D 棚拍'; url?: string; license: string; licenseUrl?: string; note?: string }

const CC_BY_4 = 'https://creativecommons.org/licenses/by/4.0/'
const CC_BY_SA_4 = 'https://creativecommons.org/licenses/by-sa/4.0/'
const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/'
const UNSPLASH = 'https://unsplash.com/license'
const PD = 'https://creativecommons.org/publicdomain/mark/1.0/'

export const MODEL_CREDITS: ModelCredit[] = [
  { title: 'Tyrant King - Tyrannosaurus', author: 'Marcel Schanz', url: 'https://sketchfab.com/3d-models/tyrant-king-tyrannosaurus-6465a297fa784598adc49f6e0042d449', license: 'CC BY 4.0', licenseUrl: CC_BY_4, use: '荒頸獸的身體（改成巨獸體型、加上背棘與白眼、重新綁定動畫與打光）' },
  { title: 'Muscular Lizardman', author: 'Roch', url: 'https://sketchfab.com/3d-models/muscular-lizardman-a4daa89bdf204a9cb04f23b18fa1e0c9', license: 'CC BY 4.0', licenseUrl: CC_BY_4, use: '荒頸獸的手臂（移植、重新擺放、手指彎成爪）' },
  { title: 'Light Assault Mech', author: 'Lagst', url: 'https://sketchfab.com/3d-models/light-assault-mech-d1ca5065b5184646bc7028597d0ce049', license: 'CC BY 4.0', licenseUrl: CC_BY_4, use: 'VX-07 系列機體（重新塗裝、修正骨架、重新打光、加上感測器眼；用於機甲館商品示意照與機甲館頁首、開場的格納庫場景，場景本身為原創）' },
]

const U = (file: string, product: string, author: string, id: string, note?: string): PhotoCredit =>
  ({ file, product, author, source: 'Unsplash', url: `https://unsplash.com/photos/${id}`, license: 'Unsplash License', licenseUrl: UNSPLASH, note })
const C = (file: string, product: string, author: string, title: string, license: string, licenseUrl: string, note?: string): PhotoCredit =>
  ({ file, product, author, source: 'Wikimedia Commons', url: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title.replace(/ /g, '_'))}`, license, licenseUrl, note })
const R = (file: string, product: string, note: string): PhotoCredit =>
  ({ file, product, author: '8 Bit 玩具（AI 協作）', source: '本站 3D 棚拍', license: '依所用 3D 模型的 CC BY 4.0', note })

export const PHOTO_CREDITS: PhotoCredit[] = [
  R('rudo-figure', '荒頸獸 RUDO 軟膠', '怪獸館同一份設定的荒頸獸影格，加上展示底座與怪獸館背景'),
  R('rudo-bust', '荒頸獸 RUDO 1/350 GK 胸像', '同一份設定的近拍，切成胸像放在瓦礫造型台上'),
  U('phone-case', '荒頸獸手機殼', 'Grysell Alvarez', 'FQXbLmlmvWY'),
  U('mug', '廢墟號外馬克杯', 'Bec R.', '6TjDbd5PNTU'),
  U('maru', '渦潮甲獸 MARU', 'Snapmaker 3D Printer', '-z6kod3tCPc'),
  U('hotaru', '燈籠鰭獸 HOTARU', 'Adrian Siaril', 'UDj7sLCg8bM'),
  U('ganro', '熔岩犀角獸 GANRO', 'Alex de Koning', 'M_y-o2qT4zg'),
  U('susu', '灰燼翼獸 SUSU', 'Dinu J Nair', 'afMlIdI0xBQ'),
  U('bolt', '齒輪甲蟲 BOLT', 'wattana phuangphila', 'BelNZ1hW3aU'),
  U('rail', '鐵橋爬行獸 RAIL', 'Daniel Romero', '1GK0oBlsIeY'),
  U('ruin-diorama', '崩落大樓場景組', 'Đào Hiếu', 'A2322nuvALE'),
  U('searchlight', '探照燈與防空洞配件包', 'Zihao Wang', 'p5N6wP8yIrI'),
  R('vx07', 'VX-07 先鋒號', '用 Light Assault Mech 3D 模型（白灰塗裝）算圖，合成到機甲館機庫'),
  R('vx07s', 'VX-07S 先鋒號 夜戰型', '同上，黑綠夜戰塗裝'),
  U('tank-head', 'TANK-HEAD 掘進者', 'Matias Luge', 'AjNUBdD278E'),
  U('crane9', '起重型工兵機 CRANE-9', 'Beequip', 'rz-1eFgP11w'),
  R('swift', '燕型偵察機 SWIFT', '同上，鈷藍偵察塗裝'),
  U('drones', '蜂鳥無人機群（3 機組）', 'Cole Freeman', 'V450MkI-Pl4'),
  U('beam-cannon', '重型光束砲配件組', 'Matias Luge', 'rfG1wWJeju4'),
  R('vx07-prize', 'VX-07 景品公仔「出擊姿勢」', '同上，出擊姿勢、PVC 亮面材質'),
  R('hangar-rack', '格納庫整備架', '同上，搭配本站自製的整備架模型'),
  C('luna1', '月面登陸艇 LUNA-1', 'White House Gift Unit（美國國家檔案館，經 DPLA）', 'Apollo Lunar Module Scale Model - DPLA - 176d26ab6a592a6b9b44f16b68c91bb7 (page 1).jpg', '公有領域', PD),
  C('rover', '月球車與太空人組', 'San Diego Air & Space Museum Archives', '032911geh001 Curatorial Collection Image - Model, Lunar Electric Rover; 1-16 th scale Built by Proteus-Demensional Technologies ; Vista, CA LOAN (53897971634).jpg', '公有領域', PD),
  C('echo', '探測衛星 ECHO', 'NASA', 'Juno spacecraft model 1.png', '公有領域', PD),
  U('nebula-lamp', '星雲投影燈', '5010', 'sX-FEGQmsmU'),
  U('orion-x', '巡航艦 ORION-X', 'Anirban Haldar', 'tgz8Eo9qU0w'),
  C('shuttle', '小型穿梭機', 'F1fans', 'Space Shuttle Toy 2.jpg', 'CC BY 4.0', CC_BY_4),
  C('orrery', '行星軌道儀', 'Science Museum Group', 'Orrery designed by William Pearson, made by Robert Fidler,1813-1822.jpg', 'CC BY-SA 4.0', CC_BY_SA_4, '改作後的宣傳圖同樣以 CC BY-SA 4.0 釋出'),
  C('orbit7', '軌道站 ORBIT-7 發光模型', 'Motokoka', 'International Space Station (1 100th model).jpg', 'CC BY-SA 4.0', CC_BY_SA_4, '改作後的宣傳圖同樣以 CC BY-SA 4.0 釋出'),
  U('astronaut', '太空人景品 坐姿公仔', 'Aditya Sethia', 'fVL-oDp8wF4'),
  C('puzzle', '夜光星座拼圖 500 片', 'Profpcde', 'Red jigsaw puzzle pieces 2.jpg', 'CC0', CC0, '重新上色成夜空，加上發光星座'),
  U('pudding-bear', '布丁小熊扭蛋', 'Barrett Ward', '1qQx3LHaYGg'),
  U('macaron-bunny', '馬卡龍兔盲盒', 'Md Ishak Rahman', 'aNyMQEW-L1o'),
  U('mini-food', '迷你雞排攤扭蛋', 'Faith Lee', '2-LnJg1dldw'),
  U('boba-charm', '珍奶小精靈吊飾', 'Tao Liu', 'mIey2wXQDPY'),
  U('pajama-box', '睡衣精靈盲盒', 'Egor Komarov', 'h8vPaYrKQYg'),
  U('plush', '抱枕精靈', 'Izabelly Marques', '8xpfM2QHJSE'),
  U('rice-cooker', '迷你電鍋扭蛋', 'MChe Lee', 'UFs77dHcxQc', '正面品牌標誌已打霧'),
  U('retro-tv', '復古電視盲盒', 'Ajeet Mestry', 'UBhpOIHnazM'),
]
