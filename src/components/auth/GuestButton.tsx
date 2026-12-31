"use client";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui";
import { useMessages } from "@/lib/useMessages";
import { authMessages } from "@/messages/auth";

export function GuestButton({ next, variant = "secondary" }: { next: string; variant?: "secondary" | "primary" }) {
  const t = useMessages(authMessages);
  const { enterGuest } = useAuth();
  const router = useRouter();
  return (
    <div>
      <Button
        variant={variant}
        size="lg"
        className="w-full"
        onClick={() => {
          enterGuest();
          router.push(next);
        }}
      >
        {t("guestBtn")}
      </Button>
      <p className="mt-2 text-center text-xs text-ink-soft">{t("guestNote")}</p>
    </div>
  );
}
