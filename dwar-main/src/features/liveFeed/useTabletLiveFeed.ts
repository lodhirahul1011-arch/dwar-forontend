import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  PermissionsAndroid,
  Platform,
  type AppStateStatus,
} from 'react-native';
import {
  mediaDevices,
  MediaStream,
  RTCIceCandidate,
  RTCPeerConnection,
} from 'react-native-webrtc';

import {
  useEndLiveFeedSessionMutation,
  useLazyGetLiveFeedSessionQuery,
  useSendLiveFeedSignalMutation,
  useStartLiveFeedSessionMutation,
} from '../../services/api/liveFeedApi';
import {
  activateLiveFeedMediaSpeaker,
  releaseLiveFeedMediaSpeaker,
} from './audioRoute';
import { normalizeWebRtcSdp } from './sdp';
import type {
  LiveFeedViewerState,
  TabletIceCandidate,
  TabletLiveFeedSession,
} from './types';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];
const SESSION_POLL_MS = 350;
const RETRY_MS = 800;

function buildIceKey(candidate: TabletIceCandidate) {
  return [
    candidate.from || '',
    candidate.sdpMid || '',
    candidate.sdpMLineIndex ?? '',
    candidate.candidate || '',
  ].join('|');
}

function getErrorMessage(error: unknown) {
  const maybeError = error as
    | { data?: { message?: string }; message?: string }
    | undefined;

  return (
    maybeError?.data?.message ||
    maybeError?.message ||
    'Unable to start live feed right now.'
  );
}

