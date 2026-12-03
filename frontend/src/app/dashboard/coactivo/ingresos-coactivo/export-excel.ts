import type { Record<string, unknown> } from "react";
import { v4 as uuidv4 } from "uuid";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

/** Genera y descarga el archivo Excel estilizado para el Reporte de Ingresos por Coactivo. */
export async function exportReporteIngresosCoactivoExcel({
  desde,
  hasta,
  data,
  total,
}: {
  desde: string;
  hasta: string;
  data: Record<string, unknown>[];
  total: number;
}): Promise<void> {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet([
    ["Ingresos por Coactivo", "", "", "", desde, hasta],
    ["", "", "", "", "", ""],
    ["Nro Cargo", "Descripción", "Importe", "Fecha"],
    ...data.map((row) => [
      row["nro_cargo"] ?? "",
      row["descripcion"] ?? "",
      row["importe"] ?? "",
      row["fecha"] ?? "",
    ]),
    ["", "", "", "", "", ""],
    [`Total de registros: ${total}`],
  ]);

  XLSX.utils.book_append_sheet(workbook, worksheet, "IngresosCoactivo");

  const filename = `IngresosCoactivo_${desde.replace(/\//g, "-")}_${hasta.replace(/\//g, "-")}.xlsx`;
  saveAs(workbook, filename);
}
