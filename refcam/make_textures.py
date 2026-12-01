"""Signage textures for the stadium (fictional sponsors only)."""
from PIL import Image, ImageDraw, ImageFont
import os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tex")
BLK = "/usr/share/fonts/opentype/inter/Inter-Black.otf"
BLD = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
ADS = [("VOLTA", (10, 30, 120), (255, 255, 255)), ("KICKFUEL", (230, 40, 30), (255, 230, 0)),
       ("NORTHWIND AIR", (255, 255, 255), (10, 50, 140)), ("ARENA 26", (20, 20, 20), (0, 230, 120)),
       ("PRIMO BANK", (0, 120, 90), (255, 255, 255)), ("SKYTEL", (255, 200, 0), (20, 20, 20))]
W, H = 1600, 180
atlas = Image.new("RGB", (W, H * len(ADS)))
for i, (txt, bg, fg) in enumerate(ADS):
    im = Image.new("RGB", (W, H), bg); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(BLK, 120); bb = d.textbbox((0, 0), txt, font=f)
    d.text(((W - (bb[2] - bb[0])) // 2 - bb[0], (H - (bb[3] - bb[1])) // 2 - bb[1]), txt, font=f, fill=fg)
    for x in range(0, W, 4): d.line([(x, 0), (x, H)], fill=tuple(int(c * 0.82) for c in bg) if txt else bg, width=1)  # LED pixel grid
    f2 = ImageFont.truetype(BLK, 120); d.text(((W - (bb[2] - bb[0])) // 2 - bb[0], (H - (bb[3] - bb[1])) // 2 - bb[1]), txt, font=f2, fill=fg)
    atlas.paste(im, (0, i * H))
atlas.save(os.path.join(D, "ads.png"))
# big screen
im = Image.new("RGB", (1600, 640), (8, 10, 18)); d = ImageDraw.Draw(im)
d.rectangle([0, 0, 1600, 120], fill=(20, 60, 160)); f = ImageFont.truetype(BLK, 80)
d.text((40, 18), "HOME", font=f, fill="white"); d.text((1240, 18), "AWAY", font=f, fill="white")
f = ImageFont.truetype(BLK, 300); d.text((420, 170), "1 - 1", font=f, fill=(255, 255, 255))
f = ImageFont.truetype(BLD, 90); d.text((640, 520), "67:12", font=f, fill=(255, 210, 0))
im.save(os.path.join(D, "screen.png"))
# ribbon board between tiers
im = Image.new("RGB", (2400, 100), (5, 5, 10)); d = ImageDraw.Draw(im); f = ImageFont.truetype(BLK, 70)
x = 0
while x < 2400:
    for txt, bg, fg in ADS[:4]:
        d.text((x + 30, 12), txt, font=f, fill=fg if fg != (20, 20, 20) else (255, 255, 255)); x += 600
im.save(os.path.join(D, "ribbon.png")); print("ok")
