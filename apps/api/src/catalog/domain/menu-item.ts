export interface MenuItem {
  id: string;
  name: string;
  description: string;
  category: string;
  /** What the buyer pays, in minor units. */
  price: number;
  /**
   * What the item costs the shop, in minor units. Required: without it there is
   * no profit to take a commission on, and treating it as zero would charge the
   * shop on its full sales price.
   */
  cost: number;
}
