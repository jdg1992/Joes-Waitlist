"use client";

import { useRef, useState } from "react";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"] as const;

export function PinForm({
  pinLength,
  showDemoHint,
  configError,
}: {
  pinLength: number;
  showDemoHint: boolean;
  configError: string;
}) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState(configError);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const busyRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit(value: string) {
    if (busyRef.current) return;
    if (value.length !== pinLength) {
      setError("Enter the whole PIN.");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: value }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(data?.error || "That PIN is not right.");
        setPin("");
        setShake(true);
        return;
      }
      window.location.href = "/waitlist";
    } catch {
      setError("Could not reach the server.");
      setShake(true);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function apply(next: string) {
    const digits = next.replace(/\D/g, "").slice(0, pinLength);
    setPin(digits);
    setError("");
    if (digits.length === pinLength) void submit(digits);
  }

  function press(key: (typeof KEYS)[number]) {
    if (busy) return;
    if (key === "clear") {
      setPin("");
      setError("");
      return;
    }
    if (key === "back") {
      setPin((current) => current.slice(0, -1));
      setError("");
      return;
    }
    apply(pin + key);
  }

  return (
    <form
      className="login-card"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(pin);
      }}
    >
      <h1>Host sign-in</h1>
      <p>The waitlist stays behind this PIN, so phone numbers are not public.</p>
      <div className={`pin-boxes${shake ? " bad" : ""}`} onAnimationEnd={() => setShake(false)} aria-hidden="true">
        {Array.from({ length: pinLength }, (_, index) => (
          <span key={index} className={index < pin.length ? "pin-box on" : "pin-box"} />
        ))}
      </div>
      <input
        ref={inputRef}
        className="pin-capture"
        inputMode="numeric"
        autoComplete="off"
        aria-label="Host PIN"
        value={pin}
        onChange={(event) => apply(event.target.value)}
        autoFocus
      />
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="keypad">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            className={key === "clear" || key === "back" ? "key small" : "key"}
            onClick={() => press(key)}
            disabled={busy || Boolean(configError)}
            aria-label={key === "back" ? "Delete" : key === "clear" ? "Clear" : key}
          >
            {key === "back" ? "Delete" : key === "clear" ? "Clear" : key}
          </button>
        ))}
      </div>
      <button className="btn btn-primary" type="submit" disabled={busy || Boolean(configError)}>
        {busy ? "Checking…" : "Unlock"}
      </button>
      {showDemoHint ? (
        <p className="demo-hint">
          <span>Demo PIN</span>
          4821
        </p>
      ) : null}
    </form>
  );
}
