import * as THREE from "three";

import { CSS3DObject, CSS3DRenderer } from "three/addons/renderers/CSS3DRenderer.js";

let isInitialized = false;

export function initGallery(refs) {
  if (isInitialized) return () => {};
  isInitialized = true;

  const { canvas, startPanel, enterButton, roomLabel, artLabel, appContainer } = refs;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111414);
scene.fog = new THREE.Fog(0x111414, 18, 46);

const camera = new THREE.PerspectiveCamera(
  72,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;

const cssRenderer = new CSS3DRenderer();
cssRenderer.setSize(window.innerWidth, window.innerHeight);
cssRenderer.domElement.className = "css3d-layer";
  appContainer.appendChild(cssRenderer.domElement);

const world = new THREE.Group();
scene.add(world);

const clock = new THREE.Clock();
const keys = new Set();
const artworks = [];
const portals = [];
const portalMaterials = [];
const youtubeSurfaces = [];
const youtubePlayers = [];
const upAxis = new THREE.Vector3(0, 1, 0);
const textureLoader = new THREE.TextureLoader();
textureLoader.setCrossOrigin("anonymous");

let paintings = {};
let galleryRooms = {};

async function loadPaintingData() {
  const response = await fetch("./painting.JSON?v=2");
  if (!response.ok) {
    throw new Error(`Could not load painting.JSON: ${response.status}`);
  }

  const data = await response.json();
  paintings = data.paintings ?? {};
  galleryRooms = data.rooms ?? {};
}

const rooms = {
  galleryA: {
    key: "galleryA",
    label: "Gallery A",
    center: new THREE.Vector3(0, 0, 0),
    limit: { x: 8.2, z: 9.8 },
    benchCenter: new THREE.Vector2(0, 0.2),
  },
  portalRoom: {
    key: "portalRoom",
    label: "Portal Room",
    center: new THREE.Vector3(28, 0, 0),
    limit: { x: 8.2, z: 9.8 },
    benchCenter: new THREE.Vector2(28, 0.2),
  },
};

let currentRoom = rooms.galleryA;
let yaw = Math.PI;
let pitch = 0;
let isLocked = false;
let hasStarted = false;
let isDragging = false;
let youtubeApiPromise = null;
let youtubePlaybackRequested = false;
const velocity = new THREE.Vector3();

camera.position.set(0, 1.62, 8.2);
if (roomLabel) roomLabel.textContent = currentRoom.label;

function syncStartPanel() {
  if (startPanel) startPanel.classList.toggle("is-hidden", hasStarted);
}

function beginExperience() {
  hasStarted = true;
  syncStartPanel();
  playYoutubeVideos();

  if (!document.pointerLockElement) {
    try {
      const lockRequest = canvas.requestPointerLock();
      if (lockRequest && typeof lockRequest.catch === "function") {
        lockRequest.catch(() => {
          isLocked = false;
        });
      }
    } catch {
      isLocked = false;
    }
  }
}

function loadYoutubeApi() {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }

  if (!youtubeApiPromise) {
    youtubeApiPromise = new Promise((resolve) => {
      const previousReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previousReady?.();
        resolve(window.YT);
      };

      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(script);
    });
  }

  return youtubeApiPromise;
}

function playYoutubeVideos() {
  youtubePlayers.forEach((player) => {
    if (typeof player.mute === "function") player.mute();
    if (typeof player.playVideo === "function") player.playVideo();
    
    let retries = 0;
    const forcePlay = setInterval(() => {
      if (player.getPlayerState && player.getPlayerState() !== 1) {
        if (typeof player.mute === "function") player.mute();
        if (typeof player.playVideo === "function") player.playVideo();
      } else {
        clearInterval(forcePlay);
      }
      if (++retries > 20) clearInterval(forcePlay);
    }, 500);
  });
}


if (enterButton) {
  enterButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    beginExperience();
  });
}

