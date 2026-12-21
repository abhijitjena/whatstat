/** Decorative Solar Flare / Acid Arc field. Sits inside a relative, overflow-hidden,
 *  grain parent; all content in that parent should be `relative z-10`. */
export function AfterglowField({ className = "" }: { className?: string }) {
  return <div className={`field field-drift ${className}`} aria-hidden="true" />;
}
