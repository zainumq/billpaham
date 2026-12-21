# BillPaham — Audit Report over Raw Model Outputs (850M)

The deterministic verifier run over the verbatim VisionPsy2-850M outputs
in `results/` (not ground truth). Currency comes from document context.
Per-check explanations are in Bahasa Indonesia, matching the bilingual
product templates; see RESULTS.md for the English summary.

## us-electricity (USD) — verdict: **verified**

- `line_items_vs_subtotal`: **verified** (selisih $0.00) — Jumlah line items $134.70, cocok dengan subtotal tercetak $134.70.
- `subtotal_plus_tax_vs_total`: **verified** (selisih $0.00) — Subtotal ditambah pajak di luar line items $142.78, cocok dengan total tercetak $142.78.
- `line_items_plus_tax_vs_total`: **verified** (selisih $0.00) — Line items ditambah pajak di luar line items berjumlah $142.78, cocok dengan total tercetak $142.78.
- Catatan `currency_claim_ignored`: Mata uang dari model "0.00" diabaikan; mata uang konteks dokumen USD yang dipakai.

## id-listrik (IDR) — verdict: **verified**

- `line_items_vs_subtotal`: **cannot_verify** — Tidak dapat diverifikasi: subtotal_not_visible_or_untrusted.
- `subtotal_plus_tax_vs_total`: **cannot_verify** — Tidak dapat diverifikasi: subtotal_not_visible_or_untrusted.
- `line_items_plus_tax_vs_total`: **verified** (selisih Rp0) — Line items ditambah pajak di luar line items berjumlah Rp367.571, cocok dengan total tercetak Rp367.571.
- Catatan `currency_claim_ignored`: Mata uang dari model "Rp" diabaikan; mata uang konteks dokumen IDR yang dipakai.
- Catatan `tax_in_line_items`: Pajak sudah muncul sebagai line item; dihitung sekali, di dalam jumlah line items.
- Catatan `tax_field_unreliable`: tax_amount hasil ekstraksi 0 atau hilang padahal ada line item pajak; line item dipakai sebagai bukti.
- Catatan `subtotal_suspected_invented`: Subtotal sama dengan total padahal line items sudah berjumlah total, tanpa bukti baris tercetak; dianggap tersangka karangan dan dikeluarkan dari cek.

## us-hardcase (USD) — verdict: **mismatch**

- `line_items_vs_subtotal`: **verified** (selisih $0.00) — Jumlah line items $134.70, cocok dengan subtotal tercetak $134.70.
- `subtotal_plus_tax_vs_total`: **mismatch** (selisih $10.00) — Subtotal ditambah pajak di luar line items $142.78, tetapi total tercetak $152.78 (selisih $10.00).
- `line_items_plus_tax_vs_total`: **mismatch** (selisih $10.00) — Line items ditambah pajak di luar line items berjumlah $142.78, tetapi total tercetak $152.78 (selisih $10.00). Total tercetak tidak cocok dengan rincian biayanya sendiri.
- Catatan `currency_claim_ignored`: Mata uang dari model "0.00" diabaikan; mata uang konteks dokumen USD yang dipakai.

## uk-water (GBP) — verdict: **verified**

- `line_items_vs_subtotal`: **cannot_verify** — Tidak dapat diverifikasi: subtotal_not_visible_or_untrusted.
- `subtotal_plus_tax_vs_total`: **cannot_verify** — Tidak dapat diverifikasi: subtotal_not_visible_or_untrusted.
- `line_items_plus_tax_vs_total`: **verified** (selisih £0.00) — Line items ditambah pajak di luar line items berjumlah £143.00, cocok dengan total tercetak £143.00.
- Catatan `currency_claim_ignored`: Mata uang dari model "£" diabaikan; mata uang konteks dokumen GBP yang dipakai.
- Catatan `subtotal_suspected_invented`: Subtotal sama dengan total padahal line items sudah berjumlah total, tanpa bukti baris tercetak; dianggap tersangka karangan dan dikeluarkan dari cek.

## sg-telecom (SGD) — verdict: **verified**

- `line_items_vs_subtotal`: **verified** (selisih S$0.00) — Jumlah line items S$55.50, cocok dengan subtotal tercetak S$55.50.
- `subtotal_plus_tax_vs_total`: **verified** (selisih S$0.00) — Subtotal ditambah pajak di luar line items S$60.50, cocok dengan total tercetak S$60.50.
- `line_items_plus_tax_vs_total`: **verified** (selisih S$0.00) — Line items ditambah pajak di luar line items berjumlah S$60.50, cocok dengan total tercetak S$60.50.
- Catatan `currency_claim_ignored`: Mata uang dari model "S" diabaikan; mata uang konteks dokumen SGD yang dipakai.