const wallMaterial = new THREE.MeshStandardMaterial({
  color: 0xded8cb,
  roughness: 0.78,
});
const floorMaterial = new THREE.MeshStandardMaterial({
  color: 0x7d7568,
  roughness: 0.88,
  metalness: 0.02,
});
const darkTrimMaterial = new THREE.MeshStandardMaterial({
  color: 0x242826,
  roughness: 0.65,
});
const frameMaterial = new THREE.MeshStandardMaterial({
  color: 0x202624,
  roughness: 0.42,
  metalness: 0.26,
});
const matBoardMaterial = new THREE.MeshStandardMaterial({
  color: 0xf1eadc,
  roughness: 0.84,
});

function offsetPosition(offset, x, y, z) {
  return new THREE.Vector3(offset.x + x, offset.y + y, offset.z + z);
}

function makeBox(width, height, depth, material, position) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    material,
  );
  mesh.position.copy(position);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  world.add(mesh);
  return mesh;
}

function createRoom(offset = new THREE.Vector3()) {
  makeBox(18, 0.18, 22, floorMaterial, offsetPosition(offset, 0, -0.09, 0));
  makeBox(18, 0.18, 22, wallMaterial, offsetPosition(offset, 0, 4.42, 0));
  makeBox(18, 4.5, 0.22, wallMaterial, offsetPosition(offset, 0, 2.15, -11));
  makeBox(18, 4.5, 0.22, wallMaterial, offsetPosition(offset, 0, 2.15, 11));
  makeBox(0.22, 4.5, 22, wallMaterial, offsetPosition(offset, -9, 2.15, 0));
  makeBox(0.22, 4.5, 22, wallMaterial, offsetPosition(offset, 9, 2.15, 0));

  const trimPieces = [
    [18, 0.12, 0.16, 0, 0.24, -10.84],
    [18, 0.12, 0.16, 0, 0.24, 10.84],
    [0.16, 0.12, 22, -8.84, 0.24, 0],
    [0.16, 0.12, 22, 8.84, 0.24, 0],
    [18, 0.1, 0.12, 0, 3.92, -10.83],
    [18, 0.1, 0.12, 0, 3.92, 10.83],
    [0.12, 0.1, 22, -8.83, 3.92, 0],
    [0.12, 0.1, 22, 8.83, 3.92, 0],
  ];

  trimPieces.forEach(([w, h, d, x, y, z]) => {
    makeBox(w, h, d, darkTrimMaterial, offsetPosition(offset, x, y, z));
  });

  for (let i = -7; i <= 7; i += 3.5) {
    makeBox(
      0.04,
      0.012,
      21.6,
      darkTrimMaterial,
      offsetPosition(offset, i, 0.012, 0),
    );
    makeBox(
      17.6,
      0.012,
      0.04,
      darkTrimMaterial,
      offsetPosition(offset, 0, 0.014, i),
    );
  }
}

