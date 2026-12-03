import Link from "next/link";
import { ShieldCheck } from "lucide-react";

const links = [
  { href: "/", label: "Security Tools" },
  { href: "/developers", label: "Developer API" },
  { href: "/pricing", label: "Pricing" },
  { href: "/admin", label: "Admin" },
];

export default function SiteNavigation() {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-800 bg-[#070d17]/95 text-white backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6 lg:flex-nowrap lg:py-4">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-emerald-400">
          <ShieldCheck className="shrink-0 text-emerald-400" size={34} aria-hidden="true" />
          <span><span className="block text-base font-bold sm:text-lg">OpenCrypto Shield</span><span className="block text-[11px] text-slate-400">Web3 Security Intelligence</span></span>
        </Link>
        <nav aria-label="Main navigation" className="order-3 flex w-full flex-wrap items-center gap-1 lg:order-0 lg:w-auto lg:flex-1 lg:justify-center">
          {links.map(({href,label}) => <Link key={href} href={href} className="rounded-lg px-2.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-emerald-300 focus-visible:outline-2 focus-visible:outline-emerald-400 sm:px-3 sm:text-sm">{label}</Link>)}
        </nav>
        <Link href="/account" className="shrink-0 rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-bold text-[#04150e] transition hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 sm:px-5 sm:text-sm">My Account</Link>
      </div>
    </header>
  );
}
