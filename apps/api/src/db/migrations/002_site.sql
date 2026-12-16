-- 完整上線所需的其他功能：發售日、最新消息、商品評價、到貨通知、站內通知、客服信箱

-- 最新消息／活動公告：可置頂、可排程（publish_at 之後才在前台出現）
CREATE TABLE news (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  category VARCHAR(10) NOT NULL DEFAULT 'news',
  title VARCHAR(60) NOT NULL,
  summary VARCHAR(140) NOT NULL DEFAULT '',
  body VARCHAR(3000) NOT NULL DEFAULT '',
  hall VARCHAR(8) NOT NULL DEFAULT '',
  link VARCHAR(120) NOT NULL DEFAULT '',
  pinned TINYINT(1) NOT NULL DEFAULT 0,
  status VARCHAR(10) NOT NULL DEFAULT 'published',
  publish_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_news_pub (sandbox_id, status, publish_at),
  CONSTRAINT fk_news_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 商品評價：買過（已付款以上）才能評；一人一商品一則，可修改；後台可隱藏
CREATE TABLE reviews (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  product_id INT NOT NULL,
  user_id INT NOT NULL,
  rating TINYINT NOT NULL,
  body VARCHAR(400) NOT NULL DEFAULT '',
  status VARCHAR(8) NOT NULL DEFAULT 'visible',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_reviews (product_id, user_id),
  KEY idx_reviews_product (sandbox_id, product_id, status),
  CONSTRAINT fk_reviews_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 到貨通知登記：補貨時寫入站內通知並標記 notified_at
CREATE TABLE restock_alerts (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  product_id INT NOT NULL,
  user_id INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  notified_at DATETIME NULL,
  UNIQUE KEY uq_restock (product_id, user_id),
  CONSTRAINT fk_restock_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_restock_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT fk_restock_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 站內通知（到貨、出貨、客服回覆、集章獎勵）
CREATE TABLE notifications (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  user_id INT NOT NULL,
  kind VARCHAR(12) NOT NULL,
  text VARCHAR(120) NOT NULL,
  link VARCHAR(120) NOT NULL DEFAULT '',
  read_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_notes_user (sandbox_id, user_id, read_at),
  CONSTRAINT fk_notes_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_notes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 客服信箱：聯絡我們表單（訪客也能寫），後台回覆並標記處理狀態
CREATE TABLE messages (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sandbox_id CHAR(22) NOT NULL,
  user_id INT NULL,
  name VARCHAR(20) NOT NULL,
  email VARCHAR(120) NOT NULL,
  topic VARCHAR(10) NOT NULL,
  order_no VARCHAR(20) NOT NULL DEFAULT '',
  body VARCHAR(1000) NOT NULL,
  status VARCHAR(8) NOT NULL DEFAULT 'new',
  reply VARCHAR(1000) NOT NULL DEFAULT '',
  replied_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_messages_status (sandbox_id, status, created_at),
  CONSTRAINT fk_messages_sandbox FOREIGN KEY (sandbox_id) REFERENCES sandboxes (id) ON DELETE CASCADE,
  CONSTRAINT fk_messages_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
