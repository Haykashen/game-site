ALTER TYPE "NotificationType" ADD VALUE 'deal_completed';
ALTER TYPE "NotificationType" ADD VALUE 'deal_cancelled';
ALTER TABLE deals ADD COLUMN entry_title TEXT NOT NULL DEFAULT '',
  ADD COLUMN cancelled_at TIMESTAMP(3), ADD COLUMN cancelled_by_id UUID,
  ADD COLUMN cancellation_reason TEXT;
UPDATE deals SET entry_title = market_entries.title FROM market_entries WHERE deals.market_entry_id = market_entries.id;
UPDATE market_entries AS entry SET status_id = md5('Listing:closed')::uuid, sold_at = NULL
  FROM deals AS deal JOIN statuses AS state ON state.id = deal.status_id
  WHERE deal.market_entry_id = entry.id AND state.entity = 'Deal' AND state.code = 'pending'
    AND entry.kind = 'listing' AND entry.status_id = md5('Listing:sold')::uuid;
DROP INDEX deals_market_entry_id_key;
CREATE INDEX deals_market_entry_id_idx ON deals(market_entry_id);
-- Cancelled attempts remain in history; only one non-cancelled deal may claim a lot.
-- Status identity is fixed by the unified directory's database guard.
CREATE UNIQUE INDEX deals_open_entry_key ON deals(market_entry_id)
  WHERE status_id <> md5('Deal:cancelled')::uuid;
ALTER TABLE deals DROP CONSTRAINT deals_market_entry_id_fkey;
ALTER TABLE deals ADD CONSTRAINT deals_market_entry_id_fkey FOREIGN KEY(market_entry_id) REFERENCES market_entries(id) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE deals ADD CONSTRAINT deals_cancellation_actor_check CHECK (cancelled_by_id IS NULL OR cancelled_by_id IN (buyer_id, seller_id));
-- Existing completed deals and reviews remain completed; no retrospective confirmation is invented.
