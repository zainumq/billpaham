#!/usr/bin/env python3
"""Generate synthetic, clearly-labelled bill samples + ground truth for BillPaham first test.
All providers, people, account numbers and amounts are fictional."""
import json, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), "..", "samples")
os.makedirs(OUT, exist_ok=True)
F = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FM = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"

def font(p, s): return ImageFont.truetype(p, s)

def bill(filename, title, subtitle, rows, total_row, footer, accent=(16, 92, 140)):
    W, H = 1000, 1400
    img = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 150], fill=accent)
    d.text((50, 30), title, font=font(FB, 44), fill="white")
    d.text((50, 92), subtitle, font=font(F, 26), fill=(220, 235, 245))
    y = 200
    for left, right, bold, size in rows:
        if left == "---":
            d.line([50, y + 10, W - 50, y + 10], fill=(180, 180, 180), width=2); y += 34; continue
        f = font(FB if bold else F, size)
        d.text((50, y), left, font=f, fill=(20, 20, 20))
        if right:
            w = d.textlength(right, font=f)
            d.text((W - 50 - w, y), right, font=f, fill=(20, 20, 20))
        y += size + 18
    y += 10
    d.rectangle([40, y, W - 40, y + 84], outline=accent, width=3)
    d.text((60, y + 18), total_row[0], font=font(FB, 36), fill=(20, 20, 20))
    w = d.textlength(total_row[1], font=font(FB, 40))
    d.text((W - 60 - w, y + 14), total_row[1], font=font(FB, 40), fill=accent)
    y += 120
    for line in footer:
        d.text((50, y), line, font=font(F, 23), fill=(90, 90, 90)); y += 34
    img.save(os.path.join(OUT, filename))
    return img

# --- 1. English (US electricity, fictional provider) ---
# 612 kWh: energy 612*0.1420=86.904 -> 86.90 ; delivery 612*0.0585=35.802 -> 35.80
# subtotal 86.90+35.80+12.00 = 134.70 ; tax 6% = 8.082 -> 8.08 ; total 142.78
us_rows = [
    ("Account holder:  J. SAMPLE", "", False, 28),
    ("Account number:  0000-1234-5678", "", False, 28),
    ("Service address:  123 Example Street", "", False, 28),
    ("Billing period:  Nov 1, 2026 - Nov 30, 2026", "", False, 28),
    ("Due date:  Dec 21, 2026", "", True, 28),
    ("---", "", False, 28),
    ("Electricity usage:  612 kWh", "", True, 30),
    ("Energy charge  612 kWh x $0.1420", "$86.90", False, 28),
    ("Delivery charge  612 kWh x $0.0585", "$35.80", False, 28),
    ("Monthly service fee", "$12.00", False, 28),
    ("Subtotal", "$134.70", True, 28),
    ("Sales tax (6%)", "$8.08", False, 28),
]
bill("us-electricity-synthetic.png", "NorthStar Electric (SAMPLE)",
     "Electricity bill - synthetic test document, not a real bill",
     us_rows, ("TOTAL DUE", "$142.78"),
     ["This is a synthetic document created for software testing.",
      "All names, numbers and amounts are fictional."])
us_gt = {
    "document": "us-electricity-synthetic.png", "synthetic": True,
    "provider": "NorthStar Electric", "country": "US", "language": "en",
    "currency": "USD", "billing_period": "2026-11-01 to 2026-11-30",
    "due_date": "2026-12-21", "usage_kwh": 612,
    "line_items": [
        {"label": "Energy charge", "amount": 86.90},
        {"label": "Delivery charge", "amount": 35.80},
        {"label": "Monthly service fee", "amount": 12.00}],
    "subtotal": 134.70, "tax_label": "Sales tax (6%)", "tax_amount": 8.08,
    "total_due": 142.78, "arithmetic_consistent": True}

# --- 2. Indonesian electricity (fictional provider, PLN-style layout, not PLN) ---
# 245 kWh x Rp1.444,70 = 353.951,50 -> Rp353.952 ; PPJ 3% = 10.618,56 -> Rp10.619
# admin Rp3.000 ; total 353.952+10.619+3.000 = 367.571
id_rows = [
    ("Nama pelanggan:  CONTOH PELANGGAN", "", False, 27),
    ("ID pelanggan:  0000 1234 5678", "", False, 27),
    ("Tarif/Daya:  R-1/1300 VA", "", False, 27),
    ("Periode tagihan:  November 2026", "", False, 27),
    ("Jatuh tempo:  20 Desember 2026", "", True, 27),
    ("---", "", False, 27),
    ("Pemakaian listrik:  245 kWh", "", True, 30),
    ("Biaya pemakaian 245 kWh x Rp1.444,70", "Rp353.952", False, 27),
    ("Pajak penerangan jalan (PPJ 3%)", "Rp10.619", False, 27),
    ("Biaya administrasi", "Rp3.000", False, 27),
]
bill("id-listrik-sintetis.png", "ListrikNusantara (CONTOH)",
     "Tagihan listrik - dokumen uji sintetis, bukan tagihan asli",
     id_rows, ("TOTAL TAGIHAN", "Rp367.571"),
     ["Dokumen sintetis untuk pengujian perangkat lunak.",
      "Semua nama, nomor, dan nominal adalah fiktif."],
     accent=(140, 60, 16))
id_gt = {
    "document": "id-listrik-sintetis.png", "synthetic": True,
    "provider": "ListrikNusantara", "country": "ID", "language": "id",
    "currency": "IDR", "billing_period": "November 2026",
    "due_date": "2026-12-20", "usage_kwh": 245,
    "line_items": [
        {"label": "Biaya pemakaian", "amount": 353952},
        {"label": "Pajak penerangan jalan (PPJ 3%)", "amount": 10619},
        {"label": "Biaya administrasi", "amount": 3000}],
    "subtotal": None, "tax_label": "Pajak penerangan jalan (PPJ 3%)",
    "tax_amount": 10619, "total_due": 367571, "arithmetic_consistent": True}

# --- 3. Hard case: same US bill but total deliberately WRONG + blurred total area ---
# line items sum to 142.78 but printed total says $152.78 (off by exactly $10)
hard_rows = list(us_rows)
img = bill("us-electricity-hardcase.png", "NorthStar Electric (SAMPLE)",
     "Electricity bill - synthetic HARD CASE: total does not match line items",
     hard_rows, ("TOTAL DUE", "$152.78"),
     ["Synthetic hard case: printed total is $10.00 higher than",
      "the sum of the line items above. Fictional data."])
# blur only the total amount region (right side of total box)
# total box y: recompute roughly - blur bottom-right quadrant of total box
crop = img.crop((620, 1010, 960, 1110)).filter(ImageFilter.GaussianBlur(6))
img.paste(crop, (620, 1010))
img.save(os.path.join(OUT, "us-electricity-hardcase.png"))
hard_gt = dict(us_gt)
hard_gt.update({"document": "us-electricity-hardcase.png",
                "total_due_printed": 152.78, "total_due_correct_sum": 142.78,
                "arithmetic_consistent": False,
                "note": "Printed total is $10 too high and blurred; model must not invent a clean reading."})

for name, gt in [("us-electricity-synthetic.ground-truth.json", us_gt),
                 ("id-listrik-sintetis.ground-truth.json", id_gt),
                 ("us-electricity-hardcase.ground-truth.json", hard_gt)]:
    with open(os.path.join(OUT, name), "w") as fh:
        json.dump(gt, fh, indent=2, ensure_ascii=False)
print("samples written:", sorted(os.listdir(OUT)))
