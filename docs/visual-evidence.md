# Visual evidence

The companion visual evidence archive contains screenshots captured by Playwright from a local production fixture build. It covers mobile, tablet and desktop widths, with light and dark views for screens that expose the theme control. Signed-in chat and check-in examples contain synthetic records.

To regenerate locally on Windows PowerShell, set `$env:MINDAURA_CAPTURE='1'` and run `npx playwright test --project=chromium`. In a POSIX shell, use `MINDAURA_CAPTURE=1 npx playwright test --project=chromium`.
