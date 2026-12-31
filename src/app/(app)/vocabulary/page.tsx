"use client";
import { Suspense } from "react";
import { Splash } from "@/components/RequireLearner";
import { useMessages } from "@/lib/useMessages";
import { vocabularyMessages } from "@/messages/vocabulary";
import { VocabularyTrainer } from "@/components/vocabulary/VocabularyTrainer";

export default function VocabularyPage() {
  const t = useMessages(vocabularyMessages);
  return (
    <Suspense fallback={<Splash label={t("splash")} />}>
      <VocabularyTrainer />
    </Suspense>
  );
}
