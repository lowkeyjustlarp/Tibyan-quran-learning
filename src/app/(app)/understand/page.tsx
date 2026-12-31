"use client";
import { Suspense } from "react";
import { Splash } from "@/components/RequireLearner";
import { useMessages } from "@/lib/useMessages";
import { understandMessages } from "@/messages/understand";
import { UnderstandStudio } from "@/components/understand/UnderstandStudio";

export default function UnderstandPage() {
  const t = useMessages(understandMessages);
  return (
    <Suspense fallback={<Splash label={t("splash")} />}>
      <UnderstandStudio />
    </Suspense>
  );
}
