(function () {
  "use strict";

  var POLL_INTERVAL_MS = 10000;

  var badge = document.getElementById("connection-badge");
  var label = document.getElementById("connection-label");
  var lastReceivedEl = document.getElementById("last-received");
  var panesGrid = document.getElementById("panes-grid");
  var docsTbody = document.getElementById("docs-tbody");

  var controlToggleBtn = document.getElementById("control-toggle-btn");
  var controlIntervalSelect = document.getElementById("control-interval-select");
  var controlTriggerBtn = document.getElementById("control-trigger-btn");
  var controlStatusEl = document.getElementById("control-status");

  var pollTimer = null;
  var eventSource = null;

  // Tracks which agent the control bar currently targets, so button clicks
  // know which agentId to PATCH/POST against.
  var currentAgentId = null;
  // Avoids clobbering the <select> while the user has it open/mid-change.
  var intervalSelectFocused = false;

  if (controlIntervalSelect) {
    controlIntervalSelect.addEventListener("focus", function () {
      intervalSelectFocused = true;
    });
    controlIntervalSelect.addEventListener("blur", function () {
      intervalSelectFocused = false;
    });
  }

  function controlUrl(agentId, suffix) {
    return (
      window.MULTI_DASH_API_URL + "/api/agents/" + encodeURIComponent(agentId) + "/control" + (suffix || "")
    );
  }

  function renderControl(agentId, control) {
    currentAgentId = agentId || null;

    if (!agentId || !control) {
      controlToggleBtn.textContent = "-";
      controlToggleBtn.className = "";
      controlToggleBtn.disabled = true;
      controlTriggerBtn.disabled = true;
      controlIntervalSelect.disabled = true;
      controlStatusEl.textContent = "연결된 에이전트 없음";
      return;
    }

    controlToggleBtn.disabled = false;
    controlTriggerBtn.disabled = false;
    controlIntervalSelect.disabled = false;

    if (control.paused) {
      controlToggleBtn.textContent = "일시정지됨 (클릭하여 재개)";
      controlToggleBtn.className = "paused";
    } else {
      controlToggleBtn.textContent = "수집 중 (클릭하여 일시정지)";
      controlToggleBtn.className = "";
    }

    if (!intervalSelectFocused) {
      var intervalStr = String(control.intervalSeconds);
      var hasOption = Array.prototype.some.call(
        controlIntervalSelect.options,
        function (opt) {
          return opt.value === intervalStr;
        }
      );
      if (hasOption) {
        controlIntervalSelect.value = intervalStr;
      }
    }

    controlStatusEl.textContent = "트리거 횟수: " + control.triggerCount;
  }

  function patchControl(body) {
    if (!currentAgentId) return;
    fetch(controlUrl(currentAgentId), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
      .then(function (res) {
        if (!res.ok) throw new Error("control patch failed: " + res.status);
        return res.json();
      })
      .catch(function (err) {
        console.error("[dashboard] control update failed:", err);
        alert("제어 요청이 실패했습니다: " + err.message);
      });
  }

  function triggerCollection() {
    if (!currentAgentId) return;
    fetch(controlUrl(currentAgentId, "/trigger"), {
      method: "POST",
    })
      .then(function (res) {
        if (!res.ok) throw new Error("trigger failed: " + res.status);
        return res.json();
      })
      .catch(function (err) {
        console.error("[dashboard] trigger failed:", err);
        alert("트리거 요청이 실패했습니다: " + err.message);
      });
  }

  if (controlToggleBtn) {
    controlToggleBtn.addEventListener("click", function () {
      // Optimistically read the current "paused" state from button class.
      var isPaused = controlToggleBtn.className === "paused";
      patchControl({ paused: !isPaused });
    });
  }

  if (controlIntervalSelect) {
    controlIntervalSelect.addEventListener("change", function () {
      var seconds = Number(controlIntervalSelect.value);
      if (!seconds) return;
      patchControl({ intervalSeconds: seconds });
    });
  }

  if (controlTriggerBtn) {
    controlTriggerBtn.addEventListener("click", function () {
      triggerCollection();
    });
  }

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
      renderControl(null, null);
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
    renderControl(state.agentId, state.control);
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
