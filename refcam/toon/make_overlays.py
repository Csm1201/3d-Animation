"""On-screen text for the toon ref-cam videos: transparent 1080x1920 PNGs (PIL), in this project's own plain style.

Usage: python3 make_overlays.py <episode>   (corner | freekick | penalty)
Writes overlays_<episode>/*.png plus timeline.txt (file start end) that the finish_*.sh scripts read.
Style: a single "correct calls" tag in the top corner, sentence-case subtitles on a soft dark box,
plain choice cards at the end. No scoreboard, no score.
"""
import json, os, sys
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

# ---------------------------------------------------------------- episode 4 (story, the sub's own eyes)
FI = "/usr/share/fonts/opentype/inter/Inter-ExtraBoldItalic.otf"
RED, BLUE, BLACK = (200, 40, 40), (40, 90, 210), (25, 25, 30)
def score_bug(clock):
    """Our own TV-style score bug: competition line, team colour blocks, 1-1, clock. No logos."""
    im = canvas(); d = ImageDraw.Draw(im)
    fs, fb, fc = ImageFont.truetype(FB, 22), ImageFont.truetype(FB, 36), ImageFont.truetype(FX, 32)
    x, y = 40, 70
    d.rounded_rectangle((x, y, x + 470, y + 36), 10, fill=(8, 10, 16, 215))
    d.text((x + 16, y + 18), "CHAMPIONS LEAGUE FINAL", font=fs, fill=(235, 235, 240), anchor="lm")
    y2 = y + 42
    d.rounded_rectangle((x, y2, x + 470, y2 + 58), 12, fill=(245, 246, 250, 240))
    d.rectangle((x + 10, y2 + 10, x + 20, y2 + 48), fill=RED); d.text((x + 30, y2 + 29), "RIV", font=fb, fill=(20, 22, 30), anchor="lm")
    d.text((x + 160, y2 + 29), "1–1", font=fb, fill=(20, 22, 30), anchor="mm")
    d.text((x + 290, y2 + 29), "ALD", font=fb, fill=(20, 22, 30), anchor="rm"); d.rectangle((x + 298, y2 + 10, x + 308, y2 + 48), fill=BLUE)
    d.rounded_rectangle((x + 322, y2 + 8, x + 462, y2 + 50), 9, fill=(8, 10, 16, 235))
    d.text((x + 392, y2 + 29), clock, font=fc, fill=(255, 255, 255), anchor="mm")
    return im

def thought(text, y=1500, size=54, said=False):
    """His thoughts: italic, on a soft box, with a white ME chip (dark text). said=True: spoken out loud (upright)."""
    im = canvas(); d = ImageDraw.Draw(im); f = ImageFont.truetype(FX if said else FI, size)
    lines = []
    for para in text.split("\n"):
        cur = ""
        for w in para.split():
            tryl = (cur + " " + w).strip()
            if f.getlength(tryl) > 880 and cur: lines.append(cur); cur = w
            else: cur = tryl
        lines.append(cur)
    lh = int(size * 1.25); bw = max(f.getlength(l) for l in lines) + 64; bh = lh * len(lines) + 36
    x0, y0 = (W - bw) / 2, y
    d.rounded_rectangle((x0, y0, x0 + bw, y0 + bh), 20, fill=(8, 10, 16, 150 if not said else 175))
    for i, l in enumerate(lines):
        d.text((W / 2, y0 + 18 + lh * i + lh / 2), l, font=f, fill=(235, 238, 255) if not said else WHITE, anchor="mm")
    fw = ImageFont.truetype(FB, 42); tw = fw.getlength("ME") + 44
    d.rounded_rectangle((x0, y0 - 68, x0 + tw, y0 - 10), 14, fill=(255, 255, 255, 250), outline=(8, 10, 16, 200), width=3)
    d.text((x0 + tw / 2, y0 - 39), "ME", font=fw, fill=(20, 22, 30), anchor="mm")
    return im

def big_title(text, y=430):
    im = canvas(); d = ImageDraw.Draw(im)
    for k, line in enumerate(text.split("\n")):
        d.text((W / 2, y + k * 112), line, font=ImageFont.truetype(FB, 96), fill=WHITE, anchor="mm", stroke_width=8, stroke_fill=(8, 10, 16))
    return im

