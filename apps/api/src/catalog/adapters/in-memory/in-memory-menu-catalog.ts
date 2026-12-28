import { MenuCatalog } from "../../application/menu-catalog.port.js";
import type { MenuItem } from "../../domain/menu-item.js";

export class InMemoryMenuCatalog extends MenuCatalog {
  constructor(private readonly menus: Record<string, MenuItem[]>) {
    super();
  }

  async list(tenantId: string): Promise<MenuItem[]> {
    return this.menus[tenantId] ?? [];
  }
}
