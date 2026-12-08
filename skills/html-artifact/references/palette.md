# Color palette

The page has one theme, paper and ink, in light and dark modes. Every token is a gray: tones differ in lightness, never in hue. Take every color from a token, so the page follows both modes.

| Token or tone | Use |
| --- | --- |
| `--color-page-background` | Page |
| `--color-surface-raised` | Panels: figure bands, code blocks, callouts, table heads |
| `--color-surface-soft` | Quiet fills, such as a switch track |
| `--color-text-primary` | Body text |
| `--color-text-secondary` | Captions |
| `--color-border-subtle` | Hairlines between rows, cells, and sections |
| `--color-border-strong` | Panel and popup outlines |
| `--color-control` | Edges a reader needs to see to operate: inputs, buttons, diagram lines. Clears 3:1 |
| `--color-solid`, `--color-reverse` | The inverse block and the text on it: a selected choice, a switch that is on |
| `--color-accent` | Same as `--color-text-primary`. Kept for older pages |
| `data-tone`: `primary`, `secondary`, `attention`, `neutral`, `critical` | Meaning, such as approved or blocked |
| `data-tone`: `series-1` to `series-5` | Categories in charts, legends, and tags |

## Marks, surfaces, and text

Each tone has four variants. Pick by what the element does:

| Variant | For | Example |
| --- | --- | --- |
| `--color-{tone}-fill`, `-stroke` | Chart marks: bars, lines, swatches | `<rect data-tone="series-2" …/>` in `svg.diagram-bars` |
| `--color-{tone}-surface` | A background that holds text: tags, diagram nodes, notes | `<rect fill="var(--color-attention-surface)" stroke="var(--color-attention-stroke)" …/>` |
| `--color-{tone}-text` | Text in a tone color | `<span class="tone-text" data-tone="critical">Blocked</span>`, or `<text fill="var(--color-critical-text)">` |

Every `-text`, `--color-text-primary`, and `--color-text-secondary` reaches 4.5:1 on the page, on `--color-surface-raised`, and on every `-surface`, in light and dark. Fills are mid grays chosen to tell chart series apart, so text placed on a `-fill` fails.

- A category keeps one tone everywhere it appears. For example, `<rect data-tone="series-2" …/>` in a chart pairs with `<span class="tag" data-tone="series-2">Group B</span>` in a table.
- Label every series in text: five grays are hard to tell apart without a name beside each. Beyond five series, use patterns or line styles.
- Separate with a hairline and whitespace before a box, and a box before a filled panel. Surfaces are square (`--radius-surface` is 0); only popups take `--radius-popup`. Fills are flat.
- `scripts/check.cjs` measures every text against the surface behind it, SVG labels included. Fix each one it reports.
