"use client";
import { Suspense } from "react";
import { MushafReader } from "@/components/mushaf/MushafReader";
import { Spinner } from "@/components/ui";

export default function MushafRoute() {
  return (
    <Suspense fallback={<Spinner />}>
      <MushafReader />
    </Suspense>
  );
}
