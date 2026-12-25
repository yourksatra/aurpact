export function AurpactMark({
  variant = "dark",
  size = 28,
}: {
  variant?: "dark" | "accent" | "light";
  size?: number;
}) {
  const stroke =
    variant === "light"
      ? "#FFFFFF"
      : variant === "accent"
        ? "#2563EB"
        : "#09090B";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="22"
        y="12"
        width="14"
        height="40"
        rx="7"
        transform="rotate(28 29 32)"
        fill={stroke}
      />
      <circle
        cx="45"
        cy="43"
        r="9"
        stroke={stroke}
        strokeWidth="4.5"
      />
    </svg>
  );
}
