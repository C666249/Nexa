# Stable 56 / 1.0.50

Restored navIndicator verbatim from Lab.8 commit e4140a0fa9a12fa8e06900ef7366f27acba9943f. Stable 55 was writing final coordinates directly; CSS intentionally does not tween the transform because Lab.8 drives it with RAF spring integration. Keep current shell, CSS, routes, all Todo changes, Note transitions and signing untouched. Frame simulation covers initialization, intermediate positions, rapid reversal, final landing, reduced motion. Device verification pending.
