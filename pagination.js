                                 /* CONFIGURATION & STATE */

const PaginationState = {
    pageHeight: null,
    isReflowing: false,
    observer: null,
    reflowTimeout: null
};

const CONFIG = Object.freeze({
    MAX_ITERATIONS: 100,
    MIN_PAGE_HEIGHT: 100,
    REFLOW_DEBOUNCE_MS: 250,
    UNDERFLOW_THRESHOLD: 0.7,
    OVERFLOW_TOLERANCE: 5
});

const MERGEABLE_TAGS = new Set(['DIV', 'TABLE', 'UL', 'OL']);

const OBSERVER_CONFIG = Object.freeze({
    childList: true,
    subtree: true,
    characterData: true
});

                                         /* SET PAGE BREAK */

function setPageBreak(customHeight = null) {
    const pageHeight = customHeight ?? parseInt(document.getElementById('pageHeight').value);
    
    if (!pageHeight || pageHeight < CONFIG.MIN_PAGE_HEIGHT) {
        alert(`Please enter a valid height (minimum ${CONFIG.MIN_PAGE_HEIGHT}px)`);
        return;
    }
    
    PaginationState.pageHeight = pageHeight;
    initializePagination(pageHeight);
}

function initializePagination(pageHeight) {
    const editor = document.getElementById('editor');
    
    stopObserving();
    PaginationState.isReflowing = true;

    const allContent = extractAllContent(editor);

    editor.innerHTML = '';
    editor.appendChild(createPage(pageHeight));

    distributeContent(allContent, pageHeight);

    PaginationState.isReflowing = false;
    startObserving();
}

/* CONTENT EXTRACTION & REMERGING */

function extractAllContent(editor) {
    const content = [];
    const pages = editor.querySelectorAll('.editor-page');
    
    if (pages.length === 0) {
        const children = editor.childNodes;
        for (let i = 0; i < children.length; i++) {
            const node = children[i];
            if (node.nodeType === Node.ELEMENT_NODE || 
                (node.nodeType === Node.TEXT_NODE && node.textContent.trim())) {
                content.push(node.cloneNode(true));
            }
        }
    } else {
        let pendingMerge = null;
        
        for (let p = 0; p < pages.length; p++) {
            const pageChildren = pages[p].childNodes;
            for (let i = 0; i < pageChildren.length; i++) {
                const node = pageChildren[i];
                
                if (node.nodeType === Node.ELEMENT_NODE) {
                    if (node.classList?.contains('page-break')) continue;
                    
                    const cloned = node.cloneNode(true);
                    const isContinuation = cloned.classList?.contains('split-continuation');
                    
                    if (isContinuation) {
                        cloned.classList.remove('split-continuation');
                        if (pendingMerge && canMergeElements(pendingMerge, cloned)) {
                            mergeElements(pendingMerge, cloned);
                        } else {
                            if (pendingMerge) content.push(pendingMerge);
                            pendingMerge = cloned;
                        }
                    } else {
                        if (pendingMerge) content.push(pendingMerge);
                        
                        if (cloned.dataset?.splitId) {
                            pendingMerge = cloned;
                            delete cloned.dataset.splitId;
                        } else {
                            pendingMerge = null;
                            content.push(cloned);
                        }
                    }
                } else if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
                    if (pendingMerge) content.push(pendingMerge);
                    pendingMerge = null;
                    content.push(document.createTextNode(node.textContent));
                }
            }
        }
        
        if (pendingMerge) content.push(pendingMerge);
    }
    
    return content;
}

function canMergeElements(el1, el2) {
    if (el1.nodeType !== el2.nodeType || el1.nodeType !== Node.ELEMENT_NODE) return false;
    const { tagName: tag1 } = el1;
    const { tagName: tag2 } = el2;
    return tag1 === tag2 && MERGEABLE_TAGS.has(tag1);
}

