import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

class ArchitectureViewer {
    constructor() {
        this.container = document.getElementById('container');
        this.buildingType = 'skyscraper';
        this.floorHeight = 4;
        this.floorCount = 15;
        this.buildingWidth = 20;
        this.glassOpacity = 0.5;
        this.displayMode = 'solid';
        this.timeOfDay = 12;
        this.isExploded = false;
        this.autoRotate = true;
        this.floors = [];
        this.clock = new THREE.Clock();
        this.frameCount = 0;
        this.lastTime = performance.now();
        
        this.isWalkMode = false;
        this.walkSpeed = 0.15;
        this.runSpeed = 0.35;
        this.moveForward = false;
        this.moveBackward = false;
        this.moveLeft = false;
        this.moveRight = false;
        this.isRunning = false;
        this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
        this.PI_2 = Math.PI / 2;
        this.playerHeight = 1.7;
        this.collisionRadius = 0.5;
        
        this.materialSettings = {
            wallColor: '#888888',
            glassColor: '#88ccff',
            metalness: 0.1,
            roughness: 0.5,
            glassRefraction: 0.9,
            glassReflectivity: 0.5
        };
        
        this.materialPresets = {
            modern: {
                wallColor: '#607d8b',
                glassColor: '#4fc3f7',
                metalness: 0.3,
                roughness: 0.4,
                glassRefraction: 0.95,
                glassReflectivity: 0.7
            },
            classic: {
                wallColor: '#8d6e63',
                glassColor: '#ffcc80',
                metalness: 0.05,
                roughness: 0.8,
                glassRefraction: 0.7,
                glassReflectivity: 0.3
            },
            industrial: {
                wallColor: '#455a64',
                glassColor: '#78909c',
                metalness: 0.6,
                roughness: 0.3,
                glassRefraction: 0.85,
                glassReflectivity: 0.5
            },
            minimalist: {
                wallColor: '#ffffff',
                glassColor: '#e0e0e0',
                metalness: 0.1,
                roughness: 0.2,
                glassRefraction: 0.9,
                glassReflectivity: 0.8
            }
        };
        
        this.init();
        this.createBuilding();
        this.createCrosshair();
        this.setupEventListeners();
        this.animate();
    }
    
    init() {
        this.scene = new THREE.Scene();
        
        this.camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(50, 40, 50);
        
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x1a1a2e);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.container.appendChild(this.renderer.domElement);
        
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.maxPolarAngle = Math.PI / 2;
        
        this.createLights();
        this.createGround();
        
