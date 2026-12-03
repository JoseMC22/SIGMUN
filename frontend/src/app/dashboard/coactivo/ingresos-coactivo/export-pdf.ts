"use client";

import { useCallback } from "react";

/** Genera y descarga el archivo PDF para el Reporte de Ingresos por Coactivo. */
export async function exportReporteIngresosCoactivoPdf({
  desde,
  hasta,
  data,
  total,
}: {
  desde: string;
  hasta: string;
  data: Record<string, unknown>[];
  total: number;
}): Promise<Blob> {
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  if (data.length === 0) {
    // PDF vacío con mensaje indicativo
    const doc = new jsPDF({ orientation: "landscape", format: "a4" });
    doc.text("No hay registros para exportar", 14, 20);
    return doc.output("blob");
  }

  const headers = Object.keys(data[0]);
  const body = data.map((row) =>
    headers.map((h) => String(row[h] ?? "")),
  );

  const doc = new jsPDF({ orientation: "landscape", format: "a3" });
  doc.text("Ingresos por Coactivo", 14, 10);
  doc.text(`Periodo: ${desde} – ${hasta}`, 14, 22);

  autoTable(doc, {
    startY: 32,
    head: [headers],
    body,
    styles: { fontSize: 6 },
    headStyles: { fillColor: [30, 48, 80] },
  });

  return doc.output("blob");
}
