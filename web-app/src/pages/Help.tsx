import { HelpCircle, Mail, ShieldCheck, Users, Wallet, CheckCircle2 } from "lucide-react";

const faqs = [
  {
    q: "Does Circle by Kukohwa hold our group's money?",
    a: "No. Members send contributions directly using EcoCash, InnBucks, Bank Transfer, or Cash. Circle by Kukohwa acts as your group's transparent digital ledger—recording every payment reference, Treasurer confirmation, and payout timestamp so nobody loses track.",
  },
  {
    q: "How is the 2% Circle platform fee calculated?",
    a: "The 2% fee is calculated automatically from the Gross Round Pot before payout. For example, if 5 members contribute US$20 each (US$100 Gross Pot), the Circle fee is US$2.00 and the recipient receives US$98.00 Net Payout. The Treasurer then submits the fee reference to Kukohwa.",
  },
  {
    q: "Can someone join our Circle if they get our invite code?",
    a: "Anyone with the invite code can submit a join request, but they cannot enter the payout rotation or view group activity until the Circle Treasurer explicitly clicks Approve.",
  },
  {
    q: "Can our group swap payout turns if someone has an emergency?",
    a: "Yes. While Circle displays your default rotation order (#1, #2, #3...), the Treasurer can choose whichever member actually received that round's payout when marking the round complete, and the system records the exact recipient, net amount, and date/time.",
  },
  {
    q: "What happens if a member defaults or there is a dispute?",
    a: "Contact Kukohwa Support or a Circle Advisor. We can pause the member's account immediately—blocking login access while preserving their National ID, residential address, and full transaction history for dispute resolution.",
  },
];

export default function Help() {
  return (
    <div className="max-w-4xl mx-auto py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <HelpCircle className="w-6 h-6 text-blue-500" /> Circle by Kukohwa — Help & Guide
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Everything members, Treasurers, and Circle Advisors need to run transparent digital mukando rounds.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <p className="text-xs font-bold uppercase text-blue-500 flex items-center gap-1.5"><Users className="w-4 h-4" /> 1. Create or Join a Circle</p>
          <p className="text-sm text-slate-600 dark:text-slate-300">Start a <strong>Rotating Mukando</strong> or <strong>Shared Goal Pool</strong> to get a unique invite code, or enter a code to request entry.</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <p className="text-xs font-bold uppercase text-purple-500 flex items-center gap-1.5"><ShieldCheck className="w-4 h-4" /> 2. Treasurer Join Approval</p>
          <p className="text-sm text-slate-600 dark:text-slate-300">Treasurers approve or decline every join request so only vetted, trusted members enter your group rotation.</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <p className="text-xs font-bold uppercase text-amber-500 flex items-center gap-1.5"><Wallet className="w-4 h-4" /> 3. Log & Verify Payments</p>
          <p className="text-sm text-slate-600 dark:text-slate-300">Submit your EcoCash, InnBucks, or cash receipt reference. Once the Treasurer confirms, your status turns <strong>Paid</strong>.</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <p className="text-xs font-bold uppercase text-emerald-500 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> 4. Complete Round & Net Payout</p>
          <p className="text-sm text-slate-600 dark:text-slate-300">The Treasurer selects the round recipient, pays out the <strong>Net Pot (less 2% fee)</strong>, and logs a permanent timestamped receipt.</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h2 className="text-lg font-bold">Frequently Asked Questions</h2>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {faqs.map((item, idx) => (
            <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
              <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">{item.q}</p>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">Need help from a Circle Advisor or Kukohwa Support?</h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Reach out anytime for help setting up your mukando, verifying fees, or resolving member questions.
          </p>
        </div>
        <a
          href="mailto:kukohwacapital@gmail.com"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white shrink-0"
        >
          <Mail className="w-4 h-4" /> kukohwacapital@gmail.com
        </a>
      </div>
    </div>
  );
}
