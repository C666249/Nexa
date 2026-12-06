# Stable 49 / 1.0.43

- Content library now uses actual Todo-style cards, Note preview cards and Daily cards in all filters; retains independent shared tags and Stable updater. Existing favorites unaffected.
- One persistent magnifier follows the search capsule; measured geometry is cached between real resize/route updates and not read every animation frame. Press spring excluded for the shared glyph.
- Reveal opacity and translate apply to the whole outer card including border, background and shadow; starts at 0. Note swipe wrapper included, nested checklist children no longer double-animate.
- Fixed signing unchanged. CI and device acceptance pending.
