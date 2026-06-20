import { Phone, MessageSquare, Check, RotateCcw } from 'lucide-react';
import { motion } from 'motion/react';
import { Contact } from '../types';

interface ContactCardProps {
  key?: string | number;
  contact: Contact;
  isCalled: boolean;
  isMessaged: boolean;
  onCallClick: (id: string) => void;
  onWhatsAppClick: (id: string) => void;
  onResetClick: (id: string) => void;
  whatsappMessage: string;
}

export default function ContactCard({
  contact,
  isCalled,
  isMessaged,
  onCallClick,
  onWhatsAppClick,
  onResetClick,
  whatsappMessage,
}: ContactCardProps) {
  // Generate WhatsApp web link
  const waLink = `https://wa.me/${contact.phoneNormalized}?text=${encodeURIComponent(whatsappMessage)}`;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -5 }}
      className={`p-4 rounded-xl border transition-all relative ${
        isCalled && isMessaged
          ? 'bg-emerald-50/40 border-emerald-200'
          : isCalled
          ? 'bg-amber-50/30 border-amber-200'
          : isMessaged
          ? 'bg-sky-50/30 border-sky-200'
          : 'bg-white border-slate-100 shadow-xs hover:border-slate-300'
      }`}
      id={`contact-card-${contact.id}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Left Side: Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-semibold text-slate-800 tracking-tight truncate">
              {contact.name || 'Anonymous Collegiate'}
            </h4>
            <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
              Batch: {contact.batch || 'N/A'}
            </span>
          </div>
          <p className="text-xs font-mono text-slate-500 mt-1 select-all">{contact.phone}</p>
        </div>

        {/* Middle Side: Status Indicators */}
        <div className="flex items-center gap-2 shrink-0">
          {isCalled && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              <Check className="w-3 h-3" /> Called
            </span>
          )}
          {isMessaged && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
              <Check className="w-3 h-3" /> MSG
            </span>
          )}
        </div>

        {/* Right Side: Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Audio Dialer icon */}
          <a
            href={`tel:${contact.phone}`}
            onClick={() => onCallClick(contact.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              isCalled
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                : 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
            }`}
            title="Make a Direct Call"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>{isCalled ? 'Call again' : 'Call'}</span>
          </a>

          {/* WhatsApp Direct Message action */}
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onWhatsAppClick(contact.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
              isMessaged
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                : 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Message</span>
          </a>

          {/* Reset button */}
          {(isCalled || isMessaged) && (
            <button
              onClick={() => onResetClick(contact.id)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
              title="Reset statuses"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
