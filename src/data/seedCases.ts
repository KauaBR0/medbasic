import type { ClinicalCase } from '../types';

export const SEED_CASES: ClinicalCase[] = [
  {
    id: 'case-1',
    subject: 'fisiologia',
    title: 'Dispneia aguda após imobilização prolongada',
    vignette:
      'Homem de 48 anos, 5 dias após cirurgia ortopédica de fêmur, apresenta dispneia súbita, dor torácica pleurítica à direita e taquicardia. Não há histórico de asma ou cardiopatia prévia.',
    vitals: 'FC: 118 bpm | PA: 102/68 mmHg | FR: 26 irpm | SpO₂: 89% em ar ambiente',
    keyClues: [
      'Imobilização pós-operatória (estase venosa — tríade de Virchow)',
      'Dispneia súbita + dor pleurítica',
      'Hipoxemia com ausculta possivelmente limpa (desequilíbrio V/Q)',
    ],
    expectedMechanism:
      'Um trombo venoso profundo migra para a circulação pulmonar, obstruindo ramos da artéria pulmonar. Isso gera aumento do espaço morto alveolar (áreas ventiladas porém não perfundidas) e redistribuição do fluxo, causando desequilíbrio V/Q, hipoxemia e aumento da pós-carga do ventrículo direito.',
    differentialList: [
      'Tromboembolismo pulmonar (TEP)',
      'Pneumotórax espontâneo/iatrogênico',
      'Pneumonia hospitalar',
      'Infarto agudo do miocárdio',
    ],
    finalDiagnosis: 'Tromboembolismo Pulmonar (TEP) agudo',
    feedback:
      'Ótimo exemplo para integrar Anatomia (sistema venoso profundo → cava inferior → AD → VD → tronco pulmonar), Fisiologia (relação V/Q e espaço morto fisiológico) e Patologia (tríade de Virchow).',
  },
  {
    id: 'case-2',
    subject: 'bioquimica',
    title: 'Poliúria, polidipsia e respiração profunda',
    vignette:
      'Jovem de 19 anos é levada à emergência com náuseas, vômitos, dor abdominal difusa, fadiga intensa e hálito com odor adocicado. Relata sede excessiva e perda de peso nas últimas 3 semanas.',
    vitals: 'FC: 124 bpm | PA: 94/60 mmHg | FR: 30 irpm (profunda) | Glicemia: 486 mg/dL',
    keyClues: [
      'Poliúria/polidipsia/emagrecimento (deficiência absoluta de insulina)',
      'Respiração de Kussmaul (compensação respiratória de acidose metabólica)',
      'Hálito cetônico (acetoacetato / beta-hidroxibutirato / acetona)',
    ],
    expectedMechanism:
      'A falta de insulina associada ao excesso de glucagon promove lipólise intensa no tecido adiposo. O excesso de ácidos graxos no fígado é convertido em acetil-CoA, que sobrecarrega o ciclo de Krebs e é desviado para cetogênese (ácidos fortes). Isso consome bicarbonato sérico e provoca acidose metabólica com ânion gap aumentado.',
    differentialList: [
      'Cetoacidose diabética (CAD)',
      'Estado hiperosmolar hiperglicêmico',
      'Acidose lática (sepse)',
      'Intoxicação por salicilatos ou metanol',
    ],
    finalDiagnosis: 'Cetoacidose Diabética (CAD) — provável DM1',
    feedback:
      'Excelente caso para revisar a regulação hormonal do metabolismo (insulina vs. glucagon), cetogênese e compensação ácido-base (use a calculadora de Ânion Gap e Osmolaridade no módulo Calculadoras!).',
  },
  {
    id: 'case-3',
    subject: 'farmacologia',
    title: 'Bradicardia e miose após exposição agrícola',
    vignette:
      'Trabalhador rural de 35 anos chega agitado com sialorreia intensa, lacrimejamento, sudorese profusa, vômitos, diarreia e dificuldade respiratória com sibilos difusos.',
    vitals: 'FC: 46 bpm | PA: 88/54 mmHg | FR: 24 irpm | Pupilas mióticas puntiformes',
    keyClues: [
      'Síndrome colinérgica clássica (SLUDGE: Salivation, Lacrimation, Urination, Defecation, GI distress, Emesis)',
      'Miose + broncoespasmo + bradicardia (estímulo muscarínico)',
      'Exposição ocupacional a inseticidas organofosforados',
    ],
    expectedMechanism:
      'Organofosforados inibem irreversivelmente a enzima acetilcolinesterase (AChE) na fenda sináptica. Há acúmulo maciço de acetilcolina estimulando receptores muscarínicos (secreções, broncoconstrição, bradicardia, miose) e nicotínicos (fasciculações, fraqueza muscular).',
    differentialList: [
      'Intoxicação por organofosforados / carbamatos',
      'Intoxicação por opioides (diferencial de miose, mas sem hipersecreção)',
      'Crise colinérgica em miastenia gravis',
    ],
    finalDiagnosis: 'Intoxicação aguda por organofosforado (síndrome colinérgica)',
    feedback:
      'Base de tratamento farmacológico: atropina (antagonista muscarínico competitivo) para reverter secreções/broncoespasmo e pralidoxima (reativador da AChE antes do "envelhecimento" da ligação).',
  },
];
