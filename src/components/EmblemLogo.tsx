export function EmblemIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M24 4L40 10V22.5C40 33.2 32.9 40.9 24 44C15.1 40.9 8 33.2 8 22.5V10L24 4Z"
        fill="#7A1216"
        stroke="#C99A2E"
        strokeWidth="2"
      />
      <path
        d="M24 9.5L35 13.7V22.2C35 30 29.9 35.8 24 38.4C18.1 35.8 13 30 13 22.2V13.7L24 9.5Z"
        stroke="#E5C158"
        strokeWidth="0.9"
        strokeOpacity="0.6"
      />
      <path
        d="M24 14.5L26.55 20.1L32.7 20.75L28.05 24.9L29.38 31L24 27.8L18.62 31L19.95 24.9L15.3 20.75L21.45 20.1L24 14.5Z"
        fill="#E5C158"
      />
    </svg>
  );
}
