"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  interactiveCard,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

export interface StatPopupCardProps {
  label: string;
  value: string | number;
  hint: string;
  valueClass: string;
  detail: string;
}

/** Summary metric card that opens a popup explaining how the number is defined. */
export function StatPopupCard({
  label,
  value,
  hint,
  valueClass,
  detail,
}: StatPopupCardProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Card
          role="button"
          tabIndex={0}
          className={cn(interactiveCard, "text-left")}
        >
          <CardHeader className="pb-2">
            <CardDescription>{label}</CardDescription>
            <CardTitle className={cn("text-3xl font-bold", valueClass)}>
              {value}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-start justify-between gap-2 text-xs text-muted-foreground">
            <span>{hint}</span>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-primary" />
          </CardContent>
        </Card>
      </DialogTrigger>
      <DialogContent className="rounded-3xl">
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription className="pt-1 text-sm leading-relaxed">
            {detail}
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-end justify-between rounded-2xl bg-muted p-4">
          <div>
            <p className="text-xs text-muted-foreground">Nilai saat ini</p>
            <p className={cn("text-2xl font-bold", valueClass)}>{value}</p>
          </div>
          <Button size="sm" className="rounded-full" asChild>
            <Link href="/transparency">
              Lihat detail
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
