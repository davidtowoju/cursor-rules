---
id: "reference/10up-css"
description: "10up CSS best practices — ITCSS, specificity, mobile-first, accessibility"
layer: "reference"
priority: 530
alwaysApply: true
tags:
  - "reference"
  - "css"
---

# 10up CSS Best Practices

Curated from 10up Engineering Best Practices. Actionable CSS architecture and patterns.

---

## ITCSS Architecture (Inverted Triangle)

Organize CSS from broad/generic to narrow/specific:

### 1. Globals
- `@font-face` declarations
- CSS custom properties (`:root` variables)
- Custom media queries / breakpoints
- Application-wide defaults (`box-sizing`, outline behavior)

```css
*,
*::before,
*::after {
  box-sizing: border-box;
}

:where(body) {
  margin: 0;
}
```

Set `box-sizing: border-box` globally at project start. Fixing this later across hundreds of pages is extremely expensive.

### 2. Elements
Style raw HTML tags (no classes/IDs). Use `:where()` for zero specificity:

```css
:where(h1, h2, h3, h4, h5, h6) {
  margin-block: 0;
  font-family: var(--font--family--heading);
}

:where(ul, ol, dl) {
  /* foundational list styles */
}
```

Only include styles that apply in 99.9% of cases. Avoid opinionated defaults like `text-align: center` on headings — they force overrides everywhere.

### 3. Components
Reusable UI elements styled with classes. Key rules:

- Build for reusability — test with varying content.
- Inherit base styles — only adjust colors, spacing at this level.
- No margins on components (see below).
- Encapsulate styles with BEM or similar methodology.
- Use CSS variables for colors, spacing (no magic numbers).
- Components must be fully responsive.
- Component-specific `@keyframes` live alongside the component.

### 4. Utilities
Single-purpose helper classes. Sit at the top of the triangle (highest specificity):

- Each utility does exactly one thing.
- Applied after component classes in markup.
- Reusable `@keyframes` (fade-in, slide-up) belong here.

---

## Keep Specificity Extremely Low

### Target: max `0,2,1`

- Use `.button` not `a.button`
- Use `.nav-item` not `ul.nav li.nav-item`
- Selectors like `.component .utility-class a` (`0,2,1`) are the practical ceiling

### Use `:where()` for bare elements

`:where()` contributes zero specificity:

```css
:where(h1, h2, h3) { margin-block: 0; }
```

### Avoid excessive nesting

Max 2 levels. 3 only when absolutely necessary. Nest pseudo-classes for state, but keep elements and modifiers flat:

```css
/* GOOD */
.button { /* ... */ }
.button:hover { /* ... */ }
.button__icon { /* ... */ }
.button--primary { /* ... */ }

/* BAD — unnecessary nesting */
.button {
  & .button__icon { /* ... */ }
  &.button--primary { /* ... */ }
}
```

### Avoid IDs for styling

IDs have extremely high specificity. Use classes instead. If you must target an ID, use the attribute selector `[id="my-id"]` for lower specificity.

### Avoid `!important`

Reserve for truly exceptional cases. Focus on clean, organized selectors instead.

---

## Mobile-First by Default

### Start with mobile, expand up

Style as if desktop doesn't exist first, then add desktop overrides. Use `min-width` media queries:

```css
.component { /* mobile styles */ }

@media (min-width: 768px) {
  .component { /* tablet+ overrides */ }
}
```

### Prefer intrinsic layouts over media queries

Reach for media queries **last**. Use modern CSS first:

- `clamp()` for fluid typography and spacing
- CSS Grid with `auto-fit`, `minmax()` for flexible layouts
- Flexbox `flex-wrap` for natural reflow

### Watch for design pitfalls

- Different image aspect ratios mobile vs desktop = complex art direction
- Different element order mobile vs desktop = accessibility concerns (focus order)
- Different markup mobile vs desktop = bloated CSS and duplicated HTML

Scrolling is fine — don't over-engineer carousels or dropdowns for content that works as a simple scrollable list.

---

## No Margins on Reusable Components

Baking margins into components locks them to specific contexts:

```css
/* BAD */
.card { margin-block: 1.5rem; }

/* GOOD — parent controls spacing */
.card-grid {
  display: grid;
  gap: 1.5rem;
}
```

### Apply margins in one direction

Standardize on one direction (prefer upward / `margin-block-start`):

- Use the lobotomized owl selector for consistent sibling spacing: `.component > * + * { margin-block-start: 1.5em; }`
- Using `em` units gives proportional spacing (headings get more space than paragraphs).
- Avoids margin collapsing issues.

---

## Write Only the Styles You Need

### Avoid shorthand side effects

```css
/* BAD — zeros out top/bottom margins unintentionally */
.container { margin: 0 auto; }

/* GOOD — only sets what's needed */
.container { margin-inline: auto; }
```

Same principle applies to `background` (use `background-color`), `border`, `font`, `transition`, `transform`.

### Don't style too broadly

```css
/* BAD — affects all links including images, logos */
a { text-decoration: none; background-image: ...; }

/* GOOD — target precisely */
.entry-content :is(h1, h2, h3, p, li) > a { /* styles */ }
```

---

## Defensive CSS / Stress Test Components

Always assume content is unpredictable. Test components against:

- Navigation with 20 items instead of 5
- Cards without images
- Titles that wrap to 3+ lines
- Single-word titles
- Empty or 300-character excerpts

Components must remain usable and accessible even with extreme content. They may not look perfect, but they must not break.

---

## Accessibility

### Keyboard navigation
All interactive elements must be keyboard-accessible. Test Tab, Enter, Space navigation.

### Color contrast
WCAG compliance: 4.5:1 for normal text, 3:1 for large text. Never convey information through color alone.

### Focus states
Use `:focus-visible` for visible, distinct focus indicators. Don't trap focus in modals without an escape mechanism.

### Zoom and reflow
Support 400% zoom without loss of content/functionality. At 1280px viewport + 400% zoom, page must reflow like 320px:

- Text scales to at least 200%
- No horizontal scrolling required
- All functionality remains accessible
- Sticky headers must not dominate viewport at high zoom

Use `rem`, `em`, `%` instead of fixed `px` values.

### RTL with logical properties

Use CSS logical properties for automatic RTL support:

```css
.element {
  margin-inline-start: 1rem;   /* not margin-left */
  padding-inline: 1rem;        /* not padding-left/right */
  text-align: start;            /* not text-align: left */
}
```

### Advocate accessible patterns

- Don't place text over images without contrast overlay.
- Use native `<select>` over custom dropdowns.
- Custom modals must support full keyboard navigation.
- Forms need clear, descriptive error messages with ARIA roles.
