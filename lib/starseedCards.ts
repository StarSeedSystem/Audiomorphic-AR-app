import { ThankYouCardRecord } from './starseedDb';

export type StarSeedEditionId =
  | 'pioneros'
  | 'solsticio'
  | 'red_neuronal'
  | 'metagenesis'
  | 'soberania';

export type StarSeedCardStatus = 'prototype' | 'ready' | 'concept';

export type StarSeedArea =
  | 'Fundación & Arquitectura'
  | 'Audio & Sinestesia'
  | 'Hardware & Neuronas'
  | 'IA & Consciencia'
  | 'Comunidad & Cultura';

export interface StarSeedCardDesign {
  designId: string;
  editionId: StarSeedEditionId;
  editionTitle: string;
  cardNumber: number;
  editionSize: number;
  title: string;
  subtitle: string;
  phase: string;
  area: StarSeedArea;
  status: StarSeedCardStatus;
  modelUrl?: string;
  previewImage?: string;
  environment4D: string;
  symbolicMotif: string;
  materialsSummary: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    iridescenceNm: [number, number];
  };
  minContributionHint: string;
}

export interface EditionRuleSpec {
  editionId: StarSeedEditionId;
  name: string;
  triggerContext: string;
  developmentPhase: string;
  supplyCap: string;
  rarityTier: string;
  symbolicAnchor: string;
  ambient4DStyle: string;
}

/**
 * Serie 01 — Edición Fundacional Limitada: "Pioneros StarSeed" (12 diseños únicos).
 * Generados con scripts/blender/generate_pioneros_v2.py: cada uno combina una geometría sagrada
 * única alrededor del símbolo, un material base hiperrealista propio y su rango de película
 * delgada (iridescenceNm) que el visor 4D usa para la iridiscencia tornasol.
 * Todos conservan fielmente el símbolo sagrado StarSeed:
 * - Dos círculos de la Vesica Piscis (Luz plata/blanco arriba · Materia negro/obsidiana abajo)
 * - Ojo central en la lente horizontal con pupila negra y destello blanco superior derecho
 * - Trinidad superior de la Luz (Rojo · Verde · Azul) y Trinidad inferior de la Materia (Rojo · Amarillo · Azul)
 */
