let scene, camera, renderer;
let star;
let lights = [];
let snowflakes = [];
let snowEnabled = true;
let rotationEnabled = true;
let lightsEnabled = true;
let angle = 0;

let cameraRadius = 16;
let cameraTargetY = 2;

let loopEnabled = true;
let treeProgress = 0;
let maxLights = 0;
let isBuilding = true;
let isWaiting = false;
let waitStartTime = 0;
let buildSpeed = 1;

let bgMusic = null;
let musicPlaying = false;

const lightColors = [0xff0000, 0x00ff00, 0x0088ff, 0xffff00, 0xff6600, 0xff00ff, 0x00ffff];
const trunkColors = [0xff8800, 0xff4400, 0xcd853f];

function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    document.body.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.2));
    const pl1 = new THREE.PointLight(0xffffff, 0.3, 50); pl1.position.set(10, 10, 10); scene.add(pl1);
    const pl2 = new THREE.PointLight(0xffffff, 0.2, 50); pl2.position.set(-10, 5, -10); scene.add(pl2);

    createTrunkLights();
    createTreeLights();
    createStar();
    createSnowflakes();

    buildSpeed = Math.ceil(maxLights / 250);
    if (buildSpeed < 2) buildSpeed = 2;

    adjustCameraForScreen();

    let isDragging = false;
    renderer.domElement.addEventListener('mousedown', () => { isDragging = true; });
    renderer.domElement.addEventListener('mousemove', (e) => { if (isDragging) angle -= e.movementX * 0.005; });
    renderer.domElement.addEventListener('mouseup', () => { isDragging = false; });

    renderer.domElement.addEventListener('touchstart', () => { isDragging = true; });
    renderer.domElement.addEventListener('touchmove', (e) => {
        if (isDragging && e.touches.length > 0) angle -= 0.02;
    });
    renderer.domElement.addEventListener('touchend', () => { isDragging = false; });

    renderer.domElement.addEventListener('wheel', (e) => {
        e.preventDefault();
        cameraRadius += e.deltaY * 0.01;
        cameraRadius = Math.max(10, Math.min(40, cameraRadius));
        camera.position.x = Math.sin(angle) * cameraRadius;
        camera.position.z = Math.cos(angle) * cameraRadius;
    });

    // Música de fondo
    bgMusic = document.getElementById('bgMusic');
    if (bgMusic) {
        bgMusic.volume = 0.5;
        const musicBtn = document.getElementById('toggleMusic');

        const updateButtonText = () => {
            if (!musicBtn) return;
            const span = musicBtn.querySelector('span');
            if (!span) return;
            span.textContent = musicPlaying ? 'Música: ON' : 'Música: OFF';
        };

        const enableMusic = async () => {
            try {
                if (!musicPlaying) {
                    await bgMusic.play();
                    musicPlaying = true;
                    updateButtonText();
                }
            } catch (e) {
                console.warn('No se pudo reproducir la música:', e);
            }
        };

        // Primer gesto del usuario en cualquier parte de la página (mejor soporte móvil)
        const firstUserGesture = () => {
            enableMusic();
            document.removeEventListener('click', firstUserGesture);
            document.removeEventListener('touchstart', firstUserGesture);
        };

        document.addEventListener('click', firstUserGesture);
        document.addEventListener('touchstart', firstUserGesture);

        if (musicBtn) {
            musicBtn.addEventListener('click', async function () {
                if (!musicPlaying) {
                    await enableMusic();
                } else {
                    bgMusic.pause();
                    musicPlaying = false;
                    updateButtonText();
                }
            });
        }

        // Estado inicial del texto del botón
        updateButtonText();
    }

    document.getElementById('toggleSnow').addEventListener('click', () => { snowEnabled = !snowEnabled; });
    document.getElementById('toggleRotation').addEventListener('click', () => { rotationEnabled = !rotationEnabled; });
    // Al hacer clic en luces, la lógica de actualización se maneja en animate()
    document.getElementById('toggleLights').addEventListener('click', () => { lightsEnabled = !lightsEnabled; });

    document.getElementById('toggleLoop').addEventListener('click', function () {
        loopEnabled = !loopEnabled;
        const span = this.querySelector('span');
        if (loopEnabled) {
            span.textContent = "Ciclo: ON";
            this.classList.remove('fixed-mode');
            isWaiting = true;
            waitStartTime = Date.now();
        } else {
            span.textContent = "Fijo";
            this.classList.add('fixed-mode');
        }
    });

    document.getElementById('resetCamera').addEventListener('click', resetAnimation);
    window.addEventListener('resize', onResize);
}

function adjustCameraForScreen() {
    const aspect = window.innerWidth / window.innerHeight;
    if (aspect < 1) {
        cameraRadius = 24;
        camera.position.set(0, 2, cameraRadius);
        cameraTargetY = 1.0;
    } else if (aspect < 1.5) {
        cameraRadius = 19;
        camera.position.set(0, 2, cameraRadius);
        cameraTargetY = 1.0;
    } else {
        cameraRadius = 16;
        camera.position.set(0, 3, cameraRadius);
        cameraTargetY = 2.5;
    }
    camera.lookAt(0, cameraTargetY, 0);
}

