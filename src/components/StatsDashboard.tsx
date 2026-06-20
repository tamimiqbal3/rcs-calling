import { Users, Phone, MessageSquare, CheckSquare } from 'lucide-react';
import { motion } from 'motion/react';

interface StatsDashboardProps {
  totalCount: number;
  filteredCount: number;
  calledCount: number;
  messagedCount: number;
  title: string;
}

export default function StatsDashboard({
  totalCount,
  filteredCount,
  calledCount,
  messagedCount,
  title,
}: StatsDashboardProps) {
  const calledPercent = totalCount > 0 ? Math.round((calledCount / totalCount) * 100) : 0;
  const messagedPercent = totalCount > 0 ? Math.round((messagedCount / totalCount) * 100) : 0;

  return (
    <div className="bg-white overflow-hidden rounded-2xl border border-slate-200 shadow-xs mb-6" id="stats-dashboard">
      <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-100 bg-white">
        
        {/* Total Members */}
        <div className="p-4 flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">List Type</span>
            <span className="text-sm font-extrabold text-slate-800">{title}</span>
            <span className="text-[11px] text-slate-500 block">
              Showing <strong>{filteredCount}</strong> of <strong>{totalCount}</strong>
            </span>
          </div>
        </div>

        {/* Called Stats */}
        <div className="p-4 flex items-center gap-3">
          <div className="p-2.5 bg-amber-50 text-amber-700 rounded-xl">
            <Phone className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Completed Calls</span>
            <div className="flex items-baseline gap-2">
              <span className="text-base font-extrabold text-slate-800">{calledCount}</span>
              <span className="text-[10px] text-amber-700 font-bold">{calledPercent}%</span>
            </div>
            {/* Minimal Progress Bar */}
            <div className="w-full bg-slate-100 h-1 rounded-full mt-1 overflow-hidden">
              <div className="bg-amber-500 h-full rounded-full" style={{ width: `${calledPercent}%` }}></div>
            </div>
          </div>
        </div>

        {/* Messaged Stats */}
        <div className="p-4 flex items-center gap-3">
          <div className="p-2.5 bg-sky-50 text-sky-700 rounded-xl">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">WhatsApp Sent</span>
            <div className="flex items-baseline gap-2">
              <span className="text-base font-extrabold text-slate-800">{messagedCount}</span>
              <span className="text-[10px] text-sky-700 font-bold">{messagedPercent}%</span>
            </div>
            {/* Minimal Progress Bar */}
            <div className="w-full bg-slate-100 h-1 rounded-full mt-1 overflow-hidden">
              <div className="bg-sky-500 h-full rounded-full" style={{ width: `${messagedPercent}%` }}></div>
            </div>
          </div>
        </div>

        {/* Pending Target */}
        <div className="p-4 flex items-center gap-3">
          <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded-xl">
            <CheckSquare className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Remaining Target</span>
            <span className="text-base font-extrabold text-slate-800 block">
              {totalCount - calledCount} <span className="text-xs text-slate-400 font-normal">pending</span>
            </span>
            <span className="text-[10px] text-indigo-600 font-semibold block">Need to contact urgently</span>
          </div>
        </div>

      </div>
    </div>
  );
}
