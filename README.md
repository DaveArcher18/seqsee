# SeqSee Editor

SeqSee Editor is a planned visual authoring tool for
[SeqSee](https://github.com/JoeyBF/SeqSee), the existing schema-based spectral
sequence visualizer by Joey Beauvais-Feisthauer and Dan Isaksen.

The editor should feel like [quiver](https://q.uiver.app/): click on a grid to
create nodes, drag to connect them, edit labels and styles in place, and leave
with portable source. Its primary output is valid **SeqSee JSON**, which the
upstream `seqsee` command can turn into an interactive HTML chart.

> **Status:** product planning. There is no editor yet.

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

## Product posture

- **Schema-native:** exported documents follow SeqSee's public JSON Schema.
- **Local-first:** chart editing and JSON export require no account or server.
- **Upstream-compatible:** real SeqSee conversion is the compatibility oracle.
- **Low ceremony:** opening the app should land directly in a usable grid.
- **Narrow initially:** author charts and collections before adding importers,
  collaboration, or new output formats.

## Proposed implementation shape

A static TypeScript application can render the editing canvas in SVG and
preview labels with KaTeX. The durable document should use SeqSee's own
`header`, `nodes`, `edges`, and `charts` structures; selection, undo history,
and other editor-only state remain separate. CI can validate fixtures against
the pinned upstream schema and run the real SeqSee package over them.

The UI framework is deliberately not committed in this planning scaffold.

## Start here

- [Product brief](docs/PRODUCT.md)
- [Domain language](CONTEXT.md)
- [Upstream SeqSee](https://github.com/JoeyBF/SeqSee)
- [SeqSee on PyPI](https://pypi.org/project/seqsee/)
