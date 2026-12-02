"""Draws the on-screen graphics for the toon video as transparent 1080x1920 PNGs (PIL).

Writes overlays/*.png plus overlays/timeline.txt (file start end) that finish_toon.sh reads.
All titles / team names are original to this project.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

EP = sys.argv[1] if len(sys.argv) > 1 else "ep1"
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "overlays" if EP == "ep1" else "overlays_" + EP)
os.makedirs(OUT, exist_ok=True)
FB = "/usr/share/fonts/opentype/inter/Inter-Black.otf"; FX = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
W, H = 1080, 1920
YEL, BLU, RED, WHITE = (255, 205, 40), (40, 110, 255), (235, 45, 40), (255, 255, 255)

def canvas(): return Image.new("RGBA", (W, H), (0, 0, 0, 0))
def rounded(d, box, r, fill, outline=None, width=0): d.rounded_rectangle(box, r, fill=fill, outline=outline, width=width)

def hud(part="PART 1", score="BLU 1–1 RED", clock="90+4'"):
    im = canvas(); d = ImageDraw.Draw(im)
    # series badge, top left
    rounded(d, (40, 70, 360, 170), 16, (10, 12, 20, 235), WHITE, 4)
    d.text((200, 104), "YOUR CALL", font=ImageFont.truetype(FB, 40), fill=WHITE, anchor="mm")
    d.text((200, 145), part, font=ImageFont.truetype(FX, 26), fill=YEL, anchor="mm")
    # "correct calls" tag under the badge
    rounded(d, (40, 182, 360, 236), 12, (20, 120, 60, 235), WHITE, 3)
    d.text((200, 209), "✓ CORRECT CALLS", font=ImageFont.truetype(FB, 28), fill=WHITE, anchor="mm")
    # scoreboard, top right
    rounded(d, (640, 70, 1040, 150), 12, (10, 12, 20, 235))
    d.rectangle((640, 70, 652, 150), fill=BLU); d.rectangle((1028, 70, 1040, 150), fill=RED)
    d.text((840, 100), score, font=ImageFont.truetype(FB, 40), fill=WHITE, anchor="mm")
    d.text((840, 135), "CUP FINAL", font=ImageFont.truetype(FX, 20), fill=(200, 200, 210), anchor="mm")
    rounded(d, (890, 160, 1040, 206), 10, (10, 12, 20, 235))
    d.ellipse((906, 176, 920, 190), fill=RED)
    d.text((980, 183), clock, font=ImageFont.truetype(FB, 28), fill=WHITE, anchor="mm")
    return im

def caption(parts, y=1240, size=76, maxw=940):
    """parts: list of (text, colour). Bold white caption with a thick dark outline, centred, word-wrapped."""
    font = ImageFont.truetype(FB, size)
    words = [(w, c) for t, c in parts for w in t.split()]
    lines, cur, cw = [], [], 0
    sp = font.getlength(" ")
    for w, c in words:
        wl = font.getlength(w)
        if cur and cw + sp + wl > maxw: lines.append(cur); cur, cw = [], 0
        cur.append((w, c, wl)); cw += (sp if cw else 0) + wl
    if cur: lines.append(cur)
    im = canvas(); d = ImageDraw.Draw(im)
    for li, line in enumerate(lines):
        total = sum(x[2] for x in line) + sp * (len(line) - 1); x = (W - total) / 2; yy = y + li * size * 1.08
        for w, c, wl in line:
            d.text((x, yy), w, font=font, fill=c, stroke_width=9, stroke_fill=(15, 15, 20))
            x += wl + sp
    return im

def tag(text, colour, y=230):
    im = canvas(); d = ImageDraw.Draw(im); f = ImageFont.truetype(FB, 30)
    tw = f.getlength(text)
    d.ellipse((1040 - tw - 38, y + 6, 1040 - tw - 20, y + 24), fill=colour)
    d.text((1040, y), text, font=f, fill=WHITE, anchor="ra", stroke_width=4, stroke_fill=(15, 15, 20))
    return im

def banner(text, y, angle=3, fill=YEL, fg=(25, 20, 10), size=64, pad=34):
    f = ImageFont.truetype(FB, size); tw = f.getlength(text)
    b = Image.new("RGBA", (int(tw + pad * 2 + 20), size + pad * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(b)
    rounded(d, (10, 10, b.width - 10, b.height - 10), 14, fill, WHITE, 5)
    d.text((b.width / 2, b.height / 2), text, font=f, fill=fg, anchor="mm")
    b = b.rotate(angle, expand=True, resample=Image.BICUBIC)
    im = canvas(); im.alpha_composite(b, (int((W - b.width) / 2), int(y - b.height / 2))); return im

def options(rows=None, title="WHAT'S YOUR CALL?"):
    im = canvas(); d = ImageDraw.Draw(im)
    im.alpha_composite(banner(title, 520, 3))
    rows = rows or [("A", "PENALTY", "#4 gets a 2nd yellow. Sent off.", (40, 170, 70)),
            ("B", "DIVE", "Book #9 for simulation.", (230, 140, 20)),
            ("C", "PLAY ON", "No foul. No card.", (90, 100, 120))]
    for i, (k, t, sub, col) in enumerate(rows):
        y = 760 + i * 190
        rounded(d, (90, y, 990, y + 160), 22, (12, 14, 22, 235), WHITE, 4)
        d.ellipse((115, y + 25, 225, y + 135), fill=col)
        d.text((170, y + 80), k, font=ImageFont.truetype(FB, 64), fill=WHITE, anchor="mm")
        d.text((260, y + 52), t, font=ImageFont.truetype(FB, 58), fill=WHITE, anchor="lm")
        d.text((262, y + 116), sub, font=ImageFont.truetype(FX, 32), fill=(205, 208, 220), anchor="lm")
    return im

def endcard(choices=(("COMMENT", WHITE), ("A, B", YEL), ("OR", WHITE), ("C", YEL)), nxt="ANSWER IN PART 2", y=1380):
    im = canvas()
    im.alpha_composite(caption(list(choices), y=y, size=70))
    b = banner(nxt, y + 220, -4, fill=RED, fg=WHITE, size=54, pad=26); im.alpha_composite(b)
    return im

EPISODES = {}
EPISODES["ep1"] = [  # file, image, start, end (output seconds)
    ("hud", hud(), 0.0, 99),
    ("c1", caption([("CUP FINAL.", WHITE), ("90+4'.", YEL), ("1–1.", WHITE)]), 0.2, 2.4),
    ("c2", caption([("VAR IS", WHITE), ("DOWN.", RED), ("IT'S ALL ON YOU, REF.", WHITE)]), 2.55, 4.5),
    ("slowmo", tag("SLOW-MO", (255, 255, 255)), 5.5, 8.5),
    ("c3", caption([("HE", WHITE), ("TOOK", YEL), ("ME, REF!", WHITE)]), 8.6, 10.5),
    ("c4", caption([("I GOT THE", WHITE), ("BALL!", YEL)], size=90), 10.6, 12.7),
    ("c5", caption([("#4 IS ALREADY ON A", WHITE), ("YELLOW.", YEL)]), 12.8, 14.7),
    ("c6", caption([("PENALTY...", WHITE)]), 14.9, 16.0),
    ("c7", caption([("PENALTY... OR", WHITE), ("DIVE?", YEL)]), 16.0, 17.6),
    ("opts", options(), 17.8, 99),
    ("end", endcard(), 19.6, 99),
]
EPISODES["ep2"] = [
    ("hud", hud("EPISODE 2", "BLU 1–2 RED", "90+6'"), 0.0, 99),
    ("c1", caption([("LAST KICK", YEL), ("OF THE GAME. CORNER.", WHITE)]), 0.15, 1.6),
    ("p1", caption([("HEADED!", YEL)], y=900, size=96), 2.05, 2.7),
    ("p2", caption([("POST!", YEL)], y=900, size=110), 2.75, 3.25),
    ("p3", caption([("PUNCHED!", YEL)], y=900, size=96), 3.3, 3.85),
    ("p4", caption([("OFF HIS SHIN!", YEL)], y=900, size=90), 4.2, 4.65),
    ("p5", caption([("VOLLEY!", YEL)], y=900, size=110), 5.5, 5.95),
    ("goal", caption([("GOOOAL!", YEL)], y=820, size=150), 6.05, 7.6),
    ("slowmo", tag("SLOW-MO", (255, 255, 255)), 7.6, 10.6),
    ("c2", caption([("WAIT... DID THAT HIT HIS", WHITE), ("HAND?", YEL)]), 8.4, 10.6),
    ("c3", caption([("HANDBALL,", YEL), ("REF!", WHITE)], size=90), 11.6, 13.4),
    ("c4", caption([("IT HIT MY", WHITE), ("SHOULDER!", YEL)], size=88), 13.6, 15.3),
    ("c5", caption([("HAND... OR", WHITE), ("SHOULDER?", YEL)]), 15.4, 16.6),
    ("opts", options([("A", "GOAL STANDS", "It hit his shoulder. 2–2!", (40, 170, 70)),
                      ("B", "NO GOAL", "Handball in the build-up.", (230, 140, 20))]), 16.8, 99),
    ("end", endcard((("COMMENT", WHITE), ("A", YEL), ("OR", WHITE), ("B", YEL)), "ANSWER NEXT EPISODE", 1250), 18.4, 99),
]
ITEMS = EPISODES[EP]
with open(os.path.join(OUT, "timeline.txt"), "w") as fh:
    for name, im, a, b in ITEMS:
        im.save(os.path.join(OUT, name + ".png")); fh.write(f"{name} {a} {b}\n")
print("overlays:", len(ITEMS))
