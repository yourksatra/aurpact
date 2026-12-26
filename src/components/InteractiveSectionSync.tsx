import { PinnedSimulator } from "./PinnedSimulator";
import { WorkspaceCta } from "./WorkspaceCta";

export function InteractiveSectionSync({ children }: { children?: React.ReactNode }) {
  return (
    <>
      <PinnedSimulator />
      {children}
      <WorkspaceCta />
    </>
  );
}
