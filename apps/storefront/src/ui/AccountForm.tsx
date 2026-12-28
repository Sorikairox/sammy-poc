import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader } from "./animations/Loader";
import { messageFor, useGateways } from "./gateways";

/** One account works in every shop on the platform, so returning buyers may be new to this one. */
export function AccountForm() {
  const gateways = useGateways();
  const queryClient = useQueryClient();
  const [isNew, setIsNew] = useState(true);

  const submit = useMutation({
    mutationFn: (form: FormData) => {
      const field = (name: string) => String(form.get(name) ?? "");
      const credentials = { email: field("email"), password: field("password") };
      return isNew
        ? gateways.account.signUp({ ...credentials, name: field("name") })
        : gateways.account.signIn(credentials);
    },
    onSuccess: (buyer) => queryClient.setQueryData(["buyer"], buyer),
  });

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit.mutate(new FormData(event.currentTarget));
      }}
    >
      {isNew && (
        <label className="grid gap-1">
          Name for the order
          <input className="field" name="name" autoComplete="name" required maxLength={100} />
        </label>
      )}
      <label className="grid gap-1">
        Email
        <input className="field" name="email" type="email" autoComplete="email" required />
      </label>
      <label className="grid gap-1">
        {isNew ? "Password (at least 10 characters)" : "Password"}
        <input
          className="field"
          name="password"
          type="password"
          autoComplete={isNew ? "new-password" : "current-password"}
          minLength={isNew ? 10 : undefined}
          required
        />
      </label>
      {submit.isError && (
        <p role="alert" className="font-semibold">
          {messageFor(submit.error)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <button className="button" disabled={submit.isPending}>
          {submit.isPending ? <Loader label="One moment" size="size-9" /> : isNew ? "Create account" : "Sign in"}
        </button>
        <button
          type="button"
          className="link"
          onClick={() => {
            submit.reset();
            setIsNew(!isNew);
          }}
        >
          {isNew ? "I already have an account" : "Create an account"}
        </button>
      </div>
    </form>
  );
}
