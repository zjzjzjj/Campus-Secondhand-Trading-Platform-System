"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function AdminActionButton({
  endpoint,
  method = "POST",
  payload,
  label,
  successText,
  confirmText,
  variant = "outline",
  size = "sm",
  className,
}: {
  endpoint: string;
  method?: "POST" | "PATCH" | "DELETE";
  payload?: unknown;
  label: string;
  successText: string;
  confirmText?: string;
  variant?: "primary" | "lime" | "outline" | "ghost" | "danger" | "soft" | "white";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function run() {
    if (confirmText && !window.confirm(confirmText)) return;
    setLoading(true);
    try {
      const response = await fetch(endpoint, {
        method,
        headers: payload !== undefined ? { "content-type": "application/json" } : undefined,
        body: payload !== undefined ? JSON.stringify(payload) : undefined,
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) throw new Error(json.error ?? "操作失败，请重试");
      toast.success(successText);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "操作失败，请重试");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button type="button" variant={variant} size={size} loading={loading} onClick={run} className={className}>
      {label}
    </Button>
  );
}