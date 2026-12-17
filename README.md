# Contractor OS · Rowan House

[Try the interactive job](https://danieloconnor-ai.github.io/contractor-os-demo/)

[![Reception signed off, Studio awaiting inspection and Office not started](public/preview.png)](https://danieloconnor-ai.github.io/contractor-os-demo/)

A client adds an office after the quote is drafted. Which price can accounts use? Take the job through six handovers in about two minutes.

## Try a client decision on your phone

1. On your computer, choose **Create quote for client**, then **Add office · +£270** and **Request approval on phone**. Keep the tab open.
2. Scan the approval QR code on your phone. Approve three rooms for £1,350 or decline the office and approve the original two for £1,080. The first saved choice is final for this session.
3. Your computer checks every two seconds and unlocks only the chosen rooms. Follow the price through to the invoice. Keep the same phone link open.
4. After recording payment, inspect the example images on your phone. Try **Report a problem in Studio** and select **Missed patch**. On the contractor screen choose **Mark fixed and request review**.
5. Review the correction on your phone and accept the rooms. Close the job on the contractor screen and download the text completion report from either device.

The before-and-after pairs are AI-generated illustrations. No customer photographs are used. The correction history records who acts next. The photos do not change when a simulated repair is recorded. Final acceptance applies to the current revision only. The walkthrough allows up to 40 correction cycles.

This is a simulation. Anyone with the decision link can choose the quote once, request corrections and accept the finished work. The separate viewing link stays read-only. To end both links, expand **Sharing live** and choose **End sharing**. Refreshing the contractor tab loses control of that session.

## Try the solo route

1. Create the quote, add the office and try the old quote. Then choose **Approve here**.
2. Try invoicing early. Mark each room painted as the decorator, then sign it off as the supervisor. Watch the two counts move separately before you issue the invoice.
3. Record half the payment. Try closing, then settle the balance. Inspect the rooms as the client, accept the work and close the job.

I built this standalone example to show how a contractor can keep a change in scope visible through to payment. The interface passes choices to a small state machine. A rejected choice explains what is missing without advancing the job. Integer pence keep the calculations exact for the example rates.

All records are fictional. Refresh resets the exercise. Role changes simulate handovers in one browser. The default walkthrough needs no account or database. Sharing is optional and uses a temporary cloud session. A live system would enforce permissions and revisions on the server, persist the event history and reconcile receipts with the payment provider.

## Run locally

Use Node 24 or newer for tests and Python 3 for local serving. No package install is needed.

    node --test job.test.mjs security.test.mjs
    python3 -m http.server 8000 --bind 127.0.0.1 --directory public

Open http://127.0.0.1:8000/ and try the sequence above or approve two rooms and pay in full.

## Watch on a second device

Open **Watch this job on a second device** and select **Start live client view**. Scan the QR code with your phone camera, copy the link or open the client view in a second tab. Leave the original tab open and make decisions there. The client checks for changes every four seconds while visible. Try signing off Reception and marking the Studio painted. The client should see one room signed off and the other awaiting inspection.

The viewing link is read-only. Anyone with the link can see this fictional session. End sharing to revoke it. Refreshing the operator page loses control of that session. Links expire after 30 minutes and expired records are cleared on an hourly schedule.

The optional Cloudflare Worker replays a bounded list of fictional actions before accepting each update. Read, write and approval credentials are scoped separately and stored as hashes in D1. The decision endpoint conditionally updates only an unexpired, pending request. A normal contractor sync cannot overwrite a decision or insert a client approval. These links establish possession, not identity. The reader key travels in the URL fragment and the writer key stays in memory. This is a portfolio simulation with no real accounts, invoices or transactions. GitHub Pages publishes the site only. The Worker is deployed separately using schema.sql for a new database. Existing pre-approval installations apply migration-approval.sql once instead. Local walkthroughs work offline once loaded, and live sharing requires the deployed Pages origin.

### What the client sees

The latest update names the room and the next person responsible. The same room plan drives both views. Painting and inspection have separate counts, and the cost breakdown shows where the extra £270 came from. If the connection drops, the last successful check stays visible while the browser retries.

The QR code is drawn locally using [qrcode-generator 2.0.4](public/vendor/LICENSE.txt). No external QR service receives the session link. The copyable link still works if the QR module is unavailable.

### Did the job make the expected profit?

[Replay accounts](https://danieloconnor-ai.github.io/contractor-os-demo/review.html) or close the job to carry its room count into a separate fictional exercise. Collect the deposit, settle two instalments and vary the unplanned hours. The default three-room job earns £300 against £420 planned. The replay never changes the actual walkthrough invoice or sends costs to a phone.

## First visit on a single screen

Choose **Create quote for client**, **Add office**, then **Approve here**. Alternate painting and signing off each room. Issue the invoice, record half and try closing. The balance keeps the job open. Pay the rest, accept the rooms and close. Open the payment replay and compare zero and four extra hours. The extra time costs £120 in this fictional exercise.
