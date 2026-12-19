# Vendored quality tools

These files are checked into the project only for the quality gate/CI. No npm install is
required at runtime.

| File | Upstream | Version | License |
| --- | --- | --- | --- |
| `htmlhint.min.js` | https://github.com/htmlhint/HTMLHint | 1.9.2 | MIT (`HTMLHint.LICENSE.md`) |
| `axe.min.js` | https://github.com/dequelabs/axe-core | 4.14.1 | MPL-2.0 (`axe-core.LICENSE.txt`) |

Run the HTML check with:

```bash
node scripts/quality/htmlhint_check.mjs --root .
```

`axe.min.js` is available for a future Chromium accessibility check; it is not injected into
production pages.
