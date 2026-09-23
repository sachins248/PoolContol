// This is the "offline safety net" for audits. While a supervisor is filling out
// an audit on their phone/tablet/laptop, we keep saving their progress into
// IndexedDB — a small database built into the browser itself, on that device.
// It has nothing to do with the internet or our server. So if the wifi drops
// mid-audit, the answers already typed are safe on the device, and the audit
// screen can reload them and pick up where it left off (see loadDraft below).
import { openDB, type IDBPDatabase } from 'idb'

const DB_NAME = 'poolcontrol-drafts'
const STORE_NAME = 'audit-drafts'
const DB_VERSION = 1
// Drafts older than this are treated as abandoned and get cleared out automatically.
const EXPIRY_MS = 24 * 60 * 60 * 1000

// Shape of one saved-in-progress audit.
export interface AuditDraft {
  supervisorId: string
  facilityId: string
  step: 2 | 3
  selectedTypeId: string
  selectedLifeguardId: string
  selectedZone: string
  criteriaResults: Array<{
    criterionId: string
    result: 'pass' | 'needs_attention' | 'fail' | null
    comment: string
  }>
  auditNotes: string
  auditId: string | null
  savedAt: number
}

// One draft per (person, facility) — so each supervisor has their own slot and
// can't clobber another supervisor's in-progress audit at the same facility.
function draftKey(supervisorId: string, facilityId: string) {
  return `${supervisorId}:${facilityId}`
}

// Reuse the same open-database connection instead of reopening it every save.
let dbPromise: Promise<IDBPDatabase> | null = null

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME)
      },
    })
  }
  return dbPromise
}

// Called on every answer change (debounced by the caller). Overwrites whatever
// draft was there before. Wrapped in try/catch and silently gives up on failure —
// IndexedDB can be unavailable (private browsing, storage full, etc.) and saving
// a draft should never be able to crash the audit the user is actively taking.
export async function saveDraft(draft: AuditDraft): Promise<void> {
  try {
    const db = await getDb()
    await db.put(STORE_NAME, { ...draft, savedAt: Date.now() }, draftKey(draft.supervisorId, draft.facilityId))
  } catch {}
}

// Called when the audit page first loads, to check "was this person already
// mid-audit here?" and offer to resume. Drafts older than EXPIRY_MS are treated
// as stale/abandoned and thrown away instead of resumed.
export async function loadDraft(supervisorId: string, facilityId: string): Promise<AuditDraft | null> {
  try {
    const db = await getDb()
    const draft = await db.get(STORE_NAME, draftKey(supervisorId, facilityId)) as AuditDraft | undefined
    if (!draft) return null
    if (Date.now() - draft.savedAt > EXPIRY_MS) {
      await db.delete(STORE_NAME, draftKey(supervisorId, facilityId))
      return null
    }
    return draft
  } catch {
    return null
  }
}

// Called once the audit is successfully submitted to the server — the local
// backup is no longer needed.
export async function clearDraft(supervisorId: string, facilityId: string): Promise<void> {
  try {
    const db = await getDb()
    await db.delete(STORE_NAME, draftKey(supervisorId, facilityId))
  } catch {}
}
