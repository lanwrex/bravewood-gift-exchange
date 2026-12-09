# Product Requirements Document: Bravewood Office Gift Exchange Platform (v1.1)

- **Exchange Format:** Open Exchange (all pairings & statuses visible to all staff)
- **Target Users:** All Bravewood Staff & HR / Operations Admins
- **Core Algorithm:** Single-cycle derangement (Fisher-Yates shuffle + circular chain) ensuring zero self-matches and zero reciprocal 2-cycles for N >= 3.

## Staff Dashboard (Open Exchange)
- **Exchange Progress Ledger:** Live company-wide progress bar and status breakdown.
- **Personal Dossier:** Displays *Who I'm Gifting* (with wishlist & Mark as Sent button) and *Who is Gifting Me* (with Confirm Gift Received ✓ button & Thank-You note).
- **Open Exchange Directory & Search:** Search by any colleague's name or department, plus Status and Department filters.
- **Thank-You Wall:** Highlights confirmed gifts and colleague notes.

## Admin Dashboard
- **Upload Staff List (CSV / Quick-Paste):** Accepts `Staff Name, Department`, auto-skips header rows, deduplicates, previews before import, and supports **Replace Roster & Generate Matches** or **Append to Roster**.
- **Lock / Unlock & Re-roll:** Prevents accidental reshuffles while supporting manual late-joiner splicing and dropout stitching.
- **Master Status Table:** Search, filter, individual/bulk nudges, status overrides, CSV export, and Governance Audit Log.
