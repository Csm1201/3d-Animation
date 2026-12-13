# Working rules

## Renders and long jobs

- If a render or other long background job stops for any reason (crash,
  segfault, background time limit, container restart), restart it straight
  away without asking. Renders resume from the last saved frame.
- If something goes wrong (a crash, a bad frame, a script error, a failed
  build or push), diagnose and fix it yourself without asking for permission,
  then report what happened and what you did.
- Only stop and ask if the same failure repeats after a fix (for example a
  crash on the same frame twice in a row), or if the fix would change the
  story, script or look of an episode in a way the user hasn't agreed to.
