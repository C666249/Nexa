# Stable 148

Based on Stable 147, commit `f1aab86`. The new motion is confined to the plan step list. An intrinsic-height grid opens from the divider when the planner supplies rows. The counter, progress track and state glyphs keep their prior behavior. Historical cards render at their saved state.

A regression test reproduced a fully receipted plan stuck in the running phase when final checkpoint persistence failed and the user retried. The existing resume path verifies saved writes. The executor then retries the completed checkpoint without calling the tool again.

Local verification before publication:

- 358 Node tests passed, including final save failure followed by retry. Both changed JavaScript files parsed and all 33 WebView assets matched their Android mirrors. Two historical source-format assertions require LF in the Windows checkout.
- Headless Chrome, 340 CSS-pixel container, production card renderer and stylesheet with isolated glyph/host fixtures. Sampling the 360 ms transition at 0, 60, 180 and 360 ms gave list heights of 0, 42.125, 67.766 and 70.5 CSS pixels. The counter remained 0 / 2. Restored and reduced-motion lists measured 70.5 pixels with no list animation.
- Native signing and publication use the existing Stable workflow. No storage migration or FMV repository changes.
