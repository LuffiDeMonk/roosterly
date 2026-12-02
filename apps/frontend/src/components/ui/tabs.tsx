import {
  forwardRef,
  useRef,
  type ComponentRef,
  type ComponentPropsWithoutRef,
} from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import {
  SLIDING_INDICATOR_BASE_CLASS,
  useSlidingIndicator,
} from "@/hooks/use-sliding-indicator";
import { cn } from "@/lib/utils";

export type TabsVariant = "default" | "pill";

const TABS_LIST_VARIANT_CLASS: Record<TabsVariant, string> = {
  default:
    "h-11 rounded-[var(--radius-card)] border border-rule/80 bg-brand-surface p-1 text-muted-foreground shadow-[inset_0_1px_2px_rgba(14,48,66,0.06)]",
  pill: "coral-groove rounded-full p-1 gap-1 text-ink-muted",
};

const TABS_INDICATOR_VARIANT_CLASS: Record<TabsVariant, string> = {
  default: "rounded-[var(--radius-input)] border-brand/20",
  pill: "rounded-full border-brand/25",
};

const TABS_TRIGGER_VARIANT_CLASS: Record<TabsVariant, string> = {
  default:
    "rounded-[var(--radius-input)] px-3.5 py-1.5 text-sm group-data-[indicator-ready=false]/tabs:data-[state=active]:border-brand/20 hover:text-foreground",
  pill:
    "h-8.5 rounded-full px-3 text-xs text-ink-muted group-data-[indicator-ready=false]/tabs:data-[state=active]:border-brand/25 hover:text-brand",
};

export interface TabsListProps
  extends ComponentPropsWithoutRef<typeof TabsPrimitive.List> {
  variant?: TabsVariant;
}

export const Tabs = TabsPrimitive.Root;

export const TabsList = forwardRef<
  ComponentRef<typeof TabsPrimitive.List>,
  TabsListProps
>(({ className, variant = "default", children, ...props }, ref) => {
  const listRef = useRef<ComponentRef<typeof TabsPrimitive.List> | null>(null);
  const indicatorRef = useSlidingIndicator({
    containerRef: listRef,
    activeSelector: '[data-slot="tabs-trigger"][data-state="active"]',
  });

  const setMergedRef = (node: ComponentRef<typeof TabsPrimitive.List> | null) => {
    listRef.current = node;
    if (typeof ref === "function") {
      ref(node);
    } else if (ref) {
      ref.current = node;
    }
  };

  return (
    <TabsPrimitive.List
      ref={setMergedRef}
      data-slot="tabs-list"
      data-variant={variant}
      data-indicator-ready="false"
      className={cn(
        "group/tabs relative inline-flex items-center justify-center",
        TABS_LIST_VARIANT_CLASS[variant],
        className
      )}
      {...props}
    >
      <span
        ref={indicatorRef}
        aria-hidden="true"
        data-slot="tabs-indicator"
        style={{ opacity: 0 }}
        className={cn(
          SLIDING_INDICATOR_BASE_CLASS,
          TABS_INDICATOR_VARIANT_CLASS[variant]
        )}
      />
      {children}
    </TabsPrimitive.List>
  );
});
TabsList.displayName = TabsPrimitive.List.displayName;

export interface TabsTriggerProps
  extends ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> {
  variant?: TabsVariant;
}

export const TabsTrigger = forwardRef<
  ComponentRef<typeof TabsPrimitive.Trigger>,
  TabsTriggerProps
>(({ className, variant = "default", ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    data-slot="tabs-trigger"
    className={cn(
      "relative z-[1] inline-flex items-center justify-center whitespace-nowrap border border-transparent font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-55 data-[state=active]:text-brand data-[state=active]:font-semibold group-data-[indicator-ready=false]/tabs:data-[state=active]:bg-card group-data-[indicator-ready=false]/tabs:data-[state=active]:shadow-[var(--shadow-card)] forced-colors:data-[state=active]:border-[Highlight] cursor-pointer",
      TABS_TRIGGER_VARIANT_CLASS[variant],
      className
    )}
    {...props}
  />
));
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

export const TabsContent = forwardRef<
  ComponentRef<typeof TabsPrimitive.Content>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    data-slot="tabs-content"
    className={cn(
      "mt-4 focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2",
      className
    )}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;
