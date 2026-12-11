# Stable 1.0.137 / 137

Separate message-send activity from archive persistence. Update currentSessionSentAt only after accepted user bubble; reset at session switches/deletion/init. Retain old updated on passive saves, and sort archive by actual activity. Existing overwritten historical dates not guessed. Device QA pending.
