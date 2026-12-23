"use client";
import { useEffect } from "react";
import { setUnsaved } from "@/lib/admin/unsaved";

/** Marks this screen as having unsaved changes while `dirty` is true. */
export function useUnsavedGuard(key: string, dirty: boolean): void {
  useEffect(() => {
    setUnsaved(key, dirty);
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [key, dirty]);
  useEffect(() => () => setUnsaved(key, false), [key]);
}
