# Website theme

`index.css` is the single theme entry point, imported by `../styles.css`.

## Switch the website theme

Change one import in `index.css`:

```css
@import "./tokens.css";
@import "./presets/forest.css";
```

Use `./presets/roleprep.css` for the original blue theme. The selected preset
applies to every route, onboarding, forms, dialogs, statuses, and browser toolbar
color. Run `npm run build` after changing it for production.

## Customize a theme

- `presets/roleprep.css`: complete semantic color palette, provider colors, and
  shadows. Each `light-dark(light, dark)` pair defines both appearances together.
- `presets/forest.css`: an alternate palette that inherits RolePrep and overrides
  its brand, neutral, and onboarding colors. Copy this file to start another theme.
- `tokens.css`: font loading and families, type sizes, weights, line heights,
  letter spacing, radii, motion, and shared layout widths. Numeric token suffixes
  describe the original scale values; for example, changing `--radius-12` updates
  all panels using that radius. A preset can override any of these tokens because
  it is imported after the shared scales.
- `chakra.ts`: maps the shared CSS tokens into Chakra button, input, textarea,
  field, and radio recipes. The app-wide Chakra provider uses this system;
  preflight stays disabled to preserve the existing page layouts.
- `../styles.css`: component layout and responsive behavior. Components consume
  tokens instead of defining their own palettes, fonts, or shadows. Component
  spacing, icon geometry, and responsive breakpoints remain here.

Keep new theme values in this directory and reference them with `var(--token)`.
Provider identity colors are intentionally shared across presets but remain
editable in the complete palette.

## Appearance settings

The existing Settings → Appearance control is independent of the selected design
preset. `data-theme="light"` and `data-theme="dark"` force an appearance;
`data-theme="system"` follows the device preference, including live changes.
Native form controls inherit the same `color-scheme`. The palette uses the CSS `light-dark()` function; target browsers must support it.

## Verify changes

```sh
npm run build
npm test
npm run test:e2e
```

The browser checks compare explicit Dark with System in both device preferences,
check the Forest override on desktop and mobile, and exercise the saved appearance
setting in the full journey. The extracted visual reference is in
`.stitch/DESIGN.md` at the repository root.
