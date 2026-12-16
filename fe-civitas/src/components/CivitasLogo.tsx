import logoCivitas from "../assets/images/logo-civitas.png";

interface CivitasLogoProps {
  size?: number;
  variant?: "default" | "light";
  className?: string;
}

export function CivitasLogo({
  size = 32,
  variant = "default",
  className = "",
}: CivitasLogoProps) {
  const isLight = variant === "light";

  return (
    <img
      src={logoCivitas}
      alt="Logo Civitas"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`shrink-0 object-contain ${
        isLight ? "rounded-lg bg-white p-0.5 shadow-xs" : ""
      } ${className}`.trim()}
    />
  );
}
