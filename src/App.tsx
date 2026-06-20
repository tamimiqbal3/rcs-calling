import { useState, useEffect, useMemo } from 'react';
import { 
  Phone, 
  MessageSquare, 
  Search, 
  RefreshCw, 
  Trash2, 
  Download, 
  RotateCcw,
  Settings,
  Users2,
  CalendarDays,
  ExternalLink,
  CheckCircle2,
  PhoneOff,
  UserCheck
} from 'lucide-react';
import { Contact, TabKey, FilterStatus, SyncStatus } from './types';

// Import local static bundled data
import initialData from './data/sheets_data.json';

// Import Firebase persistence services
import { 
  subscribeToStatusUpdates, 
  updateContactStatus, 
  resetContactStatus, 
  resetAllProgress 
} from './lib/firebase';

const DEFAULT_MESSAGE = `আসসালামু আলাইকুম collegeiate ভাই ও বন্ধুরা,

সকলের অবগতির জন্য জানানো যাচ্ছে যে, আসন্ন **২৬ জুন, ২০২৬ (শুক্রবার)** আমাদের প্রাণের বিদ্যাপীঠ **রাজশাহী কলেজিয়েট স্কুলের ২০০ বছর পূর্তি (দ্বিশতবার্ষিকী) উদযাপন কমিটি গঠন ও নির্বাচন** অনুষ্ঠিত হবে।

**সময়:** বিকেল ৪টা
**স্থান:** বিদ্যালয় মাঠ

উক্ত গুরুত্বপূর্ণ আয়োজনের মাধ্যমে আগামী দিনের ঐতিহাসিক দ্বিশতবার্ষিকী উদযাপন কার্যক্রমকে আরও সুসংগঠিত ও সফল করার লক্ষ্যে প্রয়োজনীয় সিদ্ধান্ত গ্রহণ করা হবে।

সকল সংশ্লিষ্ট প্রাক্তন ছাত্র ভাই ও প্রতিনিধিগণকে যথাসময়ে উপস্থিত থাকার জন্য বিশেষভাবে অনুরোধ করা হলো।

আমাদের এই ঐতিহাসিক ২০০ বছর পূর্তি উৎসবকে সফল, সুন্দর ও স্মরণীয় করে তুলতে আপনাদের সক্রিয় অংশগ্রহণ একান্ত কাম্য।

ধন্যবাদান্তে,
বর্তমান ও প্রাক্তন শিক্ষার্থীবৃন্দ
রাজশাহী কলেজিয়েট স্কুল, রাজশাহী।`;

const SHEET_URLS = {
  sheet1: 'https://docs.google.com/spreadsheets/d/13XmvK_dKyg9bQTdH3kJRUUiv2NFo2fjTdg0Vnn5WE3s/export?format=csv&gid=460401987', // 200 year
  sheet2: 'https://docs.google.com/spreadsheets/d/1Cl1YJ0LELSjDWEWnXJZh8I-3Ge-MHDYUOEBqILp-m6Y/export?format=csv', // rgi-25
  sheet3: 'https://docs.google.com/spreadsheets/d/1ETvUvEV_BJRVmLuIMH488CFsSetcGakNU9LDzneTcmE/export?format=csv'  // rgi-26
};

const normalizePhoneNumber = (rawPhone: string): { display: string; normalized: string } => {
  let digits = (rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('880') && digits.length === 13) {
    return { display: '0' + digits.slice(3), normalized: digits };
  }
  if (digits.startsWith('0') && digits.length === 11) {
    return { display: digits, normalized: '88' + digits };
  }
  if (digits.startsWith('1')) {
    return { display: '0' + digits, normalized: '880' + digits };
  }
  if (digits.length === 10 && /^[1-9]/.test(digits)) {
    return { display: '0' + digits, normalized: '880' + digits };
  }
  return {
    display: rawPhone || 'N/A',
    normalized: digits ? (digits.startsWith('88') ? digits : '88' + digits) : ''
  };
};

const normalizeSheet = (list: any[]): Contact[] => {
  if (!Array.isArray(list)) return [];
  return list.map(item => {
    const { display, normalized } = normalizePhoneNumber(item.phone || '');
    const nameVal = item.name || '';
    const batchVal = item.batch || '';
    return {
      id: item.id || `contact_${Math.random()}`,
      name: nameVal,
      batch: batchVal,
      phone: display,
      phoneNormalized: normalized,
      _lcName: nameVal.toLowerCase(),
      _lcPhone: display.toLowerCase(),
      _lcBatch: batchVal.toLowerCase()
    };
  });
};

