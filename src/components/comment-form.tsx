"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { addCommentAction } from "@/app/[locale]/(app)/actions";
import { Alert, Button, Input } from "@/components/ui";

export function CommentForm({
  postId,
  parentId,
  placeholder,
  submitLabel,
}: {
  postId: string;
  parentId?: string;
  placeholder: string;
  submitLabel: string;
}) {
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(addCommentAction, undefined);

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="postId" value={postId} />
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      {state?.error && <Alert>{te(state.error as "generic")}</Alert>}
      <div className="flex gap-2">
        <Input name="body" defaultValue={state?.body} placeholder={placeholder} maxLength={1000} aria-label={placeholder} required />
        <Button type="submit" variant="secondary" disabled={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
