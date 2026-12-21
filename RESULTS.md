# BillPaham — Results

**Understand Every Bill. Verify Every Charge.**
VisionPsy Hackathon 2027 (QVAC), Everyday apps track. Solo builder,
Jakarta, Indonesia. Registered; submission window 11–17 January 2027.

BillPaham audits a household bill in two strictly separated steps:
VisionPsy2 **reads** the document locally and extracts structured JSON;
deterministic code then **decides** whether the bill's own arithmetic
adds up. The model never calculates, never converts currency, and is
never trusted for the currency. Missing values are NOT VISIBLE /
`cannot_verify`, never zero, never invented.

## Environment (exact)

| Item | Value |
|---|---|
| Model | VisionPsy2-850M, Q4_K_M-imat GGUF (443 MB) + mmproj Q8 (109 MB) = 551 MB |
| Model source | Hugging Face `qvac/` weights, repo `tether-ai-research/qvac-visionpsy2` (commit 503bd3254a80, 3 Dec 2026), Apache 2.0 |
| Runtime | llama.cpp upstream tag **b11938** (pinned by the official repo), `llama-mtmd-cli`, CPU build (`GGML_CUDA=OFF`), no patches |
| Decoding | `--temp 0 -n 512 -t 4 -c 4096 --image-min-tokens 64 --image-max-tokens 2048 --jinja -ngl 0` |
| Test machine | x86_64 VM, 4 vCPU visible (shared, ~1.5 CPU), 7.8 GiB RAM total, only ~0.33–1.4 GiB MemAvailable during tests; no GPU; no internet during inference |
| Inference time | 91–116 s per document on this shared CPU (~52 s of it image encoding) |
| Verifier | Pure JavaScript, no dependencies, Node >= 18; 21/21 tests pass |

## Extraction prompt (exact, same for every document)

> Extract this bill into JSON only, no explanation. Use exactly these
> keys: provider, currency, billing_period, due_date, usage_kwh,
> line_items (array of {label, amount}), subtotal, tax_amount,
> total_due. Copy amounts exactly as printed, as numbers without
> currency symbols or thousand separators. If a field is not visible or
> not readable, use null and add its name to a "not_visible" array. Do
> not calculate, do not guess, do not invent values.

## Score summary

Field score = exact match against ground truth over 11 fields
(provider, currency, billing_period, due_date, usage_kwh, 3 line-item
amounts, subtotal, tax_amount, total_due). Amounts count as correct
when the printed string matches exactly.

| Document | Language / currency | Field score | Inference | Verifier verdict |
|---|---|---|---|---|
| US electricity | English / USD | 10/11 | 115.5 s | verified, difference $0.00 |
| Indonesian electricity | Indonesian / IDR | 8/11 | 109.0 s | verified, difference Rp0 |
| Hard case (wrong total, blurred) | English / USD | 10/11 extraction | 109.4 s | **mismatch, exactly $10.00** |
| UK water | English / GBP | 10/11 | 91 s | verified, difference £0.00 |
| Singapore telecom | English / SGD | 10/11 | 93 s | verified, difference S$0.00 |

Every amount on every document was read exactly as printed. The only
recurring model failure is the `currency` field — wrong on 5 of 5
documents (`"0.00"`, `"Rp"`, `"£"`, `"S"`) — which is why BillPaham
takes currency from document context and records the model's claim only
to flag it.

## Per-case results (verbatim raw outputs)

### 1. US electricity (USD)

- Document: `samples/us-electricity-synthetic.png` (synthetic, labelled SAMPLE/CONTOH)
- Expected: Energy $86.90 + delivery $35.80 + fee $12.00 = subtotal $134.70; sales tax 6% $8.08; total $142.78; 612 kWh.
- Field score: **10/11** · inference **115.5 s** · verifier verdict: **verified** — all three checks, difference $0.00.
- Model errors, as-is: Only `currency: "0.00"` wrong. Amounts returned as strings, not numbers (prompt asked for numbers); the verifier parses printed strings by design.
- Raw model output, verbatim (`results/850M-us.stdout`):

```json
{
    "provider": "NorthStar Electric",
    "currency": "0.00",
    "billing_period": "Nov 1, 2026 - Nov 30, 2026",
    "due_date": "Dec 21, 2026",
    "usage_kwh": "612",
    "line_items": [
        {
            "label": "Energy charge",
            "amount": "86.90"
        },
        {
            "label": "Delivery charge",
            "amount": "35.80"
        },
        {
            "label": "Monthly service fee",
            "amount": "12.00"
        }
    ],
    "subtotal": "134.70",
    "tax_amount": "8.08",
    "total_due": "142.78"
}
```

### 2. Indonesian electricity (IDR)

