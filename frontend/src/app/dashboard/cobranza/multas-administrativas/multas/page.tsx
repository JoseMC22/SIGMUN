import { NotImplementedScreen } from "@/presentation/components/not-implemented-screen";

/**
 * Destino del icono "Multas Administrativas" del índice
 * (legacy `Multasadmin/index?codigo=...`). Se reemplazará cuando se porte
 * el mantenimiento de multas administrativas del contribuyente.
 */
export default function MultasAdministrativasContribuyentePage() {
  return (
    <NotImplementedScreen
      title="Multas Administrativas"
      description="El mantenimiento de multas administrativas del contribuyente todavía no está implementado."
    />
  );
}
