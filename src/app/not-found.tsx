import Link from "next/link";
import { FileQuestion, Home, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function RootNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <Card>
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-muted text-primary">
            <FileQuestion className="h-6 w-6" />
          </div>
          <p className="font-mono text-xs font-semibold tracking-wider text-muted-foreground">
            404
          </p>
          <CardTitle className="text-xl text-primary">
            Halaman Tidak Ditemukan
          </CardTitle>
          <CardDescription>
            Halaman atau tautan yang Anda buka tidak tersedia atau telah
            dipindahkan.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/">
              <Home className="h-4 w-4" />
              Kembali ke Beranda
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/track">
              <Search className="h-4 w-4" />
              Lacak Laporan
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
