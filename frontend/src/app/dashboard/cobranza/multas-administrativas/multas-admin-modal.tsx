"use client";

import { ReceiptText, X } from "lucide-react";
import MultasAdminClient from "./multas/multas-admin-client";

interface Props {
  codigo: string;
  onClose: () => void;
}

/**
 * Modal "Multas Administrativas" (legacy: popup `multasadmin/index?codigo=...`).
 * Usa el mismo shell de modal del sistema (título + cierre + cuerpo con scroll).
 */
export default function MultasAdministrativasModal({ codigo, onClose }: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Multas Administrativas"
    >
      <div className="flex max-h-[88vh] w-full max-w-6xl animate-fade-in flex-col overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sat-cyan/10">
              <ReceiptText size={16} className="text-sat-cyan" />
            </div>
            <div>
              <h2 className="font-outfit text-sm font-semibold text-slate-800">
                Multas Administrativas
              </h2>
              <p className="font-inter text-[11px] text-slate-500">
                Mantenimiento de multas administrativas del contribuyente
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={16} />
          </button>
        </div>

        <div className="overflow-y-auto">
          <MultasAdminClient codigo={codigo} onClose={onClose} />
        </div>
      </div>
    </div>
  );
}
