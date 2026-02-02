const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const mysql = require('mysql2/promise');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5001;

// --- 1. CONFIGURATION & MIDDLEWARE ---
app.use(cors());
app.use(bodyParser.json());

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'task_decomposer_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// --- 2. CORE LOGIC FUNCTIONS ---

// Logic Challenge: Decomposition & Contradiction Detection
const decomposeProject = (description, constraints) => {
    const tasks = [];
    const conflicts = [];
    const warnings = [];

    // Contradiction Detection
    if (description.includes("simple") && description.includes("premium")) {
        conflicts.push({ type: "contradiction", description: "'Keep it simple' conflicts with 'look premium'", suggestion: "Clarify priorities. Focus on a clean, high-quality MVP first." });
    }
    if (description.includes("tight budget") && description.includes("premium")) {
        conflicts.push({ type: "contradiction", description: "A 'tight budget' may conflict with 'premium' look.", suggestion: "Use high-quality pre-built components to manage costs." });
    }

    // Task Generation (Heuristics)
    if (description.includes("e-commerce")) tasks.push({ id: "task-1", title: "Setup E-commerce Foundation", estimatedHours: 24, priority: 1, dependencies: [] });
    if (description.includes("user auth")) tasks.push({ id: "task-2", title: "Implement User Authentication", estimatedHours: 20, priority: 1, dependencies: ["task-1"] });
    if (description.includes("product catalog")) tasks.push({ id: "task-3", title: "Develop Product Catalog", estimatedHours: 30, priority: 2, dependencies: ["task-1"] });
    if (description.includes("shopping cart")) tasks.push({ id: "task-4", title: "Build Shopping Cart Logic", estimatedHours: 16, priority: 2, dependencies: ["task-3"] });
    
    // Implicit Dependency Handled Here
    if (description.includes("payments")) tasks.push({ id: "task-5", title: "Integrate Payment Gateway", estimatedHours: 24, priority: 1, dependencies: ["task-2", "task-4"] });

    if (tasks.length === 0) warnings.push("Could not identify specific actionable tasks from the description.");

    // Feasibility Calculator
    const estimatedTotalHours = tasks.reduce((sum, task) => sum + task.estimatedHours, 0);
    const { teamSize, hoursPerDay, deadlineWeeks = 2 } = constraints;
    const availableHours = teamSize * hoursPerDay * (deadlineWeeks * 5); // 5 working days
    
    let feasibilityScore = estimatedTotalHours > 0 ? Math.min(1.0, availableHours / estimatedTotalHours).toFixed(2) : 1.0;
    if (feasibilityScore < 0.75) warnings.push("Timeline is aggressive for the estimated scope.");
    
    return { tasks, conflicts, feasibilityScore: parseFloat(feasibilityScore), warnings };
};

// Logic Challenge: Circular Dependency Detection (Graph Logic)
const validateTasks = (tasks) => {
    const issues = [];
    const graph = new Map();
    const taskIds = new Set(tasks.map(t => t.id));

    tasks.forEach(task => graph.set(task.id, task.dependencies || []));

    const visiting = new Set();
    const visited = new Set();
    const recursionStack = new Set();

    const hasCycleUtil = (taskId) => {
        visiting.add(taskId);
        recursionStack.add(taskId);

        const dependencies = graph.get(taskId) || [];
        for (const depId of dependencies) {
            if (!taskIds.has(depId)) {
                issues.push({ type: "missing_dependency", description: `Task '${taskId}' depends on a non-existent task '${depId}'.` });
                continue;
            }
            if (recursionStack.has(depId)) return depId; // Cycle detected
            if (!visited.has(depId)) {
                const cycleNode = hasCycleUtil(depId);
                if (cycleNode) return cycleNode;
            }
        }
        
        recursionStack.delete(taskId);
        visited.add(taskId);
        return null;
    };

    for (const taskId of graph.keys()) {
        if (!visited.has(taskId)) {
            const cycleNode = hasCycleUtil(taskId);
            if (cycleNode) {
                issues.push({ type: "circular_dependency", description: `Circular dependency involving task '${cycleNode}'.`, suggestion: "Review the dependency graph." });
                break; 
            }
        }
    }

    return { isValid: issues.length === 0, issues };
};

// Logic Challenge: Ambiguity Scoring
const generateClarifications = (description) => {
    const questions = [];
    const ambiguityMap = {
        "pop": "What are the key design elements to make the project 'pop'?",
        "love it": "What are the top 3 key features that will make users 'love it'?",
        "fast": "What are the acceptable load times for key pages?",
        "work well": "Can you define specific performance metrics for 'work well'?",
        "premium": "Could you provide examples of websites that have the 'premium' look?",
        "simple": "What features should be considered out of scope to keep it 'simple'?"
    };

    for (const term in ambiguityMap) {
        if (new RegExp(`\\b${term}\\b`, 'i').test(description)) {
            questions.push({ term, question: ambiguityMap[term] });
        }
    }

    const words = description.split(/\s+/).length;
    let ambiguityScore = words > 0 ? (questions.length * 5) / words : 0;

    return { questions, overallAmbiguity: Math.min(1.0, ambiguityScore).toFixed(2) };
};

// --- 3. API ROUTES ---

// Health check and DB test
app.get('/', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.send('API is running and database is connected.');
    } catch (error) {
        res.status(500).send('Database connection failed.');
    }
});

// POST /api/decompose
app.post('/api/decompose', (req, res) => {
    const { description, constraints } = req.body;
    if (!description) return res.status(400).json({ error: 'Description is required.' });
    res.json(decomposeProject(description, constraints || {}));
});

// POST /api/validate
app.post('/api/validate', (req, res) => {
    const { tasks } = req.body;
    if (!tasks || !Array.isArray(tasks)) return res.status(400).json({ error: 'Tasks array required.' });
    res.json(validateTasks(tasks));
});

// POST /api/clarify
app.post('/api/clarify', (req, res) => {
    const { description } = req.body;
    if (!description) return res.status(400).json({ error: 'Description is required.' });
    res.json(generateClarifications(description));
});

// --- 4. START SERVER ---
app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));