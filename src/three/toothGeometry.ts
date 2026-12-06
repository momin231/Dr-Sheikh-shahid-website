import * as THREE from 'three';
import { evaluateMolarCuspHeight } from '../shared/toothAnatomy';

export interface AnatomyTextureSet {
  enamelAlbedo: THREE.CanvasTexture;
  enamelBump: THREE.CanvasTexture;
  dentinAlbedo: THREE.CanvasTexture;
  cementumAlbedo: THREE.CanvasTexture;
  cementumBump: THREE.CanvasTexture;
  gingivaAlbedo: THREE.CanvasTexture;
  gingivaBump: THREE.CanvasTexture;
  boneAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates zero-dependency, high-resolution procedural medical textures
 * with calibrated SRGB color space on albedo maps and linear data on bump maps.
 */
export function createAnatomyTextures(maxAnisotropy: number): AnatomyTextureSet {
  const configureTex = (
    canvas: HTMLCanvasElement,
    isColor: boolean,
    repeatX = 1,
    repeatY = 1,
  ): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  // 1. Enamel Albedo: realistic warm cervical dentin shine-through -> natural ivory -> pearlescent cuspal edge
  const enamelColorCanvas = document.createElement('canvas');
  enamelColorCanvas.width = 512;
  enamelColorCanvas.height = 512;
  const eCtx = enamelColorCanvas.getContext('2d');
  if (eCtx) {
    const grad = eCtx.createLinearGradient(0, 512, 0, 0);
    grad.addColorStop(0.0, '#D2BF9C'); // Authentic warm cervical chroma near CEJ
    grad.addColorStop(0.24, '#E5DAC3'); // Lower crown warm ivory
    grad.addColorStop(0.62, '#F1ECE0'); // Natural mineralized enamel body
    grad.addColorStop(1.0, '#F9F6EE'); // Subtle translucent cuspal highlight
    eCtx.fillStyle = grad;
    eCtx.fillRect(0, 0, 512, 512);

    // Subtle organic horizontal perikymata mineralization bands
    for (let y = 0; y < 512; y += 3) {
      const alpha = 0.032 + Math.sin(y * 0.22) * 0.015;
      eCtx.fillStyle = y % 6 === 0 ? `rgba(182, 165, 134, ${alpha})` : `rgba(255, 252, 244, ${alpha})`;
      eCtx.fillRect(0, y, 512, 1.5);
    }
    // Delicate vertical enamel prism micro-striations
    for (let x = 0; x < 512; x += 5) {
      const v = (x * 29) % 17;
      eCtx.fillStyle = `rgba(205, 193, 170, ${0.028 + v * 0.0018})`;
      eCtx.fillRect(x, 0, 1.5, 512);
    }
  }
  const enamelAlbedo = configureTex(enamelColorCanvas, true, 1, 1);

  // 2. Enamel Micro-Perikymata Bump
  const enamelBumpCanvas = document.createElement('canvas');
  enamelBumpCanvas.width = 256;
  enamelBumpCanvas.height = 256;
  const ebCtx = enamelBumpCanvas.getContext('2d');
  if (ebCtx) {
    ebCtx.fillStyle = '#808080';
    ebCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const val = Math.round(128 + Math.sin(y * 0.55) * 18 + Math.cos(y * 0.17) * 8);
      ebCtx.fillStyle = `rgb(${val},${val},${val})`;
      ebCtx.fillRect(0, y, 256, 1.5);
    }
  }
  const enamelBump = configureTex(enamelBumpCanvas, false, 2, 2);

