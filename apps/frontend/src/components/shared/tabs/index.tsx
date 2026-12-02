import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import {
  Tabs as PrimitiveTabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  type TabsVariant,
} from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export { TabsList, TabsTrigger, TabsContent, type TabsVariant };

export interface TabItem {
  key: string;
  label: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items?: TabItem[];
  activeKey?: string;
  defaultActiveKey?: string;
  onChange?: (key: string) => void;
  /** Radix alias for activeKey */
  value?: string;
  /** Radix alias for defaultActiveKey */
  defaultValue?: string;
  /** Radix alias for onChange */
  onValueChange?: (value: string) => void;
  className?: string;
  listClassName?: string;
  triggerClassName?: string;
  contentClassName?: string;
  listAriaLabel?: string;
  variant?: TabsVariant;
  orientation?: "horizontal" | "vertical";
  children?: ReactNode;
}

export interface CustomTabsProps extends TabsProps {
  items: TabItem[];
}

interface TabTriggerItemProps {
  item: TabItem;
  isActive: boolean;
  variant?: TabsVariant;
  className?: string;
}

function TabTriggerItem({
  item,
  isActive,
  variant = "default",
  className,
}: TabTriggerItemProps) {
  return (
    <TabsTrigger
      value={item.key}
      disabled={item.disabled}
      variant={variant}
      data-active={isActive ? "true" : undefined}
      className={cn("relative flex items-center gap-2 cursor-pointer", className)}
    >
      {item.icon && (
        <span className="flex items-center justify-center shrink-0">
          {item.icon}
        </span>
      )}
      <span>{item.label}</span>
    </TabsTrigger>
  );
}

export function Tabs({
  items,
  activeKey,
  defaultActiveKey,
  onChange,
  value,
  defaultValue,
  onValueChange,
  className,
  listClassName,
  triggerClassName,
  contentClassName,
  listAriaLabel,
  variant = "default",
  orientation = "horizontal",
  children,
}: TabsProps) {
  const resolvedActiveKey = activeKey !== undefined ? activeKey : value;
  const resolvedDefaultKey = defaultActiveKey !== undefined ? defaultActiveKey : defaultValue;
  const resolvedOnChange = onChange || onValueChange;

  const isControlled = resolvedActiveKey !== undefined;
  const currentKey = isControlled
    ? resolvedActiveKey
    : resolvedDefaultKey || items?.[0]?.key;

  const listRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    const el = listRef.current;
    if (!el || orientation === "vertical") return;
    const hasScroll = el.scrollWidth > el.clientWidth + 1;
    setCanScrollLeft(hasScroll && el.scrollLeft > 4);
    setCanScrollRight(
      hasScroll && el.scrollLeft < el.scrollWidth - el.clientWidth - 4
    );
  }, [orientation]);

  useEffect(() => {
    checkScroll();
    const el = listRef.current;
    if (!el || orientation === "vertical") return;

    const handleResize = () => checkScroll();
    window.addEventListener("resize", handleResize);

    const resizeObserver = new ResizeObserver(() => {
      checkScroll();
    });
    resizeObserver.observe(el);

    return () => {
      window.removeEventListener("resize", handleResize);
      resizeObserver.disconnect();
    };
  }, [checkScroll, items, orientation]);

  // Auto-scroll active tab into view smoothly
  useEffect(() => {
    const el = listRef.current;
    if (!el || orientation === "vertical") return;

    const activeEl = el.querySelector<HTMLElement>(
      `[data-slot="tabs-trigger"][data-state="active"], [data-slot="tabs-trigger"][data-active="true"]`
    );
    if (activeEl && el.scrollWidth > el.clientWidth + 1) {
      activeEl.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
    checkScroll();
  }, [currentKey, orientation, checkScroll]);

  // Fallback to compound children mode if no items are provided
  if (!items || items.length === 0) {
    return (
      <PrimitiveTabs
        value={resolvedActiveKey}
        defaultValue={resolvedDefaultKey}
        onValueChange={resolvedOnChange}
        orientation={orientation}
        className={cn(
          "w-full min-w-0 max-w-full flex",
          orientation === "vertical" ? "flex-row gap-6" : "flex-col",
          className
        )}
      >
        {children}
      </PrimitiveTabs>
    );
  }

  return (
    <PrimitiveTabs
      value={isControlled ? resolvedActiveKey : undefined}
      defaultValue={
        !isControlled ? resolvedDefaultKey || items[0]?.key : undefined
      }
      onValueChange={resolvedOnChange}
      orientation={orientation}
      className={cn(
        "w-full min-w-0 max-w-full flex",
        orientation === "vertical" ? "flex-row gap-6" : "flex-col",
        className
      )}
    >
      <div className="relative w-full min-w-0 max-w-full">
        {orientation === "horizontal" && canScrollLeft && (
          <div
            className="pointer-events-none absolute left-0 top-0 bottom-0 z-10 w-6 bg-gradient-to-r from-background to-transparent"
            aria-hidden="true"
          />
        )}

        <TabsList
          ref={listRef}
          aria-label={listAriaLabel}
          variant={variant}
          className={cn("scroll-smooth min-w-0 max-w-full", listClassName)}
          onScroll={checkScroll}
        >
          {items.map((item) => (
            <TabTriggerItem
              key={item.key}
              item={item}
              isActive={currentKey === item.key}
              variant={variant}
              className={triggerClassName}
            />
          ))}
        </TabsList>

        {orientation === "horizontal" && canScrollRight && (
          <div
            className="pointer-events-none absolute right-0 top-0 bottom-0 z-10 w-6 bg-gradient-to-l from-background to-transparent"
            aria-hidden="true"
          />
        )}
      </div>

      {items.map(
        (item) =>
          item.children && (
            <TabsContent
              key={item.key}
              value={item.key}
              className={cn("mt-4 outline-none w-full", contentClassName)}
            >
              {item.children}
            </TabsContent>
          )
      )}
    </PrimitiveTabs>
  );
}

// Compound component attachments
Tabs.List = TabsList;
Tabs.Trigger = TabsTrigger;
Tabs.Content = TabsContent;

export { Tabs as CustomTabs };
export default Tabs;
