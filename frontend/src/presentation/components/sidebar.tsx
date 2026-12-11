"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  ShieldCheck,
  Wallet,
  Search,
  HandCoins,
  Car,
  Map,
  Gavel,
  BarChart3,
  Receipt,
  UserCog,
  Loader2,
  Scale,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAccess } from "@/lib/access-context";
import {
  fetchModulesAction,
  fetchSubmenusAction,
  type MenuGroupData,
  type MenuModuleData,
  type MenuSubmenuData,
} from "@/actions/menu";

/** La PK de MAcceso es (id_acceso, orden): el mismo id puede repetirse. */
function menuItemKey(item: { id: string; orden: string }): string {
  return `${item.id}|${item.orden}`;
}
import SatIcaLogo from "@/components/logo";

const MODULE_ICONS: Record<string, LucideIcon> = {
  "Administración Tributaria": ShieldCheck,
  "Tesorería Municipal": Wallet,
  "Fiscalización Tributaria": Search,
  "Cobranza De Deuda": HandCoins,
  "Cobranza de Deuda": HandCoins,
  "Impuesto Vehicular": Car,
  Catastro: Map,
  Coactivo: Gavel,
  "Reportes Gerenciales": BarChart3,
  Alcabala: Receipt,
  Notificaciones: UserCog,
  "Asesoría Legal": Scale,
};

function getModuleIcon(title: string) {
  return MODULE_ICONS[title] ?? LayoutDashboard;
}

