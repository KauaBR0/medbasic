import type { RadiologyItem } from '../types';

export const RADIOLOGY_ITEMS: RadiologyItem[] = [
  {
    id: 'rad-rx-torax',
    title: 'Tórax em PA · anatomia normal',
    modality: 'RX Tórax',
    region: 'Tórax',
    svgType: 'rx-torax',
    teachingPoint:
      'Na incidência PA em ortostatismo, a razão cardiotorácica costuma ser ≤ 0,5. A projeção AP pode magnificar a silhueta cardíaca. Revise vias aéreas, ossos, coração/mediastino, diafragmas e pleuras, depois os pulmões e seus contornos.',
    structures: [
      { id: 't1', label: 'Traqueia', x: 50, y: 20, hint: 'Coluna aérea central entre os ápices pulmonares.' },
      { id: 't2', label: 'Botão aórtico', x: 59, y: 32, hint: 'Contorno do arco aórtico à esquerda anatômica da traqueia (lado direito da imagem).' },
      { id: 't3', label: 'Borda cardíaca direita', x: 38, y: 58, hint: 'Formada predominantemente pelo átrio direito; no PA, aparece à esquerda de quem observa.' },
      { id: 't4', label: 'Contorno do ventrículo esquerdo', x: 65, y: 64, hint: 'Compõe a borda cardíaca esquerda e forma o ápice cardíaco.' },
      { id: 't5', label: 'Seio costofrênico direito', x: 16, y: 74, hint: 'Ângulo lateral agudo entre a cúpula direita e a parede torácica.' },
      { id: 't6', label: 'Cúpula diafragmática esquerda', x: 81, y: 74, hint: 'Em geral fica discretamente abaixo da direita; a altura varia entre indivíduos.' },
    ],
  },
  {
    id: 'rad-tc-cranio',
    title: 'Encéfalo em TC axial · nível ventricular',
    modality: 'TC Crânio',
    region: 'Crânio / Encéfalo',
    svgType: 'tc-cranio',
    teachingPoint:
      'Em TC sem contraste, osso e sangue agudo tendem a ser hiperdensos, enquanto o LCR é hipodenso. A substância cinzenta costuma ser discretamente mais atenuante que a branca. A leitura depende da janela e do contexto do exame.',
    structures: [
      { id: 'c1', label: 'Corno frontal do ventrículo lateral', x: 46, y: 39, hint: 'Espaço de LCR anterior, hipodenso em relação ao parênquima nesta representação.' },
      { id: 'c2', label: 'Tálamo', x: 45, y: 55, hint: 'Estrutura bilateral de substância cinzenta, junto à parede do terceiro ventrículo.' },
      { id: 'c3', label: 'Corno occipital do ventrículo lateral', x: 61, y: 65, hint: 'Prolongamento posterior do ventrículo lateral; o plexo coroide pode apresentar calcificação incidental.' },
      { id: 'c4', label: 'Foice do cérebro', x: 50, y: 25, hint: 'Dobra dural na linha média, separando parcialmente os hemisférios cerebrais.' },
      { id: 'c5', label: 'Calota craniana', x: 18, y: 50, hint: 'Osso cortical hiperdenso circunda o parênquima; a imagem é mostrada em orientação radiológica.' },
    ],
  },
];
