export interface SpMenuModuleResult {
  id_acceso: string;
  nombre: string;
  orden?: string;
}

export interface SpMenuSubmoduleResult {
  id_acceso: string;
  nombre: string;
  doform: string;
  doform2: string;
  icono: string;
  formulario: string;
  orden?: string;
}

/**
 * La identidad de una fila del menú es (id_acceso, orden): el mismo código
 * puede existir como menú ('M') y como opción ('O').
 */
export interface MenuModuleResponse {
  id: string;
  orden: string;
  title: string;
}

export interface MenuSubmenuResponse {
  id: string;
  orden: string;
  title: string;
  path: string;
  icon: string;
  form: string;
}

/**
 * Menú de tres niveles: el primer nivel son los módulos (XX.00.00), el
 * segundo los grupos (XX.YY.00) y el tercero las pantallas (XX.YY.ZZ).
 */
export interface MenuGroupResponse extends MenuSubmenuResponse {
  children: MenuSubmenuResponse[];
}
