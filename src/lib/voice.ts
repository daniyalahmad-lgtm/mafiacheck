import type Peer from 'peerjs';
import type { MediaConnection } from 'peerjs';
import type { VoicePolicy } from '../types/game';
import { clamp } from './utils';

class VoiceDirector {
  private peer: Peer | null = null;
  private localStream: MediaStream | null = null;
  private mediaCalls = new Map<string, MediaConnection>();
  private remoteAudio = new Map<string, HTMLAudioElement>();
  private policy: VoicePolicy = { canSpeak: false, audibleFrom: [], mutedReason: 'lobby' };
  private voiceChatVolume = 0.9;
  private enabled = true;
  private selfId = '';
  private streamReady = false;

  attachPeer = async (peer: Peer, selfId: string, enabled: boolean) => {
    this.peer = peer;
    this.selfId = selfId;
    this.enabled = enabled;

    if (!enabled) {
      this.stop();
      return;
    }

    await this.ensureLocalStream();
    peer.on('call', async (call) => {
      const stream = await this.ensureLocalStream();
      if (!stream) {
        call.close();
        return;
      }
      call.answer(stream);
      this.registerCall(call);
    });
  };

  setVoiceChatVolume = (volume: number) => {
    this.voiceChatVolume = clamp(volume, 0, 1);
    this.remoteAudio.forEach((audio) => {
      audio.volume = this.voiceChatVolume;
    });
  };

  setEnabled = async (enabled: boolean) => {
    this.enabled = enabled;
    if (!enabled) {
      this.stop();
      return;
    }
    await this.ensureLocalStream();
  };

  syncPeers = async (peerIds: string[]) => {
    if (!this.enabled || !this.peer) return;
    await this.ensureLocalStream();
    peerIds
      .filter((peerId) => peerId !== this.selfId)
      .forEach((peerId) => {
        if (this.mediaCalls.has(peerId)) return;
        const call = this.peer!.call(peerId, this.localStream!);
        this.registerCall(call);
      });
  };

  updatePolicy = (policy: VoicePolicy) => {
    this.policy = policy;
    this.applyPolicy();
  };

  private applyPolicy = () => {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((track) => {
        track.enabled = Boolean(this.enabled && this.policy.canSpeak);
      });
    }
    this.remoteAudio.forEach((audio, speakerId) => {
      const canHear = this.policy.audibleFrom.includes(speakerId);
      audio.muted = !canHear;
      audio.volume = canHear ? this.voiceChatVolume : 0;
    });
  };

  private registerCall = (call: MediaConnection) => {
    this.mediaCalls.set(call.peer, call);
    call.on('stream', (remoteStream) => {
      const existing = this.remoteAudio.get(call.peer);
      if (existing) existing.remove();
      const audio = document.createElement('audio');
      audio.srcObject = remoteStream;
      audio.autoplay = true;
      audio.volume = this.voiceChatVolume;
      this.remoteAudio.set(call.peer, audio);
      void audio.play().catch(() => undefined);
      this.applyPolicy();
    });
    call.on('close', () => {
      this.mediaCalls.delete(call.peer);
      const audio = this.remoteAudio.get(call.peer);
      if (audio) {
        audio.pause();
        audio.remove();
      }
      this.remoteAudio.delete(call.peer);
    });
    call.on('error', () => {
      call.close();
    });
  };

  private ensureLocalStream = async () => {
    if (!this.enabled) return null;
    if (this.localStream) return this.localStream;
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this.streamReady = true;
      this.applyPolicy();
    } catch {
      this.streamReady = false;
      this.enabled = false;
    }
    return this.localStream;
  };

  get diagnostics() {
    return {
      streamReady: this.streamReady,
      peersConnected: this.mediaCalls.size,
      microphoneEnabled: this.enabled,
      canSpeak: this.policy.canSpeak,
    };
  }

  stop = () => {
    this.mediaCalls.forEach((call) => call.close());
    this.mediaCalls.clear();
    this.remoteAudio.forEach((audio) => {
      audio.pause();
      audio.remove();
    });
    this.remoteAudio.clear();
    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }
    this.streamReady = false;
  };
}

export const voiceDirector = new VoiceDirector();

