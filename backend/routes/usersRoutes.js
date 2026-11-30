const express = require("express");
const router = express.Router();
const db = require("../database");

// ============================================
// ADMIN ACCESS CHECK
// ============================================

function verifyAdmin(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({
      message: "Please log in first.",
    });
  }

  if (req.session.user.role !== "admin") {
    return res.status(403).json({
      message: "Access denied.",
    });
  }

  next();
}

// ============================================
// GET ALL ACCOUNTS
// ============================================

router.get("/", verifyAdmin, (req, res) => {
  const sql = `
    SELECT id, first_name, last_name, id_number, role, status
    FROM users
    ORDER BY id DESC
  `;

  db.query(sql, (error, results) => {
    if (error) {
      console.error("Account retrieval failed:", error.message);

      return res.status(500).json({
        message: "Failed to retrieve accounts.",
      });
    }

    res.json(results);
  });
});

// ============================================
// DEACTIVATE / RESTORE ACCOUNT
// ============================================

router.patch("/:id/status", verifyAdmin, (req, res) => {
  const userId = Number(req.params.id);
  const { status } = req.body;

  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({
      message: "Invalid account ID.",
    });
  }

  if (!["active", "inactive"].includes(status)) {
    return res.status(400).json({
      message: "Invalid account status.",
    });
  }

  // Prevent an admin from deactivating their own account.
  if (userId === req.session.user.id) {
    return res.status(400).json({
      message: "You cannot deactivate your own account.",
    });
  }

  const sql = `
    UPDATE users
    SET status = ?
    WHERE id = ?
  `;

  db.query(sql, [status, userId], (error, result) => {
    if (error) {
      console.error("Account status update failed:", error.message);

      return res.status(500).json({
        message: "Failed to update account status.",
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Account not found.",
      });
    }

    res.json({
      message: `Account ${status} successfully.`,
      status,
    });
  });
});

// ============================================
// DELETE ACCOUNT
// ============================================

router.delete("/:id", verifyAdmin, (req, res) => {
  const userId = Number(req.params.id);

  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({
      message: "Invalid account ID.",
    });
  }

  // Prevent deleting the currently logged-in admin.
  if (userId === req.session.user.id) {
    return res.status(400).json({
      message: "You cannot delete your own account.",
    });
  }

  const sql = `
    DELETE FROM users
    WHERE id = ?
  `;

  db.query(sql, [userId], (error, result) => {
    if (error) {
      console.error("Account deletion failed:", error.message);

      return res.status(500).json({
        message: "Failed to delete account. Check related database records.",
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Account not found.",
      });
    }

    res.json({
      message: "Account deleted successfully.",
    });
  });
});

module.exports = router;