export const PIONEROS_12_CATALOG: StarSeedCardDesign[] = [
  {
    designId: 'pioneros-01',
    editionId: 'pioneros',
    editionTitle: 'Pioneros StarSeed',
    cardNumber: 1,
    editionSize: 12,
    title: 'Tejedores del Micelio',
    subtitle: 'Edición Fundacional · Serie #001 / 012',
    phase: 'Fase I · Génesis del Micelio',
    area: 'Fundación & Arquitectura',
    status: 'ready',
    modelUrl: './cards/pioneros-01.glb?v=3',
    previewImage: './cards/previews/pioneros-01.webp?v=3',
    environment4D: 'Flor de la Vida de 19 círculos en oro incrustado sobre nogal tallado, con raíces de micelio que suben desde la base y doble órbita áurea en paralaje 4D',
    symbolicMotif: 'Símbolo StarSeed de vitral facetado RGB/RYB con bisel de acero cepillado en forma de 8, rodeado por la Flor de la Vida y raíces vivas de micelio',
    materialsSummary: 'Nogal tallado barnizado, acero cepillado anisotrópico, obsidiana, vitral facetado, oro incrustado, cuarzo y amatista',
    palette: { primary: '#f5b547', secondary: '#a855f7', accent: '#22d3ee', iridescenceNm: [380, 620] },
    minContributionHint: 'Pioneros Fundacionales · Ed. Limitada 12 diseños',
  },
  {
    designId: 'pioneros-02',
    editionId: 'pioneros',
    editionTitle: 'Pioneros StarSeed',
    cardNumber: 2,
    editionSize: 12,
    title: 'Semilla de la Luz',
    subtitle: 'Edición Fundacional · Serie #002 / 012',
    phase: 'Fase I · Génesis del Micelio',
    area: 'Audio & Sinestesia',
    status: 'ready',
    modelUrl: './cards/pioneros-02.glb?v=3',
    previewImage: './cards/previews/pioneros-02.webp?v=3',
    environment4D: 'Semilla de la Vida de 7 círculos y espiral de girasol áurea (ángulo de oro, 137,5°) que gira alrededor del símbolo',
    symbolicMotif: 'Símbolo en esmalte cloisonné con hilos de oro sobre mármol de Carrara veteado en oro, coronado por la filotaxis solar',
    materialsSummary: 'Mármol blanco con vetas de oro, oro pulido, esmalte vítreo, nácar lunar, citrino y cuarzo',
    palette: { primary: '#ffd36b', secondary: '#38bdf8', accent: '#ffffff', iridescenceNm: [320, 540] },
    minContributionHint: 'Edición Pioneros · Serie Limitada',
  },
  {
    designId: 'pioneros-03',
    editionId: 'pioneros',
    editionTitle: 'Pioneros StarSeed',
    cardNumber: 3,
    editionSize: 12,
    title: 'Ojo de la Vesica',
    subtitle: 'Edición Fundacional · Serie #003 / 012',
    phase: 'Fase I · Génesis del Micelio',
    area: 'IA & Consciencia',
    status: 'ready',
    modelUrl: './cards/pioneros-03.glb?v=3',
    previewImage: './cards/previews/pioneros-03.webp?v=3',
    environment4D: 'Astrolabio de 72 marcas y 12 nodos zodiacales con tres anillos giroscópicos flotando en 3D frente a la pieza',
    symbolicMotif: 'Símbolo de neón RGB/RYB sobre diamante de obsidiana con ojo de cristal tallado, montado en bronce con pátina verde',
    materialsSummary: 'Bronce con pátina de verdín, acero cepillado, circuito grabado, tubos de neón, cuarzo ahumado y mineral en bruto',
    palette: { primary: '#39e1ff', secondary: '#eab308', accent: '#38bdf8', iridescenceNm: [420, 650] },
    minContributionHint: 'Edición Pioneros · Serie Limitada',
  },
  {
    designId: 'pioneros-04',
    editionId: 'pioneros',
    editionTitle: 'Pioneros StarSeed',
    cardNumber: 4,
    editionSize: 12,
    title: 'Prisma de la Trinidad',
    subtitle: 'Edición Fundacional · Serie #004 / 012',
    phase: 'Fase I · Génesis del Micelio',
    area: 'Audio & Sinestesia',
    status: 'ready',
    modelUrl: './cards/pioneros-04.glb?v=3',
    previewImage: './cards/previews/pioneros-04.webp?v=3',
    environment4D: 'Sri Yantra de nueve triángulos entrelazados con loto de 8 y 16 pétalos y puertas Bhupura en platino',
    symbolicMotif: 'Vitral prismático de la Trinidad con ojo de orbe de cristal facetado sobre obsidiana volcánica pulida',
    materialsSummary: 'Obsidiana volcánica con película tornasol, platino, titanio negro PVD, cristal óptico y cuarzo transparente',
    palette: { primary: '#ffffff', secondary: '#22c55e', accent: '#3b82f6', iridescenceNm: [350, 680] },
    minContributionHint: 'Edición Pioneros · Serie Limitada',
  },
  {
    designId: 'pioneros-05',
    editionId: 'pioneros',
    editionTitle: 'Pioneros StarSeed',
    cardNumber: 5,
    editionSize: 12,
    title: 'Flor del Éter',
    subtitle: 'Edición Fundacional · Serie #005 / 012',
    phase: 'Fase I · Génesis del Micelio',
    area: 'Fundación & Arquitectura',
    status: 'ready',
    modelUrl: './cards/pioneros-05.glb?v=3',
    previewImage: './cards/previews/pioneros-05.webp?v=3',
    environment4D: 'Fruto de la Vida de 13 círculos y una flor esférica de seis meridianos flotando como cáscara de luz',
    symbolicMotif: 'Símbolo de esmalte y oro rosa sobre nácar iridiscente con piedra lunar y cuarzo rosa en las esquinas',
    materialsSummary: 'Nácar madreperla tornasol, oro rosa, esmalte vítreo, laca cósmica, piedra lunar y cuarzo rosa',
    palette: { primary: '#f8a8d8', secondary: '#818cf8', accent: '#fde68a', iridescenceNm: [400, 600] },
    minContributionHint: 'Edición Pioneros · Serie Limitada',
  },
  {
    designId: 'pioneros-06',
    editionId: 'pioneros',
    editionTitle: 'Pioneros StarSeed',
    cardNumber: 6,
    editionSize: 12,
    title: 'Cubo de Metatrón',
    subtitle: 'Edición Fundacional · Serie #006 / 012',
    phase: 'Fase I · Génesis del Micelio',
    area: 'Hardware & Neuronas',
    status: 'ready',
    modelUrl: './cards/pioneros-06.glb?v=3',
    previewImage: './cards/previews/pioneros-06.webp?v=3',
    environment4D: 'Cubo de Metatrón completo: 13 esferas del Fruto de la Vida unidas por sus 78 vectores en oro',
    symbolicMotif: 'Vitral RGB/RYB con ojo de lente de cristal tallado, bisel de titanio y matriz geométrica dorada',
    materialsSummary: 'Titanio anodizado al fuego (azul, violeta y oro), titanio cepillado, oro, cristal tallado y aguamarina',
    palette: { primary: '#4fd1ff', secondary: '#f59e0b', accent: '#6366f1', iridescenceNm: [370, 590] },
    minContributionHint: 'Edición Pioneros · Serie Limitada',
  },
  {
    designId: 'pioneros-07',
    editionId: 'pioneros',
    editionTitle: 'Pioneros StarSeed',
    cardNumber: 7,
    editionSize: 12,
    title: 'Raíces Cuánticas',
    subtitle: 'Edición Fundacional · Serie #007 / 012',
    phase: 'Fase I · Génesis del Micelio',
    area: 'Hardware & Neuronas',
    status: 'ready',
    modelUrl: './cards/pioneros-07.glb?v=3',
    previewImage: './cards/previews/pioneros-07.webp?v=3',
    environment4D: 'Árbol de la Vida con sus 10 Sefirot luminosas y 22 senderos de cobre, con raíces cuánticas en la base y la corona',
    symbolicMotif: 'Neón de la Trinidad sobre diamante de obsidiana con orbe de cristal, enmarcado en cobre sobre raíz de madera',
    materialsSummary: 'Raíz de madera nudosa barnizada, cobre nativo, tubos de neón, esmeralda, cuarzo ahumado y mineral en bruto',
    palette: { primary: '#3dffa0', secondary: '#d97706', accent: '#a855f7', iridescenceNm: [410, 610] },
    minContributionHint: 'Edición Pioneros · Serie Limitada',
  },
  {
    designId: 'pioneros-08',
    editionId: 'pioneros',
    editionTitle: 'Pioneros StarSeed',
    cardNumber: 8,
    editionSize: 12,
    title: 'Cristal de Amatista',
    subtitle: 'Edición Fundacional · Serie #008 / 012',
    phase: 'Fase I · Génesis del Micelio',
    area: 'Comunidad & Cultura',
    status: 'ready',
    modelUrl: './cards/pioneros-08.glb?v=3',
    previewImage: './cards/previews/pioneros-08.webp?v=3',
    environment4D: 'Icosaedro y dodecaedro (sólidos platónicos) en armazón tridimensional de plata que envuelve el símbolo',
    symbolicMotif: 'Vitral facetado con orbe de cristal en el ojo sobre una geoda de amatista drusa con cristales gigantes',
    materialsSummary: 'Geoda de amatista drusa, plata esterlina, vitral facetado, obsidiana, amatista y cuarzo',
    palette: { primary: '#c58cff', secondary: '#f43f5e', accent: '#22d3ee', iridescenceNm: [460, 700] },
    minContributionHint: 'Edición Pioneros · Serie Limitada',
  },
  {
    designId: 'pioneros-09',
    editionId: 'pioneros',
    editionTitle: 'Pioneros StarSeed',
    cardNumber: 9,
    editionSize: 12,
    title: 'Puerta de la Malla',
    subtitle: 'Edición Fundacional · Serie #009 / 012',
    phase: 'Fase I · Génesis del Micelio',
    area: 'Hardware & Neuronas',
    status: 'ready',
    modelUrl: './cards/pioneros-09.glb?v=3',
    previewImage: './cards/previews/pioneros-09.webp?v=3',
    environment4D: 'Toroide de 24 círculos entrelazados con 18 meridianos 3D de un toro real orbitando el portal',
    symbolicMotif: 'Neón RGB/RYB con lente de cristal tallado sobre hierro meteórico con patrón de Widmanstätten',
    materialsSummary: 'Hierro meteórico grabado, metal cañón, titanio, tubos de neón, turmalina negra y cuarzo',
    palette: { primary: '#5cc8ff', secondary: '#818cf8', accent: '#34d399', iridescenceNm: [340, 560] },
    minContributionHint: 'Edición Pioneros · Serie Limitada',
  },
  {
    designId: 'pioneros-10',
    editionId: 'pioneros',
    editionTitle: 'Pioneros StarSeed',
    cardNumber: 10,
    editionSize: 12,
    title: 'Alquimista del Sonido',
    subtitle: 'Edición Fundacional · Serie #010 / 012',
    phase: 'Fase I · Génesis del Micelio',
    area: 'Audio & Sinestesia',
    status: 'ready',
    modelUrl: './cards/pioneros-10.glb?v=3',
    previewImage: './cards/previews/pioneros-10.webp?v=3',
    environment4D: 'Doble espiral áurea de Fibonacci con rectángulos de oro y cinco anillos cimáticos de ondas estacionarias',
    symbolicMotif: 'Esmalte cloisonné con hilos de cobre sobre cobre martillado a mano, reactivo al volumen y los graves',
    materialsSummary: 'Cobre martillado, oro, esmalte vítreo, laca acústica negra, citrino y cornalina',
    palette: { primary: '#ff9a5c', secondary: '#fbbf24', accent: '#2dd4bf', iridescenceNm: [390, 640] },
    minContributionHint: 'Edición Pioneros · Serie Limitada',
  },
  {
    designId: 'pioneros-11',
    editionId: 'pioneros',
    editionTitle: 'Pioneros StarSeed',
    cardNumber: 11,
    editionSize: 12,
    title: 'Corona de Neuronas',
    subtitle: 'Edición Fundacional · Serie #011 / 012',
    phase: 'Fase I · Génesis del Micelio',
    area: 'Comunidad & Cultura',
    status: 'ready',
    modelUrl: './cards/pioneros-11.glb?v=3',
    previewImage: './cards/previews/pioneros-11.webp?v=3',
    environment4D: 'Red de vector equilibrio (64 tetraedros en proyección) con nodos neuronales y corona de dos triángulos',
    symbolicMotif: 'Vitral de la Trinidad con lente de cristal tallado y bisel de oro sobre lapislázuli con pirita',
    materialsSummary: 'Lapislázuli con destellos de pirita, oro, vitral facetado, nácar, zafiro y cuarzo',
    palette: { primary: '#38c6ff', secondary: '#eab308', accent: '#ec4899', iridescenceNm: [360, 580] },
    minContributionHint: 'Edición Pioneros · Serie Limitada',
  },
  {
    designId: 'pioneros-12',
    editionId: 'pioneros',
    editionTitle: 'Pioneros StarSeed',
    cardNumber: 12,
    editionSize: 12,
    title: 'Nexo Soberano',
    subtitle: 'Pieza Cúspide · Serie #012 / 012',
    phase: 'Fase I · Génesis del Micelio',
    area: 'Fundación & Arquitectura',
    status: 'ready',
    modelUrl: './cards/pioneros-12.glb?v=3',
    previewImage: './cards/previews/pioneros-12.webp?v=3',
    environment4D: 'Merkaba tridimensional (doble tetraedro estrella) con estrella de 12 puntas y 12 nodos zodiacales',
    symbolicMotif: 'Sello cúspide: neón de la Trinidad con orbe de cristal en oro negro sobre acero damasco forjado',
    materialsSummary: 'Acero damasco forjado, oro negro, oro, platino, tubos de neón, cuarzo y amatista',
    palette: { primary: '#f3d27a', secondary: '#a855f7', accent: '#22d3ee', iridescenceNm: [300, 720] },
    minContributionHint: 'Pieza Cúspide · Edición Pioneros 12/12',
  },
];

