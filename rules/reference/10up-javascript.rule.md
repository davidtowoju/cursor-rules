---
id: "reference/10up-javascript"
description: "10up JavaScript best practices — ES6+, modules, security, performance"
layer: "reference"
priority: 520
alwaysApply: true
tags:
  - "reference"
  - "javascript"
---

# 10up JavaScript Best Practices

Curated from 10up Engineering Best Practices. Actionable patterns for modern WordPress JS development.

---

## ES6+ Patterns

### Use classes for discrete components

Use ES6 classes when building components that need encapsulation or inheritance. Don't use classes when a simple function would suffice:

```javascript
class Accordion {
    constructor( el ) {
        this.el = el;
    }

    init() {
        // Setup event listeners, etc.
    }
}
```

If you don't need the instance (`new Module()` with no reference), you probably don't need a class. Prefer a factory/init function instead:

```javascript
import initAccordion from './accordion';
initAccordion( '.accordion', { /* options */ } );
```

### Arrow functions

Use arrow functions as default unless you need traditional `this` binding (e.g., event listener context). Always include parentheses around arguments for readability:

```javascript
const init = ( msg ) => console.log( msg );
```

### Template literals

Use template literals instead of string concatenation:

```javascript
const msg = `Hello, ${ firstName } ${ lastName }!`;
```

### Destructuring

Use destructuring for cleaner, more readable code:

```javascript
const [ a, b, c ] = [ 1, 2, 3 ];
const { name, email } = user;
```

---

## Modules and Imports

### Use ES6 modules

Break code into consumable modules using `import`/`export`. Import only what you need:

```javascript
// Import only the specific function needed
import map from 'lodash/map';

// Named imports
import { formatDate } from './utils/date';
```

### Avoid barrel files

Do NOT create `index.js` files that re-export everything from a directory. They pull entire directories into bundles:

```javascript
// BAD — barrel file pattern
// index.js
export * from './date';
export * from './time';
export * from './cache';

// BAD — consuming the barrel
import { formatDate } from './utils';
```

```javascript
// GOOD — direct imports
import { formatDate } from './utils/date';
```

For distributed packages, use the `"exports"` field in `package.json` instead:

```json
{
    "exports": {
        "./date": "./dist/utils/date.js",
        "./time": "./dist/utils/time.js"
    }
}
```

### Only load libraries you need

Import specific parts of libraries, not the whole thing:

```javascript
import map from 'lodash/map';
import tail from 'lodash/tail';
// NOT: import _ from 'lodash';
```

---

## Don't Pollute the Window Object

Avoid adding methods or properties to `window`. Use closures or modules to keep variables private:

```javascript
// Variables inside a module or IIFE are private
( function() {
    let privateVar = 'hidden';
    // Only expose what's necessary
    window.myApp = { publicMethod: () => { /* ... */ } };
} )();
```

Use state management or module scope instead of `window` whenever possible. If you must expose something to `window`, do so explicitly and sparingly.

---

## XSS Prevention (Secure Your Code)

### Use `textContent` over `innerHTML`

`innerHTML` parses strings as HTML and can execute injected scripts. `textContent` does not:

```javascript
// SAFE
element.textContent = userInput;

// DANGEROUS — userInput could contain <img onerror="malicious()">
element.innerHTML = userInput;
```

### Use the DOM API to create elements

Build elements programmatically instead of injecting HTML strings:

```javascript
const link = document.createElement( 'a' );
link.href = url;
link.textContent = label;
container.appendChild( link );
```

Build out the full structure before appending to the DOM (append once, not many times).

### Sanitize HTML before DOM insertion

If you must use `innerHTML` for complex dynamic HTML, parse with `DOMParser` first to strip unsafe tags/attributes:

```javascript
const parser = new DOMParser();
const doc = parser.parseFromString( htmlString, 'text/html' );
// Inspect and strip unsafe elements before inserting
```

Consider a client-side sanitization library, but weigh the performance cost of adding it.

---

## Performance

### Cache DOM selections

Select elements once and reuse the reference:

```javascript
// BAD — re-selects on every click
hideBtn.addEventListener( 'click', () => {
    document.getElementById( 'menu' ).style.display = 'none';
} );

// GOOD — cached selection
const menu = document.getElementById( 'menu' );
hideBtn.addEventListener( 'click', () => {
    menu.style.display = 'none';
} );
```

### Event delegation

Add one listener to a parent instead of one per child:

```javascript
document.getElementById( 'menu' ).addEventListener( 'click', ( event ) => {
    if ( event.target.nodeName === 'LI' ) {
        // Handle the click
    }
} );
```

Keep event listeners as close to the target as practical — don't add everything to `document.body`.

### Debounce, throttle, requestAnimationFrame

- **Debounce**: execute after N ms of inactivity. Use for resize, search input.
- **Throttle**: execute at most once per N ms. Use for scroll handlers.
- **requestAnimationFrame**: for visual/animation updates (targets 60fps).

Use built-in library implementations (Lodash `debounce`/`throttle`, Underscore) or write lightweight custom versions.

---

## Fetch API

Use the Fetch API for all client-side data requests in modern environments:

```javascript
const response = await fetch( '/wp-json/wp/v2/posts', {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
} );
const data = await response.json();
```

### When to consider a library (Axios, etc.)

Only if you need features Fetch doesn't provide natively:
- Request cancellation
- Request timeout
- Upload progress
- Request/response interceptors

### Concatenate requests

If making many related API calls, consider WPGraphQL to batch them into a single request, reducing overhead.

---

## Testing

Write unit and integration tests for distributed plugins/packages. Use the testing framework that fits the project and document it clearly. For WordPress-specific JS, align with WordPress core testing patterns.
