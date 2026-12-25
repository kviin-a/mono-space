import { PrimaryButton } from "@/components/inventory-ui";

export default function SettingsPage() {
  const sections = ["Cafe profile", "Owner account", "Minimum stock", "Notifications", "Application"];
  return (
    <main className="grid gap-xl px-md py-lg sm:px-xl lg:grid-cols-[192px_minmax(0,680px)] lg:justify-center">
      <aside><p className="mb-sm text-body-sm text-text-muted">Sections</p><nav className="flex gap-xs overflow-x-auto lg:flex-col">{sections.map((section, index) => <a key={section} href={`#${section.toLowerCase().replaceAll(" ", "-")}`} className={`shrink-0 rounded-control px-sm py-xs text-body-sm ${index === 0 ? "bg-beige" : "hover:bg-beige"}`}>{section}</a>)}</nav></aside>
      <form className="space-y-lg">
        <section id="cafe-profile" className="space-y-md border-b border-rule pb-lg">
          <div><h2 className="font-title text-section-title">Cafe profile</h2><p className="mt-xs text-body-sm text-text-muted">Business identity and currency used across purchase orders and reports.</p></div>
          <div className="grid gap-md sm:grid-cols-2"><label className="text-body-sm">Cafe name<input className="field-control mt-xs" defaultValue="Mono Space" /></label><label className="text-body-sm">Currency<select className="field-control mt-xs"><option>IDR (Rp)</option><option>USD ($)</option></select></label><label className="text-body-sm sm:col-span-2">Delivery address<input className="field-control mt-xs" defaultValue="Jl. Braga 18, Bandung 40111" /></label></div>
        </section>
        <section id="owner-account" className="space-y-md border-b border-rule pb-lg">
          <div><h2 className="font-title text-section-title">Owner account</h2><p className="mt-xs text-body-sm text-text-muted">Primary account holder authorized to approve purchase drafts.</p></div>
          <div className="grid gap-md sm:grid-cols-2"><label className="text-body-sm">Full name<input className="field-control mt-xs" defaultValue="Raka Pratama" /></label><label className="text-body-sm">Email<input className="field-control mt-xs" defaultValue="raka@monospace.id" /></label></div>
        </section>
        <section id="minimum-stock" className="space-y-md border-b border-rule pb-lg">
          <div><h2 className="font-title text-section-title">Minimum stock preferences</h2><p className="mt-xs text-body-sm text-text-muted">Thresholds that drive Critical/Low badges and suggested reorder quantities.</p></div>
          <div className="grid gap-md sm:grid-cols-2"><label className="text-body-sm">Critical cover threshold (days)<input className="field-control mt-xs font-mono" defaultValue="2.0" /></label><label className="text-body-sm">Target reorder cover (days)<input className="field-control mt-xs font-mono" defaultValue="7" /></label></div>
          <label className="flex items-center gap-sm text-body-sm"><input type="checkbox" defaultChecked className="accent-olive-strong" />Prepare suggested purchase drafts automatically (requires owner approval)</label>
        </section>
        <section id="notifications" className="space-y-md border-b border-rule pb-lg">
          <div><h2 className="font-title text-section-title">Notifications</h2><p className="mt-xs text-body-sm text-text-muted">Control when alerts are sent for low stock and daily ledger summaries.</p></div>
          <div className="space-y-sm text-body-sm"><label className="flex items-center gap-sm"><input type="checkbox" defaultChecked className="accent-olive-strong" />Immediate email when an ingredient drops below 2.0 days of cover</label><label className="flex items-center gap-sm"><input type="checkbox" defaultChecked className="accent-olive-strong" />Daily opening ledger digest at 07:00 WIB</label><label className="flex items-center gap-sm"><input type="checkbox" className="accent-olive-strong" />Weekly supplier spend summary on Monday</label></div>
        </section>
        <section id="application" className="space-y-md">
          <div><h2 className="font-title text-section-title">Application</h2><p className="mt-xs text-body-sm text-text-muted">POS synchronization and display formatting.</p></div>
          <div className="grid gap-md sm:grid-cols-2"><label className="text-body-sm">Timezone<select className="field-control mt-xs font-mono"><option>Asia/Jakarta (WIB)</option><option>Asia/Makassar (WITA)</option></select></label><label className="text-body-sm">POS sync status<input className="field-control mt-xs font-mono" readOnly value="Connected (last sync 07:50)" /></label></div>
        </section>
        <div className="flex justify-end"><PrimaryButton type="submit">Save changes</PrimaryButton></div>
      </form>
    </main>
  );
}
