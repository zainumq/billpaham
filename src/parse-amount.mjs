// Currency-aware amount parsing for BillPaham.
//
// The currency always comes from document context (user/system choice),
// never from the vision model. Amounts are parsed to integer minor units
// (cents for USD/GBP/SGD/EUR, whole rupiah for IDR) so arithmetic is exact.
//
// Ambiguous strings are rejected with a reason instead of guessed:
// e.g. "1.234" in a USD document could be a European thousands grouping,
// and "86.90" in an IDR document is not a valid thousands grouping.

export const CURRENCIES = {
  USD: { exponent: 2, decimalSep: ".", thousandsSep: ",", symbol: "$", toleranceMinor: 1 },
  GBP: { exponent: 2, decimalSep: ".", thousandsSep: ",", symbol: "£", toleranceMinor: 1 },
  SGD: { exponent: 2, decimalSep: ".", thousandsSep: ",", symbol: "S$", toleranceMinor: 1 },
  EUR: { exponent: 2, decimalSep: ",", thousandsSep: ".", symbol: "€", toleranceMinor: 1 },
  IDR: { exponent: 0, decimalSep: ",", thousandsSep: ".", symbol: "Rp", toleranceMinor: 1 },
};

const SYMBOL_PREFIXES = ["S$", "Rp", "IDR", "USD", "GBP", "SGD", "EUR", "$", "£", "€"];

function fail(raw, reason) {
  return { ok: false, raw, minor: null, reason };
}

function validThousandsGroups(intPart, sep) {
  if (!intPart.includes(sep)) return /^\d+$/.test(intPart);
  const groups = intPart.split(sep);
  if (!/^\d{1,3}$/.test(groups[0])) return false;
  return groups.slice(1).every((g) => /^\d{3}$/.test(g));
}

/**
 * Parse a printed amount string (or a JSON number) in the given currency.
 * Returns { ok, raw, minor, reason } where minor is an integer count of
 * minor units, or ok:false with a machine-readable reason.
 */
export function parseAmount(value, currency) {
  const cfg = CURRENCIES[currency];
  if (!cfg) return fail(value, `unsupported_currency:${currency}`);
  if (value === null || value === undefined || value === "") {
    return fail(value, "not_visible");
  }

  // JSON numbers are already canonical decimals (86.9, 353952).
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return fail(value, "not_a_number");
    const scaled = value * 10 ** cfg.exponent;
    if (Math.abs(scaled - Math.round(scaled)) > 1e-6) {
      return fail(value, "fraction_below_minor_unit");
    }
    return { ok: true, raw: value, minor: Math.round(scaled), reason: null };
  }
  if (typeof value !== "string") return fail(value, "unsupported_type");

  let s = value.trim();
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1).trim(); }
  for (const p of SYMBOL_PREFIXES) {
    if (s.toLowerCase().startsWith(p.toLowerCase())) {
      s = s.slice(p.length).trim();
      break;
    }
  }
  if (s.startsWith("-")) { negative = true; s = s.slice(1).trim(); }
  s = s.replace(/[\s ]/g, "");
  if (!/^[\d.,]+$/.test(s)) return fail(value, "unreadable_characters");

  const { decimalSep, thousandsSep, exponent } = cfg;
  const hasDecimal = s.includes(decimalSep);
  const hasThousands = s.includes(thousandsSep);
  let intDigits;
  let fracDigits = "";

  if (hasDecimal && hasThousands) {
    // Both separators: the decimal separator must come last, exactly once.
    const idx = s.lastIndexOf(decimalSep);
    if (s.indexOf(decimalSep) !== idx) return fail(value, "ambiguous_separators");
    const intPart = s.slice(0, idx);
    fracDigits = s.slice(idx + 1);
    if (!validThousandsGroups(intPart, thousandsSep)) {
      return fail(value, "invalid_thousands_grouping");
    }
    intDigits = intPart.split(thousandsSep).join("");
  } else if (hasThousands) {
    // Only the thousands separator: every group after the first must be
    // exactly 3 digits, otherwise this is probably a foreign decimal.
    if (!validThousandsGroups(s, thousandsSep)) {
      return fail(value, "ambiguous_separator");
    }
    intDigits = s.split(thousandsSep).join("");
  } else if (hasDecimal) {
    const idx = s.lastIndexOf(decimalSep);
    if (s.indexOf(decimalSep) !== idx) return fail(value, "ambiguous_separators");
    intDigits = s.slice(0, idx);
    fracDigits = s.slice(idx + 1);
    if (!/^\d+$/.test(intDigits)) return fail(value, "invalid_integer_part");
    // "1.234" with '.' as decimal sep and 3 fraction digits is ambiguous
    // with European thousands grouping when exponent is 2.
    if (exponent === 2 && fracDigits.length === 3) {
      return fail(value, "ambiguous_separator");
    }
  } else {
    intDigits = s;
  }

  if (!/^\d+$/.test(intDigits)) return fail(value, "invalid_integer_part");
  if (fracDigits !== "" && !/^\d+$/.test(fracDigits)) {
    return fail(value, "invalid_fraction_part");
  }
  if (fracDigits.length > exponent) {
    // e.g. "367.571,50" IDR: half a rupiah cannot be represented exactly.
    if (/^0+$/.test(fracDigits.slice(exponent))) {
      fracDigits = fracDigits.slice(0, exponent);
    } else {
      return fail(value, "fraction_below_minor_unit");
    }
  }
  const fracPadded = fracDigits.padEnd(exponent, "0");
  const minor = Number(BigInt(intDigits) * 10n ** BigInt(exponent) +
    BigInt(fracPadded === "" ? "0" : fracPadded));
  if (!Number.isSafeInteger(minor)) return fail(value, "amount_too_large");
  return { ok: true, raw: value, minor: negative ? -minor : minor, reason: null };
}

/** Format integer minor units back to a printed-style string. */
export function formatAmount(minor, currency) {
  const cfg = CURRENCIES[currency];
  if (!cfg || minor === null || minor === undefined) return "NOT VISIBLE";
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const scale = 10 ** cfg.exponent;
  const intPart = Math.floor(abs / scale);
  const fracPart = abs % scale;
  const grouped = String(intPart).replace(/\B(?=(\d{3})+(?!\d))/g, cfg.thousandsSep);
  const frac = cfg.exponent > 0
    ? cfg.decimalSep + String(fracPart).padStart(cfg.exponent, "0")
    : "";
  return `${sign}${cfg.symbol}${grouped}${frac}`;
}
