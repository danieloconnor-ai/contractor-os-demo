# Contractor OS · Rowan House

[Try the interactive job](https://danieloconnor-ai.github.io/contractor-os-demo/)

[![Reception signed off, Studio awaiting inspection and Office not started](site/preview.png)](https://danieloconnor-ai.github.io/contractor-os-demo/)

A client adds an office after the quote is drafted. Which price can accounts use? Take the job through six handovers in about two minutes.

1. Create the quote, add the office and try the old quote. The extra £270 must be approved.
2. Try invoicing early. Mark each room painted as the decorator, then sign it off as the supervisor. Watch the two counts move separately before you issue the invoice.
3. Record half the payment. Try closing, then settle the balance and close.

I built this standalone example to show how a contractor can keep a change in scope visible through to payment. The interface passes choices to a small state machine. A rejected choice explains what is missing without advancing the job. Integer pence keep the calculations exact for the example rates.

All records are fictional. Refresh resets the exercise. Role changes simulate handovers in one browser. There is no authentication, database, AI decision, real invoice or payment here. A live system would enforce permissions and revisions on the server, persist the event history and reconcile receipts with the payment provider.

## Run locally

Use Node 22 or newer for tests and Python 3 for local serving. No package install is needed.

    node --test job.test.mjs
    python3 -m http.server 8000 --bind 127.0.0.1 --directory site

Open http://127.0.0.1:8000/ and try the sequence above or approve two rooms and pay in full.
