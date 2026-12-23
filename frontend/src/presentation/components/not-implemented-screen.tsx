"use client";

import Link from "next/link";
import { ArrowLeft, Wrench } from "lucide-react";

interface NotImplementedScreenProps {
  title: string;
  description?: string;
}

/**
 * Pantalla para opciones de menú cuya interfaz todavía no está implementada.
 * Reemplaza el 404 mostrando un mensaje claro y una salida al dashboard.
 */
export function NotImplementedScreen({
  title,
  description = "Estamos trabajando en esta pantalla. Vuelva a intentarlo más adelante.",
}: NotImplementedScreenProps) {
  return (
    <div className="animate-fade-in space-y-4">
      <div className="relative overflow-hidden rounded-lg bg-gradient-to-br from-sat-navy via-[#1b2b4a] to-slate-800 px-5 py-4 shadow-sm">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "radial-gradient(circle, #fff 0.5px, transparent 0.5px)",
            backgroundSize: "16px 16px",
          }}
        />
        <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/5 blur-2xl" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-white/15 to-white/5 ring-1 ring-white/10 backdrop-blur-sm">
            <Wrench
              size={18}
              className="text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]"
            />
          </div>
          <div>
            <h1 className="font-outfit text-lg font-bold tracking-tight text-white">
              {title}
            </h1>
            <p className="font-inter text-xs text-white/50">
              Opción no disponible
            </p>
          </div>
        </div>
      </div>

      <div className="animate-fade-in flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white py-16">
        <div className="mb-3 rounded-full bg-slate-100 p-3">
          <Wrench size={24} className="text-slate-300" />
        </div>
        <p className="text-sm font-medium text-slate-500">
          Esta opción aún no está implementada
        </p>
        <p className="mt-1 max-w-md text-center text-xs text-slate-400">
          {description}
        </p>
        <Link
          href="/dashboard"
          className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-sat-cyan px-4 py-1.5 text-xs font-medium text-white transition hover:bg-cyan-600 focus:outline-none focus:ring-2 focus:ring-sat-cyan/40"
        >
          <ArrowLeft size={13} />
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
