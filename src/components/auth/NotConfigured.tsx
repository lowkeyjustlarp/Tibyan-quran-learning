"use client";
import { Notice } from "@/components/ui";
import { useMessages } from "@/lib/useMessages";
import { authMessages } from "@/messages/auth";

export function AccountsNotConfigured() {
  const t = useMessages(authMessages);
  return (
    <Notice tone="warn" title={t("ncTitle")}>
      {t("ncBody")
        .split(/(\{vars\}|\{file\})/)
        .map((part, i) =>
          part === "{vars}" ? (
            <code key={i}>NEXT_PUBLIC_FIREBASE_*</code>
          ) : part === "{file}" ? (
            <code key={i}>.env.example</code>
          ) : (
            part
          ),
        )}
    </Notice>
  );
}
