# MedBasic Hub

Hub de estudos **local-first** para o **ciclo básico de medicina (BR)**. Reúne revisão espaçada, questões comentadas, anatomia esquemática, radioanatomia, fórmulas, simulação PK/PD, notas Cornell, planner, casos clínicos e um slot reservado para futura integração de IA.

> **Uso educacional.** Não substitui orientação profissional nem deve ser usado para diagnóstico ou conduta clínica. Imagens e fórmulas são didáticas; revise sempre fontes e diretrizes oficiais.

## Como rodar

```bash
npm install
npm run dev       # servidor de desenvolvimento
npm run build     # checagem TypeScript + build de produção
npm run preview   # prévia do build
npm run lint      # oxlint
```

## Módulos

1. **Visão Geral** — painel com cards pendentes, aproveitamento e próximas provas.
2. **Flashcards (FSRS)** — revisão espaçada inspirada no FSRS4Anki, por disciplina.
3. **Banco de Questões (QBank)** — modo Tutor, gabarito comentado, caderno de erros e formulário "Nova questão".
4. **Notas Cornell** — Cues + anotações em Markdown + resumo, com modo active recall.
5. **Planner & Pomodoro** — provas, tópicos por confiança e timer de foco etiquetado.
6. **Anatomia 3D** — explorador esquemático interativo de estruturas e pérolas clínicas.
7. **Radioanatomia** — RX/TC esquemáticos com quiz de estruturas.
8. **Calculadoras** — IMC, superfície corporal, Cockcroft-Gault, osmolaridade, ânion gap, cálcio corrigido e PAM.
9. **Simulador PK/PD** — curva concentração plasmática × tempo (Cmax, Ctrough pré-dose, steady state, Ke).
10. **Casos Clínicos** — raciocínio fisiopatológico em etapas com pistas e feedback.
11. **Estudo com IA (Em breve)** — slot reservado para futura integração; o contrato tipado está em `src/lib/ai.ts` (`AiDraft`, `AiGenerateRequest`, `AiGenerateResult`, `StudyAiProvider`, `NOT_CONFIGURED`). Nenhuma chamada de LLM, geração local ou chave de API está ativa.

## Como conseguir / adicionar questões

- O app já inclui **questões didáticas originais de exemplo** em `src/data/seedQuestions.ts` (20 MCQs cobrindo as 9 disciplinas do ciclo básico) para começar a estudar agora.
- Para o dia a dia, adicione questões das suas aulas, listas próprias, resumos e grupos de estudo pelo botão **Nova questão** dentro do QBank (disciplina, dificuldade, enunciado, 4–5 alternativas, gabarito, comentário e fonte). Questões adicionadas por você podem ser excluídas no próprio card.
- Você também pode restaurar seu JSON via **Backup / Restaurar** no menu lateral (somente chaves conhecidas e formatos válidos são aceitos).
- Este projeto **não distribui nem incentiva copiar bancos comerciais protegidos** (UWorld/AMBOSS/etc.). Use fontes que você tem direito de estudar e sempre confira o gabarito com o material oficial.

## Dados e backup

Tudo fica no navegador, em `localStorage`, sob o prefixo `medbasic_hub_v1_` (flashcards, questions, attempts, notes, exams, pomodoro_logs e theme). Não há servidor ou conta.

No rodapé da barra lateral, use **Backup** para baixar um JSON com seus dados e **Restaurar** para importá-lo. A restauração valida as chaves e os tipos antes de substituir os dados locais.

## Aviso

Fins exclusivamente educacionais para estudo do ciclo básico. **Não substitui orientação profissional e não deve ser usado para diagnóstico ou decisão clínica.** Imagens, casos e fórmulas são simplificados/didáticos; revise sempre fontes, literatura e diretrizes atualizadas antes de qualquer aplicação real.
