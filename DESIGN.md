# Design system

## Direction

The application takes its visual authority from the Our Lady of Assumption
College seal: royal blue establishes trust, deep navy creates focused working
surfaces, and gold marks important actions and institutional details. The
result should feel dignified and calm for long faculty-evaluation sessions,
without generic SaaS color treatments or decorative gradients.

## Brand assets

- `public/app-logo/app-logo-light.png` is the standard logo on light and
  neutral application surfaces.
- `public/app-logo/app-logo-dark.png` is used only on the navy login hero and
  other inverse surfaces. It is scaled inside a clipped square so its opaque
  export padding is not visible.
- The shared `Logo` component in `features/workspace/WorkspaceRoute.tsx` owns this choice;
  consumers should not select or recreate the assets themselves.

## Color tokens

- Brand navy: `#061B63` light / `#051743` dark. It grounds institutional
  surfaces, prominent actions, and inverse areas.
- Primary royal blue: `#1747CB` light / `#5D7FFF` dark. It identifies the
  active interactive action; paired foregrounds preserve contrast.
- Gold accent: `#F8D51D` light / `#FFE35C` dark. Reserve it for meaningful
  emphasis, such as the login message and protected-access detail.
- Canvas: `#F7F9FF` light / `#061943` dark.
- Working surfaces: `#FFFFFF` light / `#0A2562` dark.
- Rules and fields: pale blue `#D5DFF8` light and translucent pale-blue values
  dark, keeping structure visible without turning it into decoration.

### Semantic theme model

- Components consume semantic roles—`background`, `foreground`, `card`,
  `popover`, `primary`, `secondary`, `muted`, `subtle`, `accent`, `border`,
  `input`, and `ring`—rather than theme-specific hard-coded values.
- `brand` and `brand-foreground` are for strong institutional surfaces;
  `primary` and `primary-foreground` are for the clearest interactive action.
  The login submit control intentionally uses `primary`, so it separates from
  the dark form panel.
- `info`, `success`, `warning`, and `destructive` each include foreground and
  muted-surface variants. Status always pairs color with text.
- The sidebar has semantic surface, foreground, primary, accent, border, and
  focus-ring roles, preserving one system across the product.
- Switchable themes follow the saved preference (or operating-system preference
  initially) and restore it after hydration. The light and dark palettes retain
  the same hierarchy rather than mechanically inverting every value.

## Responsive login

- Desktop gives the institutional story and focused sign-in form equal weight.
- On mobile, the header presents a visible **Sign in** link that jumps directly
  to the form, so the introductory content never hides the task.
- The full institutional message and audience detail remain available below;
  they are supporting context rather than the only path to authentication.

## Type and component character

Public Sans carries controls, tables, labels, and dense operational copy.
Libre Baskerville is reserved for high-value page titles and reflective,
institutional moments. Borders and spacing do most of the grouping; corners
are modest, shadows sparse, and surfaces vary by hierarchy. Motion is limited
to direct feedback and honors reduced-motion preferences.

### Navigation progress

- A single global NProgress instance is mounted in `app/layout.tsx` and marks
  route changes and request navigation with a 3px bar fixed to the viewport top.
- The bar uses semantic `primary`: royal blue in light mode and its brighter
  contrast-preserving counterpart in dark mode.
- Do not show the NProgress spinner. The thin bar is the complete indicator.
- Navigation starts the bar immediately. Background requests wait 100ms before
  showing it, preventing brief work from producing a distracting flash.
- Once shown, the bar remains visible for at least 320ms. Adjacent requests
  merge through an 80ms settle window instead of repeatedly ending and
  restarting the indicator.
- Complete the bar only after loaded content has painted, so progress never
  disappears into an unrendered frame.
- When reduced motion is requested, disable the bar's transition while keeping
  its progress state visible.

### Skeleton-to-content transition

- Loaded content enters already visible; do not fade it up from zero opacity
  after removing its skeleton.
- Use only subtle positional entrance motion. This preserves continuity and
  avoids a blank frame between the loading placeholder and painted content.
- While authentication is being restored, show a neutral background surface
  with a polite screen-reader loading label; do not flash the sign-in screen or
  visible “checking access” copy before the session state is known.
- Hold the same neutral surface through automatic role redirects so the user
  sees one continuous transition into the authenticated destination.

## Guiding principles

1. Treat evaluation as a signed institutional process, not a star review.
2. Keep the next decision obvious without making the experience playful.
3. Let type and rules create order before containers do.
4. Use gold for consequence, not ambient decoration.
5. Preserve calm and dignity in both light and dark use scenes.
