export type AnatomyPartId =
  | 'enamel'
  | 'dentin'
  | 'pulp'
  | 'pulp-chamber'
  | 'root-canals'
  | 'cementum'
  | 'periodontal-ligament'
  | 'gingiva'
  | 'crown'
  | 'root';

export type AnatomyViewMode = 'external' | 'cutaway';

export type AnatomyLayerGroup = 'all' | 'crown' | 'internal' | 'supporting';

export interface ToothAnatomyPart {
  id: AnatomyPartId;
  order: number;
  name: string;
  region: 'Crown Structure' | 'Internal Vitality' | 'Root & Support';
  shortSummary: string;
  clinicalDetail: string;
  requiresCutaway: boolean;
  /** 3D world coordinates relative to tooth origin (bottom-center of root tips at y=0, CEJ at y=2.15, crown top at y=3.65) */
  anchor: [number, number, number];
  /** Camera position that frames this structure clearly */
  cameraPos: [number, number, number];
  /** Camera look-at target */
  cameraTarget: [number, number, number];
  /** Swatch tone for subtle educational indicator */
  swatchHex: string;
}

export const TOOTH_ANATOMY_PARTS: readonly ToothAnatomyPart[] = [
  {
    id: 'enamel',
    order: 1,
    name: 'Enamel',
    region: 'Crown Structure',
    shortSummary: 'Hard protective outer covering of the crown.',
    clinicalDetail:
      'Composed of tightly packed hydroxyapatite mineral prisms, enamel is the hardest substance in the human body. Its subtle optical translucency gives healthy teeth their luminous ivory depth while shielding inner tissues from masticatory forces and thermal change.',
    requiresCutaway: false,
    anchor: [0.88, 3.12, 0.32],
    cameraPos: [2.8, 2.85, 7.2],
    cameraTarget: [0, 1.82, 0],
    swatchHex: '#F3EEE3',
  },
  {
    id: 'dentin',
    order: 2,
    name: 'Dentin',
    region: 'Internal Vitality',
    shortSummary: 'Structural layer beneath enamel.',
    clinicalDetail:
      'A dense, slightly elastic mineralised tissue traversed by microscopic tubules radiating from the pulp toward the enamel junction. Dentin absorbs chewing impact and imparts the warm natural ivory undertone seen beneath translucent enamel.',
    requiresCutaway: true,
    anchor: [0.58, 2.74, 0.08],
    cameraPos: [1.8, 2.5, 6.8],
    cameraTarget: [0, 1.78, 0],
    swatchHex: '#E0C68D',
  },
  {
    id: 'pulp',
    order: 3,
    name: 'Pulp',
    region: 'Internal Vitality',
    shortSummary: 'Soft inner tissue containing nerves and blood vessels.',
    clinicalDetail:
      'Living connective tissue housing sensory nerve fibres, arterioles, venules, and odontoblasts. The dental pulp nourishes surrounding dentin and provides vital sensory feedback against temperature and pressure.',
    requiresCutaway: true,
    anchor: [0.02, 2.28, 0.12],
    cameraPos: [1.3, 2.25, 6.5],
    cameraTarget: [0, 1.75, 0],
    swatchHex: '#C6444C',
  },
  {
    id: 'pulp-chamber',
    order: 4,
    name: 'Pulp Chamber',
    region: 'Internal Vitality',
    shortSummary: 'Central space containing pulp tissue.',
    clinicalDetail:
      'The anatomically contoured coronal cavity positioned inside the crown dentin, featuring subtle pulp horns that extend upward beneath each molar cusp before narrowing into the root canal orifices.',
    requiresCutaway: true,
    anchor: [-0.34, 2.68, 0.1],
    cameraPos: [-1.4, 2.4, 6.6],
    cameraTarget: [0, 1.78, 0],
    swatchHex: '#8E2931',
  },
  {
    id: 'root-canals',
    order: 5,
    name: 'Root Canals',
    region: 'Internal Vitality',
    shortSummary: 'Channels extending through the roots.',
    clinicalDetail:
      'Narrow tapering passages descending from the pulp chamber floor through the mesial and distal roots to the apical foramina, carrying neurovascular supply from the jawbone into the tooth.',
    requiresCutaway: true,
    anchor: [0.46, 1.12, 0.08],
    cameraPos: [1.9, 1.55, 6.8],
    cameraTarget: [0, 1.48, 0],
    swatchHex: '#A6333C',
  },
  {
    id: 'cementum',
    order: 6,
    name: 'Cementum',
    region: 'Root & Support',
    shortSummary: 'Outer covering of the tooth roots.',
    clinicalDetail:
      'A specialised bone-like calcified layer sheathing the entire root dentin from the cemento-enamel junction to the root apex. Cementum provides a biological anchor point for periodontal ligament collagen fibres.',
    requiresCutaway: false,
    anchor: [-0.72, 1.24, 0.28],
    cameraPos: [-2.8, 1.75, 7.1],
    cameraTarget: [0, 1.55, 0],
    swatchHex: '#D5C39C',
  },
  {
    id: 'periodontal-ligament',
    order: 7,
    name: 'Periodontal Ligament',
    region: 'Root & Support',
    shortSummary: 'Fibres connecting the tooth root to surrounding bone.',
    clinicalDetail:
      'An intricate sling of oblique and horizontal collagen fibre bundles bridging the microscopic space between root cementum and the alveolar bone socket, acting as a natural shock absorber during biting.',
    requiresCutaway: true,
    anchor: [0.88, 0.96, 0.08],
    cameraPos: [2.6, 1.55, 6.9],
    cameraTarget: [0.1, 1.45, 0],
    swatchHex: '#D4A89B',
  },
  {
    id: 'gingiva',
    order: 8,
    name: 'Gingiva',
    region: 'Root & Support',
    shortSummary: 'Gum tissue surrounding the tooth.',
    clinicalDetail:
      'Firm, scalloped keratinised mucosal tissue forming a protective biological seal around the cervical neck of the tooth, guarding the underlying alveolar bone and periodontal attachment against bacteria.',
    requiresCutaway: false,
    anchor: [1.08, 1.98, 0.38],
    cameraPos: [3.1, 2.2, 7.2],
    cameraTarget: [0.05, 1.75, 0],
    swatchHex: '#C27477',
  },
  {
    id: 'crown',
    order: 9,
    name: 'Crown',
    region: 'Crown Structure',
    shortSummary: 'Visible upper portion of the tooth.',
    clinicalDetail:
      'The anatomical segment rising above the gingival margin, sculpted with rounded cusps, marginal ridges, and developmental occlusal grooves engineered to guide balanced chewing and natural light reflection.',
    requiresCutaway: false,
    anchor: [-0.12, 3.48, 0.14],
    cameraPos: [2.9, 3.55, 7.0],
    cameraTarget: [0, 1.95, 0],
    swatchHex: '#EAE3D3',
  },
  {
    id: 'root',
    order: 10,
    name: 'Root',
    region: 'Root & Support',
    shortSummary: 'Portion anchored within the jawbone.',
    clinicalDetail:
      'Bifurcated mesial and distal root trunks extending downward into the alveolar bone socket. Their gentle physiological curvature distributes occlusal loads safely into the supporting jaw.',
    requiresCutaway: false,
    anchor: [-0.46, 0.42, 0.14],
    cameraPos: [-2.6, 1.45, 7.3],
    cameraTarget: [0, 1.45, 0],
    swatchHex: '#CEBC97',
  },
];

