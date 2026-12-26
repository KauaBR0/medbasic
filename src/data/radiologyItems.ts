import type { RadiologyItem } from '../types';

export const RADIOLOGY_ITEMS: RadiologyItem[] = [
  {
    id: 'rad-rx-torax',
    title: 'Radiografia de Tórax (PA — esquema didático)',
    modality: 'RX Tórax',
    region: 'Tórax',
    svgType: 'rx-torax',
    teachingPoint:
      'No RX PA normal, o índice cardiotorácico deve ser ≤ 0,5. Sempre avalie de forma sistemática: ABCDE (Aérea/Traqueia, Ossos/Bones, Coração/Mediastino, Diafragma/Seios costofrênicos, Pulmões/Efusão).',
    structures: [
      { id: 't1', label: 'Traqueia', x: 50, y: 20, hint: 'Coluna aérea central entre os ápices pulmonares.' },
      { id: 't2', label: 'Arco Aórtico (botão aórtico)', x: 55, y: 31, hint: 'Projeção arredondada à esquerda da traqueia.' },
      { id: 't3', label: 'Átrio Direito', x: 41, y: 55, hint: 'Forma a borda cardíaca direita.' },
      { id: 't4', label: 'Ventrículo Esquerdo', x: 61, y: 60, hint: 'Forma o ápice e a borda cardíaca esquerda.' },
      { id: 't5', label: 'Seio costofrênico D', x: 24, y: 74, hint: 'Ângulo agudo; seu apagamento sugere derrame pleural.' },
      { id: 't6', label: 'Cúpula diafragmática E', x: 66, y: 70, hint: 'Geralmente mais baixa que a direita devido ao fígado.' },
    ],
  },
  {
    id: 'rad-tc-cranio',
    title: 'TC de Crânio (Corte axial — nível ventricular)',
    modality: 'TC Crânio',
    region: 'Crânio / Encéfalo',
    svgType: 'tc-cranio',
    teachingPoint:
      'Na TC sem contraste: sangue agudo e osso são hiperdensos (brancos); líquor (LCR) é hipodenso (preto); substância cinzenta é ligeiramente mais densa que a substância branca.',
    structures: [
      { id: 'c1', label: 'Corno anterior do ventrículo lateral', x: 44, y: 37, hint: 'Cavidade preenchida por LCR (hipodenso).' },
      { id: 'c2', label: 'Tálamo', x: 45, y: 52, hint: 'Núcleo de substância cinzenta medialmente à cápsula interna.' },
      { id: 'c3', label: 'Corno posterior (atrial)', x: 61, y: 62, hint: 'Contém frequentemente plexo coroide calcificado (branco).' },
      { id: 'c4', label: 'Foice do cérebro', x: 50, y: 20, hint: 'Linha hiperdensa na linha média entre os lobos frontais.' },
      { id: 'c5', label: 'Tábua óssea craniana', x: 18, y: 48, hint: 'Estrutura fortemente hiperdensa ao redor do encéfalo.' },
    ],
  },
];