function mergeElements(el1, el2) {
    const tag = el1.tagName;
    if (tag === 'DIV') {
        el1.innerHTML = el1.innerHTML.replace(/<br\s*\/?>$/i, '') + el2.innerHTML;
    } else if (tag === 'TABLE') {
        const tbody1 = el1.querySelector('tbody') || el1;
        const rows = (el2.querySelector('tbody') || el2).querySelectorAll('tr');
        for (let i = 0; i < rows.length; i++) {
            tbody1.appendChild(rows[i].cloneNode(true));
        }
    } else {
        const items = el2.querySelectorAll(':scope > li');
        for (let i = 0; i < items.length; i++) {
            el1.appendChild(items[i].cloneNode(true));
        }
    }
}

/* PAGE CREATION */

function createPage(height) {
    const page = document.createElement('div');
    Object.assign(page, {
        className: 'editor-page',
        contentEditable: 'true'
    });
    page.style.minHeight = `${height}px`;
    return page;
}

function createPageBreak() {
    const pageBreak = document.createElement('div');
    Object.assign(pageBreak, {
        className: 'page-break',
        contentEditable: 'false'
    });
    return pageBreak;
}

/* CONTENT DISTRIBUTION & SPLITTING */

function distributeContent(contentNodes, pageHeight) {
    const editor = document.getElementById('editor');
    let currentPage = editor.querySelector('.editor-page');
    
    for (const node of contentNodes) {
        currentPage.appendChild(node);
        
        if (currentPage.scrollHeight > pageHeight) {
            const { remainder } = trySplitElement(node, currentPage, pageHeight);
            
            if (remainder) {
                currentPage = addNewPage(editor, pageHeight);
                currentPage.appendChild(remainder);
                
                let iterations = 0;
                while (currentPage.scrollHeight > pageHeight && iterations++ < CONFIG.MAX_ITERATIONS) {
                    const lastChild = currentPage.lastElementChild;
                    if (!lastChild) break;
                    
                    const { remainder: subRemainder } = trySplitElement(lastChild, currentPage, pageHeight);
                    if (subRemainder) {
                        currentPage = addNewPage(editor, pageHeight);
                        currentPage.appendChild(subRemainder);
                    } else {
                        const detached = currentPage.removeChild(lastChild);
                        currentPage = addNewPage(editor, pageHeight);
                        currentPage.appendChild(detached);
                    }
                }
            } else if (currentPage.children.length > 1) {
                const detached = currentPage.removeChild(node);
                currentPage = addNewPage(editor, pageHeight);
                currentPage.appendChild(detached);
            }
        }
    }
    
    cleanupEmptyPages(editor);
}

function addNewPage(editor, pageHeight) {
    const newPage = createPage(pageHeight);
    editor.append(createPageBreak(), newPage);
    return newPage;
}

function trySplitElement(element, page, pageHeight) {
    const hasComplexChildren = element.querySelector('table, ul, ol, img');
    if (element.tagName !== 'DIV' || hasComplexChildren) {
        return { remainder: null };
    }
    
    const originalHTML = element.innerHTML;
    if (!originalHTML.trim()) return { remainder: null };
    
    const words = originalHTML.split(/(\s+)/);
    const { length: wordCount } = words;
    if (wordCount <= 2) return { remainder: null };
    
    let low = 1, high = wordCount, bestSplit = 0;
    
    while (low < high) {
        const mid = (low + high) >>> 1;
        element.innerHTML = words.slice(0, mid).join('');
        
        page.scrollHeight <= pageHeight 
            ? (bestSplit = mid, low = mid + 1) 
            : (high = mid);
    }
    
    if (bestSplit <= 1 || bestSplit >= wordCount - 1) {
        element.innerHTML = originalHTML;
        return { remainder: null };
    }
    
    element.innerHTML = words.slice(0, bestSplit).join('');
    element.dataset.splitId = `split-${Date.now()}`;
    
    const continuation = Object.assign(document.createElement('div'), {
        innerHTML: words.slice(bestSplit).join(''),
        className: 'split-continuation'
    });
    
    return { remainder: continuation };
}

