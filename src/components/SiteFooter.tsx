import { BrandMark } from "./BrandMark";
import { PrivacyLedger } from "./PrivacyLedger";

export function SiteFooter() {
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-rule bg-deep grain">
      <div className="wrap relative z-10 flex flex-col gap-8 py-12 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-3">
          <BrandMark className="mt-0.5 h-8 w-8" />
          <div>
            <p className="font-display text-lg leading-none text-ink">Whatstat</p>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-2">
              WhatsApp Wrapped, computed on your device. Independent project; not affiliated with
              or endorsed by WhatsApp or Meta. “WhatsApp” is a trademark of Meta Platforms, Inc.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3 md:items-end">
          <PrivacyLedger compact />
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-ink">
            <a href="/how-to-export" className="link">
              How to export
            </a>
            <a href="/privacy" className="link">
              Privacy
            </a>
            <a href="/app" className="link">
              Make your Wrapped
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
