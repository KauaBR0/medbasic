import { Sparkles, ArrowRight, Clock, ShieldCheck } from 'lucide-react';
import { ModuleHeader } from '../components/ModuleHeader';
import { NOT_CONFIGURED, studyAiProviderStatus } from '../lib/ai';

export function StudyAI() {
  return (
    <div>
      <ModuleHeader
        title="Estudo com IA"
        description="Espaço reservado para uma futura integração de IA no MedBasic Hub."
      />

      <div className="max-w-3xl mx-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Em breve</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Módulo de geração assistida ainda não configurado
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <Clock className="w-3.5 h-3.5" />
            {studyAiProviderStatus === NOT_CONFIGURED ? 'Provider: não configurado' : studyAiProviderStatus}
          </span>
        </div>

        <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900 p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400 mb-2">
            Contrato planejado
          </div>
          <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
            texto/slides → rascunhos revisáveis de flashcards e MCQs, sempre com fonte/citação obrigatória → enviar para Flashcards/QBank
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-teal-800 dark:text-teal-300">
            <span>Texto / slides</span>
            <ArrowRight className="w-3.5 h-3.5" />
            <span>Rascunhos revisáveis + citação</span>
            <ArrowRight className="w-3.5 h-3.5" />
            <span>Flashcards / QBank</span>
          </div>
        </div>

        <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-teal-600 dark:text-teal-400" />
          <p>
            Nenhuma geração automática, chamada de API ou chave de acesso está ativa nesta versão.
            O adaptador tipado em <code className="font-mono">src/lib/ai.ts</code> define a interface
            para uma futura integração, mantendo a regra de revisão humana e fonte obrigatória.
          </p>
        </div>
      </div>
    </div>
  );
}
