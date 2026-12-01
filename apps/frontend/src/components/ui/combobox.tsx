import { useRef, useEffect, forwardRef, type ComponentPropsWithRef, type Ref } from "react";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import { ChevronDown, X, Check } from "lucide-react";
import { FIELD_SIZE_CLASSES, type FieldSize } from "@/components/shared/field-size";
import { cn } from "@/lib/utils";

const Combobox = ComboboxPrimitive.Root;

function ComboboxValue({ ...props }: ComboboxPrimitive.Value.Props) {
  return <ComboboxPrimitive.Value data-slot="combobox-value" {...props} />;
}

export interface ComboboxTriggerProps extends ComboboxPrimitive.Trigger.Props {
  size?: FieldSize;
}

function ComboboxTrigger({
  className,
  size = "default",
  children,
  ...props
}: ComboboxTriggerProps) {
  const sizeClasses = FIELD_SIZE_CLASSES[size] || FIELD_SIZE_CLASSES.default;

  return (
    <ComboboxPrimitive.Trigger
      data-slot="combobox-trigger"
      className={cn(
        "flex w-full items-center justify-between border border-input bg-card text-foreground shadow-[0_1px_2px_rgba(14,27,38,0.03)] transition-colors hover:border-brand/50 outline-2 outline-transparent outline-offset-[-3px] focus-visible:outline-focus focus-visible:border-focus disabled:cursor-not-allowed disabled:opacity-55",
        sizeClasses,
        className
      )}
      {...props}
    >
      {children}
      <ChevronDown className="pointer-events-none size-4 text-muted-foreground shrink-0" />
    </ComboboxPrimitive.Trigger>
  );
}

function ComboboxClear({ className, ...props }: ComboboxPrimitive.Clear.Props) {
  return (
    <ComboboxPrimitive.Clear
      data-slot="combobox-clear"
      className={cn(
        "inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground",
        className
      )}
      {...props}
    >
      <X className="size-3.5 pointer-events-none" />
    </ComboboxPrimitive.Clear>
  );
}

function ComboboxInput({
  className,
  children,
  disabled = false,
  showTrigger = false,
  showClear = false,
  size = "default",
  wrapperRef,
  ...props
}: Omit<ComboboxPrimitive.Input.Props, "size"> & {
  showTrigger?: boolean;
  showClear?: boolean;
  size?: FieldSize;
  wrapperRef?: Ref<HTMLDivElement>;
}) {
  const sizeClasses = FIELD_SIZE_CLASSES[size] || FIELD_SIZE_CLASSES.default;

  return (
    <div
      ref={wrapperRef}
      className={cn(
        "relative flex w-full items-center gap-1.5 border border-input bg-card text-foreground shadow-[0_1px_2px_rgba(14,27,38,0.03)] transition-colors hover:border-brand/50 outline-2 outline-transparent outline-offset-[-3px] has-[:focus-visible]:outline-focus has-[:focus-visible]:border-focus",
        sizeClasses,
        disabled && "cursor-not-allowed opacity-55",
        className
      )}
    >
      <ComboboxPrimitive.Input
        data-slot="combobox-input"
        disabled={disabled}
        className="h-full w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        {...props}
      />
      {showClear && <ComboboxClear disabled={disabled} />}
      {showTrigger && (
        <ComboboxPrimitive.Trigger
          data-slot="combobox-trigger"
          disabled={disabled}
          className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground disabled:pointer-events-none"
        >
          <ChevronDown className="size-4 pointer-events-none" />
        </ComboboxPrimitive.Trigger>
      )}
      {children}
    </div>
  );
}