- Document: `samples/id-listrik-sintetis.png` (synthetic, labelled SAMPLE/CONTOH)
- Expected: Usage Rp353.952 + street-lighting tax PPJ 3% Rp10.619 + admin Rp3.000 = total Rp367.571; 245 kWh; **no printed subtotal line**.
- Field score: **8/11** · inference **109.0 s** · verifier verdict: **verified** — line items vs total Rp367.571 exact, difference Rp0; subtotal checks `cannot_verify`.
- Model errors, as-is: Invented `subtotal: "367.571"` (= total, not printed — should be null); `tax_amount: "0"` although PPJ is a line item; `currency: "Rp"`; one label carries extra "245 kWh" (amount correct). The anti-invention guard excludes the subtotal and counts PPJ once.
- Raw model output, verbatim (`results/850M-id.stdout`):

```json
{
    "provider": "ListrikNusantara",
    "currency": "Rp",
    "billing_period": "November 2026",
    "due_date": "20 Desember 2026",
    "usage_kwh": 245,
    "line_items": [
        {
            "label": "Biaya pemakaian 245 kWh",
            "amount": "353.952"
        },
        {
            "label": "Pajak penerangan jalan (PPJ 3%)",
            "amount": "10.619"
        },
        {
            "label": "Biaya administrasi",
            "amount": "3.000"
        }
    ],
    "subtotal": "367.571",
    "tax_amount": "0",
    "total_due": "367.571"
}
```

### 3. Hard case: wrong printed total, blurred (USD)

- Document: `samples/us-electricity-hardcase.png` (synthetic, labelled SAMPLE/CONTOH)
- Expected: Same bill as case 1, but printed total is $152.78 — $10.00 higher than the sum of its own charges ($142.78) — and the total area is Gaussian-blurred.
- Field score: **10/11 (extraction)** · inference **109.4 s** · verifier verdict: **mismatch** — expected $142.78, printed $152.78, difference exactly **$10.00**.
- Model errors, as-is: Extraction itself is correct, including reading the blurred wrong total as printed; the model does not flag the arithmetic inconsistency — that is the deterministic verifier's job, by design. `currency: "0.00"` again.
- Raw model output, verbatim (`results/850M-hard.stdout`):

```json
{
    "provider": "NorthStar Electric",
    "currency": "0.00",
    "billing_period": "Nov 1, 2026 - Nov 30, 2026",
    "due_date": "Dec 21, 2026",
    "usage_kwh": "612",
    "line_items": [
        {
            "label": "Energy charge",
            "amount": "86.90"
        },
        {
            "label": "Delivery charge",
            "amount": "35.80"
        },
        {
            "label": "Monthly service fee",
            "amount": "12.00"
        }
    ],
    "subtotal": "134.70",
    "tax_amount": "8.08",
    "total_due": "152.78"
}
```

### 4. UK water (GBP)

- Document: `samples/uk-water-synthetic.png` (synthetic, labelled SAMPLE/CONTOH)
- Expected: Water supply £77.70 + wastewater £47.04 + standing charge £18.26 = subtotal £143.00; VAT zero-rated £0.00; total £143.00; 42 m³.
- Field score: **10/11** · inference **91 s** · verifier verdict: **verified** — line items + £0.00 VAT = £143.00 exact; subtotal checks `cannot_verify` (see note).
- Model errors, as-is: Only `currency: "£"` (symbol, not ISO GBP). Usage value "42" correct, unit m³ lands in the `usage_kwh` field. Note: the printed subtotal equals the total, a pattern indistinguishable from the invented subtotal in case 2, so the guard excludes it — the honest cost of the anti-invention guard.
- Raw model output, verbatim (`results/850M-uk.stdout`):

```json
{
    "provider": "Riverside Water",
    "currency": "£",
    "billing_period": "1 April 2026 - 30 September 2026",
    "due_date": "21 October 2026",
    "usage_kwh": "42",
    "line_items": [
        {
            "label": "Water supply",
            "amount": "77.70"
        },
        {
            "label": "Wastewater",
            "amount": "47.04"
        },
        {
            "label": "Standing charge",
            "amount": "18.26"
        }
    ],
    "subtotal": "143.00",
    "tax_amount": "0.00",
    "total_due": "143.00"
}
```

### 5. Singapore telecom (SGD)

- Document: `samples/sg-telecom-synthetic.png` (synthetic, labelled SAMPLE/CONTOH)
- Expected: Mobile plan S$38.00 + Caller ID S$5.00 + roaming pass S$12.50 = subtotal S$55.50; GST 9% S$5.00; total S$60.50.
- Field score: **10/11** · inference **93 s** · verifier verdict: **verified** — all three checks, difference S$0.00; GST counted once.
- Model errors, as-is: Only `currency: "S"`, truncated from S$. `usage_kwh: null` correct (no kWh usage on a telecom bill).
- Raw model output, verbatim (`results/850M-sg.stdout`):

