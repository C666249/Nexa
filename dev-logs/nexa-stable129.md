# Stable 1.0.123 / 129

Replace fixed-deadline smoothstep and final scroll(true) with distance-aware ramp/cruise/exponential landing, continuous logical position and live bottom target. Same button callback for both glyphs. Exact alignment only inside 0.5 CSS px with target quiet for 64 ms. Manual scroll cancels, reduced motion unchanged; no FMV changes. Tested static distances, streaming growth/shrink, 60/120Hz and quantized display. Device validation pending.
