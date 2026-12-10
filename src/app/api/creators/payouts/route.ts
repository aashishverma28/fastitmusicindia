import { NextResponse } from "next/server";
import {
  getAuthenticatedCreator,
  mapAccountRowToDTO,
} from "@/data/creators/authSession";
import {
  getCreatorBalanceSummary,
  MINIMUM_PAYOUT_THRESHOLD_INR,
} from "@/data/creators/balance";
import {
  logCreatorActivity,
  maskAccountNumber,
  maskPanNumber,
  queryCreatorDb,
  withCreatorTransaction,
} from "@/data/creators/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const [balance, payoutRows, tdsRows] = await Promise.all([
      getCreatorBalanceSummary(creatorId),
      queryCreatorDb<{
        id: number;
        amount_inr: string;
        payout_method: "NEFT" | "IMPS" | "UPI";
        destination_masked: string;
        tds_inr: string;
        net_amount_inr: string;
        status: "requested" | "processing" | "paid" | "rejected";
        utr_reference: string | null;
        requested_at: string;
        processed_at: string | null;
      }>(
        `SELECT id::int, amount_inr::text, payout_method, destination_masked,
                tds_inr::text, net_amount_inr::text, status, utr_reference,
                requested_at, processed_at
         FROM creators.payout_requests
         WHERE creator_id = $1
         ORDER BY requested_at DESC`,
        [creatorId]
      ),
      queryCreatorDb<{
        id: number;
        financial_year: string;
        quarter: string;
        section_code: string;
        gross_inr: string;
        tds_rate: string;
        tds_deducted_inr: string;
        certificate_status: string;
      }>(
        `SELECT id::int, financial_year, quarter, section_code,
                gross_inr::text, tds_rate::text, tds_deducted_inr::text,
                certificate_status
         FROM creators.tds_summaries
         WHERE creator_id = $1
         ORDER BY financial_year DESC, quarter DESC`,
        [creatorId]
      ),
    ]);

    return NextResponse.json({
      payableBalanceInr: balance.payableBalanceInr,
      lifetimeRoyaltiesInr: balance.lifetimeRoyaltiesInr,
      minimumThresholdInr: MINIMUM_PAYOUT_THRESHOLD_INR,
      payouts: payoutRows.map((p) => ({
        id: p.id,
        amountInr: Number(p.amount_inr),
        payoutMethod: p.payout_method,
        destinationMasked: p.destination_masked,
        tdsInr: Number(p.tds_inr),
        netAmountInr: Number(p.net_amount_inr),
        status: p.status,
        utrReference: p.utr_reference,
        requestedAt: new Date(p.requested_at).toISOString(),
        processedAt: p.processed_at
          ? new Date(p.processed_at).toISOString()
          : null,
      })),
      tdsSummaries: tdsRows.map((t) => ({
        id: t.id,
        financialYear: t.financial_year,
        quarter: t.quarter,
        sectionCode: t.section_code,
        grossInr: Number(t.gross_inr),
        tdsRate: Number(t.tds_rate),
        tdsDeductedInr: Number(t.tds_deducted_inr),
        certificateStatus: t.certificate_status,
      })),
    });
  } catch (error) {
    console.error("[CREATORS_PAYOUTS_GET_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to load payouts & tax data." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const body = await req.json().catch(() => null);
    const amountInr = Number(body?.amountInr);
    const payoutMethod = String(body?.payoutMethod ?? "NEFT") as
      | "NEFT"
      | "IMPS"
      | "UPI";

    if (!["NEFT", "IMPS", "UPI"].includes(payoutMethod)) {
      return NextResponse.json(
        { error: "Unsupported payout method. Choose NEFT, IMPS, or UPI." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(amountInr) || amountInr < MINIMUM_PAYOUT_THRESHOLD_INR) {
      return NextResponse.json(
        {
          error: `Minimum payout threshold is ₹${MINIMUM_PAYOUT_THRESHOLD_INR.toLocaleString("en-IN")}.`,
        },
        { status: 400 }
      );
    }

    const result = await withCreatorTransaction(async (client) => {
      const acctRes = await client.query<{
        bank_account_number_masked: string | null;
        ifsc_code: string | null;
        upi_id: string | null;
      }>(
        `SELECT bank_account_number_masked, ifsc_code, upi_id
         FROM creators.accounts
         WHERE id = $1
         FOR UPDATE`,
        [creatorId]
      );

      const acct = acctRes.rows[0];
      if (!acct) {
        return { error: "Account not found.", status: 404 as const };
      }

      const destinationMasked =
        payoutMethod === "UPI"
          ? acct.upi_id
          : acct.bank_account_number_masked && acct.ifsc_code
            ? `${acct.bank_account_number_masked} (${acct.ifsc_code})`
            : null;

      if (!destinationMasked) {
        return {
          error:
            payoutMethod === "UPI"
              ? "Please save your UPI ID before requesting a UPI payout."
              : "Please save your Bank Account and IFSC code before requesting NEFT/IMPS payout.",
          status: 400 as const,
        };
      }

      const balance = await getCreatorBalanceSummary(creatorId, client);
      if (amountInr > balance.payableBalanceInr) {
        return {
          error: "Requested amount exceeds your payable balance.",
          status: 400 as const,
        };
      }

      const tdsInr = Math.round(amountInr * 0.1 * 100) / 100;
      const netAmountInr = Math.round((amountInr - tdsInr) * 100) / 100;

      await client.query(
        `INSERT INTO creators.payout_requests
           (creator_id, amount_inr, payout_method, destination_masked, tds_inr, net_amount_inr, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'requested')`,
        [
          creatorId,
          amountInr,
          payoutMethod,
          destinationMasked,
          tdsInr,
          netAmountInr,
        ]
      );

      await client.query(
        `INSERT INTO creators.activity_logs (creator_id, action_type, summary)
         VALUES ($1, 'payout_requested', $2)`,
        [
          creatorId,
          `Requested ${payoutMethod} payout of ₹${amountInr.toLocaleString("en-IN")} (Net after 10% TDS: ₹${netAmountInr.toLocaleString("en-IN")})`,
        ]
      );

      return { error: null, status: 201 as const };
    });

    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Payout request submitted to Fastit Music India Finance.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[CREATORS_PAYOUTS_POST_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to submit payout request." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await getAuthenticatedCreator();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const creatorId = auth.account.id;

    const body = await req.json().catch(() => null);
    const bankAccountHolder = String(body?.bankAccountHolder ?? "").trim();
    const bankName = String(body?.bankName ?? "").trim();
    const bankAccountNumber = String(body?.bankAccountNumber ?? "").trim();
    const ifscCode = String(body?.ifscCode ?? "").trim().toUpperCase();
    const upiId = String(body?.upiId ?? "").trim();
    const panNumber = String(body?.panNumber ?? "").trim().toUpperCase();
    const gstin = String(body?.gstin ?? "").trim().toUpperCase();

    if (ifscCode && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
      return NextResponse.json(
        { error: "Invalid Indian IFSC code format (e.g., HDFC0001234)." },
        { status: 400 }
      );
    }

    if (panNumber && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(panNumber)) {
      return NextResponse.json(
        { error: "Invalid PAN format (e.g., ABCDE1234F)." },
        { status: 400 }
      );
    }

    if (
      gstin &&
      !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)
    ) {
      return NextResponse.json(
        { error: "Invalid 15-character GSTIN format." },
        { status: 400 }
      );
    }

    const nextMaskedAccount = bankAccountNumber
      ? maskAccountNumber(bankAccountNumber)
      : auth.account.bankAccountNumberMasked;
    const nextMaskedPan = panNumber
      ? maskPanNumber(panNumber)
      : auth.account.panNumberMasked;
    const nextKycStatus =
      auth.account.kycStatus === "verified"
        ? "verified"
        : nextMaskedPan
          ? "submitted"
          : auth.account.kycStatus;

    const updatedRows = await queryCreatorDb(
      `UPDATE creators.accounts
       SET bank_account_holder = $1,
           bank_name = $2,
           bank_account_number_masked = $3,
           ifsc_code = $4,
           upi_id = $5,
           pan_number_masked = $6,
           gstin = $7,
           kyc_status = $8,
           updated_at = now()
       WHERE id = $9
       RETURNING id, creator_code, email, full_name, stage_name, roles,
                 must_reset_password, status, iprs_member_id, ipi_cae_number,
                 kyc_status, pan_number_masked, gstin, bank_account_holder,
                 bank_account_number_masked, ifsc_code, upi_id, bank_name, last_login_at`,
      [
        bankAccountHolder || null,
        bankName || null,
        nextMaskedAccount || null,
        ifscCode || null,
        upiId || null,
        nextMaskedPan || null,
        gstin || null,
        nextKycStatus,
        creatorId,
      ]
    );

    await logCreatorActivity(
      creatorId,
      "kyc_bank_updated",
      "Updated payout bank/UPI and Indian tax compliance details"
    );

    return NextResponse.json({
      account: mapAccountRowToDTO(updatedRows[0] as never),
    });
  } catch (error) {
    console.error("[CREATORS_PAYOUTS_PATCH_ERROR]", error);
    return NextResponse.json(
      { error: "Failed to save bank & KYC details." },
      { status: 500 }
    );
  }
}
