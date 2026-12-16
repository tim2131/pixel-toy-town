-- 像素玩具城：每位訪客一個沙盒（示範資料各自獨立），所有資料表都掛在沙盒底下，沙盒刪除時連鎖刪除

CREATE TABLE sandboxes (
  id CHAR(22) NOT NULL PRIMARY KEY,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ip_hash CHAR(16) NOT NULL,
  permanent TINYINT(1) NOT NULL DEFAULT 0,
  KEY idx_last_seen (last_seen_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE counters (
  k VARCHAR(20) NOT NULL PRIMARY KEY,
  n BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE users (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  email VARCHAR(120) NOT NULL,
  name VARCHAR(20) NOT NULL,
  phone VARCHAR(16) NOT NULL DEFAULT '',
  address VARCHAR(120) NOT NULL DEFAULT '',
  password_hash VARCHAR(80) NOT NULL,
  role VARCHAR(8) NOT NULL DEFAULT 'member',
  status VARCHAR(10) NOT NULL DEFAULT 'active',
  token_version INT NOT NULL DEFAULT 0,
  failed_attempts TINYINT NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_email (sandbox_id, email),
  KEY idx_users_role (sandbox_id, role),
  CONSTRAINT fk_users_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 商品：hall 為主題館代號（kaiju／mecha／space／gacha），stats 為各館專屬數值，art 為像素圖產生參數
-- 上傳的商品圖片（存在資料庫，避免依賴主機硬碟；只接受 JPEG／PNG／WebP，大小有上限）
CREATE TABLE images (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  mime VARCHAR(16) NOT NULL,
  bytes MEDIUMBLOB NOT NULL,
  size INT NOT NULL,
  sha CHAR(16) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_images_sandbox (sandbox_id),
  CONSTRAINT fk_images_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE products (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  sku VARCHAR(16) NOT NULL,
  hall VARCHAR(8) NOT NULL,
  type VARCHAR(10) NOT NULL DEFAULT 'figure',
  name VARCHAR(40) NOT NULL,
  series VARCHAR(30) NOT NULL DEFAULT '',
  price INT NOT NULL,
  sale_price INT NULL,
  sale_ends_at DATETIME NULL,
  featured TINYINT(1) NOT NULL DEFAULT 0,
  stock INT NOT NULL DEFAULT 0,
  sold INT NOT NULL DEFAULT 0,
  badge VARCHAR(10) NOT NULL DEFAULT '',
  image_id INT NULL,
  age VARCHAR(10) NOT NULL DEFAULT '',
  size VARCHAR(30) NOT NULL DEFAULT '',
  material VARCHAR(30) NOT NULL DEFAULT '',
  summary VARCHAR(80) NOT NULL DEFAULT '',
  description VARCHAR(800) NOT NULL DEFAULT '',
  stats JSON NULL,
  specs JSON NULL,
  custom_specs JSON NULL,
  art JSON NULL,
  status VARCHAR(8) NOT NULL DEFAULT 'active',
  release_at DATE NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_products_sku (sandbox_id, sku),
  KEY idx_products_hall (sandbox_id, hall, status),
  KEY idx_products_featured (sandbox_id, featured),
  KEY idx_products_type (sandbox_id, type),
  KEY idx_products_release (sandbox_id, release_at),
  CONSTRAINT fk_products_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 商品類型：後台可新增；fields 決定上架表單的專屬欄位，presets 為預設購買選項
CREATE TABLE product_types (
  sandbox_id CHAR(22) NOT NULL,
  code VARCHAR(16) NOT NULL,
  name VARCHAR(12) NOT NULL,
  family VARCHAR(8) NOT NULL DEFAULT 'toy',
  fields JSON NULL,
  presets JSON NULL,
  note VARCHAR(200) NOT NULL DEFAULT '',
  sort INT NOT NULL DEFAULT 0,
  PRIMARY KEY (sandbox_id, code),
  CONSTRAINT fk_types_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 購買選項（例如 GK：白模／代工塗裝；景品：全新／盒損；盲盒：單抽／整盒），各自有加價與庫存
CREATE TABLE product_options (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  product_id INT NOT NULL,
  label VARCHAR(30) NOT NULL,
  price_delta INT NOT NULL DEFAULT 0,
  stock INT NOT NULL DEFAULT 0,
  sold INT NOT NULL DEFAULT 0,
  sort INT NOT NULL DEFAULT 0,
  KEY idx_options_product (product_id, sort),
  CONSTRAINT fk_options_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_options_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE cart_items (
  sandbox_id CHAR(22) NOT NULL,
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  option_id INT NOT NULL DEFAULT 0,
  qty INT NOT NULL,
  added_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id, option_id),
  CONSTRAINT fk_cart_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE favorites (
  sandbox_id CHAR(22) NOT NULL,
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id),
  CONSTRAINT fk_fav_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_fav_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_fav_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE coupons (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  code VARCHAR(20) NOT NULL,
  -- 有值代表個人專屬優惠碼（例如集章獎勵），只有該會員可以使用
  user_id INT NULL,
  kind VARCHAR(8) NOT NULL,
  value INT NOT NULL,
  min_spend INT NOT NULL DEFAULT 0,
  usage_limit INT NOT NULL DEFAULT 0,
  used INT NOT NULL DEFAULT 0,
  expires_at DATE NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_coupon_code (sandbox_id, code),
  CONSTRAINT fk_coupons_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 訂單：kind = shop（購物）／kuji（一番賞抽籤）／ship（賞品出貨）
CREATE TABLE orders (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  no VARCHAR(20) NOT NULL,
  user_id INT NOT NULL,
  kind VARCHAR(6) NOT NULL DEFAULT 'shop',
  status VARCHAR(10) NOT NULL DEFAULT 'pending',
  subtotal INT NOT NULL DEFAULT 0,
  shipping_fee INT NOT NULL DEFAULT 0,
  discount INT NOT NULL DEFAULT 0,
  total INT NOT NULL DEFAULT 0,
  coupon_code VARCHAR(20) NOT NULL DEFAULT '',
  ship_method VARCHAR(6) NOT NULL DEFAULT '',
  recipient VARCHAR(20) NOT NULL DEFAULT '',
  phone VARCHAR(16) NOT NULL DEFAULT '',
  address VARCHAR(120) NOT NULL DEFAULT '',
  note VARCHAR(120) NOT NULL DEFAULT '',
  tracking_no VARCHAR(20) NOT NULL DEFAULT '',
  paid_at DATETIME NULL,
  shipped_at DATETIME NULL,
  delivered_at DATETIME NULL,
  cancelled_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_orders_no (sandbox_id, no),
  KEY idx_orders_user (sandbox_id, user_id, created_at),
  KEY idx_orders_status (sandbox_id, status, created_at),
  CONSTRAINT fk_orders_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_items (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  order_id INT NOT NULL,
  product_id INT NULL,
  option_id INT NULL,
  option_label VARCHAR(30) NOT NULL DEFAULT '',
  hall VARCHAR(8) NOT NULL DEFAULT '',
  name VARCHAR(60) NOT NULL,
  price INT NOT NULL,
  qty INT NOT NULL,
  KEY idx_items_order (order_id),
  KEY idx_items_product (sandbox_id, product_id),
  CONSTRAINT fk_items_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 一番賞：賞池（box）→ 賞別（prize，含剩餘數量）→ 每一抽的紀錄（draw，也是會員的賞品櫃）
CREATE TABLE kuji_boxes (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  hall VARCHAR(8) NOT NULL,
  name VARCHAR(40) NOT NULL,
  tagline VARCHAR(60) NOT NULL DEFAULT '',
  price INT NOT NULL,
  status VARCHAR(8) NOT NULL DEFAULT 'open',
  max_per_draw INT NOT NULL DEFAULT 10,
  version INT NOT NULL DEFAULT 0,
  opened_at DATETIME NULL,
  closed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_kuji_hall (sandbox_id, hall, status),
  CONSTRAINT fk_kuji_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE kuji_prizes (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  box_id INT NOT NULL,
  tier VARCHAR(4) NOT NULL,
  name VARCHAR(40) NOT NULL,
  spec VARCHAR(40) NOT NULL DEFAULT '',
  qty_total INT NOT NULL,
  qty_left INT NOT NULL,
  art JSON NULL,
  sort INT NOT NULL DEFAULT 0,
  KEY idx_prizes_box (box_id, sort),
  CONSTRAINT fk_prizes_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_prizes_box FOREIGN KEY (box_id) REFERENCES kuji_boxes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE kuji_draws (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  box_id INT NOT NULL,
  prize_id INT NOT NULL,
  user_id INT NOT NULL,
  order_id INT NULL,
  ticket_no INT NOT NULL,
  batch CHAR(12) NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'kept',
  ship_order_id INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_draws_user (sandbox_id, user_id, status),
  KEY idx_draws_box (box_id, created_at),
  KEY idx_draws_batch (sandbox_id, batch),
  CONSTRAINT fk_draws_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_draws_box FOREIGN KEY (box_id) REFERENCES kuji_boxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_draws_prize FOREIGN KEY (prize_id) REFERENCES kuji_prizes (id) ON DELETE CASCADE,
  CONSTRAINT fk_draws_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 集章：逛過四館、抽過一番賞、找到地圖彩蛋
CREATE TABLE stamps (
  sandbox_id CHAR(22) NOT NULL,
  user_id INT NOT NULL,
  code VARCHAR(16) NOT NULL,
  earned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, code),
  CONSTRAINT fk_stamps_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_stamps_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_logs (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  user_id INT NULL,
  action VARCHAR(16) NOT NULL,
  target VARCHAR(60) NOT NULL,
  detail VARCHAR(200) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_logs_sandbox (sandbox_id, created_at),
  CONSTRAINT fk_logs_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
