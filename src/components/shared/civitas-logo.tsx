import Image from "next/image";
import { cn } from "@/lib/utils/cn";

interface CivitasLogoProps {
  size?: number;
  variant?: "default" | "light";
  className?: string;
}

export function CivitasLogo({
  size = 32,
  variant = "default",
  className,
}: CivitasLogoProps) {
  const isLight = variant === "light";

  return (
    <Image
      src="/logo-civitas.png"
      alt="Logo Civitas"
      width={size}
      height={size}
      priority
      className={cn(
        "shrink-0 object-contain",
        isLight && "rounded-lg bg-white p-0.5 shadow-xs",
        className,
      )}
    />
  );
}