function createPlaceholderTexture(title, artist) {
  const size = 768;
  const artCanvas = document.createElement("canvas");
  artCanvas.width = size;
  artCanvas.height = size;
  const ctx = artCanvas.getContext("2d");

  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, "#2b2118");
  gradient.addColorStop(0.5, "#6f5840");
  gradient.addColorStop(1, "#e2d4b9");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = "rgba(14, 12, 10, 0.54)";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#fff8ed";
  ctx.textAlign = "center";
  ctx.font = "700 42px system-ui, sans-serif";
  ctx.fillText(title, size / 2, size / 2 - 12);
  ctx.font = "500 26px system-ui, sans-serif";
  ctx.fillText(artist, size / 2, size / 2 + 36);

  const texture = new THREE.CanvasTexture(artCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createPaintingMaterial(painting) {
  const placeholder = createPlaceholderTexture(painting.title, painting.artist);
  const material = new THREE.MeshStandardMaterial({
    map: placeholder,
    roughness: 0.38,
    metalness: 0,
  });

  textureLoader.load(
    painting.url,
    (loadedTexture) => {
      loadedTexture.colorSpace = THREE.SRGBColorSpace;
      loadedTexture.anisotropy = 8;
      placeholder.dispose();
      material.map = loadedTexture;
      material.needsUpdate = true;
    },
    undefined,
    () => {
      console.warn(`Could not load painting texture: ${painting.title}`);
    },
  );

  return material;
}

function createYoutubeSurface(painting, width, height) {
  const surface = document.createElement("div");
  surface.className = "youtube-surface";
  surface.style.width = `${width * 360}px`;
  surface.style.height = `${height * 360}px`;

  const playerHost = document.createElement("div");
  playerHost.className = "youtube-player";
  surface.appendChild(playerHost);

  loadYoutubeApi().then((YT) => {
    const player = new YT.Player(playerHost, {
      width: "100%",
      height: "100%",
      videoId: painting.videoId,
      playerVars: {
        autoplay: 1,
        controls: 0,
        enablejsapi: 1,
        loop: 1,
        modestbranding: 1,
        mute: 1,
        playlist: painting.videoId,
        playsinline: 1,
        rel: 0,
      },
      events: {
        onReady: (event) => {
          youtubePlayers.push(event.target);
          event.target.mute();
          
          const tryPlay = () => {
            if (hasStarted) {
              event.target.playVideo();
            }
          };
          
          tryPlay();
          // Force play if it didn't start (common YouTube API bug)
          let retries = 0;
          const checkInterval = setInterval(() => {
            if (hasStarted) {
              const state = event.target.getPlayerState?.();
              if (state !== 1 && state !== 3) { // 1=playing, 3=buffering
                event.target.mute();
                event.target.playVideo();
              }
            }
            if (++retries > 20) clearInterval(checkInterval); // stop checking after 10s
          }, 500);
        },
      },
    });
  });

  const object = new CSS3DObject(surface);
  object.scale.setScalar(1 / 360);
  object.position.z = 0.068;
  return object;
}

function createArtwork({ painting, position, rotationY, roomKey, wide = false }) {
  const title = `${painting.title} - ${painting.artist}`;
  const width = wide ? 2.4 : 1.62;
  const height = wide ? 1.5 : 2.05;
  const group = new THREE.Group();
  group.position.copy(position);
  group.rotation.y = rotationY;

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.62, height + 0.62, 0.08),
    matBoardMaterial,
  );
  board.castShadow = true;
  board.receiveShadow = true;
  group.add(board);

  const frameDepth = 0.18;
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.86, 0.16, frameDepth),
    frameMaterial,
  );
  top.position.y = (height + 0.72) / 2;
  const bottom = top.clone();
  bottom.position.y = -top.position.y;
  const left = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, height + 0.86, frameDepth),
    frameMaterial,
  );
  left.position.x = -(width + 0.72) / 2;
  const right = left.clone();
  right.position.x = -left.position.x;
  [top, bottom, left, right].forEach((piece) => {
    piece.castShadow = true;
    group.add(piece);
  });

  if (painting.type === "youtube" && painting.videoId) {
    const backing = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({
        color: 0x080808,
        roughness: 0.5,
      }),
    );
    backing.position.z = 0.052;
    group.add(backing);
    const youtubeSurface = createYoutubeSurface(painting, width, height);
    youtubeSurfaces.push({ roomKey, object: youtubeSurface });
    group.add(youtubeSurface);
  } else {
    const photo = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      createPaintingMaterial(painting),
    );
    photo.position.z = 0.055;
    group.add(photo);
  }

  world.add(group);
  artworks.push({ title, position: group.position.clone() });
}

function createRoomArtworks(roomKey, offset) {
  const roomArtworks = galleryRooms[roomKey] ?? [];

  roomArtworks.forEach((entry) => {
    const painting = paintings[entry.painting];
    if (!painting) {
      console.warn(`Unknown painting key in painting.JSON: ${entry.painting}`);
      return;
    }

    createArtwork({
      painting,
      position: offsetPosition(offset, entry.x, entry.y, entry.z),
      rotationY: entry.rotationY ?? 0,
      roomKey,
      wide: Boolean(entry.wide),
    });
  });
}

