import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface RoutePlaceholderProps {
  title: string;
  route: string;
  access: string;
  description: string;
}

export function RoutePlaceholder({
  title,
  route,
  access,
  description,
}: RoutePlaceholderProps) {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-3xl items-center justify-center px-4 py-12">
      <Card className="w-full">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <Badge variant="outline" className="font-mono">
              {route}
            </Badge>
            <Badge variant="secondary">{access}</Badge>
          </div>
          <CardTitle className="pt-2 text-2xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3 text-sm text-muted-foreground">
          <span>Placeholder route siap dikembangkan oleh tim frontend.</span>
          <Link href="/" className="text-primary underline underline-offset-4">
            Kembali ke beranda
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