export default function App() {
  // Navigation active tab: 'sheet1' | 'sheet2' | 'sheet3' | 'settings'
  const [activeTab, setActiveTab] = useState<'sheet1' | 'sheet2' | 'sheet3' | 'settings'>('sheet1');

  // Contacts dataset (normalized on startup to ensure display uniformity)
  const [data, setData] = useState(() => {
    const saved = localStorage.getItem('collegiate_sheets_data');
    let raw = initialData;
    if (saved) {
      try {
        raw = JSON.parse(saved);
      } catch (e) {
        // Fallback
      }
    }

    return {
      sheet1: normalizeSheet(raw.sheet1),
      sheet2: normalizeSheet(raw.sheet2),
      sheet3: normalizeSheet(raw.sheet3)
    };
  });

  // Real-time Firebase statuses
  const [calledMap, setCalledMap] = useState<{ [id: string]: boolean }>({});
  const [messagedMap, setMessagedMap] = useState<{ [id: string]: boolean }>({});

  // Search filter options
  const [searchQuery, setSearchQuery] = useState('');
  const [callFilter, setCallFilter] = useState<'all' | 'called' | 'not_called'>('all');
  const [messageFilter, setMessageFilter] = useState<'all' | 'messaged' | 'not_messaged'>('all');
  const [batchFilter, setBatchFilter] = useState('');

  // Performance loader limit: only render first 100 contacts to make tab switches and search instantaneous
  const [visibleCount, setVisibleCount] = useState(100);

  // Track previous filters to synchronously reset visibleCount during render
  // This avoids double-render DOM calculations on tab/filter change!
  const [prevFilters, setPrevFilters] = useState({
    activeTab,
    searchQuery,
    callFilter,
    messageFilter,
    batchFilter
  });

  if (
    prevFilters.activeTab !== activeTab ||
    prevFilters.searchQuery !== searchQuery ||
    prevFilters.callFilter !== callFilter ||
    prevFilters.messageFilter !== messageFilter ||
    prevFilters.batchFilter !== batchFilter
  ) {
    setVisibleCount(100);
    setPrevFilters({
      activeTab,
      searchQuery,
      callFilter,
      messageFilter,
      batchFilter
    });
  }

  // WhatsApp active templates
  const [whatsappMessage, setWhatsappMessage] = useState(() => {
    return localStorage.getItem('collegiate_wa_message') || DEFAULT_MESSAGE;
  });

  // Action sync status
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);

  // Sync to local storage
  useEffect(() => {
    localStorage.setItem('collegiate_sheets_data', JSON.stringify(data));
  }, [data]);

  useEffect(() => {
    localStorage.setItem('collegiate_wa_message', whatsappMessage);
  }, [whatsappMessage]);

  // Handle live status stream from Firestore DB
  useEffect(() => {
    const unsubscribe = subscribeToStatusUpdates(({ called, messaged }) => {
      setCalledMap(called);
      setMessagedMap(messaged);
    });
    return () => unsubscribe();
  }, []);

  // Update Call Done
  const handleCallClick = async (id: string, state: boolean) => {
    try {
      await updateContactStatus(id, { called: state });
    } catch (err) {
      console.error('Error updating call status:', err);
    }
  };

  // Update WhatsApp Done
  const handleWhatsAppClick = async (id: string, state: boolean) => {
    try {
      await updateContactStatus(id, { messaged: state });
    } catch (err) {
      console.error('Error updating message status:', err);
    }
  };

  // Reset progress record globally
  const handleResetClick = async (id: string) => {
    try {
      await resetContactStatus(id);
    } catch (err) {
      console.error('Error resetting status:', err);
    }
  };

  const handleResetAllProgress = async () => {
    if (window.confirm('Are you absolutely sure you want to reset ALL Call and WhatsApp progress in the shared database? This action is permanent and irreversible.')) {
      try {
        setSyncStatus('syncing');
        await resetAllProgress();
        setSyncStatus('idle');
      } catch (err) {
        console.error('Failed to clear progress:', err);
        alert('Could not reset shared progress. Please try again.');
        setSyncStatus('idle');
      }
    }
  };

  const handleRestoreDefaultMessage = () => {
    if (window.confirm('Do you want to restore the default invitation message text?')) {
      setWhatsappMessage(DEFAULT_MESSAGE);
    }
  };

  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim().replace(/^"|"$/g, ''));
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim().replace(/^"|"$/g, ''));
    return result;
  };

  const handleSyncWithGoogleSheets = async () => {
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      // 1. Fetch Sheet 1 (200 year)
      const res1 = await fetch(SHEET_URLS.sheet1);
      if (!res1.ok) throw new Error('Sheet 1 (200 year) failed to fetch');
      const csv1 = await res1.text();
      const lines1 = csv1.split('\n');
      const sheet1: Contact[] = [];
      for (let i = 1; i < lines1.length; i++) {
        const line = lines1[i].trim();
        if (!line) continue;
        const parts = parseCSVLine(line);
        if (!parts[0] && !parts[2]) continue;
        const { display, normalized } = normalizePhoneNumber(parts[2] || '');
        sheet1.push({
          id: `200_year_${i}`,
          name: parts[0] || '',
          batch: parts[1] || '',
          phone: display,
          phoneNormalized: normalized
        });
      }

      // 2. Fetch Sheet 2 (rgi-25)
      const res2 = await fetch(SHEET_URLS.sheet2);
      if (!res2.ok) throw new Error('Sheet 2 (rgi-25) failed to fetch');
      const csv2 = await res2.text();
      const lines2 = csv2.split('\n');
      const sheet2: Contact[] = [];
      for (let i = 1; i < lines2.length; i++) {
        const line = lines2[i].trim();
        if (!line) continue;
        const parts = parseCSVLine(line);
        if (!parts[1] && !parts[2]) continue;
        const { display, normalized } = normalizePhoneNumber(parts[2] || '');
        sheet2.push({
          id: `rgi-25_${i}`,
          name: parts[1] || '',
          batch: parts[5] || '',
          phone: display,
          phoneNormalized: normalized
        });
      }

      // 3. Fetch Sheet 3 (rgi-26)
      const res3 = await fetch(SHEET_URLS.sheet3);
      if (!res3.ok) throw new Error('Sheet 3 (rgi-26) failed to fetch');
      const csv3 = await res3.text();
      const lines3 = csv3.split('\n');
      const sheet3: Contact[] = [];
      for (let i = 1; i < lines3.length; i++) {
        const line = lines3[i].trim();
        if (!line) continue;
        const parts = parseCSVLine(line);
        if (!parts[0] && !parts[1]) continue;
        const { display, normalized } = normalizePhoneNumber(parts[1] || '');
        sheet3.push({
          id: `rgi-26_${i}`,
          name: parts[0] || '',
          batch: parts[2] || '',
          phone: display,
          phoneNormalized: normalized
        });
      }

      setData({
        sheet1: normalizeSheet(sheet1),
        sheet2: normalizeSheet(sheet2),
        sheet3: normalizeSheet(sheet3),
        lastUpdated: new Date().toISOString()
      });
      setSyncStatus('success');
      setTimeout(() => setSyncStatus('idle'), 4000);
    } catch (err: any) {
      console.error('Remote sync fail:', err);
      setSyncStatus('error');
      setSyncError(err.message || 'Error occurred fetching Google Sheets data.');
    }
  };

  // Helper filters to extract query status variables (blazing fast with cached lowercase fields)
  const getFilteredList = (list: Contact[]) => {
    const sQuery = searchQuery.trim().toLowerCase();
    const bFilter = batchFilter.trim().toLowerCase();

    return list.filter(contact => {
      const isCalled = !!calledMap[contact.id];
      const isMessaged = !!messagedMap[contact.id];

      // Call Filter check
      if (callFilter === 'called' && !isCalled) return false;
      if (callFilter === 'not_called' && isCalled) return false;

      // WhatsApp Message filter check
      if (messageFilter === 'messaged' && !isMessaged) return false;
      if (messageFilter === 'not_messaged' && isMessaged) return false;

      // Manual Batch filter
      if (bFilter) {
        const contactLcBatch = contact._lcBatch || (contact.batch || '').toLowerCase();
        if (!contactLcBatch.includes(bFilter)) {
          return false;
        }
      }

      // Keyword query match
      if (sQuery) {
        const cName = contact._lcName || (contact.name || '').toLowerCase();
        const cPhone = contact._lcPhone || (contact.phone || '').toLowerCase();
        const cBatch = contact._lcBatch || (contact.batch || '').toLowerCase();
        return (
          cName.includes(sQuery) ||
          cPhone.includes(sQuery) ||
          cBatch.includes(sQuery)
        );
      }

      return true;
    });
  };

  // Overall display subset (Only run filter algorithm on the currently active visible list)
  const activeContactsList = useMemo(() => {
    const activeList = activeTab === 'sheet1' ? data.sheet1 : activeTab === 'sheet2' ? data.sheet2 : activeTab === 'sheet3' ? data.sheet3 : [];
    return getFilteredList(activeList);
  }, [activeTab, data, calledMap, messagedMap, callFilter, messageFilter, batchFilter, searchQuery]);

  const activeContactsOriginalTotal = useMemo(() => {
    if (activeTab === 'sheet1') return data.sheet1.length;
    if (activeTab === 'sheet2') return data.sheet2.length;
    if (activeTab === 'sheet3') return data.sheet3.length;
    return 0;
  }, [activeTab, data]);

  // Global metrics totals
  const overallStats = useMemo(() => {
    const totalS1 = data.sheet1.length;
    const totalS2 = data.sheet2.length;
    const totalS3 = data.sheet3.length;
    let grandTotal = totalS1 + totalS2 + totalS3;

    let totalCalled = 0;
    let totalMessaged = 0;

    const countStats = (list: Contact[]) => {
      list.forEach(c => {
        if (calledMap[c.id]) totalCalled++;
        if (messagedMap[c.id]) totalMessaged++;
      });
    };
    countStats(data.sheet1);
    countStats(data.sheet2);
    countStats(data.sheet3);

    return {
      grandTotal,
      totalCalled,
      totalMessaged,
      totalS1,
      totalS2,
      totalS3
    };
  }, [data, calledMap, messagedMap]);

  // Active tab dialing metrics
  const activeContactsDoneStats = useMemo(() => {
    const list = activeTab === 'sheet1' ? data.sheet1 : activeTab === 'sheet2' ? data.sheet2 : data.sheet3;
    let called = 0;
    let messaged = 0;
    list.forEach(c => {
      if (calledMap[c.id]) called++;
      if (messagedMap[c.id]) messaged++;
    });
    return { called, messaged };
  }, [activeTab, data, calledMap, messagedMap]);

  // Group active list by Batch Year, optimized to only group displayed items
  const groupedActiveContacts = useMemo(() => {
    const visibleContacts = activeContactsList.slice(0, visibleCount);
    const groups: { [batch: string]: Contact[] } = {};
    visibleContacts.forEach((contact) => {
      const batchKey = (contact.batch || 'N/A').trim() || 'N/A';
      if (!groups[batchKey]) {
        groups[batchKey] = [];
      }
      groups[batchKey].push(contact);
    });

    const sortedBatches = Object.keys(groups).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10);
      const numB = parseInt(b.replace(/\D/g, ''), 10);
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA - numB;
      }
      return a.localeCompare(b);
    });

    return { groups, sortedBatches };
  }, [activeContactsList, visibleCount]);

  const handleExportDataCSV = () => {
    const progress: any[] = [];
    const collectProgress = (sheetName: string, list: Contact[]) => {
      list.forEach(c => {
        const called = !!calledMap[c.id];
        const messaged = !!messagedMap[c.id];
        if (called || messaged) {
          progress.push({
            sheet: sheetName,
            id: c.id,
            name: c.name,
            batch: c.batch,
            phone: c.phone,
            called: called ? 'YES' : 'NO',
            messaged: messaged ? 'YES' : 'NO'
          });
        }
      });
    };
    collectProgress('(200 year)', data.sheet1);
    collectProgress('(rgi-25)', data.sheet2);
    collectProgress('(rgi-26)', data.sheet3);

    if (progress.length === 0) {
      alert('No action progress has been logged! Mark some contacts to download logs.');
      return;
    }

    let csvContent = 'data:text/csv;charset=utf-8,Sheet,ID,Name,Batch,Phone,Called,Messaged\n';
    progress.forEach(row => {
      csvContent += `"${row.sheet}","${row.id}","${row.name.replace(/"/g, '""')}","${row.batch}","${row.phone}","${row.called}","${row.messaged}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'collegiate_reconnection_progress.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen w-full bg-[#f1f5f9] flex flex-col font-sans text-slate-800">
      
      {/* 1. COMPACT SIMPLIFIED HEADER WITH LOGO THAT LOADS CORRECTLY */}
      <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-50 shadow-xs">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-slate-50 rounded-xl flex items-center justify-center p-1 border border-slate-200 overflow-hidden shrink-0">
              <img 
                src="https://upload.wikimedia.org/wikipedia/en/0/0c/The_Logo_of_Rajshahi_Collegiate_School.jpeg" 
                alt="Rajshahi Collegiate School Official Logo" 
                className="w-9 h-9 object-contain"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  // Fallback logo in case Wikipedia hotlinking is temporarily blocked
                  e.currentTarget.src = "https://upload.wikimedia.org/wikipedia/en/2/23/The_Logo_of_Rajshahi_Collegiate_School.jpeg";
                }}
              />
            </div>
            <div>
              <h1 className="text-sm font-black text-slate-900 uppercase tracking-tight leading-none">
                Rajshahi Collegiate School
              </h1>
              <div className="mt-1">
                <span className="text-[10px] text-emerald-700 font-extrabold uppercase tracking-wider block leading-none">
                  200 Years Anniversary Portal
                </span>
              </div>
            </div>
          </div>

          {/* Quick tab switcher with settings */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (activeTab === 'settings') {
                  setActiveTab('sheet1');
                } else {
                  setActiveTab('settings');
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                activeTab === 'settings'
                  ? 'bg-emerald-600 text-white border-transparent shadow shadow-emerald-200'
                  : 'bg-white text-slate-700 border-slate-250 hover:bg-slate-50'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Settings & Sync</span>
            </button>
          </div>

        </div>
      </header>

      {/* Main content area */}
      <main className="max-w-4xl w-full mx-auto px-4 py-4 flex-1 flex flex-col min-h-0">
        
        {activeTab !== 'settings' ? (
          /* CALL LIST SYSTEM WORKSPACE */
          <div className="flex-1 flex flex-col min-h-0 space-y-4">
            
            {/* EASY SEARCH & STATS DASHBOARD BAR IN ONE BLOCK */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
              
              {/* Premium Segmented sheet categories selector */}
              <div>
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-2.5 px-1">
                  Active Target Group
                </span>
                
                <div className="grid grid-cols-3 gap-2.5">
                  {(['sheet1', 'sheet2', 'sheet3'] as TabKey[]).map((tabKey) => {
                    const isSel = activeTab === tabKey;
                    const label = tabKey === 'sheet1' ? '200 Year' : tabKey === 'sheet2' ? 'RGI 25' : 'RGI 26';
                    const icon = tabKey === 'sheet1' ? '🏛️' : tabKey === 'sheet2' ? '🎓' : '🌟';
                    const totalCount = tabKey === 'sheet1' ? overallStats.totalS1 : tabKey === 'sheet2' ? overallStats.totalS2 : overallStats.totalS3;
                    
                    return (
                      <button
                        key={tabKey}
                        onClick={() => {
                          setActiveTab(tabKey);
                          setSearchQuery('');
                        }}
                        className={`p-3 rounded-2xl text-left transition-all duration-200 border select-none relative overflow-hidden flex flex-col justify-between shadow-2xs group cursor-pointer ${
                          isSel
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-md shadow-emerald-100'
                            : 'bg-white border-slate-200 hover:border-slate-350 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className={`text-xs font-black tracking-tight block ${isSel ? 'text-white' : 'text-slate-900'}`}>
                            {icon} {label}
                          </span>
                        </div>
                        <span className={`text-[10px] font-bold block mt-2 ${isSel ? 'text-emerald-100' : 'text-slate-400'}`}>
                          • {totalCount} Members
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Integrated active sheet statistics metrics */}
              <div className="grid grid-cols-3 gap-3 select-none pt-1">
                
                <div className="relative bg-slate-50 border border-slate-200 rounded-2xl p-3 flex flex-col justify-between shadow-3xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Total List</span>
                    <Users2 className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                  <span className="text-base sm:text-lg font-black text-slate-800 tracking-tight leading-none mt-1">
                    {activeContactsOriginalTotal}
                  </span>
                </div>

                <div className="relative bg-amber-50/40 border border-amber-200 rounded-2xl p-3 flex flex-col justify-between shadow-3xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-extrabold text-amber-600 uppercase tracking-wider">Call Done</span>
                    <Phone className="w-3.5 h-3.5 text-amber-500" />
                  </div>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-base sm:text-lg font-black text-amber-850 tracking-tight leading-none">
                      {activeContactsDoneStats.called}
                    </span>
                    <span className="text-[9px] font-bold text-amber-600/70">
                      ({activeContactsOriginalTotal > 0 ? Math.round((activeContactsDoneStats.called / activeContactsOriginalTotal) * 100) : 0}%)
                    </span>
                  </div>
                </div>

                <div className="relative bg-sky-50/40 border border-sky-200 rounded-2xl p-3 flex flex-col justify-between shadow-3xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-extrabold text-sky-600 uppercase tracking-wider">Msg Done</span>
                    <MessageSquare className="w-3.5 h-3.5 text-sky-500" />
                  </div>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-base sm:text-lg font-black text-sky-900 tracking-tight leading-none">
                      {activeContactsDoneStats.messaged}
                    </span>
                    <span className="text-[9px] font-bold text-sky-600/70">
                      ({activeContactsOriginalTotal > 0 ? Math.round((activeContactsDoneStats.messaged / activeContactsOriginalTotal) * 100) : 0}%)
                    </span>
                  </div>
                </div>
              </div>

              {/* Target Group Campaign Speed Dial Progress completion bar */}
              {activeContactsOriginalTotal > 0 && (
                <div className="bg-slate-50 border border-slate-150 p-2.5 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    <span>Campaign Calling Progress</span>
                    <span className="text-emerald-700 font-extrabold font-mono">
                      {activeContactsDoneStats.called} of {activeContactsOriginalTotal} ({Math.round((activeContactsDoneStats.called / activeContactsOriginalTotal) * 100)}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                    <div 
                      className="bg-emerald-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, (activeContactsDoneStats.called / activeContactsOriginalTotal) * 100))}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Real simple functional search layout and state selectors */}
              <div className="flex flex-col sm:flex-row gap-2 pt-1 border-t border-slate-100">
                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder="Search name, phone, or batch year..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-250 rounded-lg focus:outline-none focus:border-slate-500 bg-slate-50/30"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                </div>

                <div className="flex gap-2 shrink-0">
                  <select
                    value={callFilter}
                    onChange={(e) => setCallFilter(e.target.value as any)}
                    className="px-2 py-1.5 text-xs border border-slate-250 rounded-lg focus:outline-none bg-white font-bold text-slate-700 cursor-pointer"
                  >
                    <option value="all">📞 Calls: All</option>
                    <option value="called">Call Done</option>
                    <option value="not_called">Pending</option>
                  </select>

                  <select
                    value={messageFilter}
                    onChange={(e) => setMessageFilter(e.target.value as any)}
                    className="px-2 py-1.5 text-xs border border-slate-250 rounded-lg focus:outline-none bg-white font-bold text-slate-700 cursor-pointer"
                  >
                    <option value="all">💬 Msg: All</option>
                    <option value="messaged">Msg Done</option>
                    <option value="not_messaged">Pending</option>
                  </select>
                </div>
              </div>

              {/* Quick helper for batch query */}
              <div className="flex items-center gap-1.5 pt-1 text-[11px] select-none">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Filter Batch:</span>
                <input
                  type="text"
                  placeholder="Type batch..."
                  value={batchFilter}
                  onChange={(e) => setBatchFilter(e.target.value)}
                  className="px-2 py-0.5 text-xs border border-slate-200 rounded bg-transparent w-24 font-mono font-bold font-sans"
                />
                {(searchQuery || batchFilter || callFilter !== 'all' || messageFilter !== 'all') && (
                  <button 
                    onClick={() => {
                      setSearchQuery('');
                      setBatchFilter('');
                      setCallFilter('all');
                      setMessageFilter('all');
                    }}
                    className="text-[10px] text-red-600 hover:underline font-bold ml-auto"
                  >
                    Clear Filter
                  </button>
                )}
              </div>

            </div>

            {/* SERIAL WISE PC & MOBILE ALIGNMENT WORKSPACE (1 LINE ONLY, NO CLUTTER GRID) */}
            <div className="flex-1 overflow-y-auto space-y-4 pb-4">
              {activeContactsList.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-xs text-slate-400">
                  কোনো সদস্য পাওয়া যায়নি। পুনরায় সার্চ ফিল্টার পরিবর্তন করুন।
                </div>
              ) : (
                <>
                  {groupedActiveContacts.sortedBatches.map((batchYr) => {
                    const members = groupedActiveContacts.groups[batchYr];
                    return (
                      <div key={batchYr} className="space-y-1.5">
                        {/* Simple clean batch labels (no useless chatter) */}
                        <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest pl-1 select-none">
                          Batch: {batchYr}
                        </div>

                        {/* Single Column List layout (serial wise 1 line) */}
                        <div className="space-y-2">
                          {members.map((member) => (
                            <ContactSimpleRow
                              key={member.id}
                              contact={member}
                              isCalled={!!calledMap[member.id]}
                              isMessaged={!!messagedMap[member.id]}
                              onCallChange={(val) => handleCallClick(member.id, val)}
                              onWhatsAppChange={(val) => handleWhatsAppClick(member.id, val)}
                              whatsappMessage={whatsappMessage}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  {/* Load more controls at the list footer to prevent initial block performance drag */}
                  {activeContactsList.length > visibleCount && (
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs select-none">
                      <span className="font-bold text-slate-500">
                        Showing {visibleCount} of {activeContactsList.length} matching members
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setVisibleCount(v => v + 100)}
                          className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-250 text-slate-700 font-bold rounded-lg transition-colors cursor-pointer"
                        >
                          Show 100 More
                        </button>
                        <button
                          onClick={() => setVisibleCount(activeContactsList.length)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-750 text-white font-bold rounded-lg transition-colors cursor-pointer"
                        >
                          Show All
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

          </div>
        ) : (
          /* OTHERS SYSTEM SETUP CONTROL PANEL (SIMPLE & EXTREMELY DIRECT) */
          <div className="space-y-4 pb-6">
            
            {/* WHATSAPP MESSAGE SETUP */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <div>
                  <h2 className="text-xs font-black uppercase text-slate-800">WhatsApp Invitation Invitation Text</h2>
                  <p className="text-[10px] text-slate-400">Custom draft triggered for campaign WhatsApp links</p>
                </div>
                <button
                  onClick={handleRestoreDefaultMessage}
                  className="text-[10px] bg-slate-100 text-slate-700 px-2 py-1 rounded hover:bg-slate-200 font-bold"
                >
                  Reset Default
                </button>
              </div>

              <textarea
                value={whatsappMessage}
                onChange={(e) => setWhatsappMessage(e.target.value)}
                className="w-full text-xs h-44 p-3 border border-slate-200 rounded-xl bg-slate-50/50 leading-relaxed font-sans focus:outline-none focus:border-slate-400"
              />
            </div>

            {/* REAL DATABASE SYNC CONTROLLER AND SETTINGS */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div>
                <h2 className="text-xs font-black uppercase text-slate-800">System Sync & Tools</h2>
                <p className="text-[10px] text-slate-400">All data update live across every callers screen connected online</p>
              </div>

              {/* Real stats figures mapping */}
              <div className="grid grid-cols-2 gap-3 pb-2 text-center text-xs">
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-150">
                  <span className="text-[9px] text-slate-400 uppercase tracking-wider block font-bold">Total Registers</span>
                  <span className="text-sm font-black text-slate-800">{overallStats.grandTotal}</span>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-150">
                  <span className="text-[9px] text-slate-400 uppercase tracking-wider block font-bold">Progress Hits</span>
                  <span className="text-xs font-bold text-slate-705 block">Calls: {overallStats.totalCalled}</span>
                  <span className="text-xs font-bold text-slate-705 block">WhatsApp: {overallStats.totalMessaged}</span>
                </div>
              </div>

              <div className="space-y-2">
                {/* Pull Google Sheets fresh */}
                <button
                  onClick={handleSyncWithGoogleSheets}
                  disabled={syncStatus === 'syncing'}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                    syncStatus === 'syncing'
                      ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                      : syncStatus === 'success'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  <span>
                    {syncStatus === 'syncing'
                      ? 'Fetching remote spreadsheets...'
                      : syncStatus === 'success'
                      ? 'Spreadsheets Synced Success!'
                      : 'Pull Sheets Live Update'}
                  </span>
                </button>

                {/* Local CSV Backup log download */}
                <button
                  onClick={handleExportDataCSV}
                  className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Live Progress Log (CSV)</span>
                </button>

                {/* Reset Progress records globally */}
                <button
                  onClick={handleResetAllProgress}
                  disabled={syncStatus === 'syncing'}
                  className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-red-50 hover:bg-red-100/50 border border-transparent text-red-650 flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete & Clear Cloud Progress Registers</span>
                </button>
              </div>

              {syncStatus === 'error' && syncError && (
                <div className="p-3 bg-red-50 text-red-800 text-[10px] rounded-lg border border-red-100 font-medium">
                  ⚠️ {syncError}
                </div>
              )}
            </div>

          </div>
        )}

      </main>

      {/* 3. STRICTLY ESSENTIAL FORMAL BANNER FOOTER (CLEAN NOT CLUTTERED) */}
      <footer className="w-full bg-[#fcd34d] p-3 text-center border-t border-amber-400 shrink-0 select-none text-left flex flex-col sm:flex-row justify-between items-center px-6 gap-2">
        <p className="text-[10px] font-extrabold text-amber-950 uppercase tracking-widest text-center sm:text-left leading-relaxed">
          ২৬ জুন, ২০২৬ (শুক্রবার) • বিদ্যালয় মাঠ • দ্বিশতবার্ষিকী উদযাপন কমিটি ও নির্বাচন
        </p>

        <a
          href="https://tamimiq.shop"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[10px] font-black text-amber-950 hover:underline hover:text-black uppercase tracking-tight"
          id="developed-by-cred"
        >
          <span>Developed by Tamim Iqbal</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </footer>

    </div>
  );
}

// 4. CLEAN MOBILE-PRIORITIZED SERIAL-WISE ROW COMPONENT
interface ContactSimpleRowProps {
  key?: string | number;
  contact: Contact;
  isCalled: boolean;
  isMessaged: boolean;
  onCallChange: (val: boolean) => void | Promise<void>;
  onWhatsAppChange: (val: boolean) => void | Promise<void>;
  whatsappMessage: string;
}

function ContactSimpleRow({
  contact,
  isCalled,
  isMessaged,
  onCallChange,
  onWhatsAppChange,
  whatsappMessage
}: ContactSimpleRowProps) {
  const waUrl = `https://wa.me/${contact.phoneNormalized}?text=${encodeURIComponent(whatsappMessage)}`;

  return (
    <div
      className={`px-4 py-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-150 ${
        isCalled && isMessaged
          ? 'bg-emerald-50/50 border-emerald-200'
          : isCalled
          ? 'bg-amber-50/40 border-amber-200'
          : isMessaged
          ? 'bg-sky-50/40 border-sky-200'
          : 'bg-white border-slate-200'
      }`}
      id={`contact-${contact.id}`}
    >
      
      {/* Alumnus Identity */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2">
          <h3 className="font-bold text-slate-900 text-xs sm:text-sm truncate">
            {contact.name || 'Anonymous Collegiate'}
          </h3>
          <span className="text-[10px] font-bold text-slate-400 font-mono">
            {contact.batch ? `(${contact.batch})` : ''}
          </span>
        </div>
        <p className="text-[11px] text-slate-500 font-mono tracking-tight select-all mt-0.5">
          {contact.phone || 'No Phone Registered'}
        </p>
      </div>

      {/* Discrete interactive call and message statuses, call reset (e.g., if we called but they didn't pick up) */}
      <div className="flex items-center gap-2.5 sm:gap-4 flex-wrap shrink-0">
        
        {/* CALL ACTION COMPONENT BLOCK */}
        <div className="flex items-center gap-1.5">
          <a
            href={`tel:${contact.phone}`}
            onClick={() => onCallChange(true)}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md flex items-center gap-1 border transition-colors ${
              isCalled
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-white border-slate-250 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <Phone className="w-3 h-3" />
            <span>{isCalled ? 'Called' : 'Call'}</span>
          </a>
          
          {/* Quick reset option for call state: if they didn't answer */}
          {isCalled && (
            <button
              onClick={() => onCallChange(false)}
              className="p-1.5 rounded-md hover:bg-slate-150/70 border border-transparent hover:border-slate-200 text-slate-400 hover:text-red-650 transition-colors"
              title="Change Dialed back to Uncalled status"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* WHATSAPP MSG COMPONENT BLOCK */}
        <div className="flex items-center gap-1.5">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onWhatsAppChange(true)}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md flex items-center gap-1 border transition-colors ${
              isMessaged
                ? 'bg-sky-50 border-sky-200 text-sky-850'
                : 'bg-emerald-600 border-transparent hover:bg-emerald-700 text-white'
            }`}
          >
            <MessageSquare className="w-3 h-3" />
            <span>{isMessaged ? 'Messaged' : 'WhatsApp'}</span>
          </a>

          {/* Quick reset option for WhatsApp Message state */}
          {isMessaged && (
            <button
              onClick={() => onWhatsAppChange(false)}
              className="p-1.5 rounded-md hover:bg-slate-150/70 border border-transparent hover:border-slate-200 text-slate-400 hover:text-red-650 transition-colors"
              title="Reset Message status"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

      </div>

    </div>
  );
}
