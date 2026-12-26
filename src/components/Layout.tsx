import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Layers,
  ListChecks,
  Box,
  Calculator,
  BookOpen,
  Scan,
  Activity,
  CalendarClock,
  Stethoscope,
  Sparkles,
  Menu,
  X,
  Sun,
  Moon,
  Download,
  Upload,
} from 'lucide-react';
import type { ModuleId } from '../types';
import { exportAllData, IMPORTABLE_KEYS, importAllData } from '../lib/storage';
import { formatLocalISO } from '../lib/fsrs';

interface NavItem {
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'principal' | 'ferramentas' | 'pratica';
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard, group: 'principal' },
  { id: 'flashcards', label: 'Flashcards (FSRS)', icon: Layers, group: 'principal' },
  { id: 'qbank', label: 'Banco de Questões', icon: ListChecks, group: 'principal' },
  { id: 'notas', label: 'Notas Cornell', icon: BookOpen, group: 'principal' },
  { id: 'planner', label: 'Planner & Pomodoro', icon: CalendarClock, group: 'principal' },

  { id: 'anatomia', label: 'Anatomia 3D', icon: Box, group: 'ferramentas' },
  { id: 'radiologia', label: 'Radioanatomia', icon: Scan, group: 'ferramentas' },
  { id: 'calculadoras', label: 'Calculadoras', icon: Calculator, group: 'ferramentas' },
  { id: 'simulacoes', label: 'Simulador PK/PD', icon: Activity, group: 'ferramentas' },

  { id: 'casos', label: 'Casos Clínicos', icon: Stethoscope, group: 'pratica' },
  { id: 'ia', label: 'Estudo com IA', icon: Sparkles, group: 'pratica', badge: 'Em breve' },
];

interface LayoutProps {
  active: ModuleId;
  onSelect: (id: ModuleId) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  dueCount: number;
  children: React.ReactNode;
}

export function Layout({
  active,
  onSelect,
  isDark,
  onToggleTheme,
  dueCount,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);

  const closeDrawer = () => {
    setMobileOpen(false);
    menuToggleRef.current?.focus();
  };

  useEffect(() => {
    if (!mobileOpen) return;
    drawerCloseRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleSelect = (id: ModuleId) => {
    onSelect(id);
    setMobileOpen(false);
  };

  const handleExport = () => {
    const data = exportAllData();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medbasic-hub-backup-${formatLocalISO(new Date())}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && importAllData(reader.result)) {
          window.location.reload();
        } else {
          alert(
            `Backup inválido: envie um JSON do MedBasic Hub contendo apenas chaves conhecidas (${IMPORTABLE_KEYS.join(', ')}) com os tipos esperados.`
          );
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const renderGroup = (group: NavItem['group'], title: string) => (
    <div key={group} className="mb-5">
      <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        {title}
      </div>
      <div className="space-y-0.5">
        {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              type="button"
              key={item.id}
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'flashcards' && dueCount > 0 && (
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-full font-semibold ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-300'
                  }`}
                >
                  {dueCount}
                </span>
              )}
              {item.badge && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  const sidebarContent = (closeRef?: React.Ref<HTMLButtonElement>) => (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm leading-tight text-slate-900 dark:text-white">
              MedBasic Hub
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Ciclo Básico · BR
            </div>
          </div>
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={closeDrawer}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Fechar menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {renderGroup('principal', 'Estudo Diário')}
        {renderGroup('ferramentas', 'Visualização & Fórmulas')}
        {renderGroup('pratica', 'Raciocínio & IA')}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Exportar dados (JSON)"
          >
            <Download className="w-3.5 h-3.5" />
            Backup
          </button>
          <button
            type="button"
            onClick={handleImport}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Importar backup (JSON)"
          >
            <Upload className="w-3.5 h-3.5" />
            Restaurar
          </button>
        </div>
        <div className="text-[10px] text-center text-slate-400 dark:text-slate-500 space-y-0.5">
          <div>Uso educacional · Dados salvos localmente</div>
          <div>Não substitui orientação profissional.</div>
        </div>
      </div>
    </div>
  );

  const activeLabel = NAV_ITEMS.find((i) => i.id === active)?.label ?? 'MedBasic Hub';

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
        {sidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Fechar menu (fundo)"
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs cursor-default"
            onClick={closeDrawer}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full shadow-xl border-r border-slate-200 dark:border-slate-800">
            {sidebarContent(drawerCloseRef)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              ref={menuToggleRef}
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-100 truncate">
              {activeLabel}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
              title={isDark ? 'Tema claro' : 'Tema escuro'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
