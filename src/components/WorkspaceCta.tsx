"use client";

import { useState } from "react";

export function WorkspaceCta({
  onSelectWorkspace,
}: {
  onSelectWorkspace?: (name: string) => void;
}) {
  const [workspaceName, setWorkspaceName] = useState("Aurenco Core");
  const [mode, setMode] = useState<"internal" | "saas">("internal");

  function handleApply(e: React.FormEvent) {
    e.preventDefault();
    onSelectWorkspace?.(workspaceName);
    const el = document.getElementById("simulator");
    el?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <section id="mulai" className="bg-[#2563EB] text-white">
      <div className="grid items-end gap-12 px-6 py-20 md:grid-cols-12 md:px-10 lg:min-h-[76svh] lg:py-28">
        <div className="md:col-span-6">
          <h2
            data-reveal=""
            className="text-[clamp(2.25rem,4.8vw,4.5rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-white"
          >
            Mulai dengan
            <br />
            satu workspace.
          </h2>
          <p className="mt-5 max-w-[38ch] text-[17px] leading-relaxed text-[#EFF6FF]">
            Tetapkan nama workspace operasional Anda untuk menguji alur negosiasi dan batas diskon di simulator.
          </p>
        </div>

        <div className="md:col-span-6 md:flex md:justify-end">
          <form
            data-ui="workspace-create"
            onSubmit={handleApply}
            className="ui-dialog w-full max-w-[440px] p-6"
          >
            <h3 className="text-[22px] font-semibold text-[#09090B]">
              Siapkan workspace Aurpact
            </h3>
            <p className="mt-1 text-[14px] text-[#52525B]">
              Phase 0 berjalan lokal tanpa memerlukan koneksi channel eksternal.
            </p>

            <div className="mt-5">
              <label
                htmlFor="ws-name"
                className="block text-[14px] font-medium text-[#09090B]"
              >
                Nama workspace
              </label>
              <input
                id="ws-name"
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="ui-field mt-1.5 w-full bg-white px-3.5 py-2.5 text-[15px] text-[#09090B]"
                placeholder="Aurenco Core"
              />
            </div>

            <div className="mt-4">
              <p className="text-[14px] font-medium text-[#09090B]">
                Mode penggunaan
              </p>
              <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-lg bg-[#F1F5F9] p-1">
                <button
                  type="button"
                  onClick={() => setMode("internal")}
                  className="rounded-md px-3 py-2 text-[14px] font-medium"
                  style={{
                    backgroundColor: mode === "internal" ? "#FFFFFF" : "transparent",
                    color: "#09090B",
                  }}
                >
                  Operasional Internal
                </button>
                <button
                  type="button"
                  onClick={() => setMode("saas")}
                  className="rounded-md px-3 py-2 text-[14px] font-medium"
                  style={{
                    backgroundColor: mode === "saas" ? "#FFFFFF" : "transparent",
                    color: "#09090B",
                  }}
                >
                  Multi-Tenant SaaS
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-press mt-6 w-full rounded-md bg-[#09090B] px-5 py-3 text-[15px] font-medium text-white hover:bg-[#18181B]"
            >
              Terapkan ke Simulator
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
