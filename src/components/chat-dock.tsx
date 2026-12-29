"use client";

// Ask Ouss on a project's page: the button in the corner and the chat it opens.

import { ChatLauncher, type ChatProject, useCompanion } from "@/components/home/chat";
import type { Lang } from "@/lib/i18n";
import type { Ui } from "@/lib/translations";

export default function ChatDock(props: { lang: Lang; ui: Ui; privacy: string; email: string; project: ChatProject }) {
  const { panel, open, openChat } = useCompanion(props);
  return (
    <>
      {!open && <ChatLauncher ui={props.ui} onClick={openChat} />}
      {panel}
    </>
  );
}
