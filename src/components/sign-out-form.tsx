"use client";

import type { FormEvent, ReactNode } from "react";
import { unregisterDeviceTokenAction } from "@/app/[locale]/(app)/notifications/settings/actions";
import { NATIVE_PUSH_FLAG, NATIVE_PUSH_TOKEN } from "@/lib/native-push";

/**
 * The sign-out form. In the iPhone app it first removes this phone's push token, so the next person who
 * signs in on the same phone does not get the previous account's notifications.
 */
export function SignOutForm({ action, children }: { action: () => Promise<void>; children: ReactNode }) {
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    const token = localStorage.getItem(NATIVE_PUSH_TOKEN);
    if (!token) return; // not the iPhone app, or push is off: submit normally
    e.preventDefault();
    const form = e.currentTarget;
    try {
      await unregisterDeviceTokenAction(token);
    } catch {
      /* signing out matters more than the cleanup */
    }
    localStorage.removeItem(NATIVE_PUSH_TOKEN);
    localStorage.removeItem(NATIVE_PUSH_FLAG);
    form.requestSubmit(); // token is gone now, so this submit goes straight through
  }

  return (
    <form action={action} onSubmit={onSubmit}>
      {children}
    </form>
  );
}
