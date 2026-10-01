import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';

// Bottom sheet used for every owner action (renew, collect, edit…): slides up
// from the bottom on phones, floats as a centred card on desktop. The body
// scrolls; the footer (the main button) stays put above the home indicator.
const ActionSheet = ({ open, onOpenChange, title, description, children, footer }) => (
  <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent
      side="bottom"
      onOpenAutoFocus={(e) => e.preventDefault()}
      className="p-0 gap-0 flex flex-col max-h-[92dvh] rounded-t-3xl text-foreground md:mx-auto md:max-w-lg md:bottom-6 md:rounded-3xl md:border"
    >
      <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-muted shrink-0 md:hidden" />
      <SheetHeader className="text-left px-5 pt-4 pb-3 shrink-0">
        <SheetTitle className="text-xl pr-8">{title}</SheetTitle>
        {description ? <SheetDescription>{description}</SheetDescription> : <SheetDescription className="sr-only">{title}</SheetDescription>}
      </SheetHeader>
      <div className="flex-1 overflow-y-auto px-5 pb-4">{children}</div>
      {footer && (
        <div className="shrink-0 border-t px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pb-4">{footer}</div>
      )}
    </SheetContent>
  </Sheet>
);

export default ActionSheet;
