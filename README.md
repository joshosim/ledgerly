# Ledgerly
Local-first 3D finance + habit app. React, TypeScript, Vite, Tailwind, React Three Fiber, Framer Motion, Zustand, SQLite (sql.js, persisted on-device).

    npm install
    npm run dev        # browser at http://localhost:1420
    npm test           # financial + habit engine tests
    npm run build

## Desktop (Apple Silicon Mac)
    npx tauri icon path/to/1024px-logo.png   # generates src-tauri/icons
    npm run tauri build                       # needs Rust (rustup) + Xcode CLT

## Reminders
Habit reminders (set per habit), a daily spending reminder, a new-month reminder and low-balance alerts. All local notifications — see Settings → Reminders. Desktop builds live in the menu bar / tray so reminders keep arriving; phones schedule them with the OS.

## Releasing
See [RELEASE.md](RELEASE.md) for Mac, Windows, Android and iPhone.

## Design rules baked in
- Money is integer kobo. Ledger is append-only (SQLite triggers block UPDATE/DELETE on box_entries); corrections are Adjustment entries.
- Allocations, deposits and transfers are never spending; only withdrawals and recorded expenses are.
- Habit grid: only today's cell can be ticked; past days are locked.
- No network calls, no fonts/CDNs; works fully offline. The database is a real SQLite file in the app data folder (browser: IndexedDB).
