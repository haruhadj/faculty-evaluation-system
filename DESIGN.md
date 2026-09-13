# Design system

## Direction

An institutional record book translated into a modern web workspace: navy anchors authority, parchment-white surfaces keep long sessions calm, and restrained collegiate gold marks consequential actions. The system avoids generic indigo SaaS styling, decorative gradients, gamified ratings, and interchangeable card grids.

## Color tokens

- Archive navy `#163B5C`: the light-theme primary, strong headings, navigation emphasis, and selected rating states.
- Collegiate gold `#D2AD45` light / `#E0BF5B` dark: consequential actions and term markers, never ambient decoration.
- Ledger blue `#4F82A8` light / `#8BC8ED` dark: focus rings and interaction support. Informational content uses the separate `info` role.
- Canvas `#F4F7FA` light / `#0D2234` dark: the application background.
- Ledger sheet `#FFFEFA` light / `#142F44` dark: cards and primary working surfaces.
- Rule `#D5E0E8` light / translucent pale blue in dark mode: table, field, and section dividers.

### Semantic theme model

- Components consume semantic roles—`background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `subtle`, `accent`, `border`, `input`, and `ring`—rather than switching hard-coded colors per theme.
- `info`, `success`, `warning`, and `destructive` each provide strong foreground and muted-surface variants. Status remains legible in both themes and always pairs color with text.
- The sidebar has its own semantic surface, foreground, primary, accent, border, and focus-ring roles so it stays distinct without becoming a separate visual system.
- Light and dark themes preserve the same hierarchy rather than mechanically inverting colors. On first switchable use, follow the system preference; thereafter preserve the user's choice and synchronize it across tabs.
- The authentication form panel remains a controlled paper-light reading surface in either surrounding theme; use its local tokens rather than global color overrides.

## Type roles

Public Sans carries controls, tables, labels, and dense operational copy. Libre Baskerville is reserved for high-value page titles, scores, and moments of reflection; it does not appear on every component.

## Layout concepts

- Login: institution and purpose on the left; one focused email/password form on the right.
- Student dashboard: term progress first, then pending faculty as a short actionable queue, with completed work receding below.
- Evaluation form: faculty context and progress remain visible; criterion groups form long ledger sections; each statement pairs with a bespoke four-choice labeled scale; review is a distinct final step.
- Faculty dashboard: overall interpretation leads, criterion evidence follows, comparison remains private and contextual rather than ranked.
- Admin surfaces: persistent sidebar, concise header, dense tables and monitoring rows; forms open close to the list context.
- Reports: filters and export sit beside the report title; comparison bars support the table rather than decorating it.

## Component character

Borders and spacing do most of the grouping. Corners are modest, shadows sparse, and surfaces vary by hierarchy instead of applying one card treatment everywhere. Status always combines text with color. Motion is limited to direct feedback and honors reduced-motion preferences.

## Guiding principles

1. Treat evaluation as a signed institutional process, not a star review.
2. Keep the student's next decision obvious without making the experience playful.
3. Let typography and rules create order before containers do.
4. Use gold for consequence, not decoration.
5. Preserve calm and dignity when presenting faculty results.
