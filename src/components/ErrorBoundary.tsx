import { Component, type ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { clearAllData } from '../lib/storage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/** Safety net for unexpected render errors; offers a local data reset. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  private handleResetData = () => {
    const confirmed = window.confirm(
      'Apagar todos os dados salvos neste navegador (flashcards, questões, notas, planner e tema) e recarregar? Esta ação não pode ser desfeita.'
    );
    if (!confirmed) return;
    clearAllData();
    window.location.reload();
  };

  private handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div
            className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
            aria-hidden="true"
          >
            <TriangleAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold">Algo deu errado ao abrir o MedBasic Hub</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Ocorreu um erro inesperado ao renderizar a aplicação. Seus dados continuam salvos no navegador;
            tente novamente ou, se o problema persistir, apague os dados salvos para recomeçar.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={this.handleRetry}
              className="min-h-10 cursor-pointer rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              Tentar novamente
            </button>
            <button
              type="button"
              onClick={this.handleResetData}
              className="min-h-10 cursor-pointer rounded-lg border border-rose-300 px-4 py-2 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
            >
              Apagar dados e recomeçar
            </button>
          </div>
          <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
            Uso educacional · não substitui orientação profissional.
          </p>
        </div>
      </div>
    );
  }
}
