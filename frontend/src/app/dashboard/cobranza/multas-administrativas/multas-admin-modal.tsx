"use client";

import { X } from "lucide-react";
import MultasAdminClient from "./multas/multas-admin-client";

interface Props {
  codigo: string;
  onClose: () => void;
}

/**
 * Modal "Multas Administrativas" (legacy: popup `multasadmin/index?codigo=...`
 * abierto desde el icono del índice). Replica la ventana con cabecera del
 * contribuyente, grilla y botones Nuevo / Recibo / Salir.
 */
export default function MultasAdministrativasModal({ codigo, onClose }: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Multas Administrativas"
    >
      <div className="mt-4 w-full max-w-6xl overflow-hidden rounded border border-[#7ea6c9] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-300 bg-[#e8eef5] px-3 py-2">
          <span className="text-[12px] font-bold text-[#1f4e79]">
            Multas Administrativas
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded border border-slate-300 bg-white px-1.5 text-slate-600 hover:bg-slate-100"
          >
            <X size={13} />
          </button>
        </div>
        <MultasAdminClient codigo={codigo} onClose={onClose} />
      </div>
    </div>
  );
}
