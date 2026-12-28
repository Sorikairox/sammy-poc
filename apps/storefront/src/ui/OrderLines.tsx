import { formatMoney } from "../domain/format";

interface Props {
  lines: { id: string; name: string; quantity: number; price: number }[];
  total: number;
  currency: string;
}

export function OrderLines({ lines, total, currency }: Props) {
  return (
    <>
      <ul>
        {lines.map(({ id, name, quantity, price }) => (
          <li key={id} className="border-line flex justify-between gap-4 border-b py-3">
            <span>
              <span className="text-muted mr-3 tabular-nums">{quantity}</span>
              {name}
            </span>
            <span className="tabular-nums">{formatMoney(price * quantity, currency)}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between py-4 text-lg font-bold">
        <span>合計（税込）</span>
        <span className="tabular-nums">{formatMoney(total, currency)}</span>
      </p>
    </>
  );
}