function cleanupEmptyPages(editor) {
    const pages = editor.querySelectorAll('.editor-page');
    for (let i = pages.length - 1; i > 0; i--) {
        if (!pages[i].innerHTML.trim()) {
            const prevBreak = pages[i].previousElementSibling;
            if (prevBreak?.classList.contains('page-break')) {
                prevBreak.remove();
            }
            pages[i].remove();
        }
    }
}

/* REAL-TIME MONITORING */

function startObserving() {
    if (PaginationState.observer) return;

    const editor = document.getElementById('editor');
    
    PaginationState.observer = new MutationObserver(() => scheduledReflow());
    PaginationState.observer.observe(editor, OBSERVER_CONFIG);

    editor.addEventListener('input', scheduledReflow);
}

function scheduledReflow() {
    const { isReflowing, pageHeight, reflowTimeout } = PaginationState;
    
    if (isReflowing || !pageHeight) return;
    
    if (reflowTimeout) clearTimeout(reflowTimeout);
    PaginationState.reflowTimeout = setTimeout(checkAndReflowPages, CONFIG.REFLOW_DEBOUNCE_MS);
}

function stopObserving() {
    PaginationState.observer?.disconnect();
    PaginationState.observer = null;
    
    if (PaginationState.reflowTimeout) {
        clearTimeout(PaginationState.reflowTimeout);
        PaginationState.reflowTimeout = null;
    }
    
    document.getElementById('editor').removeEventListener('input', scheduledReflow);
}

function checkAndReflowPages() {
    const { pageHeight, isReflowing } = PaginationState;
    if (!pageHeight || isReflowing) return;
    
    const editor = document.getElementById('editor');
    const pages = [...editor.querySelectorAll('.editor-page')];
    
    if (pages.length === 0) return;

    const overflowThreshold = pageHeight + CONFIG.OVERFLOW_TOLERANCE;
    const underflowThreshold = pageHeight * CONFIG.UNDERFLOW_THRESHOLD;
    
    const needsReflow = pages.some((page, index) => {
        const height = page.scrollHeight;
        if (height > overflowThreshold) return true;
        const nextPage = pages[index + 1];
        return height < underflowThreshold && nextPage?.children.length > 0;
    });

    if (needsReflow) {
        PaginationState.isReflowing = true;
        
        const savedPos = saveCaretPosition();
        
        const allContent = extractAllContent(editor);
        editor.innerHTML = '';
        editor.appendChild(createPage(pageHeight));
        distributeContent(allContent, pageHeight);
        
        restoreCaretPosition(savedPos);
        
        PaginationState.isReflowing = false;
    }
}

/* CARET POSITION MANAGEMENT */

function saveCaretPosition() {
    try {
        const selection = window.getSelection();
        if (!selection.rangeCount) return null;
        
        const range = selection.getRangeAt(0);
        const preRange = document.createRange();
        preRange.selectNodeContents(document.getElementById('editor'));
        preRange.setEnd(range.startContainer, range.startOffset);
        
        return { offset: preRange.toString().length };
    } catch {
        return null;
    }
}

function restoreCaretPosition(savedPos) {
    if (!savedPos) return;
    
    try {
        const result = findNodeAtOffset(document.getElementById('editor'), savedPos.offset);
        if (!result) return;
        
        const { node, offset } = result;
        
        const range = document.createRange();
        range.setStart(node, offset);
        range.collapse(true);
        
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    } catch {
        // Silent fail on caret restore
    }
}

function findNodeAtOffset(root, targetOffset) {
    const stack = [root];
    let currentOffset = 0;
    
    while (stack.length > 0) {
        const node = stack.pop();
        
        if (node.nodeType === Node.TEXT_NODE) {
            const { length } = node.textContent;
            if (currentOffset + length >= targetOffset) {
                return { node, offset: targetOffset - currentOffset };
            }
            currentOffset += length;
        } else if (node.nodeType === Node.ELEMENT_NODE && !node.classList?.contains('page-break')) {
            stack.push(...[...node.childNodes].reverse());
        }
    }
    
    return null;
}
