---
name: CareCircle
description: Clinical-grade, offline-first caregiver ledger with explicit on-device vs. consented-cloud provenance
colors:
  primary: "#0b6e4f"
  primary-deep: "#08543c"
  primary-tint: "#dff3ea"
  secondary: "#1c5d8c"
  secondary-deep: "#14476b"
  secondary-tint: "#e3eef6"
  paper-white: "#ffffff"
  mist-surface: "#f5f8fa"
  slate-sunken: "#e9eff4"
  ink-primary: "#14202b"
  ink-secondary: "#46586a"
  ink-muted: "#5b6b7b"
  border-subtle: "#dbe4ec"
  border-strong: "#6e7c8a"
  warning-amber: "#7a4a00"
  warning-tint: "#fff4dc"
  danger-crimson: "#a8231a"
  danger-tint: "#fce9e7"
  focus-cobalt: "#0b4fce"
typography:
  headline:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0em"
  body:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
    fontSize: "0.78125rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0em"
rounded:
  sm: "8px"
  md: "10px"
  lg: "12px"
  pill: "999px"
spacing:
  xs: "0.35rem"
  sm: "0.6rem"
  md: "1rem"
  lg: "1.25rem"
  xl: "2rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.sm}"
    padding: "0.55rem 1rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-deep}"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.sm}"
    padding: "0.55rem 1rem"
  input-field:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.sm}"
    padding: "0.6rem 0.75rem"
  badge-ondevice:
    backgroundColor: "{colors.primary-tint}"
    textColor: "{colors.primary-deep}"
    rounded: "{rounded.pill}"
    padding: "0.2rem 0.6rem"
  panel-ledger:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "1.25rem"
---

# Design System: CareCircle

## Overview

**Creative North Star: "The Clinical Ledger & Family Brief"**

CareCircle is designed as a calm, high-legibility clinical ledger built for stressed family caregivers and technical judges evaluating hybrid on-device/cloud AI. Every surface prioritizes scannability, factual precision, and explicit privacy boundaries over decorative chrome.

The aesthetic rejects generic SaaS card grids, gradient banners, and conversational chatbot bubbles in favor of ruled lists, tabular financial tables, and restrained neutral paper surfaces. Both a crisp daylight mode ("Light Paper") and a low-glare hospital-room mode ("Dark Room") are supported through semantic CSS custom properties.

**Key Characteristics:**
- Restrained clinical paper & slate grounds paired with a single pine-green primary action voice and clinical navy secondary accents.
- Persistent `248px` left navigation rail on desktop that collapses cleanly on viewports `<= 900px`.
- Strict `44px` minimum interactive target height and WCAG 2.2 Level AA contrast across both themes.
- Tabular numerals (`tabular-nums`) on all dollar amounts, due dates, and failure counters.

## Colors

The palette is restrained by design: neutral paper and mist surfaces carry 90%+ of the viewport so privacy badges and billing alerts remain immediately legible.

### Primary
- **Pine Verification Green** (`{colors.primary}` / `{colors.primary-deep}` / `{colors.primary-tint}`): Used for primary capture/confirm CTAs, the active local-vault indicator dot, and `source: on-device` privacy badges.

### Secondary
- **Clinical Navy** (`{colors.secondary}` / `{colors.secondary-deep}` / `{colors.secondary-tint}`): Used for active navigation items, secondary actions (e.g., billing reconciliation inspection), and `source: in-cloud` badges.

### Neutral
- **Paper White** (`{colors.paper-white}`), **Mist Surface** (`{colors.mist-surface}`), and **Slate Sunken** (`{colors.slate-sunken}`): Three-tier surface hierarchy separating main panels, the left navigation rail / tinted callouts, and inset script boxes.
- **Deep Slate Ink** (`{colors.ink-primary}`), **Secondary Slate** (`{colors.ink-secondary}`), and **Muted Slate** (`{colors.ink-muted}`): High-contrast typographic hierarchy.
- **Hairline Border** (`{colors.border-subtle}`) and **Strong Control Border** (`{colors.border-strong}`): Structural dividers and form control outlines.

### Named Rules
**The Meaning-First Color Rule.** Crimson (`{colors.danger-crimson}`) and Amber (`{colors.warning-amber}`) are reserved strictly for billing discrepancies, verbatim warning signs, and medical-scope disclaimers—never for branding or decoration.

## Typography

**Display Font:** System UI Sans (`system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif`)
**Body Font:** System UI Sans (same family)

**Character:** Zero webfont latency and native OS legibility across desktop Chrome and mobile devices, tuned with tight negative tracking on page headings and `tabular-nums` on every financial and date column.

### Hierarchy
- **Headline** (`700`, `1.75rem`, `line-height: 1.2`, `letter-spacing: -0.02em`): Page-level `<h1>` titles inside `.page-header`.
- **Title** (`600`, `1.0625rem`, `line-height: 1.4`): Panel headers (`.panel-header h2`) and section headings.
- **Body** (`400`, `1rem`, `line-height: 1.55`): Summaries and clinical instructions, constrained to `65ch–68ch` measure for comfortable reading.
- **Label** (`600`, `0.78125rem`, `line-height: 1.2`): Provenance pills, table column headers, and navigation section labels.

