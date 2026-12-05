import { Link } from 'react-router-dom';

/**
 * The supplied Handshake lockup is used directly on light surfaces. On navy
 * surfaces it sits on a paper plate so the navy wordmark keeps its contrast.
 */
export function Brand({
  size = 'md',
  inverted = false,
}: {
  size?: 'sm' | 'md';
  inverted?: boolean;
}) {
  if (inverted) {
    return (
      <Link
        to="/"
        className="inline-flex rounded-xl bg-paper-50 px-3 py-2 shadow-sm ring-1 ring-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-900"
        aria-label="Handshake home"
      >
        <img
          src="/brand/handshake-lockup.png"
          alt=""
          className={size === 'sm' ? 'h-6 w-auto' : 'h-7 w-auto'}
        />
      </Link>
    );
  }

  return (
    <Link
      to="/"
      className="inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
      aria-label="Handshake home"
    >
      <img
        src="/brand/handshake-lockup.png"
        alt=""
        className={size === 'sm' ? 'h-7 w-auto' : 'h-8 w-auto'}
      />
    </Link>
  );
}
