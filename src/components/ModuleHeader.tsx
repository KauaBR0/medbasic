import React from 'react';

interface ModuleHeaderProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
}

/** Single <h1> owner for every page; Layout's top bar only shows a breadcrumb. */
export function ModuleHeader({ title, description, actions }: ModuleHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 max-w-2xl">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
          {title}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {description}
        </p>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {actions}
        </div>
      )}
    </div>
  );
}