function resetAnimation() {
    adjustCameraForScreen();
    angle = 0;
    if (loopEnabled) {
        treeProgress = 0; isBuilding = true; isWaiting = false;
        if (star) {
            star.visible = false;
            star.userData.isFlashing = false;
            star.userData.starLight.intensity = star.userData.baseIntensity;
            star.userData.starLight.distance = star.userData.baseDistance;
        }
        lights.forEach(light => { light.visible = false; });
    }
}

function createTrunkLights() {
    const rows = 15;
    const trunkRadius = 0.5;
    for (let i = 0; i < rows; i++) {
        const y = -3.5 + (i / rows) * 2.0;
        const lightsInRow = 8;
        for (let j = 0; j < lightsInRow; j++) {
            const a = (j / lightsInRow) * Math.PI * 2 + (i * 0.5);
            const x = Math.cos(a) * trunkRadius;
            const z = Math.sin(a) * trunkRadius;
            const color = trunkColors[Math.floor(Math.random() * trunkColors.length)];
            createLight(x, y, z, a, maxLights, true, color);
            maxLights++;
        }
    }
}

function createTreeLights() {
    const levels = 20;
    for (let level = 0; level < levels; level++) {
        const y = -1.5 + (level / (levels - 1)) * 7;
        const radius = 3.3 * (1 - (y + 2) / 8);
        const lightsInLevel = Math.max(5, Math.floor(radius * 8));
        for (let i = 0; i < lightsInLevel; i++) {
            const a = (i / lightsInLevel) * Math.PI * 2 + level * 0.5;
            createLight(Math.cos(a) * radius, y, Math.sin(a) * radius, a, maxLights, false, null);
            maxLights++;
        }
    }
}

// <<< FUNCIÓN ESTRELLA MEJORADA >>>
function createStar() {
    const starShape = new THREE.Shape();
    const outerRadius = 0.5; const innerRadius = 0.2;
    const starPoints = [];

    for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? outerRadius : innerRadius;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) starShape.moveTo(x, y); else starShape.lineTo(x, y);
        starPoints.push({ x, y });
    }
    starShape.closePath();

    const starGeo = new THREE.ShapeGeometry(starShape);
    // Material básico pero MUY brillante (amarillo puro)
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffff00, side: THREE.DoubleSide });
    star = new THREE.Mesh(starGeo, starMat);
    star.position.y = 6.2;

    // --- AURA LUMINOSA (Estrella más grande translúcida) ---
    // Esto hace que la estrella "brille" entera, no solo en el centro
    const glowGeo = new THREE.ShapeGeometry(starShape);
    const glowMat = new THREE.MeshBasicMaterial({
        color: 0xffaa00,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.4
    });
    const starGlow = new THREE.Mesh(glowGeo, glowMat);
    starGlow.scale.set(1.4, 1.4, 1); // 40% más grande para el halo
    starGlow.position.z = -0.01; // Justo detrás
    star.add(starGlow);

    // --- LUCES EN LAS PUNTAS ---
    const miniLightGeo = new THREE.SphereGeometry(0.04, 6, 6);
    const miniLightMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); // Puntas blancas/brillantes

    starPoints.forEach(point => {
        const miniLight = new THREE.Mesh(miniLightGeo, miniLightMat);
        miniLight.position.set(point.x, point.y, 0.05);
        star.add(miniLight);
    });

    const starLight = new THREE.PointLight(0xffd700, 1.5, 15);
    star.add(starLight);
    star.userData = { starLight: starLight, baseIntensity: 1.5, baseDistance: 15, isFlashing: false };
    star.visible = false; scene.add(star);
}

function createLight(x, y, z, angle, index, isTrunk, fixedColor) {
    const color = isTrunk ? fixedColor : lightColors[Math.floor(Math.random() * lightColors.length)];
    const lightGeo = new THREE.SphereGeometry(0.06, 6, 6);
    const lightMat = new THREE.MeshBasicMaterial({ color: color });
    const light = new THREE.Mesh(lightGeo, lightMat);
    light.position.set(x, y, z); light.visible = false;

    const glowGeo = new THREE.SphereGeometry(0.1, 6, 6);
    const glowMat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.4 });
    const glow = new THREE.Mesh(glowGeo, glowMat); light.add(glow);

    if (!isTrunk || Math.random() > 0.7) {
        const pointLight = new THREE.PointLight(color, 0.5, 2.0);
        light.add(pointLight);
    }

    light.userData = {
        glow: glow,
        baseColor: color,
        angle: angle,
        group: index % 3,
        index: index,
        isTrunk: isTrunk
    };
    scene.add(light); lights.push(light);
}

function createSnowflakes() {
    const snowGeo = new THREE.SphereGeometry(0.03, 4, 4);
    const snowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 150; i++) {
        const snow = new THREE.Mesh(snowGeo, snowMat);
        snow.position.set(THREE.MathUtils.randFloat(-10, 10), THREE.MathUtils.randFloat(-3, 12), THREE.MathUtils.randFloat(-10, 10));
        snow.userData.velocity = Math.random() * 0.012 + 0.008; snow.userData.drift = (Math.random() - 0.5) * 0.006;
        scene.add(snow); snowflakes.push(snow);
    }
}

