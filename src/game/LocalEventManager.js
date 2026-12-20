import { getLocalStorageItem, setLocalStorageItem } from "../utils/storage.js";

const COMPLETION_KEY = "apex_local_events_v1";
const SELECTION_KEY = "apex_local_event_selected_v1";

const LOCAL_EVENTS = [
    {
        id: "pb-breaker",
        name: "PB BREAKER",
        tag: "TIME ATTACK",
        description: "Set a clean lap at least 2% faster than your current personal best.",
        objective: "Beat your personal-best lap time by 2%. Your first clean lap sets the benchmark.",
        metric: "bestLapTime",
        reward: { xp: 200, credits: 350 }
    },
    {
        id: "clean-apex",
        name: "CLEAN APEX",
        tag: "RACECRAFT",
        description: "Complete at least one full lap without hitting a barrier or rival.",
        objective: "Complete one full lap without a wall or vehicle impact.",
        metric: "cleanLaps",
        target: 1,
        reward: { xp: 150, credits: 250 }
    },
    {
        id: "sideways-pro",
        name: "SIDEWAYS PRO",
        tag: "DRIFT TRIAL",
        description: "Bank 6,500 drift points across the three-lap race.",
        objective: "Earn 6,500 drift points. Build speed, commit to the slide, and hold the line.",
        metric: "driftPoints",
        target: 6500,
        reward: { xp: 200, credits: 400 }
    },
    {
        id: "rival-breaker",
        name: "RIVAL BREAKER",
        tag: "COMBAT",
        description: "Land two successful power-up hits on rival drivers.",
        objective: "Land two successful hits with offensive power-ups. A collected weapon is not a hit until it connects.",
        metric: "hitsLanded",
        target: 2,
        reward: { xp: 250, credits: 450 }
    },
    {
        id: "redline",
        name: "REDLINE",
        tag: "TOP SPEED",
        description: "Reach 220 km/h at least once during the event race.",
        objective: "Push your machine to 220 km/h. Use a straight, a boost marker, or a Turbo Cell.",
        metric: "maxSpeedKmh",
        target: 220,
        reward: { xp: 150, credits: 300 }
    },
    {
        id: "king-of-the-track",
        name: "KING OF THE TRACK",
        tag: "CHAMPIONSHIP",
        description: "Take first place against all three AI rivals.",
        objective: "Finish the race in 1st place against all three AI rivals.",
        metric: "position",
        target: 1,
        reward: { xp: 300, credits: 500 }
    }
];

function evaluateLocalEvent(eventId, metrics = {}, referenceLap = Infinity) {
    const event = LOCAL_EVENTS.find(item => item.id === eventId);
    if (!event) return false;

    if (eventId === "pb-breaker") {
        const bestLap = Number(metrics.bestLapTime);
        if (!Number.isFinite(bestLap) || bestLap <= 0) return false;
        if (Number(metrics.cleanLaps) < 1) return false;
        return Number.isFinite(referenceLap) && referenceLap > 0
            ? bestLap <= referenceLap * 0.98
            : true;
    }
    if (eventId === "king-of-the-track") return Number(metrics.position) === 1;
    return Number(metrics[event.metric]) >= event.target;
}

class LocalEventManager {
    constructor() {
        this.completed = this.loadCompleted();
        this.selectedId = this.loadSelection();
    }

    loadCompleted() {
        try {
            const value = JSON.parse(getLocalStorageItem(COMPLETION_KEY) || "[]");
            return Array.isArray(value)
                ? [...new Set(value.filter(id => LOCAL_EVENTS.some(event => event.id === id)))]
                : [];
        } catch {
            return [];
        }
    }

    loadSelection() {
        const stored = getLocalStorageItem(SELECTION_KEY);
        return LOCAL_EVENTS.some(event => event.id === stored) ? stored : LOCAL_EVENTS[0].id;
    }

    save() {
        setLocalStorageItem(COMPLETION_KEY, JSON.stringify(this.completed));
        setLocalStorageItem(SELECTION_KEY, this.selectedId);
    }

    get selected() {
        return LOCAL_EVENTS.find(event => event.id === this.selectedId) || LOCAL_EVENTS[0];
    }

    isCompleted(eventId) {
        return this.completed.includes(eventId);
    }

    select(eventId) {
        if (!LOCAL_EVENTS.some(event => event.id === eventId)) return false;
        this.selectedId = eventId;
        setLocalStorageItem(SELECTION_KEY, eventId);
        return true;
    }

    progress(eventId, metrics = {}, referenceLap = Infinity) {
        const event = LOCAL_EVENTS.find(item => item.id === eventId);
        if (!event) return { text: "NO EVENT", percent: 0, complete: false };

        if (eventId === "pb-breaker") {
            const bestLap = Number(metrics.bestLapTime);
            if (!Number.isFinite(bestLap) || bestLap <= 0) {
                return { text: Number.isFinite(referenceLap) ? "SET A NEW PERSONAL BEST" : "SET A CLEAN FIRST LAP", percent: 0, complete: false };
            }
            if (!Number.isFinite(referenceLap) || referenceLap <= 0) {
                const clean = Number(metrics.cleanLaps) > 0;
                return { text: clean ? "FIRST CLEAN LAP SET" : "LAP SET · CLEAN LAP REQUIRED", percent: clean ? 100 : 45, complete: clean };
            }
            const target = referenceLap * 0.98;
            const complete = bestLap <= target && Number(metrics.cleanLaps) > 0;
            return {
                text: `${bestLap.toFixed(2)}s / ${target.toFixed(2)}s · CLEAN LAP REQUIRED`,
                percent: Math.min(100, Math.max(0, (target / bestLap) * 100)),
                complete
            };
        }

        const current = Math.max(0, Number(eventId === "king-of-the-track" ? (Number(metrics.position) === 1 ? 1 : 0) : metrics[event.metric]) || 0);
        const target = event.target;
        const complete = current >= target;
        const text = eventId === "king-of-the-track"
            ? (complete ? "1ST PLACE SECURED" : "1ST PLACE REQUIRED")
            : `${Math.floor(current).toLocaleString()} / ${target.toLocaleString()} ${eventId === "clean-apex" ? "CLEAN LAPS" : eventId === "sideways-pro" ? "PTS" : eventId === "redline" ? "KM/H" : "HITS"}`;
        return { text, percent: Math.min(100, (current / target) * 100), complete };
    }

    complete(metrics = {}, referenceLap = Infinity) {
        const event = this.selected;
        const passed = evaluateLocalEvent(event.id, metrics, referenceLap);
        const firstClear = passed && !this.isCompleted(event.id);
        if (firstClear) {
            this.completed.push(event.id);
            this.save();
        }
        return { event, passed, firstClear, reward: firstClear ? event.reward : { xp: 0, credits: 0 } };
    }

    get all() {
        return LOCAL_EVENTS.map(event => ({ ...event, completed: this.isCompleted(event.id) }));
    }
}

export { LOCAL_EVENTS, LocalEventManager, evaluateLocalEvent };
