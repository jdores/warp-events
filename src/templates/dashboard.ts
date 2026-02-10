import { PeriodKey } from "../types";
import { PERIODS, PeriodDefinition } from "../utils/periods";

interface DashboardData {
  summary: Record<string, number>;
  events: Array<{
    id: number;
    device_id: string;
    hostname: string | null;
    serial_number: string | null;
    user_email: string;
    timestamp: string;
  }>;
  pagination: {
    page: number;
    per_page: number;
    total_count: number;
    total_pages: number;
  };
  topOffenders: Array<{
    user_email: string;
    event_count: number;
  }>;
  currentPeriod: PeriodKey;
}

function periodButtons(periods: PeriodDefinition[], currentPeriod: PeriodKey): string {
  const rollingPeriods = periods.filter((p) => p.group === "rolling");
  const calendarPeriods = periods.filter((p) => p.group === "calendar");

  const renderBtn = (p: PeriodDefinition) => {
    const active = p.key === currentPeriod ? " active" : "";
    return `<button class="period-btn${active}" data-period="${p.key}">${p.label}</button>`;
  };

  return `
    <div class="period-group">
      <span class="period-group-label">Rolling</span>
      <div class="period-buttons">${rollingPeriods.map(renderBtn).join("")}</div>
    </div>
    <div class="period-group">
      <span class="period-group-label">Calendar</span>
      <div class="period-buttons">${calendarPeriods.map(renderBtn).join("")}</div>
    </div>
  `;
}

function summaryCards(summary: Record<string, number>, periods: PeriodDefinition[]): string {
  return periods
    .map(
      (p) => `
    <div class="card" data-period-key="${p.key}">
      <div class="card-value" id="summary-${p.key}">${summary[p.key] ?? 0}</div>
      <div class="card-label">${p.label}</div>
    </div>
  `
    )
    .join("");
}

function eventsTable(
  events: DashboardData["events"]
): string {
  if (events.length === 0) {
    return `<div class="empty-state">No toggle-off events for this period.</div>`;
  }

  const rows = events
    .map(
      (e) => `
    <tr>
      <td>${escapeHtml(e.user_email)}</td>
      <td class="mono">${escapeHtml(e.device_id)}</td>
      <td>${escapeHtml(e.hostname ?? "—")}</td>
      <td>${escapeHtml(e.serial_number ?? "—")}</td>
      <td class="timestamp" data-utc="${escapeHtml(e.timestamp)}">${escapeHtml(e.timestamp)}</td>
    </tr>
  `
    )
    .join("");

  return `
    <table>
      <thead>
        <tr>
          <th>User Email</th>
          <th>Device ID</th>
          <th>Hostname</th>
          <th>Serial Number</th>
          <th>Timestamp</th>
        </tr>
      </thead>
      <tbody id="events-tbody">${rows}</tbody>
    </table>
  `;
}

function paginationControls(pagination: DashboardData["pagination"]): string {
  if (pagination.total_pages <= 1) return "";

  const prevDisabled = pagination.page <= 1 ? " disabled" : "";
  const nextDisabled = pagination.page >= pagination.total_pages ? " disabled" : "";

  return `
    <div class="pagination">
      <button id="prev-page" class="page-btn"${prevDisabled}>Previous</button>
      <span class="page-info">Page <span id="current-page">${pagination.page}</span> of <span id="total-pages">${pagination.total_pages}</span></span>
      <button id="next-page" class="page-btn"${nextDisabled}>Next</button>
    </div>
  `;
}

