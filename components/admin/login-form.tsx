"use client";

import { useActionState, useEffect, useRef, useState, type KeyboardEvent } from "react";

import type { LoginState } from "@/app/admin/login/actions";
import { authenticate } from "@/app/admin/login/actions";
import type { AdminLocale } from "@/lib/admin-locale";
import { ControlIcon } from "./control-icon";
import { useSecretVisibility } from "./use-secret-visibility";
import css from "./login.module.css";

const initialState: LoginState = {};

type LoginFormProps = {
  locale: AdminLocale;
};

export function LoginForm({ locale }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(authenticate, initialState);
  const isZh = locale === "zh";
  const account = useRef<HTMLInputElement>(null);
  const submittedName = useRef("");
  const password = useRef<HTMLInputElement>(null);
  const { visible: revealed, setVisible: setRevealed, guard } = useSecretVisibility();
  const [caps, setCaps] = useState(false);
  const [dismissed, setDismissed] = useState<LoginState>();
  const error = !pending && dismissed !== state ? state.error : undefined;
  const toggleLabel = revealed ? (isZh ? "隐藏密码" : "Hide password") : (isZh ? "显示密码" : "Show password");

  useEffect(() => {
    if (!state.error || pending) return;
    // React resets uncontrolled fields after an action resolves, even for a rejected sign-in.
    if (account.current) account.current.value = submittedName.current;
    if (password.current) {
      password.current.value = "";
      password.current.focus();
    }
  }, [state, pending]);

  function readCaps(event: KeyboardEvent<HTMLInputElement>) {
    setCaps(event.getModifierState("CapsLock"));
  }

  return (
    <form action={formAction} className={"auth-form " + css.form} aria-busy={pending}
      onSubmit={() => {
        submittedName.current = account.current?.value ?? "";
        setRevealed(false);
        setCaps(false);
      }}
      onInput={() => { if (error) setDismissed(state); }}>
      <input type="hidden" name="locale" value={locale} />
      <div className="field-stack">
        <label className="field-label" htmlFor="username">
          {isZh ? "管理员账号" : "Admin username"}
        </label>
        <input ref={account} id="username" name="username" type="text" autoComplete="username"
          readOnly={pending} autoCapitalize="off" spellCheck={false} enterKeyHint="next" required className="field-input" />
      </div>
      <div className="field-stack">
        <label className="field-label" htmlFor="password">
          {isZh ? "管理员密码" : "Admin password"}
        </label>
        <div className={css.secret} {...guard}>
          <input ref={password} id="password" name="password" type={revealed ? "text" : "password"}
            autoComplete="current-password" spellCheck={false} autoCapitalize="off" autoCorrect="off" enterKeyHint="go"
            required readOnly={pending} className="field-input" aria-describedby={error ? "login-error" : undefined}
            onKeyDown={readCaps} onKeyUp={readCaps} onBlur={() => setCaps(false)} />
          <button type="button" className={css.reveal} disabled={pending} aria-controls="password"
            title={toggleLabel} aria-label={toggleLabel}
            onMouseDown={event => event.preventDefault()} onClick={() => { password.current?.focus({ preventScroll: true }); setRevealed(!revealed); }}>
            <ControlIcon size={20} name={revealed ? "hidden" : "eye"} />
          </button>
        </div>
        {caps && <small role="status" className={css.caps}>⇪ {isZh ? "大写锁定已开启" : "Caps Lock is on"}</small>}
      </div>
      {error && <p id="login-error" role="alert" className={"form-error " + css.error}>{error}</p>}
      <button type="submit" className="primary-button auth-submit" disabled={pending}>
        {pending ? (isZh ? "验证中…" : "Verifying…") : isZh ? "进入后台" : "Enter admin"}
      </button>
    </form>
  );
}
