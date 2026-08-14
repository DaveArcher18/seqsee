# Product brief

## One-sentence pitch

SeqSee is the Quiver-like editor for drawing spectral-sequence pages and
exporting them as maintainable LaTeX.

## The job

Today, a mathematician who already knows what belongs on a spectral-sequence
chart still has to translate that knowledge into package syntax and repeatedly
tune coordinates, labels, differentials, and page visibility. SeqSee should
make this a direct manipulation task without hiding or replacing the resulting
LaTeX.

The first audience is a mathematician preparing notes, a talk, or a paper—not
someone asking software to compute a spectral sequence.

## MVP contract

### Author a chart

- Choose horizontal and vertical axis labels and finite visible ranges.
- Choose a supported grading convention.
- Pan and zoom a bidegree grid.
- Add, edit, move, duplicate, and delete entries containing raw LaTeX labels.
- Support more than one entry at a bidegree without silently merging them.

### Draw differentials

- Drag from a source entry to a target entry.
- Attach the differential to the current page `r`.
- Infer `r` from the displacement when the chosen grading convention makes it
  unambiguous; otherwise ask for it.
- Warn about a displacement that conflicts with the chosen convention, while
  allowing an explicitly marked free-form connection later if users need it.

### Work with pages

- Switch between explicitly authored `E_r` pages.
- Create a later page by copying an earlier page as an editing convenience.
- Let entries declare page lifetimes where that is less repetitive.
- Never claim that copying or hiding entries computes homology.

### Leave with portable output

- Copy a minimal LaTeX snippet targeting `spectralsequences`.
- Show a live, selectable preview of the generated code.
- Download and reopen a versioned JSON Chart Document.
- Produce byte-for-byte stable output from unchanged input.

## Explicit non-goals for the MVP

- Computing groups, kernels, images, extensions, or later pages.
- Proving that a differential exists or is nonzero.
- Importing arbitrary handwritten TikZ or LaTeX.
- Accounts, cloud storage, realtime collaboration, or a backend.
- Supporting every spectral-sequence package at launch.
- General-purpose diagram editing.

## Mathematical safety boundary

A drawn differential between labels such as `\mathbb{Z}/4` and `\mathbb{Z}/2`
does not specify the underlying homomorphism, and the labels and arrow do not
determine the next page. SeqSee therefore treats every page transition as
authored chart data. It may offer duplication, visibility lifetimes, and
consistency warnings, but those are editing aids rather than computations.

## Recommended first technical slice

Build one vertical slice before adding a full tool palette:

1. A fixed `0...8` by `0...8` SVG grid with a page selector.
2. Double-click to create and edit an entry with a KaTeX preview.
3. Drag between entries to create a differential.
4. Serialize the result to a small versioned JSON object.
5. Generate a compiling `spectralsequences` example and lock it down with a
   golden-file test.

That slice tests the three risky seams early: interaction geometry,
page-aware semantics, and compatibility with the LaTeX package.

## Suggested architecture

Keep four boundaries visible even if they initially live in one frontend:

- **Document model:** versioned Chart Document with no browser or LaTeX types.
- **Editor state:** selection, drag state, viewport, undo/redo, and transient
  drafts.
- **Renderer:** SVG geometry and KaTeX label preview derived from the document.
- **Exporter:** a pure transformation from Chart Document to a named LaTeX
  profile.

The exporter boundary matters more than the choice of UI framework. It permits
future backends—plain TikZ, another LaTeX package, or Typst—without making the
saved document package-specific.

## Milestones

### 0. Compatibility spike

- Hand-author two representative charts: a sparse chart and a chart with
  changed labels across at least two pages.
- Express them in `spectralsequences` and compile them.
- Record which concepts map cleanly and which require SeqSee conventions.

### 1. Single-page editor

- Grid navigation, entry editing, differentials, undo/redo, JSON save/load.
- Deterministic LaTeX export for one page.

### 2. Page-aware editor

- Explicit page creation and switching, page lifetimes, copy-forward workflow.
- Export and visually verify a multi-page fixture.

### 3. Quiver-level polish for the narrow workflow

- Keyboard-first editing, multi-select, alignment, curved/overlapping arrows,
  shareable URL encoding, and a small example gallery.

## Decisions to make with the first user

The first short design session should settle:

1. Which grading convention and axis labels should be the default?
2. Do entries primarily represent whole groups, individual classes, or both in
   the same chart?
3. Is `spectralsequences` the LaTeX dialect already used in the target notes?
4. What is the smallest real two-page example that would make the tool useful?
5. Must overlapping classes and multiplicities be in the very first demo?

## Success test

Give a mathematician one real two-page example. Without reading a manual, they
should be able to reproduce it visually, copy the generated LaTeX into a
minimal document, compile it, and make one later edit faster in SeqSee than by
editing the package commands directly.
