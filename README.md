# CSV Cleaner

A free static web tool that cleans CSV files in your browser.

## What it does

- Removes duplicate records (full record, after trimming; the first occurrence is kept).
- Trims spaces only at the edges of each cell.
- Keeps the header row and the original order.
- Downloads the result as `name_cleaned.csv` and never overwrites the original.
- Keeps the original separator.
- Output is UTF-8. A BOM is kept if the original file had one, and is always added to files converted from Windows-1252.
- Rejects files larger than 10 MB.

## Privacy

The file never leaves your browser. There is no backend and nothing is uploaded.

## Try it

Live demo: [https://synthealien.github.io/csv-cleaner/](https://synthealien.github.io/csv-cleaner/)

## Status

v1. 172 automated tests run with `node --test`. Tested with an 8.7 MB file (220,000 rows).

## How it was built

Plain HTML, CSS and JavaScript plus Papa Parse. Built with spec-driven development; see `specs/` and `docs/constitution.md`.

## License

All rights reserved, see [LICENSE](LICENSE). Papa Parse (MIT) is credited in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
