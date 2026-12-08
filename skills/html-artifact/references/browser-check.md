# Checking in a browser you control

1. Open the page. If the browser tool only runs scripts on pages served over http, serve the folder first, for example with `python3 -m http.server`.
2. Run the whole of [check-page.js](../scripts/check-page.js) in the page and fix every `FAIL` in the `lines` it returns.
3. Resize the window to about 375 px and run `htmlArtifactCheck({ only: ['narrow'] })`.
4. Look at the page in light and in dark yourself: every figure is legible and labels stay apart.

Done when every line is `PASS`. Report any check you could not run.
