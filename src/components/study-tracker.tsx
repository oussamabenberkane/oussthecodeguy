"use client";

import { useEffect } from "react";
import { initTracking, trackProject } from "@/lib/track";

/** Records that a case study was opened. Renders nothing. */
export default function StudyTracker({ slug }: { slug: string }) {
  useEffect(() => {
    initTracking("case-study");
    trackProject(slug);
  }, [slug]);
  return null;
}