export function Sidebar() {
  const pathname = usePathname();
  const { loadPermissions, accessVersion } = useAccess();
  const [modules, setModules] = useState<MenuModuleData[]>([]);
  const [openModules, setOpenModules] = useState<string[]>([]);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [submenusCache, setSubmenusCache] = useState<Record<string, MenuGroupData[]>>({});
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  const [loadingModules, setLoadingModules] = useState(true);
  const [loadingSubmenus, setLoadingSubmenus] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const openModulesRef = useRef<string[]>([]);

  useEffect(() => {
    openModulesRef.current = openModules;
  }, [openModules]);

  useEffect(() => {
    let cancelled = false;

    fetchModulesAction()
      .then((data) => {
        if (cancelled) return;
        setModules(data);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError("Error al cargar el menú");
      })
      .finally(() => {
        if (!cancelled) setLoadingModules(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Refresca el menú cuando el backend notifica un cambio de accesos.
  useEffect(() => {
    if (accessVersion === 0) return;
    let cancelled = false;

    void (async () => {
      try {
        const data = await fetchModulesAction();
        if (cancelled) return;
        setModules(data);
        setError(null);

        const openIds = openModulesRef.current;
        const entries = await Promise.all(
          openIds.map(async (key) => {
            const mod = data.find((m) => menuItemKey(m) === key);
            const submenus = mod
              ? await fetchSubmenusAction(mod.id, mod.orden)
              : [];
            return [key, submenus] as const;
          }),
        );
        if (!cancelled) {
          setSubmenusCache(Object.fromEntries(entries));
        }
      } catch {
        if (!cancelled) setError("Error al cargar el menú");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [accessVersion]);

  const toggleModule = useCallback(
    async (module: MenuModuleData) => {
      const key = menuItemKey(module);
      const isOpening = !openModules.includes(key);
      setOpenModules(isOpening ? [key] : []);

      if (isOpening && !submenusCache[key]) {
        setLoadingSubmenus((prev) => ({ ...prev, [key]: true }));
        try {
          const data = await fetchSubmenusAction(module.id, module.orden);
          setSubmenusCache((prev) => ({ ...prev, [key]: data }));
        } catch {
          setSubmenusCache((prev) => ({ ...prev, [key]: [] }));
        } finally {
          setLoadingSubmenus((prev) => ({ ...prev, [key]: false }));
        }
      }
    },
    [openModules, submenusCache],
  );

  const toggleGroup = useCallback((group: MenuGroupData) => {
    const key = menuItemKey(group);
    setOpenGroups((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }, []);

  const renderLeaf = (leaf: MenuSubmenuData, nested: boolean) => {
    const isActive =
      leaf.path !== "" && pathname === `/dashboard/${leaf.path}`;
    const base = cn(
      "block px-2 py-1.5 text-xs rounded-lg transition-colors relative",
      nested && "pl-3",
    );

    // Sin doform2 todavía no hay ruta en Next: se muestra, pero no navega.
    if (!leaf.path) {
      return (
        <span
          key={menuItemKey(leaf)}
          className={cn(base, "text-slate-500 cursor-default")}
          title="Sin pantalla asociada"
        >
          {leaf.title}
        </span>
      );
    }

    return (
      <Link
        key={menuItemKey(leaf)}
        href={`/dashboard/${leaf.path}`}
        onClick={() => loadPermissions(leaf.id)}
        className={cn(
          base,
          isActive
            ? "text-white font-semibold bg-white/5"
            : "text-slate-400 hover:text-white hover:bg-white/5",
        )}
      >
        {isActive && (
          <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-sat-cyan shadow-[0_0_8px_#00A9E0]" />
        )}
        {leaf.title}
      </Link>
    );
  };

  // Nivel 2 (XX.YY.00) con sus pantallas del nivel 3 (XX.YY.ZZ).
  const renderGroup = (group: MenuGroupData) => {
    const key = menuItemKey(group);
    const hasChildren = group.children.length > 0;
    const hasOwnPage = group.path !== "";
    const isGroupActive =
      (hasOwnPage && pathname === `/dashboard/${group.path}`) ||
      group.children.some((c) => pathname === `/dashboard/${c.path}`);
    const isExpanded = openGroups.includes(key) || isGroupActive;
    const headerClass = cn(
      "flex-1 text-left px-2 py-1.5 rounded-lg text-xs transition-colors",
      isGroupActive
        ? "text-sat-cyan"
        : "text-slate-300 hover:bg-white/5 hover:text-white",
    );

    if (!hasChildren) {
      if (!hasOwnPage) {
        return (
          <span key={key} className="block px-2 py-1.5 text-xs text-slate-500">
            {group.title}
          </span>
        );
      }
      return renderLeaf(group, false);
    }

    return (
      <div key={key} className="space-y-0.5">
        <div className="flex items-center gap-1">
          {/* Un nivel 2 puede ser grupo y pantalla a la vez (16 casos en la base). */}
          {hasOwnPage ? (
            <Link
              href={`/dashboard/${group.path}`}
              onClick={() => loadPermissions(group.id)}
              className={headerClass}
            >
              {group.title}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => toggleGroup(group)}
              className={headerClass}
            >
              {group.title}
            </button>
          )}

          <button
            type="button"
            onClick={() => toggleGroup(group)}
            aria-expanded={isExpanded}
            aria-label={`${isExpanded ? "Contraer" : "Expandir"} ${group.title}`}
            className="rounded p-1 text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            {isExpanded ? (
              <ChevronDown className="w-3 h-3 opacity-60" />
            ) : (
              <ChevronRight className="w-3 h-3 opacity-60" />
            )}
          </button>
        </div>

        {isExpanded && (
          <div className="ml-2 space-y-0.5 border-l border-white/10 pl-1">
            {group.children.map((child) => renderLeaf(child, true))}
          </div>
        )}
      </div>
    );
  };

  const renderModule = (module: MenuModuleData) => {
    const key = menuItemKey(module);
    const Icon = getModuleIcon(module.title);
    const isOpen = openModules.includes(key);
    const groups = submenusCache[key] ?? [];
    const isLoading = loadingSubmenus[key];
    const isActive = groups.some(
      (group) =>
        (group.path !== "" && pathname === `/dashboard/${group.path}`) ||
        group.children.some((c) => pathname === `/dashboard/${c.path}`),
    );

    return (
      <div key={key} className="space-y-1">
        <button
          onClick={() => toggleModule(module)}
          className={cn(
            "w-full flex items-center gap-2 px-2 py-2 rounded-lg transition-all duration-200 group",
            isOpen || isActive
              ? "bg-white/10 text-sat-cyan"
              : "text-slate-300 hover:bg-white/5 hover:text-white",
          )}
        >
          <Icon
            className={cn(
              "w-4 h-4 shrink-0 transition-transform",
              isActive && "scale-110",
            )}
          />
          {!isCollapsed && (
            <>
              <span className="flex-1 text-left font-medium text-xs font-inter">
                {module.title}
              </span>
              {isLoading ? (
                <Loader2 className="w-3 h-3 animate-spin opacity-50" />
              ) : isOpen ? (
                <ChevronDown className="w-3 h-3 opacity-50" />
              ) : (
                <ChevronRight className="w-3 h-3 opacity-50" />
              )}
            </>
          )}
        </button>

        {isOpen && !isCollapsed && (
          <div className="ml-4 space-y-1 animate-in slide-in-from-top-2 duration-300">
            {groups.length === 0 ? (
              <p className="px-2 py-1 text-[10px] text-slate-500">
                Sin opciones
              </p>
            ) : (
              groups.map(renderGroup)
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      className={cn(
        "relative h-screen bg-sat-navy text-white transition-all duration-300 flex flex-col border-r border-white/10 shadow-2xl",
        isCollapsed ? "w-16" : "w-60",
      )}
    >
      <div className="p-4 flex items-center justify-center border-b border-white/5">
        {!isCollapsed && (
          <div className="flex items-center justify-center animate-in fade-in slide-in-from-left-4 duration-500">
            <SatIcaLogo className="w-24" />
          </div>
        )}
        {isCollapsed && <SatIcaLogo className="w-10" />}
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3 custom-scrollbar">
        <div className="space-y-1">
          {loadingModules ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
            </div>
          ) : error ? (
            <p className="text-xs text-red-400 text-center px-2 py-4">{error}</p>
          ) : modules.length === 0 ? (
            <p className="text-xs text-slate-400 text-center px-2 py-4">
              No hay módulos disponibles
            </p>
          ) : (
            modules.map(renderModule)
          )}
        </div>
      </nav>

      <div className="p-3 border-t border-white/5 bg-black/20">
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="w-full flex items-center justify-center p-1.5 hover:bg-white/5 rounded-lg transition-colors mb-3 text-slate-400 hover:text-white"
        >
          {isCollapsed ? (
            <ChevronRight size={16} />
          ) : (
            <ChevronRight size={16} className="rotate-180" />
          )}
        </button>
      </div>
    </aside>
  );
}
