import { NextResponse } from "next/server";
import { getAuthenticatedCreator } from "@/data/creators/authSession";
import { queryCreatorDb } from "@/data/creators/db";
import type {
  DspPlatform,
  RoyaltyDspAggregate,
  RoyaltyMonthPoint,
  RoyaltyStream,
} from "@/data/creators/types";

export const dynamic = "force-dynamic";

const DSPS: DspPlatform[] = [
  "Spotify",
  "Apple Music",
  "YouTube Music",
  "JioSaavn",
  "Gaana",
  "Wynk",
];

const STREAMS: RoyaltyStream[] = ["master", "publishing", "sync"];

export async function GET() {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const [entryRows, statementRows, advanceRows] = await Promise.all([
      queryCreatorDb<{
        royalty_stream: RoyaltyStream;
        dsp_platform: DspPlatform;
        period_month: string;
        streams: string;
        amount_inr: string;
      }>(
        `SELECT royalty_stream, dsp_platform, period_month,
                SUM(streams)::text AS streams,
                SUM(amount_inr)::text AS amount_inr
         FROM creators.royalty_entries
         WHERE creator_id = $1
         GROUP BY royalty_stream, dsp_platform, period_month
         ORDER BY period_month ASC`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        period_label: string;
        period_type: "monthly" | "quarterly";
        total_inr: string;
        tds_deducted_inr: string;
        net_payable_inr: string;
        statement_url: string | null;
        issued_at: string;
      }>(
        `SELECT id::int, period_label, period_type, total_inr::text,
                tds_deducted_inr::text, net_payable_inr::text,
                statement_url, issued_at
         FROM creators.royalty_statements
         WHERE creator_id = $1
         ORDER BY issued_at DESC`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        title: string;
        advance_amount_inr: string;
        recouped_inr: string;
        status: "recouping" | "recouped";
      }>(
        `SELECT id::int, title, advance_amount_inr::text,
                recouped_inr::text, status
         FROM creators.advance_recoupments
         WHERE creator_id = $1
         ORDER BY created_at DESC`,
        [creatorId]
      ),
    ]);

    const totalsByStream: Record<RoyaltyStream, number> = {
      master: 0,
      publishing: 0,
      sync: 0,
    };

    const dspBreakdown = {} as Record<RoyaltyStream, RoyaltyDspAggregate[]>;
    const monthlySeries = {} as Record<RoyaltyStream, RoyaltyMonthPoint[]>;

    for (const stream of STREAMS) {
      const streamRows = entryRows.filter((r) => r.royalty_stream === stream);
      totalsByStream[stream] = streamRows.reduce(
        (acc, r) => acc + Number(r.amount_inr || 0),
        0
      );

      dspBreakdown[stream] = DSPS.map((platform) => {
        const matching = streamRows.filter((r) => r.dsp_platform === platform);
        return {
          platform,
          amountInr: matching.reduce((s, r) => s + Number(r.amount_inr || 0), 0),
          streams: matching.reduce((s, r) => s + Number(r.streams || 0), 0),
        };
      });

      const monthsMap = new Map<string, RoyaltyMonthPoint>();
      for (const row of streamRows) {
        const existing = monthsMap.get(row.period_month) ?? {
          periodMonth: row.period_month,
          Spotify: 0,
          "Apple Music": 0,
          "YouTube Music": 0,
          JioSaavn: 0,
          Gaana: 0,
          Wynk: 0,
          totalInr: 0,
        };
        const amt = Number(row.amount_inr || 0);
        existing[row.dsp_platform] += amt;
        existing.totalInr += amt;
        monthsMap.set(row.period_month, existing);
      }

      monthlySeries[stream] = Array.from(monthsMap.values());
    }

    return NextResponse.json({
      totalsByStream,
      dspBreakdown,
      monthlySeries,
      statements: statementRows.map((s) => ({
        id: s.id,
        periodLabel: s.period_label,
        periodType: s.period_type,
        totalInr: Number(s.total_inr),
        tdsDeductedInr: Number(s.tds_deducted_inr),
        netPayableInr: Number(s.net_payable_inr),
        statementUrl: s.statement_url,
        issuedAt: new Date(s.issued_at).toISOString(),
      })),
      advances: advanceRows.map((a) => ({
        id: a.id,
        title: a.title,
        advanceAmountInr: Number(a.advance_amount_inr),
        recoupedInr: Number(a.recouped_inr),
        status: a.status,
      })),
    });
  } catch (error) {
    console.error("[CREATORS_ROYALTIES_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to load royalty analytics." },
      { status: 500 }
    );
  }
}