export function getAnatomyPartById(id: AnatomyPartId): ToothAnatomyPart {
  const found = TOOTH_ANATOMY_PARTS.find((part) => part.id === id);
  if (!found) {
    return TOOTH_ANATOMY_PARTS[0];
  }
  return found;
}

export function getRecommendedViewMode(partId: AnatomyPartId, currentMode: AnatomyViewMode): AnatomyViewMode {
  const part = getAnatomyPartById(partId);
  if (part.requiresCutaway) return 'cutaway';
  return currentMode;
}

export function getVisibleHotspotsForMode(
  mode: AnatomyViewMode,
  layerFilter: AnatomyLayerGroup,
): ToothAnatomyPart[] {
  return TOOTH_ANATOMY_PARTS.filter((part) => {
    if (mode === 'external' && part.requiresCutaway) return false;
    if (layerFilter === 'crown') return part.region === 'Crown Structure';
    if (layerFilter === 'internal') return part.region === 'Internal Vitality';
    if (layerFilter === 'supporting') return part.region === 'Root & Support';
    return true;
  });
}

/**
 * Pure mathematical helper for molar crown cusp height modulation.
 * Models a realistic 4-cusp mandibular molar occlusal table with:
 * - Mesiobuccal, Distobuccal, Mesiolingual, Distolingual cusps
 * - Deep central fossa and developmental mesiodistal + buccolingual grooves
 */
export function evaluateMolarCuspHeight(nx: number, nz: number): number {
  const r = Math.hypot(nx, nz);
  // Four primary molar cusps positioned asymmetrically for organic realism
  const cusps: Array<[number, number, number, number]> = [
    [-0.44, 0.36, 0.30, 0.36],  // Mesiobuccal (largest)
    [0.42, 0.35, 0.27, 0.34],   // Distobuccal
    [-0.42, -0.36, 0.29, 0.33], // Mesiolingual (slightly sharper)
    [0.40, -0.34, 0.25, 0.32],  // Distolingual
    [0.64, 0.14, 0.11, 0.22],   // Subtle distal 5th cusp nuance
  ];

  let h = 0;
  for (const [cx, cz, amp, sigma] of cusps) {
    const d2 = (nx - cx) * (nx - cx) + (nz - cz) * (nz - cz);
    h += amp * Math.exp(-d2 / (2 * sigma * sigma));
  }

  // Central fossa depression
  const fossa = 0.23 * Math.exp(-(r * r) / (2 * 0.24 * 0.24));
  // Developmental central mesiodistal groove (along x) & buccolingual groove (along z)
  const mdGroove = 0.085 * Math.exp(-(nz * nz) / (2 * 0.085 * 0.085)) * Math.exp(-(nx * nx) / 0.55);
  const blGroove = 0.075 * Math.exp(-(nx * nx) / (2 * 0.085 * 0.085)) * Math.exp(-(nz * nz) / 0.45);
  // Subtle marginal ridges along mesial & distal borders
  const marginalRidge =
    0.07 * Math.exp(-((Math.abs(nx) - 0.72) ** 2) / (2 * 0.14 * 0.14)) * Math.exp(-(nz * nz) / 0.35);

  return h - fossa - mdGroove - blGroove + marginalRidge;
}
