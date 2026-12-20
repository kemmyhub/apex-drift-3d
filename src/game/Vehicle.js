import { CAR_MODELS } from "./carCatalog.js";
import { applyTrackBoundaryResponse, getLateralRetention, getSteeringRate, stepLongitudinalSpeed } from "./VehiclePhysics.js";

const THREE = window.THREE;

class Vehicle {
        constructor(scene, track, options) {
            this.scene = scene;
            this.track = track;
            this.id = options.id;
            this.name = options.name;
            this.isPlayer = !!options.isPlayer;
            this.isAI = !!options.isAI;
            this.isRemote = !!options.isRemote;
            this.carSpec = options.carSpec || CAR_MODELS.find(c => c.id === options.carId) || CAR_MODELS[0];
            this.colorHex = options.colorHex || '#0ea5e9';
            this.aiSkill = options.aiSkill || 0.9;

            // Physics State
            this.position = new THREE.Vector3();
            this.velocity = new THREE.Vector3();
            this.heading = 0; // Radians
            this.speed = 0;
            this.steerAngle = 0;
            this.isDrifting = false;
            this.boostTimer = 0;
            this.nitroCharge = 0;
            this.weapon = null;
            this.shieldTimer = 0;
            this.stunTimer = 0;
            this.driftScore = 0;
            this.hitsLanded = 0;
            this.maxSpeedKmh = 0;
            this.collisionCount = 0;
            this.cleanLaps = 0;
            this.lapCollisionBaseline = 0;
            this.collisionCooldown = 0;
            this.visualRoll = 0;

            // Race Progress State
            this.lap = 1;
            this.nextCheckpoint = 1;
            this.trackT = 0;
            this.totalProgress = 0;
            this.finished = false;
            this.finishTime = 0;
            this.currentLapStart = 0;
            this.bestLapTime = Infinity;
            this.bestCleanLapTime = Infinity;

            // AI Navigation
            this.aiTargetT = 0.03;
            this.aiLaneOffset = (Math.random() - 0.5) * 8;

            // Visual Effects Buffers
            this.skidMarks = [];
            this.skidTimer = 0;
            this.smokePuffs = [];
            this.smokeTimer = 0;
            this.steerAngle = 0;
            this.visualPitch = 0;
            this.frontWheelPivots = [];
            this.boostParticles = [];

            this.mesh = this.createCarMesh();
            this.scene.add(this.mesh);
        }

