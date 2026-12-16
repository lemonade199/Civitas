import logoCivitas from "../assets/images/logo-civitas.png";

interface CivitasLogoProps {
  size?: number;
  variant?: "default" | "light";
  className?: string;
}

export function CivitasLogo({
  size = 32,
  className = "",
}: CivitasLogoProps) {
  return (
    <img
      src={logoCivitas}
      alt="Logo Civitas"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`shrink-0 object-contain ${className}`.trim()}
    />
  );
}
