# MailCue — Intelligent Email Triage

A browser-based prototype for the email triage scenario. It includes **360 synthetic emails**, configurable category labels, explainable rule-based classification and urgency, field extraction, thread grouping, routing recommendations, a single-email review screen, and evaluation against a labelled subset.

## Run locally
Because the browser fetches `sample_emails.json`, serve this folder over HTTP rather than opening `index.html` directly.

### Python
```bash
cd mailcue
python -m http.server 8000
```
Open http://localhost:8000

No Python packages or build step are required. You can also deploy the folder as a static site to Netlify (drag-and-drop the folder contents or connect the repository).

## Included files
- `index.html` — app layout
- `styles.css` — responsive styling
- `app.js` — classification, extraction, urgency, routing, threads and evaluation logic
- `sample_emails.json` — 360 synthetic sample messages
- `sample_emails.csv` — same dataset in CSV format

## How each requirement is addressed
1. **300+ sample emails:** 360 synthetic records are included.
2. **Configurable categories:** edit the comma-separated category list in the app. Built-in keyword rules map messages to the standard categories.
3. **Field extraction:** extracts sender name, ISO dates, reference numbers and a requested-action phrase using transparent regular expressions.
4. **Explainable urgency:** high/medium/low score from explicit urgency, deadline, operational-impact, follow-up and low-pressure phrases. Each triggered reason is shown.
5. **Related emails:** messages share a `thread_id`; related messages are listed in the review panel.
6. **Routing and next steps:** category-to-queue mapping plus urgency-sensitive next-step recommendations.
7. **Single-email review:** select any row to see extracted fields, category, urgency reasons, related emails and routing.
8. **Evaluation:** the first 240 records have ground-truth labels. Accuracy and the six most common ground-truth → predicted confusions are computed in the UI.

## Important prototype notes
- The dataset is entirely synthetic; no real customer, employee or vendor information is used.
- The baseline is deliberately transparent and rule-based, not a trained production model. Accuracy is calculated against the provided labelled subset and may vary if category rules or categories are changed.
- The category editor changes the available labels and uses built-in keyword rules. If you add a completely new category, add a matching rule in `RULES` and a routing entry in `ROUTES` in `app.js`.
- This demo does not connect to Gmail/Outlook, send messages, or persist changes to a database. For production, add authenticated mailbox integration, role-based access, audit logs, secure storage, human approval and model monitoring.