function createBench(offset = new THREE.Vector3()) {
  const wood = new THREE.MeshStandardMaterial({
    color: 0x8c6a4c,
    roughness: 0.74,
  });
  makeBox(3.6, 0.18, 0.86, wood, offsetPosition(offset, 0, 0.58, 0.2));
  makeBox(0.16, 0.58, 0.16, wood, offsetPosition(offset, -1.55, 0.29, -0.12));
  makeBox(0.16, 0.58, 0.16, wood, offsetPosition(offset, 1.55, 0.29, -0.12));
  makeBox(0.16, 0.58, 0.16, wood, offsetPosition(offset, -1.55, 0.29, 0.52));
  makeBox(0.16, 0.58, 0.16, wood, offsetPosition(offset, 1.55, 0.29, 0.52));
}

function createRoomLights(offset = new THREE.Vector3()) {
  [
    [-5.4, 3.84, -7.2],
    [0, 3.84, -7.2],
    [5.4, 3.84, -7.2],
    [-5.4, 3.84, 7.2],
    [0, 3.84, 7.2],
    [5.4, 3.84, 7.2],
  ].forEach(([x, y, z]) => {
    const light = new THREE.PointLight(0xfff0d0, 1.1, 9, 1.8);
    light.position.copy(offsetPosition(offset, x, y, z));
    scene.add(light);

    const fixture = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, 0.18, 24),
      new THREE.MeshStandardMaterial({
        color: 0xf0dfb7,
        roughness: 0.3,
        metalness: 0.35,
        emissive: 0x33250c,
      }),
    );
    fixture.position.copy(offsetPosition(offset, x, y + 0.18, z));
    fixture.rotation.x = Math.PI;
    world.add(fixture);
  });
}

function createLighting() {
  scene.add(new THREE.HemisphereLight(0xf8f3e7, 0x26302d, 1.18));

  const key = new THREE.DirectionalLight(0xfff1d6, 1.3);
  key.position.set(-4.5, 8, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 50;
  key.shadow.camera.left = -12;
  key.shadow.camera.right = 42;
  key.shadow.camera.top = 14;
  key.shadow.camera.bottom = -14;
  scene.add(key);

  createRoomLights(rooms.galleryA.center);
  createRoomLights(rooms.portalRoom.center);
}

function createPortalTexture() {
  const size = 512;
  const portalCanvas = document.createElement("canvas");
  portalCanvas.width = size;
  portalCanvas.height = size;
  const ctx = portalCanvas.getContext("2d");

  const gradient = ctx.createRadialGradient(256, 256, 34, 256, 256, 252);
  gradient.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  gradient.addColorStop(0.32, "rgba(114, 222, 209, 0.72)");
  gradient.addColorStop(0.68, "rgba(69, 106, 194, 0.54)");
  gradient.addColorStop(1, "rgba(10, 13, 28, 0.02)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
  ctx.lineWidth = 5;
  for (let i = 0; i < 7; i += 1) {
    ctx.beginPath();
    ctx.ellipse(256, 256, 84 + i * 22, 172 - i * 8, i * 0.35, 0, Math.PI * 2);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(portalCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.center.set(0.5, 0.5);
  return texture;
}

function createPortal({
  title,
  room,
  position,
  rotationY,
  targetRoom,
  targetPosition,
  targetYaw,
}) {
  const group = new THREE.Group();
  group.position.copy(position);
  group.rotation.y = rotationY;

  const texture = createPortalTexture();
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    color: 0xaef8ed,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  portalMaterials.push(material);

  const surface = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 3.1), material);
  surface.position.z = 0.025;
  group.add(surface);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.055, 18, 96),
    new THREE.MeshStandardMaterial({
      color: 0x78e8db,
      emissive: 0x247a75,
      roughness: 0.26,
      metalness: 0.38,
    }),
  );
  ring.scale.y = 1.34;
  ring.castShadow = true;
  group.add(ring);

  const glow = new THREE.PointLight(0x75f2e8, 1.6, 7, 2);
  glow.position.set(0, 0.15, 0.42);
  group.add(glow);

  world.add(group);
  portals.push({
    title,
    room,
    group,
    targetRoom,
    targetPosition,
    targetYaw,
    cooldown: 0,
  });
}

