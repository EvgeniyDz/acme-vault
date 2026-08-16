import React, { useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { api } from "../../shared/api.js";
import type { User } from "../../shared/types.js";
import { Logo } from "../../ui/Logo.js";

export function Auth({ onAuth }: { onAuth: (u: User) => void }) {
  const [register, setRegister] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const x = await api(`/auth/${register ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify(data),
      });
      onAuth(x.user);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="auth-page">
      <section className="auth-art">
        <Logo />
        <div className="art-copy">
          <span className="eyebrow light">SECURE BY DESIGN</span>
          <h1>
            Your most important deal,
            <br />
            organized and protected.
          </h1>
          <p>
            One calm, controlled space for every document, stakeholder, and
            decision.
          </p>
          <div className="trust">
            <ShieldCheck />
            <span>Enterprise-grade access controls</span>
          </div>
        </div>
        <div className="orb orb-a" />
        <div className="orb orb-b" />
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <span className="mobile-logo">
            <Logo />
          </span>
          <h2>{register ? "Create your workspace" : "Welcome back"}</h2>
          <p>
            {register
              ? "Start your secure data room in minutes."
              : "Sign in to continue to Acme Vault."}
          </p>
          <form onSubmit={submit}>
            {register && (
              <label>
                Full name
                <input
                  name="name"
                  autoComplete="name"
                  placeholder="Alex Morgan"
                  required
                />
              </label>
            )}
            <label>
              Work email
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                required
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete={register ? "new-password" : "current-password"}
                placeholder="At least 8 characters"
                minLength={8}
                required
              />
            </label>
            {error && <div className="form-error">{error}</div>}
            <button className="primary wide" disabled={busy}>
              {busy ? (
                <Loader2 className="spin" size={18} />
              ) : register ? (
                "Create account"
              ) : (
                "Sign in"
              )}
            </button>
          </form>
          <div className="auth-switch">
            {register ? "Already have an account?" : "New to Acme Vault?"}{" "}
            <button
              onClick={() => {
                setRegister(!register);
                setError("");
              }}
            >
              {register ? "Sign in" : "Create account"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
