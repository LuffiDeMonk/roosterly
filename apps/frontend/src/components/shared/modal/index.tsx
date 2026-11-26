import {
  useImperativeHandle,
  useRef,
  useState,
  forwardRef,
  type ReactNode,
  type CSSProperties,
  type ComponentRef,
  type ComponentPropsWithoutRef,
  type HTMLAttributes,
} from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Loader2, X } from "lucide-react";
import { Button, type ButtonProps } from "@/components/shared/button";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogPortal = DialogPrimitive.Portal;
export const DialogClose = DialogPrimitive.Close;

export const DialogOverlay = forwardRef<
  ComponentRef<typeof DialogPrimitive.Overlay>,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    data-slot="dialog-overlay"
    className={cn(
      "fixed inset-0 z-50 bg-black/40 backdrop-blur-md duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

export const DialogContent = forwardRef<
  ComponentRef<typeof DialogPrimitive.Content>,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    showCloseButton?: boolean;
  }
>(({ className, children, showCloseButton = true, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      data-slot="dialog-content"
      onPointerDownOutside={(e) => {
        const target = e.target as HTMLElement | null;
        if (target?.closest?.('[data-slot^="combobox"], [data-slot^="calendar"], [data-slot^="dropdown"], [data-floating-ui-portal], [data-base-ui-portal]')) {
          e.preventDefault();
        }
        props.onPointerDownOutside?.(e);
      }}
      onInteractOutside={(e) => {
        const target = e.target as HTMLElement | null;
        if (target?.closest?.('[data-slot^="combobox"], [data-slot^="calendar"], [data-slot^="dropdown"], [data-floating-ui-portal], [data-base-ui-portal]')) {
          e.preventDefault();
        }
        props.onInteractOutside?.(e);
      }}
      className={cn(
        "fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 origin-center gap-5 rounded-[24px] sm:rounded-[28px] border border-black/[0.08] dark:border-white/[0.12] bg-card/95 backdrop-blur-2xl p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.18),0_1px_3px_rgba(0,0,0,0.06)] duration-200 ease-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15 text-muted-foreground hover:text-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none">
          <X className="size-4" />
          <span className="sr-only">Close</span>
        </DialogPrimitive.Close>
      )}
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

export const DialogHeader = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-1.5 text-center sm:text-left", className)} {...props} />
);
DialogHeader.displayName = "DialogHeader";

export const DialogFooter = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 gap-2 sm:gap-0", className)} {...props} />
);
DialogFooter.displayName = "DialogFooter";

export const DialogTitle = forwardRef<
  ComponentRef<typeof DialogPrimitive.Title>,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    data-slot="dialog-title"
    className={cn("text-lg font-semibold tracking-tight text-foreground", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

export const DialogDescription = forwardRef<
  ComponentRef<typeof DialogPrimitive.Description>,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    data-slot="dialog-description"
    className={cn("text-sm text-muted-foreground leading-relaxed", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  DialogHeader as ModalHeader,
  DialogFooter as ModalFooter,
  DialogTitle as ModalTitle,
  DialogDescription as ModalDescription,
};

export interface ModalRef {
  open: () => void;
  close: () => void;
}

export interface ModalProps {
  /**
   * Controlled open state.
   */
  open?: boolean;
  /**
   * Optional callback when open state changes (for compatibility with onOpenChange).
   */
  onOpenChange?: (open: boolean) => void;
  /**
   * Called when the modal is dismissed via cancel, escape, outside click, or close button.
   */
  onCancel?: () => void;
  /**
   * Called when the OK button is clicked.
   * Does NOT automatically close the modal.
   */
  onOk?: () => void;
  /**
   * Title rendered in the modal header.
   */
  title?: ReactNode;
  /**
   * Optional description text below the title.
   */
  description?: ReactNode;
  /**
   * Footer content.
   * undefined = default footer with OK/Cancel buttons.
   * ReactNode = custom footer.
   * null = no footer.
   */
  footer?: ReactNode | null;
  /**
   * Text for the OK button.
   * @default 'OK'
   */
  okText?: ReactNode;
  /**
   * Text for the Cancel button.
   * @default 'Cancel'
   */
  cancelText?: ReactNode;
  /**
   * Modal body content.
   */
  children?: ReactNode;
  /**
   * Whether to show the close button (X) in the header.
   * @default true
   */
  showCloseButton?: boolean;
  /**
   * Width of the modal.
   * Can be a number (pixels) or a CSS string (e.g., '40rem').
   * @default 520
   */
  width?: number | string;
  /**
   * Additional className for the DialogContent.
   */
  className?: string;
  /**
   * Additional className for the scrollable modal body.
   */
  bodyClassName?: string;
  /**
   * Additional className for the modal footer.
   */
  footerClassName?: string;
  /**
   * Additional className for the modal title.
   */
  titleClassName?: string;
  /**
   * Props forwarded to the OK button.
   */
  okButtonProps?: Partial<ButtonProps>;
  /**
   * Props forwarded to the Cancel button.
   */
  cancelButtonProps?: Partial<ButtonProps>;
  /**
   * When true, the modal is non-dismissible and shows loading state.
   * Disables cancel/ok buttons, hides close button, prevents escape/outside click.
   * @default false
   */
  confirmLoading?: boolean;
}

const DEFAULT_WIDTH = 520;
const DEFAULT_OK_TEXT = "OK";
const DEFAULT_CANCEL_TEXT = "Cancel";

const ModalBase = forwardRef<ModalRef, ModalProps>(
  (
    {
      open: controlledOpen,
      onOpenChange,
      onCancel,
      onOk,
      title,
      description,
      footer,
      okText = DEFAULT_OK_TEXT,
      cancelText = DEFAULT_CANCEL_TEXT,
      children,
      showCloseButton = true,
      width = DEFAULT_WIDTH,
      className,
      bodyClassName,
      footerClassName,
      titleClassName,
      okButtonProps,
      cancelButtonProps,
      confirmLoading = false,
    },
    ref
  ) => {
    const [internalOpen, setInternalOpen] = useState(false);
    const isControlled = controlledOpen !== undefined;
    const effectiveOpen = isControlled ? controlledOpen : internalOpen;

    const onCancelRef = useRef(onCancel);
    const onOkRef = useRef(onOk);
    const onOpenChangeRef = useRef(onOpenChange);
    const confirmLoadingRef = useRef(confirmLoading);

    onCancelRef.current = onCancel;
    onOkRef.current = onOk;
    onOpenChangeRef.current = onOpenChange;
    confirmLoadingRef.current = confirmLoading;

    const handleOpenChange = (newOpen: boolean) => {
      if (confirmLoadingRef.current) {
        return;
      }

      if (!isControlled) {
        setInternalOpen(newOpen);
      }

      onOpenChangeRef.current?.(newOpen);

      if (!newOpen) {
        onCancelRef.current?.();
      }
    };

    const handleCancel = () => {
      if (confirmLoadingRef.current) {
        return;
      }

      if (!isControlled) {
        setInternalOpen(false);
      }
      onOpenChangeRef.current?.(false);
      onCancelRef.current?.();
    };

    const handleOk = () => {
      onOkRef.current?.();
    };

    useImperativeHandle(ref, () => ({
      open: () => setInternalOpen(true),
      close: () => setInternalOpen(false),
    }));

    const widthStyle: CSSProperties = width
      ? {
          maxWidth: typeof width === "number" ? `${width}px` : width,
        }
      : {};

    return (
      <Dialog open={effectiveOpen} onOpenChange={handleOpenChange}>
        <DialogContent
          className={cn(
            "flex flex-col max-h-[calc(100dvh-2rem)] sm:max-h-[85vh] w-[calc(100%-2rem)] sm:w-full sm:max-w-none gap-0 overflow-hidden rounded-[24px] sm:rounded-[28px] border border-black/[0.08] dark:border-white/[0.12] bg-card/95 p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.18),0_1px_3px_rgba(0,0,0,0.06)] backdrop-blur-2xl",
            className
          )}
          style={widthStyle}
          showCloseButton={showCloseButton && !confirmLoading}
        >
          {title && (
            <DialogHeader className="shrink-0 pb-4 text-left">
              <DialogTitle className={cn("text-xl font-semibold tracking-tight text-foreground", titleClassName)}>
                {title}
              </DialogTitle>
              {description && (
                <DialogDescription className="text-sm text-muted-foreground leading-relaxed mt-1">
                  {description}
                </DialogDescription>
              )}
            </DialogHeader>
          )}

          <div
            className={cn(
              "flex-1 overflow-y-auto min-h-0 pt-2 pb-4 px-0.5 text-sm text-foreground scrollbar-on-scroll",
              bodyClassName
            )}
            onScroll={(e) => {
              const target = e.currentTarget;
              target.setAttribute("data-scrolling", "true");
              const timerKey = "__scrollTimer";
              const existingTimer = (target as any)[timerKey];
              if (existingTimer) {
                clearTimeout(existingTimer);
              }
              (target as any)[timerKey] = setTimeout(() => {
                target.removeAttribute("data-scrolling");
                delete (target as any)[timerKey];
              }, 800);
            }}
          >
            {children}
          </div>

          {footer === undefined ? (
            <DialogFooter
              className={cn(
                "shrink-0 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] gap-2 sm:gap-2",
                footerClassName
              )}
            >
              <Button
                variant="secondary"
                onClick={handleCancel}
                disabled={confirmLoading || cancelButtonProps?.disabled}
                {...cancelButtonProps}
              >
                {cancelText}
              </Button>

              <Button
                variant="default"
                onClick={handleOk}
                disabled={confirmLoading || okButtonProps?.disabled}
                loading={confirmLoading || okButtonProps?.loading}
                {...okButtonProps}
              >
                {confirmLoading && !okButtonProps?.loading && (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    <span className="sr-only">Loading</span>
                  </>
                )}
                {okText}
              </Button>
            </DialogFooter>
          ) : footer !== null ? (
            <DialogFooter
              className={cn(
                "shrink-0 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] w-full",
                footerClassName
              )}
            >
              {footer}
            </DialogFooter>
          ) : null}
        </DialogContent>
      </Dialog>
    );
  }
);

ModalBase.displayName = "Modal";

export type ModalComponent = typeof ModalBase & {
  Header: typeof DialogHeader;
  Footer: typeof DialogFooter;
  Title: typeof DialogTitle;
  Description: typeof DialogDescription;
};

export const Modal: ModalComponent = Object.assign(ModalBase, {
  Header: DialogHeader,
  Footer: DialogFooter,
  Title: DialogTitle,
  Description: DialogDescription,
});
