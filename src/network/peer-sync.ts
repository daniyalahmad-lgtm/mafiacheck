import Peer, { type DataConnection } from 'peerjs';
import type { GameState, PlayerAction, WireMessage } from '../types/game';
import { randomId } from '../lib/utils';

export const normalizeRoomCode = (code: string) => code.trim().toUpperCase();
export const getHostPeerId = (roomCode: string) => `maf-host-${normalizeRoomCode(roomCode)}`;

interface HostCallbacks {
  onStatus: (status: 'connecting' | 'connected' | 'offline' | 'reconnecting') => void;
  onJoinRequest: (
    playerId: string,
    payload: { displayName: string; avatar: string },
  ) => { accepted: boolean; reason?: string };
  onPlayerAction: (playerId: string, action: PlayerAction) => void;
  onPlayerLeft: (playerId: string) => void;
  onError: (message: string) => void;
}

interface ClientCallbacks {
  onStatus: (status: 'connecting' | 'connected' | 'offline' | 'reconnecting') => void;
  onJoinAccepted: (playerId: string) => void;
  onJoinRejected: (reason: string) => void;
  onState: (state: GameState) => void;
  onRoomClosed: () => void;
  onError: (message: string) => void;
}

const isWireMessage = (data: unknown): data is WireMessage =>
  Boolean(data) && typeof data === 'object' && 'type' in (data as Record<string, unknown>);

export class PeerSync {
  private peer: Peer | null = null;
  private hostConnection: DataConnection | null = null;
  private hostCallbacks: HostCallbacks | null = null;
  private connections = new Map<string, DataConnection>();
  private mode: 'host' | 'client' | null = null;
  private selfId = '';

  get peerInstance() {
    return this.peer;
  }

  get id() {
    return this.selfId;
  }

  createHost = async (roomCode: string, callbacks: HostCallbacks) => {
    this.destroy();
    this.mode = 'host';
    this.hostCallbacks = callbacks;
    callbacks.onStatus('connecting');

    const peer = new Peer(getHostPeerId(roomCode));
    this.peer = peer;

    peer.on('open', (id) => {
      this.selfId = id;
      callbacks.onStatus('connected');
    });

    peer.on('connection', (connection) => {
      this.bindHostConnection(connection);
    });

    peer.on('disconnected', () => callbacks.onStatus('reconnecting'));
    peer.on('close', () => callbacks.onStatus('offline'));
    peer.on('error', (error) => callbacks.onError(error.message));
  };

  joinRoom = async (
    roomCode: string,
    payload: { displayName: string; avatar: string },
    callbacks: ClientCallbacks,
  ) => {
    this.destroy();
    this.mode = 'client';
    callbacks.onStatus('connecting');

    const peer = new Peer(randomId('maf-player'));
    this.peer = peer;

    peer.on('open', (id) => {
      this.selfId = id;
      const connection = peer.connect(getHostPeerId(roomCode), {
        reliable: true,
        serialization: 'json',
      });
      this.hostConnection = connection;
      connection.on('open', () => {
        callbacks.onStatus('connected');
        connection.send({
          type: 'join',
          payload,
        } satisfies WireMessage);
      });
      connection.on('data', (raw) => {
        if (!isWireMessage(raw)) return;
        switch (raw.type) {
          case 'joinAccepted':
            callbacks.onJoinAccepted(raw.payload.playerId);
            break;
          case 'joinRejected':
            callbacks.onJoinRejected(raw.payload.reason);
            break;
          case 'state':
            callbacks.onState(raw.payload);
            break;
          case 'roomClosed':
            callbacks.onRoomClosed();
            break;
          default:
            break;
        }
      });
      connection.on('close', () => callbacks.onStatus('offline'));
      connection.on('error', (error) => callbacks.onError(error.message));
    });

    peer.on('disconnected', () => callbacks.onStatus('reconnecting'));
    peer.on('close', () => callbacks.onStatus('offline'));
    peer.on('error', (error) => callbacks.onError(error.message));
  };

  private bindHostConnection(connection: DataConnection) {
    this.connections.set(connection.peer, connection);
    connection.on('data', (raw) => {
      if (!this.hostCallbacks || !isWireMessage(raw)) return;
      switch (raw.type) {
        case 'join': {
          const result = this.hostCallbacks.onJoinRequest(connection.peer, raw.payload);
          const message: WireMessage = result.accepted
            ? { type: 'joinAccepted', payload: { playerId: connection.peer } }
            : { type: 'joinRejected', payload: { reason: result.reason ?? 'Access to this war room was denied.' } };
          connection.send(message);
          if (!result.accepted) {
            connection.close();
          }
          break;
        }
        case 'action':
          this.hostCallbacks.onPlayerAction(connection.peer, raw.payload);
          break;
        case 'ping':
          connection.send({ type: 'pong' } satisfies WireMessage);
          break;
        default:
          break;
      }
    });
    connection.on('close', () => {
      this.connections.delete(connection.peer);
      this.hostCallbacks?.onPlayerLeft(connection.peer);
    });
    connection.on('error', (error) => {
      this.hostCallbacks?.onError(error.message);
    });
  }

  sendAction = (action: PlayerAction) => {
    if (this.mode !== 'client' || !this.hostConnection?.open) return;
    this.hostConnection.send({ type: 'action', payload: action } satisfies WireMessage);
  };

  broadcastState = (state: GameState) => {
    if (this.mode !== 'host') return;
    this.connections.forEach((connection) => {
      if (!connection.open) return;
      connection.send({ type: 'state', payload: state } satisfies WireMessage);
    });
  };

  closeRoom = () => {
    this.connections.forEach((connection) => {
      if (connection.open) {
        connection.send({ type: 'roomClosed' } satisfies WireMessage);
      }
      connection.close();
    });
    this.connections.clear();
  };

  destroy = () => {
    this.hostConnection?.close();
    this.hostConnection = null;
    this.connections.forEach((connection) => connection.close());
    this.connections.clear();
    this.peer?.destroy();
    this.peer = null;
    this.selfId = '';
    this.mode = null;
    this.hostCallbacks = null;
  };
}

