import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  RotateCcw,
  Scissors,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  TOOTH_ANATOMY_PARTS,
  getAnatomyPartById,
  getRecommendedViewMode,
  getVisibleHotspotsForMode,
  type AnatomyLayerGroup,
  type AnatomyPartId,
  type AnatomyViewMode,
} from '../shared/toothAnatomy';
import {
  buildAlveolarSocketHalf,
  buildAnatomicalRootHalf,
  buildDentinCrossSectionFace,
  buildEnamelCrossSectionWall,
  buildGingivaHalf,
  buildMolarCrownHalf,
  buildPulpChamberGeometry,
  buildRootTrunkHalf,
  createAnatomyTextures,
} from '../three/toothGeometry';

interface DentalAnatomy3DProps {
  isDark: boolean;
  onBookConsult: () => void;
}

interface ProjectedHotspot {
  id: AnatomyPartId;
  order: number;
  name: string;
  x: number;
  y: number;
  visible: boolean;
}

const DEFAULT_CAMERA_POS: [number, number, number] = [2.35, 2.35, 7.55];
const DEFAULT_CAMERA_TARGET: [number, number, number] = [0, 1.72, 0];

// Module-level scratch vectors to eliminate GC allocations inside animation frames
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();

export function DentalAnatomy3D({ isDark, onBookConsult }: DentalAnatomy3DProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const hotspotDomRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [viewMode, setViewMode] = useState<AnatomyViewMode>('cutaway');
  const [layerFilter, setLayerFilter] = useState<AnatomyLayerGroup>('all');
  const [selectedPartId, setSelectedPartId] = useState<AnatomyPartId>('enamel');
  const [showHotspots, setShowHotspots] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const selectedPart = useMemo(() => getAnatomyPartById(selectedPartId), [selectedPartId]);
  const visibleHotspots = useMemo(
    () => getVisibleHotspotsForMode(viewMode, layerFilter),
    [viewMode, layerFilter],
  );

  // Refs synced cleanly to Three.js without recreating WebGL context
  const stateRef = useRef({
    viewMode: 'cutaway' as AnatomyViewMode,
    layerFilter: 'all' as AnatomyLayerGroup,
    selectedPartId: 'enamel' as AnatomyPartId,
    isDark,
    showHotspots: true,
    cameraTransitionActive: false,
    targetCamPos: [...DEFAULT_CAMERA_POS] as [number, number, number],
    targetLookAt: [...DEFAULT_CAMERA_TARGET] as [number, number, number],
    scrollYawOffset: 0,
    userInteracted: false,
  });

  const requestRenderRef = useRef<() => void>(() => {});
  const zoomActionRef = useRef<(factor: number) => void>(() => {});

  const handleSelectPart = useCallback(
    (partId: AnatomyPartId, focusCamera = true) => {
      const part = getAnatomyPartById(partId);
      setSelectedPartId(partId);
      const recommended = getRecommendedViewMode(partId, stateRef.current.viewMode);
      if (recommended !== stateRef.current.viewMode) {
        setViewMode(recommended);
        stateRef.current.viewMode = recommended;
      }
      stateRef.current.selectedPartId = partId;
      if (focusCamera) {
        stateRef.current.targetCamPos = [...part.cameraPos];
        stateRef.current.targetLookAt = [...part.cameraTarget];
        stateRef.current.cameraTransitionActive = true;
      }
      requestRenderRef.current();
    },
    [],
  );

  const handleResetView = useCallback(() => {
    stateRef.current.targetCamPos = [...DEFAULT_CAMERA_POS];
    stateRef.current.targetLookAt = [...DEFAULT_CAMERA_TARGET];
    stateRef.current.cameraTransitionActive = true;
    stateRef.current.userInteracted = false;
    setLayerFilter('all');
    requestRenderRef.current();
  }, []);

  useEffect(() => {
    stateRef.current.viewMode = viewMode;
    requestRenderRef.current();
  }, [viewMode]);

  useEffect(() => {
    stateRef.current.layerFilter = layerFilter;
    requestRenderRef.current();
  }, [layerFilter]);

  useEffect(() => {
    stateRef.current.selectedPartId = selectedPartId;
    requestRenderRef.current();
  }, [selectedPartId]);

  useEffect(() => {
    stateRef.current.isDark = isDark;
    requestRenderRef.current();
  }, [isDark]);

  useEffect(() => {
    stateRef.current.showHotspots = showHotspots;
    requestRenderRef.current();
  }, [showHotspots]);

  // Keyboard shortcut H to toggle bottom control dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Gentle scroll-linked inspection rotation (respects reduced motion & stops once user orbits)
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const onScroll = () => {
      if (stateRef.current.userInteracted || !sectionRef.current) return;
      const rect = sectionRef.current.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const progress = Math.max(-1, Math.min(1, (vh * 0.5 - (rect.top + rect.height * 0.5)) / vh));
      const nextYaw = progress * 0.28;
      if (Math.abs(nextYaw - stateRef.current.scrollYawOffset) > 0.004) {
        stateRef.current.scrollYawOffset = nextYaw;
        requestRenderRef.current();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Initialize Three.js WebGLRenderer & Anatomical Human Molar ONCE
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    // Detect software WebGL via GPU renderer string (never userAgent)
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 640;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const getBgHex = (dark: boolean) => (dark ? 0x111715 : 0xe9e3d7);
    scene.background = new THREE.Color(getBgHex(stateRef.current.isDark));
    scene.fog = new THREE.FogExp2(getBgHex(stateRef.current.isDark), 0.028);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 45);
    camera.position.set(...DEFAULT_CAMERA_POS);

    // Mandatory procedural RoomEnvironment studio reflections on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Sculptural 3-point medical studio lighting: directional raking key carves cusp relief & grooves without clipping highlights
    const hemiLight = new THREE.HemisphereLight(0xeef3f8, 0x8a7b66, 0.48);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.85);
    keyLight.position.set(5.4, 6.8, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    const d = 4.4;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd5e2ee, 0.78);
    rimLight.position.set(-4.8, 4.2, -4.6);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xf3e4cc, 0.34);
    fillLight.position.set(-3.4, 1.8, 4.6);
    scene.add(fillLight);

    // Studio softbox for hardware GPUs (elongated pearlescent specular reflections across enamel cusps)
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xfffaf0, 1.35, 3.2, 3.8);
      softbox.position.set(3.6, 5.0, 3.6);
      softbox.lookAt(0, 2.4, 0);
      scene.add(softbox);
    }

    const textures = createAnatomyTextures(renderer.capabilities.getMaxAnisotropy());

    // Seamless matte studio floor & contact grounding shadow (keeps root tips grounded visually)
    const floorMat = new THREE.MeshStandardMaterial({
      color: stateRef.current.isDark ? 0x161d1a : 0xede7db,
      roughness: 0.92,
      metalness: 0.02,
    });
    const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(14, 48), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.26;
    floorMesh.receiveShadow = !isSoftwareGl;
    scene.add(floorMesh);

    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1.9, 40),
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.52,
      }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = -0.24;
    scene.add(shadowDisc);

    // --- ANATOMICAL HUMAN MANDIBULAR MOLAR ASSEMBLY ---
    const CEJ_Y = 2.12;
    const toothRootGroup = new THREE.Group();
    scene.add(toothRootGroup);

    // Track geometries & materials for clean disposal and interactive anatomical highlighting
    const disposablesGeo: THREE.BufferGeometry[] = [];
    const disposablesMat: THREE.Material[] = [];
    const partMaterials = new Map<AnatomyPartId, THREE.MeshStandardMaterial[]>();
    const pickableMeshes: THREE.Object3D[] = [];

    const registerPartMesh = (
      partId: AnatomyPartId,
      mesh: THREE.Mesh,
      mat: THREE.MeshStandardMaterial,
    ) => {
      mesh.userData.anatomyPartId = partId;
      pickableMeshes.push(mesh);
      const list = partMaterials.get(partId) || [];
      if (!list.includes(mat)) {
        list.push(mat);
        partMaterials.set(partId, list);
      }
    };

    // 1. ENAMEL MATERIAL (Natural ivory-white, subtle translucency & controlled clearcoat enamel luster)
    const enamelBackMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.enamelAlbedo,
      bumpMap: textures.enamelBump,
      bumpScale: 0.009,
      vertexColors: true,
      roughness: 0.22,
      metalness: 0.01,
      clearcoat: 0.92,
      clearcoatRoughness: 0.14,
      ior: 1.62,
      envMapIntensity: 0.52,
      sheen: 0.2,
      sheenColor: new THREE.Color(0xf4ecdc),
      sheenRoughness: 0.4,
      side: THREE.DoubleSide,
    });
    const enamelFrontMat = enamelBackMat.clone();
    enamelFrontMat.transparent = true;
    enamelFrontMat.opacity = 1.0;

    const enamelWallMat = new THREE.MeshPhysicalMaterial({
      color: 0xece6da,
      roughness: 0.24,
      metalness: 0.0,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.45,
      side: THREE.DoubleSide,
    });
    disposablesMat.push(enamelBackMat, enamelFrontMat, enamelWallMat);

    // 2. DENTIN MATERIAL (Warm honey-ochre mineralised structural core with crisp radiating tubules)
    const dentinMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.dentinAlbedo,
      bumpMap: textures.enamelBump,
      bumpScale: 0.008,
      roughness: 0.52,
      metalness: 0.01,
      envMapIntensity: 0.35,
      side: THREE.DoubleSide,
    });
    const dentinCrossMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.dentinAlbedo,
      roughness: 0.48,
      metalness: 0.01,
      envMapIntensity: 0.3,
      side: THREE.DoubleSide,
    });
    disposablesMat.push(dentinMat, dentinCrossMat);

    // 3. PULP & PULP CHAMBER MATERIALS (Recessed dark crimson chamber wall + living vascular arterioles, venules & nerve fibres)
    const pulpChamberMat = new THREE.MeshStandardMaterial({
      color: 0x6f1f27,
      roughness: 0.62,
      metalness: 0.02,
      envMapIntensity: 0.25,
    });
    const pulpTissueMat = new THREE.MeshPhysicalMaterial({
      color: 0xb93c45,
      emissive: 0x1c0608,
      roughness: 0.36,
      metalness: 0.0,
      clearcoat: 0.45,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.35,
    });
    const veinMat = new THREE.MeshStandardMaterial({
      color: 0x456996,
      emissive: 0x0a1320,
      roughness: 0.4,
      metalness: 0.04,
    });
    const nerveMat = new THREE.MeshStandardMaterial({
      color: 0xe4c26c,
      emissive: 0x241a06,
      roughness: 0.36,
      metalness: 0.04,
    });
    const rootCanalMat = new THREE.MeshPhysicalMaterial({
      color: 0xa82e37,
      emissive: 0x1e0608,
      roughness: 0.38,
      metalness: 0.0,
      clearcoat: 0.35,
      envMapIntensity: 0.3,
    });
    disposablesMat.push(pulpChamberMat, pulpTissueMat, veinMat, nerveMat, rootCanalMat);

    // 4. CEMENTUM & ROOT MATERIALS (Matte bone-ivory root surface, distinct roughness vs enamel)
    const cementumBackMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.cementumAlbedo,
      bumpMap: textures.cementumBump,
      bumpScale: 0.018,
      roughness: 0.74,
      metalness: 0.01,
      envMapIntensity: 0.3,
      side: THREE.DoubleSide,
    });
    const cementumFrontMat = cementumBackMat.clone();
    cementumFrontMat.transparent = true;
    cementumFrontMat.opacity = 1.0;
    disposablesMat.push(cementumBackMat, cementumFrontMat);

    // 5. GINGIVA MATERIAL (Healthy stippled coral-rose mucosa)
    const gingivaBackMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.gingivaAlbedo,
      bumpMap: textures.gingivaBump,
      bumpScale: 0.015,
      roughness: 0.44,
      metalness: 0.0,
      clearcoat: 0.34,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.32,
      side: THREE.DoubleSide,
    });
    const gingivaFrontMat = gingivaBackMat.clone();
    gingivaFrontMat.transparent = true;
    gingivaFrontMat.opacity = 1.0;
    disposablesMat.push(gingivaBackMat, gingivaFrontMat);

    // 6. ALVEOLAR BONE & PERIODONTAL LIGAMENT MATERIALS
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.boneAlbedo,
      bumpMap: textures.cementumBump,
      bumpScale: 0.022,
      roughness: 0.86,
      metalness: 0.01,
      envMapIntensity: 0.25,
      transparent: true,
      opacity: 0.94,
    });
    const pdlMat = new THREE.MeshStandardMaterial({
      color: 0xd39d8f,
      emissive: 0x1a0c09,
      roughness: 0.58,
      metalness: 0.0,
      envMapIntensity: 0.25,
    });
    disposablesMat.push(boneMat, pdlMat);

    // --- BUILD ANATOMICAL GROUPS FOR LAYER VISIBILITY & CUTAWAY ANIMATION ---
    const crownGroup = new THREE.Group();
    const internalGroup = new THREE.Group();
    const rootSupportGroup = new THREE.Group();
    const frontCutawayGroup = new THREE.Group();

    toothRootGroup.add(crownGroup, internalGroup, rootSupportGroup, frontCutawayGroup);

    // (A) Posterior Enamel Shell (always visible in crown/all)
    const enamelBackGeo = buildMolarCrownHalf('back', {
      scaleXZ: 1.0,
      scaleY: 1.0,
      cejY: CEJ_Y,
    });
    disposablesGeo.push(enamelBackGeo);
    const enamelBackMesh = new THREE.Mesh(enamelBackGeo, enamelBackMat);
    enamelBackMesh.castShadow = !isSoftwareGl;
    enamelBackMesh.receiveShadow = !isSoftwareGl;
    crownGroup.add(enamelBackMesh);
    registerPartMesh('enamel', enamelBackMesh, enamelBackMat);
    partMaterials.set('crown', [enamelBackMat, enamelFrontMat, enamelWallMat]);

    // (B) Anterior Enamel Shell (slides smoothly forward & fades in Cutaway View)
    const enamelFrontGeo = buildMolarCrownHalf('front', {
      scaleXZ: 1.0,
      scaleY: 1.0,
      cejY: CEJ_Y,
    });
    disposablesGeo.push(enamelFrontGeo);
    const enamelFrontMesh = new THREE.Mesh(enamelFrontGeo, enamelFrontMat);
    enamelFrontMesh.castShadow = !isSoftwareGl;
    enamelFrontMesh.receiveShadow = !isSoftwareGl;
    frontCutawayGroup.add(enamelFrontMesh);
    registerPartMesh('enamel', enamelFrontMesh, enamelFrontMat);

    // (C) Crisp Enamel Cross-Section Rim Wall (visible in Cutaway View)
    const enamelWallGeo = buildEnamelCrossSectionWall(1.0, 1.0, 0.85, 0.84, CEJ_Y);
    disposablesGeo.push(enamelWallGeo);
    const enamelWallMesh = new THREE.Mesh(enamelWallGeo, enamelWallMat);
    crownGroup.add(enamelWallMesh);
    registerPartMesh('enamel', enamelWallMesh, enamelWallMat);

    // (D) Inner Dentin Coronal Shell + Sagittal Cross-Section Face
    const dentinBackGeo = buildMolarCrownHalf('back', {
      scaleXZ: 0.845,
      scaleY: 0.835,
      cejY: CEJ_Y,
      fissureTint: [0.85, 0.75, 0.56],
      baseTint: [0.95, 0.88, 0.72],
    });
    const dentinFaceGeo = buildDentinCrossSectionFace(CEJ_Y);
    disposablesGeo.push(dentinBackGeo, dentinFaceGeo);

    const dentinBackMesh = new THREE.Mesh(dentinBackGeo, dentinMat);
    const dentinFaceMesh = new THREE.Mesh(dentinFaceGeo, dentinCrossMat);
    dentinFaceMesh.renderOrder = 1;
    internalGroup.add(dentinBackMesh, dentinFaceMesh);
    registerPartMesh('dentin', dentinBackMesh, dentinMat);
    registerPartMesh('dentin', dentinFaceMesh, dentinCrossMat);

    // (E) Pulp Chamber Cavity & Living Vascular Pulp + Arterial/Venous/Nerve Filaments
    const pulpChamberGeo = buildPulpChamberGeometry(CEJ_Y);
    disposablesGeo.push(pulpChamberGeo);
    const pulpChamberMesh = new THREE.Mesh(pulpChamberGeo, pulpChamberMat);
    pulpChamberMesh.position.z = 0.008;
    internalGroup.add(pulpChamberMesh);
    registerPartMesh('pulp-chamber', pulpChamberMesh, pulpChamberMat);

    // Sculpted living pulp core nestled inside the darker recessed chamber cavity
    const pulpCoreGeo = pulpChamberGeo.clone();
    pulpCoreGeo.scale(0.76, 0.76, 0.78);
    disposablesGeo.push(pulpCoreGeo);
    const pulpCoreMesh = new THREE.Mesh(pulpCoreGeo, pulpTissueMat);
    pulpCoreMesh.position.set(0, 0.58, 0.048);
    internalGroup.add(pulpCoreMesh);
    registerPartMesh('pulp', pulpCoreMesh, pulpTissueMat);

    // Fine arterial, venous & golden sensory nerve branches rising into mesial & distal pulp horns
    const hornNerveCurves = [
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.02, CEJ_Y + 0.08, 0.095),
        new THREE.Vector3(-0.15, CEJ_Y + 0.36, 0.105),
        new THREE.Vector3(-0.24, CEJ_Y + 0.65, 0.095),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.02, CEJ_Y + 0.08, 0.095),
        new THREE.Vector3(0.15, CEJ_Y + 0.34, 0.105),
        new THREE.Vector3(0.24, CEJ_Y + 0.62, 0.095),
      ]),
    ];
    hornNerveCurves.forEach((curve, idxCurve) => {
      const nerveGeo = new THREE.TubeGeometry(curve, 20, 0.017, 8, false);
      disposablesGeo.push(nerveGeo);
      const nerveMesh = new THREE.Mesh(nerveGeo, nerveMat);
      internalGroup.add(nerveMesh);
      registerPartMesh('pulp', nerveMesh, nerveMat);

      const veinPts = curve
        .getPoints(12)
        .map((p) => new THREE.Vector3(p.x + (idxCurve === 0 ? 0.032 : -0.032), p.y - 0.02, p.z + 0.008));
      const veinGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(veinPts), 16, 0.014, 8, false);
      disposablesGeo.push(veinGeo);
      const veinMesh = new THREE.Mesh(veinGeo, veinMat);
      internalGroup.add(veinMesh);
      registerPartMesh('pulp', veinMesh, veinMat);
    });

    // (F) Dual Curved Root Canals (Mesial & Distal) descending to the apical foramina
    const mesialCanalCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.26, CEJ_Y + 0.06, 0.045),
      new THREE.Vector3(-0.42, CEJ_Y - 0.42, 0.045),
      new THREE.Vector3(-0.46, 1.05, 0.045),
      new THREE.Vector3(-0.43, 0.45, 0.045),
      new THREE.Vector3(-0.40, 0.08, 0.045),
    ]);
    const distalCanalCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.25, CEJ_Y + 0.06, 0.045),
      new THREE.Vector3(0.42, CEJ_Y - 0.44, 0.045),
      new THREE.Vector3(0.46, 1.05, 0.045),
      new THREE.Vector3(0.47, 0.46, 0.045),
      new THREE.Vector3(0.46, 0.08, 0.045),
    ]);

    [mesialCanalCurve, distalCanalCurve].forEach((curve, canalIdx) => {
      const canalGeo = new THREE.TubeGeometry(curve, 32, 0.046, 12, false);
      disposablesGeo.push(canalGeo);
      const canalMesh = new THREE.Mesh(canalGeo, rootCanalMat);
      internalGroup.add(canalMesh);
      registerPartMesh('root-canals', canalMesh, rootCanalMat);

      // Parallel fine golden sensory nerve fibre running inside each root canal
      const offsetPts = curve.getPoints(16).map((p) => new THREE.Vector3(p.x + 0.022, p.y, p.z + 0.036));
      const nerveLineGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(offsetPts), 24, 0.013, 8, false);
      disposablesGeo.push(nerveLineGeo);
      const nerveLineMesh = new THREE.Mesh(nerveLineGeo, nerveMat);
      internalGroup.add(nerveLineMesh);
      registerPartMesh('root-canals', nerveLineMesh, nerveMat);

      // Paired fine blue venule returning down each root canal
      const venPts = curve
        .getPoints(16)
        .map((p) => new THREE.Vector3(p.x + (canalIdx === 0 ? -0.02 : 0.02), p.y, p.z + 0.032));
      const venLineGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(venPts), 24, 0.012, 8, false);
      disposablesGeo.push(venLineGeo);
      const venLineMesh = new THREE.Mesh(venLineGeo, veinMat);
      internalGroup.add(venLineMesh);
      registerPartMesh('root-canals', venLineMesh, veinMat);
    });

    // (G) Anatomical Bifurcated Roots + Root Trunk covered in Cementum (Back + Front halves)
    const rootTrunkBackGeo = buildRootTrunkHalf('back', CEJ_Y);
    const rootTrunkFrontGeo = buildRootTrunkHalf('front', CEJ_Y);
    const mesialBackGeo = buildAnatomicalRootHalf('mesial', 'back', CEJ_Y, 1.0);
    const mesialFrontGeo = buildAnatomicalRootHalf('mesial', 'front', CEJ_Y, 1.0);
    const distalBackGeo = buildAnatomicalRootHalf('distal', 'back', CEJ_Y, 1.0);
    const distalFrontGeo = buildAnatomicalRootHalf('distal', 'front', CEJ_Y, 1.0);
    disposablesGeo.push(
      rootTrunkBackGeo,
      rootTrunkFrontGeo,
      mesialBackGeo,
      mesialFrontGeo,
      distalBackGeo,
      distalFrontGeo,
    );

    const rootBackMeshes = [
      new THREE.Mesh(rootTrunkBackGeo, cementumBackMat),
      new THREE.Mesh(mesialBackGeo, cementumBackMat),
      new THREE.Mesh(distalBackGeo, cementumBackMat),
    ];
    const rootFrontMeshes = [
      new THREE.Mesh(rootTrunkFrontGeo, cementumFrontMat),
      new THREE.Mesh(mesialFrontGeo, cementumFrontMat),
      new THREE.Mesh(distalFrontGeo, cementumFrontMat),
    ];

    rootBackMeshes.forEach((m) => {
      m.castShadow = !isSoftwareGl;
      m.receiveShadow = !isSoftwareGl;
      rootSupportGroup.add(m);
      registerPartMesh('cementum', m, cementumBackMat);
    });
    rootFrontMeshes.forEach((m) => {
      m.castShadow = !isSoftwareGl;
      m.receiveShadow = !isSoftwareGl;
      frontCutawayGroup.add(m);
      registerPartMesh('cementum', m, cementumFrontMat);
    });
    partMaterials.set('root', [cementumBackMat, cementumFrontMat]);

    // (H) Scalloped Healthy Gingiva Collar (Back + Front cutaway half)
    const gingivaBackGeo = buildGingivaHalf('back', CEJ_Y);
    const gingivaFrontGeo = buildGingivaHalf('front', CEJ_Y);
    disposablesGeo.push(gingivaBackGeo, gingivaFrontGeo);

    const gingivaBackMesh = new THREE.Mesh(gingivaBackGeo, gingivaBackMat);
    const gingivaFrontMesh = new THREE.Mesh(gingivaFrontGeo, gingivaFrontMat);
    gingivaBackMesh.receiveShadow = !isSoftwareGl;
    gingivaFrontMesh.receiveShadow = !isSoftwareGl;
    rootSupportGroup.add(gingivaBackMesh);
    frontCutawayGroup.add(gingivaFrontMesh);
    registerPartMesh('gingiva', gingivaBackMesh, gingivaBackMat);
    registerPartMesh('gingiva', gingivaFrontMesh, gingivaFrontMat);

    // (I) Alveolar Bone Socket Cradle (Posterior half visible clearly in cutaway/support)
    const boneSocketGeo = buildAlveolarSocketHalf(CEJ_Y);
    disposablesGeo.push(boneSocketGeo);
    const boneSocketMesh = new THREE.Mesh(boneSocketGeo, boneMat);
    boneSocketMesh.receiveShadow = !isSoftwareGl;
    rootSupportGroup.add(boneSocketMesh);

    // (J) Periodontal Ligament (PDL) Oblique Collagen Fibres bridging Cementum <-> Alveolar Bone
    const pdlGroup = new THREE.Group();
    const pdlFibreGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6);
    disposablesGeo.push(pdlFibreGeo);

    const pdlCount = 36;
    const pdlInstanced = new THREE.InstancedMesh(pdlFibreGeo, pdlMat, pdlCount);
    const dummy = new THREE.Object3D();
    let idx = 0;

    // Outer mesial & distal periodontal spaces (14 per outer wall)
    for (const sideSign of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const t = i / 11; // 0 near apex, 1 near alveolar crest
        const y = 0.24 + t * 1.28;
        const x = sideSign * (0.64 + t * 0.16);
        dummy.position.set(x, y, 0.02);
        dummy.rotation.set(0, 0, sideSign * (Math.PI * 0.34)); // Oblique anatomical fibre angle
        dummy.scale.set(1, 0.9 + (i % 3) * 0.12, 1);
        dummy.updateMatrix();
        pdlInstanced.setMatrixAt(idx++, dummy.matrix);
      }
    }
    // Interradicular furcation fibres (12 fibres)
    for (let i = 0; i < 12; i++) {
      const sideSign = i < 6 ? -1 : 1;
      const localI = i % 6;
      const t = localI / 5;
      const y = 0.32 + t * 0.92;
      const x = sideSign * (0.24 - t * 0.04);
      dummy.position.set(x, y, 0.02);
      dummy.rotation.set(0, 0, -sideSign * (Math.PI * 0.32));
      dummy.scale.set(1, 0.82, 1);
      dummy.updateMatrix();
      pdlInstanced.setMatrixAt(idx++, dummy.matrix);
    }
    pdlInstanced.instanceMatrix.needsUpdate = true;
    pdlInstanced.computeBoundingSphere();
    pdlInstanced.userData.anatomyPartId = 'periodontal-ligament';
    pickableMeshes.push(pdlInstanced);
    partMaterials.set('periodontal-ligament', [pdlMat]);
    pdlGroup.add(pdlInstanced);
    rootSupportGroup.add(pdlGroup);

    // OrbitControls — full 360° rotation + smooth zoom inspection
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = 3.0;
    controls.maxDistance = 11.5;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI * 0.85;
    controls.target.set(...DEFAULT_CAMERA_TARGET);
    controls.update();

    const onControlStart = () => {
      stateRef.current.cameraTransitionActive = false;
      stateRef.current.userInteracted = true;
    };
    controls.addEventListener('start', onControlStart);

    // Zoom button helper synced smoothly through OrbitControls
    zoomActionRef.current = (factor: number) => {
      stateRef.current.cameraTransitionActive = false;
      const offset = _targetCamPos.copy(camera.position).sub(controls.target);
      const nextLen = Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * factor));
      offset.setLength(nextLen);
      camera.position.copy(controls.target).add(offset);
      controls.update();
      requestRender();
    };

    // High-performance throttled Raycaster for direct 3D mesh hover & click inspection
    const raycaster = new THREE.Raycaster();
    let lastHoverTime = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const updateMouseNDC = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 65) return;
      lastHoverTime = now;
      updateMouseNDC(e);
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      const visibleHit = hits.find((h) => h.object.visible && h.object.parent?.visible !== false);
      renderer.domElement.style.cursor = visibleHit ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      const dragDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dragDist > 6) return; // Ignore orbit drag releases
      updateMouseNDC(e);
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      const visibleHit = hits.find((h) => h.object.visible && h.object.parent?.visible !== false);
      if (visibleHit) {
        const partId = visibleHit.object.userData.anatomyPartId as AnatomyPartId | undefined;
        if (partId) {
          handleSelectPart(partId, true);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Animation state variables (smooth exponential damping)
    let currentCutaway = stateRef.current.viewMode === 'cutaway' ? 1 : 0;
    let currentScrollYaw = 0;
    let lastTime = performance.now();
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const highlightEmissive = new THREE.Color(0x3a2d18);
    const defaultEmissiveMap = new Map<THREE.Material, THREE.Color>();
    partMaterials.forEach((mats) => {
      mats.forEach((m) => {
        if (!defaultEmissiveMap.has(m)) {
          defaultEmissiveMap.set(m, m.emissive.clone());
        }
      });
    });

    const projectHotspotsToDOM = () => {
      const w = container.clientWidth || width;
      const h = container.clientHeight || height;
      const mode = stateRef.current.viewMode;
      const filter = stateRef.current.layerFilter;
      const show = stateRef.current.showHotspots;
      const activeIds = new Set(getVisibleHotspotsForMode(mode, filter).map((p) => p.id));

      for (const part of TOOTH_ANATOMY_PARTS) {
        const btn = hotspotDomRefs.current[part.id];
        if (!btn) continue;

        if (!show || !activeIds.has(part.id)) {
          btn.style.opacity = '0';
          btn.style.pointerEvents = 'none';
          continue;
        }

        _projVec.set(part.anchor[0], part.anchor[1], part.anchor[2]);
        _projVec.applyMatrix4(toothRootGroup.matrixWorld);
        _projVec.project(camera);

        const inFront = _projVec.z > -1 && _projVec.z < 1;
        const px = (_projVec.x * 0.5 + 0.5) * w;
        const py = (-_projVec.y * 0.5 + 0.5) * h;
        const inBounds = inFront && px > 24 && px < w - 24 && py > 24 && py < h - 90;

        if (inBounds) {
          btn.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
          btn.style.opacity = '1';
          btn.style.pointerEvents = 'auto';
        } else {
          btn.style.opacity = '0';
          btn.style.pointerEvents = 'none';
        }
      }
    };

    const syncSceneState = (dt: number): boolean => {
      let needsMoreFrames = false;

      // Sync dark/light canvas background & fog seamlessly
      const bgHex = getBgHex(stateRef.current.isDark);
      (scene.background as THREE.Color).setHex(bgHex);
      (scene.fog as THREE.FogExp2).color.setHex(bgHex);
      floorMat.color.setHex(stateRef.current.isDark ? 0x161d1a : 0xede7db);

      // Smooth cutaway transition (front half glides gently forward + dissolves)
      const targetCutaway = stateRef.current.viewMode === 'cutaway' ? 1 : 0;
      const prevCutaway = currentCutaway;
      currentCutaway = isSoftwareGl
        ? targetCutaway
        : THREE.MathUtils.damp(currentCutaway, targetCutaway, 7.5, dt);
      if (Math.abs(currentCutaway - targetCutaway) > 0.004) {
        needsMoreFrames = true;
      } else {
        currentCutaway = targetCutaway;
      }

      frontCutawayGroup.position.z = currentCutaway * 1.15;
      const frontOpacity = Math.max(0, 1 - currentCutaway * 1.25);
      enamelFrontMat.opacity = frontOpacity;
      cementumFrontMat.opacity = frontOpacity;
      gingivaFrontMat.opacity = frontOpacity;
      frontCutawayGroup.visible = frontOpacity > 0.02;

      // Keep cross-section wall crisp when cutaway is open
      enamelWallMesh.visible = currentCutaway > 0.05;

      // Layer isolation filters
      const lf = stateRef.current.layerFilter;
      crownGroup.visible = lf === 'all' || lf === 'crown';
      internalGroup.visible = lf === 'all' || lf === 'internal';
      rootSupportGroup.visible = lf === 'all' || lf === 'supporting';
      if (lf === 'internal') {
        frontCutawayGroup.visible = false;
      } else if (lf === 'crown') {
        cementumFrontMat.opacity = 0;
        gingivaFrontMat.opacity = 0;
      } else if (lf === 'supporting') {
        enamelFrontMat.opacity = 0;
      }

      // Highlight selected anatomical component cleanly with warm champagne emissive lift
      const activeId = stateRef.current.selectedPartId;
      partMaterials.forEach((mats, partId) => {
        const isActive = partId === activeId;
        mats.forEach((mat) => {
          const base = defaultEmissiveMap.get(mat);
          if (!base) return;
          if (isActive) {
            mat.emissive.copy(base).add(highlightEmissive);
          } else {
            mat.emissive.copy(base);
          }
        });
      });

      // Subtle scroll-linked inspection yaw before manual orbit
      const targetYaw = stateRef.current.userInteracted ? currentScrollYaw : stateRef.current.scrollYawOffset;
      currentScrollYaw = isSoftwareGl
        ? targetYaw
        : THREE.MathUtils.damp(currentScrollYaw, targetYaw, 6, dt);
      if (Math.abs(currentScrollYaw - targetYaw) > 0.002) {
        needsMoreFrames = true;
      }
      toothRootGroup.rotation.y = currentScrollYaw;

      // Smooth damped camera focus transition
      if (stateRef.current.cameraTransitionActive) {
        _targetCamPos.set(...stateRef.current.targetCamPos);
        _targetLookAt.set(...stateRef.current.targetLookAt);

        if (isSoftwareGl) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetLookAt);
          stateRef.current.cameraTransitionActive = false;
        } else {
          const t = 1 - Math.exp(-6.5 * dt);
          camera.position.lerp(_targetCamPos, t);
          controls.target.lerp(_targetLookAt, t);
          if (
            camera.position.distanceTo(_targetCamPos) < 0.015 &&
            controls.target.distanceTo(_targetLookAt) < 0.015
          ) {
            camera.position.copy(_targetCamPos);
            controls.target.copy(_targetLookAt);
            stateRef.current.cameraTransitionActive = false;
          } else {
            needsMoreFrames = true;
          }
        }
      }

      const controlsMoved = controls.update();
      if (controlsMoved && !isSoftwareGl) {
        needsMoreFrames = true;
      }

      toothRootGroup.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      projectHotspotsToDOM();

      return needsMoreFrames || Math.abs(prevCutaway - currentCutaway) > 0.001;
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        const keepGoing = syncSceneState(dt);
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || keepGoing)) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    const onContextRestored = () => requestRender();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    resizeObserver.observe(container);

    // Pre-warm shaders on hardware GPUs (skipped on software WebGL)
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Initial render
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      disposablesGeo.forEach((g) => g.dispose());
      disposablesMat.forEach((m) => m.dispose());
      floorMesh.geometry.dispose();
      floorMat.dispose();
      shadowDisc.geometry.dispose();
      (shadowDisc.material as THREE.Material).dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [handleSelectPart]);

  // Keep a derived list for accessible hotspot button rendering
  const hotspotItems: ProjectedHotspot[] = useMemo(
    () =>
      TOOTH_ANATOMY_PARTS.map((part) => ({
        id: part.id,
        order: part.order,
        name: part.name,
        x: 0,
        y: 0,
        visible: visibleHotspots.some((v) => v.id === part.id),
      })),
    [visibleHotspots],
  );

  return (
    <section
      id="atelier-3d"
      ref={sectionRef}
      data-testid="threejs-atelier-section"
      data-view-mode={viewMode}
      data-selected-anatomy={selectedPartId}
      className="theme-surface relative scroll-mt-16 w-full border-y border-[#1C201E]/10 dark:border-[#F4EFE6]/10 bg-[#F2EDE3] dark:bg-[#131917]"
    >
      {/* Editorial Section Header Strip */}
      <div className="mx-auto max-w-7xl px-6 pt-10 pb-5 lg:px-10 lg:pt-12">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium tracking-wide text-[#9A7E56] dark:text-[#CDB186]">
              Interactive 3D Dental Anatomy
            </p>
            <h2
              className="mt-2 font-editorial text-4xl font-normal tracking-tight text-[#1C201E] dark:text-[#F4EFE6] sm:text-5xl"
              style={{ textWrap: 'balance' }}
            >
              Inside the Architecture of a Human Molar
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[#4C524F] dark:text-[#B9BFB9] lg:col-span-5">
            Orbit 360°, zoom into occlusal grooves and root canals, switch between external and
            sagittal cutaway views, and select any of the ten anatomical structures to inspect how
            healthy enamel, dentin, pulp, and supporting tissues work together.
          </p>
        </div>
      </div>

      {/* Architectural Split: Unobstructed 3D Medical Stage (Left/Center) + 10-Part Clinical Atlas (Right) */}
      <div className="mx-auto max-w-7xl px-6 pb-14 lg:px-10 lg:pb-16">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* LEFT: Unobstructed 3D Anatomical Viewport + Collapsible Bottom Dock */}
          <div className="relative flex flex-col border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#E9E3D7] dark:bg-[#111715] lg:col-span-8">
            <div className="relative h-[500px] sm:h-[550px] lg:h-[590px] w-full overflow-hidden">
              {/* Isolated WebGL Canvas Container */}
              <div
                ref={canvasMountRef}
                data-testid="threejs-canvas-container"
                className="h-full w-full cursor-grab active:cursor-grabbing"
              />

              {/* Subtle Top-Left Instruction Cue (no floating card clutter) */}
              <div className="pointer-events-none absolute top-4 left-5 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#545A57] dark:text-[#AEB5B0]">
                <span className="font-medium text-[#1C201E] dark:text-[#F4EFE6]">
                  Mandibular First Molar
                </span>
                <span aria-hidden="true">·</span>
                <span>Drag to rotate 360°</span>
                <span aria-hidden="true" className="hidden sm:inline">
                  ·
                </span>
                <span className="hidden sm:inline">Scroll or pinch to zoom</span>
              </div>

              {/* Subtle Top-Right Zoom Utility Buttons (solid backing, zero backdrop-filter over WebGL) */}
              <div className="absolute top-4 right-4 z-10 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => zoomActionRef.current(0.84)}
                  aria-label="Zoom in on 3D tooth"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-[#1C201E]/15 dark:border-[#F4EFE6]/15 bg-[#FBF9F4]/95 dark:bg-[#19221E]/95 text-[#1C201E] dark:text-[#F4EFE6] transition-colors hover:border-[#1B3B30] dark:hover:border-[#CDB186] cursor-pointer"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => zoomActionRef.current(1.18)}
                  aria-label="Zoom out on 3D tooth"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-[#1C201E]/15 dark:border-[#F4EFE6]/15 bg-[#FBF9F4]/95 dark:bg-[#19221E]/95 text-[#1C201E] dark:text-[#F4EFE6] transition-colors hover:border-[#1B3B30] dark:hover:border-[#CDB186] cursor-pointer"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
              </div>

              {/* Projected Interactive 3D Anatomical Hotspots */}
              <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
                {hotspotItems.map((hp) => {
                  const isSelected = selectedPartId === hp.id;
                  return (
                    <button
                      key={hp.id}
                      ref={(el) => {
                        hotspotDomRefs.current[hp.id] = el;
                      }}
                      type="button"
                      onClick={() => handleSelectPart(hp.id, true)}
                      aria-label={`Inspect ${hp.name}`}
                      aria-pressed={isSelected}
                      style={{ opacity: 0 }}
                      className={`group absolute top-0 left-0 flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[11px] font-medium shadow-sm transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'z-20 border-[#1B3B30] bg-[#1B3B30] text-[#F8F5EE] dark:border-[#CDB186] dark:bg-[#CDB186] dark:text-[#111614]'
                          : 'z-10 border-[#1C201E]/20 bg-[#FCFBF8]/95 text-[#1C201E] hover:border-[#1B3B30] dark:border-[#F4EFE6]/20 dark:bg-[#18201D]/95 dark:text-[#F4EFE6] dark:hover:border-[#CDB186]'
                      }`}
                    >
                      <span className="font-mono text-[10px] tabular-nums opacity-80">
                        {hp.order < 10 ? `0${hp.order}` : hp.order}
                      </span>
                      <span className="hidden sm:inline">{hp.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Unified Collapsible Bottom Control Dock (ZERO backdrop-filter over WebGL) */}
              <div className="absolute bottom-4 left-1/2 z-20 w-[94%] max-w-[740px] -translate-x-1/2">
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setDockCollapsed((c) => !c)}
                    className="inline-flex items-center gap-1.5 rounded-t-sm border border-b-0 border-[#1C201E]/15 dark:border-[#F4EFE6]/15 bg-[#FCFBF8]/96 dark:bg-[#18201D]/96 px-3.5 py-1 text-[11px] font-medium text-[#1C201E] dark:text-[#F4EFE6] cursor-pointer"
                  >
                    {dockCollapsed ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" />
                        <span>Show Controls (H)</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" />
                        <span>Hide Controls (H)</span>
                      </>
                    )}
                  </button>
                </div>

                {!dockCollapsed && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#1C201E]/15 dark:border-[#F4EFE6]/15 bg-[#FCFBF8]/97 dark:bg-[#18201D]/97 px-4 py-3 shadow-md">
                    {/* External vs Cutaway Switch */}
                    <div
                      role="group"
                      aria-label="Tooth View Mode"
                      className="flex items-center gap-1 rounded-sm border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#F3EEE4] dark:bg-[#121815] p-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => setViewMode('external')}
                        className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          viewMode === 'external'
                            ? 'bg-[#1B3B30] text-[#F8F5EE] dark:bg-[#CDB186] dark:text-[#111614]'
                            : 'text-[#4C524F] hover:text-[#1C201E] dark:text-[#B9BFB9] dark:hover:text-[#F4EFE6]'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>External</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('cutaway')}
                        className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          viewMode === 'cutaway'
                            ? 'bg-[#1B3B30] text-[#F8F5EE] dark:bg-[#CDB186] dark:text-[#111614]'
                            : 'text-[#4C524F] hover:text-[#1C201E] dark:text-[#B9BFB9] dark:hover:text-[#F4EFE6]'
                        }`}
                      >
                        <Scissors className="h-3.5 w-3.5" />
                        <span>Cutaway</span>
                      </button>
                    </div>

                    {/* Layer Focus Controls */}
                    <div
                      role="group"
                      aria-label="Anatomical Layer Filter"
                      className="flex flex-wrap items-center gap-1"
                    >
                      {(
                        [
                          { id: 'all', label: 'All Layers' },
                          { id: 'crown', label: 'Crown' },
                          { id: 'internal', label: 'Internal' },
                          { id: 'supporting', label: 'Roots & Gum' },
                        ] as const
                      ).map((layer) => (
                        <button
                          key={layer.id}
                          type="button"
                          onClick={() => {
                            setLayerFilter(layer.id);
                            if (layer.id === 'internal') setViewMode('cutaway');
                          }}
                          className={`rounded-sm px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            layerFilter === layer.id
                              ? 'bg-[#1B3B30]/12 text-[#1B3B30] dark:bg-[#CDB186]/20 dark:text-[#CDB186]'
                              : 'text-[#59605C] hover:text-[#1C201E] dark:text-[#AEB5B0] dark:hover:text-[#F4EFE6]'
                          }`}
                        >
                          {layer.label}
                        </button>
                      ))}
                    </div>

                    {/* Hotspots & Reset */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowHotspots((s) => !s)}
                        className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          showHotspots
                            ? 'border-[#1B3B30]/35 bg-[#1B3B30]/8 text-[#1B3B30] dark:border-[#CDB186]/45 dark:bg-[#CDB186]/15 dark:text-[#CDB186]'
                            : 'border-[#1C201E]/15 text-[#59605C] dark:border-[#F4EFE6]/15 dark:text-[#AEB5B0]'
                        }`}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>Labels</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleResetView}
                        aria-label="Reset 3D tooth camera"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-[#1C201E]/15 dark:border-[#F4EFE6]/15 text-[#4C524F] dark:text-[#C4CAC4] hover:border-[#1B3B30] dark:hover:border-[#CDB186] cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: Calm Editorial 10-Part Tooth Anatomy Guide & Active Explanation */}
          <div className="theme-surface flex flex-col justify-between border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#FCFBF8] dark:bg-[#171E1B] p-6 lg:col-span-4">
            <div>
              {/* Animated Active Structure Explanation */}
              <div className="border-b border-[#1C201E]/10 dark:border-[#F4EFE6]/10 pb-5">
                <div className="flex items-center justify-between gap-2 text-xs text-[#737874] dark:text-[#A4ACA6]">
                  <span className="font-mono tabular-nums text-[#9A7E56] dark:text-[#CDB186]">
                    Structure {selectedPart.order < 10 ? `0${selectedPart.order}` : selectedPart.order} / 10
                  </span>
                  <span>{selectedPart.region}</span>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={selectedPart.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    data-testid="active-anatomy-card"
                  >
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="h-3 w-3 shrink-0 rounded-full border border-[#1C201E]/25 dark:border-[#F4EFE6]/25"
                        style={{ backgroundColor: selectedPart.swatchHex }}
                      />
                      <h3 className="font-editorial text-3xl font-normal text-[#1C201E] dark:text-[#F4EFE6]">
                        {selectedPart.name}
                      </h3>
                    </div>

                    <p className="mt-2 text-sm font-semibold text-[#1B3B30] dark:text-[#CDB186]">
                      {selectedPart.shortSummary}
                    </p>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#4C524F] dark:text-[#BFC5C0]">
                      {selectedPart.clinicalDetail}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Complete 10-Component Interactive Anatomy Index */}
              <div className="mt-5">
                <p className="text-xs font-medium text-[#737874] dark:text-[#A4ACA6]">
                  Select any anatomical component to inspect
                </p>
                <div
                  role="listbox"
                  aria-label="Tooth Anatomy Components"
                  className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1 max-h-[300px] overflow-y-auto pr-1"
                >
                  {TOOTH_ANATOMY_PARTS.map((part) => {
                    const active = part.id === selectedPartId;
                    return (
                      <button
                        key={part.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => handleSelectPart(part.id, true)}
                        className={`flex items-center justify-between gap-3 rounded-sm border px-3 py-2 text-left transition-colors duration-150 cursor-pointer ${
                          active
                            ? 'border-[#1B3B30] bg-[#1B3B30] text-[#F8F5EE] dark:border-[#CDB186] dark:bg-[#CDB186] dark:text-[#111614]'
                            : 'border-[#1C201E]/10 bg-[#F8F5EE]/70 text-[#1C201E] hover:border-[#B89B72] dark:border-[#F4EFE6]/10 dark:bg-[#121815] dark:text-[#F4EFE6] dark:hover:border-[#CDB186]/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`font-mono text-[11px] tabular-nums shrink-0 ${
                              active
                                ? 'text-[#CDB186] dark:text-[#1B3B30]'
                                : 'text-[#9A7E56] dark:text-[#CDB186]'
                            }`}
                          >
                            {part.order < 10 ? `0${part.order}` : part.order}
                          </span>
                          <span className="truncate text-xs font-medium">{part.name}</span>
                        </div>
                        <span
                          className={`shrink-0 text-[11px] ${
                            active
                              ? 'text-[#F8F5EE]/80 dark:text-[#111614]/80'
                              : 'text-[#737874] dark:text-[#98A09A]'
                          }`}
                        >
                          {part.requiresCutaway ? 'Cutaway' : 'Surface'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 pt-5">
              <button
                type="button"
                onClick={onBookConsult}
                className="group inline-flex w-full items-center justify-between rounded-sm bg-[#1B3B30] px-5 py-3 text-xs font-medium tracking-wide text-[#F8F5EE] transition-all duration-200 hover:bg-[#142D24] dark:bg-[#CDB186] dark:text-[#111614] dark:hover:bg-[#DBC29A] cursor-pointer"
              >
                <span>Schedule a Diagnostic Consultation</span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
