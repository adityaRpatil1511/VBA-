const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const mysql = require("mysql2/promise");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5001;

/* ---------------- CONFIG & MIDDLEWARE ---------------- */
app.use(cors());
app.use(bodyParser.json());

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "task_decomposer_db",
  waitForConnections: true,
  connectionLimit: 10
});

/* ---------------- CORE LOGIC ---------------- */

/* ---- Helper ---- */
const normalize = (text) => text.toLowerCase();

/* ---- DECOMPOSE PROJECT ---- */
const decomposeProject = (description, constraints) => {
  const text = normalize(description);
  const tasks = [];
  const conflicts = [];
  const warnings = [];

  /* ---- CONTRADICTION DETECTION ---- */
  if (text.includes("simple") && text.includes("premium")) {
    conflicts.push({
      type: "contradiction",
      description: "'Keep it simple' conflicts with 'look premium'",
      suggestion: "Use minimal UI with strong typography and spacing."
    });
  }

  if (text.includes("tight budget") && text.includes("premium")) {
    conflicts.push({
      type: "contradiction",
      description: "'Tight budget' conflicts with 'premium look'",
      suggestion: "Use pre-built UI libraries instead of custom designs."
    });
  }

  /* ---- TASK GENERATION (RULE BASED) ---- */
  if (text.includes("e-commerce")) {
    tasks.push({
      id: "task-1",
      title: "Setup E-commerce Foundation",
      description: "Initialize MERN stack, repo, env configs",
      category: "setup",
      estimatedHours: 24,
      priority: 1,
      dependencies: [],
      ambiguityFlags: []
    });
  }

  if (text.includes("user auth")) {
    tasks.push({
      id: "task-2",
      title: "Implement User Authentication",
      description: "Login, signup, JWT-based auth",
      category: "backend",
      estimatedHours: 20,
      priority: 1,
      dependencies: ["task-1"],
      ambiguityFlags: []
    });
  }

  if (text.includes("product catalog")) {
    tasks.push({
      id: "task-3",
      title: "Develop Product Catalog",
      description: "CRUD products, categories, listing APIs",
      category: "backend",
      estimatedHours: 30,
      priority: 2,
      dependencies: ["task-1"],
      ambiguityFlags: []
    });
  }

  if (text.includes("shopping cart")) {
    tasks.push({
      id: "task-4",
      title: "Build Shopping Cart Logic",
      description: "Add/remove items, cart persistence",
      category: "backend",
      estimatedHours: 16,
      priority: 2,
      dependencies: ["task-3"],
      ambiguityFlags: []
    });
  }

  /* ---- IMPLICIT DEPENDENCY ---- */
  if (text.includes("payment")) {
    tasks.push({
      id: "task-5",
      title: "Integrate Payment Gateway",
      description: "Integrate Stripe/Razorpay",
      category: "integration",
      estimatedHours: 24,
      priority: 1,
      dependencies: ["task-2", "task-4"],
      ambiguityFlags: ["payment provider not specified"]
    });
  }

  if (tasks.length === 0) {
    warnings.push("No actionable tasks could be inferred.");
  }

  /* ---- FEASIBILITY CALCULATOR ---- */
  const totalHours = tasks.reduce((sum, t) => sum + t.estimatedHours, 0);
  const { teamSize = 1, hoursPerDay = 6, deadlineWeeks = 2 } = constraints;

  const availableHours = teamSize * hoursPerDay * deadlineWeeks * 5;
  let feasibilityScore = totalHours
    ? Math.min(1, availableHours / totalHours)
    : 1;

  feasibilityScore = Number(feasibilityScore.toFixed(2));

  if (feasibilityScore < 0.75) {
    warnings.push("Timeline is aggressive for the given scope.");
  }

  return {
    tasks,
    conflicts,
    feasibilityScore,
    warnings
  };
};

/* ---- VALIDATE TASKS (GRAPH LOGIC) ---- */
const validateTasks = (tasks) => {
  const issues = [];
  const graph = new Map();
  const taskIds = new Set(tasks.map((t) => t.id));

  tasks.forEach((t) => graph.set(t.id, t.dependencies || []));

  const visited = new Set();
  const stack = new Set();

  const dfs = (taskId) => {
    if (stack.has(taskId)) return true;
    if (visited.has(taskId)) return false;

    visited.add(taskId);
    stack.add(taskId);

    for (const dep of graph.get(taskId) || []) {
      if (!taskIds.has(dep)) {
        issues.push({
          type: "missing_dependency",
          description: `Task '${taskId}' depends on missing task '${dep}'`
        });
        continue;
      }
      if (dfs(dep)) return true;
    }

    stack.delete(taskId);
    return false;
  };

  for (const id of graph.keys()) {
    if (dfs(id)) {
      issues.push({
        type: "circular_dependency",
        description: "Circular dependency detected",
        suggestion: "Review dependency ordering"
      });
      break;
    }
  }

  return {
    isValid: issues.length === 0,
    issues
  };
};

/* ---- CLARIFY AMBIGUITY ---- */
const generateClarifications = (description) => {
  const text = normalize(description);
  const questions = [];

  const ambiguityRules = {
    premium: "Can you share examples of 'premium' design references?",
    simple: "Which features should be excluded to keep it simple?",
    fast: "What is the acceptable load time?",
    "work well": "What specific success metrics define 'work well'?"
  };

  Object.keys(ambiguityRules).forEach((key) => {
    if (text.includes(key)) {
      questions.push({
        term: key,
        question: ambiguityRules[key]
      });
    }
  });

  const ambiguityScore = Math.min(1, (questions.length * 0.15)).toFixed(2);

  return {
    questions,
    ambiguityScore: Number(ambiguityScore)
  };
};

/* ---------------- API ROUTES ---------------- */

app.get("/", async (_, res) => {
  try {
    await pool.query("SELECT 1");
    res.send("API running & DB connected");
  } catch {
    res.status(500).send("DB connection failed");
  }
});

app.post("/api/decompose", (req, res) => {
  const { description, constraints } = req.body;
  if (!description) {
    return res.status(400).json({ error: "Description is required" });
  }
  res.json(decomposeProject(description, constraints || {}));
});

app.post("/api/validate", (req, res) => {
  const { tasks } = req.body;
  if (!Array.isArray(tasks)) {
    return res.status(400).json({ error: "Tasks array required" });
  }
  res.json(validateTasks(tasks));
});

app.post("/api/clarify", (req, res) => {
  const { description } = req.body;
  if (!description) {
    return res.status(400).json({ error: "Description is required" });
  }
  res.json(generateClarifications(description));
});

/* ---------------- START SERVER ---------------- */
app.listen(PORT, () =>
  console.log(`🚀 Server running on port ${PORT}`)
);
