/*
 * ============================================================
 * CampusCare – Simple & Easy-to-Understand Version
 * ============================================================
 *
 * PURPOSE
 *   A complete campus complaint system that runs entirely in the browser.
 *   Students can submit and track complaints.
 *   Staff can view, update status and manage cases.
 *   Perfect for explaining in a viva / jury because everything is plain
 *   HTML + CSS + one JavaScript file with clear comments.
 *
 * BIG PICTURE – How the code is organised
 *   1. Sample data (cases, teams, categories) lives in js/data.js
 *      and is available as window.CC_DATA.
 *   2. When a student submits a new complaint it is stored in the
 *      browser’s localStorage (key = "campuscare_complaints").
 *      There is NO real server / database.
 *   3. This single script.js file is included on EVERY page.
 *      At the very bottom we call many small initXXX() functions.
 *      Each function first asks: “Are the HTML elements I need
 *      present on this page?”  If not, the function does nothing.
 *      That way only the code for the current page actually runs.
 *
 * TABLE OF CONTENTS (search for these section headers)
 *   A. Setup & constants
 *   B. Small helper functions (find elements, storage, dates, errors…)
 *   C. Case helpers (normalise sample data and saved data into one shape)
 *   D. Student pages (login, submit, my-complaints, dashboard, detail…)
 *   E. Staff pages (inbox, case detail, counts, extras)
 *   F. Start everything (the list of init functions that run on load)
 *   G. Global features (theme, language, visit counter, chatbot)
 *
 * HOW TO EXPLAIN THIS FILE TO THE JURY
 *   - Start at the top comment and the Table of Contents.
 *   - Show one helper (e.g. find() or showToast()).
 *   - Show how a page is initialised (e.g. initSubmitComplaint).
 *   - Show how a new complaint is saved (writeStorage).
 *   - Show how staff updates a case (initStaffCaseDetail).
 */
