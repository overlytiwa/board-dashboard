import { Button } from "@/components/base/buttons/button";
import type { ButtonProps } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
export function BButton({
  onPress,
  className,
  variant = "primary",
  children,
  ...props
}: ButtonProps & { onPress?: () => void }) {
  return (
    <Button
      {...props}
      variant={variant}
      className={cx("studio-button", variant, className)}
      onClick={onPress || props.onClick}
    >
      <span className="button-contents">{children}</span>
    </Button>
  );
}
