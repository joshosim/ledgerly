// The database as a real file in the app's data folder (Tauri only).
//   macOS   ~/Library/Application Support/site.buildwithosim.ledgerly/ledgerly.sqlite
//   Windows %APPDATA%\site.buildwithosim.ledgerly\ledgerly.sqlite
//   Android app-private storage
// Writes are atomic (temp file, then rename) and the previous version is kept as ledgerly.sqlite.bak.
import { BaseDirectory, copyFile, exists, mkdir, readFile, remove, rename, writeFile } from '@tauri-apps/plugin-fs'
import { appDataDir, join } from '@tauri-apps/api/path'

const DB = 'ledgerly.sqlite', TMP = 'ledgerly.sqlite.tmp', BAK = 'ledgerly.sqlite.bak'
const o = { baseDir: BaseDirectory.AppData }
export const available = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export async function path() { return join(await appDataDir(), DB) }
export async function read(): Promise<Uint8Array | null> { return (await exists(DB, o)) ? readFile(DB, o) : null }
export async function write(bytes: Uint8Array): Promise<void> {
  await mkdir(await appDataDir(), { recursive: true })
  if (await exists(DB, o)) await copyFile(DB, BAK, { fromPathBaseDir: BaseDirectory.AppData, toPathBaseDir: BaseDirectory.AppData })
  await writeFile(TMP, bytes, o)
  await rename(TMP, DB, { oldPathBaseDir: BaseDirectory.AppData, newPathBaseDir: BaseDirectory.AppData })
}
export async function readBackup(): Promise<Uint8Array | null> { return (await exists(BAK, o)) ? readFile(BAK, o) : null }
/** Used after the user clears data, so the old copy does not linger in the .bak file. */
export async function dropBackup(): Promise<void> { if (await exists(BAK, o)) await remove(BAK, o) }
