(function () {
  "use strict";

  var POLL_INTERVAL_MS = 10000;

  var badge = document.getElementById("connection-badge");
  var label = document.getElementById("connection-label");
  var lastReceivedEl = document.getElementById("last-received");
  var panesGrid = document.getElementById("panes-grid");
  var docsTbody = document.getElementById("docs-tbody");

  var pollTimer = null;
  var eventSource = null;

  function setConnected(connected) {
    if (connected) {
      badge.className = "badge connected";
      label.textContent = "연결됨";
    } else {
      badge.className = "badge disconnected";
      label.textContent = "연결 끊김";
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function renderPanes(panes) {
    if (!panes || panes.length === 0) {
      panesGrid.innerHTML = '<div class="pane-empty">패널 데이터가 없습니다.</div>';
      return;
    }
    var html = panes
      .map(function (pane) {
        return (
          '<div class="pane-card">' +
          '<div class="pane-card-header"><span>' +
          escapeHtml(pane.title || "pane " + pane.index) +
          "</span><span>#" +
          pane.index +
          "</span></div>" +
          "<pre>" +
          escapeHtml(pane.content || "") +
          "</pre>" +
          "</div>"
        );
      })
      .join("");
    panesGrid.innerHTML = html;
  }

  function renderDocs(docs) {
    if (!docs || docs.length === 0) {
      docsTbody.innerHTML =
        '<tr class="empty-row"><td colspan="3">문서 파일이 없습니다.</td></tr>';
      return;
    }
    var html = docs
      .map(function (doc) {
        return (
          "<tr>" +
          "<td>" +
          escapeHtml(doc.name) +
          "</td>" +
          "<td>" +
          escapeHtml(new Date(doc.modifiedAt).toLocaleString()) +
          "</td>" +
          "<td>" +
          formatBytes(doc.sizeBytes) +
          "</td>" +
          "</tr>"
        );
      })
      .join("");
    docsTbody.innerHTML = html;
  }

  function renderState(state) {
    if (!state) {
      panesGrid.innerHTML = '<div class="pane-empty">연결된 에이전트 없음</div>';
      docsTbody.innerHTML =
        '<tr class="empty-row"><td colspan="3">연결된 에이전트 없음</td></tr>';
      lastReceivedEl.textContent = "마지막 수신: -";
      return;
    }
    renderPanes(state.panes);
    renderDocs(state.docs);
    lastReceivedEl.textContent =
      "마지막 수신: " +
      (state.lastReceivedAt
        ? new Date(state.lastReceivedAt).toLocaleString()
        : "-") +
      (state.isStale ? "  (stale)" : "");
  }

  function renderAgentsList(agentsListResponse) {
    var agents = agentsListResponse && agentsListResponse.agents;
    if (!agents || agents.length === 0) {
      renderState(null);
      return;
    }
    renderState(agents[0]);
  }

  function startPolling() {
    if (pollTimer) return;
    setConnected(false);
    pollTimer = setInterval(function () {
      fetch(window.MULTI_DASH_API_URL + "/api/agents")
        .then(function (res) {
          if (!res.ok) throw new Error("bad response");
          return res.json();
        })
        .then(function (data) {
          renderAgentsList(data);
        })
        .catch(function () {
          // swallow; will retry on next interval
        });
    }, POLL_INTERVAL_MS);

    // Fetch immediately once so the UI isn't empty while polling.
    fetch(window.MULTI_DASH_API_URL + "/api/agents")
      .then(function (res) {
        return res.json();
      })
      .then(renderAgentsList)
      .catch(function () {});
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function connectSse() {
    try {
      eventSource = new EventSource(window.MULTI_DASH_API_URL + "/events");
    } catch (e) {
      startPolling();
      return;
    }

    eventSource.addEventListener("state", function (event) {
      setConnected(true);
      stopPolling();
      try {
        var data = JSON.parse(event.data);
        renderAgentsList(data);
      } catch (e) {
        // ignore parse errors
      }
    });

    eventSource.onerror = function () {
      setConnected(false);
      startPolling();
    };

    eventSource.onopen = function () {
      setConnected(true);
      stopPolling();
    };
  }

  connectSse();
})();