/**
 * Arquitectura escalable para futuras ediciones temáticas según temporada,
 * fase de desarrollo, área de aporte y nivel/tipo de contribución.
 */
export const FUTURE_EDITIONS_FRAMEWORK: EditionRuleSpec[] = [
  {
    editionId: 'pioneros',
    name: 'Edición Fundacional · Pioneros StarSeed',
    triggerContext: 'Primeros mecenas y tejedores del ecosistema',
    developmentPhase: 'Fase I · Génesis & Autonomía Offline',
    supplyCap: '12 diseños únicos limitados',
    rarityTier: 'Reliquia Fundacional',
    symbolicAnchor: 'Micelio dorado, cuarzo y Flor de la Vida clásica',
    ambient4DStyle: 'Bosque cuántico abisal + cámara prismática viva',
  },
  {
    editionId: 'solsticio',
    name: 'Ediciones Estacionales · Solsticios y Equinoccios',
    triggerContext: 'Campañas temporales de estación solar/lunar',
    developmentPhase: 'Ciclos Estacionales Continuos',
    supplyCap: '4 a 8 diseños por estación (ventana temporal cerrada)',
    rarityTier: 'Edición Temporal Irrepetible',
    symbolicAnchor: 'Ejes astronómicos, auroras polares y geometría solar/lunar sobre la Vesica',
    ambient4DStyle: 'Cielos espectrales dependientes de la luz real captada por cámara',
  },
  {
    editionId: 'red_neuronal',
    name: 'Edición Red Neuronal & Cerebros',
    triggerContext: 'Aportes destinados a infraestructura P2P, Cerebros y Neuronas',
    developmentPhase: 'Fase II · Malla Distribuida',
    supplyCap: '9 diseños modulares según rol de nodo',
    rarityTier: 'Edición Arquitectónica',
    symbolicAnchor: 'Topologías de grafos vivos y sinapsis bioluminiscentes en la esfera de Materia',
    ambient4DStyle: 'Red tridimensional interactiva que reacciona a giroscopio y voz',
  },
  {
    editionId: 'metagenesis',
    name: 'Edición Metagénesis 3D & AR',
    triggerContext: 'Impulsores de herramientas creativas, Blender, WebXR y sinestesia',
    developmentPhase: 'Fase III · Creatividad Espacial',
    supplyCap: '6 diseños escultóricos de alta complejidad',
    rarityTier: 'Edición Maestra de Taller',
    symbolicAnchor: 'Poliedros platónicos anidados y refracción cromática en tiempo real',
    ambient4DStyle: 'Portales volumétricos 4D con profundidad de campo y estelas de partículas',
  },
  {
    editionId: 'soberania',
    name: 'Edición Soberanía Total',
    triggerContext: 'Contribuciones extraordinarias o patrocinio integral de área',
    developmentPhase: 'Fase IV · Ecosistema Autónomo Completo',
    supplyCap: '3 diseños por área · Numeración personalizada 1/1 en metadatos',
    rarityTier: 'Edición Única Personalizada',
    symbolicAnchor: 'Estela orbital personalizada del mecenas incrustada en el reverso 3D',
    ambient4DStyle: 'Escena multicapa completa reactiva a giroscopio, luz ambiente y espectro musical',
  },
];

