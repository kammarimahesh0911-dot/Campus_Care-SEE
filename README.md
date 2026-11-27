# CampusCare – Centralised Complaint Registry

**Semester End Exam Project (Jury Presentation)**

A simple, frontend-only web application that lets students submit campus complaints and lets staff manage them. Everything runs in the browser – there is **no real server**. Sample data is loaded from `js/data.js` and new complaints are saved in the browser’s `localStorage`.

---

## Project Structure (simple overview)

```
Campus_Care/
├── README.md               ← this file
├── index.html              ← Login page (student)
├── dashboard.html          ← Student home / track cases
├── submit-complaint.html   ← File a new complaint
├── my-complaints.html      ← List of my complaints
├── complaint-detail.html   ← View one complaint (student)
├── notifications.html
├── help.html
├── admin/
│   ├── dashboard.html      ← Staff home
│   ├── inbox.html          ← All open cases
│   ├── case-detail.html    ← Manage one case
│   ├── teams.html
│   ├── analytics.html
│   └── settings.html
├── css/
│   ├── styles.css          ← All visual styles
│   └── animations.css      ← Motion effects
└── js/
    ├── data.js             ← Sample cases, teams, categories (window.CC_DATA)
    ├── translations.js     ← Table of texts: English / Hindi / Kannada / Tamil (data only)
    ├── i18n.js             ← Language engine: translates the WHOLE website
    ├── script.js           ← ALL the logic (one file powers every page)
    └── animations.js       ← Scroll / count-up animations
```

---

## How the JavaScript works (easy explanation for jury)

1. **One script for every page**  
   `script.js` is loaded on every HTML page. At the bottom it calls many small `init…()` functions.  
   Each function first checks “Do the elements I need exist on this page?”  
   If not, it quietly stops. So only the code for the current page actually runs.

2. **Data sources**
   - Sample cases & teams → `js/data.js` → `window.CC_DATA`
   - New student complaints → saved in `localStorage` under the key `campuscare_complaints`

3. **Common case shape**  
   Whether a case comes from sample data or from localStorage, helper functions (`caseFromSample`, `caseFromSaved`) turn it into the same simple object. The rest of the code never cares where the data came from.

4. **Helper functions (Section B)**  
   Small, reusable tools:
   - `find()` / `findAll()` – get elements from the page
   - `readStorage()` / `writeStorage()` – safe localStorage access
   - `escapeHtml()` – prevent XSS when putting user text into HTML
   - `showToast()` – small green/red message
   - `showError()` / `clearError()` – form validation messages
   - date formatting, CSV export, etc.

5. **Student features**
   - Login (demo only – any email/password works, “remember me” saves email)
   - Submit complaint (category, location, priority, description, optional files)
   - My Complaints list + search/filter
   - Dashboard with quick track-by-ID
   - Case detail page with timeline

6. **Staff features**
   - Inbox with search + team filter
   - Case detail (change status, add update, assign)
   - Counts on the sidebar update automatically
   - Simple analytics / teams pages

7. **Extra global features** (injected by JS on every page)
   - Theme toggle (light / dark)
   - Language selector (English, Hindi, Kannada, Tamil) that translates the WHOLE website – see the section below
   - Visit counter
   - Floating FAQ chatbot: a keyword-matching assistant (NOT an AI / no internet needed) that answers common questions in 4 languages

---

## About the sample data dates (good to know for the jury)

`js/data.js` has a fixed demo date (`now = 2024-05-18`). All sample cases and SLA timers are calculated from it,
so the numbers always look consistent. Complaints you submit during the demo use the real current date.

## How the language switcher works (be ready to explain)

The drop-down in the sidebar (top-right on the login page) changes the language of **every page**.

1. The HTML is always written in English. We never duplicate pages per language.
2. `js/translations.js` is a plain table: `[English, Hindi, Kannada, Tamil]`. The English text is the key.
3. `js/i18n.js` walks through all text on the page (plus `placeholder`, `title` and `aria-label`
   attributes) and swaps each English text for its translation. The original English is remembered,
   so switching back always works.
4. A `MutationObserver` (a browser tool that reports page changes) translates text that JavaScript
   adds later: toasts, error messages, new table rows, timeline items, filter counters.
5. Values used by the code (status, category, priority) stay in English internally – the filters
   compare hidden `data-` attributes, so searching and filtering work in every language.
6. Not translated on purpose: person names, case IDs, numbers, e-mail addresses and anything a user typed.
   Month and weekday names come from the browser's own calendar (`Intl`), not from the table.
7. To translate a new sentence, add one row to `translations.js`. Text with no row simply stays English.

> Kannada and Tamil texts should be proof-read by a native speaker before the final presentation.

## How the chatbot works (be ready to explain)

It is a **rule-based FAQ bot**, not an AI model. `sendChat()` in `script.js` lowercases the typed text and checks it
against keyword lists (greeting, thanks, urgent, categories, track, status, submit). The first rule that matches wins,
so the order of the rules matters. Answers come from the `I18N` table in `script.js` (English, Hindi, Kannada, Tamil).
*Future work:* connect a real LLM API through a small backend (never put an API key in front-end code).

## Code comments

Every file now has explanatory comments: `i18n.js` and `translations.js` (language switching), `script.js` (functions + step-by-step notes), `data.js` (what each field means),
all 13 HTML pages (what each section is and which JS function drives it) and `styles.css` (what each group of classes does).

## Key design choices (why it is written this way)

- **No framework** (no React, Vue, etc.) – pure HTML + CSS + vanilla JavaScript so it is easy to explain line-by-line.
- **No backend** – perfect for a demo / exam. Data lives in the browser.
- **Progressive enhancement** – pages still look correct even if JavaScript is slow or blocked.
- **Accessibility** – proper labels, `aria-invalid`, role attributes on toasts and chat.
- **Safe** – all user text is escaped before being put into HTML.

---

## How to run / present

1. Unzip the folder.
2. Open `index.html` in any modern browser (Chrome / Edge / Firefox).
3. Or use a simple local server:  
   `python -m http.server 8000` then visit `http://localhost:8000`

**Demo flow for jury**
1. Login (any email + password) → Student dashboard.
2. Submit a new complaint → get a Case ID.
3. Go to My Complaints → see it appear.
4. Open the case → see the timeline.
5. Click “Staff member?” link or open `admin/dashboard.html`.
6. Open Inbox → find the new case → change status / add an update.
7. Show the floating chatbot and theme/language switcher.

---

## Files you should open while explaining

| File              | What to highlight                                      |
|-------------------|--------------------------------------------------------|
| `js/script.js`    | Top comment + Table of Contents + the init functions  |
| `js/data.js`      | Sample cases and routing rules                        |
| `submit-complaint.html` + related JS | Form validation & saving to localStorage |
| `admin/inbox.html` + related JS     | Filtering and status updates                 |

All important functions already have clear English comments explaining **what** they do and **why**.

---

*Made simple and easy to understand for the semester-end jury presentation.*
