import { API_BASE_URL } from '../services/api';
import { LiveFaceState } from './liveFaceTracker';

export interface LiveRoomPeer {
  userId: string;
  name: string;
  characterId: string;
  topColor: string;
  bottomColor: string;
  seatIndex: number;
}

export interface LiveRoomRTCCallbacks {
  onPeersChanged: (self: LiveRoomPeer | null, peers: LiveRoomPeer[]) => void;
  onPeerStream: (userId: string, stream: MediaStream) => void;
  onPeerFace: (userId: string, state: LiveFaceState) => void;
  onChatMessage?: (fromUserId: string, name: string, text: string) => void;
  onEmote?: (fromUserId: string, emoteId: string) => void;
  onLocalStream?: (stream: MediaStream) => void;
  onStatus?: (status: string) => void;
}

const FACE_KEYS = [
  'Fcl_EYE_Close_L',
  'Fcl_EYE_Close_R',
  'Fcl_EYE_Surprised',
  'Fcl_BRW_Surprised',
  'Fcl_BRW_Angry',
  'Fcl_BRW_Sorrow',
  'Fcl_MTH_Fun',
  'Fcl_MTH_Sorrow',
] as const;

function packFaceState(s: LiveFaceState): ArrayBuffer {
  const buf = new Int16Array(13);
  buf[0] = Math.round(s.pitch * 1000);
  buf[1] = Math.round(s.yaw * 1000);
  buf[2] = Math.round(s.roll * 1000);
  buf[3] = Math.round(s.eyePitch * 1000);
  buf[4] = Math.round(s.eyeYaw * 1000);
  for (let i = 0; i < FACE_KEYS.length; i++) {
    buf[5 + i] = Math.round((s.morphs[FACE_KEYS[i]] ?? 0) * 1000);
  }
  return buf.buffer;
}

function unpackFaceState(ab: ArrayBuffer): LiveFaceState {
  const buf = new Int16Array(ab);
  const morphs: Record<string, number> = {};
  for (let i = 0; i < FACE_KEYS.length; i++) {
    morphs[FACE_KEYS[i]] = Math.max(0, Math.min(1, (buf[5 + i] || 0) / 1000));
  }
  return {
    pitch: (buf[0] || 0) / 1000,
    yaw: (buf[1] || 0) / 1000,
    roll: (buf[2] || 0) / 1000,
    eyePitch: (buf[3] || 0) / 1000,
    eyeYaw: (buf[4] || 0) / 1000,
    morphs,
  };
}

