import { Link } from 'react-router-dom';
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link className={`brand${light ? ' brand-light' : ''}`} to="/" aria-label="Vatavriksha home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 40 40" fill="none">
          <path
            d="M20 30V17M20 23l-9-6m9 3 10-7M20 30l-6 5m6-5 6 5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M20 7c-7-6-15 1-11 8-7 5-1 14 7 9 5 5 13 2 12-4 10-3 7-14-1-13-2-5-6-4-7 0Z"
            stroke="currentColor"
            strokeWidth="1.7"
          />
        </svg>
      </span>
      <span>
        Vatavriksha<small>Our roots. Our stories.</small>
      </span>
    </Link>
  );
}
export function RootIllustration() {
  return (
    <svg viewBox="0 0 500 410" fill="none" aria-hidden="true" className="root-illustration">
      <circle cx="250" cy="185" r="160" fill="#dbe6d8" />
      <circle cx="250" cy="185" r="127" stroke="#9db39e" strokeDasharray="3 9" />
      <path
        d="M248 325V150m0 112-68-54m68 13 77-62m-77 33-42-51m42 25 18-48M248 325l-71 33m71-33 68 33m-68-33-10 42"
        stroke="#365d49"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M101 194c-20-46 19-89 63-72 8-58 77-77 110-32 43-43 114-5 102 45 59 5 63 79 11 94-18 44-69 47-100 20-41 29-93 21-111-16-31 19-67-3-75-39Z"
        fill="#63836a"
      />
      <path
        d="M250 323V173m0 83-64-48m64 11 74-45m-74 19-38-52"
        stroke="#faf8f2"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="186" cy="207" r="7" fill="#ddbd7c" />
      <circle cx="324" cy="174" r="7" fill="#ddbd7c" />
      <circle cx="212" cy="141" r="7" fill="#ddbd7c" />
      <path d="M72 365h356" stroke="#b3c2ae" strokeWidth="2" />
      <circle cx="250" cy="172" r="8" fill="#ddbd7c" />
    </svg>
  );
}
