"use client";

import { useState } from "react";
import { PinnedSimulator } from "./PinnedSimulator";
import { WorkspaceCta } from "./WorkspaceCta";

export function InteractiveSectionSync({
  children,
}: {
  children?: React.ReactNode;
}) {
  const [workspaceName, setWorkspaceName] = useState("Aurenco Core");

  return (
    <>
      <PinnedSimulator workspaceName={workspaceName} />
      {children}
      <WorkspaceCta onSelectWorkspace={setWorkspaceName} />
    </>
  );
}
