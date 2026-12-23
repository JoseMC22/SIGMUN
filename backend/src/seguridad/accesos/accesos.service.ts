import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { MenuService } from '../../menu/menu.service';
import { SearchAccesoDto } from './dto/search-acceso.dto';
import { SaveAccesoDto } from './dto/save-acceso.dto';
import {
  AccesoRow,
  PaginatedResponse,
  MenuOption,
  SpAccesoRow,
} from './dto/accesos.types';
import { readSpTotal } from '../../common/utils/sp-result';

// ── Pure pagination helper ──

export function calculatePaginationParams(page: number, pageSize: number) {
  const inicio = (page - 1) * pageSize + 1;
  const final = page * pageSize;
  return { inicio, final };
}

// ── Service ──

@Injectable()
export class AccesosService {
  constructor(
    private readonly db: DatabaseService,
    private readonly menuService: MenuService,
  ) {}

  async search(dto: SearchAccesoDto): Promise<PaginatedResponse<AccesoRow>> {
    const { id_acceso, nombre, orden, menu, pantalla, page, pageSize } = dto;
    const { inicio, final } = calculatePaginationParams(page, pageSize);

    // Total count (@busc='6' — solo filtros, sin paginación)
    const totalResult = await this.db.executeProcedure<Record<string, number>>(
      '[Acceso].[SP_MAcceso]',
      {
        busc: 6,
        id_acceso: id_acceso || '',
        nombre: nombre || '',
        orden: orden || '',
        menu: menu || '',
        pantalla: pantalla || '',
      },
    );
    const total = readSpTotal(totalResult);

    // Paginated rows (@busc='5' — filtros + paginación)
    const rowsResult = await this.db.executeProcedure<SpAccesoRow>(
      '[Acceso].[SP_MAcceso]',
      {
        busc: 5,
        id_acceso: id_acceso || '',
        nombre: nombre || '',
        orden: orden || '',
        menu: menu || '',
        pantalla: pantalla || '',
        inicio,
        final,
      },
    );

    const data: AccesoRow[] = rowsResult.recordset.map((row) => ({
      id_acceso: row.id_acceso ?? '',
      orden: row.orden ?? '',
      nombre: row.nombre ?? '',
      id_objeto: row.id_objeto ?? '',
      icono: row.icono ?? '',
      doform: row.doform ?? '',
      nestado: String(row.nestado),
    }));

    const totalPages = total > 0 ? Math.ceil(total / pageSize) : 0;

    return { data, total, page, pageSize, totalPages };
  }

  // ── Menús (@busc='8') ─────────────────────────────────

  async getMenus(): Promise<MenuOption[]> {
    const result = await this.db.executeProcedure<MenuOption>(
      '[Acceso].[SP_MAcceso]',
      { busc: 8 },
    );
    return (result.recordset || []).map((row) => ({
      id_acceso: row.id_acceso ?? '',
      nommenu: row.nommenu ?? '',
    }));
  }

  // ── Módulos por menú (@busc='9') ──────────────────────

  async getModulos(menuId: string): Promise<MenuOption[]> {
    if (!menuId) return [];

    const result = await this.db.executeProcedure<MenuOption>(
      '[Acceso].[SP_MAcceso]',
      { busc: 9, id_acceso: menuId },
    );
    return (result.recordset || []).map((row) => ({
      id_acceso: row.id_acceso ?? '',
      nommenu: row.nommenu ?? '',
    }));
  }

  // ── Acceso por ID (@busc='3') ─────────────────────────

  async getById(id: string, orden = ''): Promise<AccesoRow | null> {
    // Un id_acceso puede repetirse con distinto orden; se filtra por la pareja.
    const result = await this.db.executeProcedure<SpAccesoRow>(
      '[Acceso].[SP_MAcceso]',
      { busc: 3, id_acceso: id, orden },
    );
    const row = result.recordset[0];
    if (!row) return null;
    return {
      id_acceso: row.id_acceso ?? '',
      orden: row.orden ?? '',
      nombre: row.nombre ?? '',
      id_objeto: row.id_objeto ?? '',
      icono: row.icono ?? '',
      doform: row.doform ?? '',
      nestado: String(row.nestado),
    };
  }

  // ── Guardar (@busc='1') ──────────────────────────────

  async save(dto: SaveAccesoDto): Promise<{ id_acceso: string }> {
    // busc=1 → nuevo, busc=2 → edición (id_acceso_old con valor)
    const busc = dto.id_acceso_old ? 2 : 1;
    const result = await this.db.executeProcedure<SpAccesoRow>(
      '[Acceso].[SP_MAcceso]',
      {
        busc,
        id_acceso: dto.id_acceso,
        acceso_antiguo: dto.id_acceso_old || dto.id_acceso,
        // En edición se ubica la fila por la PK completa (id_acceso, orden).
        orden_antiguo: dto.id_acceso_old ? dto.orden_old || dto.orden : '',
        orden: dto.orden,
        menu: dto.menu,
        pantalla: dto.pantalla,
        nombre: dto.nombre,
        icono: dto.icono,
        doform: dto.doform,
        id_objeto: dto.id_objeto,
        nestado: dto.nestado,
      },
    );
    const row = result.recordset?.[0];
    await this.menuService.invalidateAll();
    return { id_acceso: row?.id_acceso ?? dto.id_acceso };
  }

  // ── Eliminar (@busc='4') ─────────────────────────────

  async delete(id: string, orden = ''): Promise<{ id_acceso: string }> {
    const result = await this.db.executeProcedure<SpAccesoRow>(
      '[Acceso].[SP_MAcceso]',
      { busc: 4, id_acceso: id, orden },
    );
    const row = result.recordset?.[0];
    await this.menuService.invalidateAll();
    return { id_acceso: row?.id_acceso ?? id };
  }
}
