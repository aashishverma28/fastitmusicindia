import type { PoolClient } from "pg";
import { queryCreatorOne } from "./db";

export const MINIMUM_PAYOUT_THRESHOLD_INR = 1000;

export interface CreatorBalanceSummary {
  lifetimeRoyaltiesInr: number;
  usedPayoutsInr: number;
  unrecoupedAdvanceInr: number;
  payableBalanceInr: number;
}

export async function getCreatorBalanceSummary(
  creatorId: number,
  client?: PoolClient
): Promise<CreatorBalanceSummary> {
  const sql = `
    SELECT
      COALESCE((
        SELECT SUM(amount_inr) FROM creators.royalty_entries WHERE creator_id = $1
      ), 0)::float8 AS lifetime_royalties,
      COALESCE((
        SELECT SUM(amount_inr) FROM creators.payout_requests
        WHERE creator_id = $1 AND status IN ('requested', 'processing', 'paid')
      ), 0)::float8 AS used_payouts,
      COALESCE((
        SELECT SUM(GREATEST(advance_amount_inr - recouped_inr, 0))
        FROM creators.advance_recoupments
        WHERE creator_id = $1 AND status = 'recouping'
      ), 0)::float8 AS unrecouped_advance
  `;

  const row = client
    ? (
        await client.query<{
          lifetime_royalties: number;
          used_payouts: number;
          unrecouped_advance: number;
        }>(sql, [creatorId])
      ).rows[0]
    : await queryCreatorOne<{
        lifetime_royalties: number;
        used_payouts: number;
        unrecouped_advance: number;
      }>(sql, [creatorId]);

  const lifetimeRoyaltiesInr = Number(row?.lifetime_royalties ?? 0);
  const usedPayoutsInr = Number(row?.used_payouts ?? 0);
  const unrecoupedAdvanceInr = Number(row?.unrecouped_advance ?? 0);
  const payableBalanceInr = Math.max(
    0,
    lifetimeRoyaltiesInr - usedPayoutsInr - unrecoupedAdvanceInr
  );

  return {
    lifetimeRoyaltiesInr,
    usedPayoutsInr,
    unrecoupedAdvanceInr,
    payableBalanceInr,
  };
}
