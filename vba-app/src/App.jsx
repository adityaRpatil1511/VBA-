import React, { useState } from 'react';
import axios from 'axios';

const API_URL = 'http://localhost:5001/api';

function App() {
  const [description, setDescription] = useState("Build an e-commerce site with user auth, product catalog, shopping cart, and payments. Mobile-first but needs to work on desktop. Launch in 2 weeks. Budget is tight so keep it simple, but the CEO wants it to look premium.");
  const [constraints, setConstraints] = useState({
    teamSize: 2,
    hoursPerDay: 6,
    deadlineWeeks: 2,
  });
  const [result, setResult] = useState(null);
  const [questions, setQuestions] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setConstraints({ ...constraints, [name]: parseInt(value) || 0 });
  };

  const handleSubmit = async () => {
    setLoading(true);
    setResult(null);
    setQuestions(null);
    try {
      const payload = { description, constraints };
      const [decompRes, clarifyRes] = await Promise.all([
        axios.post(`${API_URL}/decompose`, payload),
        axios.post(`${API_URL}/clarify`, { description })
      ]);
      setResult(decompRes.data);
      setQuestions(clarifyRes.data);
    } catch (error) {
      console.error("API call failed", error);
      alert("An error occurred. Check if the server is running.");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen p-8 bg-gray-100 font-sans">
      <div className="max-w-5xl mx-auto bg-white p-8 rounded-xl shadow-xl">
        <h1 className="text-3xl font-extrabold text-gray-900 text-center mb-8">
          AI Task Decomposition Engine
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          <div className="flex flex-col">
            <label className="text-lg font-semibold text-gray-700 mb-2">Project Description</label>
            <textarea
              className="flex-1 p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter project description..."
              rows={6}
            />
          </div>

          <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
            <h3 className="text-lg font-semibold text-gray-700 mb-4">Constraints</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">Team Size</label>
                <input type="number" name="teamSize" value={constraints.teamSize} onChange={handleInputChange} className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">Hours per Day</label>
                <input type="number" name="hoursPerDay" value={constraints.hoursPerDay} onChange={handleInputChange} className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">Deadline (Weeks)</label>
                <input type="number" name="deadlineWeeks" value={constraints.deadlineWeeks} onChange={handleInputChange} className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500" />
              </div>
            </div>
          </div>
        </div>

        <button 
          onClick={handleSubmit} 
          disabled={loading}
          className={`w-full py-4 text-lg font-bold text-white rounded-lg shadow-md transition-all ${loading ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 active:scale-95'}`}
        >
          {loading ? 'Analyzing Project...' : 'Decompose Project'}
        </button>

        {result && (
          <div className="mt-12 animate-fade-in">
            <h2 className="text-2xl font-bold text-gray-800 mb-6 border-b pb-2">Analysis Results</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Tasks Column */}
              <div className="bg-white p-6 rounded-lg shadow border border-gray-100">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex justify-between items-center">
                  Decomposed Tasks <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full">{result.tasks.length}</span>
                </h3>
                <ul className="space-y-3">
                  {result.tasks.map(task => (
                    <li key={task.id} className="p-3 bg-gray-50 border border-gray-200 rounded-md">
                      <div className="font-bold text-gray-700">{task.title}</div>
                      <div className="text-sm text-gray-500 mt-1">Est. {task.estimatedHours}h | Deps: {task.dependencies.join(', ') || 'None'}</div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Feasibility & Conflicts Column */}
              <div className="bg-white p-6 rounded-lg shadow border border-gray-100">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Feasibility & Conflicts</h3>
                
                <div className={`text-4xl font-extrabold text-center py-6 rounded-lg mb-4 ${result.feasibilityScore > 0.75 ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                  {Math.round(result.feasibilityScore * 100)}%
                </div>

                <div className="space-y-2">
                  {result.conflicts.map((c, i) => (
                    <div key={i} className="p-3 bg-red-50 text-red-800 text-sm border border-red-200 rounded-md">
                      <strong className="font-bold">{c.type}:</strong> {c.description}
                    </div>
                  ))}
                  {result.warnings.map((w, i) => (
                    <div key={i} className="p-3 bg-yellow-50 text-yellow-800 text-sm border border-yellow-200 rounded-md">
                      ⚠️ {w}
                    </div>
                  ))}
                </div>
              </div>

              {/* Clarifications Column */}
              {questions && (
                <div className="bg-white p-6 rounded-lg shadow border border-gray-100">
                  <h3 className="text-lg font-semibold text-gray-800 mb-4">Clarifying Questions</h3>
                  <div className="text-sm text-gray-500 mb-4">Ambiguity Score: <span className="font-bold text-gray-800">{questions.overallAmbiguity}</span></div>
                  <ul className="space-y-3">
                    {questions.questions.map((q, i) => (
                      <li key={i} className="p-3 bg-blue-50 text-blue-800 text-sm border border-blue-200 rounded-md">
                        <span className="font-bold capitalize">{q.term}:</span> {q.question}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;