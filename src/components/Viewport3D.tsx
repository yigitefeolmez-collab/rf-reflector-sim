import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { Lock, Move3d, Pause, Play, RotateCcw } from 'lucide-react';
import { DIELECTRICS, MATERIALS, WALL_MATERIALS } from '../physics/materials';
import {
  buildPrintableSurfaceGeometry,
  getIncomingWaveVectors,
} from '../physics/surfaceGeometry';
import { SimulationConfig, SimulationResult } from '../types/simulation';

export interface Viewport3DHandle {
  exportSTL: () => void;
  resetCamera: () => void;
}

interface Viewport3DProps {
  config: SimulationConfig;
  result: SimulationResult;
}

const DEG2RAD = Math.PI / 180;

function turboColor(t: number): [number, number, number, number] {
  const c = Math.max(0, Math.min(1, t));
  const stops: [number, [number, number, number]][] = [
    [0.0, [15, 23, 55]],
    [0.25, [59, 36, 130]],
    [0.45, [155, 34, 98]],
    [0.65, [225, 92, 42]],
    [0.82, [245, 195, 58]],
    [1.0, [56, 239, 225]],
  ];

  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (c >= t0 && c <= t1) {
      const f = (c - t0) / (t1 - t0);
      return [
        Math.round(c0[0] + f * (c1[0] - c0[0])),
        Math.round(c0[1] + f * (c1[1] - c0[1])),
        Math.round(c0[2] + f * (c1[2] - c0[2])),
        205,
      ];
    }
  }
  return [56, 239, 225, 205];
}

