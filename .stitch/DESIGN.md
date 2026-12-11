---
name: RolePrep
colors:
  background: "#f7f8fa"
  surface: "#ffffff"
  sidebar: "#f0f2f5"
  on-surface: "#263346"
  on-surface-variant: "#758091"
  outline-variant: "#e4e8ee"
  primary: "#315eb3"
  on-primary: "#ffffff"
  primary-container: "#edf2fb"
  surface-container: "#f1f4f8"
  success: "#388268"
  success-container: "#eaf4ee"
  error: "#ab4e3f"
  error-container: "#fdf4f0"
  warning: "#795d19"
  warning-container: "#fff2cc"
---

# Design System: RolePrep

## 1. Visual Theme & Atmosphere

A quiet, cool-toned interview preparation workspace with paper-like panels,
restrained blue accents, fine borders, and generous space around primary content.
Small metadata and uppercase captions give structure without dominating the
questions and answers. Shadows are deliberately faint.

Onboarding introduces a softer editorial composition: a pale blue story panel,
large Manrope headings, and a cream notebook illustration with a warm gold accent.
The desktop workspace uses a fixed sidebar; mobile promotes navigation to the top.

## 2. Color Palette & Roles

### Primary Foundation

- Cloud Canvas `#f7f8fa`: page background (`--bg`).
- Paper White `#ffffff`: panels, cards, dialogs, and fields (`--surface`).
- Mist Gray `#f0f2f5`: sidebar (`--sidebar`).
- Fine Gray `#e4e8ee`: separators and outlines (`--line`).
- Soft Slate `#f1f4f8`: code backgrounds and subtle controls (`--soft`).

### Accent & Interactive

- Workspace Blue `#315eb3`: primary actions, selected navigation, links (`--primary`).
- Pale Blue `#edf2fb`: selected surfaces and icon tiles (`--accent`).
- Focus Blue `#81a4ec`: visible keyboard outline (`--focus-ring`).

### Typography & Text Hierarchy

- Deep Slate `#263346`: headings and main text (`--ink`).
- Muted Slate `#758091`: descriptions and metadata (`--muted`).
- Primary Contrast `#ffffff`: text on filled blue actions (`--on-primary`).

### Functional States

Evergreen `#388268` identifies ready references. Success badges use Sage
`#eaf4ee` with Forest Ink `#3c8063`. Errors use Warm Clay `#ab4e3f` on Blush Paper
`#fdf4f0`, bordered by Pale Clay `#efd0c9`. Failed-event badges use Rust `#b55745`
on Pale Rose `#faefed`. Demonstration notices use Ochre Ink `#795d19` on Soft Gold
`#fff2cc`. Provider identities have separate centrally defined color tokens.

The complete palette is `frontend/src/theme/presets/roleprep.css`. Each semantic
token defines a light and dark value together. Dark appearance uses Midnight
Canvas `#171e29`, Slate Panels `#202a38`, Pale Ink `#e1e8f3`, and Sky Blue
`#8fb3f7`. The alternate Forest preset replaces brand and neutral colors with
greens while inheriting status and provider identities.

## 3. Typography Rules

### Hierarchy & Weights

DM Sans supplies body copy, labels, and controls. Manrope adds a geometric,
confident character to headings and brand marks. Both retain sans-serif fallbacks.
All families and scales are in `frontend/src/theme/tokens.css`.

| Role               | Size                        | Weight | Line height | Tracking |
| ------------------ | --------------------------- | ------ | ----------- | -------- |
| Page title         | Fluid 26–38px               | 750    | 1.28        | -1.2px   |
| Section heading    | 22px                        | 700    | 1.4         | -0.6px   |
| Heading 3          | 18px                        | 700    | 1.5         | -0.35px  |
| Body paragraph     | Inherited; commonly 12–15px | 400    | 1.75        | Normal   |
| Answer Markdown    | 15px                        | 400    | 1.95        | Normal   |
| Button label       | 12px                        | 600    | Inherited   | Normal   |
| Eyebrow            | 9px                         | 650    | 1.6         | 1.8px    |
| Onboarding display | 44px desktop                | 750    | 1.3         | -1.8px   |

