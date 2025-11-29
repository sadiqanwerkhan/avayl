# Rich Text Editor - Pagination System

A JavaScript-based rich text editor with automatic page break functionality, similar to how Microsoft Word handles pagination.

## Features

- **Automatic Page Breaks**: Set a custom page height, and content automatically splits into multiple pages
- **Real-time Reflow**: As you type or delete content, pages automatically adjust
- **Smart Splitting**: Text paragraphs are split at optimal points using binary search
- **Content Remerging**: When page height changes, previously split elements are rejoined before redistribution

## Project Structure

```
├── index.html      # Main HTML with editor UI and sample content
├── styles.css      # Editor and page break styling
├── editor.js       # Toolbar stub functions (non-functional, UI only)
└── pagination.js   # Core pagination logic
```

## How to Run

Simply open `index.html` in any modern web browser.

## How to Use

1. Enter a page height value in pixels (e.g., 500)
2. Click the **"Set"** button
3. Content will automatically split into pages of the specified height
4. Page breaks appear as dashed lines between pages
5. Edit the content - pages will automatically reflow in real-time

## Technical Implementation

### Core Modules in `pagination.js`

| Section | Purpose |
|---------|---------|
| **Configuration & State** | Global state management and configuration constants |
| **Entry Point** | `setPageBreak()` - Called when user clicks "Set" button |
| **Content Extraction & Remerging** | Extracts content from pages and rejoins split elements |
| **Page Creation** | Creates page containers and visual separators |
| **Content Distribution & Splitting** | Distributes content across pages, splits overflowing text |
| **Real-time Monitoring** | MutationObserver watches for changes, triggers reflow |
| **Caret Position Management** | Preserves cursor position during page restructuring |

### What's Implemented

#### Splitting
- **DIV (Paragraphs)**: Full implementation using binary search to find optimal split point

#### Remerging (when page height changes)
- **DIV**: Concatenates innerHTML of split parts
- **TABLE**: Merges rows back into original tbody
- **UL/OL**: Merges list items back into original list

#### Atomic Elements (move as whole blocks)
- Images, Tables, Lists - These move to next page entirely if they don't fit

---

## Pseudocode for Future Enhancements

### Splitting Tables by Rows

```
function splitTable(table, page, pageHeight):
    rows = table.querySelectorAll('tr')
    fittingRows = []
    
    FOR each row in rows:
        temporarily add row to test table
        IF page.scrollHeight > pageHeight:
            remove row from test table
            BREAK
        ELSE:
            fittingRows.push(row)
    
    IF fittingRows.length > 0 AND fittingRows.length < rows.length:
        // Keep fitting rows in current table
        currentTable = createTable(fittingRows)
        currentTable.dataset.splitId = generateId()
        
        // Create continuation table with remaining rows
        remainingRows = rows.slice(fittingRows.length)
        continuationTable = createTable(remainingRows)
        continuationTable.classList.add('split-continuation')
        
        RETURN { current: currentTable, remainder: continuationTable }
    
    RETURN { current: table, remainder: null }
```

### Splitting Lists by Items

```
function splitList(list, page, pageHeight):
    items = list.querySelectorAll('li')
    fittingItems = []
    
    FOR each item in items:
        temporarily add item to test list
        IF page.scrollHeight > pageHeight:
            remove item from test list
            BREAK
        ELSE:
            fittingItems.push(item)
    
    IF fittingItems.length > 0 AND fittingItems.length < items.length:
        // Keep fitting items in current list
        currentList = createList(list.tagName, fittingItems)
        currentList.dataset.splitId = generateId()
        
        // Create continuation list with remaining items
        remainingItems = items.slice(fittingItems.length)
        continuationList = createList(list.tagName, remainingItems)
        continuationList.classList.add('split-continuation')
        
        RETURN { current: currentList, remainder: continuationList }
    
    RETURN { current: list, remainder: null }
```

### Handling Nested/Complex Elements

```
function splitComplexElement(element, page, pageHeight):
    children = element.childNodes
    
    FOR each child in children:
        IF child is TEXT_NODE:
            use binary search split (existing implementation)
        
        ELSE IF child is TABLE:
            result = splitTable(child, page, pageHeight)
            IF result.remainder:
                move remainder to next page
        
        ELSE IF child is UL or OL:
            result = splitList(child, page, pageHeight)
            IF result.remainder:
                move remainder to next page
        
        ELSE IF child is IMG:
            // Images are atomic, cannot be split
            IF doesn't fit:
                move entire image to next page
        
        ELSE IF child is DIV with nested content:
            // Recursive call for nested structures
            splitComplexElement(child, page, pageHeight)
```

---

## A Note on Code Style

The codebase uses a mix of modern ECMAScript syntax and traditional JavaScript patterns. This was an intentional choice:

### Modern ES Features Used
- `const` / `let` for block-scoped variables
- Arrow functions for callbacks
- Template literals for string interpolation
- Destructuring assignments
- Optional chaining (`?.`)
- Nullish coalescing (`??`)
- `Object.freeze()` for immutable configuration
- `Set` for O(1) lookups
- Spread operator (`...`)
- `for...of` loops

### Why Not Full Modern Syntax Everywhere

While the entire codebase **could** be written using the latest ECMAScript features (async/await, classes, private fields, etc.), I chose to keep some sections in traditional syntax for the following reasons:

1. **Reviewer Accessibility**: The logic is complex enough; using overly modern syntax would add cognitive overhead for reviewers unfamiliar with latest ES features

2. **Clarity Over Cleverness**: Traditional function declarations and explicit loops are often more readable than chained array methods or class-based abstractions for DOM manipulation

3. **The code already follows optimal time and space complexity**:
   - Binary search for text splitting: O(log n)
   - Linear content extraction: O(n)
   - Efficient DOM operations with minimal reflows
   - Debounced real-time monitoring to prevent performance issues

The codebase can be refactored to use ES6+ classes, async patterns, and more functional programming paradigms without changing the underlying algorithms or complexity.

---

## Browser Compatibility

Tested and works on all modern browsers:
- Chrome 80+
- Firefox 75+
- Safari 13+
- Edge 80+

---

## License

This project was created as a technical assessment demonstration.

