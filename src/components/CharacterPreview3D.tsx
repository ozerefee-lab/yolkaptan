import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildDriverCharacterMesh, type BuiltDriverRig } from '../game/character';
import type { DriverAppearance } from '../game/types';

interface CharacterPreview3DProps {
  appearance: DriverAppearance;
  walking: boolean;
}

export function CharacterPreview3D({ appearance, walking }: CharacterPreview3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<BuiltDriverRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const walkingRef = useRef(walking);
  walkingRef.current = walking;
  const yawRef = useRef(0.32);
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const isMobile =
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      (window.matchMedia?.('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) <= 900);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      alpha: true,
      powerPreference: isMobile ? 'default' : 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(host.clientWidth || 320, host.clientHeight || 420);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      34,
      (host.clientWidth || 320) / Math.max(1, host.clientHeight || 420),
      0.1,
      30
    );
    camera.position.set(0, 1.38, 3.85);
    camera.lookAt(0, 0.96, 0);

    // Studio lighting so colors, sunglasses, vest stripes, and jacket details pop crisply
    scene.add(new THREE.HemisphereLight(0xf1f5f9, 0x1e293b, 1.05));
    const key = new THREE.DirectionalLight(0xfff1d6, 1.65);
    key.position.set(3.2, 4.5, 4.0);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rim.position.set(-3.4, 2.6, -2.5);
    scene.add(rim);

    // Showroom turntable platform
    const platformGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.14, 36);
    const platformMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.4,
      metalness: 0.55,
    });
    const platform = new THREE.Mesh(platformGeo, platformMat);
    platform.position.y = -0.07;
    scene.add(platform);

    const ringGeo = new THREE.TorusGeometry(0.96, 0.022, 8, 48);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.01;
    scene.add(ring);

    const onResize = () => {
      const w = host.clientWidth || 320;
      const h = host.clientHeight || 420;
      renderer.setSize(w, h);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(host);

    let rafId = 0;
    let lastMs = performance.now();
    let lastRenderMs = 0;
    let walkPhase = 0;
    let idlePhase = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (isMobile && now - lastRenderMs < 32) {
        return;
      }
      lastRenderMs = now;
      const dt = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;
      idlePhase += dt;

      if (!dragRef.current.active) {
        yawRef.current += dt * 0.28;
      }

      const rig = rigRef.current;
      if (rig) {
        rig.root.rotation.y = yawRef.current;
        if (walkingRef.current) {
          walkPhase += dt * 7.8;
          const swing = Math.sin(walkPhase) * 0.55;
          rig.leftLeg.rotation.x = swing;
          rig.rightLeg.rotation.x = -swing;
          rig.leftArm.rotation.x = -swing * 0.85;
          rig.rightArm.rotation.x = swing * 0.85;
          rig.root.position.y = Math.abs(Math.sin(walkPhase)) * 0.05;
        } else {
          rig.leftLeg.rotation.x = 0;
          rig.rightLeg.rotation.x = 0;
          rig.leftArm.rotation.x = Math.sin(idlePhase * 1.4) * 0.04;
          rig.rightArm.rotation.x = -Math.sin(idlePhase * 1.4) * 0.04;
          rig.root.position.y = Math.sin(idlePhase * 1.9) * 0.014;
        }
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        rigRef.current.dispose();
        rigRef.current = null;
      }
      platformGeo.dispose();
      platformMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Swap character mesh cleanly whenever appearance changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current.dispose();
    }
    const nextRig = buildDriverCharacterMesh(appearance);
    nextRig.root.rotation.y = yawRef.current;
    rigRef.current = nextRig;
    scene.add(nextRig.root);
  }, [appearance]);

  return (
    <div
      ref={hostRef}
      className="w-full h-full cursor-grab active:cursor-grabbing touch-none select-none"
      onPointerDown={(e) => {
        dragRef.current = { active: true, lastX: e.clientX };
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.lastX;
        dragRef.current.lastX = e.clientX;
        yawRef.current += dx * 0.013;
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerCancel={() => {
        dragRef.current.active = false;
      }}
    />
  );
}