function ComboboxContent({
  className,
  side = "bottom",
  sideOffset = 6,
  align = "start",
  alignOffset = 0,
  anchor,
  ...props
}: ComboboxPrimitive.Popup.Props &
  Pick<
    ComboboxPrimitive.Positioner.Props,
    "side" | "align" | "sideOffset" | "alignOffset" | "anchor"
  >) {
  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        anchor={anchor}
        data-slot="combobox-positioner"
        className="isolate z-[450] pointer-events-auto"
      >
        <ComboboxPrimitive.Popup
          data-slot="combobox-content"
          data-chips={!!anchor}
          onWheel={(e) => {
            e.stopPropagation();
            const listEl = e.currentTarget.querySelector<HTMLDivElement>('[data-slot="combobox-list"]');
            if (listEl) {
              const canScrollUp = listEl.scrollTop > 0;
              const canScrollDown = listEl.scrollTop < listEl.scrollHeight - listEl.clientHeight;
              if ((e.deltaY < 0 && canScrollUp) || (e.deltaY > 0 && canScrollDown)) {
                listEl.scrollTop += e.deltaY;
              }
            }
          }}
          className={cn(
            "group/combobox-content relative max-h-[280px] w-[var(--anchor-width)] min-w-[200px] overflow-hidden rounded-2xl border border-border bg-popover/95 p-1.5 text-popover-foreground shadow-xl backdrop-blur-md pointer-events-auto",
            className
          )}
          {...props}
        />
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  );
}

const ComboboxList = forwardRef<HTMLDivElement, ComboboxPrimitive.List.Props>(
  ({ className, ...props }, forwardedRef) => {
    const innerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      const el = innerRef.current;
      if (!el) return;

      const handleWheel = (e: WheelEvent) => {
        // Prevent react-remove-scroll (e.g. from Radix Dialog/Modal) on document from blocking scroll
        e.stopPropagation();

        const deltaY = e.deltaY;
        const canScrollUp = el.scrollTop > 0;
        const canScrollDown = el.scrollTop < el.scrollHeight - el.clientHeight;

        if ((deltaY < 0 && canScrollUp) || (deltaY > 0 && canScrollDown)) {
          el.scrollTop += deltaY;
          if (e.cancelable) e.preventDefault();
        } else {
          if (e.cancelable) e.preventDefault();
        }
      };

      let startY = 0;
      const handleTouchStart = (e: TouchEvent) => {
        startY = e.touches[0].clientY;
        e.stopPropagation();
      };

      const handleTouchMove = (e: TouchEvent) => {
        e.stopPropagation();
        const currentY = e.touches[0].clientY;
        const deltaY = startY - currentY;
        startY = currentY;

        const canScrollUp = el.scrollTop > 0;
        const canScrollDown = el.scrollTop < el.scrollHeight - el.clientHeight;

        if ((deltaY < 0 && canScrollUp) || (deltaY > 0 && canScrollDown)) {
          el.scrollTop += deltaY;
          if (e.cancelable) e.preventDefault();
        } else {
          if (e.cancelable) e.preventDefault();
        }
      };

      el.addEventListener("wheel", handleWheel, { passive: false });
      el.addEventListener("touchstart", handleTouchStart, { passive: true });
      el.addEventListener("touchmove", handleTouchMove, { passive: false });

      return () => {
        el.removeEventListener("wheel", handleWheel);
        el.removeEventListener("touchstart", handleTouchStart);
        el.removeEventListener("touchmove", handleTouchMove);
      };
    }, []);

    return (
      <ComboboxPrimitive.List
        ref={(node: HTMLDivElement | null) => {
          innerRef.current = node;
          if (typeof forwardedRef === "function") forwardedRef(node);
          else if (forwardedRef) forwardedRef.current = node;
        }}
        data-slot="combobox-list"
        onWheel={(e) => e.stopPropagation()}
        className={cn(
          "max-h-60 overflow-y-auto overscroll-contain p-1 pointer-events-auto sleek-scrollbar",
          className
        )}
        {...props}
      />
    );
  }
);
ComboboxList.displayName = "ComboboxList";