function offendersList(offenders: DashboardData["topOffenders"]): string {
  if (offenders.length === 0) {
    return `<div class="empty-state">No offenders for this period.</div>`;
  }

  return `
    <ol class="offenders-list" id="offenders-list">
      ${offenders
        .map(
          (o, i) => `
        <li>
          <span class="offender-rank">${i + 1}</span>
          <span class="offender-email">${escapeHtml(o.user_email)}</span>
          <span class="offender-count">${o.event_count} event${o.event_count !== 1 ? "s" : ""}</span>
        </li>
      `
        )
        .join("")}
    </ol>
  `;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderDashboard(data: DashboardData): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>WARP Toggle-Off Dashboard</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background: #f5f6f8;
      color: #1a1a2e;
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }

    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem 1.5rem;
    }

    header {
      margin-bottom: 2rem;
    }

    header h1 {
      font-size: 1.75rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      color: #1a1a2e;
    }

    header p {
      color: #6b7280;
      font-size: 0.9rem;
      margin-top: 0.25rem;
    }

    /* Period selector */
    .period-selector {
      display: flex;
      gap: 1.5rem;
      margin-bottom: 2rem;
      flex-wrap: wrap;
    }

    .period-group {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .period-group-label {
      font-size: 0.7rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #9ca3af;
    }

    .period-buttons {
      display: flex;
      gap: 0.375rem;
      flex-wrap: wrap;
    }

    .period-btn {
      padding: 0.4rem 0.85rem;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      background: #fff;
      color: #374151;
      font-size: 0.8rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .period-btn:hover {
      border-color: #3b82f6;
      color: #3b82f6;
    }

    .period-btn.active {
      background: #3b82f6;
      border-color: #3b82f6;
      color: #fff;
    }

    /* Summary cards */
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 1rem;
      margin-bottom: 2rem;
    }

    .card {
      background: #fff;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 1.25rem 1rem;
      text-align: center;
      transition: box-shadow 0.15s ease;
    }

    .card:hover {
      box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    }

    .card-value {
      font-size: 2rem;
      font-weight: 700;
      color: #1a1a2e;
      letter-spacing: -0.025em;
    }

    .card-label {
      font-size: 0.78rem;
      color: #6b7280;
      margin-top: 0.25rem;
      font-weight: 500;
    }

    /* Main content grid */
    .content-grid {
      display: grid;
      grid-template-columns: 1fr 320px;
      gap: 1.5rem;
      align-items: start;
    }

    @media (max-width: 900px) {
      .content-grid {
        grid-template-columns: 1fr;
      }
    }

    /* Events section */
    .section {
      background: #fff;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      overflow: hidden;
    }

    .section-header {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid #e5e7eb;
    }

    .section-header h2 {
      font-size: 1rem;
      font-weight: 600;
      color: #1a1a2e;
    }

    .section-body {
      padding: 0;
    }

    /* Table */
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.82rem;
    }

    thead th {
      text-align: left;
      padding: 0.75rem 1rem;
      font-weight: 600;
      font-size: 0.72rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #6b7280;
      border-bottom: 1px solid #e5e7eb;
      background: #fafbfc;
      white-space: nowrap;
    }

    tbody td {
      padding: 0.65rem 1rem;
      border-bottom: 1px solid #f3f4f6;
      color: #374151;
    }

    tbody tr:last-child td {
      border-bottom: none;
    }

    tbody tr:hover {
      background: #f9fafb;
    }

    .mono {
      font-family: "SF Mono", SFMono-Regular, ui-monospace, Menlo, monospace;
      font-size: 0.75rem;
      color: #6b7280;
    }

    /* Pagination */
    .pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 1rem;
      padding: 0.75rem 1rem;
      border-top: 1px solid #e5e7eb;
    }

    .page-btn {
      padding: 0.35rem 0.75rem;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      background: #fff;
      color: #374151;
      font-size: 0.8rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .page-btn:hover:not(:disabled) {
      border-color: #3b82f6;
      color: #3b82f6;
    }

    .page-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .page-info {
      font-size: 0.8rem;
      color: #6b7280;
    }

    /* Top offenders */
    .offenders-list {
      list-style: none;
      padding: 0;
    }

    .offenders-list li {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem 1.25rem;
      border-bottom: 1px solid #f3f4f6;
    }

    .offenders-list li:last-child {
      border-bottom: none;
    }

    .offender-rank {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: #eff6ff;
      color: #3b82f6;
      font-size: 0.72rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .offender-email {
      flex: 1;
      font-size: 0.85rem;
      color: #374151;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .offender-count {
      font-size: 0.78rem;
      font-weight: 600;
      color: #6b7280;
      white-space: nowrap;
    }

    /* Empty state */
    .empty-state {
      padding: 2.5rem 1.5rem;
      text-align: center;
      color: #9ca3af;
      font-size: 0.9rem;
    }

    /* Loading indicator */
    .loading {
      opacity: 0.5;
      pointer-events: none;
    }

    /* Header layout */
    .header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }

    /* Sync button */
    .sync-btn {
      padding: 0.5rem 1rem;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      background: #fff;
      color: #374151;
      font-size: 0.82rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s ease;
      white-space: nowrap;
      display: flex;
      align-items: center;
      gap: 0.4rem;
    }

    .sync-btn:hover:not(:disabled) {
      border-color: #3b82f6;
      color: #3b82f6;
    }

    .sync-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .sync-btn .sync-icon {
      display: inline-block;
      width: 14px;
      height: 14px;
      transition: transform 0.3s ease;
    }

    .sync-btn.syncing .sync-icon {
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    .sync-status {
      font-size: 0.75rem;
      color: #6b7280;
      margin-top: 0.25rem;
      min-height: 1.1em;
    }

    .sync-status.success { color: #059669; }
    .sync-status.error { color: #dc2626; }

    /* Export button */
    .export-btn {
      padding: 0.35rem 0.75rem;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      background: #fff;
      color: #374151;
      font-size: 0.78rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s ease;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
    }

    .export-btn:hover {
      border-color: #3b82f6;
      color: #3b82f6;
    }

    .section-header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }

    /* Footer */
    footer {
      margin-top: 2.5rem;
      text-align: center;
      color: #9ca3af;
      font-size: 0.75rem;
    }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div class="header-row">
        <div>
          <h1>WARP Toggle-Off Dashboard</h1>
          <p>Monitoring WARP client compliance across your Zero Trust organization</p>
        </div>
        <div>
          <button class="sync-btn" id="sync-btn">
            <svg class="sync-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M2.5 8a5.5 5.5 0 0 1 9.3-3.95M13.5 8a5.5 5.5 0 0 1-9.3 3.95"/>
              <path d="M11.5 1.5v3h3M4.5 14.5v-3h-3"/>
            </svg>
            Sync Now
          </button>
          <div class="sync-status" id="sync-status"></div>
        </div>
      </div>
    </header>

    <!-- Period Selector -->
    <div class="period-selector" id="period-selector">
      ${periodButtons(PERIODS, data.currentPeriod)}
    </div>

    <!-- Summary Cards -->
    <div class="summary-grid" id="summary-grid">
      ${summaryCards(data.summary, PERIODS)}
    </div>

    <!-- Main Content -->
    <div class="content-grid">
      <!-- Events Table -->
      <div class="section" id="events-section">
        <div class="section-header">
          <div class="section-header-row">
            <h2>Toggle-Off Events</h2>
            <button class="export-btn" id="export-btn">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M8 2v8M8 10l-3-3M8 10l3-3M3 13h10"/>
              </svg>
              Export CSV
            </button>
          </div>
        </div>
        <div class="section-body" id="events-body">
          ${eventsTable(data.events)}
        </div>
        ${paginationControls(data.pagination)}
      </div>

      <!-- Top Offenders -->
      <div class="section" id="offenders-section">
        <div class="section-header">
          <h2>Top 5 Offenders</h2>
        </div>
        <div class="section-body" id="offenders-body">
          ${offendersList(data.topOffenders)}
        </div>
      </div>
    </div>

    <footer>
      Data synced hourly from Cloudflare DEX API. Retention: 30 days.
    </footer>
  </div>

  <script>
    (function() {
      // State
      let currentPeriod = "${data.currentPeriod}";
      let currentPage = ${data.pagination.page};

      // Convert all UTC timestamps to local timezone on load
      function convertTimestamps() {
        document.querySelectorAll(".timestamp").forEach(function(el) {
          const utc = el.getAttribute("data-utc");
          if (utc) {
            try {
              const date = new Date(utc);
              el.textContent = new Intl.DateTimeFormat(undefined, {
                year: "numeric",
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                timeZoneName: "short"
              }).format(date);
            } catch(e) { /* keep UTC string */ }
          }
        });
      }
      convertTimestamps();

      // Escape HTML for safe injection
      function esc(str) {
        var d = document.createElement("div");
        d.textContent = str || "";
        return d.innerHTML;
      }

      // Fetch helpers
      function fetchJSON(url) {
        return fetch(url).then(function(r) { return r.json(); });
      }

      // Update summary cards
      function updateSummary(data) {
        var keys = Object.keys(data);
        for (var i = 0; i < keys.length; i++) {
          var el = document.getElementById("summary-" + keys[i]);
          if (el) el.textContent = data[keys[i]];
        }
      }

      // Update events table
      function updateEvents(result) {
        var eventsBody = document.getElementById("events-body");
        var eventsSection = document.getElementById("events-section");

        if (!result.events || result.events.length === 0) {
          eventsBody.innerHTML = '<div class="empty-state">No toggle-off events for this period.</div>';
          // Remove pagination
          var oldPag = eventsSection.querySelector(".pagination");
          if (oldPag) oldPag.remove();
          return;
        }

        var rows = "";
        for (var i = 0; i < result.events.length; i++) {
          var e = result.events[i];
          rows += '<tr>'
            + '<td>' + esc(e.user_email) + '</td>'
            + '<td class="mono">' + esc(e.device_id) + '</td>'
            + '<td>' + esc(e.hostname || "\\u2014") + '</td>'
            + '<td>' + esc(e.serial_number || "\\u2014") + '</td>'
            + '<td class="timestamp" data-utc="' + esc(e.timestamp) + '">' + esc(e.timestamp) + '</td>'
            + '</tr>';
        }

        eventsBody.innerHTML = '<table>'
          + '<thead><tr>'
          + '<th>User Email</th><th>Device ID</th><th>Hostname</th><th>Serial Number</th><th>Timestamp</th>'
          + '</tr></thead>'
          + '<tbody id="events-tbody">' + rows + '</tbody></table>';

        // Update pagination
        var pag = result.pagination;
        var oldPag = eventsSection.querySelector(".pagination");
        if (oldPag) oldPag.remove();

        if (pag.total_pages > 1) {
          var pagHtml = '<div class="pagination">'
            + '<button id="prev-page" class="page-btn"' + (pag.page <= 1 ? ' disabled' : '') + '>Previous</button>'
            + '<span class="page-info">Page <span id="current-page">' + pag.page + '</span> of <span id="total-pages">' + pag.total_pages + '</span></span>'
            + '<button id="next-page" class="page-btn"' + (pag.page >= pag.total_pages ? ' disabled' : '') + '>Next</button>'
            + '</div>';
          eventsSection.insertAdjacentHTML("beforeend", pagHtml);
          bindPagination();
        }

        currentPage = pag.page;
        convertTimestamps();
      }

      // Update top offenders
      function updateOffenders(result) {
        var body = document.getElementById("offenders-body");
        if (!result.offenders || result.offenders.length === 0) {
          body.innerHTML = '<div class="empty-state">No offenders for this period.</div>';
          return;
        }

        var html = '<ol class="offenders-list" id="offenders-list">';
        for (var i = 0; i < result.offenders.length; i++) {
          var o = result.offenders[i];
          html += '<li>'
            + '<span class="offender-rank">' + (i + 1) + '</span>'
            + '<span class="offender-email">' + esc(o.user_email) + '</span>'
            + '<span class="offender-count">' + o.event_count + ' event' + (o.event_count !== 1 ? 's' : '') + '</span>'
            + '</li>';
        }
        html += '</ol>';
        body.innerHTML = html;
      }

      // Load data for a period
      function loadPeriod(period, page) {
        page = page || 1;
        currentPeriod = period;
        currentPage = page;

        // Update active button
        document.querySelectorAll(".period-btn").forEach(function(btn) {
          btn.classList.toggle("active", btn.getAttribute("data-period") === period);
        });

        // Set loading state
        var eventsSection = document.getElementById("events-section");
        var offendersSection = document.getElementById("offenders-section");
        eventsSection.classList.add("loading");
        offendersSection.classList.add("loading");

        // Fetch all three in parallel
        Promise.all([
          fetchJSON("/api/summary"),
          fetchJSON("/api/events?period=" + period + "&page=" + page),
          fetchJSON("/api/top-offenders?period=" + period)
        ]).then(function(results) {
          if (results[0].success) updateSummary(results[0].data);
          if (results[1].success) updateEvents(results[1].data);
          if (results[2].success) updateOffenders(results[2].data);

          eventsSection.classList.remove("loading");
          offendersSection.classList.remove("loading");
        }).catch(function(err) {
          console.error("Failed to load data:", err);
          eventsSection.classList.remove("loading");
          offendersSection.classList.remove("loading");
        });
      }

      // Bind period buttons
      document.getElementById("period-selector").addEventListener("click", function(e) {
        var btn = e.target.closest(".period-btn");
        if (btn) {
          var period = btn.getAttribute("data-period");
          if (period) loadPeriod(period, 1);
        }
      });

      // Bind pagination
      function bindPagination() {
        var prev = document.getElementById("prev-page");
        var next = document.getElementById("next-page");
        if (prev) {
          prev.addEventListener("click", function() {
            if (currentPage > 1) loadPeriod(currentPeriod, currentPage - 1);
          });
        }
        if (next) {
          next.addEventListener("click", function() {
            loadPeriod(currentPeriod, currentPage + 1);
          });
        }
      }
      bindPagination();

      // Sync Now button
      var syncBtn = document.getElementById("sync-btn");
      var syncStatus = document.getElementById("sync-status");

      syncBtn.addEventListener("click", function() {
        if (syncBtn.disabled) return;

        syncBtn.disabled = true;
        syncBtn.classList.add("syncing");
        syncStatus.textContent = "Syncing...";
        syncStatus.className = "sync-status";

        fetch("/api/sync", { method: "POST" })
          .then(function(r) { return r.json(); })
          .then(function(result) {
            syncBtn.disabled = false;
            syncBtn.classList.remove("syncing");

            if (result.success) {
              syncStatus.textContent = "Sync complete";
              syncStatus.className = "sync-status success";
              // Reload current view with fresh data
              loadPeriod(currentPeriod, currentPage);
            } else {
              syncStatus.textContent = result.error || "Sync failed";
              syncStatus.className = "sync-status error";
            }

            // Clear status after 5 seconds
            setTimeout(function() {
              syncStatus.textContent = "";
              syncStatus.className = "sync-status";
            }, 5000);
          })
          .catch(function(err) {
            syncBtn.disabled = false;
            syncBtn.classList.remove("syncing");
            syncStatus.textContent = "Sync failed — network error";
            syncStatus.className = "sync-status error";
            console.error("Sync failed:", err);

            setTimeout(function() {
              syncStatus.textContent = "";
              syncStatus.className = "sync-status";
            }, 5000);
          });
      });

      // Export CSV button
      document.getElementById("export-btn").addEventListener("click", function() {
        window.location.href = "/api/export?period=" + encodeURIComponent(currentPeriod);
      });
    })();
  </script>
</body>
</html>`;
}