  // 3. Dentin Albedo: rich golden-ochre structural dentin with crisp radiating dentinal tubules
  const dentinCanvas = document.createElement('canvas');
  dentinCanvas.width = 512;
  dentinCanvas.height = 512;
  const dCtx = dentinCanvas.getContext('2d');
  if (dCtx) {
    const grad = dCtx.createRadialGradient(256, 280, 24, 256, 256, 260);
    grad.addColorStop(0.0, '#C9A768');
    grad.addColorStop(0.5, '#DEC28B');
    grad.addColorStop(1.0, '#E9D6AC');
    dCtx.fillStyle = grad;
    dCtx.fillRect(0, 0, 512, 512);

    // Distinct radiating S-curved dentinal tubule lines for medical cross-section clarity
    dCtx.strokeStyle = 'rgba(138, 106, 56, 0.28)';
    dCtx.lineWidth = 1.4;
    for (let i = 0; i < 140; i++) {
      const angle = (i / 140) * Math.PI * 2;
      dCtx.beginPath();
      dCtx.moveTo(256 + Math.cos(angle) * 24, 256 + Math.sin(angle) * 24);
      dCtx.quadraticCurveTo(
        256 + Math.cos(angle + 0.14) * 130,
        256 + Math.sin(angle + 0.14) * 130,
        256 + Math.cos(angle) * 255,
        256 + Math.sin(angle) * 255,
      );
      dCtx.stroke();
    }
  }
  const dentinAlbedo = configureTex(dentinCanvas, true, 1, 1);

  // 4. Cementum Albedo & Bump: matte warm cellular root covering (clearly distinct from glossy enamel)
  const cemCanvas = document.createElement('canvas');
  cemCanvas.width = 256;
  cemCanvas.height = 256;
  const cCtx = cemCanvas.getContext('2d');
  if (cCtx) {
    const grad = cCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#D4C29D');
    grad.addColorStop(0.5, '#C7B289');
    grad.addColorStop(1, '#B89F74');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 280; i++) {
      const x = (i * 53) % 256;
      const y = (i * 79) % 256;
      const w = 1 + (i % 3);
      const h = 8 + (i % 18);
      cCtx.fillStyle = i % 2 === 0 ? 'rgba(130, 108, 72, 0.22)' : 'rgba(242, 232, 210, 0.18)';
      cCtx.fillRect(x, y, w, h);
    }
  }
  const cementumAlbedo = configureTex(cemCanvas, true, 2, 2);

  const cemBumpCanvas = document.createElement('canvas');
  cemBumpCanvas.width = 256;
  cemBumpCanvas.height = 256;
  const cbCtx = cemBumpCanvas.getContext('2d');
  if (cbCtx) {
    cbCtx.fillStyle = '#808080';
    cbCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 360; i++) {
      const x = (i * 61) % 256;
      const y = (i * 37) % 256;
      const v = 104 + (i % 48);
      cbCtx.fillStyle = `rgb(${v},${v},${v})`;
      cbCtx.fillRect(x, y, 2, 10 + (i % 14));
    }
  }
  const cementumBump = configureTex(cemBumpCanvas, false, 2, 2);

  // 5. Gingiva Albedo & Stippled Bump: realistic coral-rose keratinised mucosa
  const gingCanvas = document.createElement('canvas');
  gingCanvas.width = 256;
  gingCanvas.height = 256;
  const gCtx = gingCanvas.getContext('2d');
  if (gCtx) {
    const grad = gCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#CC7E81'); // Free gingival margin
    grad.addColorStop(0.45, '#BC6B6F'); // Attached stippled gingiva
    grad.addColorStop(1, '#A5565D'); // Deeper alveolar mucosa
    gCtx.fillStyle = grad;
    gCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 480; i++) {
      const x = (i * 47) % 256;
      const y = (i * 83) % 256;
      gCtx.fillStyle = i % 3 === 0 ? 'rgba(235, 175, 175, 0.16)' : 'rgba(128, 52, 58, 0.16)';
      gCtx.beginPath();
      gCtx.arc(x, y, 1.4 + (i % 2), 0, Math.PI * 2);
      gCtx.fill();
    }
  }
  const gingivaAlbedo = configureTex(gingCanvas, true, 2, 1);

  const gingBumpCanvas = document.createElement('canvas');
  gingBumpCanvas.width = 256;
  gingBumpCanvas.height = 256;
  const gbCtx = gingBumpCanvas.getContext('2d');
  if (gbCtx) {
    gbCtx.fillStyle = '#828282';
    gbCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 620; i++) {
      const x = (i * 71) % 256;
      const y = (i * 29) % 256;
      gbCtx.fillStyle = i % 2 === 0 ? '#686868' : '#9c9c9c';
      gbCtx.beginPath();
      gbCtx.arc(x, y, 1.6, 0, Math.PI * 2);
      gbCtx.fill();
    }
  }
  const gingivaBump = configureTex(gingBumpCanvas, false, 3, 2);

  // 6. Alveolar Bone Albedo: distinct porous trabecular jawbone
  const boneCanvas = document.createElement('canvas');
  boneCanvas.width = 256;
  boneCanvas.height = 256;
  const bCtx = boneCanvas.getContext('2d');
  if (bCtx) {
    bCtx.fillStyle = '#D3C3A8';
    bCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 520; i++) {
      const x = (i * 43) % 256;
      const y = (i * 97) % 256;
      const r = 1.6 + (i % 4);
      bCtx.fillStyle = i % 3 === 0 ? 'rgba(132, 112, 84, 0.36)' : 'rgba(244, 236, 222, 0.28)';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  }
  const boneAlbedo = configureTex(boneCanvas, true, 2, 2);

  // 7. Radial Contact Shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d');
  if (sCtx) {
    const grad = sCtx.createRadialGradient(128, 128, 14, 128, 128, 124);
    grad.addColorStop(0, 'rgba(18, 28, 23, 0.42)');
    grad.addColorStop(0.5, 'rgba(18, 28, 23, 0.16)');
    grad.addColorStop(1, 'rgba(18, 28, 23, 0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 256, 256);
  }
  const contactShadow = configureTex(shadowCanvas, true, 1, 1);

  return {
    enamelAlbedo,
    enamelBump,
    dentinAlbedo,
    cementumAlbedo,
    cementumBump,
    gingivaAlbedo,
    gingivaBump,
    boneAlbedo,
    contactShadow,
    dispose: () => {
      enamelAlbedo.dispose();
      enamelBump.dispose();
      dentinAlbedo.dispose();
      cementumAlbedo.dispose();
      cementumBump.dispose();
      gingivaAlbedo.dispose();
      gingivaBump.dispose();
      boneAlbedo.dispose();
      contactShadow.dispose();
    },
  };
}

