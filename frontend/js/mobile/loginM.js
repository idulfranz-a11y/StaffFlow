// ============================================
// STAFFFLOW MOBILE LOGIN
// ============================================

// GET LOGIN ELEMENTS
const employeeId = document.getElementById("idNumber");
const password = document.getElementById("password");
const togglePassword = document.getElementById("eye-icon");
const loginButton = document.getElementById("signin");
const loginMessage = document.getElementById("loginMessage");

// LOGIN DIALOG ELEMENTS
const loginErrorDialog = document.getElementById("loginErrorDialog");
const tryAgainBtn = document.getElementById("tryAgainBtn");

const emptyFieldsDialog = document.getElementById("emptyFieldsDialog");
const emptyFieldsBtn = document.getElementById("emptyFieldsBtn");

// ============================================
// PASSWORD VISIBILITY
// ============================================

togglePassword.addEventListener("click", function () {
  const isPassword = password.type === "password";

  password.type = isPassword ? "text" : "password";

  togglePassword.innerHTML = isPassword
    ? '<i data-lucide="eye-off"></i>'
    : '<i data-lucide="eye"></i>';

  lucide.createIcons();
});

// ============================================
// LOGIN ERROR DIALOGS
// ============================================

function showLoginError() {
  loginErrorDialog.hidden = false;
  tryAgainBtn.focus();
}

function closeLoginError() {
  loginErrorDialog.hidden = true;
  password.focus();
}

function showEmptyFieldsError() {
  emptyFieldsDialog.hidden = false;
  emptyFieldsBtn.focus();
}

function closeEmptyFieldsError() {
  emptyFieldsDialog.hidden = true;

  if (!employeeId.value.trim()) {
    employeeId.focus();
  } else {
    password.focus();
  }
}

// DIALOG BUTTON EVENTS
tryAgainBtn.addEventListener("click", closeLoginError);
emptyFieldsBtn.addEventListener("click", closeEmptyFieldsError);

// ============================================
// LOGIN AUTHENTICATION
// ============================================

loginButton.addEventListener("click", async function () {
  const idNumber = employeeId.value.trim();
  const passwordValue = password.value;

  loginMessage.textContent = "";

  // CHECK EMPTY FIELDS
  if (!idNumber || !passwordValue) {
    showEmptyFieldsError();
    return;
  }

  loginButton.disabled = true;

  try {
    const response = await fetch("/api/login", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        id_number: idNumber,
        password: passwordValue,
      }),
    });

    const data = await response.json();

    // HANDLE LOGIN ERRORS
    if (!response.ok) {
      if (response.status === 401) {
        showLoginError();
      } else {
        loginMessage.textContent =
          data.message || "Something went wrong. Please try again.";

        console.error("Login failed:", data.message);
      }

      return;
    }

    // ROLE-BASED REDIRECTION
    const role = data.user.role;

    let dashboardURL = "";

    if (role === "admin") {
      dashboardURL = "/layout/adminEnd/dashboared.html";
    } else if (role === "manager") {
      dashboardURL = "/layout/managerEnd/manager.html";
    } else if (role === "employee") {
      dashboardURL = "/layout/employeeEnd/employedash.html";
    } else {
      loginMessage.textContent = "Unrecognized account role.";
      console.error("Unrecognized account role:", role);
      return;
    }

    // PREVENT BACK NAVIGATION TO LOGIN
    window.location.replace(dashboardURL);
  } catch (error) {
    console.error("Login request failed:", error);

    loginMessage.textContent =
      "Unable to connect to the server. Please try again.";
  } finally {
    loginButton.disabled = false;
  }
});

console.log("StaffFlow Mobile Login Loaded");
