const db = require("../database");
const crypto = require("crypto");

// ============================================
// Generate a unique team code
// ============================================

const generateUniqueCode = (callback) => {
  const accessCode =
    "TEAM-" + crypto.randomBytes(3).toString("hex").toUpperCase();

  const sql = `
    SELECT id FROM teams
    WHERE access_code = ?
    LIMIT 1
  `;

  db.query(sql, [accessCode], (error, results) => {
    if (error) return callback(error);

    if (results.length > 0) {
      return generateUniqueCode(callback);
    }

    callback(null, accessCode);
  });
};

// ============================================
// Get all active teams belonging to manager
// ============================================

const getTeams = (req, res) => {
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only authenticated managers can view teams.",
    });
  }

  const manager_id = req.session.user.id;

  const sql = `
    SELECT
      t.id,
      t.team_name AS name,
      t.access_code AS code,
      (
        SELECT COUNT(*)
        FROM team_members tm
        WHERE tm.team_id = t.id
      ) AS members,
      t.created_at
    FROM teams t
    WHERE t.manager_id = ?
      AND t.is_archived = 0
    ORDER BY t.created_at DESC
  `;

  db.query(sql, [manager_id], (error, results) => {
    if (error) {
      console.error("Loading teams failed:", error.message);

      return res.status(500).json({
        message: "Unable to load teams.",
      });
    }

    return res.status(200).json({
      teams: results,
    });
  });
};

// ============================================
// Get members of a selected active team
// ============================================

const getTeamMembers = (req, res) => {
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only managers can view team members.",
    });
  }

  const manager_id = req.session.user.id;
  const team_id = req.params.teamId;

  const sql = `
    SELECT
      u.id,
      u.first_name,
      u.last_name,
      u.role
    FROM team_members tm
    JOIN users u ON tm.user_id = u.id
    JOIN teams t ON tm.team_id = t.id
    WHERE tm.team_id = ?
      AND t.manager_id = ?
      AND t.is_archived = 0
    ORDER BY u.first_name ASC
  `;

  db.query(sql, [team_id, manager_id], (error, results) => {
    if (error) {
      console.error("Loading team members failed:", error.message);

      return res.status(500).json({
        message: "Unable to load team members.",
      });
    }

    return res.status(200).json({
      members: results,
    });
  });
};

// ============================================
// Create a new team
// ============================================

const createTeam = (req, res) => {
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only authenticated managers can create teams.",
    });
  }

  const manager_id = req.session.user.id;
  const { team_name } = req.body;

  if (typeof team_name !== "string" || !team_name.trim()) {
    return res.status(400).json({
      message: "Team name is required.",
    });
  }

  const cleanName = team_name.trim();

  if (cleanName.length > 100) {
    return res.status(400).json({
      message: "Team name must not exceed 100 characters.",
    });
  }

  const checkManager = `
    SELECT id FROM users
    WHERE id = ? AND role = 'manager'
    LIMIT 1
  `;

  db.query(checkManager, [manager_id], (error, results) => {
    if (error) {
      console.error("Manager lookup failed:", error.message);

      return res.status(500).json({
        message: "Something went wrong.",
      });
    }

    if (results.length === 0) {
      return res.status(404).json({
        message: "Manager not found.",
      });
    }

    generateUniqueCode((error, accessCode) => {
      if (error) {
        console.error("Code generation failed:", error.message);

        return res.status(500).json({
          message: "Unable to generate a team code.",
        });
      }

      const sql = `
        INSERT INTO teams (manager_id, team_name, access_code)
        VALUES (?, ?, ?)
      `;

      db.query(sql, [manager_id, cleanName, accessCode], (error, result) => {
        if (error) {
          console.error("Team creation failed:", error.message);

          return res.status(500).json({
            message: "Unable to create team.",
          });
        }

        return res.status(201).json({
          message: "Team created successfully!",
          team: {
            id: result.insertId,
            manager_id: manager_id,
            name: cleanName,
            code: accessCode,
            members: 0,
          },
        });
      });
    });
  });
};

// ============================================
// Employee joins an active team
// ============================================