### Named Rules
**The Tabular Figures Rule.** Every dollar amount, date, and count in ledgers and reconciliation tables uses `font-variant-numeric: tabular-nums` so columns align vertically for instant auditing.

## Layout

Desktop (`> 900px`) uses a two-column CSS Grid app shell: a sticky `248px` left navigation rail paired with a fluid main workspace (`max-width: 1240px`, `padding: 2rem 2.5rem 4rem`). Inside the workspace, screens use either an asymmetric `1.55fr : 1fr` split (`.split-workspace`) for primary content + contextual rail, or an even two-column split (`.split-even`) for paired controls.

On viewports `<= 900px`, the left rail collapses into a horizontal wrapping header bar, and multi-column splits stack cleanly into a single column with `1.25rem 1rem 3rem` padding.

## Elevation & Depth

CareCircle uses a flat, hairline-structured surface system rather than heavy drop shadows. Depth between the navigation rail, main panels, and inset script boxes is communicated primarily through tonal contrast (`{colors.mist-surface}` vs. `{colors.paper-white}` vs. `{colors.slate-sunken}`) and `1px` structural borders, with subtle ambient elevation reserved for panels and the `OD-1` consent `<dialog>`.

### Shadow Vocabulary
- **Panel Resting** (`0 1px 2px rgba(20, 32, 43, 0.05)`): Subtle grounding on `.panel` containers in light mode.
- **Modal Overlay** (`0 4px 12px rgba(20, 32, 43, 0.08)`): Applied to the `dialog.consent-modal` above a `rgba(16, 24, 32, 0.55)` backdrop.

### Named Rules
**The Flat-By-Default Rule.** Ledgers and tables remain flat with `1px` horizontal rules (`{colors.border-subtle}`); shadows never stack inside nested containers.

## Shapes

Every container and control uses restrained, consistent corner radii: `8px` (`{rounded.sm}`) for buttons, inputs, and notices; `10px` (`{rounded.md}`) for `.panel` containers; `12px` (`{rounded.lg}`) for the consent modal; and full `999px` (`{rounded.pill}`) capsules for provenance and status badges.

## Components

### Buttons
- **Shape:** Gently rounded rectangle (`8px` radius), minimum `44px` height, `0.55rem 1rem` padding, `600` weight.
- **Primary:** Pine green fill (`{colors.primary}`) with crisp white text; darkens to `{colors.primary-deep}` on hover.
- **Secondary / Ghost:** Clinical navy fill (`{colors.secondary}`) for secondary workflows; transparent `.ghost` buttons for rail theme toggles.
- **Focus:** `3px solid {colors.focus-cobalt}` outline with `2px` offset.

### Chips
- **Style:** Full pill (`999px` radius), `0.2rem 0.6rem` padding, `0.78125rem` `600` weight.
- **Variants:** `badge-ondevice` (pine tint/ink), `badge-incloud` (navy tint/ink), `badge-manual` (amber tint/ink), `badge-danger` (crimson tint/ink).

### Cards / Containers
- **Corner Style:** `10px` radius (`.panel`).
- **Background:** `{colors.paper-white}` with `1px solid {colors.border-subtle}` border; tinted callout panels use `{colors.mist-surface}` (`.panel-tinted`).
- **Internal Padding:** `1.25rem` (`.panel-body`), or `0.9rem 1.25rem` headers over `1rem 1.25rem` ruled `.ledger-row` items.

### Inputs / Fields
- **Style:** `1px solid {colors.border-strong}`, `8px` radius, minimum `44px` height, `0.6rem 0.75rem` padding.
- **Focus:** `3px solid {colors.focus-cobalt}` outline with `2px` offset.

### Navigation
- **Style:** `248px` sticky left rail (`{colors.mist-surface}`) with `18px` stroke SVG icons (`1.75px` stroke width) and `44px` row height. Active route receives `{colors.secondary-tint}` fill and `{colors.secondary-deep}` `600`-weight text.

## Do's and Don'ts

### Do:
- **Do** preserve `44px` minimum height on every button, input, and navigation link for one-handed caregiver use.
- **Do** keep `font-variant-numeric: tabular-nums` on all monetary values, due dates, and diagnostic counters.
- **Do** label every AI-generated record with its exact provenance pill (`source: on-device`, `source: in-cloud`, or `source: manual`).

### Don't:
- **Don't** nest bordered cards inside other bordered cards; use `.ledger-row` horizontal dividers or `.data-table` rows inside a single `.panel`.
- **Don't** use crimson or amber outside genuine mismatches, warning signs, or safety disclaimers.
- **Don't** replace stroke SVG icons with emoji or unicode glyphs.
