# Spectral-Sequence Chart Editor

This context describes the mathematical document that SeqSee edits. Its
language keeps authored chart data separate from mathematical consequences
that the editor is not able to compute.

## Language

**Chart Document**:
The complete portable description of one spectral-sequence chart, including
its coordinate system, pages, entries, differentials, and presentation data.
_Avoid_: Diagram file, project

**Page**:
An explicitly authored `E_r` view for a particular page number `r`. A Page is
not automatically derived from the preceding Page.
_Avoid_: Slide, layer

**Bidegree**:
An integer coordinate pair in the Chart Document's chosen axes.
_Avoid_: Position, point

**Cell**:
The editable grid location corresponding to one Bidegree. A Cell may contain
zero, one, or several Entries.
_Avoid_: Group

**Entry**:
User-authored mathematical content placed at a Bidegree on one or more Pages.
Its LaTeX label may denote a group, class, generator, or other chart notation;
SeqSee does not interpret it.
_Avoid_: Group value, node

**Differential**:
A user-authored directed connection on Page `r`, labelled `d_r`, between a
source and target Entry. It records a claim for display; it is not a
calculation or proof that the differential exists.
_Avoid_: Arrow, edge

**Grading Convention**:
The declared rule relating a Differential's page number to the displacement
between its source and target Bidegrees.
_Avoid_: Arrow direction

**Page Lifetime**:
The explicit inclusive range of Pages on which an Entry is displayed. A Page
Lifetime is authored metadata, not a computed survival claim.
_Avoid_: Persistence