function updateLights() {
    const time = Date.now() * 0.001;
    lights.forEach((light) => {
        if (!light.visible) return;
        const groupPhase = (time * 1.5 + light.userData.group * (Math.PI * 2 / 3)) % (Math.PI * 2);
        const intensity = (Math.sin(groupPhase) + 1) * 0.3 + 0.4;
        light.material.opacity = 0.8 + intensity * 0.2;
        light.userData.glow.material.opacity = 0.2 + intensity * 0.3;
        if (light.children[1]) light.children[1].intensity = 0.4 + intensity * 0.6;
        const pulse = 0.9 + intensity * 0.2;
        light.userData.glow.scale.set(pulse, pulse, pulse);

        if (!light.userData.isTrunk) {
            const colorPhase = light.userData.angle + time * 1.5;
            const colorIndex = Math.floor(Math.abs(colorPhase * 2.5)) % lightColors.length;
            const newColor = lightColors[colorIndex];
            light.material.color.setHex(newColor);
            light.userData.glow.material.color.setHex(newColor);
            if (light.children[1]) light.children[1].color.setHex(newColor);
        } else {
            light.material.color.setHex(light.userData.baseColor);
            light.userData.glow.material.color.setHex(light.userData.baseColor);
        }
    });
}

function animate() {
    requestAnimationFrame(animate);

    // --- LÓGICA DE CONSTRUCCIÓN ---
    if (!loopEnabled) {
        // Modo Fijo
        treeProgress = maxLights;
    } else {
        // Modo Ciclo
        if (isBuilding && !isWaiting) {
            treeProgress += buildSpeed;
            if (treeProgress >= maxLights) {
                treeProgress = maxLights;
                isWaiting = true;
                waitStartTime = Date.now();
                // Flash inicial si se acaba de construir
                if (star && lightsEnabled) {
                    star.userData.isFlashing = true;
                    star.userData.starLight.intensity = 30;
                    star.userData.starLight.distance = 40;
                }
            }
        }
        if (isWaiting) {
            if (Date.now() - waitStartTime > 4000) { isWaiting = false; isBuilding = false; }
        }
        if (!isBuilding && !isWaiting) {
            treeProgress -= Math.ceil(buildSpeed / 1.5);
            if (treeProgress <= 0) { treeProgress = 0; isBuilding = true; }
        }
    }

    // --- CONTROL DE LUCES DEL ÁRBOL ---
    for (let i = 0; i < lights.length; i++) {
        if (lightsEnabled) lights[i].visible = i < treeProgress;
        else lights[i].visible = false;
    }

    // --- CONTROL DE LA ESTRELLA (CORREGIDO) ---
    if (star) {
        // Condición para ver la estrella:
        // 1. Las luces deben estar encendidas
        // 2. El árbol debe haber terminado de construirse (treeProgress >= maxLights)
        if (lightsEnabled && treeProgress >= maxLights) {
            if (!star.visible) {
                star.visible = true;
                // Pequeño pop-in si aparece de la nada
                star.scale.set(0.1, 0.1, 0.1);
                let scaleTarget = 1;
                function popIn() {
                    if (star.scale.x < scaleTarget) {
                        star.scale.addScalar(0.1);
                        requestAnimationFrame(popIn);
                    }
                }
                popIn();
            }
        } else {
            // Si las luces están apagadas O el árbol no se ha terminado, oculta la estrella
            star.visible = false;
        }

        // Efecto Flash (independiente de la visibilidad base)
        if (star.visible && star.userData.isFlashing) {
            star.userData.starLight.intensity *= 0.92;
            if (star.userData.starLight.distance > star.userData.baseDistance) star.userData.starLight.distance *= 0.96;
            if (star.userData.starLight.intensity <= star.userData.baseIntensity) {
                star.userData.starLight.intensity = star.userData.baseIntensity;
                star.userData.starLight.distance = star.userData.baseDistance;
                star.userData.isFlashing = false;
            }
        }

        // Rotación de la estrella
        if (star.visible && rotationEnabled) star.rotation.z += 0.005;
    }

    if (rotationEnabled) angle += 0.003;
    camera.position.x = Math.sin(angle) * cameraRadius;
    camera.position.z = Math.cos(angle) * cameraRadius;
    camera.lookAt(0, cameraTargetY, 0);

    if (snowEnabled) {
        snowflakes.forEach(snow => {
            snow.position.y -= snow.userData.velocity; snow.position.x += snow.userData.drift;
            if (snow.position.y < -3) { snow.position.y = 12; snow.position.x = THREE.MathUtils.randFloat(-10, 10); snow.position.z = THREE.MathUtils.randFloat(-10, 10); }
        });
    }

    updateLights();
    renderer.render(scene, camera);
}

function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    adjustCameraForScreen();
}

init(); animate();