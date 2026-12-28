import { useEffect, useRef } from "react";
import type { PaymentForm } from "../application/ports";

/** The payment form brings its own fields: this is only where they go. */
export function PaymentFields({ form }: { form: PaymentForm }) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!container.current) return;
    form.mount(container.current);
    return () => form.unmount();
  }, [form]);
  return <div ref={container} className="text-muted mb-6" />;
}
