const THREE = window.THREE;
import { getTrackConfig } from "./TrackCatalog.js";
import { createSeededRandom } from "./TrackRandom.js";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

class RaceTrack {
    constructor(scene, trackId = "neon-coast") {
        this.scene = scene;
        this.group = new THREE.Group();
        this.config = getTrackConfig(trackId);
        this.trackId = this.config.id;
        this.roadWidth = this.config.roadWidth;
        this.samples = 360;
        this.checkpoints = [];
        this.boostPads = [];
        this.buildCircuit();
        this.scene.add(this.group);
    }

    buildCircuit() {
        const points = this.config.points.map(point => new THREE.Vector3(point[0], point[1], point[2]));
        this.curve = new THREE.CatmullRomCurve3(points, true, "catmullrom", 0.45);
        this.curvePoints = this.curve.getSpacedPoints(this.samples);
        this.length = this.curve.getLength();
        this.buildEnvironmentBase();
        this.buildRoadMesh();
        this.buildTrackFurniture();
        this.buildStartFinishGantry();
        this.buildCheckpoints();
        this.buildBoostPads();
        this.buildScenery();
    }

    buildEnvironmentBase() {
        const water = new THREE.Mesh(
            new THREE.PlaneGeometry(1900, 1900),
            new THREE.MeshStandardMaterial({
                color: this.trackId === "desert-run" ? 0x162f3b : 0x164e69,
                roughness: 0.34,
                metalness: 0.22
            })
        );
        water.rotation.x = -Math.PI / 2;
        water.position.y = -1.25;
        water.receiveShadow = true;
        this.group.add(water);

        const terrain = new THREE.Mesh(
            new THREE.CircleGeometry(this.trackId === "alpine-pass" ? 575 : 545, 128),
            new THREE.MeshStandardMaterial({
                color: this.config.groundColor,
                roughness: 0.98,
                metalness: 0.015,
                flatShading: true
            })
        );
        terrain.rotation.x = -Math.PI / 2;
        terrain.position.y = -0.72;
        terrain.receiveShadow = true;
        this.group.add(terrain);

        const shoreline = new THREE.Mesh(
            new THREE.RingGeometry(535, 548, 128),
            new THREE.MeshStandardMaterial({ color: 0xb9c8b1, roughness: 0.92, side: THREE.DoubleSide })
        );
        shoreline.rotation.x = -Math.PI / 2;
        shoreline.position.y = -0.67;
        this.group.add(shoreline);

        if (this.trackId === "desert-run") {
            const sandMat = new THREE.MeshStandardMaterial({ color: 0xb78b55, roughness: 1, flatShading: true });
            for (let i = 0; i < 12; i++) {
                const dune = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10), sandMat);
                const angle = (i / 12) * Math.PI * 2;
                const radius = 430 + (i % 3) * 25;
                dune.position.set(Math.cos(angle) * radius, -3, Math.sin(angle) * radius);
                dune.scale.set(90 + (i % 4) * 18, 16 + (i % 3) * 4, 52 + (i % 5) * 12);
                dune.rotation.y = -angle;
                this.group.add(dune);
            }
        }
    }

    createAsphaltTexture() {
        const canvas = document.createElement("canvas");
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#282d35";
        ctx.fillRect(0, 0, 512, 512);
        const random = createSeededRandom(this.trackId + "-asphalt");
        for (let i = 0; i < 22000; i++) {
            const shade = 34 + Math.floor(random() * 42);
            const alpha = 0.08 + random() * 0.23;
            ctx.fillStyle = "rgba(" + shade + "," + shade + "," + (shade + 4) + "," + alpha + ")";
            const size = 0.4 + random() * 2.1;
            ctx.fillRect(random() * 512, random() * 512, size, size);
        }
        for (let i = 0; i < 80; i++) {
            ctx.strokeStyle = "rgba(5,8,13," + (0.04 + random() * 0.08) + ")";
            ctx.lineWidth = 1 + random() * 2;
            ctx.beginPath();
            const x = random() * 512;
            const y = random() * 512;
            ctx.moveTo(x, y);
            ctx.lineTo(x + random() * 22 - 11, y + random() * 44);
            ctx.stroke();
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 8;
        texture.needsUpdate = true;
        return texture;
    }

    buildRibbon(side, innerOffset, outerOffset, y, material, alternating = false) {
        const positions = [];
        const colors = [];
        const indices = [];
        for (let i = 0; i <= this.samples; i++) {
            const t = (i % this.samples) / this.samples;
            const point = this.curve.getPointAt(t);
            const tangent = this.curve.getTangentAt(t).normalize();
            const right = new THREE.Vector3(-tangent.z, 0, tangent.x);
            const a = point.clone().addScaledVector(right, side * innerOffset);
            const b = point.clone().addScaledVector(right, side * outerOffset);
            positions.push(a.x, y, a.z, b.x, y, b.z);
            const isRed = alternating && Math.floor(i / 5) % 2 === 0;
            const color = isRed ? new THREE.Color(0xd84b4b) : new THREE.Color(0xe7e6dc);
            if (alternating) {
                colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
            }
            if (i < this.samples) {
                const base = i * 2;
                indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
            }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        if (alternating) geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, material);
        mesh.frustumCulled = false;
        this.group.add(mesh);
        return mesh;
    }

    buildRoadMesh() {
        const half = this.roadWidth / 2;
        const positions = [];
        const uvs = [];
        const indices = [];
        for (let i = 0; i <= this.samples; i++) {
            const t = (i % this.samples) / this.samples;
            const point = this.curve.getPointAt(t);
            const tangent = this.curve.getTangentAt(t).normalize();
            const right = new THREE.Vector3(-tangent.z, 0, tangent.x);
            const left = point.clone().addScaledVector(right, -half);
            const rightEdge = point.clone().addScaledVector(right, half);
            positions.push(left.x, 0.035, left.z, rightEdge.x, 0.035, rightEdge.z);
            uvs.push(0, i * 0.18, 1, i * 0.18);
            if (i < this.samples) {
                const base = i * 2;
                indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
            }
        }
        const roadGeometry = new THREE.BufferGeometry();
        roadGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        roadGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
        roadGeometry.setIndex(indices);
        roadGeometry.computeVertexNormals();
        const roadMaterial = new THREE.MeshStandardMaterial({
            map: this.createAsphaltTexture(),
            color: 0xffffff,
            roughness: 0.94,
            metalness: 0.02,
            side: THREE.DoubleSide
        });
        const road = new THREE.Mesh(roadGeometry, roadMaterial);
        road.receiveShadow = true;
        road.frustumCulled = false;
        this.group.add(road);

        const shoulderMaterial = new THREE.MeshStandardMaterial({ color: 0x555a5c, roughness: 0.96, side: THREE.DoubleSide });
        this.buildRibbon(-1, half, half + 9, 0.012, shoulderMaterial);
        this.buildRibbon(1, half, half + 9, 0.012, shoulderMaterial);

        const curbMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
        this.buildRibbon(-1, half - 0.1, half + 1.45, 0.046, curbMaterial, true);
        this.buildRibbon(1, half - 0.1, half + 1.45, 0.046, curbMaterial, true);

        const edgeMaterial = new THREE.MeshBasicMaterial({ color: 0xf4f0de });
        this.buildRibbon(-1, half - 0.28, half - 0.08, 0.055, edgeMaterial);
        this.buildRibbon(1, half - 0.28, half - 0.08, 0.055, edgeMaterial);

        const dashGeometry = new THREE.BoxGeometry(0.16, 0.025, 2.2);
        const dashMaterial = new THREE.MeshBasicMaterial({ color: 0xaab3bc });
        const dashCount = 30;
        const dashes = new THREE.InstancedMesh(dashGeometry, dashMaterial, dashCount);
        const helper = new THREE.Object3D();
        for (let i = 0; i < dashCount; i++) {
            const t = i / dashCount;
            const point = this.curve.getPointAt(t);
            const tangent = this.curve.getTangentAt(t).normalize();
            helper.position.set(point.x, 0.065, point.z);
            helper.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
            helper.updateMatrix();
            dashes.setMatrixAt(i, helper.matrix);
        }
        dashes.instanceMatrix.needsUpdate = true;
        this.group.add(dashes);
    }

    buildTrackFurniture() {
        const railMaterial = new THREE.MeshStandardMaterial({ color: 0x6f7d89, metalness: 0.78, roughness: 0.27 });
        const railDark = new THREE.MeshStandardMaterial({ color: 0x222d36, metalness: 0.55, roughness: 0.42 });
        const railOffset = this.roadWidth / 2 + 4.5;
        const helper = new THREE.Object3D();
        for (const side of [-1, 1]) {
            const railPoints = [];
            for (let i = 0; i < this.samples; i += 1) {
                const t = i / this.samples;
                const point = this.curve.getPointAt(t);
                const tangent = this.curve.getTangentAt(t).normalize();
                const right = new THREE.Vector3(-tangent.z, 0, tangent.x);
                const edge = point.addScaledVector(right, side * railOffset);
                railPoints.push(new THREE.Vector3(edge.x, 0.95, edge.z));
            }
            const railCurve = new THREE.CatmullRomCurve3(railPoints, true, "catmullrom", 0.35);
            const upperRail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, this.samples, 0.13, 7, true), railMaterial);
            const lowerPoints = railPoints.map(point => new THREE.Vector3(point.x, 0.52, point.z));
            const lowerCurve = new THREE.CatmullRomCurve3(lowerPoints, true, "catmullrom", 0.35);
            const lowerRail = new THREE.Mesh(new THREE.TubeGeometry(lowerCurve, this.samples, 0.09, 6, true), railDark);
            this.group.add(upperRail, lowerRail);

            const postCount = 48;
            const postGeometry = new THREE.BoxGeometry(0.22, 1.1, 0.22);
            const posts = new THREE.InstancedMesh(postGeometry, railDark, postCount);
            for (let i = 0; i < postCount; i++) {
                const t = i / postCount;
                const point = this.curve.getPointAt(t);
                const tangent = this.curve.getTangentAt(t).normalize();
                const right = new THREE.Vector3(-tangent.z, 0, tangent.x);
                const edge = point.addScaledVector(right, side * railOffset);
                helper.position.set(edge.x, 0.47, edge.z);
                helper.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
                helper.scale.set(1, 1, 1);
                helper.updateMatrix();
                posts.setMatrixAt(i, helper.matrix);
            }
            posts.instanceMatrix.needsUpdate = true;
            this.group.add(posts);
        }

        const lampGeometry = new THREE.BoxGeometry(0.22, 8.2, 0.22);
        const lampMaterial = new THREE.MeshStandardMaterial({ color: 0x283845, metalness: 0.62, roughness: 0.35 });
        const lampCount = 22;
        const lamps = new THREE.InstancedMesh(lampGeometry, lampMaterial, lampCount * 2);
        const lampHeadGeometry = new THREE.BoxGeometry(1.8, 0.16, 0.52);
        const lampHeadMaterial = new THREE.MeshBasicMaterial({ color: 0xffdfad });
        const lampHeads = new THREE.InstancedMesh(lampHeadGeometry, lampHeadMaterial, lampCount * 2);
        let index = 0;
        for (let i = 0; i < lampCount; i++) {
            const t = i / lampCount;
            if (i % 2) continue;
            const point = this.curve.getPointAt(t);
            const tangent = this.curve.getTangentAt(t).normalize();
            const right = new THREE.Vector3(-tangent.z, 0, tangent.x);
            for (const side of [-1, 1]) {
                const edge = point.clone().addScaledVector(right, side * (this.roadWidth / 2 + 13));
                helper.position.set(edge.x, 4.1, edge.z);
                helper.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
                helper.updateMatrix();
                lamps.setMatrixAt(index, helper.matrix);
                helper.position.set(edge.x - side * 0.9, 8.0, edge.z);
                helper.scale.set(1, 1, 1);
                helper.updateMatrix();
                lampHeads.setMatrixAt(index, helper.matrix);
                index++;
            }
        }
        lamps.count = index;
        lampHeads.count = index;
        lamps.instanceMatrix.needsUpdate = true;
        lampHeads.instanceMatrix.needsUpdate = true;
        this.group.add(lamps, lampHeads);
    }

    buildStartFinishGantry() {
        const point = this.curve.getPointAt(0);
        const tangent = this.curve.getTangentAt(0).normalize();
        const angle = Math.atan2(tangent.x, tangent.z);
        const gantry = new THREE.Group();
        gantry.position.copy(point);
        gantry.rotation.y = angle;

        const checkCanvas = document.createElement("canvas");
        checkCanvas.width = 256;
        checkCanvas.height = 64;
        const ctx = checkCanvas.getContext("2d");
        for (let x = 0; x < 16; x++) {
            for (let y = 0; y < 4; y++) {
                ctx.fillStyle = (x + y) % 2 ? "#111821" : "#f2f1e9";
                ctx.fillRect(x * 16, y * 16, 16, 16);
            }
        }
        const checkTex = new THREE.CanvasTexture(checkCanvas);
        const startLine = new THREE.Mesh(
            new THREE.PlaneGeometry(this.roadWidth, 3.5),
            new THREE.MeshBasicMaterial({ map: checkTex, side: THREE.DoubleSide })
        );
        startLine.rotation.x = -Math.PI / 2;
        startLine.position.y = 0.07;
        gantry.add(startLine);

        const pillarMaterial = new THREE.MeshStandardMaterial({ color: 0x101c29, metalness: 0.7, roughness: 0.28 });
        const accentMaterial = new THREE.MeshBasicMaterial({ color: 0xe9ff64 });
        const pillarGeometry = new THREE.BoxGeometry(1.05, 8.6, 1.05);
        for (const side of [-1, 1]) {
            const pillar = new THREE.Mesh(pillarGeometry, pillarMaterial);
            pillar.position.set(side * (this.roadWidth / 2 + 1.9), 4.3, 0);
            pillar.castShadow = true;
            gantry.add(pillar);
            const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 6.5, 0.12), accentMaterial);
            lightBar.position.set(side * (this.roadWidth / 2 + 1.25), 4.2, 0);
            gantry.add(lightBar);
        }
        const crossBeam = new THREE.Mesh(
            new THREE.BoxGeometry(this.roadWidth + 5, 1.0, 1.25),
            pillarMaterial
        );
        crossBeam.position.y = 8.3;
        crossBeam.castShadow = true;
        gantry.add(crossBeam);

        const signCanvas = document.createElement("canvas");
        signCanvas.width = 1024;
        signCanvas.height = 256;
        const signCtx = signCanvas.getContext("2d");
        const gradient = signCtx.createLinearGradient(0, 0, 1024, 0);
        gradient.addColorStop(0, "#101b2a");
        gradient.addColorStop(0.55, "#25384a");
        gradient.addColorStop(1, "#111b2b");
        signCtx.fillStyle = gradient;
        signCtx.fillRect(0, 0, 1024, 256);
        signCtx.fillStyle = "#eaff6b";
        signCtx.fillRect(0, 0, 18, 256);
        signCtx.font = "900 94px Arial";
        signCtx.fillStyle = "#f6f7f0";
        signCtx.textAlign = "center";
        signCtx.textBaseline = "middle";
        signCtx.fillText("APEX FESTIVAL", 530, 122);
        signCtx.font = "700 28px Arial";
        signCtx.fillStyle = "#b6c5d1";
        signCtx.fillText("RACE  •  DRIVE  •  DISCOVER", 530, 202);
        const signTexture = new THREE.CanvasTexture(signCanvas);
        const sign = new THREE.Mesh(
            new THREE.PlaneGeometry(this.roadWidth + 3.8, 1.75),
            new THREE.MeshBasicMaterial({ map: signTexture })
        );
        sign.position.set(0, 8.25, 0.66);
        gantry.add(sign);
        this.group.add(gantry);
    }

    buildCheckpoints() {
        const count = 8;
        for (let i = 0; i < count; i++) {
            const t = i / count;
            const position = this.curve.getPointAt(t);
            const tangent = this.curve.getTangentAt(t).normalize();
            this.checkpoints.push({ index: i, t, position, tangent, radius: this.roadWidth * 0.85 });
        }
    }

    buildBoostPads() {
        const boostTs = [0.11, 0.29, 0.51, 0.72, 0.89];
        const padMaterial = new THREE.MeshBasicMaterial({
            color: 0xc7ff5e,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide
        });
        const chevronMaterial = new THREE.MeshBasicMaterial({ color: 0xf6ffcf, side: THREE.DoubleSide });
        boostTs.forEach(t => {
            const point = this.curve.getPointAt(t);
            const tangent = this.curve.getTangentAt(t).normalize();
            const angle = Math.atan2(tangent.x, tangent.z);
            const group = new THREE.Group();
            group.position.copy(point);
            group.position.y = 0.095;
            group.rotation.y = angle;
            const pad = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 9), padMaterial);
            pad.rotation.x = -Math.PI / 2;
            group.add(pad);
            for (let i = 0; i < 3; i++) {
                const chevron = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.025, 1.3), chevronMaterial);
                chevron.position.set(0, 0.015, -2 + i * 2);
                chevron.rotation.y = 0;
                group.add(chevron);
            }
            this.group.add(group);
            this.boostPads.push({ position: point, radius: 4.5, mesh: group });
        });
    }

    addBillboard(t, side, title, subtitle, accent = "#eaff6b") {
        const point = this.curve.getPointAt(t);
        const tangent = this.curve.getTangentAt(t).normalize();
        const right = new THREE.Vector3(-tangent.z, 0, tangent.x);
        const sign = new THREE.Group();
        sign.position.copy(point).addScaledVector(right, side * (this.roadWidth / 2 + 13));
        sign.position.y = 4.8;
        sign.rotation.y = Math.atan2(tangent.x, tangent.z) + (side < 0 ? Math.PI : 0);
        const postMaterial = new THREE.MeshStandardMaterial({ color: 0x1a2633, metalness: 0.6, roughness: 0.4 });
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.2, 0.35), postMaterial);
        post.position.y = -2.6;
        sign.add(post);

        const canvas = document.createElement("canvas");
        canvas.width = 768;
        canvas.height = 256;
        const ctx = canvas.getContext("2d");
        const bg = ctx.createLinearGradient(0, 0, 768, 256);
        bg.addColorStop(0, "#111c2b");
        bg.addColorStop(1, "#263b4d");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 768, 256);
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, 16, 256);
        ctx.font = "900 76px Arial";
        ctx.fillStyle = "#f5f7f2";
        ctx.fillText(title, 42, 110);
        ctx.font = "700 28px Arial";
        ctx.fillStyle = "#bdcad2";
        ctx.fillText(subtitle, 44, 180);
        const texture = new THREE.CanvasTexture(canvas);
        const board = new THREE.Mesh(new THREE.PlaneGeometry(13, 4.3), new THREE.MeshBasicMaterial({ map: texture }));
        sign.add(board);
        this.group.add(sign);
    }

    buildScenery() {
        const random = createSeededRandom(this.trackId + "-world");
        const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x624a37, roughness: 1 });
        const leafMaterial = new THREE.MeshStandardMaterial({ color: this.config.treeColor, roughness: 0.92, flatShading: true });
        const trunkGeometry = new THREE.CylinderGeometry(0.18, 0.3, 2.6, 7);
        const leafGeometry = this.trackId === "alpine-pass"
            ? new THREE.ConeGeometry(2.1, 7.8, 7)
            : new THREE.IcosahedronGeometry(3.3, 1);
        const count = this.trackId === "desert-run" ? 12 : this.trackId === "alpine-pass" ? 125 : 95;
        const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, count);
        const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, count);
        const helper = new THREE.Object3D();
        let placed = 0;
        let attempts = 0;
        while (placed < count && attempts < count * 45) {
            attempts++;
            const candidate = new THREE.Vector3((random() - 0.5) * 980, 0, (random() - 0.5) * 980);
            const radius = candidate.length();
            if (radius > 500 || radius < 85) continue;
            let clear = true;
            for (let i = 0; i < this.curvePoints.length; i += 3) {
                if (candidate.distanceToSquared(this.curvePoints[i]) < (this.roadWidth / 2 + 25) ** 2) {
                    clear = false;
                    break;
                }
            }
            if (!clear) continue;
            const scale = 0.7 + random() * 1.05;
            const rotation = random() * Math.PI * 2;
            helper.position.set(candidate.x, 1.3 * scale, candidate.z);
            helper.rotation.set(0, rotation, 0);
            helper.scale.set(scale, scale, scale);
            helper.updateMatrix();
            trunks.setMatrixAt(placed, helper.matrix);
            helper.position.y = this.trackId === "alpine-pass" ? 4.7 * scale : 3.8 * scale;
            helper.scale.set(scale * (this.trackId === "alpine-pass" ? 1 : 1.1), scale, scale * (this.trackId === "alpine-pass" ? 1 : 1.1));
            helper.updateMatrix();
            leaves.setMatrixAt(placed, helper.matrix);
            if (leaves.setColorAt) {
                const hue = this.trackId === "desert-run" ? 0.09 : this.trackId === "alpine-pass" ? 0.34 : 0.31;
                leaves.setColorAt(placed, new THREE.Color().setHSL(hue, 0.35 + random() * 0.2, 0.22 + random() * 0.18));
            }
            placed++;
        }
        trunks.count = placed;
        leaves.count = placed;
        trunks.instanceMatrix.needsUpdate = true;
        leaves.instanceMatrix.needsUpdate = true;
        if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
        this.group.add(trunks, leaves);

        if (this.trackId === "neon-coast") {
            const buildingMaterial = new THREE.MeshStandardMaterial({ color: 0x2a3f54, roughness: 0.8, metalness: 0.15 });
            const windowMaterial = new THREE.MeshBasicMaterial({ color: 0x8bd6e8 });
            const buildingCount = 44;
            const buildings = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMaterial, buildingCount);
            const helperBuilding = new THREE.Object3D();
            for (let i = 0; i < buildingCount; i++) {
                const angle = (i / buildingCount) * Math.PI * 2;
                const radius = 610 + (i % 4) * 24;
                const height = 24 + ((i * 17) % 48);
                const width = 11 + (i % 5) * 4;
                helperBuilding.position.set(Math.cos(angle) * radius, height / 2 - 1, Math.sin(angle) * radius);
                helperBuilding.rotation.set(0, -angle, 0);
                helperBuilding.scale.set(width, height, 10 + (i % 3) * 5);
                helperBuilding.updateMatrix();
                buildings.setMatrixAt(i, helperBuilding.matrix);
            }
            buildings.instanceMatrix.needsUpdate = true;
            this.group.add(buildings);

            const windowBars = [];
            for (let i = 0; i < 44; i += 1) {
                const angle = (i / 44) * Math.PI * 2;
                const radius = 610 + (i % 4) * 24;
                const point = new THREE.Vector3(Math.cos(angle) * radius, 8 + (i % 4) * 7, Math.sin(angle) * radius);
                const strip = new THREE.Mesh(new THREE.BoxGeometry(5, 0.22, 0.08), windowMaterial);
                strip.position.copy(point);
                strip.rotation.y = -angle;
                windowBars.push(strip);
            }
            windowBars.forEach(mesh => this.group.add(mesh));
        } else {
            const alpine = this.trackId === "alpine-pass";
            const mountainMaterial = new THREE.MeshStandardMaterial({
                color: alpine ? 0x586e78 : 0x8c6747,
                roughness: 1,
                flatShading: true
            });
            const snowMaterial = new THREE.MeshStandardMaterial({ color: 0xc8dbe0, roughness: 1, flatShading: true });
            const mountainCount = 38;
            const mountains = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), mountainMaterial, mountainCount);
            const helperMountain = new THREE.Object3D();
            for (let i = 0; i < mountainCount; i++) {
                const angle = (i / mountainCount) * Math.PI * 2;
                const radius = 620 + (i % 5) * 35;
                const height = alpine ? 130 + (i % 6) * 22 : 42 + (i % 5) * 9;
                helperMountain.position.set(Math.cos(angle) * radius, height * 0.42 - 2, Math.sin(angle) * radius);
                helperMountain.rotation.set(0, angle, 0);
                helperMountain.scale.set(alpine ? 90 + (i % 4) * 16 : 110 + (i % 3) * 20, height, alpine ? 90 : 72);
                helperMountain.updateMatrix();
                mountains.setMatrixAt(i, helperMountain.matrix);
            }
            mountains.instanceMatrix.needsUpdate = true;
            this.group.add(mountains);
            if (alpine) {
                const peak = new THREE.Mesh(new THREE.ConeGeometry(70, 220, 8), snowMaterial);
                peak.position.set(-570, 82, -520);
                peak.rotation.z = -0.12;
                this.group.add(peak);
            }
        }

        if (this.trackId === "neon-coast") {
            const grandstandMaterial = new THREE.MeshStandardMaterial({ color: 0x253b4b, roughness: 0.72, metalness: 0.24 });
            const seatMaterial = new THREE.MeshStandardMaterial({ color: 0xd2d7d2, roughness: 0.86 });
            [0.025, 0.075].forEach((t, idx) => {
                const point = this.curve.getPointAt(t);
                const tangent = this.curve.getTangentAt(t).normalize();
                const right = new THREE.Vector3(-tangent.z, 0, tangent.x);
                const stand = new THREE.Group();
                for (let row = 0; row < 5; row++) {
                    const bench = new THREE.Mesh(new THREE.BoxGeometry(16 - row * 0.65, 0.36, 2.2), seatMaterial);
                    bench.position.set(-1.5, 1.6 + row * 0.7, -9 + row * 3.2);
                    stand.add(bench);
                }
                const base = new THREE.Mesh(new THREE.BoxGeometry(19, 3.2, 28), grandstandMaterial);
                base.position.y = 0.3;
                stand.add(base);
                const roof = new THREE.Mesh(new THREE.BoxGeometry(22, 0.55, 32), grandstandMaterial);
                roof.position.set(-1, 6.5, 0);
                roof.castShadow = true;
                stand.add(roof);
                const fascia = new THREE.Mesh(new THREE.BoxGeometry(22, 0.3, 0.3), new THREE.MeshBasicMaterial({ color: idx ? 0xffb65c : 0xeaff6b }));
                fascia.position.set(-1, 5.95, 15.9);
                stand.add(fascia);
                stand.position.copy(point).addScaledVector(right, this.roadWidth / 2 + 19);
                stand.rotation.y = Math.atan2(tangent.x, tangent.z);
                this.group.add(stand);
            });
        }

        this.addBillboard(0.23, 1, "APEX FESTIVAL", "THE ROAD IS YOURS");
        this.addBillboard(0.64, -1, "RACE HARD", this.config.location.toUpperCase(), "#ffb65c");
    }

    getClosestTrackInfo(position) {
        let minDistanceSq = Infinity;
        let bestIndex = 0;
        for (let i = 0; i < this.samples; i++) {
            const point = this.curvePoints[i];
            const dx = position.x - point.x;
            const dz = position.z - point.z;
            const distanceSq = dx * dx + dz * dz;
            if (distanceSq < minDistanceSq) {
                minDistanceSq = distanceSq;
                bestIndex = i;
            }
        }
        const point = this.curvePoints[bestIndex];
        const tangent = this.curve.getTangentAt(bestIndex / this.samples).normalize();
        const right = new THREE.Vector3(-tangent.z, 0, tangent.x);
        const lateral = (position.x - point.x) * right.x + (position.z - point.z) * right.z;
        return {
            t: bestIndex / this.samples,
            point,
            tangent,
            right,
            lateral,
            distance: Math.sqrt(minDistanceSq)
        };
    }

    dispose() {
        this.scene.remove(this.group);
        const geometries = new Set();
        const materials = new Set();
        const textures = new Set();
        this.group.traverse(object => {
            if (object.geometry) geometries.add(object.geometry);
            if (Array.isArray(object.material)) object.material.forEach(material => materials.add(material));
            else if (object.material) materials.add(object.material);
        });
        geometries.forEach(geometry => geometry.dispose());
        materials.forEach(material => {
            for (const value of Object.values(material)) {
                if (value && value.isTexture) textures.add(value);
            }
            material.dispose();
        });
        textures.forEach(texture => texture.dispose());
        this.group.clear();
    }
}

export { RaceTrack };