import Dexie, { type Table } from 'dexie';
import type { AudioSettings, RoomRecoveryState } from '../types/game';

interface StoredAudioSettings {
  id: 'audio';
  settings: AudioSettings;
}

interface StoredProfile {
  id: 'profile';
  displayName: string;
}

interface StoredSession {
  id: 'session';
  session: RoomRecoveryState | null;
}

class MafiaDatabase extends Dexie {
  audioSettings!: Table<StoredAudioSettings, string>;
  profile!: Table<StoredProfile, string>;
  session!: Table<StoredSession, string>;

  constructor() {
    super('mafia-cinematic-db');
    this.version(1).stores({
      audioSettings: '&id',
      profile: '&id',
      session: '&id',
    });
  }
}

const db = new MafiaDatabase();

export const loadAudioSettings = async () =>
  (await db.audioSettings.get('audio'))?.settings ?? null;

export const saveAudioSettings = async (settings: AudioSettings) => {
  await db.audioSettings.put({ id: 'audio', settings });
};

export const loadProfileName = async () => (await db.profile.get('profile'))?.displayName ?? '';

export const saveProfileName = async (displayName: string) => {
  await db.profile.put({ id: 'profile', displayName });
};

export const loadRecoverySession = async () =>
  (await db.session.get('session'))?.session ?? null;

export const saveRecoverySession = async (session: RoomRecoveryState | null) => {
  await db.session.put({ id: 'session', session });
};