        window.addEventListener('resize', () => this.onWindowResize());
    }
    
    createLights() {
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
        this.scene.add(ambientLight);
        
        this.sunLight = new THREE.DirectionalLight(0xffffff, 1);
        this.sunLight.position.set(50, 100, 50);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.width = 2048;
        this.sunLight.shadow.mapSize.height = 2048;
        this.sunLight.shadow.camera.near = 0.5;
        this.sunLight.shadow.camera.far = 500;
        this.sunLight.shadow.camera.left = -100;
        this.sunLight.shadow.camera.right = 100;
        this.sunLight.shadow.camera.top = 100;
        this.sunLight.shadow.camera.bottom = -100;
        this.scene.add(this.sunLight);
        
        this.updateLighting();
    }
    
    updateLighting() {
        const angle = ((this.timeOfDay - 6) / 12) * Math.PI;
        const radius = 80;
        
        this.sunLight.position.x = Math.cos(angle) * radius;
        this.sunLight.position.y = Math.sin(angle) * radius + 20;
        
        let intensity;
        if (this.timeOfDay < 6 || this.timeOfDay > 18) {
            intensity = 0.2;
            this.sunLight.color.setHex(0x4466aa);
        } else if (this.timeOfDay < 8 || this.timeOfDay > 16) {
            intensity = 0.6;
            this.sunLight.color.setHex(0xffaa66);
        } else {
            intensity = 1;
            this.sunLight.color.setHex(0xffffff);
        }
        
        this.sunLight.intensity = intensity;
    }
    
    createGround() {
        const geometry = new THREE.PlaneGeometry(200, 200);
        const material = new THREE.MeshPhongMaterial({
            color: 0x333344,
            side: THREE.DoubleSide
        });
        
        this.ground = new THREE.Mesh(geometry, material);
        this.ground.rotation.x = -Math.PI / 2;
        this.ground.receiveShadow = true;
        this.scene.add(this.ground);
        
        const gridHelper = new THREE.GridHelper(200, 40, 0x444455, 0x333344);
        this.scene.add(gridHelper);
    }
    
    createCrosshair() {
        const crosshairDiv = document.createElement('div');
        crosshairDiv.id = 'crosshair';
        crosshairDiv.className = 'crosshair hidden';
        document.body.appendChild(crosshairDiv);
        this.crosshair = crosshairDiv;
    }
    
    createBuilding() {
        this.clearBuilding();
        
        const creators = {
            skyscraper: () => this.createSkyscraper(),
            house: () => this.createHouse(),
            office: () => this.createOffice(),
            museum: () => this.createMuseum()
        };
        
        creators[this.buildingType]();
        this.updateInfo();
    }
    
    createSkyscraper() {
        const width = this.buildingWidth;
        const depth = this.buildingWidth * 0.8;
        
        for (let i = 0; i < this.floorCount; i++) {
            const floor = this.createFloor(width, this.floorHeight, depth, i);
            floor.position.y = i * this.floorHeight;
            floor.userData.floorIndex = i;
            floor.userData.originalY = i * this.floorHeight;
            this.floors.push(floor);
            this.scene.add(floor);
        }
        
        this.createRoof(width, this.floorCount * this.floorHeight, depth);
        this.createInterior(width, this.floorCount * this.floorHeight, depth);
    }
    
    createHouse() {
        const width = this.buildingWidth;
        const depth = this.buildingWidth * 1.2;
        const actualFloors = Math.min(this.floorCount, 3);
        
        for (let i = 0; i < actualFloors; i++) {
            const floor = this.createFloor(width, this.floorHeight, depth, i);
            floor.position.y = i * this.floorHeight;
            floor.userData.floorIndex = i;
            floor.userData.originalY = i * this.floorHeight;
            this.floors.push(floor);
            this.scene.add(floor);
        }
        
        const roofGeometry = new THREE.ConeGeometry(width * 0.8, this.floorHeight * 1.5, 4);
        const roofMaterial = new THREE.MeshPhongMaterial({ color: 0x8b4513 });
        const roof = new THREE.Mesh(roofGeometry, roofMaterial);
        roof.position.y = actualFloors * this.floorHeight + this.floorHeight * 0.75;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        this.floors.push(roof);
        this.scene.add(roof);
        
        this.createInterior(width, actualFloors * this.floorHeight, depth);
    }
    
    createOffice() {
        const width = this.buildingWidth * 1.5;
        const depth = this.buildingWidth;
        const actualFloors = Math.min(this.floorCount, 10);
        
        for (let i = 0; i < actualFloors; i++) {
            const floor = this.createFloor(width, this.floorHeight, depth, i);
            floor.position.y = i * this.floorHeight;
            floor.userData.floorIndex = i;
            floor.userData.originalY = i * this.floorHeight;
            this.floors.push(floor);
            this.scene.add(floor);
        }
        
        this.createRoof(width, actualFloors * this.floorHeight, depth);
        this.createInterior(width, actualFloors * this.floorHeight, depth);
    }
    
    createMuseum() {
        const width = this.buildingWidth * 2;
        const depth = this.buildingWidth * 1.5;
        
        const floor = this.createFloor(width, this.floorHeight * 2, depth, 0);
        floor.position.y = 0;
        floor.userData.floorIndex = 0;
        floor.userData.originalY = 0;
        this.floors.push(floor);
        this.scene.add(floor);
        
        const domeGeometry = new THREE.SphereGeometry(width * 0.4, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
        const domeMaterial = new THREE.MeshPhongMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: this.glassOpacity
        });
        const dome = new THREE.Mesh(domeGeometry, domeMaterial);
        dome.position.y = this.floorHeight * 2;
        dome.castShadow = true;
        this.floors.push(dome);
        this.scene.add(dome);
        
        const columns = 8;
        for (let i = 0; i < columns; i++) {
            const angle = (i / columns) * Math.PI * 2;
            const columnGeometry = new THREE.CylinderGeometry(0.5, 0.5, this.floorHeight * 2, 8);
            const columnMaterial = new THREE.MeshPhongMaterial({ color: 0xcccccc });
            const column = new THREE.Mesh(columnGeometry, columnMaterial);
            
            const radius = width * 0.45;
            column.position.set(
                Math.cos(angle) * radius,
                this.floorHeight,
                Math.sin(angle) * radius
            );
            column.castShadow = true;
            this.floors.push(column);
            this.scene.add(column);
        }
        
        this.createInterior(width, this.floorHeight * 2, depth);
    }
    
    createInterior(buildingWidth, totalHeight, buildingDepth) {
        const interiorGroup = new THREE.Group();
        interiorGroup.userData.isInterior = true;
        
        const floorGeometry = new THREE.PlaneGeometry(buildingWidth * 0.9, buildingDepth * 0.9);
        const floorMaterial = new THREE.MeshPhongMaterial({ 
            color: 0x666666,
            side: THREE.DoubleSide
        });
        
        const floorCount = Math.floor(totalHeight / this.floorHeight);
        for (let i = 0; i < floorCount; i++) {
            const floorMesh = new THREE.Mesh(floorGeometry, floorMaterial);
            floorMesh.rotation.x = -Math.PI / 2;
            floorMesh.position.y = i * this.floorHeight + 0.01;
            floorMesh.receiveShadow = true;
            interiorGroup.add(floorMesh);
        }
        
        const wallThickness = 0.1;
        const wallHeight = this.floorHeight * 0.9;
        const wallMaterial = new THREE.MeshPhongMaterial({ 
            color: 0xaaaaaa,
            side: THREE.DoubleSide
        });
        
        for (let i = 0; i < floorCount; i++) {
            const y = i * this.floorHeight + wallHeight / 2;
            
            const leftWall = new THREE.Mesh(
                new THREE.BoxGeometry(wallThickness, wallHeight, buildingDepth * 0.6),
                wallMaterial
            );
            leftWall.position.set(-buildingWidth * 0.35, y, 0);
            leftWall.userData.isCollision = true;
            interiorGroup.add(leftWall);
            
            const rightWall = new THREE.Mesh(
                new THREE.BoxGeometry(wallThickness, wallHeight, buildingDepth * 0.6),
                wallMaterial
            );
            rightWall.position.set(buildingWidth * 0.35, y, 0);
            rightWall.userData.isCollision = true;
            interiorGroup.add(rightWall);
            
            const backWall = new THREE.Mesh(
                new THREE.BoxGeometry(buildingWidth * 0.6, wallHeight, wallThickness),
                wallMaterial
            );
            backWall.position.set(0, y, -buildingDepth * 0.35);
            backWall.userData.isCollision = true;
            interiorGroup.add(backWall);
            
            const frontWall = new THREE.Mesh(
                new THREE.BoxGeometry(buildingWidth * 0.6, wallHeight, wallThickness),
                wallMaterial
            );
            frontWall.position.set(0, y, buildingDepth * 0.35);
            frontWall.userData.isCollision = true;
            interiorGroup.add(frontWall);
        }
        
        const pillarGeometry = new THREE.CylinderGeometry(0.3, 0.3, totalHeight, 8);
        const pillarMaterial = new THREE.MeshPhongMaterial({ color: 0x888888 });
        
        const pillarPositions = [
            [-buildingWidth * 0.25, -buildingDepth * 0.25],
            [buildingWidth * 0.25, -buildingDepth * 0.25],
            [-buildingWidth * 0.25, buildingDepth * 0.25],
            [buildingWidth * 0.25, buildingDepth * 0.25]
        ];
        
        pillarPositions.forEach(([x, z]) => {
            const pillar = new THREE.Mesh(pillarGeometry, pillarMaterial);
            pillar.position.set(x, totalHeight / 2, z);
            pillar.castShadow = true;
            pillar.userData.isCollision = true;
            interiorGroup.add(pillar);
        });
        
        this.floors.push(interiorGroup);
        this.scene.add(interiorGroup);
    }
    
    createFloor(width, height, depth, floorIndex) {
        const group = new THREE.Group();
        
        const frameGeometry = new THREE.BoxGeometry(width, height, depth);
        const frameMaterial = new THREE.MeshStandardMaterial({
            color: new THREE.Color(this.materialSettings.wallColor),
            wireframe: this.displayMode === 'wireframe',
            metalness: this.materialSettings.metalness,
            roughness: this.materialSettings.roughness
        });
        const frame = new THREE.Mesh(frameGeometry, frameMaterial);
        frame.castShadow = true;
        frame.receiveShadow = true;
        frame.userData.isWall = true;
        group.add(frame);
        
        const glassGeometry = new THREE.BoxGeometry(width * 0.95, height * 0.9, depth * 0.95);
        const glassMaterial = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(this.materialSettings.glassColor),
            transparent: true,
            opacity: this.displayMode === 'xray' ? 0.2 : this.glassOpacity,
            side: THREE.DoubleSide,
            metalness: 0,
            roughness: 0.1,
            transmission: this.materialSettings.glassRefraction * 0.5,
            reflectivity: this.materialSettings.glassReflectivity
        });
        const glass = new THREE.Mesh(glassGeometry, glassMaterial);
        glass.userData.isGlass = true;
        group.add(glass);
        
        const windowCount = Math.floor(width / 3);
        for (let i = 0; i < windowCount; i++) {
            const windowGeometry = new THREE.PlaneGeometry(1.5, height * 0.7);
            const windowMaterial = new THREE.MeshPhongMaterial({
                color: floorIndex % 2 === 0 ? 0xffffaa : 0x444444,
                emissive: floorIndex % 2 === 0 ? 0xffffaa : 0x000000,
                emissiveIntensity: 0.3,
                side: THREE.DoubleSide
            });
            
            const windowMesh = new THREE.Mesh(windowGeometry, windowMaterial);
            windowMesh.position.set(
                -width / 2 + 2 + i * 3,
                0,
                depth / 2 + 0.1
            );
            group.add(windowMesh);
        }
        
        return group;
    }
    
    createRoof(width, y, depth) {
        const roofGeometry = new THREE.BoxGeometry(width + 2, 1, depth + 2);
        const roofMaterial = new THREE.MeshStandardMaterial({ 
            color: new THREE.Color(this.materialSettings.wallColor),
            metalness: this.materialSettings.metalness,
            roughness: this.materialSettings.roughness
        });
        const roof = new THREE.Mesh(roofGeometry, roofMaterial);
        roof.position.y = y + 0.5;
        roof.castShadow = true;
        roof.userData.originalY = y + 0.5;
        roof.userData.isWall = true;
        this.floors.push(roof);
        this.scene.add(roof);
    }
    
    clearBuilding() {
        for (const floor of this.floors) {
            this.scene.remove(floor);
            floor.traverse((child) => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) child.material.dispose();
            });
        }
        this.floors = [];
    }
    
    toggleWalkMode() {
        this.isWalkMode = !this.isWalkMode;
        
        if (this.isWalkMode) {
            this.controls.enabled = false;
            this.camera.position.set(0, this.playerHeight, 0);
            this.camera.rotation.set(0, 0, 0);
            this.euler.setFromQuaternion(this.camera.quaternion);
            document.getElementById('walkInstructions').classList.remove('hidden');
            document.getElementById('walkModeBtn').classList.add('active');
            document.getElementById('walkModeBtn').textContent = '退出漫游模式';
            this.autoRotate = false;
            document.getElementById('rotateBtn').classList.remove('active');
        } else {
            this.controls.enabled = true;
            this.camera.position.set(50, 40, 50);
            this.controls.target.set(0, 0, 0);
            this.controls.update();
            document.getElementById('walkInstructions').classList.add('hidden');
            document.getElementById('walkModeBtn').classList.remove('active');
            document.getElementById('walkModeBtn').textContent = '进入漫游模式';
            this.crosshair.classList.add('hidden');
            document.exitPointerLock();
        }
    }
    
    startPointerLock() {
        this.container.requestPointerLock();
        document.getElementById('walkInstructions').classList.add('hidden');
        this.crosshair.classList.remove('hidden');
    }
    
    onMouseMove(event) {
        if (!this.isWalkMode || document.pointerLockElement !== this.container) return;
        
        const movementX = event.movementX || 0;
        const movementY = event.movementY || 0;
        
        this.euler.y -= movementX * 0.002;
        this.euler.x -= movementY * 0.002;
        
        this.euler.x = Math.max(-this.PI_2, Math.min(this.PI_2, this.euler.x));
        
        this.camera.quaternion.setFromEuler(this.euler);
    }
    
    updateWalkMovement() {
        if (!this.isWalkMode || document.pointerLockElement !== this.container) return;
        
        const speed = this.isRunning ? this.runSpeed : this.walkSpeed;
        const direction = new THREE.Vector3();
        
        const forward = new THREE.Vector3(0, 0, -1);
        forward.applyQuaternion(this.camera.quaternion);
        forward.y = 0;
        forward.normalize();
        
        const right = new THREE.Vector3(1, 0, 0);
        right.applyQuaternion(this.camera.quaternion);
        right.y = 0;
        right.normalize();
        
        if (this.moveForward) direction.add(forward);
        if (this.moveBackward) direction.sub(forward);
        if (this.moveRight) direction.add(right);
        if (this.moveLeft) direction.sub(right);
        
        if (direction.length() > 0) {
            direction.normalize();
            
            const newPosition = this.camera.position.clone();
            newPosition.x += direction.x * speed;
            newPosition.z += direction.z * speed;
            
            if (!this.checkCollision(newPosition)) {
                this.camera.position.copy(newPosition);
            }
        }
        
        this.camera.position.y = this.playerHeight;
    }
    
    checkCollision(position) {
        const buildingWidth = this.buildingWidth;
        const buildingDepth = this.buildingType === 'office' ? this.buildingWidth : 
                             this.buildingType === 'museum' ? this.buildingWidth * 1.5 :
                             this.buildingType === 'house' ? this.buildingWidth * 1.2 :
                             this.buildingWidth * 0.8;
        
        const halfWidth = (buildingWidth * 0.95) / 2 - this.collisionRadius;
        const halfDepth = (buildingDepth * 0.95) / 2 - this.collisionRadius;
        
        if (Math.abs(position.x) > halfWidth || Math.abs(position.z) > halfDepth) {
            return true;
        }
        
        return false;
    }
    
    toggleExplode() {
        this.isExploded = !this.isExploded;
        
        this.floors.forEach((floor, i) => {
            if (floor.userData.originalY !== undefined && !floor.userData.isInterior) {
                const targetY = this.isExploded 
                    ? floor.userData.originalY + i * 3
                    : floor.userData.originalY;
                
                floor.userData.targetY = targetY;
            }
        });
    }
    
    updateExplodeAnimation() {
        this.floors.forEach((floor) => {
            if (floor.userData.targetY !== undefined) {
                floor.position.y += (floor.userData.targetY - floor.position.y) * 0.1;
            }
        });
    }
    
    updateDisplayMode() {
        this.floors.forEach((floor) => {
            floor.traverse((child) => {
                if (child.material) {
                    if (this.displayMode === 'wireframe') {
                        child.material.wireframe = true;
                    } else if (this.displayMode === 'xray') {
                        child.material.transparent = true;
                        child.material.opacity = 0.3;
                    } else {
                        child.material.wireframe = false;
                        if (child.userData.isGlass) {
                            child.material.opacity = this.glassOpacity;
                        }
                    }
                }
            });
        });
    }
    
    applyMaterialPreset(presetName) {
        if (presetName === 'custom') {
            document.getElementById('customMaterialControls').style.display = 'block';
            return;
        }
        
        const preset = this.materialPresets[presetName];
        if (preset) {
            document.getElementById('customMaterialControls').style.display = 'none';
            this.materialSettings = { ...preset };
            this.updateMaterialUI();
            this.applyMaterials();
        }
    }
    
    updateMaterialUI() {
        document.getElementById('wallColor').value = this.materialSettings.wallColor;
        document.getElementById('glassColor').value = this.materialSettings.glassColor;
        document.getElementById('metalness').value = this.materialSettings.metalness;
        document.getElementById('roughness').value = this.materialSettings.roughness;
        document.getElementById('glassRefraction').value = this.materialSettings.glassRefraction;
        document.getElementById('glassReflectivity').value = this.materialSettings.glassReflectivity;
    }
    
    applyMaterials() {
        this.floors.forEach((floor) => {
            floor.traverse((child) => {
                if (child.material && child.userData.isWall) {
                    child.material.color.set(this.materialSettings.wallColor);
                    child.material.metalness = this.materialSettings.metalness;
                    child.material.roughness = this.materialSettings.roughness;
                }
                if (child.material && child.userData.isGlass) {
                    child.material.color.set(this.materialSettings.glassColor);
                    child.material.transmission = this.materialSettings.glassRefraction * 0.5;
                    child.material.reflectivity = this.materialSettings.glassReflectivity;
                }
            });
        });
    }
    
    setupEventListeners() {
        document.getElementById('buildingType').addEventListener('change', (e) => {
            this.buildingType = e.target.value;
            this.createBuilding();
        });
        
        document.getElementById('floorHeight').addEventListener('input', (e) => {
            this.floorHeight = parseFloat(e.target.value);
        });
        
        document.getElementById('floorHeight').addEventListener('change', () => {
            this.createBuilding();
        });
        
        document.getElementById('floorCount').addEventListener('input', (e) => {
            this.floorCount = parseInt(e.target.value);
        });
        
        document.getElementById('floorCount').addEventListener('change', () => {
            this.createBuilding();
        });
        
        document.getElementById('buildingWidth').addEventListener('input', (e) => {
            this.buildingWidth = parseFloat(e.target.value);
        });
        
        document.getElementById('buildingWidth').addEventListener('change', () => {
            this.createBuilding();
        });
        
        document.getElementById('glassOpacity').addEventListener('input', (e) => {
            this.glassOpacity = parseFloat(e.target.value);
            this.updateDisplayMode();
        });
        
        document.getElementById('displayMode').addEventListener('change', (e) => {
            this.displayMode = e.target.value;
            this.updateDisplayMode();
        });
        
        document.getElementById('timeOfDay').addEventListener('input', (e) => {
            this.timeOfDay = parseFloat(e.target.value);
            this.updateLighting();
        });
        
        document.getElementById('explodeBtn').addEventListener('click', () => {
            this.toggleExplode();
        });
        
        document.getElementById('rotateBtn').addEventListener('click', (e) => {
            this.autoRotate = !this.autoRotate;
            e.target.classList.toggle('active');
        });
        
        document.getElementById('walkModeBtn').addEventListener('click', () => {
            this.toggleWalkMode();
        });
        
        document.getElementById('materialBtn').addEventListener('click', () => {
            const panel = document.getElementById('materialPanel');
            panel.classList.toggle('hidden');
        });
        
        document.addEventListener('keydown', (e) => {
            if (!this.isWalkMode) return;
            
            switch (e.code) {
                case 'KeyW': this.moveForward = true; break;
                case 'KeyS': this.moveBackward = true; break;
                case 'KeyA': this.moveLeft = true; break;
                case 'KeyD': this.moveRight = true; break;
                case 'ShiftLeft':
                case 'ShiftRight': this.isRunning = true; break;
                case 'Escape': this.toggleWalkMode(); break;
            }
        });
        
        document.addEventListener('keyup', (e) => {
            switch (e.code) {
                case 'KeyW': this.moveForward = false; break;
                case 'KeyS': this.moveBackward = false; break;
                case 'KeyA': this.moveLeft = false; break;
                case 'KeyD': this.moveRight = false; break;
                case 'ShiftLeft':
                case 'ShiftRight': this.isRunning = false; break;
            }
        });
        
        document.addEventListener('mousemove', (e) => this.onMouseMove(e));
        
        document.addEventListener('pointerlockchange', () => {
            if (document.pointerLockElement !== this.container && this.isWalkMode) {
                this.crosshair.classList.add('hidden');
            }
        });
        
        this.container.addEventListener('click', () => {
            if (this.isWalkMode && document.pointerLockElement !== this.container) {
                this.startPointerLock();
            }
        });
        
        document.getElementById('materialPreset').addEventListener('change', (e) => {
            this.applyMaterialPreset(e.target.value);
        });
        
        document.getElementById('wallColor').addEventListener('input', (e) => {
            this.materialSettings.wallColor = e.target.value;
        });
        
        document.getElementById('glassColor').addEventListener('input', (e) => {
            this.materialSettings.glassColor = e.target.value;
        });
        
        document.getElementById('metalness').addEventListener('input', (e) => {
            this.materialSettings.metalness = parseFloat(e.target.value);
        });
        
        document.getElementById('roughness').addEventListener('input', (e) => {
            this.materialSettings.roughness = parseFloat(e.target.value);
        });
        
        document.getElementById('glassRefraction').addEventListener('input', (e) => {
            this.materialSettings.glassRefraction = parseFloat(e.target.value);
        });
        
        document.getElementById('glassReflectivity').addEventListener('input', (e) => {
            this.materialSettings.glassReflectivity = parseFloat(e.target.value);
        });
        
        document.getElementById('applyMaterialBtn').addEventListener('click', () => {
            this.applyMaterials();
        });
        
        document.getElementById('closeMaterialBtn').addEventListener('click', () => {
            document.getElementById('materialPanel').classList.add('hidden');
        });
        
        document.getElementById('controls').addEventListener('dblclick', (e) => {
            if (e.target.tagName === 'H2') {
                const panel = document.getElementById('materialPanel');
                panel.classList.toggle('hidden');
            }
        });
    }
    
    updateInfo() {
        document.getElementById('floorInfo').textContent = `楼层: ${this.floors.length}`;
    }
    
    updateFPS() {
        this.frameCount++;
        const currentTime = performance.now();
        
        if (currentTime - this.lastTime >= 1000) {
            document.getElementById('fps').textContent = `FPS: ${this.frameCount}`;
            this.frameCount = 0;
            this.lastTime = currentTime;
        }
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        if (this.isWalkMode) {
            this.updateWalkMovement();
        } else {
            if (this.autoRotate) {
                this.controls.autoRotate = true;
                this.controls.autoRotateSpeed = 0.5;
            } else {
                this.controls.autoRotate = false;
            }
            this.controls.update();
        }
        
        this.updateExplodeAnimation();
        this.updateFPS();
        
        this.renderer.render(this.scene, this.camera);
    }
}

new ArchitectureViewer();