function ComboboxItem({
  className,
  children,
  ...props
}: ComboboxPrimitive.Item.Props) {
  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-item"
      className={cn(
        "relative flex w-full cursor-pointer select-none items-center justify-between rounded-lg px-3 py-2 text-sm outline-none transition-colors data-[highlighted]:bg-brand-soft data-[highlighted]:text-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-40 pointer-events-auto",
        className
      )}
      {...props}
    >
      {children}
      <ComboboxPrimitive.ItemIndicator>
        <Check className="size-4 text-primary pointer-events-none" />
      </ComboboxPrimitive.ItemIndicator>
    </ComboboxPrimitive.Item>
  );
}

function ComboboxGroup({ className, ...props }: ComboboxPrimitive.Group.Props) {
  return (
    <ComboboxPrimitive.Group
      data-slot="combobox-group"
      className={cn(className)}
      {...props}
    />
  );
}

function ComboboxLabel({
  className,
  ...props
}: ComboboxPrimitive.GroupLabel.Props) {
  return (
    <ComboboxPrimitive.GroupLabel
      data-slot="combobox-label"
      className={cn("px-2.5 py-1.5 text-xs font-semibold text-muted-foreground", className)}
      {...props}
    />
  );
}

function ComboboxCollection({ ...props }: ComboboxPrimitive.Collection.Props) {
  return (
    <ComboboxPrimitive.Collection data-slot="combobox-collection" {...props} />
  );
}

function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props) {
  return (
    <ComboboxPrimitive.Empty
      data-slot="combobox-empty"
      className={cn(
        "hidden w-full justify-center py-4 text-center text-xs text-muted-foreground group-data-empty/combobox-content:flex",
        className
      )}
      {...props}
    />
  );
}

function ComboboxSeparator({
  className,
  ...props
}: ComboboxPrimitive.Separator.Props) {
  return (
    <ComboboxPrimitive.Separator
      data-slot="combobox-separator"
      className={cn("-mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  );
}

function ComboboxChips({
  className,
  ...props
}: ComponentPropsWithRef<typeof ComboboxPrimitive.Chips> &
  ComboboxPrimitive.Chips.Props) {
  return (
    <ComboboxPrimitive.Chips
      data-slot="combobox-chips"
      className={cn(
        "flex min-h-11 flex-wrap items-center gap-1.5 rounded-[var(--radius-input)] border border-input bg-card px-3 py-1.5 text-sm transition-colors outline-2 outline-transparent outline-offset-[-3px] has-[:focus-visible]:outline-focus",
        className
      )}
      {...props}
    />
  );
}

function ComboboxChip({
  className,
  children,
  showRemove = true,
  value: _value,
  ...props
}: ComboboxPrimitive.Chip.Props & {
  showRemove?: boolean;
  value?: string;
}) {
  void _value;
  return (
    <ComboboxPrimitive.Chip
      data-slot="combobox-chip"
      className={cn(
        "flex h-6 w-fit items-center justify-center gap-1 rounded-full bg-muted px-2 text-xs font-medium text-foreground",
        className
      )}
      {...props}
    >
      {children}
      {showRemove && (
        <ComboboxPrimitive.ChipRemove
          className="-mr-0.5 inline-flex size-4 items-center justify-center rounded-full opacity-60 hover:opacity-100"
          data-slot="combobox-chip-remove"
        >
          <X className="size-3 pointer-events-none" />
        </ComboboxPrimitive.ChipRemove>
      )}
    </ComboboxPrimitive.Chip>
  );
}

function ComboboxChipsInput({
  className,
  ...props
}: ComboboxPrimitive.Input.Props) {
  return (
    <ComboboxPrimitive.Input
      data-slot="combobox-chip-input"
      className={cn("min-w-16 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground", className)}
      {...props}
    />
  );
}

function useComboboxAnchor() {
  return useRef<HTMLDivElement | null>(null);
}

export {
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxGroup,
  ComboboxLabel,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxSeparator,
  ComboboxChips,
  ComboboxChip,
  ComboboxChipsInput,
  ComboboxTrigger,
  ComboboxValue,
  useComboboxAnchor,
};
