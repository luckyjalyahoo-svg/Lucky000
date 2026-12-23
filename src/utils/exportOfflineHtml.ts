import type { AnalysisRecord } from '../types/analysis';

function escapeForScript(json: string): string {
  return json.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

export function buildStandaloneOfflineHtml(records: AnalysisRecord[]): string {
  const embeddedRecords = escapeForScript(JSON.stringify(records));

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ClairMed — Offline Medical Analysis</title>
  <style>
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --surface-muted: #f1f5f9;
      --border: #e2e8f0;
      --text: #0f172a;
      --text-secondary: #475569;
      --text-muted: #64748b;
      --accent: #0f766e;
      --accent-hover: #115e59;
      --accent-soft: #f0fdfa;
      --neg-ink: #9f1239;
      --neg-bg: #fff1f2;
      --neg-border: #fecdd3;
      --pos-ink: #065f46;
      --pos-bg: #ecfdf5;
      --pos-border: #a7f3d0;
      --amber-ink: #92400e;
      --font-sans: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, sans-serif;
      --font-mono: ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-sans);
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    header {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
    }
    .header-inner {
      max-width: 1180px;
      margin: 0 auto;
      padding: 16px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
      flex-wrap: wrap;
    }
    .brand {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.025em;
      color: var(--text);
      text-decoration: none;
      white-space: nowrap;
    }
    nav {
      display: flex;
      align-items: center;
      gap: 24px;
    }
    nav button {
      background: none;
      border: none;
      padding: 4px 0;
      font: inherit;
      font-size: 14px;
      font-weight: 500;
      color: var(--text-secondary);
      border-bottom: 2px solid transparent;
      cursor: pointer;
      white-space: nowrap;
    }
    nav button:hover, nav button.active {
      color: var(--text);
      border-bottom-color: var(--accent);
    }
    .btn {
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      padding: 9px 16px;
      border-radius: 8px;
      border: 1px solid transparent;
      cursor: pointer;
      transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
      white-space: nowrap;
    }
    .btn-primary {
      background: var(--accent);
      color: #fff;
    }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-secondary {
      background: var(--surface);
      color: var(--text);
      border-color: var(--border);
    }
    .btn-secondary:hover { background: var(--surface-muted); }
    .btn-active-like {
      background: var(--neg-bg);
      color: var(--neg-ink);
      border-color: var(--neg-border);
    }
    .btn-active-pin {
      background: var(--accent-soft);
      color: var(--accent);
      border-color: #99f6e4;
    }
    .container {
      max-width: 1180px;
      margin: 0 auto;
      padding: 32px 24px 64px;
    }
    .disclaimer {
      font-size: 13px;
      color: var(--text-muted);
      margin: 0 0 24px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 24px;
    }
    h1 {
      font-size: clamp(24px, 3vw, 32px);
      line-height: 1.2;
      letter-spacing: -0.025em;
      margin: 0 0 8px;
    }
    h2 { font-size: 18px; margin: 0; letter-spacing: -0.015em; }
    h3 { font-size: 15px; margin: 0 0 4px; }
    .muted { color: var(--text-muted); font-size: 13px; }
    textarea, input, select {
      width: 100%;
      font: inherit;
      font-size: 15px;
      color: var(--text);
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px 12px;
      outline: none;
    }
    textarea:focus, input:focus, select:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.12);
    }
    textarea { min-height: 116px; resize: vertical; }
    .vitals-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 12px;
      margin-top: 16px;
    }
    .field label {
      display: block;
      font-size: 12px;
      font-weight: 500;
      color: var(--text-secondary);
      margin-bottom: 4px;
    }
    .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
    .composer-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-top: 16px;
      flex-wrap: wrap;
    }
    .presets {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 12px;
    }
    .presets button {
      background: var(--surface-muted);
      border: 1px solid transparent;
      border-radius: 6px;
      padding: 6px 10px;
      font: inherit;
      font-size: 12px;
      font-weight: 500;
      color: var(--text-secondary);
      cursor: pointer;
    }
    .presets button:hover {
      background: #e2e8f0;
      color: var(--text);
    }
    .divider {
      border: none;
      border-top: 1px solid var(--border);
      margin: 28px 0;
    }
    .result-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .meta-row {
      font-size: 13px;
      color: var(--text-muted);
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      margin-top: 6px;
    }
    .action-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .two-col {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 24px;
      align-items: stretch;
    }
    @media (max-width: 820px) {
      .two-col { grid-template-columns: 1fr; }
    }
    .col-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .col-head-neg {
      background: var(--neg-bg);
      border-bottom: 1px solid var(--neg-border);
      padding: 16px 20px;
      color: var(--neg-ink);
    }
    .col-head-pos {
      background: var(--pos-bg);
      border-bottom: 1px solid var(--pos-border);
      padding: 16px 20px;
      color: var(--pos-ink);
    }
    .col-body {
      padding: 20px;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .finding {
      padding-bottom: 16px;
      border-bottom: 1px solid var(--border);
    }
    .finding:last-child { padding-bottom: 0; border-bottom: none; }
    .finding-meta {
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 4px;
    }
    .finding p { margin: 4px 0 0; font-size: 14px; color: var(--text-secondary); }
    .callout-list {
      margin: 0;
      padding-left: 18px;
      font-size: 13px;
      color: var(--text-secondary);
    }
    .callout-list li + li { margin-top: 6px; }
    .history-list { display: flex; flex-direction: column; gap: 12px; }
    .history-item {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 16px 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      flex-wrap: wrap;
    }
    .history-item:hover { border-color: #cbd5e1; }
    .history-main { cursor: pointer; flex: 1; min-width: 240px; }
    .hidden { display: none !important; }
    .search-bar {
      display: flex;
      gap: 12px;
      margin-bottom: 16px;
      flex-wrap: wrap;
      align-items: center;
    }
    .search-bar input { max-width: 360px; }
    .empty {
      text-align: center;
      padding: 40px 20px;
      color: var(--text-muted);
      font-size: 14px;
      border: 1px dashed var(--border);
      border-radius: 12px;
      background: var(--surface);
    }
  </style>
</head>
<body>
  <header>
    <div class="header-inner">
      <a href="#top" class="brand" id="brandLink">ClairMed</a>
      <nav aria-label="Primary">
        <button type="button" data-view="analyzer" class="active">Analyzer</button>
        <button type="button" data-view="history">History (<span id="navHistCount">0</span>)</button>
        <button type="button" data-view="pinned">Pinned (<span id="navPinCount">0</span>)</button>
      </nav>
      <button type="button" class="btn btn-primary" id="newBtn">New Analysis</button>
    </div>
  </header>

  <main class="container" id="top">
    <p class="disclaimer">
      Standalone offline medical analysis workspace · All processing and saved records stay locally in this browser · Educational information only, not a substitute for professional medical diagnosis or emergency care.
    </p>

    <section id="viewAnalyzer">
      <div class="card">
        <h1>Describe symptoms or health data</h1>
        <p class="muted" style="margin:0 0 16px;">Enter symptoms, duration, medications, or home vitals for an instant side-by-side review of potential negative points and positive recommendations.</p>

        <textarea id="symptomsInput" placeholder="Example: Dull headache behind both eyes for 2 days after long screen hours, mild neck stiffness, and shorter sleep..."></textarea>

        <div class="presets">
          <button type="button" data-preset="headache">Tension headache & fatigue</button>
          <button type="button" data-preset="cough">Cough & low-grade fever</button>
          <button type="button" data-preset="bp">Elevated blood pressure</button>
        </div>

        <div class="vitals-grid">
          <div class="field"><label for="vAge">Age</label><input id="vAge" class="mono" placeholder="34" /></div>
          <div class="field"><label for="vDuration">Duration</label><input id="vDuration" placeholder="2 days" /></div>
          <div class="field"><label for="vTemp">Temp (°F)</label><input id="vTemp" class="mono" placeholder="98.6" /></div>
          <div class="field"><label for="vBp">Blood Pressure</label><input id="vBp" class="mono" placeholder="120/80" /></div>
          <div class="field"><label for="vHr">Heart Rate (bpm)</label><input id="vHr" class="mono" placeholder="72" /></div>
          <div class="field"><label for="vSpo2">SpO₂ (%)</label><input id="vSpo2" class="mono" placeholder="98" /></div>
        </div>

        <div class="composer-footer">
          <span class="muted">Offline Reference Analyzer · Self-contained single-file edition</span>
          <button type="button" class="btn btn-primary" id="analyzeBtn">Analyze Health Data</button>
        </div>
      </div>

      <hr class="divider" />

      <div id="resultMount"></div>
    </section>

    <section id="viewHistory" class="hidden">
      <div class="result-header">
        <div>
          <h1 id="listHeading">Analysis History</h1>
          <p class="muted" style="margin:4px 0 0;">Saved locally on this device. Select any record to reopen its full two-column analysis.</p>
        </div>
        <button type="button" class="btn btn-secondary" id="clearHistoryBtn">Clear History</button>
      </div>
      <div class="search-bar">
        <input id="searchInput" type="search" placeholder="Search symptoms or titles..." />
      </div>
      <div id="historyMount" class="history-list"></div>
    </section>
  </main>

  <script>
    (function () {
      var STORAGE_KEY = 'clairmed_offline_records_v1';
      var INITIAL_RECORDS = ${embeddedRecords};

      function loadRecords() {
        try {
          var raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
          }
        } catch (e) {}
        return Array.isArray(INITIAL_RECORDS) ? INITIAL_RECORDS.slice() : [];
      }

      var records = loadRecords();
      var activeId = records.length ? records[0].id : null;
      var activeView = 'analyzer';
      var confirmClear = false;

      function saveRecords() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
        } catch (e) {}
        document.getElementById('navHistCount').textContent = String(records.length);
        document.getElementById('navPinCount').textContent = String(records.filter(function (r) { return r.pinned; }).length);
      }

      function esc(str) {
        return String(str == null ? '' : str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function analyzeOffline(symptoms, vitals) {
        var text = symptoms.toLowerCase();
        var neg = [];
        var pos = [];
        var flags = [];
        var questions = [];
        var urgency = 'routine';
        var rank = { routine: 0, monitor: 1, prompt: 2, urgent: 3 };
        function elevate(next) { if (rank[next] > rank[urgency]) urgency = next; }

        var tempF = parseFloat(vitals.temperature);
        if (!isNaN(tempF)) {
          if (tempF >= 103) {
            elevate('urgent');
            neg.push({ title: 'High fever detected in vitals', severity: 'high', detail: 'A temperature of ' + tempF + ' °F warrants close clinical attention and rapid hydration support.' });
            flags.push('Fever at or above 103°F or paired with confusion/stiff neck.');
          } else if (tempF >= 100.4) {
            elevate('monitor');
            neg.push({ title: 'Elevated body temperature', severity: 'moderate', detail: 'A temperature of ' + tempF + ' °F suggests an active fever response.' });
          }
        }

        var bpMatch = (vitals.bloodPressure || '').trim().match(/^(\\d{2,3})\\s*\\/\\s*(\\d{2,3})$/);
        if (bpMatch) {
          var sys = Number(bpMatch[1]), dia = Number(bpMatch[2]);
          if (sys >= 180 || dia >= 120) {
            elevate('urgent');
            neg.push({ title: 'Severely elevated blood pressure', severity: 'high', detail: sys + '/' + dia + ' mmHg is in the urgent range. Seek immediate evaluation if repeated or symptomatic.' });
            flags.push('Blood pressure 180/120 mmHg or higher with chest pain, headache, or vision changes.');
          } else if (sys >= 140 || dia >= 90) {
            elevate('prompt');
            neg.push({ title: 'Elevated blood pressure above target', severity: 'moderate', detail: sys + '/' + dia + ' mmHg sits above normal resting range if repeated.' });
            pos.push({ title: 'Log seated readings twice daily', category: 'Monitoring', detail: 'Rest quietly for 5 minutes before checking morning and evening readings for your clinician.' });
          }
        }

        var spo2 = parseFloat(vitals.spo2);
        if (!isNaN(spo2) && spo2 < 92) {
          elevate('urgent');
          neg.push({ title: 'Low oxygen saturation reading', severity: 'high', detail: 'An SpO2 of ' + spo2 + '% is below typical safe thresholds. Re-check on a warm finger and seek urgent care.' });
        }

        if (/chest pain|shortness of breath|difficulty breathing|slurred speech|facial droop|severe bleeding|fainting/.test(text)) {
          elevate('urgent');
          neg.push({ title: 'Potential urgent warning symptom noted', severity: 'high', detail: 'Symptoms described can require immediate in-person emergency evaluation.' });
          pos.push({ title: 'Seek prompt emergency evaluation', category: 'Immediate Care', detail: 'Contact emergency services or go to the nearest emergency department if symptoms are active.' });
        }
        if (/headache|migraine|temple|eyes|neck/.test(text)) {
          elevate(urgency === 'routine' ? 'monitor' : urgency);
          neg.push({ title: 'Tension, eye strain, or dehydration load', severity: 'watch', detail: 'Headaches around the temples or eyes frequently worsen with prolonged screen focus and short sleep.' });
          pos.push({ title: 'Rest eyes and rehydrate', category: 'Immediate Care', detail: 'Pause screens for 15–20 minutes, drink a full glass of water, and try a cool compress.' });
          questions.push('Could vision strain, dehydration, or tension explain this headache pattern?');
        }
        if (/cough|sore throat|fever|flu|cold|congestion/.test(text)) {
          elevate(urgency === 'routine' ? 'monitor' : urgency);
          neg.push({ title: 'Airway irritation and fluid loss', severity: 'moderate', detail: 'Respiratory illness increases hydration needs and can disrupt restorative sleep.' });
          pos.push({ title: 'Warm fluids and symptom tracking', category: 'Monitoring', detail: 'Sip warm water or broth regularly and track temperature and breathing comfort over 72 hours.' });
          questions.push('Would an in-person exam or viral test help clarify the cause?');
        }
        if (/blood pressure|sodium|salt|dizzy|lighthead/.test(text)) {
          elevate(urgency === 'routine' ? 'prompt' : urgency);
          neg.push({ title: 'Cardiovascular stress factors', severity: 'moderate', detail: 'Poor sleep, stress, and salty meals can push blood pressure higher temporarily.' });
          pos.push({ title: 'Lower sodium and prioritize sleep', category: 'Lifestyle', detail: 'Choose whole foods, reduce excess caffeine/sodium, and rise slowly from sitting.' });
        }
        if (!neg.length) {
          neg.push({ title: 'Limited context increases uncertainty', severity: 'watch', detail: 'Brief symptom descriptions cannot rule out underlying contributors without clinical exam.' });
          neg.push({ title: 'Monitor for changing patterns', severity: 'watch', detail: 'Symptoms that seem mild initially can evolve over 48–72 hours.' });
        }
        if (pos.length < 3) {
          pos.push({ title: 'Prioritize hydration and rest', category: 'Lifestyle', detail: 'Steady fluid intake, balanced nutrition, and 7–8 hours of sleep support recovery.' });
          pos.push({ title: 'Keep a clear symptom timeline', category: 'Monitoring', detail: 'Note onset time, triggers, severity changes, and any medications taken.' });
          pos.push({ title: 'Schedule follow-up if persistent', category: 'Follow-up', detail: 'Check in with a licensed clinician if symptoms linger or interfere with daily life.' });
        }
        if (!flags.length) flags.push('Rapidly worsening symptoms, chest pain, trouble breathing, confusion, or high fever.');
        if (!questions.length) questions.push('What warning signs should prompt an earlier follow-up visit?');

        return {
          title: urgency === 'urgent' ? 'Urgent Warning Signs Detected' : 'Offline Health Observation Review',
          urgency: urgency,
          overview: urgency === 'urgent'
            ? 'Potential urgent indicators were flagged in your entered data. Please seek prompt in-person medical care.'
            : 'Balanced offline summary generated locally from your symptoms and vitals. Always confirm medical decisions with a qualified clinician.',
          negativePoints: neg,
          positiveRecommendations: pos,
          redFlags: flags,
          clinicianQuestions: questions
        };
      }

      function renderResult() {
        var mount = document.getElementById('resultMount');
        var record = records.find(function (r) { return r.id === activeId; }) || records[0];
        if (!record) {
          mount.innerHTML = '<div class="empty">Submit symptoms or health data above to generate a two-column analysis.</div>';
          return;
        }
        var a = record.analysis;
        var dateLabel = new Date(record.createdAt).toLocaleString();
        var urgencyLabel = { routine: 'Routine care', monitor: 'Monitor closely', prompt: 'Prompt follow-up', urgent: 'Urgent attention' }[a.urgency] || a.urgency;

        mount.innerHTML =
          '<div class="result-header">' +
            '<div>' +
              '<h2>' + esc(a.title) + '</h2>' +
              '<div class="meta-row">' +
                '<span>' + esc(urgencyLabel) + '</span>' +
                '<span>·</span>' +
                '<span class="mono">' + esc(dateLabel) + '</span>' +
                '<span>·</span>' +
                '<span>' + (record.source === 'ai' ? 'AI Analysis (Saved)' : 'Offline Reference') + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="action-row">' +
              '<button type="button" class="btn ' + (record.liked ? 'btn-active-like' : 'btn-secondary') + '" id="actLike">' + (record.liked ? 'Liked' : 'Like') + ' (' + (record.likeCount || 0) + ')</button>' +
              '<button type="button" class="btn ' + (record.pinned ? 'btn-active-pin' : 'btn-secondary') + '" id="actPin">' + (record.pinned ? 'Pinned' : 'Pin') + '</button>' +
            '</div>' +
          '</div>' +
          '<p style="margin:0 0 20px;color:#334155;font-size:15px;">' + esc(a.overview) + '</p>' +
          '<div class="two-col">' +
            '<div class="col-card">' +
              '<div class="col-head-neg"><h3>Potential Negative Points & Risks</h3><div class="muted" style="color:#be123c;">Watch areas and contributing factors</div></div>' +
              '<div class="col-body">' +
                a.negativePoints.map(function (p) {
                  return '<div class="finding"><div class="finding-meta" style="color:#9f1239;">' + esc(p.severity.toUpperCase()) + '</div><h3>' + esc(p.title) + '</h3><p>' + esc(p.detail) + '</p></div>';
                }).join('') +
                '<div style="padding-top:12px;border-top:1px solid var(--border);"><h3 style="font-size:13px;color:#9f1239;margin-bottom:6px;">When to seek urgent care</h3><ul class="callout-list">' +
                  a.redFlags.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') +
                '</ul></div>' +
              '</div>' +
            '</div>' +
            '<div class="col-card">' +
              '<div class="col-head-pos"><h3>Positive Recommendations & Analysis</h3><div class="muted" style="color:#047857;">Actionable next steps and supportive care</div></div>' +
              '<div class="col-body">' +
                a.positiveRecommendations.map(function (p) {
                  return '<div class="finding"><div class="finding-meta" style="color:#065f46;">' + esc(p.category) + '</div><h3>' + esc(p.title) + '</h3><p>' + esc(p.detail) + '</p></div>';
                }).join('') +
                '<div style="padding-top:12px;border-top:1px solid var(--border);"><h3 style="font-size:13px;color:#065f46;margin-bottom:6px;">Questions for your clinician</h3><ul class="callout-list">' +
                  a.clinicianQuestions.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') +
                '</ul></div>' +
              '</div>' +
            '</div>' +
          '</div>';

        document.getElementById('actLike').onclick = function () {
          record.liked = !record.liked;
          record.likeCount = Math.max(0, (record.likeCount || 0) + (record.liked ? 1 : -1));
          saveRecords();
          renderResult();
        };
        document.getElementById('actPin').onclick = function () {
          record.pinned = !record.pinned;
          saveRecords();
          renderResult();
        };
      }

      function renderList() {
        var isPinnedView = activeView === 'pinned';
        document.getElementById('listHeading').textContent = isPinnedView ? 'Pinned Analyses' : 'Analysis History';
        var query = (document.getElementById('searchInput').value || '').toLowerCase().trim();
        var list = records.filter(function (r) {
          if (isPinnedView && !r.pinned) return false;
          if (!query) return true;
          return (r.symptoms + ' ' + r.analysis.title).toLowerCase().indexOf(query) !== -1;
        });

        var mount = document.getElementById('historyMount');
        if (!list.length) {
          mount.innerHTML = '<div class="empty">' + (isPinnedView ? 'No pinned analyses yet. Pin an important result from the Analyzer view.' : 'No saved analyses match your filter.') + '</div>';
          return;
        }
        mount.innerHTML = list.map(function (r) {
          return '<div class="history-item">' +
            '<div class="history-main" data-open="' + esc(r.id) + '">' +
              '<h3>' + esc(r.analysis.title) + '</h3>' +
              '<div class="meta-row">' +
                '<span class="mono">' + esc(new Date(r.createdAt).toLocaleString()) + '</span>' +
                '<span>·</span><span>' + (r.pinned ? 'Pinned' : 'Saved') + '</span>' +
                '<span>·</span><span>' + (r.liked ? 'Liked' : 'Not liked') + '</span>' +
              '</div>' +
              '<p class="muted" style="margin:6px 0 0;">' + esc(r.symptoms.slice(0, 140)) + (r.symptoms.length > 140 ? '…' : '') + '</p>' +
            '</div>' +
            '<div class="action-row">' +
              '<button type="button" class="btn ' + (r.pinned ? 'btn-active-pin' : 'btn-secondary') + '" data-pin="' + esc(r.id) + '">' + (r.pinned ? 'Unpin' : 'Pin') + '</button>' +
              '<button type="button" class="btn btn-secondary" data-del="' + esc(r.id) + '">Delete</button>' +
            '</div>' +
          '</div>';
        }).join('');

        mount.querySelectorAll('[data-open]').forEach(function (el) {
          el.onclick = function () {
            activeId = el.getAttribute('data-open');
            setView('analyzer');
          };
        });
        mount.querySelectorAll('[data-pin]').forEach(function (el) {
          el.onclick = function () {
            var id = el.getAttribute('data-pin');
            var item = records.find(function (x) { return x.id === id; });
            if (item) { item.pinned = !item.pinned; saveRecords(); renderList(); }
          };
        });
        mount.querySelectorAll('[data-del]').forEach(function (el) {
          el.onclick = function () {
            var id = el.getAttribute('data-del');
            records = records.filter(function (x) { return x.id !== id; });
            if (activeId === id) activeId = records.length ? records[0].id : null;
            saveRecords();
            renderList();
          };
        });
      }

      function setView(view) {
        activeView = view;
        document.querySelectorAll('nav button').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-view') === view);
        });
        document.getElementById('viewAnalyzer').classList.toggle('hidden', view !== 'analyzer');
        document.getElementById('viewHistory').classList.toggle('hidden', view === 'analyzer');
        if (view === 'analyzer') renderResult();
        else renderList();
      }

      document.querySelectorAll('nav button').forEach(function (b) {
        b.onclick = function () { setView(b.getAttribute('data-view')); };
      });
      document.getElementById('brandLink').onclick = function (e) { e.preventDefault(); setView('analyzer'); };
      document.getElementById('newBtn').onclick = function () {
        setView('analyzer');
        document.getElementById('symptomsInput').focus();
      };
      document.getElementById('searchInput').oninput = renderList;
      document.getElementById('clearHistoryBtn').onclick = function () {
        if (!confirmClear) {
          confirmClear = true;
          this.textContent = 'Confirm Clear All';
          var self = this;
          setTimeout(function () { confirmClear = false; self.textContent = 'Clear History'; }, 3500);
          return;
        }
        confirmClear = false;
        this.textContent = 'Clear History';
        records = [];
        activeId = null;
        saveRecords();
        renderList();
      };

      var PRESETS = {
        headache: { s: 'Dull aching pressure across both temples and behind the eyes for 2 days after long screen hours. Mild neck stiffness and 5.5 hours sleep.', age: '34', dur: '2 days', temp: '98.4', bp: '122/78', hr: '72', spo2: '98' },
        cough: { s: 'Dry cough, sore throat, and mild body aches for 3 days with a low-grade fever yesterday evening.', age: '41', dur: '3 days', temp: '100.4', bp: '118/74', hr: '86', spo2: '97' },
        bp: { s: 'Elevated home blood pressure three mornings in a row after salty meals and poor sleep. Occasional mild lightheadedness when standing.', age: '52', dur: '3 days', temp: '98.2', bp: '148/92', hr: '81', spo2: '98' }
      };
      document.querySelectorAll('[data-preset]').forEach(function (btn) {
        btn.onclick = function () {
          var p = PRESETS[btn.getAttribute('data-preset')];
          if (!p) return;
          document.getElementById('symptomsInput').value = p.s;
          document.getElementById('vAge').value = p.age;
          document.getElementById('vDuration').value = p.dur;
          document.getElementById('vTemp').value = p.temp;
          document.getElementById('vBp').value = p.bp;
          document.getElementById('vHr').value = p.hr;
          document.getElementById('vSpo2').value = p.spo2;
        };
      });

      document.getElementById('analyzeBtn').onclick = function () {
        var symptoms = document.getElementById('symptomsInput').value.trim();
        if (symptoms.length < 5) {
          document.getElementById('symptomsInput').focus();
          return;
        }
        var vitals = {
          age: document.getElementById('vAge').value.trim(),
          duration: document.getElementById('vDuration').value.trim(),
          temperature: document.getElementById('vTemp').value.trim(),
          temperatureUnit: 'F',
          bloodPressure: document.getElementById('vBp').value.trim(),
          heartRate: document.getElementById('vHr').value.trim(),
          spo2: document.getElementById('vSpo2').value.trim()
        };
        var item = {
          id: 'rec_' + Date.now(),
          createdAt: new Date().toISOString(),
          symptoms: symptoms,
          vitals: vitals,
          source: 'offline',
          liked: false,
          likeCount: 0,
          pinned: false,
          analysis: analyzeOffline(symptoms, vitals)
        };
        records.unshift(item);
        activeId = item.id;
        saveRecords();
        renderResult();
      };

      saveRecords();
      renderResult();
    })();
  </script>
</body>
</html>`;
}

export function downloadOfflineHtml(records: AnalysisRecord[]): void {
  const html = buildStandaloneOfflineHtml(records);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'clairmed-offline.html';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
