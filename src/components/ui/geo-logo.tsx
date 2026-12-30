import React from 'react';

interface GeoLogoProps {
  size?: number | string;
  className?: string;
  withBackground?: boolean;
}

export function GeoLogo({ size = 24, className = '', withBackground = true }: GeoLogoProps) {
  if (!withBackground) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="GEO-open logo"
    >
      <path
        d="M44 21L50 15H24L14 25V39L24 49H40L50 39V29H32V35H44V37L38 43H26L20 37V27L26 21H44Z"
        fill="currentColor"
      />
    </svg>
  );
}

return (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="GEO-open logo"
  >
      <rect width="64" height="64" rx="14" fill="#09090b" />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="13"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="2"
      />
      <path
        d="M44 21L50 15H24L14 25V39L24 49H40L50 39V29H32V35H44V37L38 43H26L20 37V27L26 21H44Z"
        fill="#ffffff"
      />
    </svg>
  );
}
