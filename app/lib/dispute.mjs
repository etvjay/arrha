// Withholding arithmetic for a disputed invoice.
//
// California lets a contractor withhold 150% of a disputed amount
// (Civ. Code § 8814(c)) and gives ten days to pay what is not disputed
// (§ 8814(a)); the subcontractor collects 2% a month on what is late past
// that (B&P § 7108.5(b)). Those are the only numbers this module trusts, and
// it refuses a notice that asks for more than the statute allows instead of
// clamping it quietly, because a silently reduced number is how a payee ends
// up believing it withheld lawfully when it did not.
//
// This module decides the arithmetic and the deadlines. It does not touch
// Fiber: whether the withheld money is never held or is refunded is fixed by
// whoever wires it, not here.

export const DISPUTE_STATUTE = Object.freeze({
  cap: {
    code: "Cal. Civ. Code § 8814(c)",
    rate: 1.5,
    text: "a withholding may not exceed 150% of the amount in dispute",
  },
  release_by: {
    code: "Cal. Civ. Code § 8814(a)",
    days: 10,
    text: "amounts not in dispute are due within 10 days after the undisputed portion is established",
  },
  late_fee: {
    code: "Cal. Bus. & Prof. Code § 7108.5(b)",
    percent_per_month: 2,
    text: "2% a month on amounts wrongfully withheld",
  },
});

const DAY_MS = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function dayOf(iso) {
  const match = ISO_DATE.exec(String(iso ?? ""));
  if (!match) return null;
  return Math.floor(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / DAY_MS);
}

export function isoFromDay(day) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** The most that may be withheld from this check on account of this dispute. */
export function withholdingCap(disputedCents) {
  return Math.floor(Number(disputedCents) * DISPUTE_STATUTE.cap.rate);
}

/**
 * Decide a withholding notice against the check it answers.
 *
 * `withheldCents` is what the payer says it is keeping back, `disputedCents` is
 * the part of the check it disputes. Everything else is arithmetic and a date.
 */
export function evaluateDispute({ checkCents, disputedCents, withheldCents = disputedCents, noticeDate, asOfDate }) {
  const reasons = [];
  const check = Math.round(Number(checkCents));
  const disputed = Math.round(Number(disputedCents));
  const withheld = Math.round(Number(withheldCents));

  if (!Number.isFinite(check) || check <= 0) {
    reasons.push({ code: "check_amount_invalid", detail: "the check has no amount to dispute" });
  }
  if (!Number.isFinite(disputed) || disputed <= 0) {
    reasons.push({ code: "dispute_amount_invalid", detail: "a dispute needs a positive disputed amount" });
  }
  if (Number.isFinite(disputed) && disputed > check) {
    reasons.push({
      code: "dispute_exceeds_check",
      detail: `the disputed amount (${disputed}) is larger than the check (${check})`,
    });
  }
  if (!Number.isFinite(withheld) || withheld < 0) {
    reasons.push({ code: "withheld_amount_invalid", detail: "the withheld amount must be zero or more" });
  }

  const capCents = Number.isFinite(disputed) && disputed > 0 ? withholdingCap(disputed) : 0;
  if (Number.isFinite(withheld) && withheld > capCents) {
    reasons.push({
      code: "withheld_exceeds_cap",
      detail: `withholding ${withheld} exceeds the ${DISPUTE_STATUTE.cap.code} cap of ${capCents} (150% of ${disputed})`,
    });
  }
  if (Number.isFinite(withheld) && withheld > check) {
    reasons.push({
      code: "withheld_exceeds_check",
      detail: `the withheld amount (${withheld}) is larger than the check (${check})`,
    });
  }

  const noticeDay = dayOf(noticeDate);
  if (noticeDay === null) {
    reasons.push({ code: "notice_date_invalid", detail: "the notice date must be YYYY-MM-DD" });
  }
  const asOfDay = dayOf(asOfDate ?? noticeDate);
  if (asOfDay === null) {
    reasons.push({ code: "as_of_invalid", detail: "the as-of date must be YYYY-MM-DD" });
  }

  const releaseBy = noticeDay === null ? null : isoFromDay(noticeDay + DISPUTE_STATUTE.release_by.days);
  const releaseByDay = noticeDay === null ? null : noticeDay + DISPUTE_STATUTE.release_by.days;
  const expired = releaseByDay !== null && asOfDay !== null && asOfDay > releaseByDay;
  if (expired) {
    reasons.push({
      code: "notice_expired",
      detail: `the ${DISPUTE_STATUTE.release_by.days}-day window closed on ${releaseBy}; the withheld amount is now past due`,
    });
  }

  const ok = reasons.length === 0;
  const payableCents = ok ? check - withheld : null;
  return {
    ok,
    reasons,
    statute: DISPUTE_STATUTE,
    checkCents: check,
    disputedCents: disputed,
    withheldCents: withheld,
    capCents,
    payableCents,
    // What still has to be paid once the dispute is resolved: the withheld
    // amount, capped at what the statute allows, never the whole check.
    withheldLawfulCents: ok ? Math.min(withheld, capCents) : null,
    noticeDate: ISO_DATE.test(String(noticeDate)) ? noticeDate : null,
    releaseBy,
    expired,
    daysToRelease: releaseByDay === null || asOfDay === null ? null : releaseByDay - asOfDay,
  };
}

/** Plain-language lines for the page and the receipt, one fact each. */
export function disputeLines(result) {
  if (!result.ok) return result.reasons.map((reason) => reason.detail);
  const money = (cents) => `$${(cents / 100).toFixed(2)}`;
  const lines = [
    `Disputed: ${money(result.disputedCents)} of ${money(result.checkCents)}.`,
    `Withheld: ${money(result.withheldCents)}, which is inside the ${result.statute.cap.code} cap of ${money(result.capCents)}.`,
    `Paid now: ${money(result.payableCents)}.`,
    `${result.statute.release_by.code}: the withheld amount is due by ${result.releaseBy} (${result.daysToRelease} days from the notice).`,
  ];
  if (result.expired) {
    lines.push(`${result.statute.late_fee.text} accrues from ${result.releaseBy}.`);
  }
  return lines;
}