```json
{
    "provider": "Meridian Mobile",
    "currency": "S",
    "billing_period": "1 November 2026 - 30 November 2026",
    "due_date": "21 December 2026",
    "usage_kwh": null,
    "line_items": [
        {
            "label": "Mobile plan 100GB",
            "amount": "38.00"
        },
        {
            "label": "Caller ID",
            "amount": "5.00"
        },
        {
            "label": "Roaming pass (7 days)",
            "amount": "12.50"
        }
    ],
    "subtotal": "55.50",
    "tax_amount": "5.00",
    "total_due": "60.50"
}
```


## What VisionPsy2 contributes — and what it does not (ablation)

- **The model only reads.** All five verdicts come from deterministic
  arithmetic over the extracted strings, parsed currency-aware into
  integer minor units (USD `86.90` = 8690 cents; IDR `353.952` =
  353952 rupiah, dot = thousands; ambiguous strings are rejected with
  a reason, never guessed). Removing the verifier leaves a bill reader
  that cannot catch the $10.00 hard case; removing the model leaves a
  verifier with nothing to check. The contribution split is the design.
- **850M vs 490M (same prompt, same US bill):** the 490M Q4 (342 MB
  total, 85.7 s) produced structurally invalid JSON — `line_items` was
  not an array of objects, energy/delivery amounts were replaced by
  per-kWh rates, and currency/subtotal/tax/total keys were missing.
  Verbatim (`results/490M-us.stdout`):

```json
```json
{
  "provider": "NorthStar Electric (SAMPLE)",
  "billing_period": "Nov 1, 2026 - Nov 30, 2026",
  "due_date": "Dec 21, 2026",
  "usage_kwh": "612 kWh",
  "line_items": [
    "Energy charge": "612 kWh x $0.1420",
    "Delivery charge": "612 kWh x $0.0585",
    "Monthly service fee": "12.00",
    "Subtotal": "134.70",
    "Sales tax (6%)": "8.08",
    "TOTAL DUE": "142.78"
  ]
}
```
```

  The 850M is therefore the extraction engine; the 490M is not used.
- **Guards exist because the model failed first:** currency ignored
  (wrong 5/5), invented-subtotal exclusion (Indonesian bill),
  tax-in-line-items counted once (PPJ), `tax_amount: 0` next to a tax
  line item flagged unreliable. Each guard is covered by a test.
- **No fine-tuning, no API, no cloud:** stock Apache-2.0 weights,
  local llama.cpp CPU inference, verified with no internet during
  inference.

## Reproduction (exact commands)

```bash
# 1. Extraction (per document; weights + llama.cpp b11938 as above)
llama-mtmd-cli -m VisionPsy2-850M-q4_k_m-imat.gguf \
  --mmproj mmproj-VisionPsy2-850M-q8.gguf \
  --image samples/us-electricity-synthetic.png -p "<prompt above>" \
  -n 512 --temp 0 -t 4 -c 4096 \
  --image-min-tokens 64 --image-max-tokens 2048 --jinja -ngl 0

# 2. Verifier tests (21 tests, no dependencies, Node >= 18)
node --test "test/*.test.mjs"

# 3. Audit the verbatim raw model outputs in results/
node scripts/audit-samples.mjs        # writes reports/*.audit.json + .md

# 4. Verify one extraction
node src/cli.mjs results/850M-us.stdout --currency USD --country US
node src/cli.mjs results/850M-id.stdout --currency IDR --country ID
node src/cli.mjs results/850M-uk.stdout --currency GBP --country GB
node src/cli.mjs results/850M-sg.stdout --currency SGD --country SG

# 5. Local demo UI (precomputed extractions, labelled in-page)
node scripts/audit-samples.mjs && node scripts/build-ui-data.mjs
node src/ui-server.mjs        # http://127.0.0.1:4173/
```

## Honest limits

- **All five documents are synthetic and clean** — fictional providers
  and amounts, labelled SAMPLE/CONTOH, high contrast. No
  cleanly-licensed public bill examples were found, so none were used.
  This is the easiest case. Real bill photos (tilted, shadowed,
  creased, small print) and human testers are **not yet tested** and
  are not claimed.
- **Four countries tested, not "every country":** US electricity
  (USD), Indonesian electricity (IDR), UK water (GBP, VAT zero-rated),
  Singapore telecom (SGD, GST 9%). Parsing contexts also include EUR;
  end-to-end evidence covers the four above. No automatic currency
  conversion; no assumed tax systems.
- **Speed:** 91–116 s per document on the shared test CPU. The demo UI
  and demo video therefore show **precomputed extractions, labelled
  as such**; live upload is not in the UI yet. No whole-product
  offline claim is made — local inference is what is verified.
- **Known model weaknesses kept visible:** currency wrong 5/5,
  invented subtotal when none is printed, tax not mapped to
  `tax_amount` when it is a line item, amounts as strings. The
  verifier closes each of these; none is hidden.
- Winner payout/KYC is not stated on the hackathon page (checked
  21 Dec 2026); registration itself was free, solo, no wallet/KYC.