export class LiveRoomRTC {
  private roomId: string;
  private selfParams: Omit<LiveRoomPeer, 'seatIndex'>;
  private callbacks: LiveRoomRTCCallbacks;
  private ws: WebSocket | null = null;
  private localStream: MediaStream | null = null;
  private iceServers: RTCIceServer[] = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ];
  private peers = new Map<string, LiveRoomPeer>();
  private selfPeer: LiveRoomPeer | null = null;
  private pcs = new Map<string, RTCPeerConnection>();
  private channels = new Map<string, RTCDataChannel>();
  private pingTimer: number | null = null;
  private lastSendMs = 0;
  private disposed = false;

  constructor(
    roomId: string,
    selfParams: Omit<LiveRoomPeer, 'seatIndex'>,
    callbacks: LiveRoomRTCCallbacks
  ) {
    this.roomId = roomId;
    this.selfParams = selfParams;
    this.callbacks = callbacks;
  }

  async connect(): Promise<void> {
    this.callbacks.onStatus?.('Connecting audio...');

    // 1. Fetch ICE/TURN config
    try {
      const res = await fetch(`${API_BASE_URL}/api/rtc/ice-servers`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
          this.iceServers = data.iceServers;
        }
      }
    } catch {}

    // 2. Acquire local microphone (gracefully continue as listen-only if denied)
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        this.localStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
        if (this.localStream) {
          this.callbacks.onLocalStream?.(this.localStream);
        }
      }
    } catch {
      this.callbacks.onStatus?.('Mic blocked — listening only');
    }

    if (this.disposed) {
      this.dispose();
      return;
    }

    // 3. Connect to RoomDO WebSocket signaling
    const wsBase = API_BASE_URL.replace(/^http/, 'ws');
    const qs = new URLSearchParams({
      userId: this.selfParams.userId,
      name: this.selfParams.name,
      characterId: this.selfParams.characterId,
      topColor: this.selfParams.topColor,
      bottomColor: this.selfParams.bottomColor,
    });
    const ws = new WebSocket(`${wsBase}/api/room/live/${encodeURIComponent(this.roomId)}/ws?${qs.toString()}`);
    this.ws = ws;

    ws.onopen = () => {
      this.callbacks.onStatus?.('Connected');
      this.pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 20000);
    };

    ws.onmessage = async (ev) => {
      if (typeof ev.data !== 'string') return;
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'room_state') {
          this.selfPeer = msg.self;
          this.peers.clear();
          for (const p of msg.peers || []) {
            this.peers.set(p.userId, p);
          }
          this.callbacks.onPeersChanged(this.selfPeer, Array.from(this.peers.values()));
          for (const p of this.peers.values()) {
            await this.ensurePeerConnection(p.userId);
          }
        } else if (msg.type === 'peer_joined' && msg.peer) {
          const p: LiveRoomPeer = msg.peer;
          this.peers.set(p.userId, p);
          this.callbacks.onPeersChanged(this.selfPeer, Array.from(this.peers.values()));
          await this.ensurePeerConnection(p.userId);
        } else if (msg.type === 'peer_left' && msg.userId) {
          this.closePeer(msg.userId);
          this.peers.delete(msg.userId);
          this.callbacks.onPeersChanged(this.selfPeer, Array.from(this.peers.values()));
        } else if (msg.type === 'rtc_offer' && msg.fromUserId && msg.sdp) {
          const pc = await this.ensurePeerConnection(msg.fromUserId, false);
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          this.sendSignal({ type: 'rtc_answer', toUserId: msg.fromUserId, sdp: pc.localDescription });
        } else if (msg.type === 'rtc_answer' && msg.fromUserId && msg.sdp) {
          const pc = this.pcs.get(msg.fromUserId);
          if (pc && pc.signalingState !== 'stable') {
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          }
        } else if (msg.type === 'rtc_ice' && msg.fromUserId && msg.candidate) {
          const pc = this.pcs.get(msg.fromUserId);
          if (pc) {
            await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
          }
        } else if (msg.type === 'chat_message' && msg.fromUserId && typeof msg.text === 'string') {
          this.callbacks.onChatMessage?.(msg.fromUserId, msg.name || 'Stranger', msg.text);
        } else if (msg.type === 'emote' && msg.fromUserId && typeof msg.emoteId === 'string') {
          this.callbacks.onEmote?.(msg.fromUserId, msg.emoteId);
        }
      } catch {}
    };

    ws.onclose = () => {
      if (!this.disposed) {
        this.callbacks.onStatus?.('Disconnected');
      }
    };
  }

  private sendSignal(payload: Record<string, any>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private setupDataChannel(peerId: string, dc: RTCDataChannel) {
    dc.binaryType = 'arraybuffer';
    this.channels.set(peerId, dc);
    dc.onmessage = (ev) => {
      if (ev.data instanceof ArrayBuffer) {
        this.callbacks.onPeerFace(peerId, unpackFaceState(ev.data));
      }
    };
    dc.onclose = () => {
      if (this.channels.get(peerId) === dc) {
        this.channels.delete(peerId);
      }
    };
  }

  private async ensurePeerConnection(peerId: string, allowOffer = true): Promise<RTCPeerConnection> {
    const existing = this.pcs.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.pcs.set(peerId, pc);

    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => pc.addTrack(track, this.localStream!));
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.sendSignal({ type: 'rtc_ice', toUserId: peerId, candidate: ev.candidate });
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams?.[0] || new MediaStream([ev.track]);
      this.callbacks.onPeerStream(peerId, stream);
    };

    pc.ondatachannel = (ev) => {
      this.setupDataChannel(peerId, ev.channel);
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        this.callbacks.onStatus?.('Live');
      } else if (pc.connectionState === 'failed') {
        pc.restartIce();
      }
    };

    const isInitiator = this.selfParams.userId < peerId;
    if (allowOffer && isInitiator) {
      const dc = pc.createDataChannel('face', { ordered: false, maxRetransmits: 0 });
      this.setupDataChannel(peerId, dc);
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      this.sendSignal({ type: 'rtc_offer', toUserId: peerId, sdp: pc.localDescription });
    }

    return pc;
  }

  private closePeer(peerId: string) {
    this.channels.get(peerId)?.close();
    this.channels.delete(peerId);
    this.pcs.get(peerId)?.close();
    this.pcs.delete(peerId);
  }

  getLocalStream(): MediaStream | null {
    return this.localStream;
  }

  setMicMuted(muted: boolean) {
    if (!this.localStream) return;
    this.localStream.getAudioTracks().forEach((t) => {
      t.enabled = !muted;
    });
  }

  sendChatMessage(text: string) {
    const clean = text.trim().slice(0, 300);
    if (!clean) return;
    this.sendSignal({ type: 'chat_message', text: clean });
  }

  sendEmote(emoteId: string) {
    this.sendSignal({ type: 'emote', emoteId });
  }

  sendFaceState(state: LiveFaceState) {
    const now = performance.now();
    if (now - this.lastSendMs < 80) return; // ~12Hz max
    this.lastSendMs = now;
    const pkt = packFaceState(state);
    this.channels.forEach((dc) => {
      if (dc.readyState === 'open') {
        try {
          dc.send(pkt);
        } catch {}
      }
    });
  }

  dispose() {
    this.disposed = true;
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.channels.forEach((dc) => dc.close());
    this.channels.clear();
    this.pcs.forEach((pc) => pc.close());
    this.pcs.clear();
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
