import { useId } from "react";

/**
 * Latar abstrak halus untuk Beranda.
 *
 * - <PageBackdrop /> : satu layer untuk seluruh halaman (di belakang konten).
 *   Pasang sebagai anak pertama elemen akar halaman yang memakai
 *   `relative isolate overflow-x-clip`.
 * - <HeroDecor />    : dekorasi di atas foto hero (di bawah teks hero).
 *
 * Palet: navy #14213D, amber #FCA311, mist #E5E5E5, putih. Semua dekorasi
 * beropasitas rendah, aria-hidden, dan tidak menerima klik. Gerak hanya
 * float 20 detik pada satu blob dan otomatis berhenti saat
 * prefers-reduced-motion (lihat blok reduced-motion di index.css).
 */

const BLOB_A =
  "M300 40C420 30 540 110 560 240C580 370 490 500 360 550C230 600 90 540 50 410C10 280 60 150 160 90C210 60 250 44 300 40Z";
const BLOB_B =
  "M280 30C400 20 520 90 550 210C580 330 520 470 400 530C280 590 130 560 70 450C10 340 40 200 120 120C170 70 220 36 280 30Z";

function Blob({
  path,
  color,
  opacity,
  className,
  float = false,
}: {
  path: string;
  color: string;
  opacity: number;
  className: string;
  float?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 600 600"
      focusable="false"
      className={`absolute ${className} ${float ? "cvl-float" : ""}`}
    >
      <path d={path} fill={color} fillOpacity={opacity} />
    </svg>
  );
}

function Dots({
  color,
  opacity,
  className,
}: {
  color: string;
  opacity: number;
  className: string;
}) {
  const id = `dots-${useId().replace(/:/g, "")}`;
  return (
    <svg focusable="false" className={`absolute h-48 w-48 sm:h-64 sm:w-64 ${className}`}>
      <defs>
        <pattern id={id} width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.3" fill={color} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} opacity={opacity} />
    </svg>
  );
}

export function PageBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {/* sekitar bagian Layanan Pengaduan */}
      <Blob
        path={BLOB_A}
        color="#14213D"
        opacity={0.05}
        className="-right-28 top-[17%] h-[420px] w-[420px] sm:h-[560px] sm:w-[560px]"
        float
      />
      <Blob
        path={BLOB_B}
        color="#FCA311"
        opacity={0.08}
        className="right-[8%] top-[22%] h-[200px] w-[200px] sm:h-[260px] sm:w-[260px]"
      />
      <Dots color="#14213D" opacity={0.07} className="left-6 top-[14%]" />

      {/* sekitar bagian Transparansi */}
      <Blob
        path={BLOB_B}
        color="#14213D"
        opacity={0.05}
        className="-left-32 top-[33%] h-[420px] w-[420px] sm:h-[520px] sm:w-[520px]"
        float
      />

      {/* sekitar Instansi dan FAQ */}
      <Blob
        path={BLOB_A}
        color="#FCA311"
        opacity={0.07}
        className="-right-20 top-[72%] h-[320px] w-[320px] sm:h-[440px] sm:w-[440px]"
      />
      <Dots color="#14213D" opacity={0.07} className="right-8 top-[70%]" />
      <Blob
        path={BLOB_B}
        color="#14213D"
        opacity={0.045}
        className="-left-24 top-[88%] h-[360px] w-[360px] sm:h-[480px] sm:w-[480px]"
      />
    </div>
  );
}

export function HeroDecor() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <Blob
        path={BLOB_A}
        color="#FCA311"
        opacity={0.1}
        className="-right-24 -top-28 h-[420px] w-[420px] sm:h-[560px] sm:w-[560px]"
        float
      />
      <Blob
        path={BLOB_B}
        color="#FFFFFF"
        opacity={0.05}
        className="-bottom-32 right-[18%] h-[300px] w-[300px] sm:h-[400px] sm:w-[400px]"
      />
      <Dots color="#FFFFFF" opacity={0.08} className="bottom-10 right-6" />
      <svg
        viewBox="0 0 800 200"
        preserveAspectRatio="none"
        focusable="false"
        className="absolute inset-x-0 bottom-0 h-24 w-full sm:h-32"
      >
        <path
          d="M0 150C160 90 300 190 460 140C600 96 700 110 800 70"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={0.1}
          strokeWidth="1.5"
        />
        <path
          d="M0 180C180 130 320 200 480 165C620 133 720 145 800 110"
          fill="none"
          stroke="#FCA311"
          strokeOpacity={0.2}
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}