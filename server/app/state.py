"""Convert between the client's single JSON state document and relational tables.

The frontend treats its whole state as one document (localStorage heritage), so the
API speaks that document; this module decomposes it into queryable SQL on write and
reassembles the exact same shape on read.

Collections (logs/done/bw/notes) map to tables; every other top-level key — ptr,
shortMode, timerEnd, future additions — round-trips through the app_state key/value
table untouched, so new frontend fields never require a migration.
"""

import json

REV_KEY = "_rev"
COLLECTION_KEYS = {"logs", "done", "bw", "notes"}


def _day(key):
    p, w, d = key.split("-")
    return int(p), int(w), int(d)


def get_rev(cur):
    cur.execute("SELECT v FROM app_state WHERE k = %s FOR UPDATE", (REV_KEY,))
    row = cur.fetchone()
    return json.loads(row["v"]) if row else 0


def assemble_state(cur):
    """Rebuild the legacy client document from the tables. Returns (rev, state)."""
    state = {"logs": {}, "done": {}, "bw": [], "notes": {}}
    rev = 0

    cur.execute("SELECT k, v FROM app_state")
    for row in cur.fetchall():
        if row["k"] == REV_KEY:
            rev = json.loads(row["v"])
        else:
            state[row["k"]] = json.loads(row["v"])

    cur.execute("SELECT * FROM workout_days")
    for row in cur.fetchall():
        key = f"{row['phase']}-{row['week']}-{row['day']}"
        if row["done_at"] is not None:
            state["done"][key] = row["done_at"]
        if row["cardio_min"] is not None or row["cardio_done"]:
            state["logs"].setdefault(key, {})["cardio"] = {
                "done": bool(row["cardio_done"]),
                "min": row["cardio_min"],
            }

    cur.execute("SELECT * FROM exercise_logs")
    for row in cur.fetchall():
        key = f"{row['phase']}-{row['week']}-{row['day']}"
        state["logs"].setdefault(key, {})[row["exercise_id"]] = {
            "sets": [],
            "swap": row["swap"],
            "ts": row["ts"],
        }

    cur.execute("SELECT * FROM sets ORDER BY phase, week, day, exercise_id, set_index")
    for row in cur.fetchall():
        key = f"{row['phase']}-{row['week']}-{row['day']}"
        sets = state["logs"][key][row["exercise_id"]]["sets"]
        while len(sets) < row["set_index"]:
            sets.append(None)  # holes: un-checked set positions
        w = float(row["weight"])
        sets.append({"w": int(w) if w.is_integer() else w, "r": row["reps"]})

    cur.execute("SELECT exercise_id, note FROM exercise_notes")
    for row in cur.fetchall():
        state["notes"][row["exercise_id"]] = row["note"]

    cur.execute("SELECT ts, lb FROM bodyweight ORDER BY ts")
    for row in cur.fetchall():
        lb = float(row["lb"])
        state["bw"].append({"ts": row["ts"], "lb": int(lb) if lb.is_integer() else lb})

    return rev, state


def replace_state(cur, state, new_rev):
    """Replace all user data with the given document, in the caller's transaction."""
    for table in ("sets", "exercise_logs", "workout_days", "exercise_notes", "bodyweight", "app_state"):
        cur.execute(f"DELETE FROM {table}")

    logs = state.get("logs") or {}
    done = state.get("done") or {}

    for key in set(logs) | set(done):
        p, w, d = _day(key)
        cardio = logs.get(key, {}).get("cardio") or {}
        cur.execute(
            "INSERT INTO workout_days (phase, week, day, done_at, cardio_done, cardio_min)"
            " VALUES (%s,%s,%s,%s,%s,%s)",
            (p, w, d, done.get(key), int(bool(cardio.get("done"))), cardio.get("min")),
        )

    for key, day_log in logs.items():
        p, w, d = _day(key)
        for ex_id, entry in day_log.items():
            if ex_id == "cardio" or entry is None:
                continue
            cur.execute(
                "INSERT INTO exercise_logs (phase, week, day, exercise_id, swap, ts)"
                " VALUES (%s,%s,%s,%s,%s,%s)",
                (p, w, d, ex_id, entry.get("swap") or 0, entry.get("ts") or 0),
            )
            for i, s in enumerate(entry.get("sets") or []):
                if not s:
                    continue  # null hole — position survives via set_index
                cur.execute(
                    "INSERT INTO sets (phase, week, day, exercise_id, set_index, weight, reps)"
                    " VALUES (%s,%s,%s,%s,%s,%s,%s)",
                    (p, w, d, ex_id, i, s.get("w") or 0, s.get("r") or 0),
                )

    for ex_id, note in (state.get("notes") or {}).items():
        cur.execute("INSERT INTO exercise_notes (exercise_id, note) VALUES (%s,%s)", (ex_id, note))

    for entry in state.get("bw") or []:
        cur.execute(
            "INSERT INTO bodyweight (ts, lb) VALUES (%s,%s) ON DUPLICATE KEY UPDATE lb = VALUES(lb)",
            (entry["ts"], entry["lb"]),
        )

    for k, v in state.items():
        if k in COLLECTION_KEYS:
            continue
        cur.execute("INSERT INTO app_state (k, v) VALUES (%s,%s)", (k, json.dumps(v)))
    cur.execute("INSERT INTO app_state (k, v) VALUES (%s,%s)", (REV_KEY, json.dumps(new_rev)))
