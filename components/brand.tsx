import type { ReactNode } from "react";

export function PizzaMark() {
  return (
    <svg className="mark" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#FFF6EA" />
      <path
        d="M32 10 52 48c-6 5-13 7.5-20 7.5S18 53 12 48L32 10Z"
        fill="#F4C04A"
        stroke="#5C3317"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M17 46.5c5 4 10 5.8 15 5.8s10-1.8 15-5.8" fill="none" stroke="#F8E7C0" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="33" cy="30" r="2.8" fill="#A31B14" />
      <circle cx="39" cy="38" r="2.4" fill="#A31B14" />
      <circle cx="28" cy="39" r="2.2" fill="#7C140F" />
    </svg>
  );
}

export function Header({ children }: { children?: ReactNode }) {
  return (
    <header className="topbar">
      <div className="bar-inner">
        <div className="brand">
          <PizzaMark />
          <div>
            <div className="brand-name">Brooklyn Joes</div>
            <div className="brand-sub">Pizza</div>
          </div>
        </div>
        {children}
      </div>
    </header>
  );
}
