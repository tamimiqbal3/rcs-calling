export interface Contact {
  id: string;
  name: string;
  batch: string;
  phone: string;
  phoneNormalized: string;
  _lcName?: string;
  _lcPhone?: string;
  _lcBatch?: string;
}

export interface SheetsData {
  sheet1: Contact[]; // (200 year)
  sheet2: Contact[]; // (rgi-25)
  sheet3: Contact[]; // (rgi-26)
  lastUpdated: string;
}

export interface CallStatusMap {
  [contactId: string]: boolean;
}

export interface MessageStatusMap {
  [contactId: string]: boolean;
}

export type TabKey = 'sheet1' | 'sheet2' | 'sheet3';
export type FilterStatus = 'all' | 'done' | 'pending';
export type SyncStatus = 'idle' | 'syncing' | 'success' | 'error';
