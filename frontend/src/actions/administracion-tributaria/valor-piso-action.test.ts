import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: () => ({ value: "token" }) })),
}));

import { getValorPisoAction, type ValorPisoParams } from "./declaracion-jurada";

const params: ValorPisoParams = {
  nivel: "1",
  idDepcla: "01",
  idDepmat: "02",
  idDepcon: "03",
  muros: "1",
  techos: "1",
  pisos: "1",
  puertas: "1",
  revestim: "1",
  banos: "1",
  instElect: "1",
  areaConst: "85",
  areaComun: "5",
  anoc: "2020",
  anno: "2026",
};

/**
 * El backend responde el envelope { success, data } y la action debe
 * desenvolverlo: el modal espera directamente ValorPisoResult (o
 * { incomplete: true }) para llenar los inputs del valor del piso.
 */
describe("getValorPisoAction", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("desenvuelve el envelope y devuelve los valores del piso", async () => {
    const data = {
      valorUnit: "100",
      incremento: "10",
      depreciacion: "5",
      valorUnitDeprec: "85",
      valorAreaConst: "850",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ success: true, data }) })),
    );

    const res = await getValorPisoAction(params);

    expect(res).toEqual({ success: true, data });
  });

  it("propaga incomplete cuando falta el area comun", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ success: true, data: { incomplete: true } }),
      })),
    );

    const res = await getValorPisoAction(params);

    expect(res).toEqual({ success: true, data: { incomplete: true } });
  });

  it("propaga el error del backend", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ success: false, error: "boom" }),
      })),
    );

    const res = await getValorPisoAction(params);

    expect(res).toEqual({ success: false, error: "boom" });
  });
});
