# Stable 141

Trace layout bug reproduced in minimal Chromium fixture: constrained grid rows with min-height 20px overflowed with 40–48px content. Non-shrinking vertical flow passed 42 sampled heights. Preserve existing row stagger, reverse order, icons and real tool state. No change to manual swipe implementation in this release. Baseline historical comparison: Stable119,137,138 delete and relevant motion functions unchanged. Physical WebView acceptance pending.
