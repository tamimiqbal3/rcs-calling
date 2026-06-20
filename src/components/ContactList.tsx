import { useState, useMemo } from 'react';
import { 
  ChevronDown, 
  ChevronUp, 
  FolderIcon, 
  Phone, 
  MessageSquare,
  CheckCircle,
  Clock
} from 'lucide-react';
import { Contact } from '../types';
import ContactCard from './ContactCard';

interface ContactListProps {
  contacts: Contact[];
  calledMap: { [id: string]: boolean };
  messagedMap: { [id: string]: boolean };
  onCallClick: (id: string) => void;
  onWhatsAppClick: (id: string) => void;
  onResetClick: (id: string) => void;
  whatsappMessage: string;
}

export default function ContactList({
  contacts,
  calledMap,
  messagedMap,
  onCallClick,
  onWhatsAppClick,
  onResetClick,
  whatsappMessage,
}: ContactListProps) {
  // Group contacts by Batch
  const groupedContacts = useMemo(() => {
    const groups: { [batch: string]: Contact[] } = {};
    contacts.forEach((contact) => {
      const batchKey = (contact.batch || 'N/A').trim();
      if (!groups[batchKey]) {
        groups[batchKey] = [];
      }
      groups[batchKey].push(contact);
    });

    // Sort batches chronologically
    const sortedBatches = Object.keys(groups).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10);
      const numB = parseInt(b.replace(/\D/g, ''), 10);
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA - numB; // oldest batch first
      }
      return a.localeCompare(b);
    });

    return { groups, sortedBatches };
  }, [contacts]);

  // Collapsed state map of batches: { [batchName]: boolean }
  // By default, let's keep only the first 3 batches expanded or all expanded if small list
  const [collapsedMap, setCollapsedMap] = useState<{ [batch: string]: boolean }>(() => {
    return {}; // Empty map means everything is expanded by default to minimize clicks
  });

  const toggleBatchCollapse = (batch: string) => {
    setCollapsedMap((prev) => ({
      ...prev,
      [batch]: !prev[batch],
    }));
  };

  const expandAll = () => {
    setCollapsedMap({});
  };

  const collapseAll = () => {
    const newMap: { [batch: string]: boolean } = {};
    groupedContacts.sortedBatches.forEach((b) => {
      newMap[b] = true;
    });
    setCollapsedMap(newMap);
  };

  if (contacts.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center" id="empty-contact-list">
        <div className="max-w-md mx-auto space-y-3">
          <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-400">
            🔍
          </div>
          <h3 className="text-sm font-bold text-slate-700">কোন সদস্য পাওয়া যায়নি</h3>
          <p className="text-xs text-slate-500">
            অনুগ্রহ করে আপনার সার্চ ফিল্টার পরিবর্তন করে পুনরায় চেষ্টা করুন।
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6" id="contact-list">
      {/* List Toolbar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
        <div className="text-xs text-slate-600 font-medium">
          Total Batches: <span className="text-indigo-700 font-bold">{groupedContacts.sortedBatches.length}</span> • 
          Total Members: <span className="text-indigo-700 font-bold">{contacts.length}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={expandAll}
            className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 bg-white border border-slate-200 px-3 py-1.5 rounded-lg active:scale-95 transition-all"
          >
            Expand All (সব বড় করুন)
          </button>
          <button
            onClick={collapseAll}
            className="text-[11px] font-bold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 px-3 py-1.5 rounded-lg active:scale-95 transition-all"
          >
            Collapse All (সব ছোট করুন)
          </button>
        </div>
      </div>

      {/* Batch-wise Render */}
      <div className="space-y-4">
        {groupedContacts.sortedBatches.map((batchName) => {
          const members = groupedContacts.groups[batchName];
          const isCollapsed = !!collapsedMap[batchName];
          
          // Calculate progress stats for this specific batch
          let batchCalledCount = 0;
          let batchMessagedCount = 0;
          members.forEach((m) => {
            if (calledMap[m.id]) batchCalledCount++;
            if (messagedMap[m.id]) batchMessagedCount++;
          });

          return (
            <div 
              key={batchName} 
              className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs hover:border-slate-300 transition-colors"
            >
              {/* Batch Accordion Header */}
              <button
                onClick={() => toggleBatchCollapse(batchName)}
                className="w-full flex items-center justify-between p-4 bg-slate-50/50 hover:bg-slate-50 transition-colors border-b border-slate-100 text-left"
              >
                <div className="flex flex-wrap items-center gap-2 sm:gap-4">
                  <div className="flex items-center gap-1 text-slate-800 font-bold text-sm">
                    <FolderIcon className="w-4 h-4 text-slate-400" />
                    <span>Batch Year: {batchName}</span>
                  </div>
                  <span className="bg-slate-200 text-slate-700 text-[10px] px-2 py-0.5 rounded-full font-bold">
                    {members.length} Alumni
                  </span>
                  
                  {/* Miniature progress banner */}
                  {members.length > 0 && (
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 font-semibold border-l pl-2 border-slate-200">
                      <span className="inline-flex items-center text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-100">
                        Called: {batchCalledCount}/{members.length}
                      </span>
                      <span className="inline-flex items-center text-sky-700 bg-sky-50 px-1.5 py-0.2 rounded border border-sky-100">
                        MSG: {batchMessagedCount}/{members.length}
                      </span>
                    </div>
                  )}
                </div>

                <div className="text-slate-400">
                  {isCollapsed ? <ChevronDown className="w-5 h-5" /> : <ChevronUp className="w-5 h-5" />}
                </div>
              </button>

              {/* Collapsible container */}
              {!isCollapsed && (
                <div className="p-4 bg-slate-50/10">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {members.map((member) => (
                      <ContactCard
                        key={member.id}
                        contact={member}
                        isCalled={!!calledMap[member.id]}
                        isMessaged={!!messagedMap[member.id]}
                        onCallClick={onCallClick}
                        onWhatsAppClick={onWhatsAppClick}
                        onResetClick={onResetClick}
                        whatsappMessage={whatsappMessage}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
