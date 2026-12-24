// CloudBase (Tencent) sign-in: the account check, the email-code dialog and sign-out. The sync itself is the
// data core (core/cloud.js); this only connects the account and asks for a pull after signing in.
/* global pullCloudState, markAuthExpired */
import React, { useState, useSyncExternalStore } from "react";
import { T, useLang } from "../kit/T.jsx";
import { i18nReady, tr } from "../i18n.js";
import { pageState } from "../page.js";

const listeners = new Set();
let account = { user: null, status: "", error: false };
const set = patch => { account = { ...account, ...patch }; listeners.forEach(listener => listener()); };
const useAccount = () => useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener); }, () => account, () => account);
const dialog = () => document.querySelector("#cloudbaseAuthDialog");

export async function refreshCloudBaseAccount() {
  if (!globalThis.cloudBaseAdapter) return null;
  let login = null;
  try {
    login = await pageState.cloudBaseAdapter.loginState();
  } catch (error) {
    console.warn("CloudBase account check failed", error);
  }
  set({ user: login?.user || null });
  return login;
}

export async function openCloudBaseAuth() {
  if (!globalThis.cloudBaseAdapter) return;
  set({ status: "", error: false });
  await refreshCloudBaseAccount();
  dialog()?.showModal();
}

export function CloudbaseAuthDialog() {
  useLang();
  const { user, status, error } = useAccount();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(""); // "send" | "signin"
  const t = (key, fallback) => (i18nReady() ? tr(key) : fallback);
  const close = () => dialog()?.close();

  async function sendCode(event) {
    const input = event.currentTarget.form.elements.cloudbaseEmail;
    if (!email.trim() || !input.checkValidity()) { input.reportValidity(); return; }
    setBusy("send");
    set({ status: "", error: false });
    try {
      await pageState.cloudBaseAdapter.sendEmailCode(email.trim());
      set({ status: tr("cloudbase.sent") });
      event.currentTarget.form.elements.cloudbaseCode.focus();
    } catch (failure) {
      console.warn("CloudBase verification request failed", failure);
      set({ status: failure?.message || tr("cloudbase.error"), error: true });
    } finally {
      setBusy("");
    }
  }

  async function signIn(event) {
    event.preventDefault();
    setBusy("signin");
    set({ status: "", error: false });
    try {
      await pageState.cloudBaseAdapter.signInWithEmailCode(email, code);
      pageState.coreCloud.setAuthExpired(false);
      await refreshCloudBaseAccount();
      set({ status: tr("cloudbase.connected") });
      const pullResult = await pullCloudState();
      if (pullResult?.outcome === "auth") markAuthExpired();
      setTimeout(close, 450);
    } catch (failure) {
      console.warn("CloudBase sign-in failed", failure);
      set({ status: failure?.message || tr("cloudbase.error"), error: true });
    } finally {
      setBusy("");
    }
  }

  async function signOut() {
    await pageState.cloudBaseAdapter.signOut();
    markAuthExpired();
    set({ user: null, status: tr("cloudbase.signedOut"), error: false });
  }

  return (
    <dialog id="cloudbaseAuthDialog" className="cloudbase-auth-dialog">
      <form method="dialog" id="cloudbaseAuthForm" onSubmit={signIn}>
        <header>
          <div>
            <span className="kicker" id="cloudbaseAuthKicker"><T k="cloudbase.kicker">{"PRIVATE SYNC"}</T></span>
            <h2 id="cloudbaseAuthTitle"><T k="cloudbase.title">{"连接腾讯云同步"}</T></h2>
          </div>
          <button className="icon-button close-cloudbase-auth" type="button" aria-label={t("cloudbase.close", "关闭")} onClick={close}>{"×"}</button>
        </header>
        <div className="cloudbase-auth-body">
          <p id="cloudbaseAuthIntro"><T k="cloudbase.intro">{"使用邮箱验证码登录。会话有效期间无需重复验证，数据只写入你自己的 CloudBase 环境。"}</T></p>
          {" "}
          <label>
            <span id="cloudbaseEmailLabel"><T k="cloudbase.email">{"邮箱"}</T></span>
            <input id="cloudbaseEmail" name="cloudbaseEmail" type="email" autoComplete="email" required placeholder="you@example.com"
              value={email} onChange={event => setEmail(event.target.value)} />
          </label>
          {" "}
          <div className="cloudbase-code-row">
            <label>
              <span id="cloudbaseCodeLabel"><T k="cloudbase.code">{"验证码"}</T></span>
              <input id="cloudbaseCode" name="cloudbaseCode" inputMode="numeric" autoComplete="one-time-code" pattern={"[0-9]{6}"} maxLength="6" required
                placeholder={t("cloudbase.codePlaceholder", "6位验证码")} value={code} onChange={event => setCode(event.target.value)} />
            </label>
            {" "}
            <button className="secondary-button" id="cloudbaseSendCode" type="button" disabled={busy === "send"} onClick={sendCode}>
              {busy === "send" ? t("cloudbase.sending", "发送中…") : t("cloudbase.send", "发送验证码")}
            </button>
          </div>
          <p className={`cloudbase-auth-status${error ? " error" : ""}`} id="cloudbaseAuthStatus" role="status">{status}</p>
          <p className="cloudbase-auth-note" id="cloudbaseAuthNote"><T k="cloudbase.note">{"首次部署者需要在 CloudBase 控制台开启“邮箱验证码 → 邮件代发”。这是一次性免费设置。"}</T></p>
        </div>
        <footer>
          <button className="secondary-button" id="cloudbaseSignOut" type="button" hidden={!user} onClick={() => void signOut()}>{t("cloudbase.signOut", "退出登录")}</button>
          {" "}
          <span className="dialog-footer-spacer"></span>
          {" "}
          <button className="secondary-button close-cloudbase-auth" id="cloudbaseAuthCancel" type="button" onClick={close}><T k="cloudbase.later">{"稍后"}</T></button>
          {" "}
          <button className="primary-button" id="cloudbaseAuthConfirm" type="submit" disabled={busy === "signin"}>
            {busy === "signin" ? t("cloudbase.signingIn", "登录中…") : t("cloudbase.confirm", "登录并同步")}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

Object.assign(globalThis, { refreshCloudBaseAccount, openCloudBaseAuth });
