"""On-screen text for the toon ref-cam videos: transparent 1080x1920 PNGs (PIL), in this project's own plain style.

Usage: python3 make_overlays.py <episode>   (corner | freekick | penalty)
Writes overlays_<episode>/*.png plus timeline.txt (file start end) that the finish_*.sh scripts read.
Style: a single "correct calls" tag in the top corner, sentence-case subtitles on a soft dark box,
plain choice cards at the end. No scoreboard, no score.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

EP = sys.argv[1] if len(sys.argv) > 1 else "corner"
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "overlays_" + EP)
os.makedirs(OUT, exist_ok=True)
FB = "/usr/share/fonts/opentype/inter/Inter-Black.otf"; FX = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
FS = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
if not os.path.exists(FS): FS = FX
W, H = 1080, 1920
WHITE, GREEN, TEAL, PURPLE = (255, 255, 255), (30, 150, 75), (0, 150, 145), (110, 40, 180)

def canvas(): return Image.new("RGBA", (W, H), (0, 0, 0, 0))

def correct_calls(n=0):
    im = canvas(); d = ImageDraw.Draw(im); f = ImageFont.truetype(FB, 34)
    text = f"CORRECT CALLS: {n}"; tw = f.getlength(text) + 52
    d.rounded_rectangle((40, 70, 40 + tw, 132), 14, fill=(*GREEN, 235))
    d.text((40 + tw / 2, 101), text, font=f, fill=WHITE, anchor="mm")
    return im

def hook(l1, l2, y=380):
    """Opening hook: two big lines, white then pink, outlined so they read over the pitch."""
    im = canvas(); d = ImageDraw.Draw(im)
    for k, (t, col, size) in enumerate(((l1, WHITE, 84), (l2, (255, 105, 180), 70))):
        f = ImageFont.truetype(FB, size)
        d.text((W / 2, y + k * 118), t, font=f, fill=col, anchor="mm", stroke_width=7, stroke_fill=(8, 10, 16))
    return im

def subtitle(text, who=None, colour=None, y=1500, size=56):
    """Sentence-case subtitle centred on a translucent box; optional speaker chip above it."""
    im = canvas(); d = ImageDraw.Draw(im); f = ImageFont.truetype(FX, size)
    lines = []
    for para in text.split("\n"):                 # explicit breaks first, then wrap
        cur = ""
        for w in para.split():
            tryl = (cur + " " + w).strip()
            if f.getlength(tryl) > 880 and cur: lines.append(cur); cur = w
            else: cur = tryl
        lines.append(cur)
    lh = int(size * 1.25); bw = max(f.getlength(l) for l in lines) + 64; bh = lh * len(lines) + 36
    x0, y0 = (W - bw) / 2, y
    d.rounded_rectangle((x0, y0, x0 + bw, y0 + bh), 20, fill=(8, 10, 16, 175))
    for i, l in enumerate(lines): d.text((W / 2, y0 + 18 + lh * i + lh / 2), l, font=f, fill=WHITE, anchor="mm")
    if who:
        fw = ImageFont.truetype(FB, 42); tw = fw.getlength(who) + 44
        d.rounded_rectangle((x0, y0 - 68, x0 + tw, y0 - 10), 14, fill=(*colour, 245), outline=(8, 10, 16, 200), width=3)
        d.text((x0 + tw / 2, y0 - 39), who, font=fw, fill=WHITE, anchor="mm", stroke_width=2, stroke_fill=(8, 10, 16))
    return im

def corner_tag(text, y=70):
    im = canvas(); d = ImageDraw.Draw(im); f = ImageFont.truetype(FB, 30)
    tw = f.getlength(text) + 70
    d.rounded_rectangle((1040 - tw, y, 1040, y + 58), 14, fill=(8, 10, 16, 200))
    d.ellipse((1040 - tw + 20, y + 20, 1040 - tw + 38, y + 38), fill=(230, 50, 50))
    d.text((1040 - 22, y + 29), text, font=f, fill=WHITE, anchor="rm")
    return im

def choices(rows, title, top=640):
    im = canvas(); d = ImageDraw.Draw(im)
    d.text((W / 2, top), title, font=ImageFont.truetype(FB, 64), fill=WHITE, anchor="mm", stroke_width=3, stroke_fill=(8, 10, 16))
    for i, (k, t, sub, col) in enumerate(rows):
        y = top + 100 + i * 190
        d.rounded_rectangle((90, y, 990, y + 160), 26, fill=(245, 246, 250, 240))
        d.rounded_rectangle((110, y + 25, 220, y + 135), 22, fill=col)
        d.text((165, y + 80), k, font=ImageFont.truetype(FB, 64), fill=WHITE, anchor="mm")
        d.text((250, y + 54), t, font=ImageFont.truetype(FB, 54), fill=(20, 22, 30), anchor="lm")
        d.text((252, y + 114), sub, font=ImageFont.truetype(FS, 32), fill=(80, 84, 96), anchor="lm")
    return im

EPISODES = {}
EPISODES["corner"] = [  # (file, image, start, end) in output seconds
    ("calls", correct_calls(), 0.0, 99),
    ("s1", subtitle("Last minute. Corner."), 0.2, 1.8),
    ("replay", corner_tag("REPLAY"), 7.6, 10.6),
    ("s2", subtitle("Did that hit his arm?"), 8.4, 10.6),
    ("s3", subtitle("Handball, ref! He's used his arm!", "#4", PURPLE), 11.6, 13.4),
    ("s4", subtitle("It hit my shoulder!", "#11", TEAL), 13.6, 15.3),
    ("s5", subtitle("Arm... or shoulder?"), 15.4, 16.6),
    ("opts", choices([("A", "Goal stands", "It hit his shoulder. Goal counts.", (40, 160, 80)),
                      ("B", "No goal", "Handball in the build-up.", (200, 70, 60))], "Your decision"), 16.8, 99),
    ("end", subtitle("Comment A or B", y=1180, size=60), 18.4, 99),
]
EPISODES["penalty"] = [
    ("calls", correct_calls(), 0.0, 99),
    ("s1", subtitle("Last minute. No replays."), 0.2, 2.4),
    ("s2", subtitle("It's all on you, ref."), 2.55, 4.5),
    ("replay", corner_tag("SLOW MOTION"), 5.5, 8.5),
    ("s3", subtitle("He took me, ref!", "#9", TEAL), 8.6, 10.5),
    ("s4", subtitle("I got the ball!", "#4", PURPLE), 10.6, 12.7),
    ("s5", subtitle("#4 is already on a yellow."), 12.8, 14.7),
    ("s6", subtitle("Penalty... or dive?"), 14.9, 17.6),
    ("opts", choices([("A", "Penalty", "#4 gets a 2nd yellow. Sent off.", (40, 160, 80)),
                      ("B", "Dive", "Book #9 for simulation.", (220, 130, 30)),
                      ("C", "Play on", "No foul. No card.", (90, 100, 120))], "Your decision"), 17.8, 99),
    ("end", subtitle("Comment A, B or C", y=1370, size=60), 19.6, 99),
]
HOOKS = {"corner": ("GOAL OR HANDBALL?", "You're the ref."), "freekick": ("GOAL OR OFFSIDE?", "You're the ref."),
         "tackle": ("BALL... OR MAN?", "You're the ref.")}
YELLOW = (205, 160, 0)
EPISODES["freekick"] = [
    ("calls", correct_calls(), 0.0, 99),
    ("s1", subtitle("Last minute. Free kick."), 0.2, 1.9),
    ("replay", corner_tag("REPLAY"), 5.2, 8.2),
    ("s2", subtitle("Did he block the keeper's view?"), 5.8, 8.2),
    ("s3", subtitle("I couldn't see it, ref!\nHe's right in front of me!", "#1", YELLOW), 8.3, 10.0),
    ("s4", subtitle("I never touched it!\nI got out of the way!", "#9", PURPLE), 10.2, 11.8),
    ("s5", subtitle("Your assistant\nisn't sure either..."), 12.2, 13.9),
    ("s6", subtitle("Goal... or offside?"), 14.1, 15.3),
    ("opts", choices([("A", "Goal stands", "He ducked. Never touched it. Goal counts.", (40, 160, 80)),
                      ("B", "Offside", "He blocked the keeper's view. No goal.", (200, 70, 60))], "Your decision", top=1040), 15.5, 99),
    ("end", subtitle("Comment A or B", y=1560, size=60), 17.1, 99),
]
EPISODES["tackle"] = [
    ("calls", correct_calls(), 0.0, 99),
    ("s1", subtitle("Last minute. He's through!"), 0.2, 1.9),
    ("replay", corner_tag("REPLAY"), 5.2, 8.2),
    ("s2", subtitle("Did he get the ball?"), 5.8, 7.0),
    ("s2b", subtitle("...He did. Then he got the man."), 7.05, 8.2),
    ("s3", subtitle("I won the ball, ref!\nClean as you like!", "#4", PURPLE), 8.3, 10.0),
    ("s4", subtitle("He was through on goal!\nHe's the last man!", "#8", TEAL), 10.2, 11.8),
    ("s5", subtitle("He got the ball first.\nDoes that make it fair?"), 12.2, 13.9),
    ("s6", subtitle("Ball... or man?"), 14.1, 15.3),
    ("opts", choices([("A", "Play on", "He got the ball. Fair tackle.", (40, 160, 80)),
                      ("B", "Free kick + yellow", "A foul, but just a booking.", (220, 160, 20)),
                      ("C", "Free kick + red", "He took the man. Sent off.", (200, 70, 60))], "Your decision", top=900), 15.5, 99),
    ("end", subtitle("Comment A, B or C", y=1640, size=60), 17.1, 99),
]
ITEMS = EPISODES[EP]
if EP in HOOKS: hook(*HOOKS[EP]).save(os.path.join(OUT, "hook.png"))
with open(os.path.join(OUT, "timeline.txt"), "w") as fh:
    for name, im, a, b in ITEMS:
        im.save(os.path.join(OUT, name + ".png")); fh.write(f"{name} {a} {b}\n")
print("overlays:", len(ITEMS))
