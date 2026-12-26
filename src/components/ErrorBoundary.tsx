import { Component, type ReactNode } from 'react';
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
    clearAllData();
    window.location.reload();
  };

  private handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 text-slate-900 dark:text-slate-100">
        <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-sm text-center">
          <div className="text-3xl mb-3" aria-hidden="true">⚠️</div>
          <h1 className="text-xl font-bold">Algo deu errado ao abrir o MedBasic Hub</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            Ocorreu um erro inesperado ao renderizar a aplicação. Seus dados continuam salvos no navegador;
            tente novamente ou restaure os dados iniciais caso o problema persista.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={this.handleRetry}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
            >
              Tentar novamente
            </button>
            <button
              type="button"
              onClick={this.handleResetData}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Restaurar dados iniciais
            </button>
          </div>
          <p className="text-[11px] text-slate-400 mt-6">
            Uso educacional · não substitui orientação profissional.
          </p>
        </div>
      </div>
    );
  }
}
