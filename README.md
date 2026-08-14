# SeqSee

SeqSee is a planned visual editor for spectral-sequence charts: put LaTeX
labels on a bidegree grid, draw page-aware differentials, move between pages,
and copy clean LaTeX into a paper or set of notes.

The interaction model is inspired by [quiver](https://q.uiver.app/), while the
initial export target is the
[`spectralsequences`](https://ctan.org/pkg/spectralsequences) LaTeX package.

> **Status:** product planning. There is no editor yet.

## First useful version

The smallest convincing loop is:

1. Create a chart and choose its axes, visible range, and grading convention.
2. Double-click a bidegree and enter a raw LaTeX label such as `\mathbb{Z}/2`.
3. Drag from one entry to another to add a differential on the current page.
4. Copy the page forward, make the next page's changes explicitly, and switch
   between the resulting page snapshots.
5. Copy deterministic LaTeX or save the chart as a portable JSON document.

SeqSee is an editor and exporter, not a spectral-sequence calculator. In
particular, it must not infer an `E_{r+1}` page from group labels and an arrow:
that data does not determine the relevant kernels and quotients.

## Product posture

- **Local-first:** charts should work without an account or server.
- **Low ceremony:** opening the app should land directly in the editor.
- **Semantically honest:** later pages are authored facts, not invented
  consequences of earlier drawings.
- **Portable:** the durable source is a small, versioned JSON document; LaTeX
  is a deterministic export.
- **Narrow initially:** edit and export charts well before attempting import,
  collaboration, or mathematical computation.

## Proposed implementation shape

A static TypeScript web app is enough for the first version. The grid, entries,
and arrows can be rendered in SVG; KaTeX can preview labels; editor state can
remain in the browser; and a pure exporter can compile the same semantic model
to LaTeX. React plus Vite is a reasonable starting point, but that choice is
deliberately not committed in this planning-only scaffold.

## Start here

- [Product brief](docs/PRODUCT.md)
- [Domain language](CONTEXT.md)

## Reference projects

- [quiver](https://q.uiver.app/) — the interaction benchmark
- [spectralsequences on CTAN](https://ctan.org/pkg/spectralsequences) — the
  proposed first LaTeX backend
- [spectralsequences source](https://github.com/SpectralSequences/latex) —
  syntax, examples, and exporter compatibility target