EPISODES["bench"] = [   # story seconds (hook 0-3, story 3-28.8, freeze from 28.8); bench_timing.W maps them to output
    ("bug76h", score_bug("76'"), 0.0, 3.0),
    ("title", big_title("CHAMPIONS LEAGUE\nFINAL."), 0.15, 3.0),
    ("t0", thought("My first ever game...\nis a Champions League final."), 0.2, 3.0),
    ("bug74", score_bug("74'"), 3.0, 8.4),
    ("s1", subtitle("Yellow?! He's done his leg!", "RED SUB", RED), 6.1, 7.2),
    ("t1", thought("He's not moving."), 7.3, 8.4),
    ("bug75", score_bug("75'"), 8.4, 12.0),
    ("s2", subtitle("Twenty-three. Bib off.\nYou're on.", "MANAGER", RED), 8.6, 9.8),
    ("t2", thought("Gaffer, I've not even—", said=True), 9.9, 10.9),
    ("s3", subtitle("I know. Go.", "MANAGER", RED), 11.0, 12.0),
    ("bug76", score_bug("76'"), 12.0, 16.0),
    ("s4", subtitle("Keeper goes early.\nAlways to his right.", "#10", RED), 12.3, 13.8),
    ("s5", subtitle("You get a sniff...\nother corner.", "#10", RED), 13.9, 15.3),
    ("bug79", score_bug("79'"), 16.0, 19.0),
    ("s6", subtitle("I've lifted this three times, kid.\nEnjoy the view.", "#5", BLUE), 16.6, 18.8),
    ("bug86", score_bug("86'"), 19.0, 24.2),
    ("s7", subtitle("Shoulder to shoulder!\nPlay on!", "REF", BLACK), 20.05, 21.4),
    ("s8", subtitle("Stay down, son.", "#5", BLUE), 22.1, 23.1),
    ("s9", subtitle("Stop wrestling him.\nYou're quicker. RUN.", "#4", RED), 23.3, 24.2),
    ("bug93", score_bug("90+3'"), 24.2, 99),
    ("t3", thought("Nobody's near me...\nI'm through."), 25.3, 26.7),
    ("t4", thought("He's coming."), 27.1, 28.8),
    ("t5", thought("Keeper's leaning.\nTwo seconds.", y=1560), 28.9, 30.2),
    ("opts", choices([("A", "Hit it right, now", "Trust #10. Wrong-foot him.", (40, 160, 80)),
                      ("B", "Round the keeper", "Take it wide. Risk #5 catching me.", (220, 160, 20)),
                      ("C", "Stop dead", "Let #5 fly past. Then pick my spot.", (200, 70, 60))], "What do I do?", top=900), 30.3, 99),
    ("end", subtitle("Comment A, B or C", y=1640, size=60), 31.2, 99),
]
# ---------------------------------------------------------------- boxing short "SMALL vs BIG"
GOLD = (255, 200, 40)
def step_label(num, word, y=300):
    """Numbered move label: gold number badge + big white word, outlined."""
    im = canvas(); d = ImageDraw.Draw(im); f = ImageFont.truetype(FB, 104); fn = ImageFont.truetype(FB, 72)
    tw = f.getlength(word); x0 = (W - (tw + 140)) / 2
    d.ellipse((x0, y - 60, x0 + 120, y + 60), fill=(*GOLD, 255), outline=(8, 10, 16), width=6)
    d.text((x0 + 60, y + 2), str(num), font=fn, fill=(8, 10, 16), anchor="mm")
    d.text((x0 + 140, y), word, font=f, fill=WHITE, anchor="lm", stroke_width=8, stroke_fill=(8, 10, 16))
    return im
def weight_chips():
    im = canvas(); d = ImageDraw.Draw(im); f = ImageFont.truetype(FB, 50)
    for x, text, col, anc in ((60, "100 KG", (40, 90, 210), "l"), (1020, "60 KG", (200, 40, 40), "r")):
        tw = f.getlength(text) + 48; x0 = x if anc == "l" else x - tw
        d.rounded_rectangle((x0, 1260, x0 + tw, 1340), 18, fill=(*col, 240), outline=(8, 10, 16), width=4)
        d.text((x0 + tw / 2, 1300), text, font=f, fill=WHITE, anchor="mm")
    d.text((W / 2, 1300), "vs", font=ImageFont.truetype(FB, 64), fill=WHITE, anchor="mm", stroke_width=6, stroke_fill=(8, 10, 16))
    return im
