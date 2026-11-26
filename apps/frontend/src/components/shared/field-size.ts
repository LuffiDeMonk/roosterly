export type FieldSize = "default" | "sm" | "lg";

export const FIELD_SIZE_CLASSES: Record<FieldSize, string> = {
  default: "h-11 rounded-xl px-3.5 text-sm",
  sm: "h-9 rounded-lg px-3 text-xs",
  lg: "h-12 rounded-xl px-4 text-base",
};
