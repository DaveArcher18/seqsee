# SeqSee Document Authoring

This context describes the SeqSee-compatible document that the editor authors.
Its language follows the upstream JSON Schema rather than inventing a second
spectral-sequence representation.

## Language

**SeqSee Document**:
A JSON document conforming to the SeqSee input schema. It represents either one
Chart or one Collection.
_Avoid_: Editor project, diagram file

**Chart**:
One SeqSee visualization containing a Header, Nodes, and Edges.
_Avoid_: Canvas, diagram

**Collection**:
An ordered set of Charts bundled by SeqSee into one navigable output.
_Avoid_: Workbook, project

**Page**:
A mathematical spectral-sequence page represented by a Chart in a Collection.
Page is user-facing language, while Chart remains the stored SeqSee concept.
_Avoid_: Layer, slide

**Header**:
The Chart section containing metadata, coordinate choices, dimensions, and
reusable styling aliases.
_Avoid_: Settings

**Node**:
A named SeqSee visual element placed at integer or absolute coordinates, with
an optional label and attributes.
_Avoid_: Entry, group value

**Edge**:
A directed SeqSee visual relation from a source Node to either a target Node or
a relative offset, with optional label, curve, and attributes.
_Avoid_: Differential, arrow

**Alias**:
A named reusable color or attribute definition in the Header.
_Avoid_: Theme token, preset

**Attribute**:
A SeqSee styling value applied directly or through an Alias to a Node or Edge.
_Avoid_: CSS, property
