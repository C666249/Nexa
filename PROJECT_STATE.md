# Nexa Project State

The `lab-todo-gold34` branch builds Nexa Lab (`com.nexa.app.lab`, `1.0.34-lab.6`, code `103406`) from the original Stable 1.0.34 ZIP. See [the Lab.6 handoff](dev-logs/nexa-lab6.md) and [the Todo Lab baseline](dev-logs/nexa-todo-lab.md).

Current release: 1.0.34 / versionCode 39.

Channels:
- Stable: com.nexa.app / Nexa / 1.0.34
- Beta: com.nexa.app.beta / Nexa β / 1.0.34-beta.1
- Clou: com.nexa.app.clou / Nexa Clou / 1.0.34-clou.1

1.0.34 fixes Todo search navigation and history dismissal, allows inline checklist child editing, and adds long-press drag merging of two single Todos into a new checklist. Both original reminders and source metadata survive. See RELEASE_NOTES_1.0.34.md and dev-logs/nexa-1.0.34.md. Android's newer 1.0.33 assets were reconciled into ui/ before implementation delivery; both mirrors are synchronized.
