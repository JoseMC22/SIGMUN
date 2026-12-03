import { type Action } from '@/lib/safe-action';
import { type z } from 'zod';
import { inferAsyncReturnType } from '@trpc/server';

// ── DTOs ────────────────────────────────────────────────

const SearchIngresosCoactivoSchema = z.object({
  desde: z.string(),
  hasta: z.string(),
});

export type SearchIngresosCoactivoDto = z.infer<typeof SearchIngresosCoactivoSchema>;

export type Response = {
  success: true;
  data: {
    data: {
      data: Record<string, unknown>[];
      total: number;
    };
  };
  success: false;
  error: string;
};

// ── Acciones ─────────────────────────────────────────────

export const searchIngresosCoactivoAction = async (
  dto: SearchIngresosCoactivoDto,
): Promise<inferAsyncReturnType<typeof searchIngresosCoactivoAction>> => {
  const res = await fetch(
    '/api/coactivo/ingresos-coactivo/search',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dto),
    },
  );

  const data = await res.json();

  if (!res.ok) {
    return { success: false, error: data.error ?? 'Error desconocido' };
  }

  return { success: true, data };
};
