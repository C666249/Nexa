# Stable 149 · Agent response handling

Baseline: Stable 148 (`9f0b4dc`). Verified its published APK through the 147 in-app updater on Android 15, followed by a cold start and visual confirmation of the existing test Todo.

## Changes against 148

- The compatible Chat Completions client decodes SSE and JSON as strict UTF-8. Streaming still retains incomplete byte sequences between reads. Invalid bytes and invalid provider JSON produce localized errors. EOF requires a normal stop or the stream terminator. Token limit, filtering and unsupported completion reasons stop processing before local execution.
- Chat previews display the text of the explicit reply field. Plain-text compatibility is decided at completion. The presentation layer unwraps bounded, reply-only JSON wrappers, retaining newlines, emoji and Markdown. Inline provider markers at the start of a response are withheld. Malformed protocol goes through the existing bounded repair loop. The existing allowlisted protocol parser and receipt-backed executor keep ownership of actions.
- Decisions informed by [Chat Completions](https://developers.openai.com/api/reference/resources/chat), [UTF-8 decoding](https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder/fatal) and [Building effective agents](https://www.anthropic.com/research/building-effective-agents).

## Verification before publication

- 362 Node tests passed. The new tests reproduce double-wrapped prose, malformed byte streams, provider JSON diagnostics, abnormal termination and premature EOF. Existing tests cover split multibyte text, guarded tools and receipt-based Work progress.
- Headless Chrome with the real app page, production send path and scripted provider responses. Saw decoded Chinese/emoji/newline, a complete plain-text reply, a localized interruption error for an unfinished create request and a repaired natural-language reply. All fixtures consumed, zero Todos created.
- The original user incident did not include a raw provider response. No personal API key or live model account was used in the replay.
