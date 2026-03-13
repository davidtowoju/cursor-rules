---
id: "reference/10up-performance"
description: "10up frontend performance — images, fonts, JS, CSS, networking"
layer: "reference"
priority: 510
alwaysApply: true
tags:
  - "reference"
  - "performance"
---

# 10up Frontend Performance Best Practices

Curated from 10up Engineering Best Practices. Focused on Core Web Vitals (LCP, CLS, INP).

---

## Image Optimization

### Serve responsive images

Use `srcset` and `sizes` so the browser picks the right image for the viewport:

```html
<img
  alt="Description"
  srcset="image-480w.jpg 480w, image-800w.jpg 800w"
  sizes="(max-width: 600px) 480px, 800px"
  src="image-800w.jpg"
  height="90"
  width="160"
/>
```

### Always set width and height

Missing dimensions prevent the browser from reserving space, causing CLS. Every `<img>` must have explicit `width` and `height` attributes.

### Lazy-load below the fold, eager-load above

```html
<!-- Above the fold -->
<img src="hero.jpg" loading="eager" decoding="sync" ... />

<!-- Below the fold -->
<img src="card.jpg" loading="lazy" decoding="async" ... />
```

### Use fetchpriority for LCP images

Hint to the browser to prioritize the largest contentful paint image:

```html
<img src="hero.jpg" fetchpriority="high" loading="eager" decoding="async" ... />
```

### Serve modern formats

Use **WebP** wherever possible. Configure via CDN or the WordPress Performance Lab plugin. Use `<picture>` with fallbacks when needed.

### Serve from a CDN

All images should be served from a CDN (Cloudflare, Cloudinary, Fastly, etc.) for edge delivery and automatic format/compression optimization.

### Reduce image requests

- Use SVGs for icons, decorative elements, and animations.
- Optimize SVGs with SVGOMG.
- Only load images that are truly needed.

---

## Font Optimization

### Always set `font-display: swap`

Blocks rendering for the shortest time. Use it in all `@font-face` declarations:

```css
@font-face {
  font-family: 'WebFont';
  font-display: swap;
  src: url('font.woff2') format('woff2');
}
```

### Preconnect to font origins

Establish early connections to font CDNs:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="dns-prefetch" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
```

### Prefer local fonts, then WOFF2

Check local first, then load WOFF2 (best compression). Drop EOT and TTF:

```css
@font-face {
  font-family: 'WebFont';
  font-display: swap;
  src: local('WebFont'), url('font.woff2') format('woff2');
}
```

### Subset fonts

Remove unused glyph ranges with `unicode-range`:

```css
@font-face {
  font-family: 'WebFont';
  font-display: swap;
  src: url('font.woff2') format('woff2');
  unicode-range: U+0025-00FF;
}
```

### Use `size-adjust` to prevent CLS during font swap

```css
@font-face {
  font-family: 'FallbackFont';
  src: local('Arial');
  size-adjust: 90%;
}
```

### Font delivery rules

- Load max 2 web fonts when possible.
- Use variable fonts if many weights/styles are needed.
- Use WOFF2 format — WOFF as fallback only.

---

## JavaScript Optimization

### Minify and compress

- Minify all JS bundles (Webpack/10up Toolkit does this automatically).
- Ensure Gzip or Brotli compression is enabled on the server.
- **Many smaller JS files > fewer larger ones** for parallel loading.

### Defer non-critical JavaScript

Only load JS critical to above-the-fold functionality on initial page load. Use `defer` or `async` attributes via the `script_loader_tag` filter:

```php
add_filter( 'script_loader_tag', function( $tag, $handle ) {
    if ( 'non-critical-script' === $handle ) {
        return str_replace( ' src', ' defer src', $tag );
    }
    return $tag;
}, 10, 2 );
```

### Remove unused JavaScript

- Audit with Chrome Coverage tool.
- Analyze bundles with BundleAnalyzer.
- Import only what you need from libraries (e.g., `import map from 'lodash/map'`).

### Code splitting

Break bundles into smaller chunks loaded on demand or in parallel:

- Use Webpack SplitChunksPlugin.
- Use dynamic `import()` for on-demand loading.
- Preload chunks you know will be needed soon.

### Break up long tasks (>50ms)

Long tasks block the main thread and hurt INP. Strategies:

1. `setTimeout()` to yield to the main thread
2. `async/await` yield points
3. `scheduler.postTask()` for priority-based scheduling
4. `isInputPending()` to yield when user interacts

---

## CSS Optimization

### Minify CSS

Use build tools (Webpack, 10up Toolkit) or CDN to minify. Smaller CSS = faster downloads and less render-blocking.

### Purge unused CSS

Use PurgeCSS to remove unused selectors. Verify with Chrome Coverage tool. Note: PurgeCSS may not work for dynamic class names.

### Avoid render-blocking CSS

1. Embed critical CSS inline in `<style>` tags (fonts, globals, above-fold styles).
2. Defer non-critical CSS with async loading:

```html
<link rel="preload" href="styles.css" as="style" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="styles.css"></noscript>
```

### CSS performance rules

- Never import CSS files with `@import` (triggers sequential network requests).
- Never embed base64-encoded images in CSS (bloats file size).
- Avoid animating `margin`, `padding`, `width`, `height` — use `transform` and `opacity`.
- Be mindful of properties that trigger repaints and reflows.

---

## Resource Networking

### Use a CDN for all static assets

Serve CSS, JS, fonts, images, and media from a CDN. Preconnect to CDN origins.

### Establish connections early

Use resource hints for critical origins:

```html
<link rel="preconnect" href="https://cdn.example.com">
<link rel="dns-prefetch" href="https://cdn.example.com">
```

Only preconnect to origins essential for initial page rendering. Don't preconnect to everything.

### Preload critical resources

Use `<link rel="preload">` for:

1. Resources defined inside CSS files (fonts, background images)
2. Critical JS chunks
3. Non-critical CSS when implementing critical CSS strategy

```html
<link rel="preload" as="font" href="/fonts/main.woff2" type="font/woff2" crossorigin>
```

### Optimize TTFB

TTFB impacts every other metric. Focus on:

- Quality hosting
- Full-page caching strategy (see PHP caching best practices)
- CDN for edge delivery
- Minimize redirects

---

## Third-Party Script Management

### Identify slow scripts

Use Lighthouse, Network Request Blocking, and Coverage tool to find scripts that degrade performance.

### Prioritize critical scripts

Only load scripts essential for above-the-fold rendering during initial page load. Defer everything else.

**Load immediately:** Ad scripts, cookie consent libraries.
**Defer:** Chat widgets, social media embeds, analytics.

### Lazy-load on interaction

Use the Facade pattern for heavy embeds (YouTube, Vimeo):

- Show a lightweight preview image
- Load the actual embed when user clicks/interacts
- Use packages like `lite-youtube-embed`

### Load on visibility

Use `IntersectionObserver` to load non-critical resources only when they scroll into view.

### Tag Manager discipline

- Audit GTM containers regularly for unused/duplicate tags.
- Avoid Custom HTML tags that force layout recalculation.
- Load tag manager before closing `</body>`, not in `<head>`.

### Ad script rules

1. Reserve space for ad units above the fold to prevent CLS.
2. Load ad scripts in `<head>` with `async="true"`.
3. Preload the ad script for faster availability.
4. Always load ad scripts statically — never build them with `createElement`.
