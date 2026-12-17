// Adapted from the shadcn/ui New York button. See THIRD_PARTY.md.
import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-forest px-4 py-2",
        ghost: "hover:bg-accent text-foreground p-2",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function Button({
  variant,
  className,
  asChild = false,
  type,
  ...props
}: ComponentProps<"button"> & { asChild?: boolean } & VariantProps<
    typeof styles
  >) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      type={asChild ? undefined : (type ?? "button")}
      data-slot="button"
      className={cn(styles({ variant }), className)}
      {...props}
    />
  );
}
