import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'motion-element inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border text-[14px] leading-[1.4] font-[650] transition-[background-color,color,border-color,box-shadow,transform] duration-[140ms] ease-nextmajor motion-safe:active:scale-[.98] disabled:cursor-not-allowed [&_svg]:shrink-0 [&_svg]:size-5',
  {
    variants: {
      variant: {
        default:
          'border-primary bg-primary bg-[linear-gradient(#ffffff0e,transparent_70%)] px-4 py-[10px] text-primary-foreground shadow-primary hover:bg-[#a53b16] max-[760px]:px-3 max-[760px]:py-[9px]',
        outline:
          'border-[#baaa9e] bg-white/[.35] bg-[linear-gradient(135deg,#fffffffa,#ffffffc7)] px-3 py-[9px] text-[#5d5149] shadow-control hover:bg-white',
        profile:
          'size-11 rounded-[14px] border-[#baaa9e] bg-white/[.35] bg-[linear-gradient(135deg,#fffffffa,#ffffffc7)] p-[10px] text-[#5d5149] shadow-control',
        save: 'rounded-full border-0 bg-muted p-[1px_6px] text-[#5d5149] shadow-none',
        title:
          'w-full justify-start rounded-[4px] border-0 bg-transparent p-0 text-left text-[19px] leading-[1.4] font-bold text-foreground shadow-none',
        link: 'justify-start gap-[7px] rounded-none border-0 bg-transparent px-0 py-2 text-[#9b3515] underline-offset-[3px] hover:underline',
        ghost: 'border-transparent bg-transparent px-3 text-muted-foreground',
      },
      size: { default: '', icon: 'size-11 shrink-0' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);
function Button({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
export { Button, buttonVariants };
