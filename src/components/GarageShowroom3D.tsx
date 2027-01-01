import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TRUCK_CATALOG } from '../game/catalog';
import { getTargetRideHeightOffset } from '../game/physics';
import { buildTruckRig, type BuiltTruckRig } from '../game/truckBuilder';
import { createRawConcreteNormalMap } from '../game/proceduralPBR';
import type {
  LiveryId,
  SoundSystemSettings,
  SoundSystemSpec,
  SuspensionSettings,
  TruckAccessories,
  TruckSpec,
} from '../game/types';

export interface GarageShowroom3DHandle {
  exportActiveGlb: (filenameBase?: string) => Promise<void>;
  stepInterior: (forward: number, strafe: number) => void;
}

interface GarageShowroom3DProps {
  selectedTruck: TruckSpec;
  paintHex: string;
  livery: LiveryId;
  accessories: TruckAccessories;
  suspension?: SuspensionSettings;
  soundSystem?: SoundSystemSpec | null;
  soundSettings?: SoundSystemSettings;
  viewMode?: 'exterior' | 'interior';
  bassPulseProvider?: () => number;
  /** Optional click callback for clicking background gallery trucks (future/raycast) */
  onSelectBgTruck?: (truckId: string) => void;
}

function createShowroomSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle metallic frame stripe
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 72px system-ui, -apple-system, sans-serif';
  ctx.fillText('YOLKAPTAN', canvas.width / 2, 74);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('TIR & OTOBÜS GALERİSİ • MODİFİYE', canvas.width / 2, 136);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorTileTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#222831';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle speckled epoxy concrete variation
  for (let i = 0; i < 3200; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(px, py, 3, 3);
  }

  // Polished tile grout lines
  ctx.strokeStyle = 'rgba(148,163,184,0.16)';
  ctx.lineWidth = 3;
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 7);
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function detectSoftwareGl(): boolean {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

interface ShowroomInternals {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  turntableGroup: THREE.Group;
  activeRig: BuiltTruckRig | null;
  activeTruckId: string;
  activeSoundId: string | null;
  bgTrucks: THREE.Group[];
  requestRender: () => void;
  setViewMode: (mode: 'exterior' | 'interior') => void;
  stepInterior: (forward: number, strafe: number) => void;
  setTruckVisuals: (
    spec: TruckSpec,
    paintHex: string,
    livery: LiveryId,
    accessories: TruckAccessories,
    suspension?: SuspensionSettings,
    soundSystem?: SoundSystemSpec | null
  ) => void;
}

export const GarageShowroom3D = forwardRef<GarageShowroom3DHandle, GarageShowroom3DProps>(
  function GarageShowroom3D(
    {
      selectedTruck,
      paintHex,
      livery,
      accessories,
      suspension,
      soundSystem,
      soundSettings,
      viewMode = 'exterior',
      bassPulseProvider,
      onSelectBgTruck,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const internalsRef = useRef<ShowroomInternals | null>(null);
    const onSelectBgTruckRef = useRef(onSelectBgTruck);
    onSelectBgTruckRef.current = onSelectBgTruck;
    const bassProviderRef = useRef(bassPulseProvider);
    bassProviderRef.current = bassPulseProvider;
    const soundSettingsRef = useRef(soundSettings);
    soundSettingsRef.current = soundSettings;

    useImperativeHandle(ref, () => ({
      exportActiveGlb: async (filenameBase?: string) => {
        const rig = internalsRef.current?.activeRig;
        if (!rig) return;
        const exporter = new GLTFExporter();
        const safeName = (filenameBase || internalsRef.current?.activeTruckId || 'yolkaptan-arac')
          .toLowerCase()
          .replace(/[^a-z0-9-_]+/g, '-');
        const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
          exporter.parse(
            rig.root,
            (result) => {
              if (result instanceof ArrayBuffer) resolve(result);
              else reject(new Error('GLB export returned JSON instead of binary buffer'));
            },
            (err) => reject(err),
            { binary: true, onlyVisible: true }
          );
        });
        const blob = new Blob([buffer], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${safeName}.glb`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      },
      stepInterior: (forward: number, strafe: number) => {
        internalsRef.current?.stepInterior(forward, strafe);
      },
    }));

  // Store latest initial props in refs for first mount
  const initPropsRef = useRef({
    selectedTruck,
    paintHex,
    livery,
    accessories,
    suspension,
    soundSystem,
    viewMode,
  });
  initPropsRef.current = {
    selectedTruck,
    paintHex,
    livery,
    accessories,
    suspension,
    soundSystem,
    viewMode,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const isMobile =
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      (window.matchMedia?.('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) <= 900);
    const cores = navigator.hardwareConcurrency || 4;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
    const isLowEnd = isSoftwareGl || (isMobile && (cores <= 2 || mem <= 2));
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isLowEnd,
      powerPreference: isMobile ? 'default' : 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const dprCap = isLowEnd ? 1.25 : isMobile ? 1.85 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    const enableShadows = !isSoftwareGl && !isMobile && !isLowEnd;
    renderer.shadowMap.enabled = enableShadows;
    renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const maxAniso = Math.min(isLowEnd ? 2 : 8, renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x131922);
    scene.fog = new THREE.FogExp2(0x131922, 0.016);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.08, 120);

    // Balanced warm/cool studio dealership lighting rig
    const hemi = new THREE.HemisphereLight(0xcbe2ff, 0x262930, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.3);
    keyLight.position.set(10, 14, 11);
    keyLight.castShadow = enableShadows;
    if (enableShadows) {
      const sSz = 1024;
      keyLight.shadow.mapSize.set(sSz, sSz);
      keyLight.shadow.camera.left = -12;
      keyLight.shadow.camera.right = 12;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 36;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7cc4ff, 1.35);
    rimLight.position.set(-12, 8, -10);
    scene.add(rimLight);

    const frontFill = new THREE.DirectionalLight(0xfff8ed, 0.75);
    frontFill.position.set(-5, 4, 14);
    scene.add(frontFill);

    // Showroom Hall Architecture
    const floorTex = createFloorTileTexture(maxAniso);
    const floorNormal = createRawConcreteNormalMap(maxAniso);
    floorNormal.repeat.set(8, 7);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      normalMap: floorNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.34,
      metalness: 0.22,
      envMapIntensity: 1.15,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x252d3a,
      roughness: 0.85,
      metalness: 0.08,
    });
    const lowerWallMat = new THREE.MeshStandardMaterial({
      color: 0x1a202a,
      roughness: 0.82,
      metalness: 0.12,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.36,
      metalness: 0.72,
    });
    const amberLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const whiteLedMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const redToolMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.28 });
    const drumBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.4 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x14181e, roughness: 0.92 });
    const rollerDoorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.48 });

    // Main Showroom Floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 38), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = enableShadows;
    scene.add(floor);

    // Amber safety ring painted around turntable perimeter (sized for 14m luxury buses too)
    const safetyRing = new THREE.Mesh(
      new THREE.RingGeometry(7.25, 7.52, 64),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
    );
    safetyRing.rotation.x = -Math.PI / 2;
    safetyRing.position.y = 0.02;
    scene.add(safetyRing);

    // Central raised rotating turntable platform
    const turntableGroup = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(7.0, 7.2, 0.22, isMobile ? 36 : 64),
      new THREE.MeshStandardMaterial({ color: 0x2c3442, roughness: 0.36, metalness: 0.32 })
    );
    deck.position.y = 0.11;
    deck.receiveShadow = enableShadows;
    turntableGroup.add(deck);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(7.05, 0.06, 8, isMobile ? 36 : 64),
      new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.4 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.18;
    turntableGroup.add(rim);

    // Soft contact shadow directly underneath the turntable vehicle
    const contactShadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 13.8),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.23;
    turntableGroup.add(contactShadow);
    scene.add(turntableGroup);

    // Rear showroom wall + side walls
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(44, 11.5, 0.6), wallMat);
    backWall.position.set(0, 5.75, -13.5);
    scene.add(backWall);

    const backWainscot = new THREE.Mesh(new THREE.BoxGeometry(44, 2.2, 0.66), lowerWallMat);
    backWainscot.position.set(0, 1.1, -13.45);
    scene.add(backWainscot);

    const accentStripe = new THREE.Mesh(new THREE.BoxGeometry(44, 0.18, 0.72), amberLedMat);
    accentStripe.position.set(0, 2.25, -13.42);
    scene.add(accentStripe);

    [-21.5, 21.5].forEach((wx) => {
      const sWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 11.5, 34), wallMat);
      sWall.position.set(wx, 5.75, 2.5);
      scene.add(sWall);
    });

    // Steel truss columns along rear & side walls
    [-16, -8, 0, 8, 16].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 11.5, 0.55), steelMat);
      col.position.set(cx, 5.75, -13.05);
      scene.add(col);
    });

    // Industrial roller bay doors on back wall flanking center sign
    [-12, 12].forEach((dx) => {
      const door = new THREE.Mesh(new THREE.BoxGeometry(6.4, 5.4, 0.25), rollerDoorMat);
      door.position.set(dx, 2.7, -13.15);
      scene.add(door);
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.3, 0.4), amberLedMat);
      frameTop.position.set(dx, 5.5, -13.1);
      scene.add(frameTop);
    });

    // Backlit YOLKAPTAN Gallery Sign centered on rear wall
    const signTex = createShowroomSignTexture();
    const signPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(11.6, 2.15),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signPanel.position.set(0, 7.6, -13.08);
    scene.add(signPanel);

    // Overhead steel roof trusses & linear LED light fixtures
    [-9, -3, 3, 9].forEach((tz) => {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(43, 0.35, 0.35), steelMat);
      truss.position.set(0, 10.6, tz);
      scene.add(truss);
      [-8, 0, 8].forEach((lx) => {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 0.45), whiteLedMat);
        lamp.position.set(lx, 10.35, tz);
        scene.add(lamp);
      });
    });

    // Workshop props: red rolling tool cabinet, stacked spare tires, blue oil drums
    const toolChest = new THREE.Mesh(
      isMobile ? new THREE.BoxGeometry(2.2, 1.45, 0.9) : new RoundedBoxGeometry(2.2, 1.45, 0.9, 2, 0.05),
      redToolMat
    );
    toolChest.position.set(-6.5, 0.72, -12.2);
    scene.add(toolChest);
    const toolTop = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.1, 0.96), steelMat);
    toolTop.position.set(-6.5, 1.48, -12.2);
    scene.add(toolTop);

    [0, 1, 2].forEach((ti) => {
      const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.32, 18), tireMat);
      spare.position.set(6.4, 0.16 + ti * 0.33, -12.1);
      scene.add(spare);
    });
    [0, 1].forEach((di) => {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 14), drumBlueMat);
      drum.position.set(7.8 + di * 0.78, 0.46, -12.0);
      scene.add(drum);
    });

    // Background showroom display bays with real 3D parked dealership trucks (lightweight & no interior)
    const bgTrucks: THREE.Group[] = [];
    const bgRigs: BuiltTruckRig[] = [];
    const allBgConfigs = [
      { spec: TRUCK_CATALOG[1], x: -12.2, z: -6.8, rot: 0.48 },
      { spec: TRUCK_CATALOG[3], x: 12.2, z: -6.8, rot: -0.48 },
      { spec: TRUCK_CATALOG[6] ?? TRUCK_CATALOG[2], x: -13.6, z: 2.8, rot: 1.05 },
      { spec: TRUCK_CATALOG[7] ?? TRUCK_CATALOG[4], x: 13.6, z: 2.8, rot: -1.05 },
    ];
    const bgConfigs = isMobile ? allBgConfigs.slice(0, 2) : allBgConfigs;
    for (const cfg of bgConfigs) {
      if (!cfg.spec) continue;
      const rig = buildTruckRig(cfg.spec, cfg.spec.defaultColor, {
        lightweight: true,
        skipInterior: true,
      });
      rig.applyDirt(0, cfg.spec.defaultColor, 'solid');
      rig.root.position.set(cfg.x, 0, cfg.z);
      rig.root.rotation.y = cfg.rot;
      rig.root.userData.truckId = cfg.spec.id;
      for (const m of rig.headlightMeshes) m.emissiveIntensity = 0.85;
      scene.add(rig.root);
      bgTrucks.push(rig.root);
      bgRigs.push(rig);
    }

    // Orbit + Interior Walk-In camera state
    let yaw = 0.56;
    let targetYaw = 0.56;
    let pitch = 0.20;
    let targetPitch = 0.20;
    let distance = 13.8;
    let targetDistance = 13.8;
    const lookTarget = new THREE.Vector3(-0.35, 1.55, 0);

    let currentViewMode: 'exterior' | 'interior' = initPropsRef.current.viewMode;
    let intYaw = Math.PI; // Facing toward rear wall (-Z) where subwoofers sit
    let targetIntYaw = Math.PI;
    let intPitch = -0.06;
    let targetIntPitch = -0.06;
    const intPos = new THREE.Vector3(0, 2.5, 1.2);
    const targetIntPos = new THREE.Vector3(0, 2.5, 1.2);
    const _intForward = new THREE.Vector3();
    const _intRight = new THREE.Vector3();
    const _intLook = new THREE.Vector3();

    const resetInteriorPose = () => {
      const st = internalsRef.current;
      const rig = st?.activeRig;
      if (!rig) return;
      const stand = rig.interiorStandLocalPos ?? new THREE.Vector3(0, 2.4, 1.2);
      const focus = rig.interiorFocusLocalPos ?? new THREE.Vector3(0, 2.1, -0.5);
      // Root sits at y = 0.22 inside turntable
      const worldStandX = stand.x;
      const worldStandY = stand.y + 0.22;
      const worldStandZ = stand.z;
      targetIntPos.set(worldStandX, worldStandY, worldStandZ);
      intPos.copy(targetIntPos);
      const dx = focus.x - stand.x;
      const dy = focus.y - stand.y;
      const dz = focus.z - stand.z;
      targetIntYaw = Math.atan2(dx, dz);
      intYaw = targetIntYaw;
      targetIntPitch = Math.atan2(dy, Math.max(0.1, Math.hypot(dx, dz)));
      intPitch = targetIntPitch;
    };

    const setViewMode = (mode: 'exterior' | 'interior') => {
      if (currentViewMode === mode) return;
      currentViewMode = mode;
      const targetFov = mode === 'interior' ? 64 : 42;
      if (camera.fov !== targetFov) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
      if (mode === 'interior') {
        resetInteriorPose();
      }
      internalsRef.current?.requestRender();
    };

    const stepInterior = (forward: number, strafe: number) => {
      if (currentViewMode !== 'interior') return;
      const st = internalsRef.current;
      const rig = st?.activeRig;
      const isBus = initPropsRef.current.selectedTruck.vehicleType === 'bus';
      _intForward.set(Math.sin(targetIntYaw), 0, Math.cos(targetIntYaw)).normalize();
      _intRight.set(Math.cos(targetIntYaw), 0, -Math.sin(targetIntYaw)).normalize();
      targetIntPos.addScaledVector(_intForward, forward * 0.42);
      targetIntPos.addScaledVector(_intRight, strafe * 0.36);

      // Keep walk bounds safely inside truck cab or bus passenger cabin!
      const stand = rig?.interiorStandLocalPos ?? new THREE.Vector3(0, 2.4, 1.2);
      const maxZSpan = isBus ? 4.4 : 1.15;
      const maxXSpan = isBus ? 0.65 : 0.72;
      targetIntPos.x = Math.max(-maxXSpan, Math.min(maxXSpan, targetIntPos.x));
      targetIntPos.z = Math.max(stand.z - maxZSpan, Math.min(stand.z + (isBus ? 2.2 : 0.55), targetIntPos.z));
      internalsRef.current?.requestRender();
    };

    const updateCamera = () => {
      if (currentViewMode === 'interior') {
        const clampedP = Math.max(-1.05, Math.min(1.05, intPitch));
        camera.position.copy(intPos);
        _intLook.set(
          intPos.x + Math.sin(intYaw) * Math.cos(clampedP) * 2.0,
          intPos.y + Math.sin(clampedP) * 2.0,
          intPos.z + Math.cos(intYaw) * Math.cos(clampedP) * 2.0
        );
        camera.lookAt(_intLook);
        return;
      }
      const clampedPitch = Math.max(0.08, Math.min(0.68, pitch));
      const clampedDist = Math.max(7.0, Math.min(22.0, distance));
      camera.position.set(
        lookTarget.x + Math.sin(yaw) * Math.cos(clampedPitch) * clampedDist,
        lookTarget.y + Math.sin(clampedPitch) * clampedDist,
        lookTarget.z + Math.cos(yaw) * Math.cos(clampedPitch) * clampedDist
      );
      camera.lookAt(lookTarget);
    };
    updateCamera();

    // Coalesced on-demand + active audio-pulse renderer
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let animating = false;
    const startMs = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        if (isSoftwareGl) {
          yaw = targetYaw;
          pitch = targetPitch;
          distance = targetDistance;
          intYaw = targetIntYaw;
          intPitch = targetIntPitch;
          intPos.copy(targetIntPos);
          animating = false;
        } else {
          const k = 0.16;
          if (currentViewMode === 'interior') {
            intYaw += (targetIntYaw - intYaw) * k;
            intPitch += (targetIntPitch - intPitch) * k;
            intPos.lerp(targetIntPos, k);
            animating =
              Math.abs(targetIntYaw - intYaw) > 0.002 ||
              Math.abs(targetIntPitch - intPitch) > 0.002 ||
              intPos.distanceToSquared(targetIntPos) > 0.0004;
          } else {
            yaw += (targetYaw - yaw) * k;
            pitch += (targetPitch - pitch) * k;
            distance += (targetDistance - distance) * k;
            animating =
              Math.abs(targetYaw - yaw) > 0.002 ||
              Math.abs(targetPitch - pitch) > 0.002 ||
              Math.abs(targetDistance - distance) > 0.01;
          }
        }

        // Live 3D sound system excursion + RGB LED pulse when sound system is mounted
        const st = internalsRef.current;
        if (st?.activeRig && st.activeSoundId) {
          const tSec = (performance.now() - startMs) * 0.001;
          const liveBass = bassProviderRef.current ? bassProviderRef.current() : 0;
          // Gentle showroom showcase groove when radio is idle so subwoofers visibly respond in interior view
          const previewPulse =
            liveBass > 0.02
              ? liveBass
              : Math.pow(Math.max(0, Math.sin(tSec * 4.2)), 4) * 0.52;
          st.activeRig.updateSoundSystemAudio?.(previewPulse, tSec, soundSettingsRef.current);
          if (!isSoftwareGl && (currentViewMode === 'interior' || liveBass > 0.02)) {
            animating = true;
          }
        }

        updateCamera();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || animating)) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const setTruckVisuals = (
      spec: TruckSpec,
      pHex: string,
      liv: LiveryId,
      acc: TruckAccessories,
      susp?: SuspensionSettings,
      sndSpec?: SoundSystemSpec | null
    ) => {
      const st = internalsRef.current;
      if (!st) return;
      const modelChanged = !st.activeRig || st.activeTruckId !== spec.id;
      if (modelChanged) {
        if (st.activeRig) {
          turntableGroup.remove(st.activeRig.root);
          st.activeRig.dispose();
        }
        // Always build interior for active showcase vehicle so "Içe Gir" works on mobile too!
        const rig = buildTruckRig(spec, pHex, {
          lightweight: isLowEnd,
          skipInterior: false,
        });
        rig.root.position.set(0, 0.22, 0);
        turntableGroup.add(rig.root);
        st.activeRig = rig;
        st.activeTruckId = spec.id;
        st.activeSoundId = null;
        targetDistance = spec.vehicleType === 'bus' ? 17.8 : 13.8;
        lookTarget.y = spec.vehicleType === 'bus' ? 1.85 : 1.55;
        if (currentViewMode === 'interior') {
          resetInteriorPose();
        }
      }
      const nextSoundId = sndSpec?.id ?? null;
      if (st.activeSoundId !== nextSoundId || modelChanged) {
        st.activeSoundId = nextSoundId;
        st.activeRig!.setSoundSystem?.(sndSpec ?? null);
      }
      st.activeRig!.applyLivery(liv, pHex);
      st.activeRig!.applyAccessories(acc);
      st.activeRig!.applySuspensionVisual(
        0,
        0,
        0,
        getTargetRideHeightOffset(susp?.height ?? 'normal')
      );
      st.activeRig!.applyDirt(0, pHex, liv);
      for (const m of st.activeRig!.headlightMeshes) m.emissiveIntensity = 1.6;
      st.activeRig!.beaconLightMat.emissiveIntensity =
        acc.roofBeacons || spec.cabStyle === 'heavy-construction' ? 2.8 : 0.2;
      requestRender();
    };

    internalsRef.current = {
      scene,
      camera,
      renderer,
      turntableGroup,
      activeRig: null,
      activeTruckId: '',
      activeSoundId: null,
      bgTrucks,
      requestRender,
      setViewMode,
      stepInterior,
      setTruckVisuals,
    };

    // Mount initial truck immediately
    setTruckVisuals(
      initPropsRef.current.selectedTruck,
      initPropsRef.current.paintHex,
      initPropsRef.current.livery,
      initPropsRef.current.accessories,
      initPropsRef.current.suspension,
      initPropsRef.current.soundSystem
    );

    // Drag/Touch orbit controls + Wheel zoom + Raycast click on background showroom trucks
    let dragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;
    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.style.touchAction = 'none';

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      moved = false;
      lastX = e.clientX;
      lastY = e.clientY;
      dom.style.cursor = 'grabbing';
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      lastX = e.clientX;
      lastY = e.clientY;
      if (currentViewMode === 'interior') {
        targetIntYaw -= dx * 0.007;
        targetIntPitch = Math.max(-1.05, Math.min(1.05, targetIntPitch - dy * 0.005));
      } else {
        targetYaw -= dx * 0.0075;
        targetPitch = Math.max(0.08, Math.min(0.68, targetPitch + dy * 0.0055));
      }
      requestRender();
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      dom.style.cursor = 'grab';
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (currentViewMode === 'exterior' && !moved && onSelectBgTruckRef.current) {
        const rect = dom.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        const ray = new THREE.Raycaster();
        ray.setFromCamera(ndc, camera);
        const hits = ray.intersectObjects(bgTrucks, true);
        if (hits.length > 0) {
          let obj: THREE.Object3D | null = hits[0].object;
          while (obj && !obj.userData.truckId) obj = obj.parent;
          if (obj && typeof obj.userData.truckId === 'string') {
            onSelectBgTruckRef.current(obj.userData.truckId);
          }
        }
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (currentViewMode === 'interior') {
        stepInterior(e.deltaY < 0 ? 1 : -1, 0);
      } else {
        targetDistance = Math.max(7.0, Math.min(22.0, targetDistance + e.deltaY * 0.008));
        requestRender();
      }
    };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      internalsRef.current?.activeRig?.dispose();
      bgRigs.forEach((rig) => rig.dispose());
      contactShadowTex.dispose();
      envRT.dispose();
      floorTex.dispose();
      signTex.dispose();
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
      internalsRef.current = null;
    };
  }, []);

  // Update turntable 3D vehicle live when selection, paint, livery, accessories, suspension, or sound system change
  useEffect(() => {
    internalsRef.current?.setTruckVisuals(
      selectedTruck,
      paintHex,
      livery,
      accessories,
      suspension,
      soundSystem
    );
  }, [selectedTruck, paintHex, livery, accessories, suspension, soundSystem]);

  useEffect(() => {
    internalsRef.current?.setViewMode(viewMode);
  }, [viewMode]);

  return <div ref={mountRef} className="absolute inset-0 w-full h-full" />;
  }
);
