# DraftWitness

An offline second read for AI rewrites. Review what a polished message actually promises.

> We **may** refund **$250** by **Friday** if the item is returned. Shipping is **not** refundable.

> We **will** refund **$350** by **Monday**. Shipping is refundable.

DraftWitness highlights five differences here. The condition and negation disappeared, the amount and date changed, and a possibility became a commitment.

## Try it

Open index.html alongside witness.js in a modern browser. The standalone DraftWitness.html distribution bundles both files. No installation, API key or remote model is involved.

1. Load the swapped prices example. Both prices still appear, but the products have changed places.
2. Paste your own original and rewrite, then click Compare drafts.
3. Mark each flagged detail Intentional or Needs correction. Filter to pending items.
4. Export the JSON review before editing either draft. Editing resets the review. Changes must be applied by hand.

## Command line

From the project directory with Node.js 22 or newer, run

    node witness.js original.txt rewrite.txt > review.json

Exit status 0 means no rule flagged a difference, 1 means review required, and 2 means an input or usage error. The report includes counts, a version, and paired evidence with zero-based UTF-16 start and exclusive end offsets. The web export adds reviewer decisions.

## Design and boundaries

The browser and CLI run the same JavaScript functions. Rules recognize selected English dates, times, money, quantities, contacts, links, numbers, negations, commitments and conditions. Longer matches take precedence at the same offset. Each occurrence is paired at most once. Candidates of the same type are ranked using nearby words, first-word agreement, value equality and position. Unmatched evidence is labeled Added or Removed. A matching value with completely different neighboring words may trigger Context.

Pairing is greedy. It can confuse similar clauses or miss changes in who owes what. Dates and units are compared as text. A formatting change can trigger review. Names, implied obligations, paraphrases and factual accuracy require human judgment. Try “happy” versus “sad” to see a deliberate blind spot. Never treat a clean result as approval.

Inputs are limited to 30,000 UTF-16 units and 450 extracted details per side to bound pair matching. Text is rendered through text nodes. No remote calls or application storage. Exports include source excerpts. Browser extensions, saved downloads and clipboard history remain outside the tool.

## Verification

    node --test test.js
    python -m pip install playwright
    python -m playwright install chromium
    python browser_test.py

The Node suite includes the comparison engine, command exit codes, and a simulated review interface. Playwright separately exercises the real browser, download, network isolation, rendering of literal HTML and responsive layout.
