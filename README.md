# BillPaham — Universal AI Bill Auditor

**Understand Every Bill. Verify Every Charge.**

VisionPsy Hackathon 2027 (QVAC), Everyday apps track. English-first,
Bahasa Indonesia second. Solo builder, Jakarta, Indonesia.
Status: working prototype, 21 Dec 2026. Registered for VisionPsy;
submission window 11-17 Jan 2027.

![BillPaham demo UI](ui/screenshot-ui.png)

## Architecture

The model only reads. Deterministic code decides.

```
bill photo/document
  -> VisionPsy2-850M Q4 (local llama.cpp, Apache 2.0)   [extraction]
  -> extraction JSON (amounts copied as printed, null = NOT VISIBLE)
  -> verifyBill(extraction, { country, currency })       [verification]
  -> audit report: extraction vs verification, per-field and per-check
     status (verified | mismatch | cannot_verify) with reasons and
     bilingual template explanations (English + Bahasa Indonesia)
```

Key rules, enforced in code (`src/verify.mjs`, `src/parse-amount.mjs`):

- **Currency comes from document context** (user/system choice), never
  from the model. The raw test proved the model invents it (`"0.00"`).
  The model's claim is recorded and flagged when it disagrees.
- **Currency-aware parsing to integer minor units**: USD `86.90` =
  8690 cents, IDR `353.952` = 353952 rupiah (dot = thousands), EUR
  `1.234,56` = 123456 cents. Ambiguous strings (`1.234` in a USD bill,
  `86.90` in an IDR bill) are rejected with a reason, never guessed.
- **Arithmetic checks** with explicit rounding tolerance (1 minor unit):
  line items vs printed subtotal; subtotal + tax outside items vs
  printed total; line items + tax outside items vs printed total.
  Differences are reported exactly (the hard case: $10.00).
- **Anti-invention guards**: a subtotal equal to the total while line
  items already sum to the total, without printed-source evidence
  (`printed_fields`), is treated as suspected-invented and excluded —
  exactly what the model did on the Indonesian bill. Tax already
  present as a line item (PPJ) is counted once; `tax_amount: 0` next
  to a tax line item marks the field unreliable, the line item is the
  evidence. Missing fields are NOT VISIBLE / `cannot_verify`, never 0.
- **No automatic currency conversion, no assumed tax systems, no
  claim of supporting every country.** Supported parsing contexts:
  USD, GBP, SGD, EUR, IDR. Tested end-to-end: US electricity (USD),
  Indonesian electricity (IDR), UK water (GBP, VAT zero-rated) and
  Singapore telecom (SGD, GST 9%), synthetic documents.
- **No-tax-line check**: when no tax line is extracted at all, an
  exact line-items-vs-total match verifies (no missing positive tax
  can hide in it); a non-match stays `cannot_verify`, never mismatch.
- **Offline claim scope**: VisionPsy2 inference is verified local
  (llama.cpp CPU, no internet during inference, see `RESULTS.md`).
  The demo UI shows precomputed extractions (labelled in-page,
  ~91-116 s/document on the test CPU) and makes no network calls
  beyond its local server; no whole-product offline claim is made.

## Run

No dependencies; Node >= 18.

```bash
# tests (21 tests: parsing, guards, hard case, GBP/SGD, bilingual)
node --test "test/*.test.mjs"

# audit the raw 850M model outputs in results/
node scripts/audit-samples.mjs        # writes reports/*.audit.json + .md

# verify one extraction (JSON file or raw model stdout)
node src/cli.mjs results/850M-us.stdout --currency USD --country US
node src/cli.mjs results/850M-id.stdout --currency IDR --country ID
node src/cli.mjs results/850M-uk.stdout --currency GBP --country GB
node src/cli.mjs results/850M-sg.stdout --currency SGD --country SG

# local demo UI (precomputed data, English/Indonesia toggle)
node scripts/audit-samples.mjs && node scripts/build-ui-data.mjs
node src/ui-server.mjs        # http://127.0.0.1:4173/
```

## Evidence so far

- Raw VisionPsy2-850M extraction: US bill field score 10/11, Indonesian
  bill 8/11, hard case (printed total $10 too high, blurred) extracted
  correctly, UK water and Singapore telecom 10/11 each (only the
  never-trusted currency field wrong). Full per-case detail, verbatim
  outputs and the 850M-vs-490M ablation are in `RESULTS.md`.
- `reports/audit-samples.md` — verifier over the raw model outputs:
  US **verified** (all checks, difference $0.00), Indonesia **verified**
  (items vs total Rp367.571 exact; invented subtotal excluded, PPJ
  counted once), hard case **mismatch** (difference exactly $10.00),
  UK **verified** (items + £0.00 VAT = £143.00; printed subtotal equals
  total so the anti-invention guard excludes it), Singapore **verified**
  (all checks, GST 9% counted once, difference S$0.00).
- `samples/` — synthetic labeled documents + ground truth (regenerate
  with `python3 scripts/make_samples.py` and
  `python3 scripts/make_samples_uk_sg.py`, needs Pillow + DejaVu fonts);
  `results/` — verbatim model stdout.
- `RESULTS.md` — full results in participant format: exact environment,
  prompt, per-case verbatim raw outputs, failures as-is, 850M vs 490M
  ablation, reproduction commands, honest limits.
- `video/billpaham-demo.mp4` — 89.6 s, 1280x720 demo video, English
  narration (TTS, not the founder's voice) + burned-in English
  subtitles; sample results shown are precomputed and labelled.

## Remaining work toward MVP

1. Live upload/photo flow in the UI (demo UI currently shows labelled
   precomputed extractions; inference ~91-116 s/document on test CPU).
2. Real bill photos (tilted, shadow, small print) + human testers;
   synthetic clean documents are the easiest case.
3. Submission window 11-17 Jan 2027.

## License

MIT, see `LICENSE`. VisionPsy2 weights are Apache 2.0 (QVAC) and are
not included in this repo; download them from Hugging Face as described
in `RESULTS.md`.
