#!/usr/bin/env python3
"""Generate synthetic UK water (GBP) + Singapore telecom (SGD) samples.

No cleanly-licensed public example was found on 21 Dec 2026 (search
results were real customers' bills or unlicensed PDFs), so these are
synthetic, clearly labelled SAMPLE, fictional provider/people/amounts,
same style as make_samples.py. Arithmetic is consistent; see comments.
"""
import json, os
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(__file__), "..", "samples")
os.makedirs(OUT, exist_ok=True)
F = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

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

# --- UK water, GBP. Domestic water is VAT zero-rated in the UK. ---
# 42 m3: water 42 x 1.85 = 77.70 ; wastewater 42 x 1.12 = 47.04 ;
# standing charge 18.26 ; subtotal = total = 143.00 ; VAT 0.00.
uk_rows = [
    ("Account holder:  J. SAMPLE", "", False, 28),
    ("Account number:  0000 1234 5678", "", False, 28),
    ("Supply address:  1 Example Road, London", "", False, 28),
    ("Billing period:  1 April 2026 - 30 September 2026", "", False, 28),
    ("Due date:  21 October 2026", "", True, 28),
    ("---", "", False, 28),
    ("Water used:  42 cubic metres", "", True, 30),
    ("Water supply  42 m3 x £1.85", "£77.70", False, 28),
    ("Wastewater  42 m3 x £1.12", "£47.04", False, 28),
    ("Standing charge", "£18.26", False, 28),
    ("Subtotal", "£143.00", True, 28),
    ("VAT (zero-rated for domestic water)", "£0.00", False, 28),
]
bill("uk-water-synthetic.png", "Riverside Water (SAMPLE)",
     "Water and wastewater bill - synthetic test document, not a real bill",
     uk_rows, ("TOTAL DUE", "£143.00"),
     ["This is a synthetic document created for software testing.",
      "All names, numbers and amounts are fictional."],
     accent=(10, 110, 110))
uk_gt = {
    "document": "uk-water-synthetic.png", "synthetic": True,
    "source": "Synthetic; no cleanly-licensed public UK water bill found 21 Dec 2026",
    "provider": "Riverside Water", "country": "GB", "language": "en",
    "currency": "GBP", "billing_period": "2026-04-01 to 2026-09-30",
    "due_date": "2026-10-21", "usage_m3": 42,
    "line_items": [
        {"label": "Water supply", "amount": 77.70},
        {"label": "Wastewater", "amount": 47.04},
        {"label": "Standing charge", "amount": 18.26}],
    "subtotal": 143.00, "tax_label": "VAT (zero-rated for domestic water)",
    "tax_amount": 0.00, "total_due": 143.00, "arithmetic_consistent": True}

# --- Singapore telecom, SGD. GST 9% since 1 Jan 2024. ---
# plan 38.00 + caller ID 5.00 + roaming pass 12.50 = subtotal 55.50 ;
# GST 9% = 4.995 -> 5.00 ; total 60.50.
sg_rows = [
    ("Account holder:  J. SAMPLE", "", False, 28),
    ("Account number:  0000-1234-5678", "", False, 28),
    ("Mobile number:  +65 9000 0000", "", False, 28),
    ("Billing period:  1 November 2026 - 30 November 2026", "", False, 28),
    ("Due date:  21 December 2026", "", True, 28),
    ("---", "", False, 28),
    ("Mobile plan 100GB", "S$38.00", False, 28),
    ("Caller ID", "S$5.00", False, 28),
    ("Roaming pass (7 days)", "S$12.50", False, 28),
    ("Subtotal", "S$55.50", True, 28),
    ("GST (9%)", "S$5.00", False, 28),
]
bill("sg-telecom-synthetic.png", "Meridian Mobile (SAMPLE)",
     "Mobile bill - synthetic test document, not a real bill",
     sg_rows, ("TOTAL DUE", "S$60.50"),
     ["This is a synthetic document created for software testing.",
      "All names, numbers and amounts are fictional."],
     accent=(120, 40, 110))
sg_gt = {
    "document": "sg-telecom-synthetic.png", "synthetic": True,
    "source": "Synthetic; no cleanly-licensed public Singapore telecom bill found 21 Dec 2026",
    "provider": "Meridian Mobile", "country": "SG", "language": "en",
    "currency": "SGD", "billing_period": "2026-11-01 to 2026-11-30",
    "due_date": "2026-12-21", "usage_kwh": None,
    "line_items": [
        {"label": "Mobile plan 100GB", "amount": 38.00},
        {"label": "Caller ID", "amount": 5.00},
        {"label": "Roaming pass (7 days)", "amount": 12.50}],
    "subtotal": 55.50, "tax_label": "GST (9%)",
    "tax_amount": 5.00, "total_due": 60.50, "arithmetic_consistent": True}

for name, gt in [("uk-water-synthetic.ground-truth.json", uk_gt),
                 ("sg-telecom-synthetic.ground-truth.json", sg_gt)]:
    with open(os.path.join(OUT, name), "w") as fh:
        json.dump(gt, fh, indent=2, ensure_ascii=False)
print("written uk-water-synthetic.png, sg-telecom-synthetic.png + ground truth")