const joinTeam = (req, res) => {
  if (!req.session.user || req.session.user.role !== "employee") {
    return res.status(403).json({
      message: "Only authenticated employees can join teams.",
    });
  }

  const user_id = req.session.user.id;
  const { access_code } = req.body;

  if (typeof access_code !== "string" || !access_code.trim()) {
    return res.status(400).json({
      message: "Please enter a team code.",
    });
  }

  const cleanCode = access_code.trim().toUpperCase();

  const findTeam = `
    SELECT id, team_name
    FROM teams
    WHERE access_code = ?
      AND is_archived = 0
    LIMIT 1
  `;

  db.query(findTeam, [cleanCode], (error, results) => {
    if (error) {
      console.error("Team lookup failed:", error.message);

      return res.status(500).json({
        message: "Something went wrong.",
      });
    }

    if (results.length === 0) {
      return res.status(404).json({
        message: "Invalid team code.",
      });
    }

    const team = results[0];

    const checkMembership = `
      SELECT tm.team_id
      FROM team_members tm
      INNER JOIN teams t ON tm.team_id = t.id
      WHERE tm.user_id = ?
        AND t.is_archived = 0
      LIMIT 1
    `;

    db.query(checkMembership, [user_id], (error, membership) => {
      if (error) {
        console.error("Membership check failed:", error.message);

        return res.status(500).json({
          message: "Unable to verify your team membership.",
        });
      }

      if (membership.length > 0) {
        return res.status(409).json({
          message: "You already belong to a team. You can only join one team.",
        });
      }

      const insertMember = `
        INSERT INTO team_members (team_id, user_id)
        VALUES (?, ?)
      `;

      db.query(insertMember, [team.id, user_id], (error) => {
        if (error) {
          console.error("Joining team failed:", error.message);

          return res.status(500).json({
            message: "Unable to join team.",
          });
        }

        return res.status(201).json({
          message: "You joined the team successfully!",
          team: {
            id: team.id,
            name: team.team_name,
          },
        });
      });
    });
  });
};

// ============================================
// Get the logged-in employee's current team
// ============================================

const getMyTeam = (req, res) => {
  if (!req.session.user || req.session.user.role !== "employee") {
    return res.status(403).json({
      message: "Only authenticated employees can view their team.",
    });
  }

  const user_id = req.session.user.id;

  const sql = `
    SELECT
      t.id AS team_id,
      t.team_name AS team_name,
      manager.first_name AS manager_first_name,
      manager.last_name AS manager_last_name,
      member.id AS member_id,
      member.first_name AS member_first_name,
      member.last_name AS member_last_name,
      member.role AS member_role
    FROM team_members tm
    JOIN teams t ON tm.team_id = t.id
    JOIN users manager ON t.manager_id = manager.id
    JOIN team_members all_members ON all_members.team_id = t.id
    JOIN users member ON all_members.user_id = member.id
    WHERE tm.user_id = ?
      AND t.is_archived = 0
    ORDER BY member.first_name ASC
  `;

  db.query(sql, [user_id], (error, results) => {
    if (error) {
      console.error("Loading employee team failed:", error.message);

      return res.status(500).json({
        message: "Unable to load your team.",
      });
    }

    if (results.length === 0) {
      return res.status(200).json({
        team: null,
        message: "You have not joined a team yet.",
      });
    }

    const first = results[0];

    const team = {
      id: first.team_id,
      name: first.team_name,
      manager: `${first.manager_first_name} ${first.manager_last_name}`,
      members: results.map((row) => ({
        id: row.member_id,
        name: `${row.member_first_name} ${row.member_last_name}`,
        role: row.member_role,
      })),
    };

    return res.status(200).json({ team });
  });
};

// ============================================
// Get Team Details (Manager)
// ============================================

// ============================================
// Get Team Details (Manager)
// ============================================

const getTeamDetails = (req, res) => {
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only managers can view team details.",
    });
  }

  const managerID = req.session.user.id;
  const teamID = Number(req.params.teamId);

  if (!Number.isSafeInteger(teamID) || teamID <= 0) {
    return res.status(400).json({
      message: "Invalid team ID.",
    });
  }

  // Get team information and manager information
  const getTeam = `
    SELECT
      t.id,
      t.team_name,
      t.access_code,
      u.id AS manager_id,
      u.first_name AS manager_first_name,
      u.last_name AS manager_last_name
    FROM teams t
    JOIN users u ON t.manager_id = u.id
    WHERE t.id = ?
      AND t.manager_id = ?
      AND t.is_archived = 0
    LIMIT 1
  `;

  db.query(getTeam, [teamID, managerID], (error, teams) => {
    if (error) {
      console.error("Team retrieval failed:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve team information.",
      });
    }

    if (teams.length === 0) {
      return res.status(404).json({
        message: "Team not found or access denied.",
      });
    }

    const team = teams[0];

    // Get employees belonging to this team
    const getEmployees = `
      SELECT
        u.id,
        u.first_name,
        u.last_name
      FROM team_members tm
      JOIN users u ON tm.user_id = u.id
      WHERE tm.team_id = ?
      ORDER BY u.first_name ASC
    `;

    db.query(getEmployees, [teamID], (error, employees) => {
      if (error) {
        console.error("Employee retrieval failed:", error.message);

        return res.status(500).json({
          message: "Unable to retrieve team employees.",
        });
      }

      // Keep existing task retrieval
      const getTasks = `
        SELECT
          t.id,
          t.task_id,
          t.title,
          t.description,
          t.deadline,
          u.id AS employee_id,
          u.first_name,
          u.last_name
        FROM tasks t
        LEFT JOIN task_assignments ta
          ON ta.task_record_id = t.id
        LEFT JOIN users u
          ON u.id = ta.user_id
        WHERE t.team_id = ?
        ORDER BY t.deadline ASC, t.id DESC
      `;

      db.query(getTasks, [teamID], (error, results) => {
        if (error) {
          console.error("Task retrieval failed:", error.message);

          return res.status(500).json({
            message: "Unable to retrieve team tasks.",
          });
        }

        const taskMap = new Map();

        results.forEach((row) => {
          if (!taskMap.has(row.id)) {
            taskMap.set(row.id, {
              id: row.id,
              task_id: row.task_id,
              title: row.title,
              description: row.description,
              deadline: row.deadline,
              assigned_employees: [],
            });
          }

          if (row.employee_id !== null) {
            taskMap.get(row.id).assigned_employees.push({
              id: row.employee_id,
              name: `${row.first_name} ${row.last_name}`,
            });
          }
        });

        return res.status(200).json({
          message: "Team details retrieved successfully.",

          team: {
            id: team.id,
            name: team.team_name,
            access_code: team.access_code,
          },

          manager: {
            id: team.manager_id,
            name: `${team.manager_first_name} ${team.manager_last_name}`,
          },

          employees: employees.map((employee) => ({
            id: employee.id,
            name: `${employee.first_name} ${employee.last_name}`,
          })),

          tasks: Array.from(taskMap.values()),
        });
      });
    });
  });
};