(function () {
  'use strict'; // stricter mode – helps catch common coding mistakes early

  /* =====================================================
   * A. SETUP & CONSTANTS
   * ===================================================== */

  // Sample data comes from js/data.js.
  // If for any reason it is missing, we fall back to empty arrays
  // so the rest of the code does not crash.
  const DATA = window.CC_DATA || {
    cases: [], teams: [], categories: [], route: {}, student: '', admin: '', now: ''
  };

  // Keys we use inside the browser’s localStorage.
  // Keeping them in constants avoids typing mistakes later.
  const STORAGE_COMPLAINTS = 'campuscare_complaints'; // array of complaints the student submitted
  const STORAGE_DRAFT      = 'campuscare_draft';      // unfinished form data (auto-save)
  const STORAGE_READ       = 'campuscare_read';       // which notifications the user has already seen
  const STORAGE_SETTINGS   = 'campuscare_settings';   // notification preference toggles
  const STORAGE_EMAIL      = 'campuscare_email';      // email saved by “Remember me”

  // Simple regular expression that checks if a string looks like an email.
  // It is intentionally basic – good enough for a demo.
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // Lookup tables that map a status / priority name to a CSS class.
  // The CSS then gives each class its own colour (pill).
  const STATUS_CLASS = {
    'Open': 'pill-open',
    'In progress': 'pill-progress',
    'Resolved': 'pill-resolved',
    'Closed': 'pill-closed'
  };
  const PRIORITY_CLASS = {
    Urgent: 'pill-urgent',
    High: 'pill-progress',
    Medium: 'pill-open',
    Low: 'pill-closed'
  };

  /* =====================================================
   * B. SMALL HELPER FUNCTIONS
   * These tiny functions are used on almost every page.
   * Keeping them in one place avoids repeating the same code.
   * ===================================================== */

  // ---- Finding elements on the page ----

  /**
   * find(selector)  → returns the FIRST matching element, or null.
   * Example: find('#loginForm') or find('.btn', someParentElement)
   */
  function find(selector, parent) {
    return (parent || document).querySelector(selector);
  }

  /**
   * findAll(selector) → returns ALL matching elements as a normal array.
   * We convert the NodeList so that .forEach / .map / .filter work easily.
   */
  function findAll(selector, parent) {
    return Array.from((parent || document).querySelectorAll(selector));
  }

  /**
   * Read a query-string value from the current URL.
   * Example: complaint-detail.html?id=CC-2024-0142
   *          → getUrlParam('id') returns "CC-2024-0142"
   */
  function getUrlParam(name) {
    return new URLSearchParams(location.search).get(name);
  }

  // ---- Text helpers ----

  /**
   * Escape special HTML characters so user-typed text is safe
   * to insert into the page. This prevents XSS attacks.
   * Example:  <script>  becomes  &lt;script&gt;
   */
  function escapeHtml(text) {
    const replacements = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };
    return String(text).replace(/[&<>"']/g, function (char) {
      return replacements[char];
    });
  }

  // Pad a number with a leading zero if it is less than 10.
  // 5 → "05",  12 → "12"
  function twoDigits(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  // Turn a Date object into a short readable string: "Mar 05, 2024"
  function formatDate(date) {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric'
    });
  }

  // Turn a Date object into a time string: "09:30 AM"
  function formatTime(date) {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  // Combine the two above: "Mar 05, 2024 at 09:30 AM"
  function formatDateTime(date) {
    return formatDate(date) + ' at ' + formatTime(date);
  }

  // ---- localStorage helpers (browser’s built-in storage) ----

  /**
   * Safely read a value from localStorage.
   * - Converts the stored JSON text back into a real JavaScript value.
   * - If the key does not exist or anything goes wrong, returns the fallback.
   */
  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      // Storage may be blocked (private mode) or the data may be corrupt.
      return fallback;
    }
  }

  /**
   * Safely write a value to localStorage.
   * - Converts the value to JSON text first.
   * - Returns true on success, false if storage is full or blocked.
   */
  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Convenience function: return the array of complaints
   * that the current student has submitted (newest first).
   * Always returns an array (never null).
   */
  function getSavedComplaints() {
    return readStorage(STORAGE_COMPLAINTS, []);
  }

  // ---- Pop-up message (toast) ----

  // Shows a small message at the bottom-right for ~3 seconds. isError = red, else green.
  function showToast(message, isError) {
    const old = find('#cc-toast');
    if (old) { old.remove(); } // only one toast at a time

    const toast = document.createElement('div');
    toast.id = 'cc-toast';
    toast.setAttribute('role', 'status'); // screen readers announce it
    toast.textContent = message;
    toast.style.cssText =
      'position:fixed;right:20px;bottom:20px;z-index:9999;max-width:340px;padding:12px 16px;' +
      'border-radius:8px;font-size:14px;font-weight:600;color:#fff;background:' +
      (isError ? '#b3392b' : '#2f6b4f');
    document.body.appendChild(toast);

    setTimeout(function () { toast.remove(); }, 3200);
  }

  // ---- Form error messages ----

  // Where the red message goes: after the input, or after its wrapper if it has an icon.
  function getErrorAnchor(input) {
    return input.parentNode.classList.contains('input-icon') ? input.parentNode : input;
  }

  // Remove the red border and message from one input.
  function clearError(input) {
    input.style.borderColor = '';
    input.removeAttribute('aria-invalid');
    const next = getErrorAnchor(input).nextElementSibling;
    if (next && next.className === 'cc-error') { next.remove(); }
  }

  // Show a red border + message under one input.
  function showError(input, message) {
    clearError(input); // never show two messages
    input.style.borderColor = '#b3392b';
    input.setAttribute('aria-invalid', 'true');

    const p = document.createElement('p');
    p.className = 'cc-error';
    p.textContent = message;
    p.style.cssText = 'color:#b3392b;font-size:12.5px;margin:6px 0 0;';
    getErrorAnchor(input).after(p);
  }

  // As soon as the user types/changes any of these fields, clear its error.
  function clearErrorWhenTyping(fields) {
    fields.forEach(function (field) {
      ['input', 'change'].forEach(function (eventName) {
        field.addEventListener(eventName, function () { clearError(field); });
      });
    });
  }

  // ---- Timeline lists ----

  // Add one entry (<li>) to a timeline list: title, timestamp and optional text.
  // isPending = true gives it the highlighted "current step" style.
  function addTimelineItem(list, title, timestamp, text, isPending) {
    const li = document.createElement('li');
    if (isPending) { li.className = 'pending'; }
    li.innerHTML =
      '<b>' + escapeHtml(title) + '</b>' +
      '<span class="ts">' + escapeHtml(timestamp) + '</span>' +
      (text ? '<p>' + escapeHtml(text) + '</p>' : '');
    list.appendChild(li);
  }

  // ---- CSV export / file download ----

  // rows = [[a,b],[c,d]] -> CSV text. Every cell is quoted, quotes are doubled, spaces tidied.
  function toCsv(rows) {
    return rows.map(function (row) {
      return row.map(function (value) {
        const clean = String(value).replace(/\s+/g, ' ').trim().replace(/"/g, '""');
        return '"' + clean + '"';
      }).join(',');
    }).join('\r\n');
  }

  // Read an HTML <table> into an array of rows (each row = array of cell texts).
  function tableToRows(table) {
    return findAll('tr', table).map(function (tr) {
      return findAll('th,td', tr).map(function (cell) { return cell.textContent; });
    });
  }

  // Make the browser download `text` as a file called `filename`.
  function downloadTextFile(filename, text) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  // Replace the page with a friendly "Case not found" card.
  function showCaseNotFound(id, backHref, backLabel) {
    find('main').innerHTML =
      '<div class="card card-pad" style="max-width:520px;"><h2>Case not found</h2><p>' +
      (id ? 'We could not find a case with ID ' + escapeHtml(id) + '.' : 'No case ID was given.') +
      '</p><a class="btn btn-gold" href="' + backHref + '">' + backLabel + '</a></div>';
  }

  /* =====================================================
   * C. CASE HELPERS
   * Cases can come from two different places:
   *   1. The sample data in data.js
   *   2. Complaints the student just submitted (localStorage)
   *
   * These helper functions convert both into ONE common shape
   * so the rest of the application does not need to know the origin.
   * ===================================================== */

  /**
   * Convert a sample-data case into the common shape used everywhere.
   * Main job: turn the date strings into real Date objects.
   */
  function caseFromSample(sample) {
    return Object.assign({}, sample, {
      createdAt: new Date(sample.created),
      incidentAt: new Date(sample.incident || sample.created),
      closedAt: sample.closed ? new Date(sample.closed) : null
    });
  }

  /**
   * Convert a complaint that was saved in localStorage into the common shape.
   * New complaints always start with status = "Open" and have no assignee yet.
   */
  function caseFromSaved(saved) {
    const created = new Date(saved.createdAt);
    return {
      id: saved.id,
      title: saved.title,
      category: saved.category,
      location: saved.location,
      priority: saved.priority,
      status: 'Open',
      by: DATA.student,
      team: saved.team,
      assignee: null,
      desc: saved.description,
      files: (saved.files || []).map(function (name) {
        return { name: name, size: '' };
      }),
      updates: [],
      activity: [],
      related: [],
      sla: null,
      createdAt: created,
      incidentAt: created,
      closedAt: null
    };
  }

  /**
   * Look up any case by its ID.
   * Search order: sample data first, then the student’s saved complaints.
   * Returns the normalised case object, or null if nothing was found.
   */
  function findCase(id) {
    const wanted = (id || '').toUpperCase();

    // 1. Try sample data
    const sample = DATA.cases.filter(function (c) {
      return c.id === wanted;
    })[0];
    if (sample) {
      return caseFromSample(sample);
    }

    // 2. Try localStorage
    const saved = getSavedComplaints().filter(function (c) {
      return c.id.toUpperCase() === wanted;
    })[0];
    return saved ? caseFromSaved(saved) : null;
  }

  /**
   * Calculate the next free case number.
   * Case IDs look like "CC-2024-0142".
   * We look at the last 4 digits of every existing ID, find the highest, and add 1.
   */
  function nextCaseNumber() {
    let biggest = 0;
    DATA.cases.concat(getSavedComplaints()).forEach(function (c) {
      const number = parseInt(String(c.id).slice(-4), 10);
      if (number > biggest) {
        biggest = number;
      }
    });
    return biggest + 1;
  }

  /**
   * Find a team object by its exact name.
   * Returns the team, or undefined if not found.
   */
  function findTeam(name) {
    return DATA.teams.filter(function (t) {
      return t.name === name;
    })[0];
  }

  /* =====================================================
   * D. STUDENT PAGES
   * ===================================================== */

  /* ---------- Login page ---------- */
  function initLogin() {
    const form = find('#loginForm');
    if (!form) { return; } // not the login page

    // Grab the form fields from the page. find() is our short helper for document.querySelector().
    const emailInput = find('#email');
    const passwordInput = find('#password');
    const rememberBox = find('.checkbox-row input');

    // noValidate switches OFF the browser's own pop-up errors so our custom red messages are shown instead
    form.noValidate = true; // we show our own error messages instead of the browser's
    clearErrorWhenTyping([emailInput, passwordInput]);

    // If the user ticked "remember me" last time, pre-fill the email.
    try {
      const savedEmail = localStorage.getItem(STORAGE_EMAIL);
      if (savedEmail) {
        emailInput.value = savedEmail;
        rememberBox.checked = true;
      }
    } catch (error) { /* storage blocked - ignore */ }

    form.addEventListener('submit', function (event) {
      // VALIDATION STEPS on Sign in: 1) email not empty 2) email looks valid 3) password not empty.
      // This is a DEMO login: any valid-looking email + any password is accepted (no real server to check).
      event.preventDefault(); // stop the normal page reload
      const email = emailInput.value.trim();
      let firstBadField = null; // so we can focus the first problem

      if (!email) {
        showError(emailInput, 'Please enter your email address.');
        firstBadField = emailInput;
      } else if (!EMAIL_PATTERN.test(email)) {
        showError(emailInput, 'Please enter a valid email address.');
        firstBadField = emailInput;
      }
      if (!passwordInput.value) {
        showError(passwordInput, 'Please enter your password.');
        firstBadField = firstBadField || passwordInput;
      }
      if (firstBadField) { firstBadField.focus(); return; }

      // Remember (or forget) the email, then go to the dashboard.
      try {
        if (rememberBox.checked) { localStorage.setItem(STORAGE_EMAIL, email); }
        else { localStorage.removeItem(STORAGE_EMAIL); }
      } catch (error) { /* ignore */ }
      // All checks passed -> go to the student dashboard page.
      location.href = 'dashboard.html';
    });

    find('#signinHelp').addEventListener('click', function () {
      showToast('To reset your password, email support@campuscare.edu from your university address.');
    });
  }

  /* ---------- Submit a complaint ---------- */
  function initSubmitComplaint() {
    const form = find('#complaintForm');
    if (!form) { return; }

    const titleInput    = find('#ctitle');
    const categoryInput = find('#ccat');
    const locationInput = find('#cloc');
    const dateInput     = find('#cdate');
    const timeInput     = find('#ctime');
    const descInput     = find('#cdesc');
    // Collect every input on the complaint form so we can read their values later.
    const priorityRadios = findAll('input[name="priority"]'); // [0] = normal, [1] = urgent
    const now = new Date();
    // attachedFileNames: only the NAMES of chosen files are stored (files themselves are not uploaded anywhere - no server).
    let attachedFileNames = []; // names of valid files the user picked

    form.noValidate = true;
    clearErrorWhenTyping([titleInput, categoryInput, locationInput, dateInput, timeInput, descInput]);

    // Setting the 'max' of the date input stops the calendar from letting the user pick a future date.
    // Don't allow picking a date after today (format: YYYY-MM-DD).
    dateInput.max = now.getFullYear() + '-' + twoDigits(now.getMonth() + 1) + '-' + twoDigits(now.getDate());

    // --- Character counter under the description box ---
    // updateCounter() shows live text like '25 / 1000 characters' under the description box.
    const counter = findAll('.hint span', form).pop(); // last ".hint span" on the form
    function updateCounter() {
      counter.textContent = descInput.value.length + ' / 1000 characters';
    }
    descInput.addEventListener('input', updateCounter);

    // --- Highlight the chosen priority card ---
    function highlightPickedPriority() {
      priorityRadios.forEach(function (radio) {
        radio.closest('.radio-card').classList.toggle('picked', radio.checked);
      });
    }
    priorityRadios.forEach(function (radio) { radio.addEventListener('change', highlightPickedPriority); });

    // --- File upload: clicking the box opens a hidden file picker ---
    const uploadBox = find('.upload-box');
    if (uploadBox) {
      // The page only shows a dotted 'upload box'. We create a HIDDEN real file input and open it when the box is clicked.
      const filePicker = document.createElement('input');
      filePicker.type = 'file';
      filePicker.multiple = true;
      filePicker.hidden = true;
      filePicker.accept = '.png,.jpg,.jpeg,.pdf';

      const fileNote = document.createElement('p'); // shows the chosen file names
      fileNote.className = 'small muted';
      uploadBox.after(filePicker);
      uploadBox.after(fileNote);

      uploadBox.style.cursor = 'pointer';
      uploadBox.addEventListener('click', function () { filePicker.click(); });

      filePicker.addEventListener('change', function () {
        attachedFileNames = [];
        Array.from(filePicker.files).forEach(function (file) {
          // File checks: allowed type (png/jpg/jpeg/pdf) and size (max 10 MB). Bad files are skipped with a red toast.
          if (!/\.(png|jpe?g|pdf)$/i.test(file.name)) {
            showToast('"' + file.name + '" is not allowed. Use PNG, JPG or PDF.', true);
          } else if (file.size > 10 * 1024 * 1024) { // 10 MB limit
            showToast('"' + file.name + '" is larger than 10 MB.', true);
          } else {
            attachedFileNames.push(file.name);
          }
        });
        fileNote.textContent = attachedFileNames.join(', ');
      });
    }

    // --- Restore a saved draft (if any) ---
    // DRAFT FEATURE: if the student pressed 'Save draft' earlier, load those values back into the form.
    const draft = readStorage(STORAGE_DRAFT, null);
    if (draft) {
      titleInput.value = draft.title || '';
      categoryInput.value = draft.category || '';
      locationInput.value = draft.location || '';
      dateInput.value = draft.date || '';
      timeInput.value = draft.time || '';
      descInput.value = draft.desc || '';
      priorityRadios[draft.urgent ? 1 : 0].checked = true;
      showToast('Your saved draft was restored.');
    }
    updateCounter();
    highlightPickedPriority();

    // --- "Save draft" button ---
    find('#saveDraft').addEventListener('click', function () {
      const formIsEmpty = !titleInput.value.trim() && !descInput.value.trim() &&
                          !categoryInput.value && !locationInput.value;
      if (formIsEmpty) { showToast('Nothing to save yet.', true); return; }

      // Save every field into localStorage under one key so it survives closing the browser.
      const saved = writeStorage(STORAGE_DRAFT, {
        title: titleInput.value,
        category: categoryInput.value,
        location: locationInput.value,
        date: dateInput.value,
        time: timeInput.value,
        desc: descInput.value,
        urgent: priorityRadios[1].checked
      });
      if (saved) { showToast('Draft saved on this device.'); }
      else { showToast('Could not save the draft in this browser.', true); }
    });

    // --- Submit the form ---
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      let firstBadField = null;
      function fail(input, message) {
        showError(input, message);
        firstBadField = firstBadField || input;
      }

      // Each fail() call marks one field red. We remember the FIRST bad field so we can move the cursor there.
      // Validation rules
      if (titleInput.value.trim().length < 5) { fail(titleInput, 'Please enter a title of at least 5 characters.'); }
      if (!categoryInput.value) { fail(categoryInput, 'Please choose a category.'); }
      if (!locationInput.value) { fail(locationInput, 'Please select a location.'); }

      const currentTime = twoDigits(now.getHours()) + ':' + twoDigits(now.getMinutes());
      if (dateInput.value > dateInput.max) {
        fail(dateInput, 'The incident date cannot be in the future.');
      } else if (dateInput.value === dateInput.max && timeInput.value > currentTime) {
        fail(timeInput, 'The incident time cannot be in the future.');
      }
      if (descInput.value.trim().length < 10) { fail(descInput, 'Please describe the problem in at least 10 characters.'); }

      if (firstBadField) {
        firstBadField.focus();
        showToast('Please fix the highlighted fields.', true);
        return;
      }

      // Build the new complaint, e.g. id "CC-2024-0143"
      // CREATE THE COMPLAINT: build a new Case ID (CC-year-number) and an object with all the form data.
      const id = 'CC-' + now.getFullYear() + '-' + String(nextCaseNumber()).padStart(4, '0');
      const complaints = getSavedComplaints();
      complaints.unshift({ // unshift = add to the START so newest is first
        id: id,
        title: titleInput.value.trim(),
        category: categoryInput.value,
        location: locationInput.value,
        description: descInput.value.trim(),
        files: attachedFileNames,
        priority: priorityRadios[1].checked ? 'Urgent' : 'Medium',
        // AUTO-ROUTING: DATA.route (in data.js) maps each category to a team, e.g. 'IT & Network' -> 'IT Services'.
        team: DATA.route[categoryInput.value] || 'Student Affairs', // auto-route by category
        createdAt: now.toISOString()
      });

      // Save the full list back to localStorage. If the browser blocks storage, tell the user instead of failing silently.
      if (!writeStorage(STORAGE_COMPLAINTS, complaints)) {
        showToast('Could not save your complaint in this browser.', true);
        return;
      }
      try { localStorage.removeItem(STORAGE_DRAFT); } catch (error) { }
      // Go to My Complaints and pass the new ID in the URL (?submitted=...) so that page can show a success message.
      location.href = 'my-complaints.html?submitted=' + encodeURIComponent(id);
    });
  }

  /* ---------- Student: "My complaints" ---------- */

  // HTML for one row in the student's list. `wide` = the bigger layout used on the list page.
  function buildStudentRow(complaint, wide) {
    const date = formatDate(new Date(complaint.createdAt));
    const pill = '<span class="pill pill-open">Open</span>';
    return '<a class="row-item" href="complaint-detail.html?id=' + encodeURIComponent(complaint.id) + '"' +
      (wide ? ' style="padding:15px 18px;"' : '') + '>' +
      '<div class="rid">' + escapeHtml(complaint.id) + '</div>' +
      '<div class="rtitle">' + escapeHtml(complaint.title) +
        '<div class="rmeta">' + escapeHtml(wide ? complaint.location : complaint.category) + '</div></div>' +
      (wide
        ? '<div class="rcat">' + escapeHtml(complaint.category) + '</div><div class="rdate">' + date + '</div>' + pill
        : pill + '<div class="rdate">' + date + '</div>') +
      '</a>';
  }

  function initMyComplaints() {
    const list = find('#complaintList');
    if (!list) { return; }

    const savedComplaints = getSavedComplaints();
    const searchBox = find('#searchBox');
    const categoryFilter = find('#catFilter');
    // The 'footerText' line at the bottom says e.g. 'Showing 5 of 8 complaints' and is updated by the filters.
    const footerText = find('.topline p.small.muted');

    // Show the student's own new complaints above the sample ones.
    if (savedComplaints.length) {
      list.insertAdjacentHTML('afterbegin',
        savedComplaints.map(function (c) { return buildStudentRow(c, true); }).join(''));
    }
    // Show a green success toast when we arrive here right after submitting (URL contains ?submitted=ID).
    if (getUrlParam('submitted')) {
      showToast('Complaint ' + getUrlParam('submitted') + ' submitted successfully.');
    }

    // Tabs look like "All · 5". Split the label and count, and add our new complaints to
    // the "All" and "Open" counts.
    const tabs = findAll('.tabs .tab');
    tabs.forEach(function (tab) {
      // Regular expression: splits a tab label such as 'In progress · 4' into label='In progress' and count=4.
      const match = /^(.*) \u00B7 (\d+)$/.exec(tab.textContent);
      if (!match) { return; }
      const label = match[1], count = Number(match[2]);
      tab.dataset.label = label; // remember the plain label for filtering later
      if (label === 'All' || label === 'Open') {
        tab.textContent = label + ' \u00B7 ' + (count + savedComplaints.length);
      }
      tab.addEventListener('click', function () {
        tabs.forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        applyFilters();
      });
    });

    // LANGUAGE NOTE: the visible texts of a row may be translated later, but the filters must keep
    // comparing ENGLISH values. So we copy the English category and status into data-attributes NOW,
    // while the page is still in English (see js/i18n.js).
    findAll('.row-item', list).forEach(function (row) {
      row.dataset.category = find('.rcat', row).textContent;
      row.dataset.status = find('.pill', row).textContent;
    });

    // "No results" message (hidden until needed)
    const emptyMessage = document.createElement('div');
    emptyMessage.className = 'small muted';
    emptyMessage.textContent = 'No complaints match your search or filters.';
    emptyMessage.style.cssText = 'padding:28px 18px;text-align:center;display:none;';
    list.appendChild(emptyMessage);

    // Show/hide rows depending on search text, category and status tab.
    function applyFilters() {
      const text = searchBox.value.trim().toLowerCase();
      const category = categoryFilter.value;
      const status = find('.tabs .tab.active').dataset.label;
      const rows = findAll('.row-item', list);
      let shown = 0;

      rows.forEach(function (row) {
        // A row is visible only if it passes ALL three tests: search text, category drop-down and status tab.
        // indexOf(text) > -1 means 'the typed text appears somewhere inside the row'.
        const matchesText = !text || row.textContent.toLowerCase().indexOf(text) > -1;
        const matchesCategory = category === 'all' || row.dataset.category === category;
        const matchesStatus = status === 'All' || row.dataset.status === status;
        const visible = matchesText && matchesCategory && matchesStatus;
        row.style.display = visible ? '' : 'none';
        if (visible) { shown++; }
      });

      emptyMessage.style.display = shown ? 'none' : 'block';
      footerText.textContent = shown === rows.length
        ? 'Showing all ' + rows.length + ' complaints'
        : 'Showing ' + shown + ' of ' + rows.length + ' complaints';
    }

    searchBox.addEventListener('input', applyFilters);
    categoryFilter.addEventListener('change', applyFilters);
    applyFilters();
  }

  /* ---------- Student: dashboard ---------- */
  function initStudentDashboard() {
    const form = find('#trackForm');
    if (!form) { return; }

    const trackInput = find('#trackId');
    const statNumbers = findAll('.stat-row .num');
    const savedComplaints = getSavedComplaints();

    // Greeting based on the hour of the day.
    const hour = new Date().getHours();
    // Time-based greeting: before 12 = morning, before 17 (5 PM) = afternoon, otherwise evening.
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    find('main h1').textContent = greeting + ', Aisha';

    // Add the newest saved complaints (max 3) to the "recent" list and bump the counters.
    if (savedComplaints.length) {
      const rows = find('.rows');
      rows.insertAdjacentHTML('afterbegin',
        savedComplaints.slice(0, 3).map(function (c) { return buildStudentRow(c, false); }).join(''));
      findAll('.row-item', rows).slice(3).forEach(function (row) { row.remove(); }); // keep only 3
      statNumbers[0].textContent = Number(statNumbers[0].textContent) + savedComplaints.length;
      statNumbers[1].textContent = Number(statNumbers[1].textContent) + savedComplaints.length;
      find('.section-head .link').textContent = 'View all ' + statNumbers[0].textContent;
    }

    // All case IDs this student is allowed to track.
    // knownIds = the list of Case IDs this student may track (sample cases they own + any they submitted in this browser).
    const knownIds = DATA.cases
      .filter(function (c) { return c.by === DATA.student; })
      .map(function (c) { return c.id; })
      .concat(savedComplaints.map(function (c) { return c.id.toUpperCase(); }));

    form.noValidate = true;
    clearErrorWhenTyping([trackInput]);

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      const id = trackInput.value.trim().toUpperCase();

      let message = '';
      if (!id) { message = 'Please enter a Case ID.'; }
      // Format check with a regex: 'CC-' + 4 digits + '-' + 4 digits, e.g. CC-2024-0142.
      else if (!/^CC-\d{4}-\d{4}$/.test(id)) { message = 'Use the format CC-2024-0142.'; }
      else if (knownIds.indexOf(id) < 0) { message = 'We could not find a complaint with that Case ID.'; }

      if (message) { showError(trackInput, message); trackInput.focus(); return; }
      location.href = 'complaint-detail.html?id=' + encodeURIComponent(id);
    });
  }

  /* ---------- Student: complaint detail ---------- */

  // HTML for one circle in the progress stepper. state = 'done' | 'now' | 'todo'
  function buildStep(label, date, state) {
    const background = state === 'done' ? 'var(--forest)' : state === 'now' ? 'var(--amber)' : '#cfcabc';
    let icon = '';
    if (state === 'done') {        // tick mark
      icon = '<svg viewBox="0 0 20 20" fill="none" width="14" height="14"><path d="M4 10.5l4 4 8-9" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    } else if (state === 'now') {  // white dot
      icon = '<svg viewBox="0 0 20 20" width="10" height="10"><circle cx="5" cy="5" r="5" fill="#fff"/></svg>';
    }
    return '<div style="flex:1; text-align:center;">' +
      '<div style="width:30px; height:30px; border-radius:50%; background:' + background +
      '; display:flex; align-items:center; justify-content:center; margin:0 auto 6px;">' + icon + '</div>' +
      '<b class="small">' + label + '</b><div class="small muted">' + date + '</div></div>';
  }

  // HTML for the line between two steps (percent = how filled it is).
  function buildProgressBar(percent) {
    return '<div class="bar" style="flex:1; margin:0 -6px 20px;"><span style="width:' + percent + '%;"></span></div>';
  }

  function initStudentCaseDetail() {
    if (!find('#stepper')) { return; }

    const id = getUrlParam('id');
    const c = findCase(id);
    // Students may only open their own cases.
    // SECURITY RULE (demo level): a student can open only THEIR OWN cases, otherwise show a 'not found' message.
    if (!c || c.by !== DATA.student) {
      showCaseNotFound(id, 'my-complaints.html', 'Back to my complaints');
      return;
    }

    const isFinished = c.status === 'Resolved' || c.status === 'Closed';
    const isInProgress = c.status === 'In progress';
    const submittedDate = formatDate(c.createdAt);
    const team = findTeam(c.team);

    // Fill the page with this case's info.
    document.title = c.id + ' \u00B7 CampusCare';
    find('#crumbId').textContent = c.id;
    find('#caseTitle').textContent = c.title;
    find('#caseId').textContent = c.id;
    find('#casePill').textContent = c.status;
    find('#casePill').className = 'pill ' + STATUS_CLASS[c.status];
    find('#kvCat').textContent = c.category;
    find('#kvLoc').textContent = c.location;
    find('#kvDate').textContent = submittedDate;
    find('#kvDesc').textContent = c.desc;

    // The stepper has 3 circles. Each circle is 'done' (green tick), 'now' (amber dot) or 'todo' (grey) depending on the case status.
    // Stepper: Submitted -> Assigned -> In progress / Resolved
    const assignedState = c.assignee ? 'done' : 'now';
    const lastStepState = isFinished ? 'done' : isInProgress ? 'now' : 'todo';
    const lastStepDate = isFinished ? formatDate(c.closedAt) : isInProgress ? submittedDate : '\u2014';
    find('#stepper').innerHTML =
      buildStep('Submitted', submittedDate, 'done') +
      buildProgressBar(c.assignee ? 100 : 0) +
      buildStep('Assigned', c.assignee ? submittedDate : '\u2014', assignedState) +
      buildProgressBar(isFinished || isInProgress ? 100 : 0) +
      buildStep(isFinished ? c.status : 'In progress', lastStepDate, lastStepState);

    // The 'Updates' list: each item is one message from staff. The newest open one is highlighted.
    // Updates list
    const updateList = find('#updateList');
    const updates = c.updates || [];
    if (!updates.length) {
      addTimelineItem(updateList, 'Complaint submitted', submittedDate,
        'We received your complaint. A team will review it shortly.', true);
    }
    updates.forEach(function (update, index) {
      const when = new Date(update.ts);
      const isLatestOpen = index === updates.length - 1 && !isFinished;
      addTimelineItem(updateList, update.who, formatDate(when) + ' \u00B7 ' + formatTime(when), update.text, isLatestOpen);
    });

    // Assigned team box
    find('#teamBox').innerHTML = (c.assignee && team)
      ? '<b class="small" style="display:block;">' + escapeHtml(team.name) + '</b>' +
        '<span class="small muted">' + escapeHtml(team.sub) + ' \u00B7 ' + escapeHtml(c.assignee) + '</span><br>' +
        '<span class="small muted">' + escapeHtml(team.email) + '</span><br>' +
        '<span class="pill pill-resolved" style="margin-top:6px;">Available \u00B7 Mon\u2013Fri, 9 AM\u20135 PM</span>'
      : '<span class="small muted">Not assigned yet \u2014 we are reviewing your complaint.</span>';

    // Attachments
    find('#attachBox').innerHTML = (c.files || []).map(function (file) {
      return '<div class="attachment">' + escapeHtml(file.name) +
        (file.size ? ' <span class="small muted">' + escapeHtml(file.size) + '</span>' : '') + '</div>';
    }).join('') || '<p class="small muted">No attachments.</p>';

    // Reply box: validates that something was typed, then adds it to the list on screen (NOT saved anywhere - demo only).
    // Reply box (the reply is only shown on screen, not stored)
    const replyInput = find('#replyInput');
    function sendReply() {
      clearError(replyInput);
      if (!replyInput.value.trim()) {
        showError(replyInput, 'Please type a reply first.');
        replyInput.focus();
        return;
      }
      const now = new Date();
      addTimelineItem(updateList, 'You (Student)', formatDate(now) + ' \u00B7 ' + formatTime(now), replyInput.value.trim(), false);
      replyInput.value = '';
      showToast('Reply sent.');
    }
    find('button', replyInput.parentNode).addEventListener('click', sendReply);
    replyInput.addEventListener('input', function () { clearError(replyInput); });
    replyInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); sendReply(); }
    });

    // "Download receipt" button -> a small .txt file
    find('.topline-actions button').addEventListener('click', function () {
      const lines = [
        'CAMPUSCARE - COMPLAINT RECEIPT', '',
        'Case ID  : ' + c.id,
        'Title    : ' + c.title,
        'Status   : ' + c.status,
        'Category : ' + c.category,
        'Location : ' + c.location,
        'Submitted: ' + submittedDate
      ];
      downloadTextFile('receipt-' + c.id + '.txt', lines.join('\r\n'));
      showToast('Receipt downloaded.');
    });
  }

  /* ---------- Student: notifications, help and settings pages ---------- */
  function initNotificationsHelpSettings() {
    // Notifications: remove the red badge from the menu if already read.
    // Notifications: 'read' state is a single true/false value in localStorage.
    const alreadyRead = readStorage(STORAGE_READ, false) === true;
    if (alreadyRead) {
      findAll('.nav a[href="notifications.html"] .badge-count').forEach(function (badge) { badge.remove(); });
    }

    const markReadButton = find('#markRead');
    if (markReadButton) {
      const noteRows = findAll('.note-row');

      function paintNotifications() {
        const isRead = readStorage(STORAGE_READ, false) === true;
        noteRows.forEach(function (row) { row.classList.toggle('unread', !isRead); });
        find('#noteSub').textContent = isRead ? 'You are all caught up.' : 'You have ' + noteRows.length + ' unread updates.';
      }

      markReadButton.addEventListener('click', function () {
        writeStorage(STORAGE_READ, true);
        paintNotifications();
        findAll('.nav .badge-count').forEach(function (badge) { badge.remove(); });
        showToast('All notifications marked as read.');
      });
      paintNotifications();
    }

    // Help page contact form: needs at least 5 characters, then pretends to send (no real email is sent).
    // Help page: contact form
    const contactForm = find('#contactForm');
    if (contactForm) {
      const messageInput = find('#helpMsg');
      contactForm.noValidate = true;
      clearErrorWhenTyping([messageInput]);
      contactForm.addEventListener('submit', function (event) {
        event.preventDefault();
        if (messageInput.value.trim().length < 5) {
          showError(messageInput, 'Please write at least a few words.');
          messageInput.focus();
          return;
        }
        messageInput.value = '';
        showToast('Message sent. Support will reply by email.');
      });
    }

    // Settings page: two checkboxes saved in localStorage
    const settingsForm = find('#settingsForm');
    if (settingsForm) {
      const settings = readStorage(STORAGE_SETTINGS, { urgent: true, daily: false });
      find('#set-urgent').checked = !!settings.urgent;
      find('#set-daily').checked = !!settings.daily;
      settingsForm.addEventListener('submit', function (event) {
        event.preventDefault();
        writeStorage(STORAGE_SETTINGS, { urgent: find('#set-urgent').checked, daily: find('#set-daily').checked });
        showToast('Settings saved.');
      });
    }
  }

  /* =====================================================
   * E. STAFF (ADMIN) PAGES
   * ===================================================== */

  /* ---------- Staff: keep counters in sync with complaints saved in this browser ---------- */
  function syncStaffCounts() {
    const savedComplaints = getSavedComplaints();
    const isStaffPage = location.pathname.indexOf('/admin/') > -1;
    if (!savedComplaints.length || !isStaffPage) { return; }

    const total = savedComplaints.length;
    // Counters in the admin pages should include complaints that students submitted in this same browser.
    const urgentCount = savedComplaints.filter(function (c) { return c.priority === 'Urgent'; }).length;

    function addToNumber(element, amount) {
      element.textContent = Number(element.textContent) + amount;
    }

    // Red badge on the "Inbox" menu link
    findAll('.nav a[href="inbox.html"] .badge-count').forEach(function (badge) { addToNumber(badge, total); });

    // Stat cards: new complaints are active + unassigned; urgent ones also add to Urgent.
    findAll('.stat').forEach(function (stat) {
      const label = find('.label', stat).textContent.trim();
      const number = find('.num', stat);
      if (label === 'Active' || label === 'Unassigned') { addToNumber(number, total); }
      else if (label === 'Urgent') { addToNumber(number, urgentCount); }
    });
  }

  /* ---------- Staff: inbox table ---------- */
  function initInbox() {
    const table = find('#complaintTable');
    if (!table) { return; }

    const tbody = find('tbody', table);

    // Every complaint a student submitted becomes a new table row. escapeHtml() is used on all user text to block XSS (HTML injection).
    // Add each saved complaint as a new table row at the top.
    getSavedComplaints().forEach(function (c) {
      const created = new Date(c.createdAt);
      tbody.insertAdjacentHTML('afterbegin',
        '<tr data-team="' + escapeHtml(c.team) + '">' +
          '<td><input type="checkbox" aria-label="Select ' + escapeHtml(c.id) + '"></td>' +
          '<td class="case-link"><a href="case-detail.html?id=' + escapeHtml(c.id) + '">' + escapeHtml(c.id) + '</a></td>' +
          '<td>' + escapeHtml(c.title) + '</td>' +
          '<td>' + escapeHtml(c.category) + '</td>' +
          '<td><span class="pill ' + PRIORITY_CLASS[c.priority] + '">' + c.priority + '</span></td>' +
          '<td>' + formatDate(created) + '</td>' +
          '<td><span class="avatar" title="Unassigned" style="width:26px; height:26px; font-size:11px; background:var(--gray);">\u2014</span></td>' +
          '<td>\u2014</td>' +
          '<td><span class="pill pill-open">Open</span></td>' +
        '</tr>');
    });

    // LANGUAGE NOTE: copy the English category / priority / status of every row into data-attributes
    // now (page is still English). The filters below compare these, not the visible (maybe translated) text.
    // data-search keeps the whole English row text so searching in English still works in other languages.
    findAll('tbody tr', table).forEach(function (row) {
      row.dataset.category = row.children[3].textContent;
      row.dataset.priority = row.children[4].textContent.trim();
      row.dataset.status = row.children[8].textContent.trim();
      row.dataset.search = row.textContent.toLowerCase();
    });

    const searchBox = find('#searchBox');
    const statusFilter = find('#statusFilter');
    const categoryFilter = find('#catFilter');
    const teamFilter = find('#teamFilter');
    const priorityFilter = find('#prioFilter');

    // Filters can be pre-set from the URL, e.g. inbox.html?team=Facilities&priority=Urgent
    if (getUrlParam('team')) { teamFilter.value = getUrlParam('team'); }
    if (getUrlParam('priority')) { priorityFilter.value = getUrlParam('priority'); }
    // 'Assigned to me' link in the sidebar opens inbox.html?view=mine - we show only rows assigned to the admin.
    const onlyAssignedToMe = getUrlParam('view') === 'mine';

    const headingCount = find('.card .topline b.small');
    const footerText = find('.topline p.small.muted');
    const totalCount = parseInt(headingCount.textContent, 10) + getSavedComplaints().length;

    // Show/hide rows based on all filters at once. A row must pass EVERY filter.
    function applyFilters() {
      const text = searchBox.value.trim().toLowerCase();
      let shown = 0;

      findAll('tbody tr', table).forEach(function (row) {
        // Search matches the English row text OR the text currently shown (e.g. Hindi).
        // Category / status / priority come from the English data-attributes saved above.
        const matchesText = !text || (row.dataset.search + ' ' + row.textContent.toLowerCase()).indexOf(text) > -1;
        const matchesCategory = categoryFilter.value === 'all' || row.dataset.category === categoryFilter.value;
        const matchesStatus = statusFilter.value === 'all' || row.dataset.status === statusFilter.value;
        const matchesPriority = priorityFilter.value === 'all' || row.dataset.priority === priorityFilter.value;
        const matchesTeam = teamFilter.value === 'all' || row.dataset.team === teamFilter.value;
        const matchesMine = !onlyAssignedToMe || find('.avatar[title="' + DATA.admin + '"]', row);

        const visible = matchesText && matchesCategory && matchesStatus && matchesPriority && matchesTeam && matchesMine;
        row.style.display = visible ? '' : 'none';
        if (visible) { shown++; }
      });

      const isFiltering = text || categoryFilter.value !== 'all' || statusFilter.value !== 'all' ||
        priorityFilter.value !== 'all' || teamFilter.value !== 'all' || onlyAssignedToMe;

      headingCount.textContent = isFiltering
        ? shown + (onlyAssignedToMe ? ' assigned to you' : ' matching complaints')
        : totalCount + ' active complaints';
      footerText.textContent = isFiltering
        ? 'Showing ' + shown + ' matching complaints'
        : 'Showing 1 to ' + findAll('tbody tr', table).length + ' of ' + totalCount + ' complaints';
    }

    searchBox.addEventListener('input', applyFilters);
    [statusFilter, categoryFilter, teamFilter, priorityFilter].forEach(function (select) {
      select.addEventListener('change', applyFilters);
    });

    // "Select all" checkbox only ticks the rows that are currently visible.
    find('#selectAll').addEventListener('change', function (event) {
      findAll('tbody tr', table).forEach(function (row) {
        if (row.style.display !== 'none') { find('input', row).checked = event.target.checked; }
      });
    });

    applyFilters();
  }

  /* ---------- Staff: case detail ---------- */

  // Fill the "Assignee" dropdown with: Unassigned, the team's members, and the admin.
  function fillAssigneeDropdown(teamName, selectedName) {
    const team = findTeam(teamName);
    // Dropdown options = 'Unassigned' + members of the chosen team + the admin.
    const names = ['Unassigned'].concat(team ? team.members : [], [DATA.admin]);
    find('#caseAssignee').innerHTML = names.map(function (name) {
      return '<option' + (name === selectedName ? ' selected' : '') + '>' + escapeHtml(name) + '</option>';
    }).join('');
  }

  function initStaffCaseDetail() {
    if (!find('#caseSub')) { return; }

    const id = getUrlParam('id');
    const c = findCase(id);
    // The case ID comes from the URL (case-detail.html?id=CC-2024-0187). findCase() looks it up in sample data AND localStorage.
    if (!c) { showCaseNotFound(id, 'inbox.html', 'Back to inbox'); return; }

    const priorityPill = find('h1 .pill');
    const timeline = find('.timeline');

    // --- Fill in the header and details ---
    document.title = c.id + ' \u00B7 CampusCare';
    find('#crumbId').textContent = c.id;
    find('h1').firstChild.textContent = c.title + ' '; // first child = the title text node
    priorityPill.textContent = c.priority;
    priorityPill.className = 'pill ' + PRIORITY_CLASS[c.priority];
    find('#caseSub').textContent = c.id + ' \u00B7 Submitted on ' + formatDateTime(c.createdAt);

    // Each ".kv" block is a "label + value" pair; match them by the label text.
    findAll('.kv').forEach(function (kv) {
      const label = find('span', kv).textContent;
      const valueElement = find('b', kv);
      if (label === 'Reported by') {
        valueElement.lastChild.textContent = c.by;
        // Avatar shows initials, e.g. "Aisha Khan" -> "AK"
        find('.avatar', valueElement).textContent =
          c.by.split(' ').map(function (word) { return word[0]; }).join('').slice(0, 2).toUpperCase();
      }
      if (label === 'Category') { valueElement.textContent = c.category; }
      if (label === 'Location') { valueElement.textContent = c.location; }
      if (label === 'Incident time') { valueElement.textContent = formatDateTime(c.incidentAt).replace(' at ', ' \u00B7 '); }
    });
    find('.card p.small.muted[style*="line-height"]').textContent = c.desc;

    // Evidence files
    const files = c.files || [];
    find('#evidenceHead').textContent = 'Evidence (' + files.length + ')';
    find('#evidenceBox').innerHTML = files.map(function (file) {
      return '<span class="pill pill-closed" title="' + escapeHtml(file.size) + '">' + escapeHtml(file.name) + '</span>';
    }).join('') || '<span class="small muted">No evidence attached.</span>';

    // Status / priority / team / assignee dropdowns
    find('#caseStatus').value = c.status;
    find('#casePriority').value = c.priority;
    find('#caseTeam').value = c.team;
    fillAssigneeDropdown(c.team, c.assignee || 'Unassigned');

    // SLA (Service Level Agreement) = how much time the team has left to respond. Under 2 hours turns red to warn staff.
    // SLA = time left to respond (c.sla is in minutes).
    const slaElement = find('#caseSla');
    if (c.sla != null) {
      const hours = Math.floor(c.sla / 60);
      const minutes = c.sla % 60;
      const dueAt = new Date(new Date(DATA.now).getTime() + c.sla * 60000);
      slaElement.textContent = twoDigits(hours) + 'h ' + twoDigits(minutes) + 'm \u2014 due by ' +
        dueAt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      if (c.sla < 120) { slaElement.style.color = 'var(--rust)'; } // under 2 hours = red
    } else {
      slaElement.textContent = c.closedAt ? 'Met' : '\u2014';
    }

    // --- Build the activity timeline: [date, title, text] events, sorted oldest -> newest ---
    const events = [
      [c.createdAt, 'Submitted', c.by + ' submitted this complaint.'],
      [c.createdAt, 'Auto-routed', 'Complaint auto-routed to ' + c.team + '.']
    ];
    if (c.assignee) {
      // pretend assignment happened 6 minutes after submission
      events.push([new Date(c.createdAt.getTime() + 6 * 60000), 'Assignment changed', 'Assigned to ' + c.assignee + '.']);
    }
    (c.activity || []).forEach(function (a) { events.push([new Date(a.ts), a.title, a.text]); });
    if (c.closedAt) {
      events.push([c.closedAt, 'Marked ' + c.status.toLowerCase(), 'Case status set to ' + c.status + '.']);
    }
    // Sorting by date (subtracting two Dates gives milliseconds) puts the oldest event first.
    events.sort(function (a, b) { return a[0] - b[0]; });
    events.forEach(function (event, index) {
      const isLast = index === events.length - 1;
      addTimelineItem(timeline, event[1], formatDateTime(event[0]), event[2], isLast && c.sla != null);
    });

    // Related cases
    const related = (c.related || []).map(findCase).filter(Boolean); // filter(Boolean) drops nulls
    find('#relatedBox').innerHTML = related.map(function (r) {
      return '<a class="row-item" href="case-detail.html?id=' + r.id + '" style="padding-left:0; padding-right:0;">' +
        '<div class="rtitle">' + r.id + '<div class="rmeta">' + escapeHtml(r.title) + '</div></div>' +
        '<span class="pill ' + STATUS_CLASS[r.status] + '">' + r.status + '</span></a>';
    }).join('') || '<p class="small muted">No related cases.</p>';

    // --- Interactions ---

    // Add a new entry to the timeline "now".
    function logToTimeline(title, text) {
      addTimelineItem(timeline, title, formatDateTime(new Date()), text, false);
    }

    // NOTE FOR JURY: changes made here update the screen and the activity log, but are not saved permanently (no database).
    // When staff change any of the 4 dropdowns: update the UI, log it, show a toast.
    [['caseStatus', 'Status'], ['casePriority', 'Priority'], ['caseTeam', 'Assigned team'], ['caseAssignee', 'Assignee']]
      .forEach(function (pair) {
        const select = document.getElementById(pair[0]);
        const fieldName = pair[1];
        select.addEventListener('change', function () {
          if (fieldName === 'Priority') {
            priorityPill.textContent = select.value;
            priorityPill.className = 'pill ' + PRIORITY_CLASS[select.value];
          }
          if (fieldName === 'Assigned team') { fillAssigneeDropdown(select.value, 'Unassigned'); }
          logToTimeline(fieldName + ' changed', fieldName + ' set to ' + select.value + '.');
          showToast(fieldName + ' updated to ' + select.value + '.');
        });
      });

    // Top buttons: [0] = "Assign" (jump to dropdown), [1] = "Mark resolved"
    const actionButtons = findAll('.topline-actions button');
    actionButtons[0].addEventListener('click', function () {
      const assignee = find('#caseAssignee');
      assignee.scrollIntoView({ behavior: 'smooth', block: 'center' });
      assignee.focus();
    });
    actionButtons[1].addEventListener('click', function () {
      const statusSelect = find('#caseStatus');
      if (statusSelect.value === 'Resolved') { showToast('This case is already resolved.'); return; }
      statusSelect.value = 'Resolved';
      // dispatchEvent fakes a 'change' event so the same handler as the dropdown runs (no duplicate code).
      statusSelect.dispatchEvent(new Event('change')); // triggers the handler above
    });

    // Note / public update box with two tabs
    const noteTabs = findAll('.tabs .tab');
    const noteInput = find('#noteInput');
    clearErrorWhenTyping([noteInput]);
    // Remember the English tab name (the visible text may be translated later).
    noteTabs.forEach(function (tab) { tab.dataset.label = tab.textContent.trim(); });
    noteTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        noteTabs.forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
      });
    });
    find('.topline button.btn-primary').addEventListener('click', function () {
      if (!noteInput.value.trim()) {
        showError(noteInput, 'Please type a message first.');
        noteInput.focus();
        return;
      }
      const isPublic = find('.tabs .tab.active').dataset.label === 'Public update';
      logToTimeline(isPublic ? 'Public update sent' : 'Note added by admin', noteInput.value.trim());
      noteInput.value = '';
      showToast(isPublic ? 'Public update sent to the student.' : 'Internal note saved.');
    });
  }

  /* ---------- Staff: dashboard, teams, analytics (exports + toggles) ---------- */
  function initStaffExtras() {
    // CSV export: tableToRows() reads the HTML table, toCsv() joins it into text, downloadTextFile() makes the browser download it.
    // Export the priority queue table as CSV.
    const exportButton = find('#exportBtn');
    if (exportButton) {
      exportButton.addEventListener('click', function () {
        downloadTextFile('priority-queue.csv', toCsv(tableToRows(find('main table'))));
        showToast('Priority queue exported as CSV.');
      });
    }

    // Download the whole report: stat cards first, then every table.
    const reportButton = find('#downloadReportBtn');
    if (reportButton) {
      reportButton.addEventListener('click', function () {
        let rows = findAll('.stat').map(function (stat) {
          return [find('.label', stat).textContent, find('.num', stat).textContent];
        });
        findAll('main table').forEach(function (table) {
          rows.push([]); // blank line between sections
          rows = rows.concat(tableToRows(table));
        });
        downloadTextFile('service-insights-report.csv', toCsv(rows));
        showToast('Report downloaded.');
      });
    }

    // On/off switches (e.g. routing rules). Works with mouse AND keyboard (Enter / Space).
    findAll('.toggle').forEach(function (toggle) {
      // Accessibility: role='switch' + tabIndex=0 lets keyboard / screen-reader users use these on/off toggles too.
      toggle.setAttribute('role', 'switch');
      toggle.tabIndex = 0; // makes it reachable with the Tab key

      function flip() {
        toggle.classList.toggle('on');
        toggle.setAttribute('aria-checked', toggle.classList.contains('on'));
        showToast('Rule ' + (toggle.classList.contains('on') ? 'enabled' : 'disabled') + '.');
      }
      toggle.addEventListener('click', flip);
      toggle.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); flip(); }
      });
    });
  }


  /* =====================================================
   * G. GLOBAL FEATURES
   * Theme toggle, language selector (for chatbot), visit counter, and floating chatbot.
   * These features are injected into every page by JavaScript so we do not
   * have to copy the same HTML into every file.
   * ===================================================== */

  const STORAGE_THEME = 'campuscare_theme';
  const STORAGE_LANG  = 'campuscare_lang';
  const STORAGE_VISITS = 'campuscare_visits';
  const STORAGE_VISIT_DAY = 'campuscare_visit_day';

  // ---- Translations (EN, HI, KN, TA) ----
  const I18N = {
    en: {
      chatTitle: 'CampusCare Assistant',
      chatWelcome: 'Hi! I can help with submitting complaints, tracking status, categories, and common questions. Try a quick FAQ or type your question.',
      chatPlaceholder: 'Ask about complaints, status, tracking…',
      chatSend: 'Send',
      themeLight: 'Light',
      themeDark: 'Dark',
      visitsLabel: 'Visits',
      langLabel: 'Language',
      faqSubmit: 'How do I submit a complaint?',
      faqTrack: 'How do I track a complaint?',
      faqStatus: 'What do the statuses mean?',
      faqUrgent: 'What does Urgent priority do?',
      faqCategories: 'What categories can I choose?',
      botFallback: "I'm not sure about that. Try asking about submitting a complaint, tracking a case, statuses (Open / In progress / Resolved / Closed), or pick a FAQ button above.",
      botSubmit: 'To submit: open "Submit Complaint", choose a category and location, write a clear title and description (at least 10 characters), optionally attach photos, then press Submit. You get a Case ID immediately.',
      botTrack: 'Track from the Dashboard ("Track a complaint") by entering your Case ID, or open "My Complaints" to see everything you filed with live status.',
      botStatus: 'Open = received, waiting for a team. In progress = a team is working on it. Resolved = fixed. Closed = finished and filed.',
      botUrgent: 'Urgent is for safety hazards or critical situations. The Service Admin is notified immediately so the right team can act fast.',
      botCategories: 'Available categories: Facilities, Maintenance, Housekeeping, IT & Network, Hostel, Mess & Food, Academics, Security. Each routes automatically to the right campus team.',
      botHello: 'Hello! How can I help you with CampusCare today?',
      botThanks: "You're welcome! If you need anything else about campus complaints, just ask."
    },
    hi: {
      chatTitle: 'कैंपसकेयर सहायक',
      chatWelcome: 'नमस्ते! मैं शिकायत दर्ज करने, स्थिति ट्रैक करने, श्रेणियाँ और सामान्य प्रश्नों में मदद कर सकता हूँ। FAQ चुनें या अपना प्रश्न लिखें।',
      chatPlaceholder: 'शिकायत, स्थिति, ट्रैकिंग के बारे में पूछें…',
      chatSend: 'भेजें',
      themeLight: 'लाइट',
      themeDark: 'डार्क',
      visitsLabel: 'विज़िट',
      langLabel: 'भाषा',
      faqSubmit: 'शिकायत कैसे दर्ज करें?',
      faqTrack: 'शिकायत कैसे ट्रैक करें?',
      faqStatus: 'स्थितियों का क्या मतलब है?',
      faqUrgent: 'अर्जेंट प्राथमिकता क्या करती है?',
      faqCategories: 'कौन-सी श्रेणियाँ चुन सकते हैं?',
      botFallback: 'मुझे इस बारे में निश्चित नहीं है। शिकायत दर्ज करने, केस ट्रैक करने, स्थितियों या ऊपर दिए FAQ बटन से पूछें।',
      botSubmit: 'दर्ज करने के लिए: "Submit Complaint" खोलें, श्रेणी और स्थान चुनें, स्पष्ट शीर्षक और विवरण लिखें, फोटो जोड़ सकते हैं, फिर Submit दबाएँ। तुरंत Case ID मिलता है।',
      botTrack: 'डैशबोर्ड पर "Track a complaint" से Case ID डालें, या "My Complaints" खोलकर अपनी सभी शिकायतों की स्थिति देखें।',
      botStatus: 'Open = प्राप्त, टीम का इंतज़ार। In progress = टीम काम कर रही है। Resolved = ठीक हो गया। Closed = पूरा और बंद।',
      botUrgent: 'Urgent सुरक्षा संबंधी या गंभीर मामलों के लिए है। Service Admin को तुरंत सूचना मिलती है।',
      botCategories: 'श्रेणियाँ: Facilities, Maintenance, Housekeeping, IT & Network, Hostel, Mess & Food, Academics, Security। हर श्रेणी सही टीम को स्वतः भेज दी जाती है।',
      botHello: 'नमस्ते! आज CampusCare में मैं आपकी कैसे मदद कर सकता हूँ?',
      botThanks: 'आपका स्वागत है! और कुछ पूछना हो तो लिखें।'
    },
    kn: {
      chatTitle: 'ಕ್ಯಾಂಪಸ್‌ಕೇರ್ ಸಹಾಯಕ',
      chatWelcome: 'ನಮಸ್ಕಾರ! ದೂರು ಸಲ್ಲಿಸುವುದು, ಸ್ಥಿತಿ ಟ್ರ್ಯಾಕ್ ಮಾಡುವುದು, ವರ್ಗಗಳು ಮತ್ತು ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೆಗಳಲ್ಲಿ ನಾನು ಸಹಾಯ ಮಾಡಬಲ್ಲೆ. FAQ ಆಯ್ಕೆ ಮಾಡಿ ಅಥವಾ ಪ್ರಶ್ನೆ ಟೈಪ್ ಮಾಡಿ.',
      chatPlaceholder: 'ದೂರು, ಸ್ಥಿತಿ, ಟ್ರ್ಯಾಕಿಂಗ್ ಬಗ್ಗೆ ಕೇಳಿ…',
      chatSend: 'ಕಳುಹಿಸಿ',
      themeLight: 'ಲೈಟ್',
      themeDark: 'ಡಾರ್ಕ್',
      visitsLabel: 'ಭೇಟಿಗಳು',
      langLabel: 'ಭಾಷೆ',
      faqSubmit: 'ದೂರನ್ನು ಹೇಗೆ ಸಲ್ಲಿಸುವುದು?',
      faqTrack: 'ದೂರನ್ನು ಹೇಗೆ ಟ್ರ್ಯಾಕ್ ಮಾಡುವುದು?',
      faqStatus: 'ಸ್ಥಿತಿಗಳ ಅರ್ಥವೇನು?',
      faqUrgent: 'Urgent ಪ್ರಾಧಾನ್ಯತೆ ಏನು ಮಾಡುತ್ತದೆ?',
      faqCategories: 'ಯಾವ ವರ್ಗಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಬಹುದು?',
      botFallback: 'ಇದರ ಬಗ್ಗೆ ನನಗೆ ಖಚಿತವಿಲ್ಲ. ದೂರು ಸಲ್ಲಿಸುವುದು, ಕೇಸ್ ಟ್ರ್ಯಾಕ್, ಸ್ಥಿತಿಗಳು ಅಥವಾ ಮೇಲಿನ FAQ ಬಟನ್‌ಗಳನ್ನು ಪ್ರಯತ್ನಿಸಿ.',
      botSubmit: 'ಸಲ್ಲಿಸಲು: "Submit Complaint" ತೆರೆಯಿರಿ, ವರ್ಗ ಮತ್ತು ಸ್ಥಳ ಆಯ್ಕೆ ಮಾಡಿ, ಸ್ಪಷ್ಟ ಶೀರ್ಷಿಕೆ ಮತ್ತು ವಿವರಣೆ ಬರೆಯಿರಿ, ಫೋಟೋಗಳನ್ನು ಸೇರಿಸಬಹುದು, ನಂತರ Submit ಒತ್ತಿರಿ. ತಕ್ಷಣ Case ID ಸಿಗುತ್ತದೆ.',
      botTrack: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ "Track a complaint" ಮೂಲಕ Case ID ನಮೂದಿಸಿ, ಅಥವಾ "My Complaints" ತೆರೆದು ನಿಮ್ಮ ಎಲ್ಲಾ ದೂರುಗಳ ಸ್ಥಿತಿ ನೋಡಿ.',
      botStatus: 'Open = ಸ್ವೀಕರಿಸಲಾಗಿದೆ, ತಂಡಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದೆ. In progress = ತಂಡ ಕೆಲಸ ಮಾಡುತ್ತಿದೆ. Resolved = ಸರಿಪಡಿಸಲಾಗಿದೆ. Closed = ಮುಗಿದಿದೆ.',
      botUrgent: 'Urgent ಸುರಕ್ಷತಾ ಅಪಾಯಗಳು ಅಥವಾ ಗಂಭೀರ ಪರಿಸ್ಥಿತಿಗಳಿಗಾಗಿ. Service Admin ಗೆ ತಕ್ಷಣ ಸೂಚನೆ ಹೋಗುತ್ತದೆ.',
      botCategories: 'ವರ್ಗಗಳು: Facilities, Maintenance, Housekeeping, IT & Network, Hostel, Mess & Food, Academics, Security. ಪ್ರತಿಯೊಂದೂ ಸರಿಯಾದ ತಂಡಕ್ಕೆ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಹೋಗುತ್ತದೆ.',
      botHello: 'ನಮಸ್ಕಾರ! ಇಂದು CampusCare ನಲ್ಲಿ ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?',
      botThanks: 'ಸ್ವಾಗತ! ಇನ್ನೇನಾದರೂ ಬೇಕಾದರೆ ಕೇಳಿ.'
    },
    ta: {
      chatTitle: 'கேம்பஸ்கேர் உதவியாளர்',
      chatWelcome: 'வணக்கம்! புகார் சமர்ப்பித்தல், நிலை கண்காணிப்பு, வகைகள் மற்றும் பொதுவான கேள்விகளில் நான் உதவ முடியும். FAQ தேர்ந்தெடுக்கவும் அல்லது கேள்வியை தட்டச்சு செய்யவும்.',
      chatPlaceholder: 'புகார், நிலை, கண்காணிப்பு பற்றி கேளுங்கள்…',
      chatSend: 'அனுப்பு',
      themeLight: 'லைட்',
      themeDark: 'டார்க்',
      visitsLabel: 'வருகைகள்',
      langLabel: 'மொழி',
      faqSubmit: 'புகாரை எப்படி சமர்ப்பிப்பது?',
      faqTrack: 'புகாரை எப்படி கண்காணிப்பது?',
      faqStatus: 'நிலைகளின் பொருள் என்ன?',
      faqUrgent: 'Urgent முன்னுரிமை என்ன செய்கிறது?',
      faqCategories: 'எந்த வகைகளை தேர்வு செய்யலாம்?',
      botFallback: 'இதைப் பற்றி எனக்கு உறுதியில்லை. புகார் சமர்ப்பித்தல், வழக்கு கண்காணிப்பு, நிலைகள் அல்லது மேலே உள்ள FAQ பொத்தான்களை முயற்சிக்கவும்.',
      botSubmit: 'சமர்ப்பிக்க: "Submit Complaint" திறக்கவும், வகை மற்றும் இடம் தேர்வு செய்யவும், தெளிவான தலைப்பு மற்றும் விளக்கம் எழுதவும், படங்களை இணைக்கலாம், பின்னர் Submit அழுத்தவும். உடனடியாக Case ID கிடைக்கும்.',
      botTrack: 'டாஷ்போர்டில் "Track a complaint" மூலம் Case ID உள்ளிடவும், அல்லது "My Complaints" திறந்து உங்கள் அனைத்து புகார்களின் நிலையையும் பார்க்கவும்.',
      botStatus: 'Open = பெறப்பட்டது, குழுவுக்காக காத்திருக்கிறது. In progress = குழு வேலை செய்கிறது. Resolved = சரி செய்யப்பட்டது. Closed = முடிந்தது.',
      botUrgent: 'Urgent பாதுகாப்பு அபாயங்கள் அல்லது முக்கியமான சூழ்நிலைகளுக்காக. Service Admin-க்கு உடனடியாக அறிவிப்பு செல்கிறது.',
      botCategories: 'வகைகள்: Facilities, Maintenance, Housekeeping, IT & Network, Hostel, Mess & Food, Academics, Security. ஒவ்வொன்றும் சரியான குழுவிற்கு தானாக அனுப்பப்படும்.',
      botHello: 'வணக்கம்! இன்று CampusCare-ல் நான் உங்களுக்கு எப்படி உதவ முடியும்?',
      botThanks: 'வரவேற்கிறேன்! வேறு ஏதேனும் கேட்க விரும்பினால் எழுதுங்கள்.'
    }
  };

  /* getLang(): returns the language code the user picked last ('en', 'hi', 'kn' or 'ta').
   * It is read from localStorage so the choice is remembered after a page refresh.
   * If nothing was saved yet we fall back to English ('en'). */
  function getLang() {
    return readStorage(STORAGE_LANG, 'en') || 'en';
  }

  /* t(key): "translate" helper.
   * Give it a key such as 'botSubmit' and it returns the text in the current language.
   * Fallback order: chosen language -> English -> the key itself (so nothing ever shows as blank). */
  function t(key) {
    const lang = getLang();
    return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
  }

  /* applyTheme(theme): switches between light and dark mode.
   * It sets a data-theme="dark|light" attribute on the <html> tag. The CSS file has
   * rules like  [data-theme="dark"] { ... }  that change the colours when this attribute changes.
   * The choice is saved so the next page opens in the same theme. */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
    writeStorage(STORAGE_THEME, theme);
    const btn = find('#ccThemeBtn');
    if (btn) {
      btn.innerHTML = theme === 'dark'
        ? '☀️ ' + t('themeLight')
        : '🌙 ' + t('themeDark');
    }
  }

  /* applyLanguage(lang): changes the language of the WHOLE website.
   *   1. CC_I18N.setLanguage() (js/i18n.js) translates every text on the page, and keeps
   *      translating anything JavaScript adds later (toasts, table rows, messages ...).
   *   2. The lines below update the small controls and the chatbot, which use the I18N table above. */
  function applyLanguage(lang) {
    if (!I18N[lang]) lang = 'en';          // unknown code -> use English
    writeStorage(STORAGE_LANG, lang);
    if (window.CC_I18N) { window.CC_I18N.setLanguage(lang); }   // translate the whole page
    // Update control labels
    const visitEl = find('#ccVisitLabel');
    if (visitEl) visitEl.textContent = t('visitsLabel');   // the colon is already in the HTML next to this label
    const themeBtn = find('#ccThemeBtn');
    if (themeBtn) {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      themeBtn.innerHTML = isDark ? '☀️ ' + t('themeLight') : '🌙 ' + t('themeDark');
    }
    const langSelect = find('#ccLangSelect');
    if (langSelect) langSelect.value = lang;
    // Refresh chatbot texts if open
    const chatTitle = find('#ccChatTitle');
    if (chatTitle) chatTitle.textContent = t('chatTitle');
    const chatInput = find('#ccChatInput');
    if (chatInput) chatInput.placeholder = t('chatPlaceholder');
  }

  /* incrementVisits(): the small "Visits: N" counter in the top-right corner.
   * Every time a page loads we add 1 to a number stored in localStorage.
   * (It counts page loads in THIS browser only, because there is no server.) */
  function incrementVisits() {
    const today = new Date().toISOString().slice(0, 10);
    let day = readStorage(STORAGE_VISIT_DAY, '');
    let count = readStorage(STORAGE_VISITS, 0) || 0;
    if (day !== today) {
      // new day — keep cumulative total, just note the day
      day = today;
      writeStorage(STORAGE_VISIT_DAY, day);
    }
    count = Number(count) + 1;
    writeStorage(STORAGE_VISITS, count);
    return count;
  }

  /* rankFromVisits(n): a fun label shown when you hover over the visit counter.
   * It simply turns the visit number into a rank using if-statements. */
  function rankFromVisits(n) {
    if (n < 5) return 'New visitor';
    if (n < 15) return 'Regular';
    if (n < 40) return 'Active member';
    if (n < 100) return 'Campus champion';
    return 'Campus legend';
  }

  /* initGlobalUI(): builds the extra features that appear on EVERY page.
   * Instead of copying this HTML into all 13 pages, JavaScript creates it once here:
   *   1. the control bar (theme button, visit counter, language drop-down)
   *   2. the round chat button in the bottom corner
   *   3. the chat panel that opens when the button is clicked
   * document.createElement() makes a new HTML element and appendChild() adds it to the page. */
  function initGlobalUI() {
    // Prevent double injection
    if (find('.cc-controls')) return;

    const visits = incrementVisits();
    const rank = rankFromVisits(visits);
    const savedTheme = readStorage(STORAGE_THEME, 'light');
    const savedLang = getLang();

    // ---- 1. Controls bar (theme + visits + language) ----
    const controls = document.createElement('div');
    controls.className = 'cc-controls';
    controls.innerHTML =
      '<button type="button" id="ccThemeBtn" class="cc-theme-btn" title="Toggle theme">🌙 Dark</button>' +
      '<span class="cc-visit" title="' + escapeHtml(rank) + '"><span id="ccVisitLabel">Visits</span>: <b id="ccVisitCount">' + visits + '</b></span>' +
      '<select id="ccLangSelect" aria-label="Language" title="Language">' +
      '<option value="en">English</option>' +
      '<option value="hi">हिन्दी</option>' +
      '<option value="kn">ಕನ್ನಡ</option>' +
      '<option value="ta">தமிழ்</option>' +
      '</select>';
    document.body.appendChild(controls);

    // WHERE THE CONTROLS LIVE:
    //  - Pages with a sidebar (all pages except login): the bar is moved INTO the sidebar, between the menu and
    //    the user box. On desktop it is part of the normal layout, so it can never cover a button or a heading.
    //  - Login page (no sidebar): it stays in the top-right corner.
    //  - Phones (<= 900px): CSS keeps it floating at the top, as before.
    const sidebar = find('.sidebar');
    if (sidebar) {
      sidebar.insertBefore(controls, find('.side-foot', sidebar));
      controls.classList.add('in-sidebar');   // CSS uses this class to style it as part of the sidebar
    }

    // Apply the saved theme/language straight away so the page does not flash the wrong one
    applyTheme(savedTheme);
    applyLanguage(savedLang);

    find('#ccThemeBtn').addEventListener('click', function () {
      const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    find('#ccLangSelect').addEventListener('change', function () {
      applyLanguage(this.value);
      // Re-render chatbot welcome if panel exists
      const body = find('#ccChatBody');
      if (body && body.dataset.seeded === '1') {
        body.innerHTML = '';
        body.dataset.seeded = '0';
        seedChatWelcome();
      }
    });

    // ---- 2. Chatbot button (round icon at the bottom of the screen) ----
    const chatBtn = document.createElement('button');
    chatBtn.type = 'button';
    chatBtn.className = 'cc-chat-btn';
    chatBtn.setAttribute('aria-label', 'Open CampusCare assistant');
    chatBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none"><path d="M4 6.5A2.5 2.5 0 016.5 4h11A2.5 2.5 0 0120 6.5v7a2.5 2.5 0 01-2.5 2.5H13l-4 3.5V16H6.5A2.5 2.5 0 014 13.5v-7z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="12" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/></svg>';
    document.body.appendChild(chatBtn);

    // ---- 3. Chat panel: header, message area, and the input box with a send button ----
    const panel = document.createElement('div');
    panel.className = 'cc-chat-panel';
    panel.id = 'ccChatPanel';
    panel.innerHTML =
      '<div class="cc-chat-head">' +
      '  <b id="ccChatTitle">' + escapeHtml(t('chatTitle')) + '</b>' +
      '  <button type="button" id="ccChatClose" aria-label="Close">×</button>' +
      '</div>' +
      '<div class="cc-chat-body" id="ccChatBody"></div>' +
      '<div class="cc-chat-foot">' +
      '  <input type="text" id="ccChatInput" placeholder="' + escapeHtml(t('chatPlaceholder')) + '" autocomplete="off">' +
      '  <button type="button" id="ccChatSend">➤</button>' +
      '</div>';
    document.body.appendChild(panel);

    // Open = add the CSS class 'open' (CSS then makes the panel visible); close = remove it.
    function openChat() {
      panel.classList.add('open');
      seedChatWelcome();
      find('#ccChatInput').focus();
    }
    function closeChat() {
      panel.classList.remove('open');
    }

    // Clicking the round button toggles the panel open/closed
    chatBtn.addEventListener('click', function () {
      if (panel.classList.contains('open')) closeChat();
      else openChat();
    });
    find('#ccChatClose').addEventListener('click', closeChat);

    // Send the message with the ➤ button, or by pressing the Enter key inside the input box
    find('#ccChatSend').addEventListener('click', sendChat);
    find('#ccChatInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); sendChat(); }
    });
  }

  /* seedChatWelcome(): puts the first bot message + the 5 quick FAQ buttons in the chat.
   * dataset.seeded is a flag so we only do this ONCE per panel (not every time it is opened). */
  function seedChatWelcome() {
    const body = find('#ccChatBody');
    if (!body || body.dataset.seeded === '1') return;
    body.dataset.seeded = '1';
    addBotMsg(t('chatWelcome'));
    const faqWrap = document.createElement('div');
    faqWrap.className = 'cc-chat-msg bot';
    faqWrap.innerHTML =
      '<button type="button" class="cc-faq-btn" data-q="submit">' + escapeHtml(t('faqSubmit')) + '</button>' +
      '<button type="button" class="cc-faq-btn" data-q="track">' + escapeHtml(t('faqTrack')) + '</button>' +
      '<button type="button" class="cc-faq-btn" data-q="status">' + escapeHtml(t('faqStatus')) + '</button>' +
      '<button type="button" class="cc-faq-btn" data-q="urgent">' + escapeHtml(t('faqUrgent')) + '</button>' +
      '<button type="button" class="cc-faq-btn" data-q="categories">' + escapeHtml(t('faqCategories')) + '</button>';
    body.appendChild(faqWrap);
    findAll('.cc-faq-btn', faqWrap).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const q = btn.getAttribute('data-q');
        addUserMsg(btn.textContent);
        answerQuestion(q, btn.textContent);
      });
    });
    body.scrollTop = body.scrollHeight;
  }

  /* addBotMsg(text): adds a grey bot bubble. textContent (not innerHTML) is used so
   * special characters can never be run as HTML code. */
  function addBotMsg(text) {
    const body = find('#ccChatBody');
    if (!body) return;
    const div = document.createElement('div');
    div.className = 'cc-chat-msg bot';
    div.textContent = text;
    body.appendChild(div);
    body.scrollTop = body.scrollHeight;
  }

  /* addUserMsg(text): adds the user's own bubble on the right side of the chat. */
  function addUserMsg(text) {
    const body = find('#ccChatBody');
    if (!body) return;
    const div = document.createElement('div');
    div.className = 'cc-chat-msg user';
    div.textContent = text;
    body.appendChild(div);
    body.scrollTop = body.scrollHeight;
  }

  /* answerQuestion(key): used by the FAQ buttons. Each button has a data-q value
   * (submit / track / status / urgent / categories); this maps it to the matching answer text. */
  function answerQuestion(key, rawText) {
    const map = {
      submit: 'botSubmit',
      track: 'botTrack',
      status: 'botStatus',
      urgent: 'botUrgent',
      categories: 'botCategories'
    };
    setTimeout(function () {
      addBotMsg(t(map[key] || 'botFallback'));
    }, 280);
  }

  /*
   * sendChat()
   * Runs when the user presses Enter or the send button in the chat panel.
   * It is a simple KEYWORD chatbot (no AI / no internet needed):
   *   1. read what the user typed
   *   2. look for known keywords in the text
   *   3. reply with the matching answer from the I18N translation table
   *
   * ORDER MATTERS: the first rule that matches wins, so the more specific
   * rules come first. (Earlier version checked "status" inside the TRACK rule,
   * so asking "what does in progress mean?" wrongly returned the tracking answer.)
   */
  function sendChat() {
    const input = find('#ccChatInput');
    if (!input) return;                    // chat panel not on the page -> do nothing
    const text = input.value.trim();       // remove spaces at the start/end
    if (!text) return;                     // ignore empty messages
    input.value = '';                      // clear the box for the next message
    addUserMsg(text);                      // show the user's message in the chat
    const lower = text.toLowerCase();      // lower-case copy so matching ignores capital letters

    // Wait a moment before replying so it feels like the bot is "typing"
    setTimeout(function () {
      let reply = t('botFallback');        // default answer if nothing matches

      // NOTE: \b (word boundary) only works for English letters, so Hindi / Kannada / Tamil
      // greetings are checked with a plain "includes" instead of a regex.
      const isGreeting =
        /\b(hi|hello|hey|namaste|vanakkam)\b/.test(lower) ||
        text.includes('नमस्ते') || text.includes('ನಮಸ್ಕಾರ') || text.includes('வணக்கம்');
      const isThanks =
        /\b(thank|thanks)\b/.test(lower) ||
        text.includes('धन्यवाद') || text.includes('ಧನ್ಯವಾದ') || text.includes('நன்றி');

      if (isGreeting) {
        reply = t('botHello');
      } else if (isThanks) {
        reply = t('botThanks');
      } else if (/urgent|priority|अर्जेंट|ತುರ್ತು|அவசர/.test(lower)) {
        reply = t('botUrgent');            // what "Urgent" priority does
      } else if (/categor|facility|hostel|mess|wifi|security|श्रेणी|ವರ್ಗ|வகை/.test(lower)) {
        reply = t('botCategories');        // list of complaint categories
      } else if (/track|where|case id|cc-20|my complaint|ट्रैक|ಟ್ರ್ಯಾಕ್|கண்காணி/.test(lower)) {
        reply = t('botTrack');             // how to track a complaint (checked BEFORE status words)
      } else if (/status|open|resolved|closed|progress|mean|स्थिति|ಸ್ಥಿತಿ|நிலை/.test(lower)) {
        reply = t('botStatus');            // what Open / In progress / Resolved / Closed mean
      } else if (/submit|file a|register|raise|new complaint|दर्ज|ಸಲ್ಲಿಸ|சமர்ப்பி/.test(lower)) {
        reply = t('botSubmit');            // how to submit a complaint
      }
      addBotMsg(reply);                    // show the chosen reply
    }, 320);
  }

  /* initGlobalFeatures(): safe wrapper. If building the controls/chatbot ever fails,
   * the error is only logged and the rest of the website still works. */
  function initGlobalFeatures() {
    try {
      initGlobalUI();
    } catch (e) {
      if (window.console) console.error('initGlobalFeatures failed', e);
    }
  }


  /* =====================================================
   * F. START EVERYTHING
   * =====================================================
   * When the page finishes loading, we simply call every init function.
   * Each function is responsible for checking whether it is needed
   * on the current page.  If the required HTML elements are missing
   * the function returns immediately and does nothing.
   *
   * We wrap each call in try/catch so that a bug in one page
   * cannot stop the other pages from working.
   * ===================================================== */
  [
    initLogin,
    initSubmitComplaint,
    initMyComplaints,
    initStudentDashboard,
    initStudentCaseDetail,
    initNotificationsHelpSettings,
    initInbox,
    initStaffCaseDetail,
    initStaffExtras,
    syncStaffCounts,
    initGlobalFeatures
  ].forEach(function (initFunction) {
    try {
      initFunction();
    } catch (error) {
      // Log the error so a developer can see it, but keep the rest of the app running.
      if (window.console) {
        console.error(initFunction.name + ' failed:', error);
      }
    }
  });

  // LAST STEP: the page is fully built (in English), so now translate it into the saved language.
  // From here on, i18n.js also translates anything that is added to the page later.
  if (window.CC_I18N) { window.CC_I18N.start(); }
})();
