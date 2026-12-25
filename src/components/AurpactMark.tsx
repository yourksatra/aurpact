export function AurpactMark({
  size = 36,
  alt = "",
  className = "",
}: {
  size?: number;
  alt?: string;
  className?: string;
}) {
  return (
    <img
      src="/brand/icon-acsent-160.jpg"
      alt={alt}
      width={size}
      height={size}
      className={`shrink-0 rounded-lg object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