### Spacing Principles

Headings use tight negative tracking; small uppercase labels use positive tracking.
Descriptions have relaxed line heights. Preserve the inherited compact metadata
scale when reproducing the current design; mobile headings shrink independently.

## 4. Component Stylings

### Buttons

Filled primary actions have a 7px radius, 12px labels, 12px by 17px padding,
and a 43px minimum height. Secondary actions use the panel surface and a fine
outline. Hover slightly brightens and lifts the action; keyboard focus has a 3px
outline. Motion durations are 150ms for buttons and 200ms for cards.

### Cards & Answer Containers

Idea cards use an 11px radius, fine outlines, and 22px by 24px main padding.
Hover changes the border and adds a faint shadow. Answer papers use a 12px radius
and 30px by 38px padding. Dialogs use a 14px radius, a tinted blurred backdrop,
and a stronger ambient shadow.

### Navigation

The sidebar has muted 14px labels and rounded navigation rows. Active rows use
the panel surface and brand ink. Mobile uses icon navigation in a horizontal bar.

### Inputs & Forms

Fields use a 7px radius, panel fill, fine outline, 13px text, and 12px by 13px
padding. Read-only fields use the soft surface and muted ink. Native form controls
inherit the active appearance through `color-scheme` and the brand accent.

### Preparation Content

Topic cards pair a small number with a compact status badge. Question rows use
outlined panels and brand-colored hover borders. Reference answers use a reading
column, sticky question heading, generous Markdown leading, and subtle code fills.

## 5. Layout Principles

### Grid & Structure

Main content has a 1300px maximum width; answer reading width is 860px. Sidebar
width is 242px normally, 265px on wide screens, and 210px on compact desktops.
Topic cards use two columns, collapsing to one at 520px.

### Whitespace Strategy

Desktop main padding is 48px, becoming 35px by 30px on compact desktops and
32px by 24px on mobile. Component spacing uses small, deliberately tuned values;
those layout rules remain in `styles.css`, while shared widths live in tokens.

### Alignment & Visual Balance

Workspace headings and body copy are left aligned. Toolbar actions balance the
right edge. Empty states center their icon, explanation, and next action.
Onboarding balances story and form in two equal columns before stacking.

### Responsive Behavior & Touch

The existing breakpoints are 1500px, 1150px, 800px, and 520px. At 800px the
sidebar becomes a top navigation bar and onboarding stacks. Mobile settings rows
use a grid to keep long values inside the viewport. Reduced-motion preference
disables animations and transitions. Preserve visible focus and readable labels.

## 6. Design System Notes for Stitch Generation

### Language to Use

Quiet preparation workspace, cool paper surfaces, precise geometric headings,
fine gray dividers, restrained blue selection, generous reading space.

### Color References

Use Cloud Canvas `#f7f8fa`, Paper White `#ffffff`, Deep Slate `#263346`,
Workspace Blue `#315eb3`, and Pale Blue `#edf2fb` as the default foundation.
Use the active preset file as the source of truth for alternate palettes.

### Component Prompts

- Create a preparation topic card with a fine gray border, softly rounded corners,
  small topic number, compact status badge, Manrope title, and muted summary.
- Create an answer reading page with a sticky question heading, white paper panel,
  generous paragraph leading, and restrained blue links.
- Create a two-column onboarding page with a pale blue editorial story, cream
  notebook illustration, and a clear role-selection form.

### Incremental Iteration

Switch the preset import in `frontend/src/theme/index.css` to change the website
theme. Keep semantic roles consistent, verify both appearances and device System
changes, and review desktop and mobile before adjusting component layout.
