// ============================================
// STAFFFLOW MOBILE SIGNUP
// ============================================

// GET SIGNUP ELEMENTS
const firstName = document.getElementById("firstName");
const lastName = document.getElementById("lastName");
const employeeId = document.getElementById("id");
const password = document.getElementById("rightPassword");
const accountRole = document.getElementById("selec-role");
const signupButton = document.getElementById("legitNaSignUp");

// SIGNUP DIALOG ELEMENTS
const signupDialog = document.getElementById("signupDialog");
const signupDialogTitle = document.getElementById("signupDialogTitle");
const signupDialogMessage = document.getElementById("signupDialogMessage");
const signupDialogBtn = document.getElementById("signupDialogBtn");

// ============================================
// SIGNUP DIALOG
// ============================================

function showSignupDialog(title, message, onClose = null) {
  signupDialogTitle.textContent = title;
  signupDialogMessage.textContent = message;

  signupDialog.hidden = false;
  signupDialogBtn.focus();

  signupDialogBtn.onclick = function () {
    signupDialog.hidden = true;

    if (onClose) {
      onClose();
    }
  };
}

// ============================================
// SIGNUP VALIDATION
// ============================================

function validateSignup() {
  const first = firstName.value.trim();
  const last = lastName.value.trim();
  const id = employeeId.value.trim();
  const pass = password.value;
  const role = accountRole.value;

  if (!first || !last || !id || !pass || !role) {
    showSignupDialog(
      "Missing Information",
      "Please complete all fields before signing up.",
    );

    return false;
  }

  if (pass.length < 6) {
    showSignupDialog(
      "Weak Password",
      "Your password must contain at least 6 characters.",
    );

    password.focus();
    return false;
  }

  return true;
}

// ============================================
// SIGNUP AUTHENTICATION
// ============================================

signupButton.addEventListener("click", async function () {
  // VALIDATE INPUTS
  if (!validateSignup()) {
    return;
  }

  // PREPARE REGISTRATION DATA
  const signupData = {
    first_name: firstName.value.trim(),
    last_name: lastName.value.trim(),
    id_number: employeeId.value.trim(),
    password: password.value,
    role: accountRole.value,
  };

  signupButton.disabled = true;
  signupButton.textContent = "Creating Account...";

  try {
    // SEND REQUEST TO BACKEND
    const response = await fetch("/api/register", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(signupData),
    });

    const data = await response.json();

    // HANDLE REGISTRATION ERRORS
    if (!response.ok) {
      showSignupDialog(
        "Registration Failed",
        data.message || "Unable to create your account.",
      );

      return;
    }

    // SUCCESSFUL REGISTRATION
    showSignupDialog(
      "Registration Successful!",
      "Your account has been created and is waiting for admin approval.",
      function () {
        window.location.replace("/mobileLogIn/LogInM.html");
      },
    );
  } catch (error) {
    console.error("Signup request failed:", error);

    showSignupDialog(
      "Connection Error",
      "Unable to connect to the server. Please try again.",
    );
  } finally {
    signupButton.disabled = false;
    signupButton.textContent = "Sign Up";
  }
});

console.log("StaffFlow Mobile Signup Loaded");
