# Stable 64 / 1.0.58

- New Home concave-star Agent entry and bottom chat sheet; old Space entry removed from active workspace.
- Separate provider conversation loop, strict local tool protocol, app-owned Todo/Note/Topic operations and linked result cards. No generated-code execution. All writes require a reviewed single-use plan with current-state revalidation.
- Existing merge routine and reminder scheduling retained. Checklist status is derived from actual children, not fabricated progress. Existing regex implementation retained as compatibility code but the normal send path is model-first.
- Both providers require valid credentials; the prior default Agnes API key was empty. This revision reuses the existing endpoints/models; no live API or physical device test yet. User-selected provider receives query and scoped search results.
- Regression coverage: validation, unknown IDs, stale/duplicate plans, mocked host integration, navigation/sheet wiring and mirrored assets.
