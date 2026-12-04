// ============================================
// PASSWORD VISIBILITY
// ============================================

const password = document.getElementById("password");
const togglePassword = document.getElementById("eye-icon");

togglePassword.addEventListener("click", function () {
  if (password.type === "password") {
    password.type = "text";
  } else {
    password.type = "password";
  }
});

console.log("dong rene");

// ============================================
// SIGN UP / SIGN IN ANIMATION
// ============================================

const signup = document.getElementById("clickSignUP");
const signin = document.getElementById("clickSignIn");
const signupBorder = document.querySelector(".signup-border");

const legitSignUp = document.getElementById("legitNaSignUp");
const legitSignIn = document.getElementById("signin");

const fillup = document.getElementById("fillup");
const dontacc = document.getElementById("description");
const readytomanage = document.getElementById("readytomanage");

const rightside = document.querySelector(".rightside");
const leftside = document.querySelector(".leftside");

// ============================================
// SIGN UP
// ============================================

signup.addEventListener("click", function () {
  signupBorder.classList.remove("reverse-animate");
  void signupBorder.offsetWidth;

  signupBorder.classList.add("animate");
  signupBorder.classList.add("signup-position");

  signup.style.zIndex = "-3";
  legitSignUp.style.zIndex = "3";
  legitSignIn.style.zIndex = "-3";
  signin.style.zIndex = "3";

  dontacc.style.visibility = "hidden";
  readytomanage.style.visibility = "hidden";

  rightside.style.visibility = "visible";
  leftside.style.visibility = "hidden";
});

// ============================================
// SIGN IN
// ============================================

signin.addEventListener("click", function () {
  signupBorder.classList.remove("animate");
  void signupBorder.offsetWidth;

  signupBorder.classList.add("reverse-animate");
  signupBorder.classList.remove("signup-position");

  signin.style.backgroundColor = "#2e8b57";
  signup.style.backgroundColor = "#3aac6c";

  signup.style.zIndex = "3";
  legitSignUp.style.zIndex = "-3";
  legitSignIn.style.zIndex = "3";
  signin.style.zIndex = "-3";

  dontacc.style.visibility = "visible";
  readytomanage.style.visibility = "visible";

  rightside.style.visibility = "hidden";
  leftside.style.visibility = "visible";
});

// ============================================
// LOGIN ELEMENTS
// ============================================

const employeeId = document.getElementById("idNumber");
const loginPassword = document.getElementById("password");
const loginButton = document.getElementById("signin");

// ============================================
// LOGIN ERROR DIALOGS
// ============================================

const loginErrorDialog = document.getElementById("loginErrorDialog");
const tryAgainBtn = document.getElementById("tryAgainBtn");

const emptyFieldsDialog = document.getElementById("emptyFieldsDialog");
const emptyFieldsBtn = document.getElementById("emptyFieldsBtn");

// Show incorrect credentials dialog
function showLoginError() {
  loginErrorDialog.hidden = false;
  tryAgainBtn.focus();
}

// Close incorrect credentials dialog
function closeLoginError() {
  loginErrorDialog.hidden = true;
  loginPassword.focus();
}

// Show empty fields dialog
function showEmptyFieldsError() {
  emptyFieldsDialog.hidden = false;
  emptyFieldsBtn.focus();
}

// Close empty fields dialog
function closeEmptyFieldsError() {
  emptyFieldsDialog.hidden = true;

  if (!employeeId.value.trim()) {
    employeeId.focus();
  } else {
    loginPassword.focus();
  }
}

// Dialog button events
tryAgainBtn.addEventListener("click", closeLoginError);
emptyFieldsBtn.addEventListener("click", closeEmptyFieldsError);

// ============================================
// LOGIN LOGIC
// ============================================

loginButton.addEventListener("click", async function () {
  const idNumber = employeeId.value.trim();
  const passwordValue = loginPassword.value;

  // Check empty fields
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

    // ============================================
    // HANDLE UNSUCCESSFUL LOGIN
    // ============================================

    if (!response.ok) {
      if (response.status === 401) {
        showLoginError();
      } else {
        console.error("Login failed:", data.message || "Unknown server error");
      }

      return;
    }

    // ============================================
    // SUCCESSFUL LOGIN - ROLE REDIRECTION
    // ============================================

    const role = data.user.role;

    let dashboardURL = "";

    if (role === "admin") {
      dashboardURL = "/layout/adminEnd/dashboared.html";
    } else if (role === "manager") {
      dashboardURL = "/layout/managerEnd/manager.html";
    } else if (role === "employee") {
      dashboardURL = "/layout/employeeEnd/employedash.html";
    } else {
      console.error("Unrecognized account role:", role);
      return;
    }

    // Replace login history instead of adding a new entry
    window.location.replace(dashboardURL);
  } catch (error) {
    console.error("Login request failed:", error);
  } finally {
    loginButton.disabled = false;
  }
});
