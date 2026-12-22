import Dexie, { type EntityTable } from 'dexie'
import type { ConsentAcceptance, LabRecord } from '@/core'

export interface SessionRecord {
  id?: number
  patternId: string
  patternName: string
  elapsed: number
  completed: boolean
  timestamp: number
  moodBefore?: number
  moodAfter?: number
  reflectionRating?: number
  /** −3 (much worse) … +3 (much better) compared with the start. */
  change?: number
  note?: string
  gazePoints?: Array<{ x: number; y: number; t: number; dotX?: number; dotY?: number }>
  viewportWidth?: number
  viewportHeight?: number
  speed?: number
  visualScale?: number
}

export interface ConsentRow {
  key: 'experimental'
  acceptance: ConsentAcceptance
}

export class SaccadaDatabase extends Dexie {
  declare sessions: EntityTable<SessionRecord, 'id'>
  declare labRecords: EntityTable<LabRecord, 'id'>
  declare consent: EntityTable<ConsentRow, 'key'>

  /** Tests pass their own name to run a real migration next to the app's database. */
  constructor(name = 'saccada') {
    super(name)

    this.version(1).stores({
      sessions: '++id, patternId, timestamp',
    })

    // v2: add reflectionRating (no index change needed, just schema awareness)
    this.version(2).stores({
      sessions: '++id, patternId, timestamp',
    })

    // v3: lab notes and consent. Existing sessions are left as they are.
    this.version(3).stores({
      sessions: '++id, patternId, timestamp',
      labRecords: 'id, startedAt, status',
      consent: 'key',
    })
  }
}

export const db = new SaccadaDatabase()
