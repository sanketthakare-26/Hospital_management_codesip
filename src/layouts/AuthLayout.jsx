import { Outlet } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

/**
 * Restrained clinical coordination illustration (clean architectural line work, no glows or gradients).
 */
function ClinicalIllustration() {
  return (
    <div
      className="rounded-xl border border-white/12 bg-navy-800/75 p-5"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 380 156"
        className="w-full h-auto"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Subtle grid guide */}
        <line x1="20" y1="78" x2="360" y2="78" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 4" />

        {/* Node 1: Front Desk / Intake */}
        <rect x="18" y="34" width="92" height="88" rx="8" fill="#142C45" stroke="rgba(255,255,255,0.18)" />
        <rect x="30" y="48" width="22" height="22" rx="5" fill="#147D83" fillOpacity="0.28" stroke="#3aabb1" strokeOpacity="0.6" />
        <path d="M41 55v8M37 59h8" stroke="#9ad8db" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="30" y="80" width="56" height="5" rx="2.5" fill="rgba(255,255,255,0.45)" />
        <rect x="30" y="92" width="42" height="4" rx="2" fill="rgba(255,255,255,0.22)" />
        <rect x="30" y="103" width="66" height="6" rx="3" fill="rgba(20,125,131,0.35)" />

        {/* Connector 1 -> 2 */}
        <path d="M110 78H142" stroke="#3aabb1" strokeWidth="1.5" strokeOpacity="0.7" />
        <path d="M137 74l4 4-4 4" stroke="#3aabb1" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />

        {/* Node 2: Clinical Consultation (Center focus) */}
        <rect x="144" y="20" width="96" height="116" rx="8" fill="#142C45" stroke="#3aabb1" strokeOpacity="0.65" />
        <circle cx="192" cy="48" r="13" fill="#147D83" fillOpacity="0.3" stroke="#6fc5ca" strokeOpacity="0.7" />
        <path d="M185 48h3.5l2-4.5 3 9 2-4.5h3" stroke="#d1ebed" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="160" y="72" width="64" height="5" rx="2.5" fill="rgba(255,255,255,0.6)" />
        <rect x="160" y="84" width="48" height="4" rx="2" fill="rgba(255,255,255,0.25)" />
        <rect x="160" y="98" width="28" height="16" rx="4" fill="#16845B" fillOpacity="0.28" stroke="#16845B" strokeOpacity="0.7" />
        <rect x="194" y="98" width="30" height="16" rx="4" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" />
        <rect x="166" y="104.5" width="16" height="3" rx="1.5" fill="#9ed8be" />

        {/* Connector 2 -> 3 */}
        <path d="M240 78H272" stroke="#3aabb1" strokeWidth="1.5" strokeOpacity="0.7" />
        <path d="M267 74l4 4-4 4" stroke="#3aabb1" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />

        {/* Node 3: Pharmacy / Labs / Billing */}
        <rect x="274" y="34" width="88" height="88" rx="8" fill="#142C45" stroke="rgba(255,255,255,0.18)" />
        <rect x="286" y="48" width="64" height="14" rx="4" fill="rgba(255,255,255,0.08)" />
        <circle cx="295" cy="55" r="2.5" fill="#3aabb1" />
        <rect x="302" y="53.5" width="38" height="3" rx="1.5" fill="rgba(255,255,255,0.45)" />
        <rect x="286" y="70" width="64" height="14" rx="4" fill="rgba(255,255,255,0.06)" />
        <circle cx="295" cy="77" r="2.5" fill="#C58B32" />
        <rect x="302" y="75.5" width="32" height="3" rx="1.5" fill="rgba(255,255,255,0.3)" />
        <rect x="286" y="92" width="64" height="14" rx="4" fill="rgba(255,255,255,0.06)" />
        <circle cx="295" cy="99" r="2.5" fill="#16845B" />
        <rect x="302" y="97.5" width="40" height="3" rx="1.5" fill="rgba(255,255,255,0.3)" />
      </svg>

      <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-3 text-[11px] text-white/55 text-center">
        <span>Intake &amp; Queue</span>
        <span className="text-teal-300 font-medium">Consultation</span>
        <span>Orders &amp; Billing</span>
      </div>
    </div>
  );
}

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-page grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 bg-navy-900 text-white p-10 xl:p-14 flex-col justify-between border-r border-navy-800">
        {/* Top Brand */}
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-teal-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5 text-white" strokeWidth={1.85} />
          </div>
          <div>
            <p className="text-base font-medium tracking-tight text-white leading-tight">
              SmartCare
            </p>
            <p className="text-[11px] text-white/55 tracking-wide">
              Hospital Management
            </p>
          </div>
        </div>

        {/* Core Messaging + Clinical Graphic */}
        <div className="max-w-md space-y-8 my-10">
          <div>
            <h1 className="text-3xl xl:text-[34px] font-medium leading-[1.2] tracking-tight text-white">
              Better care starts with better coordination.
            </h1>
            <p className="mt-4 text-sm text-white/68 leading-relaxed">
              Connect reception desks, outpatient queues, attending physicians,
              and billing records in one structured clinical workspace built for
              daily hospital operations.
            </p>
          </div>

          <ClinicalIllustration />
        </div>

        {/* Footer */}
        <p className="text-xs text-white/45">
          © {new Date().getFullYear()} SmartCare Healthcare Systems. All rights reserved.
        </p>
      </div>

      {/* Right Auth Form Panel */}
      <div className="lg:col-span-7 xl:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px]">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
