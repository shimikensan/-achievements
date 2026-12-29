import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pause,
  Play,
  Star,
} from 'lucide-react';
import { formatMonthYear, formatScore } from '../../lib/format';
import {
  createCardBackTexture,
  createContactShadowTexture,
  createHonorCardTexture,
  createStageFloorTexture,
} from '../../lib/honorCardTexture';
import type { EnrichedEvaluation } from '../../types/models';

interface HonorCarousel3DProps {
  items: EnrichedEvaluation[];
  month: number;
  year: number;
  onSelectEvaluation: (evaluationId: string) => void;
}

const _vec3 = new THREE.Vector3();
const _scaleVec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _color = new THREE.Color();

function createStarShape(outerR: number, innerR: number, points = 5): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function createRoundedPlateShape(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function HonorCarousel3D({
  items,
  month,
  year,
  onSelectEvaluation,
}: HonorCarousel3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [webglError, setWebglError] = useState(false);

  // Refs synced cleanly without re-mounting WebGL scene
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const onSelectRef = useRef(onSelectEvaluation);
  onSelectRef.current = onSelectEvaluation;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  // Imperative slide navigation hooks exposed from Three.js effect
  const apiRef = useRef<{
    goTo: (index: number) => void;
    step: (delta: number) => void;
    syncAutoplay: () => void;
  } | null>(null);

  // Keep activeIndex in bounds when filtered list changes
  useEffect(() => {
    setActiveIndex((prev) => (items.length === 0 ? 0 : prev % items.length));
  }, [items.length]);

  // Sync GSAP autoplay when toggle changes
  useEffect(() => {
    apiRef.current?.syncAutoplay();
  }, [isPlaying]);

  // Keyboard shortcut H to toggle Cinema / Zen mode dock collapse
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Build unique signature for items so WebGL scene rebuilds slide cards only when data really changes
  const itemsKey = items.map((it) => `${it.evaluation.id}:${it.person?.avatarUrl || ''}:${it.evaluation.totalScore}`).join('|');

  useEffect(() => {
    const container = mountRef.current;
    if (!container || items.length === 0) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }
    setWebglError(false);

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    // Scene & horizon-matched fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x280406);
    scene.fog = new THREE.FogExp2(0x280406, 0.042);

    // Studio IBL via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Camera
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    camera.position.set(0, 2.35, 9.4);
    camera.lookAt(0, 1.55, 0);

    // Balanced 3-point warm/cool studio lighting
    const hemiLight = new THREE.HemisphereLight(0xffedd2, 0x45070a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff2d2, 2.3);
    keyLight.position.set(4.5, 8.5, 7.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe5c158, 1.45);
    rimLight.position.set(-5, 6, -6);
    scene.add(rimLight);

    const heroFillLight = new THREE.PointLight(0xffdf99, 2.5, 14, 1.8);
    heroFillLight.position.set(0, 4.6, 4.8);
    scene.add(heroFillLight);

    // Shared disposal collectors
    const disposables: Array<{ dispose: () => void }> = [];

    // -------------------------------------------------------------------------
    // Stage Dais & Ceremonial Pedestal (multi-part composite grounded at y = 0)
    // -------------------------------------------------------------------------
    const stageGroup = new THREE.Group();
    const floorTex = createStageFloorTexture(maxAnisotropy);
    disposables.push(floorTex);
    const contactTex = createContactShadowTexture();
    disposables.push(contactTex);

    const floorGeo = new THREE.CylinderGeometry(8.2, 8.6, 0.14, 72);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.42,
      metalness: 0.28,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.07;
    floorMesh.receiveShadow = true;
    stageGroup.add(floorMesh);
    disposables.push(floorGeo, floorMat);

    const goldRingMat = new THREE.MeshPhysicalMaterial({
      color: 0xe5c158,
      metalness: 0.92,
      roughness: 0.2,
      clearcoat: 0.35,
    });
    const crimsonVelvetMat = new THREE.MeshPhysicalMaterial({
      color: 0x5c0c10,
      roughness: 0.72,
      metalness: 0.08,
      sheen: 0.65,
      sheenColor: new THREE.Color(0xc94f56),
      sheenRoughness: 0.55,
    });
    const darkBrassMat = new THREE.MeshPhysicalMaterial({
      color: 0x9a6b16,
      metalness: 0.88,
      roughness: 0.34,
    });
    disposables.push(goldRingMat, crimsonVelvetMat, darkBrassMat);

    // Outer stepped gold rim
    const outerRimGeo = new THREE.TorusGeometry(6.8, 0.05, 16, 96);
    const outerRim = new THREE.Mesh(outerRimGeo, goldRingMat);
    outerRim.rotation.x = Math.PI / 2;
    outerRim.position.y = 0.025;
    stageGroup.add(outerRim);
    disposables.push(outerRimGeo);

    // Center raised dais
    const daisBaseGeo = new THREE.CylinderGeometry(2.35, 2.55, 0.18, 56);
    const daisBase = new THREE.Mesh(daisBaseGeo, crimsonVelvetMat);
    daisBase.position.y = 0.09;
    daisBase.receiveShadow = true;
    stageGroup.add(daisBase);
    disposables.push(daisBaseGeo);

    const daisTrimGeo = new THREE.TorusGeometry(2.42, 0.045, 16, 72);
    const daisTrim = new THREE.Mesh(daisTrimGeo, goldRingMat);
    daisTrim.rotation.x = Math.PI / 2;
    daisTrim.position.y = 0.18;
    stageGroup.add(daisTrim);
    disposables.push(daisTrimGeo);

    // Suspended ceremonial golden halo arc behind hero card
    const haloGeo = new THREE.TorusGeometry(2.68, 0.032, 16, 96);
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xe5c158,
      metalness: 0.94,
      roughness: 0.18,
      emissive: 0x8a6111,
      emissiveIntensity: 0.45,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.position.set(0, 1.98, 1.55);
    stageGroup.add(haloMesh);
    disposables.push(haloGeo, haloMat);

    // Soft radial contact shadow directly beneath the center card zone
    const shadowPlaneGeo = new THREE.PlaneGeometry(4.2, 2.2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.2, 2.95);
    stageGroup.add(shadowPlane);
    disposables.push(shadowPlaneGeo, shadowPlaneMat);

    scene.add(stageGroup);

    // -------------------------------------------------------------------------
    // Instanced Floating Golden Honor Motes (90 stars/sparks, zero GC)
    // -------------------------------------------------------------------------
    const MOTE_COUNT = 90;
    const moteGeo = new THREE.OctahedronGeometry(0.032, 0);
    const moteMat = new THREE.MeshStandardMaterial({
      color: 0xf6df90,
      emissive: 0xe5c158,
      emissiveIntensity: 0.85,
      metalness: 0.9,
      roughness: 0.2,
    });
    const motes = new THREE.InstancedMesh(moteGeo, moteMat, MOTE_COUNT);
    motes.frustumCulled = false;
    disposables.push(moteGeo, moteMat);

    const moteMeta: Array<{
      radius: number;
      angle: number;
      speed: number;
      baseY: number;
      bobAmp: number;
      bobFreq: number;
      scale: number;
    }> = [];
    for (let i = 0; i < MOTE_COUNT; i += 1) {
      const r = 2.8 + Math.random() * 5.6;
      const a = Math.random() * Math.PI * 2;
      const s = 0.55 + Math.random() * 0.9;
      moteMeta.push({
        radius: r,
        angle: a,
        speed: 0.05 + Math.random() * 0.12,
        baseY: 0.4 + Math.random() * 4.4,
        bobAmp: 0.15 + Math.random() * 0.25,
        bobFreq: 0.7 + Math.random() * 1.1,
        scale: s,
      });
      _color.setHSL(0.11 + Math.random() * 0.025, 0.82, 0.65 + Math.random() * 0.2);
      motes.setColorAt(i, _color);
    }
    if (motes.instanceColor) motes.instanceColor.needsUpdate = true;
    scene.add(motes);

    // -------------------------------------------------------------------------
    // Shared Multi-Part Ceremonial Plaque Geometries
    // -------------------------------------------------------------------------
    const cardW = 2.15;
    const cardH = 2.86;
    const slabShape = createRoundedPlateShape(cardW + 0.18, cardH + 0.18, 0.09);
    const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.022,
      bevelSegments: 2,
    });
    slabGeo.center();
    disposables.push(slabGeo);

    const frameTopGeo = new THREE.BoxGeometry(cardW + 0.22, 0.075, 0.14);
    const frameSideGeo = new THREE.BoxGeometry(0.075, cardH + 0.12, 0.14);
    const frontFaceGeo = new THREE.PlaneGeometry(cardW, cardH);
    const backFaceGeo = new THREE.PlaneGeometry(cardW * 0.96, cardH * 0.96);
    const rivetGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.03, 10);
    const starShape = createStarShape(0.14, 0.06, 5);
    const crestStarGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    crestStarGeo.center();
    const crestBarGeo = new THREE.BoxGeometry(0.68, 0.032, 0.06);
    const backTex = createCardBackTexture(maxAnisotropy);
    const backMat = new THREE.MeshStandardMaterial({
      map: backTex,
      roughness: 0.48,
      metalness: 0.18,
    });
    const slabMat = new THREE.MeshPhysicalMaterial({
      color: 0x4b080b,
      roughness: 0.34,
      metalness: 0.15,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22,
    });
    disposables.push(
      frameTopGeo,
      frameSideGeo,
      frontFaceGeo,
      backFaceGeo,
      rivetGeo,
      crestStarGeo,
      crestBarGeo,
      backTex,
      backMat,
      slabMat,
    );

    // -------------------------------------------------------------------------
    // Build One Composite Plaque Group Per Honoree
    // -------------------------------------------------------------------------
    interface SlideCard {
      index: number;
      evaluationId: string;
      group: THREE.Group;
      hitMesh: THREE.Mesh;
      frontMat: THREE.MeshBasicMaterial;
      starMesh: THREE.Mesh;
      disposeTexture: () => void;
    }

    const cards: SlideCard[] = [];
    const hitTargets: THREE.Object3D[] = [];
    const cardGroupRoot = new THREE.Group();
    scene.add(cardGroupRoot);

    const requestTextureRefresh = () => {
      // Textures update live in continuous render loop
    };

    items.forEach((item, idx) => {
      const g = new THREE.Group();

      // 1. Primary crimson lacquered beveled body
      const slab = new THREE.Mesh(slabGeo, slabMat);
      slab.castShadow = !isSoftwareGl;
      slab.receiveShadow = true;
      g.add(slab);

      // 2. Brushed gold frame rails (top, bottom, left, right)
      const topBar = new THREE.Mesh(frameTopGeo, goldRingMat);
      topBar.position.y = cardH / 2 + 0.07;
      g.add(topBar);
      const botBar = new THREE.Mesh(frameTopGeo, goldRingMat);
      botBar.position.y = -cardH / 2 - 0.07;
      g.add(botBar);
      const leftBar = new THREE.Mesh(frameSideGeo, goldRingMat);
      leftBar.position.x = -cardW / 2 - 0.07;
      g.add(leftBar);
      const rightBar = new THREE.Mesh(frameSideGeo, goldRingMat);
      rightBar.position.x = cardW / 2 + 0.07;
      g.add(rightBar);

      // 3. Corner brass rivets (accent scale)
      const rx = cardW / 2 + 0.07;
      const ry = cardH / 2 + 0.07;
      [
        [-rx, ry],
        [rx, ry],
        [-rx, -ry],
        [rx, -ry],
      ].forEach(([x, y]) => {
        const rivet = new THREE.Mesh(rivetGeo, darkBrassMat);
        rivet.rotation.x = Math.PI / 2;
        rivet.position.set(x, y, 0.07);
        g.add(rivet);
      });

      // 4. Ornamental crowning bar & 5-pointed gold star
      const crestBar = new THREE.Mesh(crestBarGeo, darkBrassMat);
      crestBar.position.set(0, cardH / 2 + 0.12, 0.02);
      g.add(crestBar);
      const starMesh = new THREE.Mesh(crestStarGeo, goldRingMat);
      starMesh.position.set(0, cardH / 2 + 0.21, 0.02);
      g.add(starMesh);

      // 5. High-res CanvasTexture front honor plate
      const cardTex = createHonorCardTexture(
        item,
        idx + 1,
        maxAnisotropy,
        requestTextureRefresh,
      );
      const frontMat = new THREE.MeshBasicMaterial({
        map: cardTex.texture,
        color: new THREE.Color(0xffffff),
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const frontMesh = new THREE.Mesh(frontFaceGeo, frontMat);
      frontMesh.position.z = 0.068;
      frontMesh.userData.cardIndex = idx;
      frontMesh.userData.evaluationId = item.evaluation.id;
      g.add(frontMesh);
      disposables.push(frontMat);

      // 6. Backplate
      const backMesh = new THREE.Mesh(backFaceGeo, backMat);
      backMesh.rotation.y = Math.PI;
      backMesh.position.z = -0.068;
      g.add(backMesh);

      // Dedicated raycast target layer
      frontMesh.layers.enable(1);
      hitTargets.push(frontMesh);

      cardGroupRoot.add(g);
      cards.push({
        index: idx,
        evaluationId: item.evaluation.id,
        group: g,
        hitMesh: frontMesh,
        frontMat,
        starMesh,
        disposeTexture: cardTex.dispose,
      });
    });

    // -------------------------------------------------------------------------
    // GSAP Carousel Kinematics
    // -------------------------------------------------------------------------
    const count = cards.length;
    const state = {
      progress: 0, // continuous index along [0, count)
      hovered: false,
      pointerX: 0,
      pointerY: 0,
      targetCamX: 0,
      targetCamY: 2.35,
      isDragging: false,
      dragStartX: 0,
      dragStartProgress: 0,
      dragMoved: false,
    };

    const normalizeIndex = (idx: number) => ((idx % count) + count) % count;

    const layoutCards = (elapsed: number) => {
      const arcRadiusX = count <= 2 ? 2.4 : count <= 5 ? 3.55 : 4.25;
      const arcRadiusZ = count <= 2 ? 1.8 : count <= 5 ? 2.95 : 3.35;
      const centerZ = 3.15;

      // Update halo breathing glow subtly
      haloMesh.rotation.z = elapsed * 0.06;

      for (let i = 0; i < count; i += 1) {
        const card = cards[i];
        // Shortest circular signed distance from active focus
        let diff = i - state.progress;
        diff = ((diff + count * 1.5) % count) - count * 0.5;
        const absDiff = Math.abs(diff);

        let angle: number;
        if (count === 1) {
          angle = 0;
        } else {
          // Spread visible cards gracefully along front arc while keeping back smooth
          const stepAngle = Math.min(Math.PI * 0.42, (Math.PI * 2) / Math.max(count, 3));
          angle = diff * stepAngle;
          if (count > 5) {
            angle = Math.max(-Math.PI, Math.min(Math.PI, (diff / count) * Math.PI * 2));
          }
        }

        const x = Math.sin(angle) * arcRadiusX;
        const z = Math.cos(angle) * arcRadiusZ + (centerZ - arcRadiusZ);

        // Elevate and scale spotlighted hero plaque
        const focusFactor = Math.max(0, 1 - absDiff * 0.88);
        const bob = Math.sin(elapsed * 1.4 + i * 0.9) * (0.04 + focusFactor * 0.03);
        const y = 1.66 + focusFactor * 0.3 + bob;
        const scale = 0.72 + focusFactor * 0.36;

        card.group.position.set(x, y, z);
        card.group.scale.setScalar(scale);

        // Gently turn plaques toward camera
        const targetYaw = count === 1 ? 0 : -Math.sin(angle) * 0.46;
        card.group.rotation.set(0, targetYaw, 0);

        // Smooth natural focus tint without specular glare or white wash
        const shade = 0.72 + focusFactor * 0.28;
        card.frontMat.color.setRGB(shade, shade, shade);
        card.starMesh.rotation.y = elapsed * (0.4 + focusFactor * 0.9);
      }

      // Update floating golden motes with zero GC
      for (let i = 0; i < MOTE_COUNT; i += 1) {
        const m = moteMeta[i];
        const a = m.angle + elapsed * m.speed;
        _vec3.set(
          Math.cos(a) * m.radius,
          m.baseY + Math.sin(elapsed * m.bobFreq + i) * m.bobAmp,
          Math.sin(a) * m.radius,
        );
        _euler.set(elapsed * 0.7 + i, elapsed * 0.5 + i * 0.3, 0);
        _quat.setFromEuler(_euler);
        const s = m.scale * (0.8 + 0.2 * Math.sin(elapsed * 2 + i));
        _scaleVec3.set(s, s, s);
        _mat4.compose(_vec3, _quat, _scaleVec3);
        motes.setMatrixAt(i, _mat4);
      }
      motes.instanceMatrix.needsUpdate = true;
    };

    let autoCall: gsap.core.Tween | null = null;
    let activeTween: gsap.core.Tween | null = null;

    const clearAutoplay = () => {
      if (autoCall) {
        autoCall.kill();
        autoCall = null;
      }
    };

    const scheduleAutoplay = () => {
      clearAutoplay();
      if (!isPlayingRef.current || count <= 1 || state.hovered || state.isDragging || document.hidden) {
        return;
      }
      autoCall = gsap.delayedCall(4.5, () => {
        step(1);
      });
    };

    const goTo = (targetRawIndex: number) => {
      if (count <= 1) return;
      const targetNorm = normalizeIndex(targetRawIndex);
      const currentNorm = normalizeIndex(Math.round(state.progress));
      let delta = targetNorm - state.progress;
      delta = ((delta + count * 1.5) % count) - count * 0.5;

      // Avoid zero-move stall when clicking same card with floating progress
      if (Math.abs(delta) < 0.001) {
        setActiveIndex(currentNorm);
        scheduleAutoplay();
        return;
      }

      if (activeTween) activeTween.kill();
      setActiveIndex(targetNorm);

      activeTween = gsap.to(state, {
        progress: state.progress + delta,
        duration: 0.92,
        ease: 'power3.inOut',
        onComplete: () => {
          state.progress = normalizeIndex(state.progress);
          activeTween = null;
          scheduleAutoplay();
        },
      });
    };

    const step = (delta: number) => {
      if (count <= 1) return;
      goTo(Math.round(state.progress) + delta);
    };

    apiRef.current = {
      goTo,
      step,
      syncAutoplay: scheduleAutoplay,
    };

    // Start initial entrance reveal using GSAP
    gsap.from(cardGroupRoot.position, {
      y: -0.9,
      duration: 1.0,
      ease: 'power3.out',
    });
    gsap.from(haloMesh.scale, {
      x: 0.72,
      y: 0.72,
      z: 0.72,
      duration: 1.1,
      ease: 'power3.out',
    });
    setActiveIndex(0);
    scheduleAutoplay();

    // Pre-warm shaders on hardware GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // -------------------------------------------------------------------------
    // Pointer Interaction, Drag-to-Rotate & Raycasting
    // -------------------------------------------------------------------------
    const dom = renderer.domElement;
    _raycaster.layers.set(1);

    let lastHoverCheck = 0;
    const updatePointerCoords = (clientX: number, clientY: number) => {
      const rect = dom.getBoundingClientRect();
      _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointerCoords(e.clientX, e.clientY);
      state.pointerX = _pointer.x;
      state.pointerY = _pointer.y;

      if (state.isDragging && count > 1) {
        const dx = e.clientX - state.dragStartX;
        if (Math.abs(dx) > 6) state.dragMoved = true;
        state.progress = state.dragStartProgress - dx / 220;
        const nearest = normalizeIndex(Math.round(state.progress));
        setActiveIndex((prev) => (prev === nearest ? prev : nearest));
        dom.style.cursor = 'grabbing';
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck > 60) {
        lastHoverCheck = now;
        _raycaster.setFromCamera(_pointer, camera);
        const hits = _raycaster.intersectObjects(hitTargets, false);
        dom.style.cursor = hits.length > 0 ? 'pointer' : count > 1 ? 'grab' : 'default';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      state.isDragging = true;
      state.dragMoved = false;
      state.dragStartX = e.clientX;
      state.dragStartProgress = state.progress;
      if (activeTween) {
        activeTween.kill();
        activeTween = null;
      }
      clearAutoplay();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!state.isDragging) return;
      state.isDragging = false;
      dom.style.cursor = count > 1 ? 'grab' : 'default';

      if (state.dragMoved) {
        goTo(Math.round(state.progress));
        return;
      }

      // Click hit-test
      updatePointerCoords(e.clientX, e.clientY);
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const hitIdx = hits[0].object.userData.cardIndex as number;
        const evalId = hits[0].object.userData.evaluationId as string;
        const currentNearest = normalizeIndex(Math.round(state.progress));
        if (hitIdx === currentNearest) {
          onSelectRef.current(evalId);
        } else {
          goTo(hitIdx);
        }
      } else {
        scheduleAutoplay();
      }
    };

    const onPointerEnter = () => {
      state.hovered = true;
      clearAutoplay();
    };
    const onPointerLeave = () => {
      state.hovered = false;
      state.isDragging = false;
      state.pointerX = 0;
      state.pointerY = 0;
      scheduleAutoplay();
    };

    const onVisibilityChange = () => {
      if (document.hidden) clearAutoplay();
      else scheduleAutoplay();
    };

    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerenter', onPointerEnter);
    dom.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibilityChange);

    // ResizeObserver for crisp responsive framing
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(280, Math.floor(entry.contentRect.width));
      const h = Math.max(300, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      // Pull camera slightly back on narrow mobile viewports so hero card frames completely
      camera.position.z = w < 520 ? 11.4 : w < 820 ? 10.2 : 9.4;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    // -------------------------------------------------------------------------
    // Render Loop (software-WebGL paced via afterDraw)
    // -------------------------------------------------------------------------
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync =
        typeof gl.fenceSync === 'function'
          ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
          : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      // Smooth pointer parallax
      state.targetCamX = THREE.MathUtils.damp(state.targetCamX, state.pointerX * 0.55, 3.2, dt);
      state.targetCamY = THREE.MathUtils.damp(
        state.targetCamY,
        2.35 + state.pointerY * 0.2,
        3.2,
        dt,
      );
      camera.position.x = state.targetCamX;
      camera.position.y = state.targetCamY;
      camera.lookAt(0, 1.62, 0.8);

      layoutCards(elapsed);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearAutoplay();
      if (activeTween) activeTween.kill();
      gsap.killTweensOf(cardGroupRoot.position);
      gsap.killTweensOf(haloMesh.scale);
      apiRef.current = null;

      resizeObserver.disconnect();
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointerenter', onPointerEnter);
      dom.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);

      cards.forEach((c) => c.disposeTexture());
      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, [itemsKey]);

  if (items.length === 0 || webglError) return null;

  const safeIndex = activeIndex % items.length;
  const activeItem = items[safeIndex];

  return (
    <section
      aria-label="Sân khấu vinh danh 3D"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-14"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div>
          <p className="text-xs font-medium text-[#9A6B16] tracking-wide mb-1">
            Trình chiếu 3D · {formatMonthYear(month, year)}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#7A1216]">
            Sân khấu vinh danh cá nhân xuất sắc
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-600">
          Kéo ngang hoặc nhấn vào thẻ để xoay · Nhấn thẻ chính giữa để xem hồ sơ
        </p>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-[#C99A2E]/40 bg-[#280406] shadow-xl h-[470px] sm:h-[540px] lg:h-[600px] select-none">
        {/* Isolated WebGL mount container */}
        <div ref={mountRef} className="w-full h-full touch-pan-y" />

        {/* Minimal top-left honor caption (solid rgba surface, no backdrop-filter) */}
        <div className="pointer-events-none absolute top-4 left-4 right-4 sm:right-auto max-w-sm bg-[#2D0507]/90 border border-[#C99A2E]/45 rounded-xl px-4 py-3 text-white">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#E5C158] mb-0.5">
            <Star className="w-3.5 h-3.5 fill-[#E5C158] text-[#E5C158] shrink-0" />
            <span className="truncate">
              Hạng #{String(safeIndex + 1).padStart(2, '0')} ·{' '}
              {[activeItem.person?.rank, activeItem.department?.name]
                .filter(Boolean)
                .join(' · ') || 'Phòng Kỹ thuật Bảo vệ'}
            </span>
          </div>
          <p className="font-serif text-lg font-semibold leading-tight truncate">
            {activeItem.person?.fullName || 'Cán bộ tuyên dương'}
          </p>
          <p className="text-xs text-[#FBF5E4]/85 mt-0.5 font-mono tabular-nums">
            Điểm KPI: {formatScore(activeItem.evaluation.totalScore)}/
            {formatScore(activeItem.evaluation.maxTotalScore)}
          </p>
        </div>

        {/* Collapsible Unified Bottom Control Dock — compact single horizontal row */}
        <div className="pointer-events-none absolute bottom-3 inset-x-0 flex flex-col items-center px-3 z-10">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            aria-label={dockOpen ? 'Thu gọn thanh điều khiển' : 'Mở thanh điều khiển'}
            className="pointer-events-auto mb-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-t-md bg-[#2D0507]/90 border border-[#C99A2E]/35 text-[10px] font-medium text-[#FBF5E4]/90 hover:text-[#E5C158] transition-colors whitespace-nowrap"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="w-3 h-3" />
                <span>Ẩn</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3 h-3" />
                <span>Điều khiển</span>
              </>
            )}
          </button>

          {dockOpen && (
            <div className="pointer-events-auto inline-flex flex-nowrap items-center gap-1.5 bg-[#2D0507]/92 border border-[#C99A2E]/45 rounded-lg px-2 py-1 shadow-md max-w-full overflow-x-auto">
              {items.length > 1 && (
                <div className="flex flex-nowrap items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => apiRef.current?.step(-1)}
                    aria-label="Cá nhân trước"
                    className="w-6 h-6 rounded-md bg-[#4A090C] hover:bg-[#7A1216] border border-[#C99A2E]/35 text-[#FBF5E4] flex items-center justify-center transition-colors shrink-0"
                  >
                    <ChevronLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    aria-label={isPlaying ? 'Tạm dừng trình chiếu' : 'Tiếp tục trình chiếu'}
                    className="w-6 h-6 rounded-md bg-[#E5C158] hover:bg-[#C99A2E] text-[#4A090C] flex items-center justify-center transition-colors shrink-0"
                  >
                    {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 ml-0.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => apiRef.current?.step(1)}
                    aria-label="Cá nhân tiếp theo"
                    className="w-6 h-6 rounded-md bg-[#4A090C] hover:bg-[#7A1216] border border-[#C99A2E]/35 text-[#FBF5E4] flex items-center justify-center transition-colors shrink-0"
                  >
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              )}

              <div className="px-1.5 text-[11px] leading-none font-mono tabular-nums text-[#E5C158] border-x border-[#C99A2E]/25 whitespace-nowrap shrink-0">
                {String(safeIndex + 1).padStart(2, '0')}/{String(items.length).padStart(2, '0')}
              </div>

              {items.length > 1 && items.length <= 12 && (
                <div className="hidden md:flex flex-nowrap items-center gap-1 px-0.5 shrink-0">
                  {items.map((it, idx) => (
                    <button
                      key={it.evaluation.id}
                      type="button"
                      onClick={() => apiRef.current?.goTo(idx)}
                      aria-label={`Chọn ${it.person?.fullName || `hồ sơ ${idx + 1}`}`}
                      className={`h-1.5 rounded-full transition-all shrink-0 ${
                        idx === safeIndex
                          ? 'w-4 bg-[#E5C158]'
                          : 'w-1.5 bg-[#FBF5E4]/35 hover:bg-[#FBF5E4]/65'
                      }`}
                    />
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => onSelectEvaluation(activeItem.evaluation.id)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#7A1216] hover:bg-[#93171C] border border-[#C99A2E]/40 text-[11px] leading-none font-semibold text-[#FBF5E4] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Xem hồ sơ</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
