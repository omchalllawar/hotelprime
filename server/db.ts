import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSchema } from '../src/shared/types.ts';
import { createSeedDatabase } from './seed.ts';

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const DB_FILE = path.join(DATA_DIR, 'hotelprime-db.json');

let memoryDb: DatabaseSchema | null = null;
let txChain: Promise<void> = Promise.resolve();

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function persistSync(db: DatabaseSchema): void {
  ensureDir();
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function getDb(): DatabaseSchema {
  if (memoryDb) return memoryDb;
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && Array.isArray(parsed.rooms) && Array.isArray(parsed.users)) {
        memoryDb = parsed;
        return memoryDb;
      }
    } catch (err) {
      console.error('Failed to read HotelPrime DB file, re-seeding:', err);
    }
  }
  memoryDb = createSeedDatabase();
  persistSync(memoryDb);
  return memoryDb;
}

export function nextId(db: DatabaseSchema, table: keyof Omit<DatabaseSchema, 'nextIds'>): number {
  const key = String(table);
  const current = db.nextIds[key] ?? 1;
  db.nextIds[key] = current + 1;
  return current;
}

/**
 * Serializes mutations through a strict promise mutex and persists atomically via temp-file rename.
 * Prevents concurrent double-booking race conditions.
 */
export async function withTransaction<T>(fn: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const previous = txChain;
  txChain = previous.then(() => gate);
  await previous;

  try {
    const db = getDb();
    const snapshot = structuredClone(db);
    try {
      const result = await fn(db);
      persistSync(db);
      return result;
    } catch (err) {
      // Roll back in-memory state on error to preserve ACID semantics
      memoryDb = snapshot;
      throw err;
    }
  } finally {
    release();
  }
}
