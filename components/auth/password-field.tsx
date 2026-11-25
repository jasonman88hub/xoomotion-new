"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PasswordField({
  id,
  name,
  label,
  showLabel,
  hideLabel,
  autoComplete,
  required = false,
  minLength,
  disabled = false,
  hint,
}: {
  id?: string;
  name: string;
  label: string;
  showLabel: string;
  hideLabel: string;
  autoComplete: string;
  required?: boolean;
  minLength?: number;
  disabled?: boolean;
  hint?: string;
}) {
  const generated = useId();
  const fieldId = id ?? generated;
  const [visible, setVisible] = useState(false);
  return (
    <div className="grid gap-2">
      <Label htmlFor={fieldId}>{label}</Label>
      <div className="relative">
        <Input
          id={fieldId}
          name={name}
          type={visible ? "text" : "password"}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          disabled={disabled}
          className="pr-12"
        />
        <button
          type="button"
          className="absolute inset-y-1 right-1 grid w-10 place-items-center rounded-full text-slate-500 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:outline-none"
          aria-label={`${visible ? hideLabel : showLabel}, ${label}`}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          disabled={disabled}
        >
          {visible ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
        </button>
      </div>
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}
