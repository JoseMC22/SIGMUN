"use client";

import { useRef, useEffect } from "react";

// ─── Stack global de modales abiertos ────────────────────────────────────────
//
// Cada modal que escucha "Escape" al abrirse debe registrarse en esta pila.
// El Escape solo dispara el cierre del modal que esté en la CIMA (el más
// recientemente abierto). Los demás lo ignoran.
//
// Ejemplo:
//   const modalId = useModalStack(isOpen);
//   useEffect(() => { ... }, [isOpen, onClose]);
//   // en el handler:
//   if (e.key === "Escape" && isTopModal(modalId)) onClose();
//
// El guard `isOpen` evita que un modal oculto consuma el Escape.
//
// - CONVENCIÓN DEL PROYECTO: los modales NUNCA se cierran con click en el
//   backdrop (click fuera). Solo se cierran con ESC (modal tope de la pila) o
//   con su botón de cierre (X / Cancelar). Al crear un modal nuevo, no
//   agregues onClick de cierre al backdrop.
//
// - UN SOLO MODAL POR ESCAPE: un mismo keydown de Escape solo puede ser
//   aceptado por un modal (ver `isTopModal`). En el navegador el modal tope
//   puede cerrarse desde su propio handler onKeyDown de React (que corre
//   antes que los listeners de `window` de los demás modales) y desmontarse
//   —y salir de la pila— en medio del mismo dispatch; sin este guard el
//   padre se vería como tope y también se cerraría con el mismo ESC.

const _stack: symbol[] = [];

function push(id: symbol): void {
  _stack.push(id);
}

function pop(id: symbol): void {
  const i = _stack.indexOf(id);
  if (i !== -1) _stack.splice(i, 1);
}

// Escape keydown currently being dispatched: set in the capture phase (runs
// before React's delegated handlers and every window listener) and cleared on
// the next microtask, once the whole dispatch has finished.
let _escapeEvent: Event | null = null;
const _escapeClaims = new WeakMap<Event, symbol>();

if (typeof window !== "undefined") {
  window.addEventListener(
    "keydown",
    (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      _escapeEvent = e;
      queueMicrotask(() => {
        if (_escapeEvent === e) _escapeEvent = null;
      });
    },
    true,
  );
}

export function isTopModal(id: symbol | null): boolean {
  if (id === null) return false;
  if (_stack[_stack.length - 1] !== id) return false;

  const ev = _escapeEvent;
  if (ev) {
    const claimedBy = _escapeClaims.get(ev);
    if (claimedBy !== undefined && claimedBy !== id) return false;
    if (claimedBy === undefined) _escapeClaims.set(ev, id);
  }
  return true;
}

/**
 * Hook que mantiene el modal en la pila mientras esté abierto.
 * Devuelve el ID para poder chequear `isTopModal(id)`.
 */
export function useModalStack(isOpen: boolean): symbol {
  // symbol único por instancia react
  const idRef = useRef<symbol>(Symbol());
  const id = idRef.current;

  useEffect(() => {
    if (!isOpen) return;
    push(id);
    return () => pop(id);
  }, [isOpen, id]);

  return id;
}

// Nota: no se exporta un hook "Escape" aparte porque el callback con tipado
// genérico del evento de teclado es problemático en React 18. El patrón
// de uso explícito (modal arriba + isTopModal + onClose) es más seguro
// y fácil de auditar manualmente en cada modal.
