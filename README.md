# NYS Teacher Retirement Planner

Unofficial retirement estimates for NYSTRS members. Not from NYSTRS, and not financial advice.

Plain HTML, CSS and JavaScript. Everything a member types stays on their own device: the hosted page is blocked from contacting any other site, and nothing is kept unless they save a file.

`docs` is the installable, offline version. Every address inside it is relative, so it works from any web address: to move it, copy the contents of `docs` to the new host (it must use https). On GitHub: Settings, Pages, Deploy from a branch, `main`, `/docs`.

The beach scene and icons are original drawings; no logo is included. To add one, put an image just inside `<header>` in `dist/index.html`.

Edit the files in `dist`, never those in `docs`. After any change, run the checks, then `node build-installable.cjs` to remake `docs`.

| File | What it does |
| --- | --- |
| `dist/index.html`, `style.css`, `app.js` | The page, form, charts and downloads |
| `dist/model.js` | Turns the form into a plan, and results into answers. Opens files saved by the earlier app |
| `dist/pension.js` | NYSTRS Tier 4, 5 and 6 pension and COLA rules |
| `dist/tax.js` | 2026 and 2027 federal income tax |
| `dist/rmd.js` | Required IRS withdrawals |
| `dist/engine.js` | Month-by-month projection |

Run the checks with `node run-tests.cjs` (Node 18 or later).

## Each autumn
- Add the new September COLA to `publishedColas` in `pension.js`.
- Add the new IRS figures to `tax.js`, and change `baseYear` in `model.js` and the matching line in `app.js`.
- Recheck RSS 603, 604 and 608 for changes to retirement ages or formulas.

## Checked December 31, 2026
- Pension ages, reductions, formulas and the salary limit: NY Retirement and Social Security Law 603, 604, 608 (nysenate.gov).
- COLA rule: Education Law 532-a. All 26 yearly rates, 2001 to 2026: NY State Comptroller's COLA table, which uses the same formula.
- Federal tax: IRS Rev. Proc. 2025-32 (2026) and 2026-35 (2027).
- NYSTRS Active Members' Handbook (October 2026): pension formulas, unreduced ages, every early-retirement percentage, the salary limit, vesting and COLA rules.
- 3,456 pension cases compared with separately written formulas: no differences (`test-independent.cjs`).
- Not checked: any real member's official NYSTRS estimate, and installing on an actual iPhone.