def recap():
    im = canvas(); d = ImageDraw.Draw(im); f = ImageFont.truetype(FB, 58); y = 250
    parts = ["SLIP", " > ", "ROLL", " > ", "PIVOT", " > ", "HOOK"]
    total = sum(f.getlength(p_) for p_ in parts); x = (W - total) / 2
    d.rounded_rectangle((x - 50, y - 70, x + total + 50, y + 70), 30, fill=(8, 10, 16, 200))
    for p_ in parts:
        col = (150, 155, 170) if p_ == " > " else GOLD if p_ == "HOOK" else WHITE
        d.text((x, y), p_, font=f, fill=col, anchor="lm"); x += f.getlength(p_)
    return im
def end_card():
    im = canvas(); d = ImageDraw.Draw(im)
    d.text((W / 2, 1250), "Size isn't everything.", font=ImageFont.truetype(FB, 80), fill=WHITE, anchor="mm", stroke_width=7, stroke_fill=(8, 10, 16))
    f = ImageFont.truetype(FX, 56); txt = "Which move should we break down next?"
    lines = ["Which move should we", "break down next?"]
    for k, l in enumerate(lines):
        d.text((W / 2, 1380 + k * 74), l, font=f, fill=WHITE, anchor="mm", stroke_width=5, stroke_fill=(8, 10, 16))
    fc = ImageFont.truetype(FB, 58); tw = fc.getlength("COMMENT BELOW") + 80
    d.rounded_rectangle(((W - tw) / 2, 1540, (W + tw) / 2, 1640), 26, fill=(*GOLD, 250))
    d.text((W / 2, 1590), "COMMENT BELOW", font=fc, fill=(8, 10, 16), anchor="mm")
    return im
EPISODES["boxing"] = [
    ("title", big_title("HOW TO BEAT A\nBIGGER FIGHTER", y=300), 0.1, 2.55),
    ("weights", weight_chips(), 0.4, 2.55),
    ("s1", step_label(1, "SLIP"), 4.6, 5.7),
    ("s2", step_label(2, "ROLL"), 5.8, 6.7),
    ("s3", step_label(3, "PIVOT"), 6.75, 8.5),
    ("s4", step_label(4, "CHECK HOOK"), 8.65, 11.0),
    ("recap", recap(), 13.4, 99),
    ("end", end_card(), 16.2, 99),
]
ITEMS = EPISODES[EP]
if EP == "bench":
    import bench_timing
    ITEMS = [(nm, im, bench_timing.W(a), bench_timing.W(b)) for nm, im, a, b in ITEMS]
    # voiced lines (make_vo.py): each subtitle stays up for its whole line, and a line never starts before the
    # previous one has finished; the A/B/C cards wait for the last thought. Start times go to make_audio.py.
    vo_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sfx", "b4_vo", "durations.json")
    VO = json.load(open(vo_path)) if os.path.exists(vo_path) else {}
    fitted, vo_at, prev_end, shift = [], {}, 0.0, 0.0
    for nm, im, a, b in ITEMS:
        if nm in VO:
            a = max(a, prev_end + 0.5); b = max(b, a + VO[nm]["dur"] + 0.3)   # room to breathe between lines
            prev_end = b; vo_at[nm] = round(a, 3)
        elif nm in ("opts", "end"):
            shift = max(shift, prev_end + 0.1 - a) if nm == "opts" else shift; a += shift
        fitted.append((nm, im, round(a, 3), round(b, 3)))
    ITEMS = fitted
    json.dump(vo_at, open(os.path.join(OUT, "vo_times.json"), "w"), indent=1)
if EP in HOOKS: hook(*HOOKS[EP]).save(os.path.join(OUT, "hook.png"))
with open(os.path.join(OUT, "timeline.txt"), "w") as fh:
    for name, im, a, b in ITEMS:
        im.save(os.path.join(OUT, name + ".png")); fh.write(f"{name} {a} {b}\n")
print("overlays:", len(ITEMS))
