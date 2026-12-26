"use client";

import Link from "next/link";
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
    const name = workspaceName.trim() || "Aurenco Core";
    onSelectWorkspace?.(name);
    document
      .getElementById("simulator")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const modeButton =
    "btn-press h-10 rounded-lg px-3 text-[14px] font-medium transition-colors";

  return (
    <section
      id="mulai"
      aria-labelledby="mulai-heading"
      className="on-cobalt bg-[#2563EB] px-6 py-16 text-white md:px-10 md:py-24"
    >
      <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="lg:col-span-6">
          <h2 id="mulai-heading" className="type-cta settle text-white">
            <span className="block">Mulai dengan</span>
            <span className="block">satu workspace.</span>
          </h2>
          <p
            className="type-body mt-5 max-w-[44ch] text-[#EFF6FF]"
          >
            Tetapkan nama workspace operasional Anda, lalu uji alur negosiasi dan
            batas diskon di simulator.
          </p>
        </div>

        <div
          className="settle lg:col-span-6 lg:flex lg:justify-end"
        >
          <form
            data-ui="workspace-create"
            onSubmit={handleApply}
            className="ui-dialog w-full max-w-[440px] p-6 md:p-7"
          >
            <h3 className="type-sub text-[#09090B]">
              Siapkan workspace Aurpact
            </h3>
            <p className="mt-2 text-[13px] leading-snug text-[#52525B]">
              Berjalan dalam mode single-tenant untuk operasional internal
              Aurenco sebelum ekspansi multi-tenant SaaS.
            </p>

            <div className="mt-5">
              <label
                htmlFor="ws-name"
                className="block text-[13px] font-medium text-[#3F3F46]"
              >
                Nama workspace
              </label>
              <input
                id="ws-name"
                type="text"
                required
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="ui-field mt-1.5 h-11 w-full px-3.5 text-[15px] text-[#09090B] placeholder:text-[#52525B]"
                placeholder="Aurenco Core"
              />
            </div>

            <div className="mt-4">
              <p className="text-[13px] font-medium text-[#3F3F46]">
                Mode penggunaan
              </p>
              <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-lg bg-[#F1F5F9] p-1">
                <button
                  type="button"
                  onClick={() => setMode("internal")}
                  aria-pressed={mode === "internal"}
                  className={`${modeButton} ${
                    mode === "internal"
                      ? "bg-white text-[#09090B]"
                      : "text-[#3F3F46] hover:text-[#09090B]"
                  }`}
                >
                  <span className="sm:hidden">Internal</span>
                  <span className="hidden sm:inline">Operasional Internal</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode("saas")}
                  aria-pressed={mode === "saas"}
                  className={`${modeButton} ${
                    mode === "saas"
                      ? "bg-white text-[#09090B]"
                      : "text-[#3F3F46] hover:text-[#09090B]"
                  }`}
                >
                  <span className="sm:hidden">SaaS</span>
                  <span className="hidden sm:inline">Multi-Tenant (Roadmap)</span>
                </button>
              </div>
              {mode === "saas" && (
                <p className="mt-2 text-[12px] leading-snug text-[#52525B]">
                  Mode Multi-Tenant &amp; Superadmin dijadwalkan setelah
                  operasional internal (single-tenant) stabil.
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="submit"
                className="btn-press inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#09090B] px-5 text-[15px] font-medium text-white hover:bg-[#18181B]"
              >
                Terapkan ke Simulator
              </button>
              <Link
                href="/login"
                className="btn-press inline-flex h-11 w-full items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-5 text-[15px] font-medium text-[#09090B] hover:bg-[#F1F5F9]"
              >
                Masuk ke Dashboard Workspace
              </Link>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