        createCarMesh() {
            const root = new THREE.Group();
            const paintColor = new THREE.Color(this.colorHex);
            const paintMat = new THREE.MeshPhysicalMaterial({
                color: paintColor,
                metalness: 0.72,
                roughness: 0.22,
                clearcoat: 1,
                clearcoatRoughness: 0.12
            });
            const carbonMat = new THREE.MeshStandardMaterial({ color: 0x101820, metalness: 0.68, roughness: 0.34 });
            const trimMat = new THREE.MeshStandardMaterial({ color: 0x080e16, metalness: 0.4, roughness: 0.58 });
            const glassMat = new THREE.MeshPhysicalMaterial({
                color: 0x102b3d,
                metalness: 0.5,
                roughness: 0.13,
                clearcoat: 1,
                clearcoatRoughness: 0.06
            });
            const accentMat = new THREE.MeshStandardMaterial({
                color: paintColor,
                metalness: 0.65,
                roughness: 0.2,
                emissive: paintColor,
                emissiveIntensity: 0.12
            });

            const style = this.carSpec.bodyStyle || "coupe";
            const width = style === "prototype" ? 1.86 : style === "tuner" ? 2.08 : 1.98;
            const length = style === "prototype" ? 4.9 : 4.65;

            const footprint = new THREE.Shape();
            footprint.moveTo(-width * 0.28, -length * 0.5);
            footprint.quadraticCurveTo(-width * 0.45, -length * 0.43, -width * 0.47, -length * 0.27);
            footprint.lineTo(-width * 0.5, length * 0.15);
            footprint.quadraticCurveTo(-width * 0.48, length * 0.4, -width * 0.34, length * 0.48);
            footprint.lineTo(width * 0.34, length * 0.48);
            footprint.quadraticCurveTo(width * 0.48, length * 0.4, width * 0.5, length * 0.15);
            footprint.lineTo(width * 0.47, -length * 0.27);
            footprint.quadraticCurveTo(width * 0.45, -length * 0.43, width * 0.28, -length * 0.5);
            footprint.closePath();

            const undertray = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.34, 4.25), carbonMat);
            undertray.position.y = 0.39;
            root.add(undertray);

            const bodyGeometry = new THREE.ExtrudeGeometry(footprint, {
                depth: 0.58,
                bevelEnabled: true,
                bevelSegments: 3,
                steps: 1,
                bevelSize: 0.085,
                bevelThickness: 0.075
            });
            bodyGeometry.rotateX(-Math.PI / 2);
            const body = new THREE.Mesh(bodyGeometry, paintMat);
            body.position.y = 0.46;
            body.castShadow = true;
            body.receiveShadow = true;
            root.add(body);

            const cabinShape = new THREE.Shape();
            cabinShape.moveTo(-0.49, -1.28);
            cabinShape.quadraticCurveTo(-0.53, -1.02, -0.43, -0.7);
            cabinShape.lineTo(-0.35, 0.65);
            cabinShape.quadraticCurveTo(-0.28, 0.95, 0, 1.04);
            cabinShape.quadraticCurveTo(0.28, 0.95, 0.35, 0.65);
            cabinShape.lineTo(0.43, -0.7);
            cabinShape.quadraticCurveTo(0.53, -1.02, 0.49, -1.28);
            cabinShape.closePath();
            const cabinGeometry = new THREE.ExtrudeGeometry(cabinShape, {
                depth: style === "prototype" ? 0.68 : 0.72,
                bevelEnabled: true,
                bevelSegments: 3,
                steps: 1,
                bevelSize: 0.055,
                bevelThickness: 0.06
            });
            cabinGeometry.rotateX(-Math.PI / 2);
            const cabin = new THREE.Mesh(cabinGeometry, glassMat);
            cabin.position.y = 0.91;
            cabin.castShadow = true;
            root.add(cabin);

            const roof = new THREE.Mesh(
                new THREE.BoxGeometry(style === "prototype" ? 0.98 : 1.06, 0.12, 1.14),
                paintMat
            );
            roof.position.set(0, 1.59, -0.08);
            roof.castShadow = true;
            root.add(roof);

            const bonnet = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.095, 1.12), paintMat);
            bonnet.position.set(0, 1.01, 1.42);
            bonnet.castShadow = true;
            root.add(bonnet);

            const bonnetScoop = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.46), carbonMat);
            bonnetScoop.position.set(0, 1.105, 1.2);
            root.add(bonnetScoop);

            const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.11, 0.42), carbonMat);
            frontSplitter.position.set(0, 0.35, 2.22);
            root.add(frontSplitter);

            const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.19, 0.48), carbonMat);
            rearDiffuser.position.set(0, 0.32, -2.12);
            root.add(rearDiffuser);

            [-1, 1].forEach(side => {
                const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 2.72), carbonMat);
                sideSkirt.position.set(side * 1.02, 0.39, -0.02);
                root.add(sideSkirt);

                const sillAccent = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.055, 2.45), accentMat);
                sillAccent.position.set(side * 1.09, 0.51, -0.02);
                root.add(sillAccent);

                const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.24), paintMat);
                mirror.position.set(side * 0.94, 1.17, 0.42);
                root.add(mirror);
            });

            const headlightMat = new THREE.MeshBasicMaterial({ color: 0xf4f7ef });
            const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff394f });
            [-0.68, 0.68].forEach(x => {
                const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.13, 0.07), headlightMat);
                headlight.position.set(x, 0.76, 2.275);
                root.add(headlight);
                const tail = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.12, 0.07), tailLightMat);
                tail.position.set(x, 0.78, -2.29);
                root.add(tail);
            });

            const frontIntake = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.22, 0.06), trimMat);
            frontIntake.position.set(0, 0.63, 2.285);
            root.add(frontIntake);
            const frontAccent = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.045, 0.055), accentMat);
            frontAccent.position.set(0, 0.52, 2.25);
            root.add(frontAccent);

            const rearWing = new THREE.Group();
            const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(style === "tuner" ? 2.5 : 2.2, 0.11, 0.48), carbonMat);
            wingBlade.position.y = 0.32;
            rearWing.add(wingBlade);
            [-0.72, 0.72].forEach(x => {
                const support = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.35, 0.12), carbonMat);
                support.position.set(x, 0.13, 0);
                rearWing.add(support);
            });
            rearWing.position.set(0, 1.12, -2.02);
            root.add(rearWing);

            const wheelGeometry = new THREE.CylinderGeometry(0.43, 0.43, 0.34, 28);
            wheelGeometry.rotateZ(Math.PI / 2);
            const tireMaterial = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.98, metalness: 0.02 });
            const rimGeometry = new THREE.CylinderGeometry(0.265, 0.265, 0.355, 24);
            rimGeometry.rotateZ(Math.PI / 2);
            const rimMaterial = new THREE.MeshStandardMaterial({ color: 0xb8c4ca, metalness: 0.92, roughness: 0.2 });
            const spokeGeometry = new THREE.BoxGeometry(0.045, 0.29, 0.045);
            const discGeometry = new THREE.CylinderGeometry(0.19, 0.19, 0.055, 20);
            discGeometry.rotateZ(Math.PI / 2);
            const discMaterial = new THREE.MeshStandardMaterial({ color: 0x606a73, metalness: 0.86, roughness: 0.33 });

            this.wheels = [];
            this.frontWheelPivots = [];
            const wheelPositions = [
                [-1.05, 0.45, 1.38],
                [1.05, 0.45, 1.38],
                [-1.05, 0.45, -1.38],
                [1.05, 0.45, -1.38]
            ];
            wheelPositions.forEach((position, index) => {
                const pivot = new THREE.Group();
                pivot.position.set(position[0], position[1], position[2]);
                root.add(pivot);
                const tire = new THREE.Mesh(wheelGeometry, tireMaterial);
                tire.castShadow = true;
                pivot.add(tire);
                const rim = new THREE.Mesh(rimGeometry, rimMaterial);
                pivot.add(rim);
                const disc = new THREE.Mesh(discGeometry, discMaterial);
                pivot.add(disc);
                for (let spoke = 0; spoke < 6; spoke++) {
                    const bar = new THREE.Mesh(spokeGeometry, rimMaterial);
                    bar.position.x = 0.19;
                    bar.rotation.x = (spoke / 6) * Math.PI;
                    pivot.add(bar);
                    const farBar = bar.clone();
                    farBar.position.x = -0.19;
                    pivot.add(farBar);
                }
                const hub = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), accentMat);
                hub.position.x = 0.19;
                pivot.add(hub);
                const farHub = hub.clone();
                farHub.position.x = -0.19;
                pivot.add(farHub);

                const arch = new THREE.Mesh(
                    new THREE.TorusGeometry(0.46, 0.07, 7, 28),
                    carbonMat
                );
                arch.rotation.y = Math.PI / 2;
                arch.position.copy(pivot.position);
                root.add(arch);
                this.wheels.push(tire);
                if (index < 2) this.frontWheelPivots.push(pivot);
            });

            const exhaustMaterial = new THREE.MeshStandardMaterial({ color: 0x79858c, metalness: 0.9, roughness: 0.25 });
            [-0.48, 0.48].forEach(x => {
                const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.28, 12), exhaustMaterial);
                exhaust.rotation.x = Math.PI / 2;
                exhaust.position.set(x, 0.48, -2.27);
                root.add(exhaust);
            });

            this.flameMeshes = [];
            const flameGeometry = new THREE.ConeGeometry(0.13, 0.9, 8);
            flameGeometry.rotateX(-Math.PI / 2);
            const flameMaterial = new THREE.MeshBasicMaterial({ color: 0x8cecff, transparent: true, opacity: 0.88 });
            [-0.48, 0.48].forEach(x => {
                const flame = new THREE.Mesh(flameGeometry, flameMaterial);
                flame.position.set(x, 0.48, -2.62);
                flame.visible = false;
                root.add(flame);
                this.flameMeshes.push(flame);
            });

            this.shieldMesh = new THREE.Mesh(
                new THREE.TorusGeometry(2.15, 0.075, 10, 48),
                new THREE.MeshBasicMaterial({ color: 0x42e8ff, transparent: true, opacity: 0.82 })
            );
            this.shieldMesh.rotation.x = Math.PI / 2;
            this.shieldMesh.position.y = 1.15;
            this.shieldMesh.visible = false;
            root.add(this.shieldMesh);

            this.skidGeometry = new THREE.PlaneGeometry(0.3, 0.78);
            this.smokeGeometry = new THREE.SphereGeometry(0.24, 7, 6);
            return root;
        }

        placeOnGrid(gridIndex) {
            // Staggered 2x2 starting grid behind start line
            const row = Math.floor(gridIndex / 2);
            const col = gridIndex % 2 === 0 ? -1 : 1;
            const t = (1 - (0.015 + row * 0.018) + 1) % 1;
            const pt = this.track.curve.getPointAt(t);
            const tangent = this.track.curve.getTangentAt(t).normalize();
            const right = new THREE.Vector3(-tangent.z, 0, tangent.x);

            this.position.copy(pt).addScaledVector(right, col * 3.8);
            this.heading = Math.atan2(tangent.x, tangent.z);
            this.velocity.set(0, 0, 0);
            this.speed = 0;
            this.lap = 1;
            this.nextCheckpoint = 1;
            this.trackT = t;
            this.totalProgress = - (0.015 + row * 0.018);
            this.finished = false;
            this.boostTimer = 0;
            this.hitsLanded = 0;
            this.maxSpeedKmh = 0;
            this.collisionCount = 0;
            this.cleanLaps = 0;
            this.lapCollisionBaseline = 0;
            this.collisionCooldown = 0;
            this.bestCleanLapTime = Infinity;
            this.weapon = null;
            this.shieldTimer = 0;
            this.stunTimer = 0;
            this.aiTargetT = (t + 0.035) % 1;
            this.syncMeshTransform(0);
        }

        resetToTrack() {
            const info = this.track.getClosestTrackInfo(this.position);
            const tangent = this.track.curve.getTangentAt(info.t).normalize();
            this.position.copy(info.point);
            this.position.y = 0;
            this.heading = Math.atan2(tangent.x, tangent.z);
            this.velocity.set(0, 0, 0);
            this.speed = 0;
            this.boostTimer = 0;
        }

        update(dt, input, allVehicles, raceActive, raceClock, sound, freeDrive = false) {
            if (this.isRemote) {
                // Smoothly interpolate remote multiplayer car
                if (this.remoteTargetPos) {
                    this.position.lerp(this.remoteTargetPos, Math.min(1, dt * 14));
                    // Shortest angular interpolation
                    let diff = this.remoteTargetHeading - this.heading;
                    while (diff > Math.PI) diff -= Math.PI * 2;
                    while (diff < -Math.PI) diff += Math.PI * 2;
                    this.heading += diff * Math.min(1, dt * 14);
                }
                this.syncMeshTransform(dt);
                return;
            }

            let throttle = 0;
            let steer = 0;
            let drift = false;

            if ((raceActive || freeDrive) && !this.finished) {
                if (this.isPlayer) {
                    throttle = (input.up ? 1 : 0) - (input.down ? 1 : 0);
                    steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
                    drift = input.drift;
                } else if (this.isAI) {
                    const aiCtrl = this.computeAIControls();
                    throttle = aiCtrl.throttle;
                    steer = aiCtrl.steer;
                    drift = aiCtrl.drift;
                }
            } else if (this.finished) {
                // Finished cars coast rather than continuing to accelerate at race pace.
                throttle = 0;
                steer = 0;
            }

            if (this.stunTimer > 0) {
                throttle = 0;
                steer *= 0.22;
                drift = false;
            }

            if (this.collisionCooldown > 0) this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);

            // Boost timer countdown
            if (this.boostTimer > 0) {
                this.boostTimer = Math.max(0, this.boostTimer - dt);
            }

            if (this.isPlayer && drift && Math.abs(this.speed) > 22 && Math.abs(steer) > 0.12) {
                this.nitroCharge = Math.min(100, this.nitroCharge + dt * (8 + Math.abs(this.speed) * 0.12));
                this.driftScore += Math.round(dt * Math.abs(this.speed) * 3.2);
            }
            if (this.isPlayer && input.boost && this.speed > 12 && this.nitroCharge >= 25 && this.boostTimer <= 0.12) {
                this.nitroCharge = Math.max(0, this.nitroCharge - 25); this.boostTimer = this.carSpec.nitroDuration || 1.45; sound.playBoost();
            }
            const boostMultiplier = this.boostTimer > 0 ? 1.34 : 1.0;
            const aiPace = this.isAI ? this.aiSkill : 1;
            this.speed = stepLongitudinalSpeed({
                speed: this.speed,
                throttle,
                dt,
                accelForce: this.carSpec.accelForce,
                maxSpeed: this.carSpec.maxSpeed * aiPace,
                maxReverseSpeed: 18,
                boostMultiplier
            });
            if (this.isPlayer) this.maxSpeedKmh = Math.max(this.maxSpeedKmh || 0, Math.round(Math.abs(this.speed) * 2.85));

            // Speed-sensitive steering, tyre grip and a controllable rear slip angle.
            this.isDrifting = drift && Math.abs(this.speed) > 22 && Math.abs(steer) > 0.08;
            const speedTurnFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / Math.max(1, this.carSpec.maxSpeed), 0, 1);
            const reverseSign = this.speed >= -0.5 ? 1 : -1;
            const steeringResponse = getSteeringRate(this.speed, this.carSpec.turnRate, this.isDrifting);
            this.steerAngle = THREE.MathUtils.lerp(this.steerAngle || 0, steer * (this.isDrifting ? 0.52 : 0.34), Math.min(1, dt * 9));
            this.heading += steer * steeringResponse * reverseSign * (this.isDrifting ? 1.08 : 0.92) * dt;

            const forward = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
            const right = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));
            const lateral = this.velocity.dot(right);
            const lateralRetention = getLateralRetention(this.isDrifting, this.carSpec.grip, dt);
            const driftAuthority = this.isDrifting ? 0.72 : 0.12;
            const lateralAcceleration = steer * Math.abs(this.speed) * driftAuthority;
            const maximumSlip = Math.max(4, Math.abs(this.speed) * (this.isDrifting ? 0.92 : 0.24));
            const nextLateral = THREE.MathUtils.clamp(lateral * lateralRetention + lateralAcceleration * dt, -maximumSlip, maximumSlip);
            this.velocity.copy(forward).multiplyScalar(this.speed).addScaledVector(right, nextLateral);
            this.position.addScaledVector(this.velocity, dt);

            this.driftAngle = THREE.MathUtils.lerp(
                this.driftAngle || 0,
                Math.atan2(nextLateral, Math.max(1, Math.abs(this.speed))),
                Math.min(1, dt * (this.isDrifting ? 7 : 4.5))
            );
            const targetRoll = -steer * (this.isDrifting ? 0.2 : 0.065) * speedTurnFactor;
            this.visualRoll = THREE.MathUtils.lerp(this.visualRoll, targetRoll, Math.min(1, dt * 7));
            const targetPitch = throttle > 0 ? -0.035 * speedTurnFactor : throttle < 0 ? 0.055 * speedTurnFactor : 0;
            this.visualPitch = THREE.MathUtils.lerp(this.visualPitch || 0, targetPitch, Math.min(1, dt * 5));

            // Track Boundary Collision & Boost Pad Detection
            this.handleTrackCollisions(sound, dt);

            // Lap & Checkpoint Progression
            if (raceActive && !this.finished) {
                this.updateLapProgress(raceClock);
            }

            // Tire Skid Marks & Boost Flames
            this.updateEffects(dt);
            this.syncMeshTransform(dt);
        }

        computeAIControls() {
            const info = this.track.getClosestTrackInfo(this.position);
            const trackLength = this.track.length || this.track.curve.getLength();
            const speed = Math.abs(this.speed);
            const lookAheadDistance = THREE.MathUtils.clamp(34 + speed * 0.72, 34, 112);
            const targetT = (info.t + lookAheadDistance / trackLength) % 1;
            const farT = (info.t + Math.min(lookAheadDistance * 2.05, 210) / trackLength) % 1;
            const targetPoint = this.track.curve.getPointAt(targetT);
            const targetTangent = this.track.curve.getTangentAt(targetT).normalize();
            const targetRight = new THREE.Vector3(-targetTangent.z, 0, targetTangent.x);
            targetPoint.addScaledVector(targetRight, this.aiLaneOffset);

            const toTarget = targetPoint.clone().sub(this.position);
            const desiredHeading = Math.atan2(toTarget.x, toTarget.z);
            let headingError = desiredHeading - this.heading;
            while (headingError > Math.PI) headingError -= Math.PI * 2;
            while (headingError < -Math.PI) headingError += Math.PI * 2;

            const farTangent = this.track.curve.getTangentAt(farT).normalize();
            const farHeading = Math.atan2(farTangent.x, farTangent.z);
            let bendAngle = farHeading - desiredHeading;
            while (bendAngle > Math.PI) bendAngle -= Math.PI * 2;
            while (bendAngle < -Math.PI) bendAngle += Math.PI * 2;

            const turnDemand = Math.max(Math.abs(headingError), Math.abs(bendAngle) * 0.78);
            const steer = THREE.MathUtils.clamp(headingError * 2.45 + Math.sign(headingError || 1) * Math.abs(bendAngle) * 0.24, -1, 1);
            const baseSpeed = this.carSpec.maxSpeed * this.aiSkill;
            const cornerSpeed = baseSpeed * (1 - THREE.MathUtils.clamp(turnDemand * 0.78, 0, 0.42));
            const speedError = cornerSpeed - speed;
            const throttle = speedError < -6
                ? -THREE.MathUtils.clamp((-speedError) / 28, 0.28, 1)
                : speedError > 5 ? 1 : 0.18;
            const drift = turnDemand > 0.29 && speed > baseSpeed * 0.46;

            return { throttle, steer, drift };
        }

        handleTrackCollisions(sound, dt) {
            const info = this.track.getClosestTrackInfo(this.position);
            // The car's body and tyres need clearance from the painted road edge.
            const maxLateral = Math.max(1.25, this.track.roadWidth / 2 - 1.55);
            const lateral = Number.isFinite(info.lateral) ? info.lateral : 0;
            if (Math.abs(lateral) > maxLateral) {
                const side = Math.sign(lateral) || 1;
                const corrected = info.point.clone().addScaledVector(info.right, side * maxLateral);
                const penetration = Math.abs(lateral) - maxLateral;
                const correction = THREE.MathUtils.clamp(dt * (12 + penetration * 0.8), 0.22, 0.9);
                this.position.x = THREE.MathUtils.lerp(this.position.x, corrected.x, correction);
                this.position.z = THREE.MathUtils.lerp(this.position.z, corrected.z, correction);

                // A barrier contact scrubs speed and pushes the car back into the racing line.
                const outwardSpeed = this.velocity.dot(info.right) * side;
                if (outwardSpeed > 0) {
                    this.velocity.addScaledVector(info.right, -outwardSpeed * 1.2 * side);
                    this.velocity.multiplyScalar(THREE.MathUtils.clamp(1 - penetration * 0.012, 0.76, 0.98));
                }
                const forward = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
                this.speed = this.velocity.dot(forward);
                if (penetration > 1.2) this.visualRoll = THREE.MathUtils.lerp(this.visualRoll, -side * 0.12, 0.35);
                if (this.isPlayer && penetration > 0.2) {
                    if (this.collisionCooldown <= 0) {
                        this.collisionCount = (this.collisionCount || 0) + 1;
                        this.collisionCooldown = 0.7;
                    }
                    if (Math.abs(outwardSpeed) > 8) sound.playBump();
                }
            }

            // Boost pad trigger
            for (const pad of this.track.boostPads) {
                if (this.position.distanceToSquared(pad.position) < pad.radius * pad.radius) {
                    if (this.boostTimer < 0.8 && this.isPlayer) { sound.playBoost(); this.nitroCharge = Math.min(100, this.nitroCharge + 12); }
                    this.boostTimer = 1.65;
                }
            }
        }

        updateLapProgress(raceClock) {
            const info = this.track.getClosestTrackInfo(this.position);
            this.trackT = info.t;

            // Check sequential checkpoint gate
            const cp = this.track.checkpoints[this.nextCheckpoint];
            if (cp && this.position.distanceTo(cp.position) < cp.radius * 1.45) {
                this.nextCheckpoint = (this.nextCheckpoint + 1) % this.track.checkpoints.length;
                if (this.nextCheckpoint === 1) {
                    // Completed full circuit lap!
                    const lapDuration = raceClock - this.currentLapStart;
                    const cleanLap = (this.collisionCount || 0) === (this.lapCollisionBaseline || 0);
                    if (cleanLap) {
                        this.cleanLaps = (this.cleanLaps || 0) + 1;
                        if (lapDuration > 4 && lapDuration < this.bestCleanLapTime) this.bestCleanLapTime = lapDuration;
                    }
                    this.lapCollisionBaseline = this.collisionCount || 0;
                    if (lapDuration > 4 && lapDuration < this.bestLapTime) {
                        this.bestLapTime = lapDuration;
                    }
                    this.currentLapStart = raceClock;
                    this.lap++;

                    if (this.lap > 3) {
                        this.lap = 3;
                        this.finished = true;
                        this.finishTime = raceClock;
                    }
                }
            }

            // Continuous progress score for live race standings
            const checkpointFraction = ((this.nextCheckpoint - 1 + this.track.checkpoints.length) % this.track.checkpoints.length) / this.track.checkpoints.length;
            this.totalProgress = (this.lap - 1) + Math.max(checkpointFraction, this.trackT * 0.95);
        }

        updateEffects(dt) {
            const showBoost = this.boostTimer > 0;
            for (const flame of this.flameMeshes) {
                flame.visible = showBoost;
                if (showBoost) flame.scale.z = 0.65 + Math.random() * 0.75;
            }

            this.skidTimer += dt;
            if (this.isDrifting && this.skidTimer >= 0.085) {
                this.skidTimer = 0;
                const right = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));
                const back = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
                [-0.92, 0.92].forEach(side => {
                    const markPosition = this.position.clone()
                        .addScaledVector(right, side)
                        .addScaledVector(back, 1.4);
                    const material = new THREE.MeshBasicMaterial({
                        color: 0x090d12,
                        transparent: true,
                        opacity: 0.56,
                        depthWrite: false
                    });
                    const mark = new THREE.Mesh(this.skidGeometry, material);
                    mark.position.set(markPosition.x, 0.055, markPosition.z);
                    mark.rotation.x = -Math.PI / 2;
                    mark.rotation.z = -this.heading;
                    this.scene.add(mark);
                    this.skidMarks.push(mark);
                });
                while (this.skidMarks.length > 48) {
                    const old = this.skidMarks.shift();
                    this.scene.remove(old);
                    old.material.dispose();
                }
            }

            this.smokeTimer += dt;
            if (this.isDrifting && this.smokeTimer >= 0.12) {
                this.smokeTimer = 0;
                const right = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));
                const back = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
                [-0.94, 0.94].forEach(side => {
                    const position = this.position.clone()
                        .addScaledVector(right, side)
                        .addScaledVector(back, 1.42);
                    const material = new THREE.MeshBasicMaterial({
                        color: 0xc7cbd0,
                        transparent: true,
                        opacity: 0.22,
                        depthWrite: false
                    });
                    const puff = new THREE.Mesh(this.smokeGeometry, material);
                    puff.position.set(position.x, 0.22, position.z);
                    const scale = 0.45 + Math.random() * 0.24;
                    puff.scale.setScalar(scale);
                    this.scene.add(puff);
                    this.smokePuffs.push({ mesh: puff, life: 0.72, duration: 0.72, scale });
                });
            }

            for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
                const puff = this.smokePuffs[i];
                puff.life -= dt;
                const progress = 1 - Math.max(0, puff.life) / puff.duration;
                puff.mesh.position.y += dt * 0.82;
                puff.mesh.scale.setScalar(puff.scale + progress * 1.25);
                puff.mesh.material.opacity = Math.max(0, 0.22 * (1 - progress));
                if (puff.life <= 0) {
                    this.scene.remove(puff.mesh);
                    puff.mesh.material.dispose();
                    this.smokePuffs.splice(i, 1);
                }
            }
        }

        syncMeshTransform(dt) {
            this.mesh.position.copy(this.position);
            this.mesh.rotation.y = this.heading;
            this.mesh.rotation.z = this.visualRoll;
            this.mesh.rotation.x = this.visualPitch || 0;
            if (this.shieldMesh) this.shieldMesh.visible = this.shieldTimer > 0;

            const wheelSpin = this.speed * dt * 2.2;
            for (const wheel of this.wheels) wheel.rotation.x += wheelSpin;
            for (const pivot of this.frontWheelPivots) pivot.rotation.y = this.steerAngle * 0.55;
        }

        dispose() {
            this.scene.remove(this.mesh);
            for (const mark of this.skidMarks) {
                this.scene.remove(mark);
                mark.material.dispose();
            }
            for (const puff of this.smokePuffs) {
                this.scene.remove(puff.mesh);
                puff.mesh.material.dispose();
            }
            const geometries = new Set();
            const materials = new Set();
            this.mesh.traverse(object => {
                if (object.geometry) geometries.add(object.geometry);
                if (Array.isArray(object.material)) object.material.forEach(material => materials.add(material));
                else if (object.material) materials.add(object.material);
            });
            geometries.forEach(geometry => geometry.dispose());
            materials.forEach(material => material.dispose());
            if (this.skidGeometry) this.skidGeometry.dispose();
            if (this.smokeGeometry) this.smokeGeometry.dispose();
            this.skidMarks = [];
            this.smokePuffs = [];
            this.scene.remove(this.mesh);
        }
    }

    // -------------------------------------------------------------------------
    // 5. REAL-TIME MULTIPLAYER ROOM ENGINE (BroadcastChannel + LocalStorage)
    // -------------------------------------------------------------------------

export { Vehicle };
