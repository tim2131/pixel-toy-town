-- 示範公告不再過期：之前建立的示範環境也一起換掉（日期照那則公告發布的那天推算；自己改過標題的不動）
UPDATE news SET
  title = '倉庫盤點出貨公告',
  summary = CONCAT(DATE_FORMAT(publish_at + INTERVAL 80 HOUR, '%c/%e'), '～', DATE_FORMAT(publish_at + INTERVAL 104 HOUR, '%c/%e'), ' 倉庫盤點，期間訂單將於 ', DATE_FORMAT(publish_at + INTERVAL 128 HOUR, '%c/%e'), ' 起依序出貨。'),
  body = CONCAT('倉庫預計在 ', DATE_FORMAT(publish_at + INTERVAL 80 HOUR, '%c/%e'), '～', DATE_FORMAT(publish_at + INTERVAL 104 HOUR, '%c/%e'), ' 盤點，這兩天成立的訂單，將於 ', DATE_FORMAT(publish_at + INTERVAL 128 HOUR, '%c/%e'), ' 起依付款順序出貨。一番賞賞品申請出貨的時程相同。\n\n造成不便敬請見諒！')
WHERE title = '年末出貨時程公告';
UPDATE news SET title = '扭蛋館本季限定：睡衣精靈夜光版隱藏款' WHERE title = '扭蛋館冬季限定：睡衣精靈夜光版隱藏款';
