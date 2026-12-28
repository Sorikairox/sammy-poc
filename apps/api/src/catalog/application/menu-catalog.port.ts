import type { MenuItem } from "../domain/menu-item.js";

export abstract class MenuCatalog {
  abstract list(tenantId: string): Promise<MenuItem[]>;
}