function addGalleryA() {
  const offset = rooms.galleryA.center;
  createRoom(offset);
  createBench(offset);
  createRoomArtworks("galleryA", offset);
}

function addPortalRoom() {
  const offset = rooms.portalRoom.center;
  createRoom(offset);
  createBench(offset);
  createRoomArtworks("portalRoom", offset);
}

function addPortals() {
  createPortal({
    title: "Portal to the second room",
    room: rooms.galleryA,
    position: offsetPosition(rooms.galleryA.center, 8.72, 1.82, -6.6),
    rotationY: -Math.PI / 2,
    targetRoom: rooms.portalRoom,
    targetPosition: offsetPosition(rooms.portalRoom.center, -6.5, 1.62, 6.4),
    targetYaw: -Math.PI / 2,
  });
  createPortal({
    title: "Return portal",
    room: rooms.portalRoom,
    position: offsetPosition(rooms.portalRoom.center, -8.72, 1.82, 6.4),
    rotationY: Math.PI / 2,
    targetRoom: rooms.galleryA,
    targetPosition: offsetPosition(rooms.galleryA.center, 6.5, 1.62, -6.6),
    targetYaw: Math.PI / 2,
  });
}

function addGallery() {
  addGalleryA();
  addPortalRoom();
  createLighting();
  addPortals();
}

function updateCameraRotation() {
  camera.rotation.order = "YXZ";
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
}

function updateMovement(delta) {
  const forward =
    Number(keys.has("ArrowUp") || keys.has("KeyW")) -
    Number(keys.has("ArrowDown") || keys.has("KeyS"));
  const right =
    Number(keys.has("ArrowRight") || keys.has("KeyD")) -
    Number(keys.has("ArrowLeft") || keys.has("KeyA"));
  const speed = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 5.4 : 3.2;

  const direction = new THREE.Vector3(right, 0, -forward);
  if (direction.lengthSq() > 0) {
    direction.normalize().applyAxisAngle(upAxis, yaw);
    velocity.x = direction.x * speed;
    velocity.z = direction.z * speed;
  } else {
    velocity.x = THREE.MathUtils.damp(velocity.x, 0, 9, delta);
    velocity.z = THREE.MathUtils.damp(velocity.z, 0, 9, delta);
  }

  camera.position.x += velocity.x * delta;
  camera.position.z += velocity.z * delta;
  camera.position.x = THREE.MathUtils.clamp(
    camera.position.x,
    currentRoom.center.x - currentRoom.limit.x,
    currentRoom.center.x + currentRoom.limit.x,
  );
  camera.position.z = THREE.MathUtils.clamp(
    camera.position.z,
    currentRoom.center.z - currentRoom.limit.z,
    currentRoom.center.z + currentRoom.limit.z,
  );

  const benchOffset = new THREE.Vector2(
    camera.position.x - currentRoom.benchCenter.x,
    camera.position.z - currentRoom.benchCenter.y,
  );
  const benchDistance = benchOffset.length();
  if (
    benchDistance > 0.001 &&
    benchDistance < 2.05 &&
    Math.abs(benchOffset.y) < 1.05
  ) {
    benchOffset.normalize();
    camera.position.x = currentRoom.benchCenter.x + benchOffset.x * 2.05;
    camera.position.z = currentRoom.benchCenter.y + benchOffset.y * 2.05;
  }
}

