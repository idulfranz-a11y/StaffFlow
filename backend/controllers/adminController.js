const db = require("../database");

const getPendingAccounts = (req, res) => {
  const sql = `
    SELECT
      id,
      first_name,
      last_name,
      id_number,
      role,
      status,
      created_at
    FROM users
    WHERE status = 'pending'
    ORDER BY created_at DESC
  `;

  db.query(sql, (error, results) => {
    if (error) {
      console.error("Fetching pending accounts failed:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve pending accounts.",
      });
    }

    return res.status(200).json(results);
  });
};

const approveAccount = (req, res) => {
  const accountId = req.params.id;

  const sql = `
    UPDATE users
    SET status = 'active'
    WHERE id = ?
    AND status = 'pending'
    AND role IN ('manager', 'employee')
  `;

  db.query(sql, [accountId], (error, result) => {
    if (error) {
      console.error("Account approval failed:", error.message);

      return res.status(500).json({
        message: "Unable to approve account.",
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Pending account not found.",
      });
    }

    return res.status(200).json({
      message: "Account approved successfully.",
    });
  });
};

const rejectAccount = (req, res) => {
  const accountId = req.params.id;

  const sql = `
    UPDATE users
    SET status = 'rejected'
    WHERE id = ?
    AND status = 'pending'
    AND role IN ('manager', 'employee')
  `;

  db.query(sql, [accountId], (error, result) => {
    if (error) {
      console.error("Account rejection failed:", error.message);

      return res.status(500).json({
        message: "Unable to reject account.",
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Pending account not found.",
      });
    }

    return res.status(200).json({
      message: "Account rejected successfully.",
    });
  });
};
const getDashboardStats = (req, res) => {
  const sql = `
    SELECT
      COUNT(*) AS total_accounts,
      COUNT(CASE WHEN role = 'employee' THEN 1 END) AS employees,
      COUNT(CASE WHEN role = 'manager' THEN 1 END) AS managers,
      COUNT(CASE WHEN status = 'pending' THEN 1 END) AS pending,
      COUNT(CASE WHEN status = 'inactive' THEN 1 END) AS inactive
    FROM users
  `;

  db.query(sql, (error, results) => {
    if (error) {
      console.error("Fetching dashboard statistics failed:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve dashboard statistics.",
      });
    }

    const stats = results[0];

    return res.status(200).json({
      total_accounts: Number(stats.total_accounts),
      employees: Number(stats.employees),
      managers: Number(stats.managers),
      pending: Number(stats.pending),
      inactive: Number(stats.inactive),
    });
  });
};

module.exports = {
  getPendingAccounts,
  approveAccount,
  rejectAccount,
  getDashboardStats,
};
