# Changelog

## 0.3.0

- New "Récap" tab next to the monthly view: carry of each envelope (positive or negative), sorted, with total advances, total overruns and net.
- The monthly view shows the net in a clickable banner; the carry line is removed from the category card (its "restant" already includes it).

## 0.2.1

- Settings › Sauvegarde: "Tout effacer et repartir de zéro" (confirmation word, safety copy kept) to import a new budget file.
- CSV import help no longer mentions the removed payer and split columns.

## 0.2.0

- Joint account only: every expense is paid from the joint account. Payer, split modes, balance between the two people and
  settlements are removed (database migration: existing settlements and per-person shares are deleted).
- New "Versements" tab: what each person deposits on the joint account, the month's planned budget split by the frozen income ratio.
- Budget file (seed JSON): `payer`, `split` and `defaultSplitMode` are no longer used (ignored if present).
- Removed the `sensor.budget_balance_owed` Home Assistant sensor; the iOS Shortcut no longer takes `payer` or `split`.
- CSV export no longer has the `paye_par` and `repartition` columns (ignored on import).

## 0.1.1

- New Home Assistant sensors: budget consumed (%), end-of-month projection, categories over budget.
- `dashboard-card.yaml`: ready-made overview card for a Home Assistant dashboard.

## 0.1.0

First release.

- Monthly budget by group, category and sub-line, with rollover, provisions and envelope transfers.
- Tricount-style expenses: paid by, split by income (frozen ratio per month), 50/50, 100 % one person or custom.
- Balance between the two people, with settle-up and history.
- Fixed expenses created on their day and confirmed with the real amount.
- Savings accounts, monthly contributions, balance snapshots, goals and charts.
- AI monthly recap with the Anthropic API (aggregated data only).
- JSON backup and restore, CSV export and import.
- Home Assistant sensors and an iOS Shortcut endpoint.