function updatePortals(delta) {
  const elapsed = clock.elapsedTime;

  portals.forEach((portal, index) => {
    portal.cooldown = Math.max(0, portal.cooldown - delta);
    portal.group.rotation.z = Math.sin(elapsed * 1.5 + index) * 0.035;
    portal.group.children[0].material.opacity =
      0.72 + Math.sin(elapsed * 3 + index) * 0.12;

    if (portal.room !== currentRoom || portal.cooldown > 0) return;

    const distance = camera.position.distanceTo(portal.group.position);
    if (distance < 1.25) {
      currentRoom = portal.targetRoom;
      camera.position.copy(portal.targetPosition);
      yaw = portal.targetYaw;
      pitch = 0;
      velocity.set(0, 0, 0);
      updateCameraRotation();
      if (roomLabel) roomLabel.textContent = currentRoom.label;
      portals.forEach((otherPortal) => {
        otherPortal.cooldown = 1.2;
      });
    }
  });

  portalMaterials.forEach((material, index) => {
    material.map.rotation = elapsed * 0.12 + index;
  });
}

function updateNearestArtwork() {
  if (!artLabel) return;
  let nearest = null;
  for (const artwork of artworks) {
    const distance = camera.position.distanceTo(artwork.position);
    if (!nearest || distance < nearest.distance) {
      nearest = { ...artwork, distance };
    }
  }

  const nearestPortal = portals
    .filter((portal) => portal.room === currentRoom)
    .map((portal) => ({
      title: portal.title,
      distance: camera.position.distanceTo(portal.group.position),
    }))
    .sort((a, b) => a.distance - b.distance)[0];

  if (nearestPortal && nearestPortal.distance < 3.2) {
    artLabel.textContent = `${nearestPortal.title} · 들어가면 이동`;
  } else if (nearest && nearest.distance < 4.2) {
    artLabel.textContent = `${nearest.title} · ${nearest.distance.toFixed(1)}m`;
  } else {
    artLabel.textContent = "가까운 작품 없음";
  }
}

function updateYoutubeSurfaceVisibility() {
  youtubeSurfaces.forEach(({ roomKey, object }) => {
    object.visible = roomKey === currentRoom.key;
  });
}

let animationId;
function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  updateMovement(delta);
  updatePortals(delta);
  updateNearestArtwork();
  updateYoutubeSurfaceVisibility();
  renderer.render(scene, camera);
  cssRenderer.render(scene, camera);
  animationId = requestAnimationFrame(animate);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  cssRenderer.setSize(window.innerWidth, window.innerHeight);
});

document.addEventListener("keydown", (event) => {
  keys.add(event.code);
  if (
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(
      event.code,
    )
  ) {
    event.preventDefault();
  }
});

document.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

document.addEventListener("pointerlockchange", () => {
  isLocked = document.pointerLockElement === canvas;
  syncStartPanel();
});

document.addEventListener("mousemove", (event) => {
  if (!isLocked && !isDragging) return;
  yaw -= event.movementX * 0.0022;
  pitch -= event.movementY * 0.0022;
  pitch = THREE.MathUtils.clamp(pitch, -Math.PI / 2.6, Math.PI / 2.6);
  updateCameraRotation();
});

document.addEventListener("mouseup", () => {
  isDragging = false;
});

canvas.addEventListener("click", () => {
  if (!hasStarted || !isLocked) beginExperience();
});
canvas.addEventListener("mousedown", () => {
  if (hasStarted && !isLocked) {
    isDragging = true;
  }
});

async function initialize() {
  await loadPaintingData();
  addGallery();
  updateCameraRotation();
  animate();
}

initialize().catch((error) => {
  console.error(error);
  if (artLabel) artLabel.textContent = "Could not load painting.JSON";
});

return () => {
  if (animationId) cancelAnimationFrame(animationId);
  renderer.dispose();
  scene.clear();
  try {
    appContainer.removeChild(cssRenderer.domElement);
  } catch(e) {}
  isInitialized = false;
};
}
