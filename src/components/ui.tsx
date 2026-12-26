"use client";

import {
  useEffect,
  useId,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Eye, EyeOff, LoaderCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "dark" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:hover:bg-[#2563EB]",
  dark:
    "bg-[#09090B] text-white hover:bg-[#18181B] disabled:hover:bg-[#09090B]",
  secondary:
    "border border-[#E2E8F0] bg-[#F4F4F5] text-[#09090B] hover:bg-[#E2E8F0] disabled:hover:bg-[#F4F4F5]",
  ghost: "text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]",
  danger:
    "border border-[#FECACA] bg-[#FEE2E2] text-[#991B1B] hover:bg-[#FECACA]/70 disabled:hover:bg-[#FEE2E2]",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-[13px]",
  md: "h-10 px-5 text-[14px]",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        buttonVariants[variant],
        buttonSizes[size],
        className
      )}
      {...props}
    />
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-[22px] border border-[#E2E8F0] bg-white",
        className
      )}
    >
      {children}
    </div>
  );
}

export const fieldBase =
  "w-full rounded-[14px] border border-[#E2E8F0] bg-white px-3.5 text-[14px] text-[#09090B] placeholder:text-[#52525B]/70 transition-colors focus:border-[#09090B] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F1F5F9] disabled:text-[#52525B]";

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, "h-10", className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(fieldBase, "min-h-[88px] py-2.5 leading-relaxed", className)}
      {...props}
    />
  );
}

export function Select({
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(fieldBase, "h-10 appearance-none pr-8", className)}
      {...props}
    />
  );
}

export function PasswordInput({
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={cn("pr-11", className)}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
        aria-pressed={visible}
        className="absolute top-1/2 right-1.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
      >
        {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
      </button>
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label
        htmlFor={htmlFor}
        className="block text-[13px] font-medium text-[#09090B]"
      >
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p className="mt-1.5 text-[13px] text-[#991B1B]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[13px] leading-snug text-[#52525B]">{hint}</p>
      ) : null}
    </div>
  );
}

const alertTones = {
  error: "border-[#FECACA] bg-[#FEE2E2] text-[#991B1B]",
  success: "border-[#A7F3D0] bg-[#D1FAE5] text-[#065F46]",
  info: "border-[#BFDBFE] bg-[#DBEAFE] text-[#1E40AF]",
  warning: "border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]",
} as const;

export function Alert({
  tone = "error",
  children,
  className,
}: {
  tone?: keyof typeof alertTones;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-[16px] border px-3.5 py-2.5 text-[13px] leading-relaxed",
        alertTones[tone],
        className
      )}
    >
      {children}
    </div>
  );
}

const badgeTones = {
  neutral: "bg-[#F1F5F9] text-[#3F3F46]",
  info: "bg-[#DBEAFE] text-[#1E40AF]",
  success: "bg-[#D1FAE5] text-[#065F46]",
  lime: "bg-[#D1FAE5] text-[#065F46]",
  warning: "bg-[#FEF3C7] text-[#92400E]",
  yellow: "bg-[#2563EB] text-white",
  danger: "bg-[#FEE2E2] text-[#991B1B]",
} as const;

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: keyof typeof badgeTones;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap",
        badgeTones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.03em] text-[#09090B] sm:text-[30px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-[64ch] text-[15px] leading-relaxed text-[#52525B]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 text-[14px] text-[#52525B]">
      <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-[#E2E8F0] bg-[#F4F4F5]/60 px-6 py-12 text-center">
      {icon ? (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#09090B]">
          {icon}
        </div>
      ) : null}
      <p className="text-[16px] font-semibold text-[#09090B]">{title}</p>
      <p className="mt-1 max-w-[46ch] text-[14px] leading-relaxed text-[#52525B]">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg";
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#09090B]/45 p-0 sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "flex max-h-[92svh] w-full flex-col rounded-t-[24px] border border-[#E2E8F0] bg-white shadow-[0_18px_50px_rgba(9,9,11,0.22)] sm:rounded-[24px]",
          size === "lg" ? "sm:max-w-[640px]" : "sm:max-w-[500px]"
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#F4F4F5] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[18px] font-semibold tracking-[-0.015em] text-[#09090B]">
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-[13px] leading-relaxed text-[#52525B]">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] text-[#09090B] transition-colors hover:bg-[#E2E8F0]"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#F4F4F5] px-5 py-4 sm:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
