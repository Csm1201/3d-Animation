"""Episode 4 pacing: maps story time to output time. Shared by bench_scene.py, make_overlays.py and make_audio.py.

Output: hook 0-3s (story 15.15-16.0 in slow motion), then the story from 3.0 to 28.8 in segments,
each played at its own rate (story seconds per output second; <1 = slower), then the freeze.
The talking beats play slowest so the lines can be read; the action stays close to real time.
"""
FPS = 30
HOOK = 3.0
FREEZE = 10.0
SEGS = [            # (story start, story end, rate)
    (3.0, 3.9, 0.75),     # #10's run: time to see him and #5 coming
    (3.9, 4.6, 0.4),      # the tackle, in slow motion
    (4.6, 8.4, 0.6),      # aftermath, the yellow, "He's not moving"
    (8.4, 12.0, 0.45),    # the manager's call
    (12.0, 14.75, 0.45),  # #10 on the stretcher
    (14.75, 16.0, 0.7),   # walking on
    (16.0, 19.0, 0.65),   # first touch, #5's line
    (19.0, 20.9, 0.75),   # bodied once
    (20.9, 24.2, 0.6),    # bodied twice, #4 hauls us up
    (24.2, 28.8, 0.75),   # through on goal
]
# frame counts per segment (the timeline is built from these, so audio, overlays and frames agree)
NSEG = [int(round((b - a) / r * FPS)) for a, b, r in SEGS]
_OUT0 = [HOOK]
for n in NSEG: _OUT0.append(_OUT0[-1] + n / FPS)
FREEZE_AT = _OUT0[-1]                 # output second the freeze starts
D = FREEZE_AT + FREEZE                # total length


def W(t):
    """Old timeline (story == output from 3.0, freeze from 28.8) -> new output seconds."""
    if t <= HOOK: return t
    for (a, b, r), o, n in zip(SEGS, _OUT0, NSEG):
        if t <= b: return o + (t - a) / (b - a) * n / FPS
    return FREEZE_AT + (t - SEGS[-1][1])


def shots():
    """(name, duration, story start, rate) list for the render timeline."""
    out = [("hook", HOOK, 15.15, 0.2833)]
    for (a, b, r), n in zip(SEGS, NSEG): out.append(("live", n / FPS, a, (b - a) / (n / FPS)))
    out.append(("freeze", FREEZE, 28.8, 0.0))
    return out


if __name__ == "__main__":
    print(f"freeze at {FREEZE_AT:.3f}s, total {D:.3f}s")
