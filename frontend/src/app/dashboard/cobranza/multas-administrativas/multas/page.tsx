import MultasAdminClient from "./multas-admin-client";

interface PageProps {
  searchParams: Promise<{ codigo?: string }>;
}

/**
 * Mantenimiento de multas administrativas de un contribuyente.
 * Origen legacy: MultasadminController/index + editar (abierto desde el
 * icono "Multas Administrativas" del índice).
 */
export default async function MultasAdministrativasContribuyentePage({
  searchParams,
}: PageProps) {
  const params = await searchParams;
  return <MultasAdminClient codigo={(params.codigo ?? "").trim()} />;
}
