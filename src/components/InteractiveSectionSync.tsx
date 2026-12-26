import { PinnedSimulator } from "./PinnedSimulator";
import { WorkspaceCta } from "./WorkspaceCta";

export function InteractiveSectionSync({ children }: { children?: React.ReactNode }) {
  return (
    <>
      <div className="mx-auto max-w-[90rem] px-5 sm:px-8 lg:px-12">
        <PinnedSimulator />
      </div>
      {children}
      <WorkspaceCta />
    </>
  );
}
