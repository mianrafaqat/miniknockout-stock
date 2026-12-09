import React, { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase/config";

const inputClass =
  "w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm placeholder:text-emerald-900/40 focus:border-emerald-600 focus:outline-none";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const code = err?.code || "";
      setError(
        code === "auth/network-request-failed"
          ? "No internet connection. Check your network and try again."
          : code === "auth/too-many-requests"
            ? "Too many attempts. Wait a few minutes, then try again."
            : code === "auth/invalid-api-key" || code === "auth/configuration-not-found"
              ? "The app is not configured correctly (Firebase keys). Contact the administrator."
              : "Wrong email or password."
      );
    }
    setBusy(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4faf5] px-5">
      <form
        onSubmit={submit}
        className="w-full max-w-sm space-y-4 rounded-2xl border border-emerald-200/85 bg-white p-6 shadow-2xs"
      >
        <div className="text-center">
          <h1 className="text-xl font-semibold text-emerald-950">Kids Garments Ledger</h1>
          <p className="mt-1 text-xs text-emerald-800/75">Sign in to continue.</p>
        </div>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          aria-label="Email"
          autoComplete="username"
          className={inputClass}
        />
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          aria-label="Password"
          autoComplete="current-password"
          className={inputClass}
        />
        {error && <p className="text-xs text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full whitespace-nowrap rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
        >
          {busy ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </div>
  );
}
