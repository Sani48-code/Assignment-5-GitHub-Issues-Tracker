const BASE_URL = "https://phi-lab-server.vercel.app/api/v1/lab";

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  handleLoginPage();
  handleIssuesPage();
});

function initTheme() {
  const themeToggle = document.getElementById("themeToggle");
  const savedTheme = localStorage.getItem("theme");

  if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
    if (themeToggle) themeToggle.textContent = "☀️";
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      document.body.classList.toggle("dark-mode");

      const isDark = document.body.classList.contains("dark-mode");
      localStorage.setItem("theme", isDark ? "dark" : "light");
      themeToggle.textContent = isDark ? "☀️" : "🌙";
    });
  }
}

function handleLoginPage() {
  const loginForm = document.getElementById("loginForm");
  if (!loginForm) return;

  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();
    const loginError = document.getElementById("loginError");

    if (username === "admin" && password === "admin123") {
      localStorage.setItem("isLoggedIn", "true");
      window.location.href = "issues.html";
    } else {
      loginError.textContent = "Invalid username or password.";
    }
  });
}

function handleIssuesPage() {
  const issuesContainer = document.getElementById("issuesContainer");
  if (!issuesContainer) return;

  const isLoggedIn = localStorage.getItem("isLoggedIn");

  if (isLoggedIn !== "true") {
    window.location.href = "index.html";
    return;
  }

  const logoutBtn = document.getElementById("logoutBtn");
  const tabButtons = document.querySelectorAll(".tab-btn");
  const searchBtn = document.getElementById("searchBtn");
  const searchInput = document.getElementById("searchInput");
  const issueCount = document.getElementById("issueCount");
  const loader = document.getElementById("loader");
  const modal = document.getElementById("issueModal");
  const closeModal = document.getElementById("closeModal");

  let allIssues = [];
  let currentTab = "all";

  logoutBtn.addEventListener("click", () => {
    localStorage.removeItem("isLoggedIn");
    window.location.href = "index.html";
  });

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabButtons.forEach((item) => item.classList.remove("active"));
      btn.classList.add("active");
      currentTab = btn.dataset.tab;
      renderFilteredIssues();
    });
  });

  searchBtn.addEventListener("click", () => {
    const value = searchInput.value.trim();
    if (value) {
      searchIssues(value);
    } else {
      loadAllIssues();
    }
  });

  searchInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      searchBtn.click();
    }
  });

  closeModal.addEventListener("click", () => {
    modal.classList.add("hidden");
  });

  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      modal.classList.add("hidden");
    }
  });

  async function loadAllIssues() {
    showLoader(true);

    try {
      const res = await fetch(`${BASE_URL}/issues`);
      const data = await res.json();

      allIssues = getIssuesArray(data);
      renderFilteredIssues();
    } catch (error) {
      issuesContainer.innerHTML = `<p class="error-text">Failed to load issues.</p>`;
      issueCount.textContent = 0;
      console.error(error);
    } finally {
      showLoader(false);
    }
  }

  async function searchIssues(query) {
    showLoader(true);

    try {
      const res = await fetch(
        `${BASE_URL}/issues/search?q=${encodeURIComponent(query)}`
      );
      const data = await res.json();

      allIssues = getIssuesArray(data);
      renderFilteredIssues();
    } catch (error) {
      issuesContainer.innerHTML = `<p class="error-text">Failed to search issues.</p>`;
      issueCount.textContent = 0;
      console.error(error);
    } finally {
      showLoader(false);
    }
  }

  function getIssuesArray(apiData) {
    if (Array.isArray(apiData)) return apiData;
    if (Array.isArray(apiData.data)) return apiData.data;
    if (Array.isArray(apiData.issues)) return apiData.issues;
    if (apiData.data && Array.isArray(apiData.data.issues)) return apiData.data.issues;
    return [];
  }

  function renderFilteredIssues() {
    let filtered = [...allIssues];

    if (currentTab === "open") {
      filtered = filtered.filter(
        (issue) => String(issue.status || "").toLowerCase() === "open"
      );
    } else if (currentTab === "closed") {
      filtered = filtered.filter(
        (issue) => String(issue.status || "").toLowerCase() === "closed"
      );
    }

    issueCount.textContent = filtered.length;

    if (!filtered.length) {
      issuesContainer.innerHTML = `<p>No issues found.</p>`;
      return;
    }

    issuesContainer.innerHTML = filtered
      .map((issue) => createIssueCard(issue))
      .join("");

    document.querySelectorAll(".issue-card").forEach((card) => {
      card.addEventListener("click", () => {
        const id = card.dataset.id;
        openIssueModal(id);
      });
    });
  }

  function createIssueCard(issue) {
    const status = String(issue.status || "").toLowerCase();
    const priority = String(issue.priority || "").toLowerCase();

    return `
      <div class="issue-card ${status}" data-id="${issue.id}">
        <div class="card-top">
          <span class="status-badge ${
            status === "open" ? "status-open" : "status-closed"
          }">
            ${issue.status || "N/A"}
          </span>
          <span class="priority-badge priority-${priority}">
            ${(issue.priority || "N/A").toUpperCase()}
          </span>
        </div>

        <h4 class="issue-title">${issue.title || "No title"}</h4>

        <p class="issue-desc">
          ${truncateText(issue.description || "No description available", 85)}
        </p>

        <div class="badges-row">
          <span class="category-badge">${issue.category || "No Category"}</span>
          <span class="label-badge">${issue.label || "No Label"}</span>
        </div>

        <div class="card-footer">
          <p>#${issue.id || "N/A"} by <strong>${issue.author || "Unknown"}</strong></p>
          <p>${formatDate(issue.createdAt)}</p>
        </div>
      </div>
    `;
  }

  async function openIssueModal(id) {
    showLoader(true);

    try {
      const res = await fetch(`${BASE_URL}/issue/${id}`);
      const data = await res.json();

      const issue = data.data || data.issue || data;
      const status = String(issue.status || "").toLowerCase();

      document.getElementById("modalBody").innerHTML = `
        <h2 class="modal-title">${issue.title || "No title"}</h2>

        <div class="modal-meta">
          <span class="status-badge ${
            status === "open" ? "status-open" : "status-closed"
          }">
            ${issue.status || "N/A"}
          </span>
          <span class="category-badge">${issue.category || "No Category"}</span>
          <span class="label-badge">${issue.label || "No Label"}</span>
        </div>

        <p class="modal-desc">
          ${issue.description || "No description available"}
        </p>

        <div class="modal-grid">
          <div class="modal-grid-item">
            Assignee:
            <strong>${issue.assignee || issue.author || "Not assigned"}</strong>
          </div>

          <div class="modal-grid-item">
            Priority:
            <strong>${(issue.priority || "N/A").toUpperCase()}</strong>
          </div>

          <div class="modal-grid-item">
            Status:
            <strong>${issue.status || "N/A"}</strong>
          </div>

          <div class="modal-grid-item">
            Category:
            <strong>${issue.category || "N/A"}</strong>
          </div>

          <div class="modal-grid-item">
            Label:
            <strong>${issue.label || "N/A"}</strong>
          </div>

          <div class="modal-grid-item">
            Author:
            <strong>${issue.author || "Unknown"}</strong>
          </div>

          <div class="modal-grid-item">
            Issue ID:
            <strong>#${issue.id || "N/A"}</strong>
          </div>

          <div class="modal-grid-item">
            Created At:
            <strong>${formatDate(issue.createdAt)}</strong>
          </div>
        </div>
      `;

      modal.classList.remove("hidden");
    } catch (error) {
      console.error(error);
      alert("Failed to load issue details.");
    } finally {
      showLoader(false);
    }
  }

  function showLoader(show) {
    if (show) {
      loader.classList.remove("hidden");
      issuesContainer.classList.add("hidden");
    } else {
      loader.classList.add("hidden");
      issuesContainer.classList.remove("hidden");
    }
  }

  function truncateText(text, limit) {
    return text.length > limit ? text.slice(0, limit) + "..." : text;
  }

  function formatDate(dateString) {
    if (!dateString) return "No date";
    const date = new Date(dateString);
    if (isNaN(date)) return dateString;
    return date.toLocaleDateString();
  }

  loadAllIssues();
}