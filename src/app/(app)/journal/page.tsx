"use client";
import { Suspense } from "react";
import { Splash } from "@/components/RequireLearner";
import { useMessages } from "@/lib/useMessages";
import { journalMessages } from "@/messages/journal";
import { Journal } from "@/components/journal/Journal";

export default function JournalPage() {
  const t = useMessages(journalMessages);
  return (
    <Suspense fallback={<Splash label={t("splash")} />}>
      <Journal />
    </Suspense>
  );
}
