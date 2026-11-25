# Color palette

The template defines these tokens for Paper and Box, in light and dark modes. Use the tokens, and every theme follows.

| Token or tone | Use |
| --- | --- |
| `--color-page-background` | Page |
| `--color-surface-raised` | Cards and popovers |
| `--color-text-primary` | Body text |
| `--color-text-secondary` | Captions |
| `--color-border-subtle` | Dividers |
| `--color-accent` | Links, emphasis, focus |
| `data-tone`: `primary`, `secondary`, `attention`, `neutral`, `critical` | Meaning, such as approved or blocked |
| `data-tone`: `series-1` to `series-5` | Categories in charts, legends, and tags |

## Marks, surfaces, and text

Each tone has four variants. Pick by what the element does:

| Variant | For | Example |
| --- | --- | --- |
| `--color-{tone}-fill`, `-stroke` | Chart marks: bars, lines, swatches | `<rect data-tone="series-2" …/>` in `svg.diagram-bars` |
| `--color-{tone}-surface` | A background that holds text: tags, diagram nodes, notes | `<rect fill="var(--color-attention-surface)" stroke="var(--color-attention-stroke)" …/>` |
| `--color-{tone}-text` | Text in a tone color | `<span class="tone-text" data-tone="critical">Blocked</span>`, or `<text fill="var(--color-critical-text)">` |

Every `-text`, `--color-text-primary`, and `--color-text-secondary` reaches 4.5:1 on the page, on `--color-surface-raised`, and on every `-surface`, in all four themes. Box fills are mid grays chosen to tell chart series apart, so text placed on a `-fill` fails there.

- A category keeps one tone everywhere it appears. For example, `<rect data-tone="series-2" …/>` in a chart pairs with `<span class="tag" data-tone="series-2">Group B</span>` in a table.
- Label every series in text. Beyond five series, use patterns or line styles.
- `scripts/check.cjs` measures every text against the surface behind it, SVG labels included. Fix each one it reports.