// ============================================
// Archive a team (Manager)
// ============================================

const archiveTeam = (req, res) => {
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only managers can archive teams.",
    });
  }

  const manager_id = req.session.user.id;
  const team_id = Number(req.params.teamId);

  if (!Number.isSafeInteger(team_id) || team_id <= 0) {
    return res.status(400).json({
      message: "Invalid team ID.",
    });
  }

  const sql = `
    UPDATE teams
    SET is_archived = 1
    WHERE id = ?
      AND manager_id = ?
      AND is_archived = 0
  `;

  db.query(sql, [team_id, manager_id], (error, result) => {
    if (error) {
      console.error("Archiving team failed:", error.message);

      return res.status(500).json({
        message: "Unable to archive team.",
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Team not found or already archived.",
      });
    }

    return res.status(200).json({
      message: "Team archived successfully. All records have been preserved.",
    });
  });
};
// ============================================
// Remove Employee From Team (Manager)
// ============================================

const removeTeamMember = (req, res) => {
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only managers can remove team members.",
    });
  }

  const manager_id = req.session.user.id;
  const team_id = Number(req.params.teamId);
  const employee_id = Number(req.params.employeeId);

  if (
    !Number.isSafeInteger(team_id) ||
    team_id <= 0 ||
    !Number.isSafeInteger(employee_id) ||
    employee_id <= 0
  ) {
    return res.status(400).json({
      message: "Invalid team or employee ID.",
    });
  }

  const sql = `
    DELETE tm
    FROM team_members tm
    INNER JOIN teams t ON tm.team_id = t.id
    INNER JOIN users u ON tm.user_id = u.id
    WHERE tm.team_id = ?
      AND tm.user_id = ?
      AND t.manager_id = ?
      AND t.is_archived = 0
      AND u.role = 'employee'
  `;

  db.query(sql, [team_id, employee_id, manager_id], (error, result) => {
    if (error) {
      console.error("Removing team member failed:", error.message);

      return res.status(500).json({
        message: "Unable to remove employee from team.",
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Employee not found in your team.",
      });
    }

    return res.status(200).json({
      message: "Employee removed from team successfully.",
    });
  });
};

// ============================================
// Employee Leaves Current Team
// ============================================

const leaveTeam = (req, res) => {
  if (!req.session.user || req.session.user.role !== "employee") {
    return res.status(403).json({
      message: "Only authenticated employees can leave a team.",
    });
  }

  const user_id = req.session.user.id;

  const sql = `
    DELETE tm
    FROM team_members tm
    INNER JOIN teams t ON tm.team_id = t.id
    WHERE tm.user_id = ?
      AND t.is_archived = 0
  `;

  db.query(sql, [user_id], (error, result) => {
    if (error) {
      console.error("Leaving team failed:", error.message);

      return res.status(500).json({
        message: "Unable to leave team.",
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "You are not currently part of a team.",
      });
    }

    return res.status(200).json({
      message: "You have successfully left your team.",
    });
  });
};

// ============================================
// Export Controller Functions
// ============================================

module.exports = {
  getTeams,
  getTeamMembers,
  getTeamDetails,
  createTeam,
  joinTeam,
  getMyTeam,
  archiveTeam,
  removeTeamMember,
  leaveTeam,
};
