import type { MedusaClient } from "../../../shared/medusa/medusa-client.js";
import { MenuCatalog } from "../../application/menu-catalog.port.js";
import { createMenuItem, type MenuItem } from "../../domain/menu-item.js";

/** An item is a Medusa variant. Medusa's side converts amounts to minor units. */
export class MedusaMenuCatalog extends MenuCatalog {
  constructor(private readonly medusa: MedusaClient) {
    super();
  }

  async list(tenantId: string): Promise<MenuItem[]> {
    const { items } = await this.medusa.get<{ items: MenuItem[] }>(tenantId, "/menu");
    return items.map(createMenuItem);
  }
}