/**
 * Evaluates a point on the anatomical molar crown surface given:
 * - angle theta in [-PI, PI] (z >= 0 is anterior/buccal cutaway half, z <= 0 is posterior half)
 * - vertical parameter v in [0, 1] (0 = CEJ cervical line, 0.72 = occlusal rim, 1 = occlusal center)
 * - scale factors allowing the same organic surface equation to generate outer Enamel and inner Dentin!
 */
function sampleMolarCrownPoint(
  theta: number,
  v: number,
  scaleXZ: number,
  scaleY: number,
  cejY: number,
  includeCuspColorWeight = false,
): { x: number; y: number; z: number; grooveFactor: number } {
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  // Superellipse rounded-rectangular molar cross-section (mandibular 1st molar is wider mesiodistally than buccolingually)
  const p = 2.65;
  const superNorm = Math.pow(Math.pow(Math.abs(cosT), p) + Math.pow(Math.abs(sinT), p), -1 / p);
  const lingualTaper = sinT < 0 ? 0.94 : 1.0; // Lingual side slightly narrower than buccal
  const baseRx = 1.08 * scaleXZ;
  const baseRz = 0.88 * scaleXZ * lingualTaper;

  // Vertical anatomical crown profile:
  // v in [0..0.72]: axial walls (cervical constriction -> height of contour bulge -> gentle occlusal convergence)
  // v in [0.72..1.0]: occlusal table closing smoothly into the sculpted 4-cusp topography
  let radialProfile: number;
  let yBase: number;
  let occlusalBlend = 0;

  if (v <= 0.72) {
    const t = v / 0.72; // 0 at CEJ, 1 at cusp rim
    // Cervical constriction (0.76) -> bulge at height of contour (1.03 at t=0.4) -> slight convergence (0.87 at rim)
    const bulge = Math.sin(t * Math.PI) * 0.25;
    radialProfile = 0.75 + bulge + t * 0.11;

    // Gentle buccal & lingual developmental grooves running vertically along the axial walls
    const axialGroove =
      0.042 * Math.exp(-Math.pow(cosT / 0.19, 2)) * Math.sin(t * Math.PI) * Math.pow(t, 0.8);
    radialProfile -= axialGroove;

    // Scalloped CEJ wave (curves slightly higher on mesial/distal proximal surfaces)
    const cejWave = 0.065 * Math.cos(2 * theta) * (1 - t);
    yBase = cejY + (t * 1.18 + cejWave) * scaleY;
    occlusalBlend = Math.max(0, (t - 0.55) / 0.45);
  } else {
    const u = (v - 0.72) / 0.28; // 0 at rim, 1 at center fossa
    // Smooth closure toward center
    radialProfile = 0.86 * (1 - u);
    yBase = cejY + 1.18 * scaleY;
    occlusalBlend = 1.0;
  }

  const nx = cosT * superNorm * radialProfile;
  const nz = sinT * superNorm * radialProfile;

  // Apply realistic 4-cusp + central fossa + developmental grooves on the occlusal region
  const cuspElevation = evaluateMolarCuspHeight(nx, nz) * scaleY;
  const y = yBase + cuspElevation * (occlusalBlend * occlusalBlend);

  const x = nx * baseRx;
  const z = nz * baseRz;

  // Groove factor used for subtle warm anatomical shading in the occlusal fossa/fissures
  const grooveFactor =
    occlusalBlend > 0.65 ? Math.max(0, Math.min(1, (-cuspElevation / scaleY + 0.08) * 3.1)) : 0;

  return { x, y, z, grooveFactor: includeCuspColorWeight ? grooveFactor : 0 };
}

