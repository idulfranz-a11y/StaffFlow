// ============================================
// ADMIN DASHBOARD STATISTICS
// ============================================

// ============================================
// ADMIN DASHBOARD STATISTICS
// ============================================

async function loadDashboardStats() {
  try {
    const response = await fetch("/api/admin/dashboard-stats", {
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error("Failed to load dashboard statistics.");
    }

    const workers = await response.json();

    console.log("Dashboard statistics:", workers);

    // Update dashboard cards
    document.querySelector("#box1 .value").textContent = workers.employees;
    document.querySelector("#box2 .value").textContent = workers.managers;
    document.querySelector("#box3 .value").textContent = workers.pending;
    document.querySelector("#box4 .value").textContent = workers.inactive;

    // Update total accounts
    document.getElementById("overview-total").textContent =
      workers.total_accounts;

    // Calculate percentages
    const total = workers.total_accounts;

    const calculatePercentage = (count) => {
      return total > 0 ? ((count / total) * 100).toFixed(1) + "%" : "0%";
    };

    document.getElementById("employees-percentage").textContent =
      calculatePercentage(workers.employees);

    document.getElementById("managers-percentage").textContent =
      calculatePercentage(workers.managers);

    document.getElementById("pending-percentage").textContent =
      calculatePercentage(workers.pending);

    document.getElementById("inactive-percentage").textContent =
      calculatePercentage(workers.inactive);

    // Calculate chart proportions
    const chartTotal =
      workers.employees + workers.managers + workers.pending + workers.inactive;

    const calculateBarWidth = (count) => {
      return chartTotal > 0 ? `${(count / chartTotal) * 100}%` : "0%";
    };

    // Update chart widths
    document.querySelector(".bar.employees").style.width = calculateBarWidth(
      workers.employees,
    );

    document.querySelector(".bar.managers").style.width = calculateBarWidth(
      workers.managers,
    );

    document.querySelector(".bar.pending").style.width = calculateBarWidth(
      workers.pending,
    );

    document.querySelector(".bar.inactive").style.width = calculateBarWidth(
      workers.inactive,
    );
  } catch (error) {
    console.error("Dashboard statistics error:", error);
  }
}

// Load dashboard statistics
// Load dashboard statistics only on the dashboard page
if (document.querySelector(".worker-bar")) {
  loadDashboardStats();
}

// ============================================
// MANAGE ACCOUNTS
// ============================================

const accountList = document.getElementById("accounts-list");

if (accountList) {
  const accountTemplate = document.getElementById("account-template");

  const prevPage = document.getElementById("prev-page");
  const nextPage = document.getElementById("next-page");
  const pageIndicator = document.getElementById("page-indicator");

  const searchInput = document.getElementById("accounts-search");
  const accountCount = document.getElementById("account-count");

  const allButton = document.getElementById("btn-all");
  const adminButton = document.getElementById("btn-admin");
  const managerButton = document.getElementById("btn-manager");
  const employeeButton = document.getElementById("btn-employee");

  const diagram = document.getElementById("delete-dialog");
  const noDelete = document.getElementById("no-delete");
  const yesDelete = document.getElementById("yes-delete-acc");
  const deleteAccountName = document.getElementById("delete-account-name");

  // STATUS MODAL
  const statusDialog = document.getElementById("status-dialog");
  const statusDialogTitle = document.getElementById("status-dialog-title");
  const statusDialogMessage = document.getElementById("status-dialog-message");
  const cancelStatus = document.getElementById("cancel-status");
  const confirmStatus = document.getElementById("confirm-status");

  let selectedStatusAccountId = null;
  let selectedNewStatus = null;

  const accountsPerPage = 4;

  let allAccounts = [];
  let filteredAccounts = [];
  let accountCurrentPage = 1;
  let currentRole = "all";
  let selectedAccountId = null;

  // ============================================
  // DISPLAY ACCOUNTS
  // ============================================

  function displayAccounts(accounts) {
    allAccounts = accounts;
    filterAccounts();
  }

  // ============================================
  // FILTER ACCOUNTS
  // ============================================

  function filterAccounts() {
    const searchValue = searchInput.value.toLowerCase().trim();

    filteredAccounts = allAccounts.filter((account) => {
      const fullName =
        `${account.first_name} ${account.last_name}`.toLowerCase();

      const matchesSearch =
        fullName.includes(searchValue) ||
        String(account.id_number).toLowerCase().includes(searchValue);

      const matchesRole =
        currentRole === "all" || account.role.toLowerCase() === currentRole;

      return matchesSearch && matchesRole;
    });

    accountCurrentPage = 1;
    renderAccounts();
  }

  // ============================================
  // UPDATE ACTIVE FILTER BUTTON
  // ============================================

  function updateActiveButton(activeButton) {
    [allButton, adminButton, managerButton, employeeButton].forEach((button) =>
      button.classList.remove("active"),
    );

    activeButton.classList.add("active");
  }

  // ============================================
  // RENDER ACCOUNTS
  // ============================================

  function renderAccounts() {
    const totalPages = Math.max(
      1,
      Math.ceil(filteredAccounts.length / accountsPerPage),
    );

    accountCurrentPage = Math.min(accountCurrentPage, totalPages);

    const start = (accountCurrentPage - 1) * accountsPerPage;
    const visibleAccounts = filteredAccounts.slice(
      start,
      start + accountsPerPage,
    );

    accountList.querySelectorAll(".account-row").forEach((row) => {
      row.remove();
    });

    visibleAccounts.forEach((account) => {
      const clone = accountTemplate.content.cloneNode(true);

      const initials = clone.querySelector(".account-initials");
      const name = clone.querySelector(".account-name");
      const role = clone.querySelector(".account-role");
      const status = clone.querySelector(".account-status");

      const toggleButton = clone.querySelector(".toggle-status-btn");
      const deleteButton = clone.querySelector(".delete-account-btn");

      const accountStatus = String(account.status || "").toLowerCase();

      initials.textContent = `${account.first_name[0]}${account.last_name[0]}`;

      name.textContent = `${account.first_name} ${account.last_name}`;
      role.textContent = account.role;
      status.textContent = accountStatus || "Unknown";

      // Store account ID on the buttons.
      toggleButton.dataset.id = account.id;
      deleteButton.dataset.id = account.id;

      // ACTIVE / INACTIVE BUTTON
      if (accountStatus === "active") {
        toggleButton.textContent = "Deactivate";
        toggleButton.dataset.status = "inactive";
      } else if (accountStatus === "inactive") {
        toggleButton.textContent = "Restore";
        toggleButton.dataset.status = "active";
      } else {
        // Pending and rejected accounts cannot be
        // deactivated or restored from this page.
        toggleButton.remove();
      }

      // Prevent actions on the currently logged-in admin.
      const isCurrentUser = String(account.id) === String(window.currentUserId);

      if (isCurrentUser) {
        toggleButton.disabled = true;
        deleteButton.disabled = true;
        toggleButton.title = "You cannot deactivate your own account.";
        deleteButton.title = "You cannot delete your own account.";
      }

      accountList.appendChild(clone);
    });

    accountCount.textContent = filteredAccounts.length;
    pageIndicator.textContent = `${accountCurrentPage} / ${totalPages}`;

    prevPage.disabled = accountCurrentPage === 1;
    nextPage.disabled = accountCurrentPage === totalPages;
  }

  // ============================================
  // LOAD ACCOUNTS
  // ============================================

  async function loadAccounts() {
    try {
      const response = await fetch("/api/users", {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to load accounts.");
      }

      const accounts = await response.json();
      displayAccounts(accounts);
    } catch (error) {
      console.error("Error loading accounts:", error);
    }
  }

  // ============================================
  // DEACTIVATE / RESTORE ACCOUNT
  // ============================================

  // ============================================
  // OPEN DEACTIVATE / RESTORE MODAL
  // ============================================

  accountList.addEventListener("click", (event) => {
    const toggleButton = event.target.closest(".toggle-status-btn");

    if (!toggleButton) return;

    selectedStatusAccountId = toggleButton.dataset.id;
    selectedNewStatus = toggleButton.dataset.status;

    const account = allAccounts.find(
      (item) => String(item.id) === String(selectedStatusAccountId),
    );

    if (!account) return;

    const fullName = `${account.first_name} ${account.last_name}`;

    if (selectedNewStatus === "inactive") {
      statusDialogTitle.textContent = "Deactivate account?";
      statusDialogMessage.textContent = `Are you sure you want to deactivate ${fullName}? This account will no longer be able to log in.`;

      confirmStatus.textContent = "Deactivate";
    } else {
      statusDialogTitle.textContent = "Restore account?";
      statusDialogMessage.textContent = `Are you sure you want to restore ${fullName}? This account will be able to log in again.`;

      confirmStatus.textContent = "Restore";
    }

    statusDialog.showModal();
  });

  // ============================================
  // CANCEL STATUS ACTION
  // ============================================

  cancelStatus.addEventListener("click", () => {
    statusDialog.close();

    selectedStatusAccountId = null;
    selectedNewStatus = null;
  });

  // ============================================
  // CONFIRM DEACTIVATE / RESTORE
  // ============================================

  confirmStatus.addEventListener("click", async () => {
    if (!selectedStatusAccountId || !selectedNewStatus) return;

    confirmStatus.disabled = true;

    try {
      const response = await fetch(
        `/api/users/${selectedStatusAccountId}/status`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: selectedNewStatus,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update account.");
      }

      statusDialog.close();

      selectedStatusAccountId = null;
      selectedNewStatus = null;

      await loadAccounts();
    } catch (error) {
      console.error("Account status error:", error);
      statusDialogMessage.textContent = error.message;
    } finally {
      confirmStatus.disabled = false;
    }
  });

  // ============================================
  // OPEN DELETE DIALOG
  // ============================================

  accountList.addEventListener("click", (event) => {
    const deleteButton = event.target.closest(".delete-account-btn");

    if (!deleteButton) return;

    selectedAccountId = deleteButton.dataset.id;

    const account = allAccounts.find(
      (item) => String(item.id) === String(selectedAccountId),
    );

    if (deleteAccountName && account) {
      deleteAccountName.textContent = `${account.first_name} ${account.last_name}`;
    }

    diagram.showModal();
  });

  // ============================================
  // CANCEL DELETE
  // ============================================

  noDelete.addEventListener("click", () => {
    selectedAccountId = null;
    diagram.close();
  });

  // ============================================
  // CONFIRM DELETE
  // ============================================

  yesDelete.addEventListener("click", async () => {
    if (!selectedAccountId) return;

    try {
      const response = await fetch(`/api/users/${selectedAccountId}`, {
        method: "DELETE",
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to delete account.");
      }

      alert(data.message);

      selectedAccountId = null;
      diagram.close();

      await loadAccounts();
    } catch (error) {
      console.error("Account deletion error:", error);
      alert(error.message);
    }
  });

  // ============================================
  // SEARCH
  // ============================================

  searchInput.addEventListener("input", filterAccounts);

  // ============================================
  // ROLE FILTERS
  // ============================================

  allButton.addEventListener("click", () => {
    currentRole = "all";
    updateActiveButton(allButton);
    filterAccounts();
  });

  adminButton.addEventListener("click", () => {
    currentRole = "admin";
    updateActiveButton(adminButton);
    filterAccounts();
  });

  managerButton.addEventListener("click", () => {
    currentRole = "manager";
    updateActiveButton(managerButton);
    filterAccounts();
  });

  employeeButton.addEventListener("click", () => {
    currentRole = "employee";
    updateActiveButton(employeeButton);
    filterAccounts();
  });

  // ============================================
  // PAGINATION
  // ============================================

  prevPage.addEventListener("click", () => {
    if (accountCurrentPage > 1) {
      accountCurrentPage--;
      renderAccounts();
    }
  });

  nextPage.addEventListener("click", () => {
    const totalPages = Math.ceil(filteredAccounts.length / accountsPerPage);

    if (accountCurrentPage < totalPages) {
      accountCurrentPage++;
      renderAccounts();
    }
  });

  // INITIAL LOAD
  loadAccounts();
}
