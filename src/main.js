import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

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
        
        this.isFirstPerson = false;
        this.moveForward = false;
        this.moveBackward = false;
        this.moveLeft = false;
        this.moveRight = false;
        this.velocity = new THREE.Vector3();
        this.direction = new THREE.Vector3();
        this.playerHeight = 1.7;
        
        this.wallColor = 0x888888;
        this.glassColor = 0x88ccff;
        this.metalness = 0.3;
        this.roughness = 0.7;
        this.materialPreset = 'modern';
        
        this.init();
        this.createBuilding();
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
        
        this.fpControls = new PointerLockControls(this.camera, document.body);
        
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
    }
    
    createFloor(width, height, depth, floorIndex) {
        const group = new THREE.Group();
        
        const frameGeometry = new THREE.BoxGeometry(width, height, depth);
        const frameMaterial = new THREE.MeshStandardMaterial({
            color: this.wallColor,
            metalness: this.metalness,
            roughness: this.roughness,
            wireframe: this.displayMode === 'wireframe'
        });
        const frame = new THREE.Mesh(frameGeometry, frameMaterial);
        frame.castShadow = true;
        frame.receiveShadow = true;
        frame.userData.isWall = true;
        group.add(frame);
        
        const glassGeometry = new THREE.BoxGeometry(width * 0.95, height * 0.9, depth * 0.95);
        const glassMaterial = new THREE.MeshStandardMaterial({
            color: this.glassColor,
            metalness: this.metalness * 0.5,
            roughness: this.roughness * 0.3,
            transparent: true,
            opacity: this.displayMode === 'xray' ? 0.2 : this.glassOpacity,
            side: THREE.DoubleSide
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
        const roofMaterial = new THREE.MeshPhongMaterial({ color: 0x666666 });
        const roof = new THREE.Mesh(roofGeometry, roofMaterial);
        roof.position.y = y + 0.5;
        roof.castShadow = true;
        roof.userData.originalY = y + 0.5;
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
    
    toggleFirstPerson() {
        this.isFirstPerson = !this.isFirstPerson;
        
        const hint = document.getElementById('walkthrough-hint');
        
        if (this.isFirstPerson) {
            this.controls.enabled = false;
            this.autoRotate = false;
            document.getElementById('rotateBtn').classList.remove('active');
            this.camera.position.set(0, this.playerHeight, this.buildingWidth * 0.4);
            this.fpControls.lock();
            hint.classList.add('active');
        } else {
            this.controls.enabled = true;
            this.camera.position.set(50, 40, 50);
            this.fpControls.unlock();
            hint.classList.remove('active');
        }
        
        this.updateFirstPersonUI();
    }
    
    updateFirstPersonUI() {
        const btn = document.getElementById('firstPersonBtn');
        if (this.isFirstPerson) {
            btn.classList.add('active');
            btn.textContent = '退出漫游模式';
        } else {
            btn.classList.remove('active');
            btn.textContent = '第一人称漫游';
        }
    }
    
    toggleExplode() {
        this.isExploded = !this.isExploded;
        
        this.floors.forEach((floor, i) => {
            if (floor.userData.originalY !== undefined) {
                const targetY = this.isExploded 
                    ? floor.userData.originalY + i * 3
                    : floor.userData.originalY;
                
                floor.userData.targetY = targetY;
            }
        });
    }
    
    updateFirstPersonMovement() {
        if (!this.isFirstPerson) return;
        
        const delta = this.clock.getDelta();
        
        this.velocity.x -= this.velocity.x * 10.0 * delta;
        this.velocity.z -= this.velocity.z * 10.0 * delta;
        
        this.direction.z = Number(this.moveForward) - Number(this.moveBackward);
        this.direction.x = Number(this.moveRight) - Number(this.moveLeft);
        this.direction.normalize();
        
        if (this.moveForward || this.moveBackward) {
            this.velocity.z -= this.direction.z * 200.0 * delta;
        }
        if (this.moveLeft || this.moveRight) {
            this.velocity.x -= this.direction.x * 200.0 * delta;
        }
        
        this.fpControls.moveRight(-this.velocity.x * delta);
        this.fpControls.moveForward(-this.velocity.z * delta);
        
        this.camera.position.y = this.playerHeight;
    }
    
    updateExplodeAnimation() {
        this.floors.forEach((floor) => {
            if (floor.userData.targetY !== undefined) {
                floor.position.y += (floor.userData.targetY - floor.position.y) * 0.1;
            }
        });
    }
    
    updateMaterials() {
        this.floors.forEach((floor) => {
            floor.traverse((child) => {
                if (child.material) {
                    if (child.userData.isWall) {
                        child.material.color.setHex(this.wallColor);
                        child.material.metalness = this.metalness;
                        child.material.roughness = this.roughness;
                    }
                    if (child.userData.isGlass) {
                        child.material.color.setHex(this.glassColor);
                        child.material.metalness = this.metalness * 0.5;
                        child.material.roughness = this.roughness * 0.3;
                        child.material.opacity = this.displayMode === 'xray' ? 0.2 : this.glassOpacity;
                    }
                }
            });
        });
    }
    
    applyMaterialPreset(preset) {
        const presets = {
            modern: {
                wallColor: 0xaaaaaa,
                glassColor: 0x88ccff,
                metalness: 0.4,
                roughness: 0.3
            },
            classic: {
                wallColor: 0xd4a574,
                glassColor: 0xb4d7e8,
                metalness: 0.1,
                roughness: 0.8
            },
            industrial: {
                wallColor: 0x5a5a5a,
                glassColor: 0x8899aa,
                metalness: 0.8,
                roughness: 0.5
            }
        };
        
        const config = presets[preset];
        if (config) {
            this.wallColor = config.wallColor;
            this.glassColor = config.glassColor;
            this.metalness = config.metalness;
            this.roughness = config.roughness;
            
            document.getElementById('wallColor').value = '#' + config.wallColor.toString(16).padStart(6, '0');
            document.getElementById('glassColor').value = '#' + config.glassColor.toString(16).padStart(6, '0');
            document.getElementById('metalness').value = config.metalness;
            document.getElementById('roughness').value = config.roughness;
            
            this.updateMaterials();
        }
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
        
        document.getElementById('firstPersonBtn').addEventListener('click', () => {
            this.toggleFirstPerson();
        });
        
        document.addEventListener('keydown', (e) => this.onKeyDown(e));
        document.addEventListener('keyup', (e) => this.onKeyUp(e));
        
        this.fpControls.addEventListener('unlock', () => {
            if (this.isFirstPerson) {
                this.toggleFirstPerson();
            }
        });
        
        document.getElementById('materialPreset').addEventListener('change', (e) => {
            this.applyMaterialPreset(e.target.value);
        });
        
        document.getElementById('wallColor').addEventListener('input', (e) => {
            this.wallColor = parseInt(e.target.value.replace('#', ''), 16);
            this.updateMaterials();
        });
        
        document.getElementById('glassColor').addEventListener('input', (e) => {
            this.glassColor = parseInt(e.target.value.replace('#', ''), 16);
            this.updateMaterials();
        });
        
        document.getElementById('metalness').addEventListener('input', (e) => {
            this.metalness = parseFloat(e.target.value);
            this.updateMaterials();
        });
        
        document.getElementById('roughness').addEventListener('input', (e) => {
            this.roughness = parseFloat(e.target.value);
            this.updateMaterials();
        });
    }
    
    onKeyDown(e) {
        switch (e.code) {
            case 'KeyW':
                this.moveForward = true;
                break;
            case 'KeyA':
                this.moveLeft = true;
                break;
            case 'KeyS':
                this.moveBackward = true;
                break;
            case 'KeyD':
                this.moveRight = true;
                break;
            case 'Escape':
                if (this.isFirstPerson) {
                    this.toggleFirstPerson();
                }
                break;
        }
    }
    
    onKeyUp(e) {
        switch (e.code) {
            case 'KeyW':
                this.moveForward = false;
                break;
            case 'KeyA':
                this.moveLeft = false;
                break;
            case 'KeyS':
                this.moveBackward = false;
                break;
            case 'KeyD':
                this.moveRight = false;
                break;
        }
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
        
        if (this.autoRotate && !this.isFirstPerson) {
            this.controls.autoRotate = true;
            this.controls.autoRotateSpeed = 0.5;
        } else {
            this.controls.autoRotate = false;
        }
        
        this.updateExplodeAnimation();
        this.updateFirstPersonMovement();
        if (!this.isFirstPerson) {
            this.controls.update();
        }
        this.updateFPS();
        
        this.renderer.render(this.scene, this.camera);
    }
}

new ArchitectureViewer();
