import Image from "next/image";
import { cn } from "@/lib/utils/cn";

interface CivitasLogoProps {
  size?: number;
  variant?: "default" | "light";
  className?: string;
}

export function CivitasLogo({
  size = 32,
  className,
}: CivitasLogoProps) {
  return (
    <Image
      src="/logo-civitas.png"
      alt="Logo Civitas"
      width={size}
      height={size}
      priority
      className={cn("shrink-0 object-contain", className)}
    />
  );
}
