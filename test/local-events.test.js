import test from "node:test";
import assert from "node:assert/strict";
import { LocalEventManager, evaluateLocalEvent } from "../src/game/LocalEventManager.js";

function withStorage(run) {
    const previous = globalThis.localStorage;
    const values = new Map();
    globalThis.localStorage = {
        getItem(key) { return values.has(key) ? values.get(key) : null; },
        setItem(key, value) { values.set(key, String(value)); }
    };
    try { run(values); }
    finally {
        if (previous === undefined) delete globalThis.localStorage;
        else globalThis.localStorage = previous;
    }
}

test("local events validate lap, clean-driving, drift, combat and race-win goals", () => {
    assert.equal(evaluateLocalEvent("pb-breaker", { bestLapTime: 48, cleanLaps: 1 }, 49), true);
    assert.equal(evaluateLocalEvent("pb-breaker", { bestLapTime: 48.5, cleanLaps: 1 }, 49), false);
    assert.equal(evaluateLocalEvent("pb-breaker", { bestLapTime: 47, cleanLaps: 0 }, 49), false);
    assert.equal(evaluateLocalEvent("pb-breaker", { bestLapTime: 50, cleanLaps: 0 }, Infinity), false);
    assert.equal(evaluateLocalEvent("clean-apex", { cleanLaps: 1 }), true);
    assert.equal(evaluateLocalEvent("sideways-pro", { driftPoints: 6500 }), true);
    assert.equal(evaluateLocalEvent("rival-breaker", { hitsLanded: 2 }), true);
    assert.equal(evaluateLocalEvent("redline", { maxSpeedKmh: 220 }), true);
    assert.equal(evaluateLocalEvent("king-of-the-track", { position: 1 }), true);
    assert.equal(evaluateLocalEvent("king-of-the-track", { position: 2 }), false);
});

test("event selection and first-clear rewards persist without repeatable reward farming", () => {
    withStorage(values => {
        const events = new LocalEventManager();
        assert.equal(events.select("sideways-pro"), true);
        const first = events.complete({ driftPoints: 7000 });
        assert.equal(first.passed, true);
        assert.equal(first.firstClear, true);
        assert.deepEqual(first.reward, { xp: 200, credits: 400 });

        const replay = events.complete({ driftPoints: 8000 });
        assert.equal(replay.passed, true);
        assert.equal(replay.firstClear, false);
        assert.deepEqual(replay.reward, { xp: 0, credits: 0 });

        const restored = new LocalEventManager();
        assert.equal(restored.selectedId, "sideways-pro");
        assert.equal(restored.isCompleted("sideways-pro"), true);
        assert.equal(values.get("apex_local_events_v1"), JSON.stringify(["sideways-pro"]));
    });
});

test("unknown event identifiers cannot be selected or cleared", () => {
    const events = new LocalEventManager();
    assert.equal(events.select("not-a-real-event"), false);
    assert.equal(evaluateLocalEvent("not-a-real-event", {}), false);
});
