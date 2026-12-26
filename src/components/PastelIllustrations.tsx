/**
 * Hand-drawn Korean pastel SVG glyphs for the three Kanban columns (To Do / Doing / Done)
 * and decorative botanical accents. Uses currentColor and CSS tokens to adapt smoothly
 * across Cream Atelier (light) and Starry Pastel Night (dark) themes.
 */

export function TodoColumnGlyph({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      width="24"
      height="24"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      {/* Soft pastel watercolor wash */}
      <circle cx="14" cy="14" r="11" fill="currentColor" fillOpacity="0.16" />
      {/* Hand-drawn little cloud & pencil sprout */}
      <path
        d="M8.5 17.5C6.8 17.5 5.5 16.3 5.5 14.7C5.5 13.3 6.5 12.2 7.9 12C8.4 9.9 10.3 8.5 12.5 8.5C15 8.5 17 10.2 17.4 12.5C17.8 12.4 18.2 12.3 18.7 12.3C20.5 12.3 22 13.5 22 15.1C22 16.5 20.8 17.5 19.2 17.5H8.5Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <circle cx="11.5" cy="14.5" r="0.9" fill="currentColor" />
      <circle cx="15" cy="14.5" r="0.9" fill="currentColor" />
      <path
        d="M19.5 7.5L20.3 9.2L22 10L20.3 10.8L19.5 12.5L18.7 10.8L17 10L18.7 9.2L19.5 7.5Z"
        fill="currentColor"
        fillOpacity="0.55"
      />
    </svg>
  );
}

export function DoingColumnGlyph({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      width="24"
      height="24"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="14" cy="14" r="11" fill="currentColor" fillOpacity="0.16" />
      {/* Delicate illustrator brush / sparkle */}
      <path
        d="M18.8 7.4L20.6 9.2C21.1 9.7 21.1 10.5 20.6 11L12.7 18.9L9.4 19.8L10.3 16.5L18.2 8.6C18.7 8.1 18.3 6.9 18.8 7.4Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path
        d="M16.2 10.5L18.5 12.8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M8.5 9.2L9.1 10.6L10.5 11.2L9.1 11.8L8.5 13.2L7.9 11.8L6.5 11.2L7.9 10.6L8.5 9.2Z"
        fill="currentColor"
        fillOpacity="0.7"
      />
      <circle cx="19.5" cy="18.2" r="1.2" fill="currentColor" fillOpacity="0.5" />
    </svg>
  );
}

export function DoneColumnGlyph({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      width="24"
      height="24"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="14" cy="14" r="11" fill="currentColor" fillOpacity="0.16" />
      {/* Botanical sprout wreath & gentle check */}
      <path
        d="M9.5 14.3L12.6 17.4L19 10.8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.2 10.4C8.4 9.5 9.7 9.6 10.3 10.6C9.1 11.5 7.8 11.4 7.2 10.4Z"
        fill="currentColor"
        fillOpacity="0.55"
      />
      <path
        d="M19.8 18.6C20.8 17.5 22 17.5 22.5 18.4C21.5 19.5 20.3 19.5 19.8 18.6Z"
        fill="currentColor"
        fillOpacity="0.55"
      />
    </svg>
  );
}

export function BotanicalSparkleAccent({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      width="32"
      height="16"
      viewBox="0 0 36 18"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 12C7 10 13 6 20 8C25 9.5 30 8 34 5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeOpacity="0.45"
      />
      <path
        d="M11 8.5C11.4 5.5 14 4 16 5.2C15.4 7.5 13.2 8.7 11 8.5Z"
        fill="currentColor"
        fillOpacity="0.35"
      />
      <path
        d="M22 8.5C23.5 11 26.2 11.2 27.5 9.4C25.8 7.7 23.6 7.5 22 8.5Z"
        fill="currentColor"
        fillOpacity="0.3"
      />
      <circle cx="30" cy="4" r="1.2" fill="currentColor" fillOpacity="0.55" />
    </svg>
  );
}
