# =====================================================================
# DuckTrainer — Flask endpoints for workout & schedule sync
# Add these routes to your existing Flask app on PythonAnywhere.
# Storage: a single JSON file (ducktrainer_data.json) next to this file.
# =====================================================================

import json
import os
from threading import Lock
from flask import request, jsonify

# If your app object is named differently, change `app` below.
# Assumes: from flask import Flask; app = Flask(__name__)
from flask_cors import CORS  # pip install flask-cors

# IMPORTANT: enable CORS for the Lovable preview/published domains
# (call this once, right after you create `app`)
# CORS(app, resources={r"/api/*": {"origins": "*"}})
# For production, restrict origins:
# CORS(app, resources={r"/api/*": {"origins": [
#     "https://*.lovable.app",
#     "https://your-custom-domain.com",
# ]}})

# ---------- Storage ----------
DATA_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ducktrainer_data.json")
_lock = Lock()


def _load():
    if not os.path.exists(DATA_FILE):
        return {"users": {}}
    try:
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {"users": {}}


def _save(data):
    tmp = DATA_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, DATA_FILE)


def _user_bucket(data, user):
    users = data.setdefault("users", {})
    bucket = users.setdefault(user, {"workouts": [], "schedule": []})
    bucket.setdefault("workouts", [])
    bucket.setdefault("schedule", [])
    return bucket


def _require_user(payload_or_args):
    user = (payload_or_args.get("user") or "").strip()
    if not user:
        return None, (jsonify({"error": "missing user"}), 400)
    return user, None


# =====================================================================
# Register the routes on your Flask app.
# Call: register_ducktrainer_routes(app)  AFTER creating `app`.
# =====================================================================
def register_ducktrainer_routes(app):

    # ---------- WORKOUTS ----------
    @app.route("/api/workouts", methods=["GET", "POST", "OPTIONS"])
    def workouts():
        if request.method == "OPTIONS":
            return ("", 204)

        if request.method == "GET":
            user, err = _require_user(request.args)
            if err: return err
            with _lock:
                data = _load()
                bucket = _user_bucket(data, user)
                return jsonify({"workouts": bucket["workouts"]})

        # POST = save one entry { user, entry: {id, savedAt, workout} }
        body = request.get_json(silent=True) or {}
        user, err = _require_user(body)
        if err: return err
        entry = body.get("entry")
        if not entry or "id" not in entry:
            return jsonify({"error": "missing entry"}), 400

        with _lock:
            data = _load()
            bucket = _user_bucket(data, user)
            # upsert by id
            bucket["workouts"] = [w for w in bucket["workouts"] if w.get("id") != entry["id"]]
            bucket["workouts"].append(entry)
            _save(data)
        return jsonify({"ok": True, "count": len(bucket["workouts"])})

    @app.route("/api/workouts/delete", methods=["POST", "OPTIONS"])
    def workouts_delete():
        if request.method == "OPTIONS":
            return ("", 204)
        body = request.get_json(silent=True) or {}
        user, err = _require_user(body)
        if err: return err
        wid = body.get("id")
        if wid is None:
            return jsonify({"error": "missing id"}), 400
        with _lock:
            data = _load()
            bucket = _user_bucket(data, user)
            bucket["workouts"] = [w for w in bucket["workouts"] if w.get("id") != wid]
            _save(data)
        return jsonify({"ok": True})

    # ---------- SCHEDULE ----------
    @app.route("/api/schedule", methods=["GET", "POST", "OPTIONS"])
    def schedule():
        if request.method == "OPTIONS":
            return ("", 204)

        if request.method == "GET":
            user, err = _require_user(request.args)
            if err: return err
            with _lock:
                data = _load()
                bucket = _user_bucket(data, user)
                return jsonify({"schedule": bucket["schedule"]})

        # POST = add/upsert one item { user, item: {id, day, type, notes} }
        body = request.get_json(silent=True) or {}
        user, err = _require_user(body)
        if err: return err
        item = body.get("item")
        if not item or "id" not in item:
            return jsonify({"error": "missing item"}), 400
        with _lock:
            data = _load()
            bucket = _user_bucket(data, user)
            bucket["schedule"] = [x for x in bucket["schedule"] if x.get("id") != item["id"]]
            bucket["schedule"].append(item)
            _save(data)
        return jsonify({"ok": True, "count": len(bucket["schedule"])})

    @app.route("/api/schedule/delete", methods=["POST", "OPTIONS"])
    def schedule_delete():
        if request.method == "OPTIONS":
            return ("", 204)
        body = request.get_json(silent=True) or {}
        user, err = _require_user(body)
        if err: return err
        sid = body.get("id")
        if sid is None:
            return jsonify({"error": "missing id"}), 400
        with _lock:
            data = _load()
            bucket = _user_bucket(data, user)
            bucket["schedule"] = [x for x in bucket["schedule"] if x.get("id") != sid]
            _save(data)
        return jsonify({"ok": True})

    return app


# =====================================================================
# Example wiring (if you don't already have an app):
# =====================================================================
# from flask import Flask
# app = Flask(__name__)
# CORS(app, resources={r"/api/*": {"origins": "*"}})
# register_ducktrainer_routes(app)
#
# if __name__ == "__main__":
#     app.run(debug=True)
