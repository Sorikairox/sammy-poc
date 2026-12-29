import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { Loader } from "./animations/Loader";
import { StepActions } from "./checkout/StepLayout";
import { messageFor, useGateways } from "./gateways";

/**
 * One account works in every shop on the platform, so returning buyers may be new to this one.
 * With `back`, it is a step of the checkout.
 */
export function AccountForm({ back }: { back?: ReactNode }) {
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

  const send = (
    <button className="button" disabled={submit.isPending}>
      {submit.isPending ? <Loader label="少々お待ちください" size="size-9" /> : isNew ? "アカウントを作成" : "ログイン"}
    </button>
  );
  const change = (
    <button
      type="button"
      className="link"
      onClick={() => {
        submit.reset();
        setIsNew(!isNew);
      }}
    >
      {isNew ? "アカウントをお持ちの方" : "はじめての方"}
    </button>
  );

  return (
    <form
      className={back ? "flex flex-1 flex-col gap-4" : "grid gap-4"}
      onSubmit={(event) => {
        event.preventDefault();
        submit.mutate(new FormData(event.currentTarget));
      }}
    >
      {isNew && (
        <label className="grid gap-1">
          お名前（受け取りの際にお呼びします）
          <input className="field" name="name" autoComplete="name" required maxLength={100} />
        </label>
      )}
      <label className="grid gap-1">
        メールアドレス
        <input className="field" name="email" type="email" autoComplete="email" required />
      </label>
      <label className="grid gap-1">
        {isNew ? "パスワード（10文字以上）" : "パスワード"}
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
      {back ? (
        <>
          <div>{change}</div>
          <StepActions back={back}>{send}</StepActions>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {send}
          {change}
        </div>
      )}
    </form>
  );
}