/**
 * Builds one anatomical half of the molar crown (either 'back' where z <= 0 or 'front' where z >= 0).
 * Includes vertex colors for subtle warm fissure occlusion & cervical translucency gradients.
 */
export function buildMolarCrownHalf(
  half: 'back' | 'front',
  options: {
    scaleXZ: number;
    scaleY: number;
    cejY: number;
    radialSegs?: number;
    verticalSegs?: number;
    fissureTint?: [number, number, number];
    baseTint?: [number, number, number];
  },
): THREE.BufferGeometry {
  const {
    scaleXZ,
    scaleY,
    cejY,
    radialSegs = 40,
    verticalSegs = 36,
    fissureTint = [0.68, 0.58, 0.44],
    baseTint = [0.97, 0.95, 0.90],
  } = options;

  // Back half spans theta in [-PI, 0] (sin(theta) <= 0 => z <= 0)
  // Front half spans theta in [0, PI] (sin(theta) >= 0 => z >= 0)
  const thetaStart = half === 'back' ? -Math.PI : 0;
  const thetaSpan = Math.PI;

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= verticalSegs; iv++) {
    const v = iv / verticalSegs;
    // Subtle anatomical cervical warm tint near the gumline (CEJ)
    const cervicalFactor = v < 0.28 ? (1 - v / 0.28) * 0.28 : 0;
    for (let ir = 0; ir <= radialSegs; ir++) {
      const u = ir / radialSegs;
      const theta = thetaStart + u * thetaSpan;
      const pt = sampleMolarCrownPoint(theta, v, scaleXZ, scaleY, cejY, true);

      // Snap exact seam vertices cleanly to z = 0 for crisp sagittal section alignment
      const z = ir === 0 || ir === radialSegs ? 0 : pt.z;
      positions.push(pt.x, pt.y, z);
      uvs.push(u, v);

      const g = Math.min(0.85, pt.grooveFactor * 0.78 + cervicalFactor);
      colors.push(
        baseTint[0] * (1 - g) + fissureTint[0] * g,
        baseTint[1] * (1 - g) + fissureTint[1] * g,
        baseTint[2] * (1 - g) + fissureTint[2] * g,
      );
    }
  }

  const stride = radialSegs + 1;
  for (let iv = 0; iv < verticalSegs; iv++) {
    for (let ir = 0; ir < radialSegs; ir++) {
      const a = iv * stride + ir;
      const b = a + 1;
      const c = (iv + 1) * stride + ir;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the crisp sagittal cross-section face (z = 0) of the Enamel cap
 * between the outer enamel outline and the inner dentinoenamel junction (DEJ),
 * so cutaway mode reveals authentic enamel wall thickness!
 */
export function buildEnamelCrossSectionWall(
  outerScaleXZ: number,
  outerScaleY: number,
  innerScaleXZ: number,
  innerScaleY: number,
  cejY: number,
  steps = 32,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Build left profile (theta = -PI, x < 0) up to occlusal center, then right profile (theta = 0, x > 0) back down
  const outerPts: Array<[number, number]> = [];
  const innerPts: Array<[number, number]> = [];

  for (let i = 0; i <= steps; i++) {
    const v = i / steps;
    const o = sampleMolarCrownPoint(-Math.PI, v, outerScaleXZ, outerScaleY, cejY);
    const inn = sampleMolarCrownPoint(-Math.PI, v, innerScaleXZ, innerScaleY, cejY);
    outerPts.push([o.x, o.y]);
    innerPts.push([inn.x, inn.y]);
  }
  for (let i = steps - 1; i >= 0; i--) {
    const v = i / steps;
    const o = sampleMolarCrownPoint(0, v, outerScaleXZ, outerScaleY, cejY);
    const inn = sampleMolarCrownPoint(0, v, innerScaleXZ, innerScaleY, cejY);
    outerPts.push([o.x, o.y]);
    innerPts.push([inn.x, inn.y]);
  }

  const total = outerPts.length;
  for (let i = 0; i < total; i++) {
    const u = i / (total - 1);
    positions.push(outerPts[i][0], outerPts[i][1], 0.002);
    uvs.push(u, 1);
    positions.push(innerPts[i][0], innerPts[i][1], 0.002);
    uvs.push(u, 0);
  }

  for (let i = 0; i < total - 1; i++) {
    const o0 = i * 2;
    const i0 = i * 2 + 1;
    const o1 = (i + 1) * 2;
    const i1 = (i + 1) * 2 + 1;
    indices.push(o0, i0, o1);
    indices.push(o1, i0, i1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the flat sagittal cross-section face (z = 0) of the inner Dentin core
 * covering both the crown dentin and bifurcated roots, with a clean central recess
 * where the Pulp Chamber & Root Canals sit prominently in front!
 */
export function buildDentinCrossSectionFace(cejY: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();

  // Trace inner DEJ crown profile from left CEJ -> over crown -> right CEJ
  const steps = 26;
  const startPt = sampleMolarCrownPoint(-Math.PI, 0, 0.85, 0.84, cejY);
  shape.moveTo(startPt.x, startPt.y);

  for (let i = 1; i <= steps; i++) {
    const pt = sampleMolarCrownPoint(-Math.PI, i / steps, 0.85, 0.84, cejY);
    shape.lineTo(pt.x, pt.y);
  }
  for (let i = steps - 1; i >= 0; i--) {
    const pt = sampleMolarCrownPoint(0, i / steps, 0.85, 0.84, cejY);
    shape.lineTo(pt.x, pt.y);
  }

  // Right (Distal) root outer contour down to apex
  shape.bezierCurveTo(0.76, cejY - 0.35, 0.72, 1.05, 0.56, 0.2);
  shape.quadraticCurveTo(0.47, 0.04, 0.36, 0.22);
  // Distal root inner wall up to furcation arch
  shape.bezierCurveTo(0.28, 0.82, 0.22, 1.38, 0.0, 1.48);
  // Mesial root inner wall down to apex
  shape.bezierCurveTo(-0.2, 1.38, -0.24, 0.82, -0.32, 0.2);
  shape.quadraticCurveTo(-0.44, 0.02, -0.56, 0.22);
  // Mesial root outer wall back up to left CEJ
  shape.bezierCurveTo(-0.74, 0.98, -0.78, cejY - 0.35, startPt.x, startPt.y);

  const geo = new THREE.ShapeGeometry(shape, 20);
  // Normalize UVs cleanly across bounding box for radial dentin tubule texture
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x);
    uvs[i * 2 + 1] = (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.translate(0, 0, -0.004);
  return geo;
}

/**
 * Builds a realistic tapering, gently curved molar root (mesial or distal)
 * split into 'back' (z <= 0) or 'front' (z >= 0) halves for seamless cutaway animation.
 */
export function buildAnatomicalRootHalf(
  side: 'mesial' | 'distal',
  half: 'back' | 'front',
  cejY: number,
  radiusScale = 1.0,
): THREE.BufferGeometry {
  const isMesial = side === 'mesial';
  const sign = isMesial ? -1 : 1;

  // Spine curve from root trunk beneath CEJ down to gently curving anatomical apex
  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(sign * 0.34, cejY + 0.04, 0),
    new THREE.Vector3(sign * 0.43, cejY - 0.45, 0),
    new THREE.Vector3(sign * 0.46, 1.05, 0),
    new THREE.Vector3(sign * (isMesial ? 0.44 : 0.47), 0.48, 0),
    new THREE.Vector3(sign * (isMesial ? 0.40 : 0.46), 0.10, 0),
  ]);

  const verticalSegs = 28;
  const radialSegs = 22;
  const thetaStart = half === 'back' ? -Math.PI : 0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= verticalSegs; iv++) {
    const v = iv / verticalSegs; // 0 at CEJ trunk, 1 at apex
    const center = spine.getPoint(v);

    // Taper smoothly from wide root trunk down to rounded apical tip
    const taper = Math.pow(1 - v * 0.94, 0.72);
    const rx = (0.37 * taper + 0.025) * radiusScale;
    const rz = (0.49 * taper + 0.025) * radiusScale; // Molar roots are wider buccolingually

    for (let ir = 0; ir <= radialSegs; ir++) {
      const u = ir / radialSegs;
      const theta = thetaStart + u * Math.PI;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Subtle anatomical longitudinal root fluting/depression along mesial/distal faces
      const flute = 1 - 0.09 * Math.pow(Math.abs(cosT), 4) * Math.sin(v * Math.PI);

      const x = center.x + cosT * rx * flute;
      const y = center.y;
      const z = ir === 0 || ir === radialSegs ? 0 : center.z + sinT * rz;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let iv = 0; iv < verticalSegs; iv++) {
    for (let ir = 0; ir < radialSegs; ir++) {
      const a = iv * stride + ir;
      const b = a + 1;
      const c = (iv + 1) * stride + ir;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the root trunk & furcation collar smoothly uniting the mesial and distal roots below the CEJ.
 */
export function buildRootTrunkHalf(half: 'back' | 'front', cejY: number): THREE.BufferGeometry {
  const verticalSegs = 14;
  const radialSegs = 28;
  const thetaStart = half === 'back' ? -Math.PI : 0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= verticalSegs; iv++) {
    const v = iv / verticalSegs; // 0 = furcation level (cejY - 0.65), 1 = CEJ (cejY + 0.03)
    const y = cejY - 0.65 + v * 0.68;
    const rx = 0.72 + v * 0.10;
    const rz = 0.56 + v * 0.11;

    for (let ir = 0; ir <= radialSegs; ir++) {
      const u = ir / radialSegs;
      const theta = thetaStart + u * Math.PI;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Pinch gently in the center (x=0) near the furcation to transition cleanly into two roots
      const furcationPinch = 1 - (1 - v) * 0.34 * Math.exp(-Math.pow(cosT / 0.38, 2));
      const x = cosT * rx;
      const z = ir === 0 || ir === radialSegs ? 0 : sinT * rz * furcationPinch;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let iv = 0; iv < verticalSegs; iv++) {
    for (let ir = 0; ir < radialSegs; ir++) {
      const a = iv * stride + ir;
      const b = a + 1;
      const c = (iv + 1) * stride + ir;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the scalloped healthy Gingiva (gum tissue) collar surrounding the cervical neck.
 * Split into 'back' (permanent in cutaway) and 'front' (glides away in cutaway).
 */
export function buildGingivaHalf(half: 'back' | 'front', cejY: number): THREE.BufferGeometry {
  const verticalSegs = 18;
  const radialSegs = 32;
  const thetaStart = half === 'back' ? -Math.PI : 0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= verticalSegs; iv++) {
    const v = iv / verticalSegs; // 0 = lower attached margin, 0.55 = crest bulge, 1 = free gingival margin hugging tooth
    const t = v;
    // Anatomical gingival contour: broad rounded collar hugging the CEJ cleanly
    const rx = 1.24 - Math.pow(t, 1.8) * 0.41 + Math.sin(t * Math.PI) * 0.14;
    const rz = 1.06 - Math.pow(t, 1.8) * 0.38 + Math.sin(t * Math.PI) * 0.12;
    const baseY = cejY - 0.54 + t * 0.68;

    for (let ir = 0; ir <= radialSegs; ir++) {
      const u = ir / radialSegs;
      const theta = thetaStart + u * Math.PI;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Natural scalloped interdental papilla rise on mesial/distal sides
      const scallop = 0.08 * Math.cos(2 * theta) * t;
      const x = cosT * rx;
      const y = baseY + scallop;
      const z = ir === 0 || ir === radialSegs ? 0 : sinT * rz;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let iv = 0; iv < verticalSegs; iv++) {
    for (let ir = 0; ir < radialSegs; ir++) {
      const a = iv * stride + ir;
      const b = a + 1;
      const c = (iv + 1) * stride + ir;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the scalloped anatomical Pulp Chamber with coronal pulp horns
 * extending upward toward the molar cusps.
 */
export function buildPulpChamberGeometry(cejY: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Smooth organic pulp chamber silhouette with mesial & distal pulp horns
  shape.moveTo(-0.34, cejY + 0.02);
  shape.bezierCurveTo(-0.42, cejY + 0.35, -0.36, cejY + 0.72, -0.26, cejY + 0.76); // Mesial pulp horn
  shape.bezierCurveTo(-0.14, cejY + 0.72, -0.10, cejY + 0.52, 0.0, cejY + 0.50); // Central roof dip
  shape.bezierCurveTo(0.10, cejY + 0.52, 0.16, cejY + 0.70, 0.26, cejY + 0.72); // Distal pulp horn
  shape.bezierCurveTo(0.36, cejY + 0.68, 0.40, cejY + 0.32, 0.33, cejY + 0.02);
  // Floor curving gently over the furcation toward canal orifices
  shape.bezierCurveTo(0.24, cejY - 0.14, 0.14, cejY - 0.06, 0.0, cejY - 0.03);
  shape.bezierCurveTo(-0.14, cejY - 0.06, -0.24, cejY - 0.14, -0.34, cejY + 0.02);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.045,
  });
  // Position centered slightly forward of the dentin cross-section so it reads with rich depth
  geo.translate(0, 0, -0.11);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the curved Alveolar Bone Socket cradle surrounding the roots (posterior U-cradle)
 * so the Periodontal Ligament fibres span visibly across the periodontal space.
 */
export function buildAlveolarSocketHalf(cejY: number): THREE.BufferGeometry {
  const outerShape = new THREE.Shape();
  outerShape.moveTo(-1.18, cejY - 0.52);
  outerShape.lineTo(-1.14, -0.08);
  outerShape.quadraticCurveTo(0, -0.24, 1.14, -0.08);
  outerShape.lineTo(1.18, cejY - 0.52);
  // Inner socket recess tracing with a visible ~0.12 periodontal ligament space around the roots
  outerShape.lineTo(0.88, cejY - 0.52);
  outerShape.bezierCurveTo(0.86, 1.12, 0.76, 0.25, 0.56, 0.02);
  outerShape.quadraticCurveTo(0.42, -0.06, 0.26, 0.18);
  outerShape.bezierCurveTo(0.18, 0.85, 0.15, 1.26, 0.0, 1.32);
  outerShape.bezierCurveTo(-0.15, 1.26, -0.18, 0.85, -0.26, 0.18);
  outerShape.quadraticCurveTo(-0.42, -0.06, -0.56, 0.02);
  outerShape.bezierCurveTo(-0.76, 0.25, -0.86, 1.12, -0.88, cejY - 0.52);
  outerShape.closePath();

  const geo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.62,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.03,
    bevelThickness: 0.03,
  });
  geo.translate(0, 0, -0.64);
  geo.computeVertexNormals();
  return geo;
}
