// gallery/static/gallery/js/viewer.js
// 1. Импортируем Three.js по имени из Import Map
import * as THREE from 'three';

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// НОВЫЙ ИМПОРТ: Контроллер орбиты
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
// И нам понадобится PMREMGenerator (преобразует окружение в карту света)
// Он уже встроен в THREE, импортировать отдельно не надо.
// 2. Экспортируем главную функцию
// Она принимает ID HTML-элемента, в который нужно вставить 3D
/*
export function disableHover(containerId)
{
    const container = document.getElementById(containerId);
    container.classList.add('.card-preview.no-hover::after');
    console.log(container.classList);
}
    */
export function loadModel(containerId, modelUrl) {
    const container = document.getElementById(containerId);
    if (!container) {
        console.error("Контейнер не найден:", containerId);
        return;
    }

    // 1. Стандартная настройка сцены (как в прошлый раз)
    const scene = new THREE.Scene();
    //scene.background = new THREE.Color(0xf5f5f5); // Цвет фона под карточку
    scene.background = null;
    const camera = new THREE.PerspectiveCamera(45, container.clientWidth /
    container.clientHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio); // Для четкости на Retina экранах
    // 1. Говорим, что текстуры и свет должны быть конвертированы под монитор
    renderer.outputColorSpace = THREE.SRGBColorSpace; // ВАЖНО для GLTF!
    // 2. Включаем Tone Mapping (как в кино)
    // ACESFilmic - это стандарт индустрии (Unreal Engine использует его же)
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // 3. Настраиваем экспозицию (яркость)
    renderer.toneMappingExposure = 1.0;
    // Очищаем контейнер от текста "Wait..." и вставляем Canvas
    container.innerHTML = '';
    container.style = null;
    
    //container.removeEventListener('click', container);
    container.appendChild(renderer.domElement);

    // --- ДОБАВЛЯЕМ УПРАВЛЕНИЕ ---
    const controls = new OrbitControls(camera, renderer.domElement);
    // Включаем инерцию (damping), чтобы вращение было плавным, как в Sketchfab
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    // Ограничиваем зум (чтобы не улететь сквозь модель)
    controls.minDistance = 0.1;
    controls.maxDistance = 50;

    // 2. Свет (ВАЖНО! Без него модель будет черной)
    // --- НОВЫЙ PRO СВЕТ ---
    // PMREMGenerator генерирует карту окружения из сцены
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    // Создаем нейтральную "комнату"
    const roomEnvironment = new RoomEnvironment();
    // Говорим сцене: "Используй эту комнату как источник света и отражений"
    scene.environment = pmremGenerator.fromScene(roomEnvironment).texture;
    // Опционально: Можно сделать фон прозрачным или цветным
    // scene.background = new THREE.Color(0xeeeeee);
    // Если хотите прозрачность, уберите scene.background и добавьте alpha: true в рендерер

    // --- 1. Генерируем HTML лоадера программно ---
    const loaderDiv = document.createElement('div');
    loaderDiv.className = 'loader-overlay';
    loaderDiv.innerHTML = `
        <div style="color: #666; font-size: 0.9rem;">Loading...</div>
        <div class="progress-bar">
            <div class="progress-fill"></div>
        </div>
    `;
    container.appendChild(loaderDiv);
    // Находим полоску, чтобы менять её ширину
    const progressFill = loaderDiv.querySelector('.progress-fill');
    // 3. Загрузка Модели
    const loader = new GLTFLoader();
    //let loadedModel = null;
    
    loader.load(
        
        modelUrl, // URL, который пришел из Django
        (gltf) => {
            const loadedModel = gltf.scene;
            // Здесь будет магия центровки (Шаг 2)
            fitCameraToObject(camera, loadedModel, 1.5);
            scene.add(loadedModel);

            // Скрываем лоадер
            loaderDiv.style.opacity = '0';
            setTimeout(() => {
                loaderDiv.remove(); // Удаляем из DOM через 0.3 сек
            }, 300);
        },

        // B. ON PROGRESS (Прогресс)
        (xhr) => {
            // xhr.total - общий вес файла в байтах
            // xhr.loaded - сколько скачалось
            if (xhr.total > 0) {
                const percent = (xhr.loaded / xhr.total) * 100;
                progressFill.style.width = percent + '%';
            }
        },

        (error) => {

            // --- ERROR ---
            console.error('Ошибка загрузки:', error);
            loaderDiv.innerHTML = `<div class="error-msg">❌ Ошибка загрузки<br>
<small>Проверьте файл</small></div>`;
        }
    );

    // 4. Анимация (Loop)
    function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
    
    }

    animate();

    // Resize handler (как в прошлый раз)
    window.addEventListener('resize', () => {
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });
}

function fitCameraToObject(camera, object, offset = 1.25) {
    // 1. Вычисляем Bounding Box (коробку, в которую влезает модель)
    const boundingBox = new THREE.Box3();
    boundingBox.setFromObject(object);
    // 2. Находим центр этой коробки и её размер
    const center = boundingBox.getCenter(new THREE.Vector3());
    const size = boundingBox.getSize(new THREE.Vector3());
    // 3. Самая длинная сторона модели (чтобы точно влезла)
    const maxDim = Math.max(size.x, size.y, size.z);
    // 4. Смещаем саму модель так, чтобы её центр стал в 0,0,0
    // Вместо того чтобы двигать камеру за моделью, проще притянуть модель к центру мира
    object.position.x = -center.x;
    object.position.y = -center.y; // Теперь модель стоит на "полу" центра
    object.position.z = -center.z;
    // 5. Отодвигаем камеру назад
    // Немного тригонометрии: вычисляем дистанцию в зависимости от угла обзора (FOV)
    const fov = camera.fov * (Math.PI / 180);
    let cameraZ = Math.abs(maxDim / 2 / Math.tan(fov / 2));
    // Умножаем на коэффициент (offset), чтобы модель не упиралась в края экрана
    cameraZ *= offset;
    // Устанавливаем камеру
    camera.position.set(0, maxDim * 0.5, cameraZ); // Чуть выше центра
    // Камера должна смотреть в центр мира (где теперь стоит модель)
    camera.lookAt(0, 0, 0);
    // Обновляем параметры камеры
    camera.updateProjectionMatrix();
}