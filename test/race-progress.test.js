import test from "node:test";
import assert from "node:assert/strict";

class Vector3 {
    constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
    distanceTo(other) { return Math.hypot(this.x - other.x, this.y - other.y, this.z - other.z); }
    clone() { return new Vector3(this.x, this.y, this.z); }
    addScaledVector(other, scale) { this.x += other.x * scale; this.y += other.y * scale; this.z += other.z * scale; return this; }
    dot(other) { return this.x * other.x + this.y * other.y + this.z * other.z; }
    multiplyScalar(scale) { this.x *= scale; this.y *= scale; this.z *= scale; return this; }
}

// Vehicle reads the browser's Three.js global at module evaluation.
globalThis.window = {
    THREE: {
        Vector3,
        MathUtils: {
            clamp: (value, min, max) => Math.min(max, Math.max(min, value)),
            lerp: (start, end, alpha) => start + (end - start) * alpha
        }
    }
};
const { Vehicle } = await import("../src/game/Vehicle.js");

function makeVehicle() {
    const vehicle = Object.create(Vehicle.prototype);
    Object.assign(vehicle, {
        track: {
            checkpoints: [
                { position: new Vector3(0, 0, 0), radius: 2 },
                { position: new Vector3(10, 0, 0), radius: 2 },
                { position: new Vector3(20, 0, 0), radius: 2 }
            ],
            getClosestTrackInfo: () => ({ t: 0.5 })
        },
        position: new Vector3(),
        nextCheckpoint: 1,
        lap: 1,
        trackT: 0,
        totalProgress: 0,
        finished: false,
        finishTime: 0,
        currentLapStart: 0,
        bestLapTime: Infinity
    });
    return vehicle;
}

test("checkpoint sequence wraps at the start gate, times completed laps, and finishes after three laps", () => {
    const vehicle = makeVehicle();
    vehicle.position = new Vector3(10, 0, 0);
    vehicle.updateLapProgress(2);
    assert.equal(vehicle.nextCheckpoint, 2);
    assert.equal(vehicle.lap, 1);

    vehicle.position = new Vector3(20, 0, 0);
    vehicle.updateLapProgress(4);
    assert.equal(vehicle.nextCheckpoint, 0);
    assert.equal(vehicle.lap, 1);

    vehicle.position = new Vector3(0, 0, 0);
    vehicle.updateLapProgress(10);
    assert.equal(vehicle.nextCheckpoint, 1);
    assert.equal(vehicle.lap, 2);
    assert.equal(vehicle.bestLapTime, 10);
    assert.equal(vehicle.currentLapStart, 10);

    for (const raceClock of [20, 30]) {
        for (const checkpoint of [10, 20, 0]) {
            vehicle.position = new Vector3(checkpoint, 0, 0);
            vehicle.updateLapProgress(raceClock);
        }
    }
    assert.equal(vehicle.finished, true);
    assert.equal(vehicle.finishTime, 30);
    assert.equal(vehicle.lap, 3);
});

test("track-edge recovery receives frame delta and corrects an out-of-bounds car", () => {
    const vehicle = Object.create(Vehicle.prototype);
    vehicle.position = new Vector3(9, 0, 0);
    vehicle.velocity = new Vector3(0, 0, 0);
    vehicle.heading = 0;
    vehicle.speed = 0;
    vehicle.visualRoll = 0;
    vehicle.isPlayer = false;
    vehicle.collisionCooldown = 1;
    vehicle.track = {
        roadWidth: 10,
        boostPads: [],
        getClosestTrackInfo: () => ({
            lateral: 9,
            point: new Vector3(0, 0, 0),
            right: new Vector3(1, 0, 0)
        })
    };

    assert.doesNotThrow(() => vehicle.handleTrackCollisions({ playBump() {} }, 1 / 60));
    assert.ok(vehicle.position.x < 9, "the car should be nudged back toward the road");
    assert.ok(Number.isFinite(vehicle.speed));
});
