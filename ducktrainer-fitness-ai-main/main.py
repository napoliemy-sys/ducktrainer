"""
DuckTrainer — Flask app per PythonAnywhere
File: /home/emynapoli/mysite/main.py

Il WSGI di PythonAnywhere fa:
    from main import app as application
quindi QUESTA variabile `app` DEVE esistere a livello di modulo.
"""

from flask import Flask, request, jsonify
from flask_cors import CORS

# importa gli endpoint DuckTrainer dal file che hai caricato accanto
from ducktrainer_flask_endpoints import register_ducktrainer_routes

# === Flask app (NON rinominare questa variabile) ===
app = Flask(__name__)

# CORS aperto sulle API (necessario per il frontend Lovable)
CORS(app, resources={r"/api/*": {"origins": "*"}})

# Registra le rotte /api/workouts, /api/schedule, ...
register_ducktrainer_routes(app)


# ---------- Endpoint base che il frontend usa ----------
@app.route("/")
def home():
    return jsonify({"status": "ok", "service": "DuckTrainer API"})


@app.route("/api/generate-workout", methods=["POST"])
def generate_workout():
    data = request.get_json(silent=True) or {}
    level = data.get("level", "beginner")
    goals = data.get("goals", ["strength"])
    cats = data.get("categories", ["fullbody"])
    duration = int(data.get("duration_minutes", 45))

    # Workout di esempio (sostituisci con la tua logica/AI)
    exercises = [
        {"name": "Push Up",   "category": "chest", "muscles": ["chest", "triceps"],
         "sets": 3, "reps": 12, "rest": 60, "type": "strength",
         "description": "Classic push up. Keep your core tight."},
        {"name": "Squat",     "category": "legs",  "muscles": ["quads", "glutes"],
         "sets": 4, "reps": 15, "rest": 75, "type": "strength",
         "description": "Feet shoulder-width, go below parallel."},
        {"name": "Plank",     "category": "core",  "muscles": ["abs"],
         "sets": 3, "reps": "45s", "rest": 45, "type": "isometric",
         "description": "Hold a straight line from head to heels."},
    ]
    return jsonify({
        "name": f"{level.capitalize()} {'/'.join(cats)} workout",
        "level": level,
        "duration_minutes": duration,
        "exercises": exercises,
        "duck_tip": "Quack! Warm up 5 min before starting 🦆",
        "goals": goals,
    })


@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json(silent=True) or {}
    msg = (data.get("message") or "").strip()
    return jsonify({
        "reply": f"🦆 Quack! You said: \"{msg}\". Stay consistent and you'll grow strong!"
    })


# In locale puoi lanciarlo con `python main.py`.
# Su PythonAnywhere NON viene eseguito: parte solo `app` via WSGI.
if __name__ == "__main__":
    app.run(debug=True)
