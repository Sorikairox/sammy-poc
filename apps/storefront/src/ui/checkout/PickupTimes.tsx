import { formatDay, formatTime } from "../../domain/format";
import { slotsByHour } from "../../domain/pickup";
import { useShop } from "../gateways";

interface Props {
  slots: string[];
  value: string;
  onChange(slot: string): void;
}

/** The hour, then the quarter. */
export function PickupTimes({ slots, value, onChange }: Props) {
  const { timeZone, pickupAddress } = useShop();
  const hours = [...slotsByHour(slots, timeZone)];
  const [hour, quarters] = hours.find(([, times]) => times.includes(value)) ?? hours[0];

  return (
    <>
      <p className="text-xl font-bold">
        {formatDay(value, timeZone)} {formatTime(value, timeZone)}
      </p>
      <p className="text-muted mb-4">{pickupAddress}</p>
      <fieldset className="mb-4">
        <legend className="text-muted mb-1">何時ごろ</legend>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {hours.map(([label, [first]]) => (
            <Choice key={first} name="hour" checked={label === hour} onChoose={() => onChange(first)}>
              {label}時
            </Choice>
          ))}
        </div>
      </fieldset>
      <fieldset className="mb-4">
        <legend className="text-muted mb-1">受け取り時間</legend>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {quarters.map((slot) => (
            <Choice key={slot} name="pickup" checked={slot === value} onChoose={() => onChange(slot)}>
              {formatTime(slot, timeZone)}
            </Choice>
          ))}
        </div>
      </fieldset>
    </>
  );
}

function Choice(props: { name: string; checked: boolean; onChoose(): void; children: React.ReactNode }) {
  return (
    <label className="border-line has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-primary flex min-h-11 cursor-pointer items-center justify-center rounded-lg border tabular-nums has-checked:font-bold has-focus-visible:outline-3">
      <input
        className="sr-only"
        type="radio"
        name={props.name}
        checked={props.checked}
        onChange={() => props.onChoose()}
      />
      <span>{props.children}</span>
    </label>
  );
}
