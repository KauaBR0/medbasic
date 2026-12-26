import type { CornellNote } from '../types';
import { todayISO } from '../lib/fsrs';

const today = todayISO();

export const SEED_NOTES: CornellNote[] = [
  {
    id: 'note-1',
    subject: 'fisiologia',
    title: 'Ciclo Cardíaco e Curvas de Pressão',
    cues: `Qual a origem de B1 e B2?
Quando ocorre o enchimento ventricular passivo?
O que é a incisura dicrótica?`,
    content: `### Fases principais
- **Sístole atrial**: contribui com ~20% do enchimento ventricular (onda *a* no pulso venoso).
- **Contração isovolumétrica**: fechamento das valvas AV (**B1**). Pressão sobe rapidamente sem mudança de volume.
- **Ejeção ventricular**: abertura das valvas semilunares quando P(VE) > P(aorta).
- **Relaxamento isovolumétrico**: fechamento das valvas semilunares (**B2**) — origina a *incisura dicrótica* na curva aórtica.
- **Enchimento ventricular rápido**: abertura das valvas AV quando P(AE) > P(VE).`,
    summary:
      'B1 marca o início da sístole (fechamento AV) e B2 marca o início da diástole (fechamento semilunar). A maior parte do enchimento é passiva.',
    tags: ['cardiovascular', 'ciclo-cardiaco'],
    updatedAt: today,
  },
  {
    id: 'note-2',
    subject: 'farmacologia',
    title: 'Conceitos-chave de Farmacocinética (ADME)',
    cues: `O que define Vd (volume de distribuição)?
Como calcular t½?
Qual o efeito de primeira passagem?`,
    content: `### Parâmetros essenciais
- **Biodisponibilidade (F)**: fração da dose que atinge a circulação sistêmica inalterada (IV = 1,0).
- **Volume de distribuição (Vd)**: relaciona quantidade no corpo à concentração plasmática ($V_d = \\text{Dose} / C_0$).
- **Meia-vida (t½)**: $t_{1/2} = \\frac{0,693 \\times V_d}{CL}$.
- **Estado de equilíbrio (steady state)**: alcançado após **4 a 5 meias-vidas**.`,
    summary:
      'Dose de ataque depende principalmente do Vd; dose de manutenção depende principalmente do clearance (CL).',
    tags: ['farmacocinetica', 'adme'],
    updatedAt: today,
  },
];
