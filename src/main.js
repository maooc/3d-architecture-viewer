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
        
        // 漫游模式相关
        this.isRoaming = false;
        this.moveForward = false;
        this.moveBackward = false;
        this.moveLeft = false;
        this.moveRight = false;
        this.moveUp = false;
        this.moveDown = false;
        this.roamSpeed = 0.3;
        this.roamDirection = new THREE.Vector3();
        this.roamRotation = new THREE.Euler(0, 0, 0, 'YXZ');
        this.pitchObject = new THREE.Object3D();
        this.yawObject = new THREE.Object3D();
        this.yawObject.add(this.pitchObject);
        
        // 材质编辑相关
        this.materials = {
            wall: null,
            glass: null
        };
        this.materialSettings = {
            wallColor: 0x888888,
            glassColor: 0x88ccff,
            metalness: 0.3,
            roughness: 0.4,
            glassReflectivity: 0.5,
            glassRefraction: 0.2
        };
        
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

        // 创建共享材质（如果还没有创建）
        if (!this.materials.wall) {
            this.materials.wall = new THREE.MeshStandardMaterial({
                color: this.materialSettings.wallColor,
                metalness: this.materialSettings.metalness,
                roughness: this.materialSettings.roughness
            });
        }
        if (!this.materials.glass) {
            this.materials.glass = new THREE.MeshPhysicalMaterial({
                color: this.materialSettings.glassColor,
                transparent: true,
                opacity: this.glassOpacity,
                side: THREE.DoubleSide,
                metalness: 0.1,
                roughness: 0.1,
                reflectivity: this.materialSettings.glassReflectivity,
                refractionRatio: this.materialSettings.glassRefraction,
                transmission: this.materialSettings.glassRefraction
            });
        }

        const frameGeometry = new THREE.BoxGeometry(width, height, depth);
        const frame = new THREE.Mesh(frameGeometry, this.materials.wall);
        frame.castShadow = true;
        frame.receiveShadow = true;
        frame.userData.isWall = true;
        group.add(frame);

        const glassGeometry = new THREE.BoxGeometry(width * 0.95, height * 0.9, depth * 0.95);
        const glass = new THREE.Mesh(glassGeometry, this.materials.glass);
        glass.userData.isGlass = true;
        group.add(glass);

        const windowCount = Math.floor(width / 3);
        for (let i = 0; i < windowCount; i++) {
            const windowGeometry = new THREE.PlaneGeometry(1.5, height * 0.7);
            const windowMaterial = new THREE.MeshStandardMaterial({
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
                // 不要在这里释放材质，因为它们是共享的
            });
        }
        this.floors = [];
        // 重置材质引用，下次创建时会重新创建
        this.materials.wall = null;
        this.materials.glass = null;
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
    
    updateExplodeAnimation() {
        this.floors.forEach((floor) => {
            if (floor.userData.targetY !== undefined) {
                floor.position.y += (floor.userData.targetY - floor.position.y) * 0.1;
            }
        });
    }
    
    updateDisplayMode() {
        // 更新共享材质
        if (this.materials.wall) {
            if (this.displayMode === 'wireframe') {
                this.materials.wall.wireframe = true;
            } else {
                this.materials.wall.wireframe = false;
            }
        }
        if (this.materials.glass) {
            if (this.displayMode === 'xray') {
                this.materials.glass.opacity = 0.3;
            } else {
                this.materials.glass.opacity = this.glassOpacity;
            }
        }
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

        // 漫游模式控制
        document.getElementById('roamBtn').addEventListener('click', () => {
            this.enterRoamMode();
        });

        document.getElementById('exitRoamBtn').addEventListener('click', () => {
            this.exitRoamMode();
        });

        // 材质编辑控制
        document.getElementById('materialPreset').addEventListener('change', (e) => {
            this.applyMaterialPreset(e.target.value);
        });

        document.getElementById('wallColor').addEventListener('input', (e) => {
            this.updateMaterialColor('wall', e.target.value);
        });

        document.getElementById('glassColor').addEventListener('input', (e) => {
            this.updateMaterialColor('glass', e.target.value);
        });

        document.getElementById('metalness').addEventListener('input', (e) => {
            this.updateMaterialProperty('metalness', parseFloat(e.target.value));
            document.getElementById('metalnessValue').textContent = e.target.value;
        });

        document.getElementById('roughness').addEventListener('input', (e) => {
            this.updateMaterialProperty('roughness', parseFloat(e.target.value));
            document.getElementById('roughnessValue').textContent = e.target.value;
        });

        document.getElementById('glassReflectivity').addEventListener('input', (e) => {
            this.updateMaterialProperty('glassReflectivity', parseFloat(e.target.value));
            document.getElementById('glassReflectivityValue').textContent = e.target.value;
        });

        document.getElementById('glassRefraction').addEventListener('input', (e) => {
            this.updateMaterialProperty('glassRefraction', parseFloat(e.target.value));
            document.getElementById('glassRefractionValue').textContent = e.target.value;
        });

        // 键盘控制
        document.addEventListener('keydown', (e) => this.onKeyDown(e));
        document.addEventListener('keyup', (e) => this.onKeyUp(e));

        // 鼠标控制
        document.addEventListener('mousemove', (e) => this.onMouseMove(e));
        document.addEventListener('pointerlockchange', () => this.onPointerLockChange());
    }

    // 漫游模式方法
    enterRoamMode() {
        this.isRoaming = true;
        this.autoRotate = false;
        document.getElementById('roamBtn').classList.add('active');
        document.getElementById('roamControls').style.display = 'block';

        // 设置初始位置在建筑内部
        const buildingHeight = this.floorCount * this.floorHeight;
        this.yawObject.position.set(0, buildingHeight * 0.5, 0);

        // 锁定鼠标指针
        this.container.requestPointerLock();

        // 保存当前相机位置用于退出时恢复
        this.savedCameraPosition = this.camera.position.clone();
        this.savedCameraRotation = this.camera.rotation.clone();
    }

    exitRoamMode() {
        this.isRoaming = false;
        document.getElementById('roamBtn').classList.remove('active');
        document.getElementById('roamControls').style.display = 'none';

        // 退出指针锁定
        document.exitPointerLock();

        // 恢复相机位置
        if (this.savedCameraPosition) {
            this.camera.position.copy(this.savedCameraPosition);
            this.camera.rotation.copy(this.savedCameraRotation);
        }

        // 重置移动状态
        this.moveForward = false;
        this.moveBackward = false;
        this.moveLeft = false;
        this.moveRight = false;
        this.moveUp = false;
        this.moveDown = false;
    }

    onKeyDown(event) {
        if (!this.isRoaming) return;

        switch (event.code) {
            case 'KeyW': this.moveForward = true; break;
            case 'KeyS': this.moveBackward = true; break;
            case 'KeyA': this.moveLeft = true; break;
            case 'KeyD': this.moveRight = true; break;
            case 'Space': this.moveUp = true; break;
            case 'ShiftLeft': this.moveDown = true; break;
            case 'Escape': this.exitRoamMode(); break;
        }
    }

    onKeyUp(event) {
        if (!this.isRoaming) return;

        switch (event.code) {
            case 'KeyW': this.moveForward = false; break;
            case 'KeyS': this.moveBackward = false; break;
            case 'KeyA': this.moveLeft = false; break;
            case 'KeyD': this.moveRight = false; break;
            case 'Space': this.moveUp = false; break;
            case 'ShiftLeft': this.moveDown = false; break;
        }
    }

    onMouseMove(event) {
        if (!this.isRoaming || document.pointerLockElement !== this.container) return;

        const movementX = event.movementX || 0;
        const movementY = event.movementY || 0;

        this.yawObject.rotation.y -= movementX * 0.002;
        this.pitchObject.rotation.x -= movementY * 0.002;
        this.pitchObject.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.pitchObject.rotation.x));
    }

    onPointerLockChange() {
        if (document.pointerLockElement !== this.container && this.isRoaming) {
            // 指针锁定被取消，但仍在漫游模式
        }
    }

    updateRoamMovement() {
        if (!this.isRoaming) return;

        this.roamDirection.set(0, 0, 0);

        if (this.moveForward) this.roamDirection.z -= 1;
        if (this.moveBackward) this.roamDirection.z += 1;
        if (this.moveLeft) this.roamDirection.x -= 1;
        if (this.moveRight) this.roamDirection.x += 1;
        if (this.moveUp) this.roamDirection.y += 1;
        if (this.moveDown) this.roamDirection.y -= 1;

        this.roamDirection.normalize();

        // 应用移动
        const speed = this.roamSpeed;
        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.yawObject.quaternion);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.yawObject.quaternion);

        this.yawObject.position.add(forward.multiplyScalar(this.roamDirection.z * speed));
        this.yawObject.position.add(right.multiplyScalar(this.roamDirection.x * speed));
        this.yawObject.position.y += this.roamDirection.y * speed;

        // 更新相机位置和旋转
        this.camera.position.copy(this.yawObject.position);
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.y = this.yawObject.rotation.y;
        this.camera.rotation.x = this.pitchObject.rotation.x;
    }

    // 材质编辑方法
    applyMaterialPreset(preset) {
        const presets = {
            modern: {
                wallColor: 0x888888,
                glassColor: 0x88ccff,
                metalness: 0.3,
                roughness: 0.4,
                glassReflectivity: 0.5,
                glassRefraction: 0.2
            },
            classic: {
                wallColor: 0x8b7355,
                glassColor: 0xfff8dc,
                metalness: 0.1,
                roughness: 0.8,
                glassReflectivity: 0.2,
                glassRefraction: 0.1
            },
            industrial: {
                wallColor: 0x4a4a4a,
                glassColor: 0x556b2f,
                metalness: 0.7,
                roughness: 0.6,
                glassReflectivity: 0.3,
                glassRefraction: 0.15
            },
            minimal: {
                wallColor: 0xffffff,
                glassColor: 0xe0e0e0,
                metalness: 0.1,
                roughness: 0.2,
                glassReflectivity: 0.8,
                glassRefraction: 0.4
            },
            futuristic: {
                wallColor: 0x1a1a2e,
                glassColor: 0x00ffff,
                metalness: 0.8,
                roughness: 0.1,
                glassReflectivity: 0.9,
                glassRefraction: 0.6
            }
        };

        const settings = presets[preset];
        if (!settings) return;

        this.materialSettings = { ...settings };

        // 更新UI
        document.getElementById('wallColor').value = '#' + settings.wallColor.toString(16).padStart(6, '0');
        document.getElementById('glassColor').value = '#' + settings.glassColor.toString(16).padStart(6, '0');
        document.getElementById('metalness').value = settings.metalness;
        document.getElementById('roughness').value = settings.roughness;
        document.getElementById('glassReflectivity').value = settings.glassReflectivity;
        document.getElementById('glassRefraction').value = settings.glassRefraction;

        document.getElementById('metalnessValue').textContent = settings.metalness;
        document.getElementById('roughnessValue').textContent = settings.roughness;
        document.getElementById('glassReflectivityValue').textContent = settings.glassReflectivity;
        document.getElementById('glassRefractionValue').textContent = settings.glassRefraction;

        this.updateAllMaterials();
    }

    updateMaterialColor(type, colorHex) {
        const color = parseInt(colorHex.replace('#', ''), 16);
        this.materialSettings[type === 'wall' ? 'wallColor' : 'glassColor'] = color;

        // 直接更新共享材质
        if (type === 'wall' && this.materials.wall) {
            this.materials.wall.color.setHex(color);
        } else if (type === 'glass' && this.materials.glass) {
            this.materials.glass.color.setHex(color);
        }
    }

    updateMaterialProperty(property, value) {
        this.materialSettings[property] = value;
        this.updateAllMaterials();
    }

    updateAllMaterials() {
        // 直接更新共享材质
        if (this.materials.wall) {
            this.materials.wall.color.setHex(this.materialSettings.wallColor);
            this.materials.wall.metalness = this.materialSettings.metalness;
            this.materials.wall.roughness = this.materialSettings.roughness;
        }
        if (this.materials.glass) {
            this.materials.glass.color.setHex(this.materialSettings.glassColor);
            this.materials.glass.reflectivity = this.materialSettings.glassReflectivity;
            this.materials.glass.refractionRatio = this.materialSettings.glassRefraction;
            this.materials.glass.transmission = this.materialSettings.glassRefraction;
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

        if (this.isRoaming) {
            this.updateRoamMovement();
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