function phaseToColor(phaseRad: number): THREE.Color {
  const norm = (((phaseRad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI);
  const color = new THREE.Color();
  color.setHSL(0.52 + norm * 0.42, 0.85, 0.58);
  return color;
}

export const Viewport3D = React.forwardRef<Viewport3DHandle, Viewport3DProps>(
  ({ config, result }, ref) => {
    const [isInteractive, setIsInteractive] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const isPausedRef = useRef(isPaused);
    isPausedRef.current = isPaused;

    const containerRef = useRef<HTMLDivElement | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const dynamicGroupRef = useRef<THREE.Group | null>(null);
    const wavefrontGroupRef = useRef<THREE.Group | null>(null);
    const exportGroupRef = useRef<THREE.Group | null>(null);
    const gridHelperRef = useRef<THREE.GridHelper | null>(null);
    const chestRingRef = useRef<THREE.Mesh | null>(null);
    const lastModeRef = useRef(config.mode);

    const applyDefaultCamera = (mode: SimulationConfig['mode'], rubbleDepthM = 1.6) => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      if (mode === 'desktop') {
        camera.position.set(0.45, 0.42, 0.55);
        controls.target.set(0, 0.14, 0.14);
      } else if (mode === 'rubble') {
        camera.position.set(3.2, rubbleDepthM + 2.4, 3.6);
        controls.target.set(0, rubbleDepthM * 0.55, 0);
      } else {
        camera.position.set(2.8, 2.5, 3.6);
        controls.target.set(0.4, 0.8, 1.1);
      }
      controls.update();
    };

    useImperativeHandle(ref, () => ({
      exportSTL: () => {
        const grp = exportGroupRef.current;
        if (!grp) return;
        const exporter = new STLExporter();
        const exportRoot = new THREE.Group();
        grp.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh && mesh.userData.printableMetal) {
            const clone = new THREE.Mesh(mesh.geometry.clone());
            clone.position.copy(mesh.position);
            clone.rotation.copy(mesh.rotation);
            clone.scale.copy(mesh.scale);
            exportRoot.add(clone);
          }
        });
        const binary = exporter.parse(exportRoot, { binary: true }) as DataView;
        const blob = new Blob([binary.buffer as ArrayBuffer], { type: 'model/stl' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `rf-surface-${config.surfaceType}-${config.frequencyMHz}MHz.stl`;
        a.click();
        URL.revokeObjectURL(url);
        exportRoot.traverse((c) => {
          const m = c as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
        });
      },
      resetCamera: () => applyDefaultCamera(config.mode, config.rubbleDepthM),
    }));

    // Sync OrbitControls lock state & Escape key release
    useEffect(() => {
      if (controlsRef.current) {
        controlsRef.current.enabled = isInteractive;
      }
      if (!isInteractive) return;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setIsInteractive(false);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [isInteractive]);

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#090d15');
      scene.fog = new THREE.FogExp2('#090d15', 0.035);
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(
        45,
        container.clientWidth / Math.max(1, container.clientHeight),
        0.02,
        80,
      );
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      container.appendChild(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enabled = false;
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.minDistance = 0.15;
      controls.maxDistance = 18;
      controls.maxPolarAngle = Math.PI * 0.495;
      controlsRef.current = controls;

      const hemi = new THREE.HemisphereLight('#b8d4ff', '#161b26', 0.88);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight('#ffffff', 1.65);
      keyLight.position.set(2.5, 5.5, 3.2);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#38bdf8', 0.72);
      rimLight.position.set(-3, 2.5, -2);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight('#f59e0b', 0.35);
      fillLight.position.set(2, 1.5, -2.5);
      scene.add(fillLight);

      const dynamicGroup = new THREE.Group();
      scene.add(dynamicGroup);
      dynamicGroupRef.current = dynamicGroup;

      const wavefrontGroup = new THREE.Group();
      scene.add(wavefrontGroup);
      wavefrontGroupRef.current = wavefrontGroup;

      applyDefaultCamera(config.mode, config.rubbleDepthM);

      const resizeObserver = new ResizeObserver(() => {
        if (!container) return;
        const w = container.clientWidth;
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      resizeObserver.observe(container);

      let frameId = 0;
      let animTime = 0;
      let lastTs = performance.now();

      const animate = (now: number) => {
        frameId = requestAnimationFrame(animate);
        const dt = Math.min(0.1, (now - lastTs) / 1000);
        lastTs = now;

        if (!isPausedRef.current) {
          animTime += dt;

          const wf = wavefrontGroupRef.current;
          if (wf && wf.visible) {
            wf.children.forEach((child, idx) => {
              const travel = child.userData.travelDist as number;
              const speed = child.userData.speed as number;
              const dir = child.userData.kIn as THREE.Vector3;
              const origin = child.userData.startCenter as THREE.Vector3;
              const phase = (animTime * speed + idx / wf.children.length) % 1;
              child.position.copy(origin).addScaledVector(dir, phase * travel);
              const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
              mat.opacity = Math.sin(phase * Math.PI) * 0.13;
            });
          }

          if (chestRingRef.current) {
            const pulse = 1 + 0.14 * Math.sin(animTime * 2.2);
            chestRingRef.current.scale.set(pulse, pulse, 1);
          }
        }

        if (controls.enabled) {
          controls.update();
        }
        renderer.render(scene, camera);
      };
      frameId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(frameId);
        resizeObserver.disconnect();
        controls.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      if (lastModeRef.current !== config.mode) {
        lastModeRef.current = config.mode;
        applyDefaultCamera(config.mode, config.rubbleDepthM);
      }
    }, [config.mode, config.rubbleDepthM]);

    useEffect(() => {
      const scene = sceneRef.current;
      const dynamicGroup = dynamicGroupRef.current;
      const wavefrontGroup = wavefrontGroupRef.current;
      if (!scene || !dynamicGroup || !wavefrontGroup) return;

      chestRingRef.current = null;

      const disposeObject = (obj: THREE.Object3D) => {
        obj.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => {
              if ('map' in m && m.map) (m.map as THREE.Texture).dispose();
              m.dispose();
            });
          } else if (mat) {
            if ('map' in mat && mat.map) (mat.map as THREE.Texture).dispose();
            mat.dispose();
          }
        });
      };

      while (dynamicGroup.children.length > 0) {
        const c = dynamicGroup.children[0];
        dynamicGroup.remove(c);
        disposeObject(c);
      }
      while (wavefrontGroup.children.length > 0) {
        const c = wavefrontGroup.children[0];
        wavefrontGroup.remove(c);
        disposeObject(c);
      }

      if (gridHelperRef.current) {
        scene.remove(gridHelperRef.current);
        gridHelperRef.current.geometry.dispose();
      }
      const isDesktop = config.mode === 'desktop';
      const isRubble = config.mode === 'rubble';
      const gridSize = isDesktop ? 1.2 : 8.0;
      const gridDivs = isDesktop ? 24 : 32;
      const grid = new THREE.GridHelper(gridSize, gridDivs, '#1e3a5f', '#131d2e');
      grid.position.y = 0;
      scene.add(grid);
      gridHelperRef.current = grid;

      const reflectorGroup = new THREE.Group();
      reflectorGroup.position.set(0, result.surfaceCenterY, 0);
      reflectorGroup.rotation.order = 'YXZ';
      reflectorGroup.rotation.y = config.yawDeg * DEG2RAD;
      reflectorGroup.rotation.x = ((isRubble ? 90 : 0) + config.pitchDeg) * DEG2RAD;
      dynamicGroup.add(reflectorGroup);
      exportGroupRef.current = reflectorGroup;

      const matSpec = MATERIALS[config.material];
      const reflGeom = buildPrintableSurfaceGeometry(config);
      const reflMat = new THREE.MeshStandardMaterial({
        color: matSpec.color,
        metalness: matSpec.metalness,
        roughness: matSpec.roughness,
        side: THREE.DoubleSide,
      });
      const reflMesh = new THREE.Mesh(reflGeom, reflMat);
      reflMesh.userData.printableMetal = true;
      reflectorGroup.add(reflMesh);

      if (config.surfaceType === 'fabry_perot') {
        const diel = DIELECTRICS[config.fpDielectric];
        const cavityM = Math.max(0.004, config.fpCavityMm * 1e-3);

        const spacerGeom = new THREE.BoxGeometry(config.width, config.height, cavityM);
        const spacerMat = new THREE.MeshStandardMaterial({
          color: diel.color,
          transparent: true,
          opacity: diel.opacity,
          roughness: 0.15,
          metalness: 0.05,
          depthWrite: false,
        });
        const spacerMesh = new THREE.Mesh(spacerGeom, spacerMat);
        spacerMesh.position.z = cavityM * 0.5;
        reflectorGroup.add(spacerMesh);

        const stripCount = 7;
        const fillRatio = Math.max(0.25, Math.min(0.85, config.fpFrontReflectivity * 0.85));
        const pitch = config.width / stripCount;
        const stripW = pitch * fillRatio;
        const stripThick = isDesktop ? 0.002 : 0.005;
        const gridMat = new THREE.MeshStandardMaterial({
          color: matSpec.color,
          metalness: matSpec.metalness,
          roughness: matSpec.roughness,
        });
        for (let i = 0; i < stripCount; i++) {
          const xPos = -config.width * 0.5 + (i + 0.5) * pitch;
          const stripGeom = new THREE.BoxGeometry(stripW, config.height, stripThick);
          const stripMesh = new THREE.Mesh(stripGeom, gridMat.clone());
          stripMesh.position.set(xPos, 0, cavityM + stripThick * 0.6);
          stripMesh.userData.printableMetal = true;
          reflectorGroup.add(stripMesh);
        }
      }

      if (isRubble) {
        const gantryGeom = new THREE.TorusGeometry(
          Math.max(config.width, config.height) * 0.58,
          0.015,
          8,
          32,
        );
        gantryGeom.rotateX(Math.PI / 2);
        const gantryMat = new THREE.MeshStandardMaterial({
          color: '#475569',
          metalness: 0.7,
          roughness: 0.35,
        });
        const gantry = new THREE.Mesh(gantryGeom, gantryMat);
        gantry.position.set(0, result.surfaceCenterY + 0.12, 0);
        dynamicGroup.add(gantry);
      } else {
        const standHeight = Math.max(0.02, result.surfaceCenterY - config.height * 0.45);
        const standGeom = new THREE.CylinderGeometry(
          isDesktop ? 0.008 : 0.025,
          isDesktop ? 0.035 : 0.14,
          standHeight,
          16,
        );
        const standMat = new THREE.MeshStandardMaterial({
          color: '#263040',
          metalness: 0.6,
          roughness: 0.45,
        });
        const standMesh = new THREE.Mesh(standGeom, standMat);
        standMesh.position.set(0, standHeight * 0.5, -0.015);
        dynamicGroup.add(standMesh);
      }

      if (config.surfaceType === 'metasurface' && config.showPhaseOverlay) {
        const patchW = (config.width / config.risCols) * 0.78;
        const patchH = (config.height / config.risRows) * 0.78;
        const patchThickness = isDesktop ? 0.002 : 0.006;
        const patchGeom = new THREE.BoxGeometry(patchW, patchH, patchThickness);

        result.facetsPreview.forEach((f) => {
          const pMat = new THREE.MeshStandardMaterial({
            color: phaseToColor(f.phaseShiftRad),
            emissive: phaseToColor(f.phaseShiftRad),
            emissiveIntensity: 0.3,
            metalness: 0.65,
            roughness: 0.25,
          });
          const patch = new THREE.Mesh(patchGeom.clone(), pMat);
          patch.position.set(f.pos.x, f.pos.y, f.pos.z);
          patch.rotation.order = 'YXZ';
          patch.rotation.y = config.yawDeg * DEG2RAD;
          patch.rotation.x = ((isRubble ? 90 : 0) + config.pitchDeg) * DEG2RAD;
          patch.translateZ(patchThickness * 0.8);
          dynamicGroup.add(patch);
        });
        patchGeom.dispose();
      }

      if (config.showHeatmap) {
        const { nx, nz, minX, maxX, minZ, maxZ, yPlane, valuesDbm } = result.heatmap;
        const canvas = document.createElement('canvas');
        canvas.width = nx;
        canvas.height = nz;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const img = ctx.createImageData(nx, nz);
          const minScale = isRubble ? result.heatmap.minDbm : config.ambientRsrpDbm - 16;
          const maxScale = isRubble
            ? Math.max(result.heatmap.minDbm + 12, result.heatmap.maxDbm)
            : config.ambientRsrpDbm + 18;

          for (let iz = 0; iz < nz; iz++) {
            for (let ix = 0; ix < nx; ix++) {
              const val = valuesDbm[iz * nx + ix];
              const norm = (val - minScale) / Math.max(1, maxScale - minScale);
              const [r, g, b, a] = turboColor(norm);
              const pxIdx = (iz * nx + ix) * 4;
              img.data[pxIdx] = r;
              img.data[pxIdx + 1] = g;
              img.data[pxIdx + 2] = b;
              img.data[pxIdx + 3] = a;
            }
          }
          ctx.putImageData(img, 0, 0);

          const tex = new THREE.CanvasTexture(canvas);
          tex.magFilter = THREE.LinearFilter;
          tex.minFilter = THREE.LinearFilter;
          tex.flipY = false;

          const hmWidth = maxX - minX;
          const hmDepth = maxZ - minZ;
          const hmGeom = new THREE.PlaneGeometry(hmWidth, hmDepth);
          hmGeom.rotateX(-Math.PI / 2);
          const hmMat = new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            opacity: isRubble ? 0.72 : 0.78,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const hmMesh = new THREE.Mesh(hmGeom, hmMat);
          hmMesh.position.set(
            (minX + maxX) * 0.5,
            Math.max(0.004, yPlane - 0.003),
            (minZ + maxZ) * 0.5,
          );
          dynamicGroup.add(hmMesh);
        }
      }

      if (isRubble) {
        const rubbleColorMap = {
          dry: '#78716c',
          damp: '#57534e',
          wet: '#334155',
        };
        const slabGeom = new THREE.BoxGeometry(3.6, config.rubbleDepthM, 3.6);
        const slabMat = new THREE.MeshStandardMaterial({
          color: rubbleColorMap[config.rubbleMoisture],
          transparent: true,
          opacity: 0.34,
          roughness: 0.9,
          depthWrite: false,
        });
        const slabMesh = new THREE.Mesh(slabGeom, slabMat);
        slabMesh.position.set(0, config.rubbleDepthM * 0.5, 0);
        dynamicGroup.add(slabMesh);

        const slabEdges = new THREE.EdgesGeometry(slabGeom);
        const slabWire = new THREE.LineSegments(
          slabEdges,
          new THREE.LineBasicMaterial({ color: '#64748b', transparent: true, opacity: 0.45 }),
        );
        slabWire.position.copy(slabMesh.position);
        dynamicGroup.add(slabWire);

        if (config.rebarDensity !== 'none') {
          const rodCount =
            config.rebarDensity === 'dense' ? 11 : config.rebarDensity === 'medium' ? 7 : 5;
          const rebarMat = new THREE.MeshStandardMaterial({
            color: '#94a3b8',
            metalness: 0.8,
            roughness: 0.35,
            transparent: true,
            opacity: 0.65,
          });
          const rodY = config.rubbleDepthM * 0.62;
          for (let i = 0; i < rodCount; i++) {
            const offset = -1.6 + (i / (rodCount - 1)) * 3.2;
            const rodX = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3.55, 6), rebarMat);
            rodX.rotation.z = Math.PI / 2;
            rodX.position.set(0, rodY, offset);
            dynamicGroup.add(rodX);

            const rodZ = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3.55, 6), rebarMat);
            rodZ.rotation.x = Math.PI / 2;
            rodZ.position.set(offset, rodY - 0.03, 0);
            dynamicGroup.add(rodZ);
          }
        }

        const survivorGroup = new THREE.Group();
        survivorGroup.position.set(config.targetX, 0.22, config.targetZ);

        const statusColor =
          result.sar?.detectedStatus === 'strong'
            ? '#10b981'
            : result.sar?.detectedStatus === 'weak'
              ? '#f59e0b'
              : '#f43f5e';

        const voidGeom = new THREE.SphereGeometry(0.38, 18, 12);
        voidGeom.scale(1.2, 0.65, 1.0);
        const voidMat = new THREE.MeshBasicMaterial({
          color: statusColor,
          transparent: true,
          opacity: 0.14,
          wireframe: true,
        });
        survivorGroup.add(new THREE.Mesh(voidGeom, voidMat));

        if (config.sarSubMode === 'bioradar') {
          const torso = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.11, 0.32, 6, 12),
            new THREE.MeshStandardMaterial({
              color: statusColor,
              emissive: statusColor,
              emissiveIntensity: 0.35,
            }),
          );
          torso.rotation.z = Math.PI / 2;
          survivorGroup.add(torso);

          const head = new THREE.Mesh(
            new THREE.SphereGeometry(0.09, 12, 12),
            new THREE.MeshStandardMaterial({
              color: statusColor,
              emissive: statusColor,
              emissiveIntensity: 0.35,
            }),
          );
          head.position.set(0.27, 0.02, 0);
          survivorGroup.add(head);

          const ringGeom = new THREE.RingGeometry(0.18, 0.24, 28);
          ringGeom.rotateX(-Math.PI / 2);
          const ringMesh = new THREE.Mesh(
            ringGeom,
            new THREE.MeshBasicMaterial({
              color: statusColor,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.85,
            }),
          );
          ringMesh.position.y = 0.14;
          chestRingRef.current = ringMesh;
          survivorGroup.add(ringMesh);
        } else {
          const phone = new THREE.Mesh(
            new THREE.BoxGeometry(0.12, 0.02, 0.22),
            new THREE.MeshStandardMaterial({
              color: '#0f172a',
              emissive: statusColor,
              emissiveIntensity: 0.55,
            }),
          );
          survivorGroup.add(phone);
        }

        dynamicGroup.add(survivorGroup);
      } else {
        if (config.wallMaterial !== 'none') {
          const wSpec = WALL_MATERIALS[config.wallMaterial];
          const wallThickness = isDesktop ? 0.015 : 0.14;
          const wallGeom = new THREE.BoxGeometry(
            config.wallWidth,
            config.wallHeight,
            wallThickness,
          );
          const wallMat = new THREE.MeshStandardMaterial({
            color: wSpec.color,
            transparent: true,
            opacity: wSpec.opacity,
            roughness: 0.7,
            metalness: 0.1,
          });
          const wallMesh = new THREE.Mesh(wallGeom, wallMat);
          wallMesh.position.set(config.wallX, config.wallHeight * 0.5, config.wallZ);
          dynamicGroup.add(wallMesh);

          const edges = new THREE.EdgesGeometry(wallGeom);
          const edgeMat = new THREE.LineBasicMaterial({
            color: config.wallMaterial === 'glass' ? '#7dd3fc' : '#94a3b8',
            transparent: true,
            opacity: 0.55,
          });
          const edgeLines = new THREE.LineSegments(edges, edgeMat);
          edgeLines.position.copy(wallMesh.position);
          dynamicGroup.add(edgeLines);
        }

        const phoneGroup = new THREE.Group();
        const phoneScale = isDesktop ? 1 : 2.1;
        const phoneW = 0.072 * phoneScale;
        const phoneH = 0.148 * phoneScale;
        const phoneD = 0.009 * phoneScale;

        const bodyMesh = new THREE.Mesh(
          new THREE.BoxGeometry(phoneW, phoneH, phoneD),
          new THREE.MeshStandardMaterial({
            color: '#111827',
            metalness: 0.75,
            roughness: 0.25,
          }),
        );
        phoneGroup.add(bodyMesh);

        const screenColor = result.netGainDb >= 3 ? '#10b981' : '#38bdf8';
        const screenMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(phoneW * 0.88, phoneH * 0.9),
          new THREE.MeshBasicMaterial({
            color: screenColor,
            transparent: true,
            opacity: 0.85,
          }),
        );
        screenMesh.position.z = -phoneD * 0.51;
        screenMesh.rotation.y = Math.PI;
        phoneGroup.add(screenMesh);

        const stemLen = Math.max(0.01, config.targetY - phoneH * 0.5);
        const stemMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(
            isDesktop ? 0.002 : 0.008,
            isDesktop ? 0.002 : 0.008,
            stemLen,
            8,
          ),
          new THREE.MeshBasicMaterial({ color: screenColor, transparent: true, opacity: 0.55 }),
        );
        stemMesh.position.y = -phoneH * 0.5 - stemLen * 0.5;
        phoneGroup.add(stemMesh);

        const ringGeom = new THREE.RingGeometry(phoneW * 0.75, phoneW * 0.9, 28);
        ringGeom.rotateX(-Math.PI / 2);
        const ringMesh = new THREE.Mesh(
          ringGeom,
          new THREE.MeshBasicMaterial({
            color: screenColor,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.75,
          }),
        );
        ringMesh.position.y = -config.targetY + 0.006;
        phoneGroup.add(ringMesh);

        phoneGroup.position.set(config.targetX, config.targetY, config.targetZ);
        dynamicGroup.add(phoneGroup);
      }

      if (config.showRays && result.rays.length > 0) {
        const incPos: number[] = [];
        const hitPos: number[] = [];
        const missPos: number[] = [];

        result.rays.forEach((ray) => {
          incPos.push(
            ray.sourcePoint.x,
            ray.sourcePoint.y,
            ray.sourcePoint.z,
            ray.hitPoint.x,
            ray.hitPoint.y,
            ray.hitPoint.z,
          );
          if (ray.hitsNearTarget) {
            hitPos.push(
              ray.hitPoint.x,
              ray.hitPoint.y,
              ray.hitPoint.z,
              ray.endPoint.x,
              ray.endPoint.y,
              ray.endPoint.z,
            );
          } else {
            missPos.push(
              ray.hitPoint.x,
              ray.hitPoint.y,
              ray.hitPoint.z,
              ray.endPoint.x,
              ray.endPoint.y,
              ray.endPoint.z,
            );
          }
        });

        if (incPos.length > 0) {
          const incGeom = new THREE.BufferGeometry();
          incGeom.setAttribute('position', new THREE.Float32BufferAttribute(incPos, 3));
          dynamicGroup.add(
            new THREE.LineSegments(
              incGeom,
              new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.45 }),
            ),
          );
        }
        if (hitPos.length > 0) {
          const hitGeom = new THREE.BufferGeometry();
          hitGeom.setAttribute('position', new THREE.Float32BufferAttribute(hitPos, 3));
          dynamicGroup.add(
            new THREE.LineSegments(
              hitGeom,
              new THREE.LineBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.92 }),
            ),
          );
        }
        if (missPos.length > 0) {
          const missGeom = new THREE.BufferGeometry();
          missGeom.setAttribute('position', new THREE.Float32BufferAttribute(missPos, 3));
          dynamicGroup.add(
            new THREE.LineSegments(
              missGeom,
              new THREE.LineBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.42 }),
            ),
          );
        }
      }

      wavefrontGroup.visible = config.showWavefronts;
      if (isRubble) {
        const downDir = new THREE.Vector3(0, -1, 0);
        const startPos = new THREE.Vector3(0, result.surfaceCenterY - 0.05, 0);
        if (config.showWavefronts) {
          const quat = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            downDir,
          );
          for (let i = 0; i < 3; i++) {
            const wfGeom = new THREE.RingGeometry(0.15, config.width * 0.45, 28);
            const wfMat = new THREE.MeshBasicMaterial({
              color: config.sarSubMode === 'bioradar' ? '#f43f5e' : '#22d3ee',
              transparent: true,
              opacity: 0.12,
              side: THREE.DoubleSide,
              depthWrite: false,
            });
            const wfMesh = new THREE.Mesh(wfGeom, wfMat);
            wfMesh.quaternion.copy(quat);
            wfMesh.userData = {
              startCenter: startPos.clone(),
              kIn: downDir.clone(),
              travelDist: config.rubbleDepthM + 0.15,
              speed: 0.35,
            };
            wavefrontGroup.add(wfMesh);
          }
        }
      } else {
        const { kIn, toSource } = getIncomingWaveVectors(
          config.sourceAzimuthDeg,
          config.sourceElevationDeg,
        );
        const srcDist = isDesktop ? 0.56 : 3.2;
        const srcOrigin = new THREE.Vector3(
          toSource.x * srcDist,
          result.surfaceCenterY + toSource.y * srcDist,
          toSource.z * srcDist,
        );
        const kInVec = new THREE.Vector3(kIn.x, kIn.y, kIn.z).normalize();
        const arrow = new THREE.ArrowHelper(
          kInVec,
          srcOrigin,
          isDesktop ? 0.14 : 0.75,
          '#38bdf8',
          isDesktop ? 0.035 : 0.18,
          isDesktop ? 0.02 : 0.1,
        );
        dynamicGroup.add(arrow);

        if (config.showWavefronts) {
          const quat = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            kInVec,
          );
          for (let i = 0; i < 3; i++) {
            const wfGeom = new THREE.PlaneGeometry(config.width * 0.85, config.height * 0.85);
            const wfMat = new THREE.MeshBasicMaterial({
              color: '#22d3ee',
              transparent: true,
              opacity: 0.12,
              side: THREE.DoubleSide,
              depthWrite: false,
            });
            const wfMesh = new THREE.Mesh(wfGeom, wfMat);
            wfMesh.quaternion.copy(quat);
            wfMesh.userData = {
              startCenter: srcOrigin.clone(),
              kIn: kInVec.clone(),
              travelDist: srcDist * 0.9,
              speed: 0.34,
            };
            wavefrontGroup.add(wfMesh);
          }
        }
      }
    }, [config, result]);

    const minScale = Math.round(
      config.mode === 'rubble' ? result.heatmap.minDbm : config.ambientRsrpDbm - 16,
    );
    const maxScale = Math.round(
      config.mode === 'rubble'
        ? Math.max(result.heatmap.minDbm + 12, result.heatmap.maxDbm)
        : config.ambientRsrpDbm + 18,
    );

    return (
      <div className="relative h-full w-full overflow-hidden bg-[#090d15]">
        {/* Canvas wrapper: pointer-events-none by default so page scroll & mouse never get trapped */}
        <div
          ref={containerRef}
          className={`h-full w-full ${
            isInteractive ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'
          }`}
        />

        {/* Top-left compact telemetry badge */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
          <div className="rounded-lg border border-slate-800/80 bg-slate-950/80 px-2 py-1 text-[10px] text-slate-300 backdrop-blur-md">
            <span className="text-slate-400">λ:</span>{' '}
            <span className="font-mono font-medium text-cyan-300">
              {(result.wavelengthM * 100).toFixed(1)} cm
            </span>
            <span className="mx-1.5 text-slate-700">|</span>
            <span className="font-mono text-emerald-300">{result.computeTimeMs} ms</span>
          </div>
        </div>

        {/* Top-right interactive lock, pause & camera reset controls (always clickable) */}
        <div className="pointer-events-auto absolute top-2.5 right-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsInteractive((v) => !v)}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium backdrop-blur-md transition ${
              isInteractive
                ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700/80 bg-slate-950/85 text-slate-200 hover:border-cyan-500/60 hover:text-cyan-200'
            }`}
            title={
              isInteractive
                ? 'Fareyi serbest bırak (veya ESC tuşuna bas)'
                : '3B kamerayı fare ile döndürmek/yakınlaştırmak için aç'
            }
          >
            {isInteractive ? (
              <>
                <Move3d className="h-3.5 w-3.5" />
                <span>3B Kontrol Açık (ESC)</span>
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5 text-cyan-400" />
                <span>3B Döndür</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-950/85 px-2 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-md transition hover:border-slate-500"
            title={isPaused ? 'Animasyonu oynat' : 'Animasyonu duraklat'}
          >
            {isPaused ? <Play className="h-3.5 w-3.5 text-emerald-400" /> : <Pause className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => applyDefaultCamera(config.mode, config.rubbleDepthM)}
            className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-950/85 px-2 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-md transition hover:border-cyan-500/60 hover:text-cyan-200"
            title="Kamerayı sıfırla"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Bottom-left compact legend */}
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex flex-col gap-1 rounded-lg border border-slate-800/80 bg-slate-950/80 px-2.5 py-1.5 text-[10px] backdrop-blur-md">
          <div className="flex items-center justify-between gap-3 text-slate-300">
            <span>{config.mode === 'rubble' ? 'Enkaz Üstü' : 'RSRP'}</span>
            <span className="font-mono text-slate-400">
              {minScale} → {maxScale} dBm
            </span>
          </div>
          <div
            className="h-1.5 w-36 rounded-full"
            style={{
              background:
                'linear-gradient(90deg, rgb(15,23,55), rgb(59,36,130), rgb(155,34,98), rgb(225,92,42), rgb(245,195,58), rgb(56,239,225))',
            }}
          />
        </div>
      </div>
    );
  },
);

Viewport3D.displayName = 'Viewport3D';