export function useTabletLiveFeed() {
  const [viewerState, setViewerState] = useState<LiveFeedViewerState>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [remoteStreamUrl, setRemoteStreamUrl] = useState('');
  const [isMicrophoneEnabled, setIsMicrophoneEnabled] = useState(true);
  const [isSpeakerEnabled, setIsSpeakerEnabled] = useState(true);

  const [startSession] = useStartLiveFeedSessionMutation();
  const [fetchSession] = useLazyGetLiveFeedSessionQuery();
  const [sendSignal] = useSendLiveFeedSignalMutation();
  const [endSession] = useEndLiveFeedSessionMutation();

  const stoppedRef = useRef(false);
  const pollingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const disconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const videoWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localAudioStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const activeCallIdRef = useRef<string | null>(null);
  const sentOfferSdpRef = useRef('');
  const appliedAnswerSdpRef = useRef('');
  const appliedRemoteIceRef = useRef<Set<string>>(new Set());
  const startInFlightRef = useRef(false);
  const restartInFlightRef = useRef(false);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const hasMicrophonePermissionRef = useRef(Platform.OS !== 'android');
  const microphoneEnabledRef = useRef(true);
  const speakerEnabledRef = useRef(true);
  const remoteVideoReadyRef = useRef(false);
  const [streamRenderKey, setStreamRenderKey] = useState(0);

  const schedulePoll = useCallback((delayMs: number) => {
    if (stoppedRef.current) {
      return;
    }

    if (pollingTimerRef.current) {
      clearTimeout(pollingTimerRef.current);
    }

    pollingTimerRef.current = setTimeout(() => {
      void pollSession();
    }, delayMs);
  }, []);

  const stopLocalAudioStream = useCallback(() => {
    const stream = localAudioStreamRef.current;
    if (!stream) {
      return;
    }

    try {
      stream.getTracks().forEach(track => track.stop());
    } catch {
      // ignore local audio cleanup errors
    }

    localAudioStreamRef.current = null;
  }, []);

  const ensureMicrophonePermission = useCallback(async () => {
    if (Platform.OS !== 'android') {
      hasMicrophonePermissionRef.current = true;
      return true;
    }

    if (hasMicrophonePermissionRef.current) {
      return true;
    }

    try {
      let granted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      );

      if (!granted) {
        const result = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        );
        granted = result === PermissionsAndroid.RESULTS.GRANTED;
      }

      hasMicrophonePermissionRef.current = granted;
      return granted;
    } catch {
      hasMicrophonePermissionRef.current = false;
      return false;
    }
  }, []);

  const ensureLocalAudioStream = useCallback(async () => {
    if (localAudioStreamRef.current) {
      return localAudioStreamRef.current;
    }

    const hasPermission = await ensureMicrophonePermission();
    if (!hasPermission) {
      return null;
    }

    try {
      const stream = await mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });

      stream.getAudioTracks().forEach(track => {
        track.enabled = microphoneEnabledRef.current;
      });

      localAudioStreamRef.current = stream;
      return stream;
    } catch (error) {
      console.warn('[LiveFeed][Mobile] Unable to open local microphone', error);
      return null;
    }
  }, [ensureMicrophonePermission]);

  const closePeerConnection = useCallback(() => {
    if (disconnectTimerRef.current) {
      clearTimeout(disconnectTimerRef.current);
      disconnectTimerRef.current = null;
    }

    if (videoWatchdogRef.current) {
      clearTimeout(videoWatchdogRef.current);
      videoWatchdogRef.current = null;
    }

    const pc = peerConnectionRef.current;
    if (pc) {
      try {
        const eventTarget = pc as any;
        const iceHandler = eventTarget.__liveFeedIceHandler;
        const trackHandler = eventTarget.__liveFeedTrackHandler;
        const connectionHandler = eventTarget.__liveFeedConnectionHandler;

        if (iceHandler) {
          eventTarget.removeEventListener('icecandidate', iceHandler);
        }

        if (trackHandler) {
          eventTarget.removeEventListener('track', trackHandler);
        }

        if (connectionHandler) {
          eventTarget.removeEventListener(
            'connectionstatechange',
            connectionHandler,
          );
        }

        pc.close();
      } catch {
        // ignore cleanup errors
      }
    }

    peerConnectionRef.current = null;
    remoteStreamRef.current = null;
    activeCallIdRef.current = null;
    sentOfferSdpRef.current = '';
    appliedAnswerSdpRef.current = '';
    appliedRemoteIceRef.current.clear();
    remoteVideoReadyRef.current = false;
    setRemoteStreamUrl('');
    stopLocalAudioStream();
    releaseLiveFeedMediaSpeaker();
  }, [stopLocalAudioStream]);

  const teardownSession = useCallback(
    async (reason: string, notifyBackend: boolean) => {
      const callId = activeCallIdRef.current;
      closePeerConnection();

      if (!notifyBackend || !callId) {
        return;
      }

      try {
        await endSession({ callId, reason }).unwrap();
      } catch {
        // best-effort shutdown
      }
    },
    [closePeerConnection, endSession],
  );

  const restartSession = useCallback(
    async (reason: string) => {
      if (restartInFlightRef.current || stoppedRef.current) {
        return;
      }

      restartInFlightRef.current = true;
      setViewerState('reconnecting');
      await teardownSession(reason, true);
      restartInFlightRef.current = false;
      schedulePoll(250);
    },
    [schedulePoll, teardownSession],
  );

  const attachLocalAudioStream = useCallback(
    (pc: RTCPeerConnection, localAudioStream: MediaStream) => {
      const existingTrackIds = new Set(
        pc.getSenders()
          .map(sender => sender.track?.id)
          .filter(Boolean),
      );

      localAudioStream.getAudioTracks().forEach(track => {
        if (existingTrackIds.has(track.id)) {
          return;
        }

        pc.addTrack(track, localAudioStream);
      });
    },
    [],
  );

  const toggleMicrophone = useCallback(() => {
    const nextEnabled = !microphoneEnabledRef.current;
    microphoneEnabledRef.current = nextEnabled;
    setIsMicrophoneEnabled(nextEnabled);

    localAudioStreamRef.current?.getAudioTracks().forEach(track => {
      track.enabled = nextEnabled;
    });
  }, []);

  const toggleSpeaker = useCallback(() => {
    const nextEnabled = !speakerEnabledRef.current;
    speakerEnabledRef.current = nextEnabled;
    setIsSpeakerEnabled(nextEnabled);

    if (nextEnabled) {
      activateLiveFeedMediaSpeaker();
    }

    remoteStreamRef.current?.getAudioTracks().forEach((track: any) => {
      track.enabled = nextEnabled;
      track._setVolume?.(nextEnabled ? 10 : 0);
    });
  }, []);

  const ensurePeerConnection = useCallback(
    (callId: string) => {
      if (peerConnectionRef.current) {
        return peerConnectionRef.current;
      }

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const eventTarget = pc as any;

      try {
        (pc as any).addTransceiver?.('video', { direction: 'recvonly' });
      } catch {
        // Some builds may not expose addTransceiver cleanly; the offer can still proceed.
      }

      const handleIceCandidate = (event: any) => {
        if (!event.candidate || activeCallIdRef.current !== callId) {
          return;
        }

        void sendSignal({
          callId,
          body: {
            signalType: 'ice_candidate',
            candidate: event.candidate.candidate || '',
            sdpMid: event.candidate.sdpMid || '',
            sdpMLineIndex:
              typeof event.candidate.sdpMLineIndex === 'number'
                ? event.candidate.sdpMLineIndex
                : undefined,
          },
        }).unwrap().catch(() => {
          setViewerState('reconnecting');
          schedulePoll(RETRY_MS);
        });
      };

      const handleTrack = (event: any) => {
        const track = event.track;
        const stream =
          remoteStreamRef.current ||
          event.streams?.[0] ||
          new MediaStream();

        if (track) {
          const hasTrack = stream
            .getTracks()
            .some((existingTrack: any) => existingTrack.id === track.id);

          if (!hasTrack) {
            stream.addTrack(track);
          }
        }

        event.streams?.forEach((remoteStream: any) => {
          remoteStream?.getTracks?.().forEach((remoteTrack: any) => {
            const hasTrack = stream
              .getTracks()
              .some((existingTrack: any) => existingTrack.id === remoteTrack.id);

            if (!hasTrack) {
              stream.addTrack(remoteTrack);
            }
          });
        });

        if (!stream) {
          return;
        }

        remoteStreamRef.current = stream;
        activateLiveFeedMediaSpeaker();
        stream.getAudioTracks().forEach((audioTrack: any) => {
          audioTrack.enabled = speakerEnabledRef.current;
          audioTrack._setVolume?.(speakerEnabledRef.current ? 10 : 0);
        });

        if (track?.kind !== 'video' && stream.getVideoTracks().length === 0) {
          return;
        }

        remoteVideoReadyRef.current = true;

        if (disconnectTimerRef.current) {
          clearTimeout(disconnectTimerRef.current);
          disconnectTimerRef.current = null;
        }

        if (videoWatchdogRef.current) {
          clearTimeout(videoWatchdogRef.current);
          videoWatchdogRef.current = null;
        }

        setStreamRenderKey(current => current + 1);
        setRemoteStreamUrl(stream.toURL());
        setViewerState('live');
        setErrorMessage('');
      };

      const handleConnectionStateChange = () => {
        const state = pc.connectionState;

        if (state === 'connected') {
          if (disconnectTimerRef.current) {
            clearTimeout(disconnectTimerRef.current);
            disconnectTimerRef.current = null;
          }
          setViewerState(current =>
            remoteVideoReadyRef.current
              ? 'live'
              : current === 'reconnecting'
                ? 'reconnecting'
                : 'connecting',
          );
          return;
        }

        if (state === 'failed') {
          if (disconnectTimerRef.current) {
            clearTimeout(disconnectTimerRef.current);
            disconnectTimerRef.current = null;
          }
          void restartSession('mobile_live_feed_connection_lost');
          return;
        }

        if (state === 'disconnected') {
          setViewerState(current =>
            current === 'live' ? 'reconnecting' : current,
          );

          if (disconnectTimerRef.current) {
            return;
          }

          disconnectTimerRef.current = setTimeout(() => {
            disconnectTimerRef.current = null;

            if (
              stoppedRef.current ||
              peerConnectionRef.current !== pc ||
              pc.connectionState !== 'disconnected'
            ) {
              return;
            }

            void restartSession('mobile_live_feed_connection_lost');
          }, 4000);
        }
      };

      eventTarget.addEventListener('icecandidate', handleIceCandidate);
      eventTarget.addEventListener('track', handleTrack);
      eventTarget.addEventListener(
        'connectionstatechange',
        handleConnectionStateChange,
      );

      eventTarget.__liveFeedIceHandler = handleIceCandidate;
      eventTarget.__liveFeedTrackHandler = handleTrack;
      eventTarget.__liveFeedConnectionHandler = handleConnectionStateChange;

      peerConnectionRef.current = pc;
      return pc;
    },
    [restartSession, schedulePoll, sendSignal],
  );

  const applyRemoteIce = useCallback(async (
    pc: RTCPeerConnection,
    candidates: TabletIceCandidate[],
  ) => {
    for (const candidate of candidates) {
      if (candidate.from !== 'tablet' || !candidate.candidate) {
        continue;
      }

      const key = buildIceKey(candidate);
      if (appliedRemoteIceRef.current.has(key)) {
        continue;
      }

      try {
        await pc.addIceCandidate(
          new RTCIceCandidate({
            candidate: candidate.candidate,
            sdpMid: candidate.sdpMid || undefined,
            sdpMLineIndex:
              typeof candidate.sdpMLineIndex === 'number'
                ? candidate.sdpMLineIndex
                : undefined,
          }),
        );
        appliedRemoteIceRef.current.add(key);
      } catch {
        // Ignore until the peer reaches the right state on a later poll.
      }
    }
  }, []);

  const handleActiveSession = useCallback(
    async (session: TabletLiveFeedSession) => {
      const call = session.call;
      const signaling = session.signaling;

      if (!call || !signaling) {
        setViewerState('reconnecting');
        schedulePoll(RETRY_MS);
        return;
      }

      if (activeCallIdRef.current && activeCallIdRef.current !== call.id) {
        closePeerConnection();
      }

      activeCallIdRef.current = call.id;
      const pc = ensurePeerConnection(call.id);

      if (!sentOfferSdpRef.current) {
        const localAudioStream = await ensureLocalAudioStream();
        if (localAudioStream) {
          attachLocalAudioStream(pc, localAudioStream);
        }

        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        } as any);
        await pc.setLocalDescription(offer);
        const normalizedOfferSdp = normalizeWebRtcSdp(
          pc.localDescription?.sdp || offer.sdp || '',
        );
        await sendSignal({
          callId: call.id,
          body: {
            signalType: 'offer',
            sdp: normalizedOfferSdp,
          },
        }).unwrap();
        sentOfferSdpRef.current = normalizedOfferSdp || '__empty_offer__';
        setViewerState('connecting');
      }

      if (
        signaling.answerSdp &&
        appliedAnswerSdpRef.current !== signaling.answerSdp
      ) {
        const normalizedAnswerSdp = normalizeWebRtcSdp(signaling.answerSdp);
        await pc.setRemoteDescription({
          type: 'answer',
          sdp: normalizedAnswerSdp,
        });
        appliedAnswerSdpRef.current = signaling.answerSdp;
        setViewerState(remoteVideoReadyRef.current ? 'live' : 'connecting');

        if (!remoteVideoReadyRef.current) {
          if (videoWatchdogRef.current) {
            clearTimeout(videoWatchdogRef.current);
          }

          videoWatchdogRef.current = setTimeout(() => {
            videoWatchdogRef.current = null;

            if (stoppedRef.current || remoteVideoReadyRef.current) {
              return;
            }

            void restartSession('mobile_live_feed_no_remote_video');
          }, 3500);
        }
      }

      await applyRemoteIce(pc, signaling.iceCandidates || []);
      schedulePoll(
        signaling.answerSdp && !remoteVideoReadyRef.current ? 100 : SESSION_POLL_MS,
      );
    },
    [
      applyRemoteIce,
      attachLocalAudioStream,
      closePeerConnection,
      ensureLocalAudioStream,
      ensurePeerConnection,
      schedulePoll,
      sendSignal,
    ],
  );

  const handleSessionResponse = useCallback(
    async (session: TabletLiveFeedSession) => {
      switch (session.status) {
        case 'no_tablet_linked':
          await teardownSession('no_tablet_linked', false);
          setViewerState('unavailable');
          setErrorMessage('No linked tablet found for live feed.');
          return;

        case 'tablet_offline':
          await teardownSession('tablet_offline', false);
          setViewerState('offline');
          setErrorMessage('Linked tablet is offline right now.');
          schedulePoll(RETRY_MS);
          return;

        case 'tablet_ready':
          setViewerState('reconnecting');
          setErrorMessage('Preparing live feed session...');
          schedulePoll(250);
          return;

        case 'session_paused':
          closePeerConnection();
          setViewerState('paused');
          setErrorMessage(
            'Live feed paused while delivery is using the tablet camera.',
          );
          schedulePoll(RETRY_MS);
          return;

        case 'session_active':
          setErrorMessage('');
          await handleActiveSession(session);
          return;
      }
    },
    [closePeerConnection, handleActiveSession, schedulePoll, teardownSession],
  );

  const bootstrapSession = useCallback(
    async (mode: LiveFeedViewerState = 'starting') => {
      if (startInFlightRef.current || stoppedRef.current) {
        return;
      }

      startInFlightRef.current = true;
      setViewerState(mode);
      setErrorMessage('');

      try {
        const session = await startSession().unwrap();
        await handleSessionResponse(session);
      } catch (error) {
        setViewerState('error');
        setErrorMessage(getErrorMessage(error));
        schedulePoll(RETRY_MS);
      } finally {
        startInFlightRef.current = false;
      }
    },
    [handleSessionResponse, schedulePoll, startSession],
  );

  const pollSession = useCallback(async () => {
    if (stoppedRef.current) {
      return;
    }

    if (appStateRef.current !== 'active') {
      await teardownSession('mobile_live_feed_backgrounded', true);
      return;
    }

    try {
      const session = await fetchSession().unwrap();

      if (session.status === 'tablet_ready') {
        await bootstrapSession('reconnecting');
        return;
      }

      await handleSessionResponse(session);
    } catch (error) {
      setViewerState(current =>
        current === 'live' ? 'reconnecting' : 'error',
      );
      setErrorMessage(getErrorMessage(error));
      schedulePoll(RETRY_MS);
    }
  }, [
    bootstrapSession,
    fetchSession,
    handleSessionResponse,
    schedulePoll,
    teardownSession,
  ]);

  const retry = useCallback(() => {
    closePeerConnection();
    void bootstrapSession('starting');
  }, [bootstrapSession, closePeerConnection]);

  useEffect(() => {
    stoppedRef.current = false;
    void ensureMicrophonePermission();
    activateLiveFeedMediaSpeaker();
    void bootstrapSession('starting');

    const appStateSubscription = AppState.addEventListener('change', nextState => {
      appStateRef.current = nextState;
      if (nextState === 'active') {
        schedulePoll(100);
      } else {
        void teardownSession('mobile_live_feed_backgrounded', true);
      }
    });

    return () => {
      stoppedRef.current = true;
      if (pollingTimerRef.current) {
        clearTimeout(pollingTimerRef.current);
      }
      appStateSubscription.remove();
      void teardownSession('mobile_live_feed_closed', true);
    };
  }, [bootstrapSession, ensureMicrophonePermission, schedulePoll, teardownSession]);

  return {
    viewerState,
    errorMessage,
    remoteStreamUrl,
    streamRenderKey,
    isMicrophoneEnabled,
    isSpeakerEnabled,
    toggleMicrophone,
    toggleSpeaker,
    retry,
  };
}
