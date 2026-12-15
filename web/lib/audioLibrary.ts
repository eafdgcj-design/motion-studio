/**
 * مكتبة الصوت: الموسيقى والتعليق الصوتي بيتخزّنوا في IndexedDB على جهاز المستخدم،
 * فبيفضلوا محفوظين لكل المشاريع وبعد إغلاق الصفحة.
 */

export type AudioKind = 'music' | 'voice';

export type AudioItem = {
  id: string;
  name: string;
  kind: AudioKind;
  mime: string;
  size: number;
  seconds: number;
  createdAt: string;
};

const DB_NAME = 'motion-studio-audio';
const STORE = 'files';
const VERSION = 1;

type Stored = AudioItem & {blob: Blob};

const openDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, {keyPath: 'id'});
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB مش متاح'));
  });

const tx = async <T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = run(transaction.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('فشل الوصول للمكتبة'));
    transaction.oncomplete = () => db.close();
  });
};

export const listAudio = async (kind?: AudioKind): Promise<AudioItem[]> => {
  const all = (await tx<Stored[]>('readonly', (store) => store.getAll() as IDBRequest<Stored[]>)) ?? [];
  return all
    .filter((item) => (kind ? item.kind === kind : true))
    .map(({blob, ...item}) => item)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

const secondsOf = (file: Blob): Promise<number> =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const value = Number.isFinite(audio.duration) ? audio.duration : 0;
      URL.revokeObjectURL(url);
      resolve(Math.round(value * 10) / 10);
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    audio.src = url;
  });

export const saveAudio = async (file: File, kind: AudioKind): Promise<AudioItem> =>
  saveAudioBlob(file, file.name, kind);

/** حفظ Blob مولّد (زي التعليق الصوتي المصري) في نفس المكتبة. */
export const saveAudioBlob = async (blob: Blob, name: string, kind: AudioKind): Promise<AudioItem> => {
  const seconds = await secondsOf(blob);
  const item: Stored = {
    id: `audio-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    kind,
    mime: blob.type || (kind === 'music' ? 'audio/mpeg' : 'audio/wav'),
    size: blob.size,
    seconds,
    createdAt: new Date().toISOString(),
    blob,
  };
  await tx('readwrite', (store) => store.put(item));
  const {blob: _storedBlob, ...meta} = item;
  return meta;
};

export const removeAudio = async (id: string): Promise<void> => {
  await tx('readwrite', (store) => store.delete(id));
};

const urls = new Map<string, string>();

/** رابط تشغيل للملف — بيتعمل مرة واحدة ويفضل في الذاكرة. */
export const audioUrl = async (id: string | null | undefined): Promise<string | null> => {
  if (!id) return null;
  const cached = urls.get(id);
  if (cached) return cached;
  const stored = await tx<Stored | undefined>('readonly', (store) => store.get(id) as IDBRequest<Stored | undefined>);
  if (!stored?.blob) return null;
  const url = URL.createObjectURL(stored.blob);
  urls.set(id, url);
  return url;
};
