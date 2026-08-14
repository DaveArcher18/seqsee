# Product brief

## One-sentence pitch

SeqSee Editor is the Quiver-like authoring frontend for producing valid input
for the existing SeqSee spectral-sequence visualizer.

## Relationship to upstream

[SeqSee](https://github.com/JoeyBF/SeqSee) already provides the durable
interchange format and renderer:

- a JSON Schema for a single chart or a collection of charts;
- nodes positioned by integer or absolute coordinates;
- edges targeting another node or a relative offset;
- labels, curves, colors, reusable attribute aliases, and chart metadata;
- conversion of JSON into interactive HTML; and
- collections that can bundle multiple spectral-sequence pages.

This project fills the missing authoring step. Its output is SeqSee JSON, not a
competing internal format. The upstream CLI remains the final rendering and
compatibility authority.

## The job

A mathematician should be able to turn a spectral-sequence sketch into a
SeqSee document without hand-authoring node IDs, coordinates, edge references,
Bezier control points, or repeated styling objects.

The editor is for mathematicians who know what belongs on the chart. It does
not calculate groups, later pages, or differentials.

## MVP contract

### Author one chart

- Configure the visible integer coordinate range and basic metadata.
- Click a grid location to create a node with a stable generated ID.
- Enter or edit a raw LaTeX label with a KaTeX preview.
- Support multiple nodes at one bidegree through SeqSee's `position` field.
- Move, duplicate, and delete nodes without breaking edge references.

### Connect and style it

- Drag between nodes to create an edge.
- Create an offset edge when no target node exists.
- Edit an optional label and the schema-supported arrow tip, pattern, color,
  thickness, and size attributes.
- Adjust one- or two-point Bezier curves visually.
- Start with direct attributes; expose reusable aliases after the basic loop is
  reliable.

### Assemble pages

- Add, rename, reorder, duplicate, and remove Charts in a Collection.
- Present Charts as pages when the user labels them `E_2`, `E_3`, and so on.
- Treat each page as explicitly authored data; never derive it mathematically
  from another page.
- Export embedded Chart objects first. Preserve external filename references
  on import later, rather than making them an MVP editing requirement.

### Leave with upstream-compatible output

- Validate the document against a pinned copy of SeqSee's JSON Schema.
- Show validation failures at the relevant field or visual object.
- Download readable, deterministic JSON with the upstream `$schema` URL.
- Copy JSON to the clipboard.
- Run exported fixtures through SeqSee in automated compatibility tests.

## Explicit non-goals for the MVP

- Replacing or forking the SeqSee renderer.
- Computing spectral-sequence data or later pages.
- Inferring that an Edge is a differential from its displacement.
- TikZ, PDF, raw SVG, or standalone LaTeX chart export.
- Importing arbitrary CSV formats.
- Accounts, cloud storage, realtime collaboration, or a backend.
- Supporting schema extensions that upstream SeqSee does not accept.

LaTeX remains relevant inside titles and labels because SeqSee renders those
with KaTeX. A future TikZ or LaTeX chart exporter would be a separate output
profile, not the foundation of the editor.

## Data boundary

Use the upstream structures directly as the durable document:

- `header.metadata`, `header.coordinates`, and `header.chart`;
- `header.aliases.colors` and `header.aliases.attributes`;
- the keyed `nodes` object;
- the ordered `edges` array; or
- the ordered `charts` array for a Collection.

Keep selection, hover state, viewport, drag state, unsaved label drafts, and
undo history outside that document. This prevents UI implementation details
from leaking into exported JSON or requiring an incompatible schema fork.

## Recommended first technical slice

Build one end-to-end chart before a large toolbar:

1. Load the upstream `single_node.json` fixture.
2. Render an editable `0...8` by `0...8` SVG grid.
3. Add two nodes and drag an edge between them.
4. Edit a LaTeX label and one direct color attribute.
5. Export deterministic JSON.
6. Validate it against the pinned schema.
7. Run `seqsee exported.json exported.html` successfully in a test.

That slice tests the risky seams: coordinate interaction, stable node identity,
edge integrity, schema conformance, and real upstream conversion.

## Suggested architecture

Keep four boundaries visible even if they initially live in one frontend:

- **SeqSee document:** exact upstream-compatible data with no browser types.
- **Editor session:** selection, viewport, history, and transient drafts.
- **Editing canvas:** SVG geometry and KaTeX label previews.
- **Compatibility layer:** pinned schema validation and fixture conversion with
  the upstream Python package.

A static TypeScript app is sufficient for authoring and export. The first
version does not need to run Python in the browser. During development and CI,
the upstream package can generate the authoritative HTML from exported test
fixtures.

## Milestones

### 0. Upstream compatibility spike

- Pin the supported SeqSee release and its JSON Schema.
- Re-export `single_node.json` and `curves.json` without semantic changes.
- Confirm that the real SeqSee CLI accepts generated fixtures.
- Record any schema behavior relied on by examples but not expressed by the
  schema itself.

### 1. Single-chart editor

- Grid navigation, node editing, target edges, undo/redo, JSON import/export.
- Inline schema validation and upstream conversion tests.

### 2. Rich chart editing

- Multiple nodes per bidegree, offset edges, Bezier handles, attributes, and
  aliases.
- Metadata and chart dimensions.

### 3. Collections and polish

- Multi-page collection workflow, keyboard-first editing, multi-select,
  shareable URL encoding, and a small example gallery.

## Decisions to make with the first user

1. Which real SeqSee JSON file should be the acceptance example?
2. Are nodes usually whole groups, individual classes, or both?
3. Which attributes must be visually editable in the first demo?
4. Are offset edges and curved edges required immediately?
5. Is downloading JSON enough, or must the first hosted version also return
   the generated SeqSee HTML?

## Success test

Give a mathematician one real two-page example. Without reading the JSON
Schema, they should reproduce it visually, download a valid Collection, run it
through SeqSee, and get the intended interactive HTML without hand-editing the
JSON.
