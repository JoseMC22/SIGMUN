"use client";

import { useParams } from "next/navigation";
import { NotImplementedScreen } from "@/presentation/components/not-implemented-screen";

/** "inconsistencia/contribuyentes" → "Contribuyentes" (último segmento). */
export function titleFromSlug(segment: string | undefined): string {
  if (!segment) return "Opción no implementada";
  const text = decodeURIComponent(segment).replace(/[-_]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Fallback para rutas del dashboard sin pantalla propia: en vez de un 404,
 * avisa que la opción del menú todavía no está implementada.
 */
export default function DashboardFallbackPage() {
  const params = useParams<{ slug?: string[] }>();
  const slug = params?.slug;
  const last = Array.isArray(slug) ? slug[slug.length - 1] : slug;

  return (
    <NotImplementedScreen
      title={titleFromSlug(last)}
      description="La pantalla solicitada todavía no está implementada."
    />
  );
}
