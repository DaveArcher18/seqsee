# SeqSee Editor

SeqSee Editor is a visual authoring tool for
[SeqSee](https://github.com/JoeyBF/SeqSee), the existing schema-based spectral
sequence visualizer by Joey Beauvais-Feisthauer and Dan Isaksen.

The editor should feel like [quiver](https://q.uiver.app/): click on a grid to
create nodes, drag to connect them, edit labels and styles in place, and leave
with portable source. Its primary output is valid **SeqSee JSON**, which the
upstream `seqsee` command can turn into an interactive HTML chart.

**Live editor:**
[davearcher18.github.io/seqsee-editor](https://davearcher18.github.io/seqsee-editor/)

## First useful workflow

1. Start a chart and choose its coordinate range.
2. Click a bidegree to add a SeqSee node; enter an optional LaTeX label.
3. Drag between nodes to add an edge, then adjust its label, curve, or style.
4. Add more charts to form a SeqSee collection, for example `E_2`, `E_3`, and
   `E_\infty` pages.
5. Validate and download a JSON document accepted by SeqSee.
6. Generate the upstream visualization:

   ```bash
   seqsee input.json output.html
   ```

SeqSee Editor authors input for SeqSee; it does not replace SeqSee's renderer
and does not compute a spectral sequence.

## Included in the first version

- SVG bidegree grid with node placement and drag-to-move editing;
- target and offset edges, labels, colors, patterns, arrow tips, and curves;
- KaTeX previews for node and edge labels;
- multiple chart pages exported as embedded SeqSee collections;
- undo, redo, keyboard shortcuts, local autosave, and JSON import;
- deterministic JSON export validated against the SeqSee 0.3.1 schema; and
- an automated compatibility fixture rendered by the real upstream CLI.

## Development

Requires Node.js 22 or newer:

```bash
npm ci
npm run dev
npm test
npm run build
```

The durable document uses SeqSee's own `header`, `nodes`, `edges`, and `charts`
structures. Selection, viewport, undo history, and other editor-only state stay
outside the exported document.

The compatibility fixture can be checked with SeqSee itself:

```bash
python -m pip install seqsee==0.3.1
seqsee tests/fixtures/editor-chart.json editor-chart.html
```

## Start here

- [Product brief](docs/PRODUCT.md)
- [Domain language](CONTEXT.md)
- [Upstream SeqSee](https://github.com/JoeyBF/SeqSee)
- [SeqSee on PyPI](https://pypi.org/project/seqsee/)