export function computeCardFingerprint(seedText: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seedText.length; i++) {
    const ch = seedText.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b);
  }
  const partA = (h1 >>> 0).toString(16).toUpperCase().padStart(8, '0');
  const partB = (h2 >>> 0).toString(16).toUpperCase().padStart(6, '0').slice(0, 6);
  return `SS-PNR-${partA.slice(0, 4)}-${partB}`;
}

/** Texto oficial: las NFT se personalizan y se otorgan en persona a los primeros donadores. */
export const NFT_PERSONAL_DELIVERY_NOTE =
  'Cada NFT Pioneros se personaliza y se otorga personalmente a los primeros aportadores y donadores de StarSeed. Ninguna se emite ni se envía automáticamente: aquí solo se muestra una vista previa, y solo su dueño puede guardarla o descargarla.';

/**
 * Una tarjeta es propiedad del usuario solo si el equipo StarSeed la entregó en persona
 * (delivery === 'personal') y, cuando trae dueño, coincide con la cuenta actual.
 */
export function isPersonallyDeliveredCard(card: ThankYouCardRecord | null | undefined, userId?: string | null): boolean {
  if (!card || card.delivery !== 'personal') return false;
  if (card.ownerUserId && card.ownerUserId !== userId) return false;
  return true;
}

export function getDesignById(designId?: string | null): StarSeedCardDesign {
  if (designId) {
    const found = PIONEROS_12_CATALOG.find((d) => d.designId === designId);
    if (found) return found;
  }
  return PIONEROS_12_CATALOG[0];
}

export function resolveCardDesign(card: ThankYouCardRecord): {
  design: StarSeedCardDesign;
  serialLabel: string;
  fingerprint: string;
  portableModelUrl: string;
} {
  const design = getDesignById(card.designId);
  const cardNum = card.cardNumber || design.cardNumber;
  const editionSize = card.editionSize || design.editionSize;
  const serialLabel = `#${String(cardNum).padStart(3, '0')} / ${String(editionSize).padStart(3, '0')}`;
  const fingerprint =
    card.verificationHash ||
    computeCardFingerprint(`${card.id}|${card.donorName}|${card.tierId}|${design.designId}|${card.issuedAt}`);
  return {
    design,
    serialLabel,
    fingerprint,
    portableModelUrl: design.modelUrl || './cards/pioneros-01.glb',
  };
}
