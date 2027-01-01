import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CharacterModal } from './components/CharacterModal';
import { DrivingHud } from './components/DrivingHud';
import { GarageModal } from './components/GarageModal';
import { JobsModal } from './components/JobsModal';
import { MapModal } from './components/MapModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { ChevronDown, ChevronUp, DoorOpen, Eye, Phone, PhoneOff, Radio, Video, X, Zap } from 'lucide-react';
import { MusicPlayerModal, type SpotifyEmbedItem } from './components/MusicPlayerModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { DeliveryModal, PauseModal } from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import { WheelSettingsModal } from './components/WheelSettingsModal';
import { YolPhoneModal, type PhoneTab } from './components/YolPhoneModal';
import {
  loadYolGramPosts,
  saveYolGramPosts,
  type YolGramPost,
} from './game/yolgram';
import {
  createReelFromPost,
  loadReels,
  saveReels,
  type ReelItem,
} from './game/reels';
import { DEFAULT_DRIVER_APPEARANCE } from './game/character';
import { WebRTCCallManager, type CallSnapshot } from './game/webrtcCall';
import {
  MUSIC_STATIONS,
  RadioMusicEngine,
  type CustomTrack,
  type MusicGenreId,
} from './game/music';
import { getCityById } from './game/world';
import { getUpscalePreset } from './game/casShader';
import {
  ACCESSORY_ITEMS,
  DEFAULT_ACCESSORIES,
  LIVERY_PRESETS,
  TRUCK_CATALOG,
  generateFreightJobs,
  getTruckById,
} from './game/catalog';
import {
  MultiplayerClient,
  getShareableAppOrigin,
  type CreateRoomOptions,
  type JoinRoomOptions,
  type MultiplayerStatus,
} from './game/multiplayer';
import {
  VIP_UNLIMITED_MONEY,
  buyOrSelectSoundSystem,
  calculateDeliverySummary,
  formatMoneyTRY,
  isVipMoney,
  loadSaveData,
  persistSaveData,
  purchaseTruck,
  selectOrBuyLivery,
  toggleOrBuyAccessory,
  upgradeTruckEngine,
} from './game/economy';
import { DEFAULT_SOUND_SYSTEM_SETTINGS, getSoundSystemById } from './game/soundSystems';
import { TruckSimEngine } from './game/engine';
import { SocialClient } from './game/socialClient';
import type {
  DeliverySummary,
  DirectMessageRecord,
  DriverAppearance,
  FreightJob,
  FriendRequestEntry,
  FriendSummary,
  GameScreenState,
  HudSnapshot,
  LiveryId,
  LiveInputState,
  ModalType,
  RemotePlayerState,
  RoomChatMessage,
  RoomInfo,
  SaveData,
  SocialProfile,
  SoundSystemSettings,
  SuspensionSettings,
  TimeOfDay,
  TouchInputState,
  TruckAccessories,
  UpscaleMode,
  WeatherType,
  WheelSettings,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  rpm: 680,
  gear: 0,
  gearLabel: 'N',
  fuelPercent: 100,
  damagePercent: 0,
  headlights: true,
  leftSignal: false,
  rightSignal: false,
  hazards: false,
  handbrake: false,
  cruiseControl: false,
  cruiseTargetKmh: 80,
  cameraMode: 'chase',
  nearestCityName: 'İstanbul',
  activeJob: null,
  truckX: 0,
  truckZ: 0,
  truckHeading: 0,
  trailerAngleDiff: 0,
  steerAngle: 0,
  throttle: 0,
  brake: 0,
  wheelConnected: false,
  wheelName: '',
  activeSource: 'keyboard',
  jackknifeWarning: false,
  speedLimitKmh: 90,
  offRoadWarning: false,
  hornActive: false,
  dirtPercent: 0,
  wipersOn: false,
  beaconsOn: false,
  retarderOn: false,
  nearStation: null,
  weather: 'clear',
  timeOfDay: 'morning',
  clockLabel: '09:30',
  transmission: 'automatic',
  rangeHigh: false,
  onFoot: false,
  nearTruckToBoard: false,
  suspensionHeight: 'normal',
  suspensionStiffness: 'balanced',
  suspensionTravelCm: 0,
  isBus: false,
  nearBoardableVehicle: null,
  nearRemoteToBoard: null,
  ridingDriverId: null,
  ridingDriverName: null,
  ridingVehicleName: null,
  activeWorldVehicleName: null,
  passengerCount: 0,
  maxPassengers: 42,
  boardingAvailable: false,
  nextPrayerLabel: 'Öğle',
  nextPrayerTime: '13:08',
  ezanActive: false,
  ezanPrayerName: '',
  trafficEnabled: true,
};

const INITIAL_CALL_STATE: CallSnapshot = {
  phase: 'idle',
  peerId: null,
  peerName: '',
  isVideo: true,
  micMuted: false,
  camOff: false,
  facingMode: 'user',
  durationSec: 0,
  error: null,
  localStream: null,
  remoteStream: null,
};

const INITIAL_LIVE_INPUT: LiveInputState = {
  steer: 0,
  throttle: 0,
  brake: 0,
  clutch: 0,
  handbrake: false,
  rawGamepadConnected: false,
  rawGamepadName: '',
  rawAxes: [],
  rawButtons: [],
  activeSource: 'keyboard',
};

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TruckSimEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<GameScreenState>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'playing' : 'title';
  });
  const [modal, setModal] = useState<ModalType>('none');
  useEffect(() => {
    engineRef.current?.setRenderSuspended(
      modal !== 'none' || screen === 'paused' || screen === 'delivery'
    );
  }, [modal, screen]);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [liveInput, setLiveInput] = useState<LiveInputState>(INITIAL_LIVE_INPUT);
  const [muted, setMuted] = useState(false);
  const [activeJob, setActiveJob] = useState<FreightJob | null>(null);
  const [deliverySummary, setDeliverySummary] = useState<DeliverySummary | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // In-game Kabin Radyo & Music state (8 built-in genres + custom audio playlist)
  const musicRef = useRef<RadioMusicEngine | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicGenre, setMusicGenre] = useState<MusicGenreId>('turkish_pop');
  const [musicVolume, setMusicVolume] = useState(0.55);
  const [customTracks, setCustomTracks] = useState<CustomTrack[]>([]);
  const [activeCustomIdx, setActiveCustomIdx] = useState(0);
  const [spotifyItem, setSpotifyItem] = useState<SpotifyEmbedItem | null>(null);
  const [spotifyCompact, setSpotifyCompact] = useState(false);
  const [spotifySyncEnabled, setSpotifySyncEnabled] = useState(true);
  const [spotifyLiveCapture, setSpotifyLiveCapture] = useState(false);
  const [spotifyInsideView, setSpotifyInsideView] = useState(false);
  const [garageViewMode, setGarageViewMode] = useState<'exterior' | 'interior'>('exterior');
  const [garageInitialTab, setGarageInitialTab] = useState<'dealer' | 'customize' | 'sound'>('dealer');

  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(pointer: coarse)').matches ||
      window.innerWidth < 900
    );
  });

  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const [mpStatus, setMpStatus] = useState<MultiplayerStatus>('disconnected');
  const [mpRoom, setMpRoom] = useState<string>(() => {
    const p = new URLSearchParams(window.location.search).get('room');
    return p ? p.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) : '';
  });
  const [mpSelfId, setMpSelfId] = useState<string | null>(null);
  const mpSelfIdRef = useRef<string | null>(null);
  mpSelfIdRef.current = mpSelfId;
  const [mpRoomInfo, setMpRoomInfo] = useState<RoomInfo | null>(null);
  const [mpChatMessages, setMpChatMessages] = useState<RoomChatMessage[]>([]);
  const [mpError, setMpError] = useState<string | null>(null);
  const [driverName, setDriverName] = useState<string>(() => {
    try {
      return localStorage.getItem('yolkaptan_driver_name') || `Kaptan${Math.floor(10 + Math.random() * 89)}`;
    } catch {
      return 'Kaptan';
    }
  });
  const driverNameRef = useRef(driverName);
  driverNameRef.current = driverName;
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerState[]>([]);

  // YolTelefon (YolGram, Selfie Kamera & WebRTC Sesli/Görüntülü Arama)
  const [phoneTab, setPhoneTab] = useState<PhoneTab>('yolgram');
  const [yolGramPosts, setYolGramPosts] = useState<YolGramPost[]>(() => loadYolGramPosts());
  const [reels, setReels] = useState<ReelItem[]>(() => loadReels());
  const callRef = useRef<WebRTCCallManager | null>(null);
  const [callState, setCallState] = useState<CallSnapshot>(INITIAL_CALL_STATE);

  // Persistent Friends & 1-on-1 Direct Chat
  const socialClientRef = useRef<SocialClient | null>(null);
  const [socialStatus, setSocialStatus] = useState<'disconnected' | 'connecting' | 'ready'>('disconnected');
  const [socialSelf, setSocialSelf] = useState<SocialProfile | null>(null);
  const [socialFriends, setSocialFriends] = useState<FriendSummary[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequestEntry[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<FriendRequestEntry[]>([]);
  const [socialSearchResults, setSocialSearchResults] = useState<SocialProfile[]>([]);
  const [dmMessages, setDmMessages] = useState<Record<string, DirectMessageRecord[]>>({});
  const openDmPeerRef = useRef<string | null>(null);
  const socialBadgeCount = useMemo(
    () =>
      incomingRequests.length +
      socialFriends.reduce((sum, f) => sum + (f.unreadCount || 0), 0),
    [incomingRequests.length, socialFriends]
  );

  useEffect(() => {
    saveYolGramPosts(yolGramPosts);
  }, [yolGramPosts]);

  useEffect(() => {
    saveReels(reels);
  }, [reels]);

  const jobs = useMemo(() => generateFreightJobs('istanbul'), []);
  const activeTruck = useMemo(() => getTruckById(save.activeTruckId), [save.activeTruckId]);
  const activeTruckName = `${activeTruck.brand} ${activeTruck.model}`;

  // Refs for latest state inside engine callbacks without recreating WebGLRenderer
  const saveRef = useRef(save);
  saveRef.current = save;
  const activeJobRef = useRef(activeJob);
  activeJobRef.current = activeJob;
  const modalRef = useRef(modal);
  modalRef.current = modal;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const hudRef = useRef(hud);
  hudRef.current = hud;

  const callStateRef = useRef(callState);
  callStateRef.current = callState;

  const toastTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const customTracksRef = useRef<CustomTrack[]>(customTracks);
  customTracksRef.current = customTracks;

  useEffect(() => {
    const engine = new RadioMusicEngine();
    engine.setSpotifyCaptureListener((active) => setSpotifyLiveCapture(active));
    musicRef.current = engine;

    const handleSpotifyMessage = (ev: MessageEvent) => {
      if (typeof ev.origin !== 'string' || !ev.origin.includes('spotify.com')) return;
      let payloadData = ev.data;
      if (typeof payloadData === 'string') {
        try {
          payloadData = JSON.parse(payloadData);
        } catch {
          return;
        }
      }
      if (payloadData && payloadData.type === 'playback_update' && payloadData.payload) {
        const playing = !payloadData.payload.isPaused;
        musicRef.current?.setSpotifyState(true, playing);
      }
    };
    window.addEventListener('message', handleSpotifyMessage);

    return () => {
      window.removeEventListener('message', handleSpotifyMessage);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      engine.dispose();
      musicRef.current = null;
      customTracksRef.current.forEach((t) => URL.revokeObjectURL(t.url));
    };
  }, []);

  // Debounce localStorage persistence so rapid slider/color changes never stall frames
  useEffect(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      persistSaveData(saveRef.current);
    }, 250);
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [save]);

  useEffect(() => {
    const flushSave = () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      persistSaveData(saveRef.current);
    };
    window.addEventListener('pagehide', flushSave);
    return () => {
      window.removeEventListener('pagehide', flushSave);
      flushSave();
    };
  }, []);

  // Keep engine's 3D playable driver synced with saved appearance
  useEffect(() => {
    const appearance = save.driverAppearance ?? DEFAULT_DRIVER_APPEARANCE;
    engineRef.current?.setDriverAppearance(appearance);
  }, [save.driverAppearance]);

  // Mirror game state onto document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = screen === 'delivery' ? 'gameover' : screen;
  }, [screen]);

  // Mount Three.js engine once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new TruckSimEngine(
      host,
      saveRef.current.activeTruckId,
      saveRef.current.truckPaints[saveRef.current.activeTruckId] ?? '#e2e8f0',
      saveRef.current.truckEngineTiers[saveRef.current.activeTruckId] ?? 0,
      saveRef.current.wheelSettings,
      {
        onHudUpdate: (nextHud) => {
          setHud(nextHud);
          const eng = engineRef.current;
          if (eng && mpClientRef.current?.getStatus() === 'connected') {
            mpClientRef.current.sendState(eng.getBroadcastState(driverNameRef.current));
          }
        },
        onLiveInput: (nextInput) => {
          if (modalRef.current === 'settings') {
            setLiveInput(nextInput);
          }
        },
        onJobDelivered: (elapsedSec, damageDelta, fuelUsedL) => {
          const job = activeJobRef.current;
          if (!job) return;
          const summary = calculateDeliverySummary(
            job,
            saveRef.current.money,
            elapsedSec,
            damageDelta,
            fuelUsedL
          );
          setSave((prev) => ({
            ...prev,
            money: isVipMoney(prev.money) ? VIP_UNLIMITED_MONEY : prev.money + summary.totalEarned,
            completedJobs: prev.completedJobs + 1,
            totalDistanceKm: prev.totalDistanceKm + job.distanceKm,
            xp: prev.xp + Math.round(job.distanceKm * 1.5),
          }));
          setActiveJob(null);
          setDeliverySummary(summary);
          setScreen('delivery');
          engineRef.current?.setScreenState('delivery');
        },
        onRequestModalPause: () => {
          if (modalRef.current !== 'none') {
            setModal('none');
            engineRef.current?.setScreenState(
              screenRef.current === 'playing' ? 'playing' : screenRef.current
            );
          } else if (screenRef.current === 'playing') {
            setScreen('paused');
            engineRef.current?.setScreenState('paused');
          } else if (screenRef.current === 'paused') {
            setScreen('playing');
            engineRef.current?.setScreenState('playing');
          }
        },
        onNotice: (message) => {
          showToast(message);
        },
        onPenaltyOrFee: (kind, amountTry, label) => {
          const vip = isVipMoney(saveRef.current.money);
          if (!vip && amountTry > 0) {
            setSave((prev) => ({
              ...prev,
              money: Math.max(0, prev.money - amountTry),
            }));
          }
          const prefix = kind === 'radar' ? '🚓' : kind === 'redlight' ? '🚦' : '🛃';
          showToast(
            vip
              ? `${prefix} ${label} (VIP Ücretsiz)`
              : `${prefix} ${label}: -${formatMoneyTRY(amountTry)}`
          );
        },
        onHornTriggered: () => {
          const eng = engineRef.current;
          if (eng && mpClientRef.current?.getStatus() === 'connected') {
            const b = eng.getBroadcastState(driverNameRef.current);
            mpClientRef.current.sendConvoyHorn(b.x, b.z, b.truckId);
          }
        },
        onBoardWorldVehicle: (_truckId, _paint, vehicleName, isOwnOriginal) => {
          if (!isOwnOriginal) {
            showToast(`${vehicleName} direksiyonuna geçildi!`);
          }
        },
        onStateSyncRequest: () => {
          const eng = engineRef.current;
          if (eng && mpClientRef.current?.getStatus() === 'connected') {
            mpClientRef.current.sendState(eng.getBroadcastState(driverNameRef.current), true);
          }
        },
      }
    );

    const mpClient = new MultiplayerClient({
      onStatusChange: (status, room, selfId, roomInfo) => {
        setMpStatus(status);
        setMpRoom(room);
        setMpSelfId(selfId);
        setMpRoomInfo(roomInfo);
        engineRef.current?.setSelfMpId(selfId);
        if (status === 'connected') {
          setMpError(null);
        }
      },
      onPlayersChange: (players) => {
        setRemotePlayers(players);
      },
      onPlayerUpsert: (player) => {
        engineRef.current?.upsertRemotePlayer(player);
      },
      onPlayerRemove: (id) => {
        engineRef.current?.removeRemotePlayer(id);
      },
      onRoomInfoChange: (roomInfo) => {
        setMpRoomInfo(roomInfo);
      },
      onChatHistory: (messages) => {
        setMpChatMessages(messages);
      },
      onChatMessage: (message) => {
        setMpChatMessages((prev) => {
          if (prev.some((m) => m.id === message.id)) return prev;
          const next = [...prev, message];
          return next.length > 40 ? next.slice(next.length - 40) : next;
        });
        if (
          screenRef.current === 'playing' &&
          (message.channel === 'radio' || (!message.system && message.senderId !== mpSelfIdRef.current))
        ) {
          engineRef.current?.playCbRadioChirp();
        }
      },
      onConvoyHorn: (event) => {
        engineRef.current?.handleRemoteConvoyHorn(event);
      },
      onError: (msg) => {
        setMpError(msg);
        showToast(msg);
      },
      onCallSignal: (signal) => {
        callRef.current?.handleSignal(signal);
      },
    });
    mpClientRef.current = mpClient;

    const callManager = new WebRTCCallManager(mpClient, (nextCall) => {
      setCallState(nextCall);
      if (nextCall.error) {
        showToast(nextCall.error);
      }
    });
    callRef.current = callManager;

    const initPaint = saveRef.current.truckPaints[saveRef.current.activeTruckId] ?? '#e2e8f0';
    const socialClient = new SocialClient(
      {
        name: driverNameRef.current,
        paintHex: initPaint,
        cityName: hudRef.current.nearestCityName,
      },
      {
        onStatusChange: (s) => setSocialStatus(s),
        onSync: (payload) => {
          setSocialSelf(payload.self);
          setSocialFriends(payload.friends);
          setIncomingRequests(payload.incomingRequests);
          setOutgoingRequests(payload.outgoingRequests);
        },
        onFriendUpdate: (friend) => {
          setSocialFriends((prev) => {
            const idx = prev.findIndex((f) => f.userId === friend.userId);
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = friend;
              return next;
            }
            return [friend, ...prev];
          });
        },
        onFriendRemove: (fid) => {
          setSocialFriends((prev) => prev.filter((f) => f.userId !== fid));
        },
        onRequestIncoming: (req) => {
          const myUid = socialClient.getUserId();
          if (req.toUserId === myUid) {
            setIncomingRequests((prev) =>
              prev.some((r) => r.id === req.id) ? prev : [req, ...prev]
            );
            showToast(`${req.fromProfile.name} arkadaşlık isteği gönderdi`);
          } else if (req.fromUserId === myUid) {
            setOutgoingRequests((prev) =>
              prev.some((r) => r.id === req.id) ? prev : [req, ...prev]
            );
          }
        },
        onRequestRemoved: (reqId) => {
          setIncomingRequests((prev) => prev.filter((r) => r.id !== reqId));
          setOutgoingRequests((prev) => prev.filter((r) => r.id !== reqId));
        },
        onDmHistory: (peerUserId, messages) => {
          setDmMessages((prev) => ({ ...prev, [peerUserId]: messages }));
        },
        onDmMessage: (msg, peerUserId) => {
          setDmMessages((prev) => {
            const existing = prev[peerUserId] ?? [];
            if (existing.some((m) => m.id === msg.id)) return prev;
            return { ...prev, [peerUserId]: [...existing, msg] };
          });
          const myUid = socialClient.getUserId();
          if (msg.fromUserId !== myUid) {
            const viewingThisChat =
              modalRef.current === 'phone' && openDmPeerRef.current === peerUserId;
            if (viewingThisChat) {
              socialClient.markDmRead(peerUserId);
            } else {
              showToast(`Yeni mesaj: ${msg.text.slice(0, 48)}`);
            }
          }
        },
        onSearchResults: (results) => setSocialSearchResults(results),
        onNotice: (message) => showToast(message),
      }
    );
    socialClient.start();
    socialClientRef.current = socialClient;

    engineRef.current = engine;
    const initTruckId = saveRef.current.activeTruckId;
    engine.setLivery(saveRef.current.truckLiveries[initTruckId] ?? 'solid');
    engine.setAccessories({
      ...DEFAULT_ACCESSORIES,
      ...(saveRef.current.truckAccessories[initTruckId] ?? {}),
    });
    engine.setSuspensionSettings(
      saveRef.current.truckSuspensions?.[initTruckId] ?? { height: 'normal', stiffness: 'balanced' }
    );
    engine.setDriverAppearance(saveRef.current.driverAppearance ?? DEFAULT_DRIVER_APPEARANCE);
    const initSoundSpec = getSoundSystemById(saveRef.current.truckSoundSystems?.[initTruckId]);
    const initSoundSettings = saveRef.current.soundSystemSettings ?? DEFAULT_SOUND_SYSTEM_SETTINGS;
    engine.setSoundSystem(initSoundSpec, initSoundSettings);
    engine.setBassPulseProvider(() => musicRef.current?.getBassEnergy() ?? 0);
    engine.setSpatialAudioCallback((gain01, lpHz) => {
      musicRef.current?.setSpatialAcoustic(gain01, lpHz);
    });
    musicRef.current?.applySoundSystemSettings(initSoundSettings, initSoundSpec);
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.setScreenState('playing');
    }
    const urlRoom = params.get('room');
    if (urlRoom) {
      mpClient.connect(urlRoom, engine.getBroadcastState(driverNameRef.current));
    }

    return () => {
      socialClient.dispose();
      socialClientRef.current = null;
      callManager.dispose();
      callRef.current = null;
      mpClient.disconnect();
      mpClientRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keep friend profile & room presence synced when driver name, paint, city, or convoy room changes
  const activePaintHex = save.truckPaints[save.activeTruckId] ?? '#e2e8f0';
  useEffect(() => {
    socialClientRef.current?.updateProfile({
      name: driverName,
      paintHex: activePaintHex,
      cityName: hud.nearestCityName,
    });
  }, [driverName, activePaintHex, hud.nearestCityName]);

  useEffect(() => {
    socialClientRef.current?.updateRoomCode(
      mpStatus === 'connected' && mpRoom ? mpRoom : null
    );
  }, [mpStatus, mpRoom]);

  useEffect(() => {
    if (modal !== 'phone') {
      openDmPeerRef.current = null;
    }
  }, [modal]);

  // Enter / Space starts from Title screen; Escape closes modals or resumes from Pause cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (modal !== 'none') {
          e.preventDefault();
          closeModal();
          return;
        }
        if (screen === 'paused') {
          e.preventDefault();
          setScreen('playing');
          engineRef.current?.setScreenState('playing');
          return;
        }
      }
      if (
        screen === 'title' &&
        modal === 'none' &&
        (e.code === 'Enter' || e.code === 'Space') &&
        !(e.target instanceof HTMLButtonElement) &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        handleStart();
        return;
      }
      if (e.code === 'KeyM' && !(e.target instanceof HTMLInputElement)) {
        if (modal === 'map') {
          e.preventDefault();
          closeModal();
          return;
        }
        if (modal === 'none' && (screen === 'playing' || screen === 'title' || screen === 'paused')) {
          e.preventDefault();
          openModal('map');
          return;
        }
      }
      if (e.code === 'KeyN' && !(e.target instanceof HTMLInputElement)) {
        if (modal === 'music') {
          e.preventDefault();
          closeModal();
          return;
        }
        if (modal === 'none' && (screen === 'playing' || screen === 'title' || screen === 'paused')) {
          e.preventDefault();
          openModal('music');
          return;
        }
      }
      if (
        e.code === 'KeyT' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        if (modal === 'phone') {
          e.preventDefault();
          closeModal();
          return;
        }
        if (modal === 'none' && (screen === 'playing' || screen === 'title' || screen === 'paused')) {
          e.preventDefault();
          setPhoneTab('yolgram');
          openModal('phone');
          return;
        }
      }
      if (
        e.code === 'KeyJ' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        engineRef.current?.toggleEzanPreview();
        return;
      }
      if (screen === 'playing' && modal === 'none' && (e.code === 'KeyG' || e.code === 'KeyY')) {
        const station = hudRef.current.nearStation;
        if (station) {
          if (e.code === 'KeyG' && station.kind === 'fuel') {
            e.preventDefault();
            handleStationAction();
          } else if (e.code === 'KeyY' && station.kind === 'wash') {
            e.preventDefault();
            handleStationAction();
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, modal]);

  const handleStart = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    setModal('none');
    setScreen('playing');
    engineRef.current?.setScreenState('playing');
  }, []);

  const openModal = useCallback((nextModal: ModalType) => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    setModal(nextModal);
    if (screenRef.current === 'playing') {
      engineRef.current?.setScreenState('paused');
    }
  }, []);

  const closeModal = useCallback(() => {
    setModal('none');
    if (screenRef.current === 'playing') {
      engineRef.current?.setScreenState('playing');
    }
    const eng = engineRef.current;
    if (eng && mpClientRef.current?.getStatus() === 'connected') {
      mpClientRef.current.sendState(eng.getBroadcastState(driverNameRef.current), true);
    }
  }, []);

  const handleFastTravel = (cityId: string) => {
    const city = getCityById(cityId);
    engineRef.current?.teleportToCity(cityId);
    setModal('none');
    setScreen('playing');
    engineRef.current?.setScreenState('playing');
    showToast(`${city.plateCode} · ${city.name} iline geçildi`);
  };

  const applyTruckCustomizations = (truckId: string, sourceSave: SaveData) => {
    engineRef.current?.setLivery(sourceSave.truckLiveries[truckId] ?? 'solid');
    engineRef.current?.setAccessories({
      ...DEFAULT_ACCESSORIES,
      ...(sourceSave.truckAccessories[truckId] ?? {}),
    });
    engineRef.current?.setSuspensionSettings(
      sourceSave.truckSuspensions?.[truckId] ?? { height: 'normal', stiffness: 'balanced' }
    );
    const sndSpec = getSoundSystemById(sourceSave.truckSoundSystems?.[truckId]);
    const sndSettings = sourceSave.soundSystemSettings ?? DEFAULT_SOUND_SYSTEM_SETTINGS;
    engineRef.current?.setSoundSystem(sndSpec, sndSettings);
    musicRef.current?.applySoundSystemSettings(sndSettings, sndSpec);
  };

  const commitSave = useCallback((nextSave: SaveData) => {
    saveRef.current = nextSave;
    setSave(nextSave);
  }, []);

  const handleSelectTruck = (truckId: string) => {
    const cur = saveRef.current;
    const truck = getTruckById(truckId);
    const paint = cur.truckPaints[truckId] ?? truck.defaultColor;
    const tier = cur.truckEngineTiers[truckId] ?? 0;
    commitSave({ ...cur, activeTruckId: truckId });
    engineRef.current?.setActiveTruck(truckId, paint, tier);
    applyTruckCustomizations(truckId, cur);
    showToast(`${truck.brand} ${truck.model} seçildi`);
  };

  const handleBuyTruck = (truckId: string) => {
    const res = purchaseTruck(saveRef.current, truckId);
    if (!res.ok) {
      showToast('Bu tır için yeterli bakiyeniz yok');
      return;
    }
    const truck = getTruckById(truckId);
    commitSave(res.nextSave);
    engineRef.current?.setActiveTruck(truckId, truck.defaultColor, 0);
    applyTruckCustomizations(truckId, res.nextSave);
    showToast(`${truck.brand} ${truck.model} satın alındı!`);
  };

  const handleChangePaint = (truckId: string, hex: string) => {
    const cur = saveRef.current;
    commitSave({
      ...cur,
      truckPaints: { ...cur.truckPaints, [truckId]: hex },
    });
    if (truckId === cur.activeTruckId) {
      engineRef.current?.setPaintColor(hex);
    }
  };

  const handleSelectLivery = (truckId: string, liveryId: LiveryId) => {
    const res = selectOrBuyLivery(saveRef.current, truckId, liveryId);
    if (!res.ok) {
      showToast('Bu kaplama için yeterli bakiyeniz yok');
      return;
    }
    commitSave(res.nextSave);
    if (truckId === res.nextSave.activeTruckId) {
      engineRef.current?.setLivery(liveryId);
    }
    const preset = LIVERY_PRESETS.find((l) => l.id === liveryId);
    showToast(`${preset?.label ?? 'Kaplama'} uygulandı`);
  };

  const handleToggleAccessory = (truckId: string, key: keyof TruckAccessories) => {
    const res = toggleOrBuyAccessory(saveRef.current, truckId, key);
    if (!res.ok) {
      showToast('Bu aksesuar için yeterli bakiyeniz yok');
      return;
    }
    commitSave(res.nextSave);
    if (truckId === res.nextSave.activeTruckId) {
      engineRef.current?.setAccessories({
        ...DEFAULT_ACCESSORIES,
        ...(res.nextSave.truckAccessories[truckId] ?? {}),
      });
    }
    const item = ACCESSORY_ITEMS.find((a) => a.key === key);
    showToast(`${item?.label ?? 'Aksesuar'} ${res.enabled ? 'takıldı' : 'çıkarıldı'}`);
  };

  const handleStationAction = useCallback(() => {
    const station = hudRef.current.nearStation;
    if (!station) return;
    if (station.cost <= 0) {
      showToast(station.kind === 'fuel' ? 'Depo zaten dolu!' : 'Araç zaten tertemiz!');
      return;
    }
    const vip = isVipMoney(saveRef.current.money);
    if (!vip && saveRef.current.money < station.cost) {
      showToast(`Yetersiz bakiye (${formatMoneyTRY(station.cost)} gerekli)`);
      return;
    }
    commitSave({
      ...saveRef.current,
      money: vip ? VIP_UNLIMITED_MONEY : Math.max(0, saveRef.current.money - station.cost),
    });
    if (station.kind === 'fuel') {
      engineRef.current?.completeRefuel();
      showToast(vip ? 'Yakıt dolduruldu (VIP Ücretsiz)' : `Yakıt dolduruldu (-${formatMoneyTRY(station.cost)})`);
    } else {
      engineRef.current?.completeWash();
      showToast(vip ? 'Tır yıkandı ve parlatıldı (VIP Ücretsiz)' : `Tır yıkandı ve parlatıldı (-${formatMoneyTRY(station.cost)})`);
    }
  }, [commitSave, showToast]);

  const handleUpgradeEngine = (truckId: string, targetTier: number) => {
    const res = upgradeTruckEngine(saveRef.current, truckId, targetTier);
    if (!res.ok) return;
    commitSave(res.nextSave);
    const paint = res.nextSave.truckPaints[truckId] ?? getTruckById(truckId).defaultColor;
    engineRef.current?.setActiveTruck(truckId, paint, targetTier);
    applyTruckCustomizations(truckId, res.nextSave);
    showToast('Motor güçlendirmesi tamamlandı!');
  };

  const handleChangeSuspension = useCallback((truckId: string, nextSusp: SuspensionSettings) => {
    const cur = saveRef.current;
    const nextSave: SaveData = {
      ...cur,
      truckSuspensions: { ...(cur.truckSuspensions ?? {}), [truckId]: nextSusp },
    };
    commitSave(nextSave);
    if (truckId === cur.activeTruckId) {
      engineRef.current?.setSuspensionSettings(nextSusp);
    }
  }, [commitSave]);

  const handleSelectSoundSystem = useCallback(
    (truckId: string, systemId: string | null) => {
      const res = buyOrSelectSoundSystem(saveRef.current, truckId, systemId);
      if (!res.ok) {
        showToast('Bu ses sistemi için yeterli bakiyeniz yok');
        return;
      }
      commitSave(res.nextSave);
      const spec = getSoundSystemById(res.installedId);
      const settings = res.nextSave.soundSystemSettings ?? DEFAULT_SOUND_SYSTEM_SETTINGS;
      if (truckId === res.nextSave.activeTruckId) {
        engineRef.current?.setSoundSystem(spec, settings);
        musicRef.current?.applySoundSystemSettings(settings, spec);
        if (spec) {
          musicRef.current?.playBassTest(spec);
        }
      }
      showToast(spec ? `${spec.name} (${spec.rmsWatts}W) takıldı!` : 'Ses sistemi çıkarıldı');
    },
    [commitSave, showToast]
  );

  const handleChangeSoundSettings = useCallback(
    (nextSettings: SoundSystemSettings) => {
      const cur = saveRef.current;
      const nextSave: SaveData = {
        ...cur,
        soundSystemSettings: nextSettings,
      };
      commitSave(nextSave);
      const activeSpec = getSoundSystemById(cur.truckSoundSystems?.[cur.activeTruckId]);
      engineRef.current?.setSoundSystemSettings(nextSettings);
      musicRef.current?.applySoundSystemSettings(nextSettings, activeSpec);
    },
    [commitSave]
  );

  const handleCycleSuspension = useCallback(() => {
    const nextHeight = engineRef.current?.cycleSuspensionHeight();
    if (!nextHeight) return;
    const cur = saveRef.current;
    const activeId = cur.activeTruckId;
    const prevSusp = cur.truckSuspensions?.[activeId] ?? { height: 'normal', stiffness: 'balanced' };
    commitSave({
      ...cur,
      truckSuspensions: {
        ...(cur.truckSuspensions ?? {}),
        [activeId]: { ...prevSusp, height: nextHeight },
      },
    });
  }, [commitSave]);

  const handleWheelSettingsChange = useCallback((nextSettings: WheelSettings) => {
    setSave((prev) => {
      const next = { ...prev, wheelSettings: nextSettings };
      saveRef.current = next;
      return next;
    });
    engineRef.current?.updateWheelSettings(nextSettings);
  }, []);

  const handleShiftUp = useCallback(() => {
    if (saveRef.current.wheelSettings.transmission === 'automatic') {
      handleWheelSettingsChange({ ...saveRef.current.wheelSettings, transmission: 'sequential' });
      showToast('Sıralı vitese geçildi');
    }
    engineRef.current?.shiftUp();
  }, [handleWheelSettingsChange, showToast]);

  const handleShiftDown = useCallback(() => {
    if (saveRef.current.wheelSettings.transmission === 'automatic') {
      handleWheelSettingsChange({ ...saveRef.current.wheelSettings, transmission: 'sequential' });
      showToast('Sıralı vitese geçildi');
    }
    engineRef.current?.shiftDown();
  }, [handleWheelSettingsChange, showToast]);

  const handleToggleTransmission = useCallback(() => {
    const order: WheelSettings['transmission'][] = ['automatic', 'sequential', 'h-shifter'];
    const cur = saveRef.current.wheelSettings.transmission;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    handleWheelSettingsChange({ ...saveRef.current.wheelSettings, transmission: next });
    const labels: Record<WheelSettings['transmission'], string> = {
      automatic: 'Otomatik Vites',
      sequential: 'Sıralı Vites (Shift / Ctrl)',
      'h-shifter': 'H-Vites (1-6 + X Alt/Üst + Z Geri)',
    };
    showToast(`Şanzıman: ${labels[next]}`);
  }, [handleWheelSettingsChange, showToast]);

  const handleToggleRange = useCallback(() => {
    const isHigh = engineRef.current?.toggleRangeHigh() ?? false;
    showToast(isHigh ? 'Üst Vites Grubu (7-12)' : 'Alt Vites Grubu (1-6)');
  }, [showToast]);

  const handleOpenPhone = useCallback((tab: PhoneTab = 'yolgram') => {
    setPhoneTab(callStateRef.current.phase !== 'idle' ? 'calls' : tab);
    openModal('phone');
  }, [openModal]);

  const handleAddYolGramPost = (post: YolGramPost) => {
    setYolGramPosts((prev) => [post, ...prev]);
    // Also add new selfies right at the top of the Reels swipe feed!
    setReels((prev) => [createReelFromPost(post), ...prev]);
  };

  const handleToggleReelLike = (reelId: string) => {
    setReels((prev) =>
      prev.map((r) =>
        r.id === reelId
          ? { ...r, likedByMe: !r.likedByMe, likes: Math.max(0, r.likes + (r.likedByMe ? -1 : 1)) }
          : r
      )
    );
  };

  const handleToggleReelFollow = (reelId: string) => {
    setReels((prev) =>
      prev.map((r) => {
        if (r.id !== reelId) return r;
        const next = !r.followed;
        showToast(next ? `${r.authorHandle} takip edildi` : `${r.authorHandle} takipten çıkıldı`);
        return { ...r, followed: next };
      })
    );
  };

  const handleAddReelComment = (reelId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setReels((prev) =>
      prev.map((r) =>
        r.id === reelId
          ? {
              ...r,
              comments: [
                ...r.comments,
                {
                  id: `rc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  author: driverNameRef.current,
                  text: trimmed,
                  createdAt: Date.now(),
                },
              ],
            }
          : r
      )
    );
  };

  const handleToggleLikePost = (postId: string) => {
    setYolGramPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, likedByMe: !p.likedByMe, likes: Math.max(0, p.likes + (p.likedByMe ? -1 : 1)) }
          : p
      )
    );
  };

  const handleAddCommentPost = (postId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setYolGramPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                {
                  id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  author: driverNameRef.current,
                  text: trimmed,
                  createdAt: Date.now(),
                },
              ],
            }
          : p
      )
    );
  };

  const handleDeletePost = (postId: string) => {
    setYolGramPosts((prev) => prev.filter((p) => p.id !== postId));
    showToast('Paylaşım silindi');
  };

  const handleQuickTimeOfDay = useCallback((timeOfDay: TimeOfDay) => {
    handleWheelSettingsChange({ ...saveRef.current.wheelSettings, timeOfDay });
  }, [handleWheelSettingsChange]);

  const handleQuickWeather = useCallback((weather: WeatherType) => {
    handleWheelSettingsChange({ ...saveRef.current.wheelSettings, weather });
    const names: Record<WeatherType, string> = {
      clear: 'Açık Hava',
      cloudy: 'Bulutlu',
      rain: 'Yağmurlu · Silecek Açıldı',
      storm: 'Fırtına · Dikkatli Sürün',
      fog: 'Sisli · Farları Açık Tutun',
    };
    showToast(`Hava: ${names[weather]}`);
  }, [handleWheelSettingsChange, showToast]);

  const handleCycleWeather = useCallback(() => {
    const order: WeatherType[] = ['clear', 'cloudy', 'rain', 'storm', 'fog'];
    const cur = saveRef.current.wheelSettings.weather ?? 'clear';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    handleQuickWeather(next);
  }, [handleQuickWeather]);

  const handleCapturePhoto = useCallback(() => {
    engineRef.current?.captureScreenshot();
    showToast('Ekran görüntüsü PNG olarak kaydedildi!');
  }, [showToast]);

  const handleTouchChange = useCallback((partial: Partial<TouchInputState>) => {
    engineRef.current?.setTouchInput(partial);
  }, []);

  const handleQuickUpscaleMode = useCallback((upscaleMode: UpscaleMode) => {
    const preset = getUpscalePreset(upscaleMode);
    handleWheelSettingsChange({
      ...saveRef.current.wheelSettings,
      upscaleMode,
      casSharpness: preset.defaultSharpness,
    });
  }, [handleWheelSettingsChange]);

  const startJobLocally = useCallback((job: FreightJob, shareWithConvoy: boolean) => {
    setActiveJob(job);
    setModal('none');
    setScreen('playing');
    engineRef.current?.startJob(job);
    engineRef.current?.setScreenState('playing');
    if (shareWithConvoy && mpClientRef.current?.getStatus() === 'connected') {
      mpClientRef.current.sendConvoyJob(job);
    }
    showToast(`Görev başladı: ${job.cargoName}`);
  }, [showToast]);

  const handleAcceptJob = (job: FreightJob) => {
    startJobLocally(job, true);
  };

  const handleAcceptConvoyJob = useCallback((job: FreightJob) => {
    startJobLocally(job, false);
  }, [startJobLocally]);

  const handleShareActiveJob = useCallback(() => {
    const job = activeJobRef.current;
    if (!job || mpClientRef.current?.getStatus() !== 'connected') return;
    mpClientRef.current.sendConvoyJob(job);
    showToast('Yük konvoy odasıyla paylaşıldı!');
  }, [showToast]);

  const handleCancelJob = () => {
    setActiveJob(null);
    engineRef.current?.cancelJob();
    showToast('Aktif sefer iptal edildi');
  };

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      musicRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleOpenMap = useCallback(() => openModal('map'), [openModal]);
  const handleOpenJobs = useCallback(() => openModal('jobs'), [openModal]);
  const handleOpenGarage = useCallback(() => openModal('garage'), [openModal]);
  const handleOpenMultiplayer = useCallback(() => openModal('multiplayer'), [openModal]);
  const handleOpenSettings = useCallback(() => openModal('settings'), [openModal]);
  const handleOpenMusic = useCallback(() => openModal('music'), [openModal]);
  const handleOpenCharacter = useCallback(() => openModal('character'), [openModal]);
  const handleOpenDefaultPhone = useCallback(() => handleOpenPhone('yolgram'), [handleOpenPhone]);
  const handleToggleTouch = useCallback(() => setTouchEnabled((prev) => !prev), []);
  const handleCycleCamera = useCallback(() => engineRef.current?.cycleCamera(), []);
  const handlePause = useCallback(() => {
    setScreen('paused');
    engineRef.current?.setScreenState('paused');
  }, []);
  const handleToggleWipers = useCallback(() => engineRef.current?.toggleWipers(), []);
  const handleToggleBeacons = useCallback(() => engineRef.current?.toggleBeacons(), []);
  const handleToggleRetarder = useCallback(() => engineRef.current?.toggleRetarder(), []);
  const handleToggleOnFoot = useCallback(() => engineRef.current?.toggleOnFoot(), []);
  const handleHorn = useCallback((active: boolean) => engineRef.current?.setHorn(active), []);
  const handleToggleLights = useCallback(() => engineRef.current?.toggleHeadlights(), []);
  const handleToggleHandbrake = useCallback(() => engineRef.current?.toggleHandbrake(), []);
  const handleToggleTraffic = useCallback(() => {
    const next = saveRef.current.wheelSettings.trafficEnabled === false;
    handleWheelSettingsChange({
      ...saveRef.current.wheelSettings,
      trafficEnabled: next,
    });
    showToast(next ? 'Trafik Sistemi Açıldı' : 'Trafik Sistemi Kapatıldı');
  }, [handleWheelSettingsChange, showToast]);

  const handleToggleBusDoors = useCallback(() => engineRef.current?.toggleBusDoors(), []);
  const handleSendCbRadio = useCallback((text: string) => {
    if (mpClientRef.current?.getStatus() !== 'connected') return;
    mpClientRef.current.sendChat(text, 'radio');
    engineRef.current?.playCbRadioChirp();
  }, []);

  const handleSelectSpotify = (item: SpotifyEmbedItem | null) => {
    setSpotifyItem(item);
    setSpotifyCompact(false);
    if (item) {
      if (musicPlaying) {
        musicRef.current?.pause();
        setMusicPlaying(false);
      }
      musicRef.current?.setSpotifySyncEnabled(spotifySyncEnabled);
      musicRef.current?.setSpotifyState(true, true);
      showToast(`Spotify: ${item.title} (Bass Ritim Senkronlu)`);
    } else {
      musicRef.current?.setSpotifyState(false, false);
    }
  };

  const handleToggleSpotifySync = () => {
    const next = !spotifySyncEnabled;
    setSpotifySyncEnabled(next);
    musicRef.current?.setSpotifySyncEnabled(next);
    if (spotifyItem && next) {
      musicRef.current?.setSpotifyState(true, true);
    }
    showToast(next ? 'Spotify Bass İçe/Dışa Senkronu Açık' : 'Spotify Bass Senkronu Kapalı');
  };

  const handleToggleSpotifyLiveCapture = async () => {
    if (!musicRef.current) return;
    if (spotifyLiveCapture) {
      musicRef.current.stopSpotifyAudioCapture();
      showToast('Canlı Ses Analizi Durduruldu');
      return;
    }
    const ok = await musicRef.current.startSpotifyAudioCapture();
    if (ok) {
      showToast('Canlı Spotify Sesi Yakalandı — Hoparlörler Birebir Senkron!');
    } else {
      showToast('Sekme sesi izni verilmedi, ritim senkronu devrede');
    }
  };

  const handleToggleSpotifyCabinView = () => {
    if (modalRef.current === 'garage') {
      setGarageViewMode((prev) => {
        const next = prev === 'interior' ? 'exterior' : 'interior';
        showToast(next === 'interior' ? 'Garaj: Kabin İçi (Ses Sistemi)' : 'Garaj: Dış Görünüm');
        return next;
      });
      return;
    }
    if (!engineRef.current) return;
    const currentlyInsideSound = spotifyInsideView && hudRef.current.cameraMode === 'cockpit';
    if (!currentlyInsideSound) {
      engineRef.current.setCameraMode('cockpit', Math.PI + 0.22);
      setSpotifyInsideView(true);
      showToast('İçe Girildi: Kabin Ses Sistemi Görünümü');
    } else {
      engineRef.current.setCameraMode('chase', 0);
      setSpotifyInsideView(false);
      showToast('Dışa Çıkıldı: Araç Dışı Görünüm');
    }
  };

  const handleSelectMusicGenre = (genre: Exclude<MusicGenreId, 'custom'>) => {
    if (spotifyItem) {
      setSpotifyItem(null);
      musicRef.current?.setSpotifyState(false, false);
    }
    setMusicGenre(genre);
    setMusicPlaying(true);
    musicRef.current?.playGenre(genre);
    const st = MUSIC_STATIONS.find((s) => s.id === genre);
    if (st) showToast(`Radyo: ${st.name}`);
  };

  const handleToggleMusicPlay = () => {
    const next = musicRef.current?.togglePlay() ?? false;
    if (next && spotifyItem) {
      setSpotifyItem(null);
      musicRef.current?.setSpotifyState(false, false);
    }
    setMusicPlaying(next);
  };

  const handleMusicVolume = (vol: number) => {
    setMusicVolume(vol);
    musicRef.current?.setVolume(vol);
  };

  const handleMusicStep = (dir: -1 | 1) => {
    if (musicGenre === 'custom' && customTracks.length > 0) {
      const nextIdx = (activeCustomIdx + dir + customTracks.length) % customTracks.length;
      setActiveCustomIdx(nextIdx);
      setMusicPlaying(true);
      musicRef.current?.playCustomTrack(nextIdx);
      return;
    }
    const idx = MUSIC_STATIONS.findIndex((s) => s.id === musicGenre);
    const nextIdx = (idx + dir + MUSIC_STATIONS.length) % MUSIC_STATIONS.length;
    handleSelectMusicGenre(MUSIC_STATIONS[nextIdx].id);
  };

  const handleAddMusicFiles = (files: FileList) => {
    const added: CustomTrack[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f.type.startsWith('audio/')) continue;
      added.push({
        id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        name: f.name.replace(/\.[^.]+$/, ''),
        url: URL.createObjectURL(f),
      });
    }
    if (!added.length) return;
    setCustomTracks((prev) => {
      const next = [...prev, ...added];
      musicRef.current?.setCustomTracks(next);
      return next;
    });
    const playIdx = customTracks.length;
    setActiveCustomIdx(playIdx);
    setMusicGenre('custom');
    setMusicPlaying(true);
    // Queue playback after state update via ref
    window.setTimeout(() => musicRef.current?.playCustomTrack(playIdx), 0);
    showToast(`${added.length} şarkı listeye eklendi`);
  };

  const handlePlayCustomTrack = (index: number) => {
    setActiveCustomIdx(index);
    setMusicGenre('custom');
    setMusicPlaying(true);
    musicRef.current?.setCustomTracks(customTracks);
    musicRef.current?.playCustomTrack(index);
  };

  const handleRemoveCustomTrack = (id: string) => {
    setCustomTracks((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target) URL.revokeObjectURL(target.url);
      const next = prev.filter((t) => t.id !== id);
      musicRef.current?.setCustomTracks(next);
      if (next.length === 0 && musicGenre === 'custom') {
        handleSelectMusicGenre('turkish_pop');
      }
      return next;
    });
  };

  const updateStoredDriverName = useCallback((nextName: string) => {
    const cleanName = nextName.trim().slice(0, 20) || 'Şoför';
    setDriverName(cleanName);
    driverNameRef.current = cleanName;
    try {
      localStorage.setItem('yolkaptan_driver_name', cleanName);
    } catch {
      // ignore storage errors
    }
    return cleanName;
  }, []);

  const handleCreateMpRoom = (
    opts: CreateRoomOptions,
    nextName: string,
    teleportCityId?: string
  ) => {
    const cleanName = updateStoredDriverName(nextName);
    setMpError(null);
    engineRef.current?.clearRemotePlayers();
    const eng = engineRef.current;
    if (!eng || !mpClientRef.current) return;
    if (teleportCityId) {
      eng.teleportToCity(teleportCityId);
    }
    mpClientRef.current.createRoom(opts, eng.getBroadcastState(cleanName));
  };

  const handleJoinMpRoom = (opts: JoinRoomOptions, nextName: string) => {
    const cleanName = updateStoredDriverName(nextName);
    setMpError(null);
    engineRef.current?.clearRemotePlayers();
    const eng = engineRef.current;
    if (!eng || !mpClientRef.current) return;
    mpClientRef.current.joinRoom(opts, eng.getBroadcastState(cleanName));
  };

  const handleFetchMpRooms = useCallback(async () => {
    if (!mpClientRef.current) {
      return { rooms: [], totalPlayers: 0, serverOrigin: getShareableAppOrigin() };
    }
    return mpClientRef.current.fetchPublicRooms();
  }, []);

  const handleDisconnectMp = () => {
    mpClientRef.current?.disconnect();
    engineRef.current?.clearRemotePlayers();
    setMpError(null);
    showToast('Konvoy odasından ayrıldınız');
  };

  const handleSendMpChat = (text: string) => {
    mpClientRef.current?.sendChat(text);
  };

  const handleTeleportToPlayer = (player: RemotePlayerState) => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.teleportNearPosition(player.x, player.z, player.heading);
    setModal('none');
    setScreen('playing');
    eng.setScreenState('playing');
    mpClientRef.current?.sendState(eng.getBroadcastState(driverNameRef.current), true);
    showToast(`${player.name} kaptanın yanına geçildi!`);
  };

  const handleCopyRoomCode = (roomCode: string) => {
    navigator.clipboard?.writeText(roomCode).then(
      () => showToast(`Oda kodu kopyalandı: ${roomCode}`),
      () => showToast(`Oda kodu: ${roomCode}`)
    );
  };

  const handleCopyInviteLink = (roomCode: string) => {
    const origin = getShareableAppOrigin();
    const url = `${origin}/?room=${encodeURIComponent(roomCode)}&autostart=1`;
    navigator.clipboard?.writeText(url).then(
      () => showToast('Davet linki panoya kopyalandı!'),
      () => showToast(`Oda kodu: ${roomCode}`)
    );
  };

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#0d1014]">
      {/* Isolated WebGL canvas mount point */}
      <div
        ref={canvasHostRef}
        data-testid="game-canvas"
        className="fixed inset-0 w-full h-[100dvh]"
      />

      {/* Title Screen */}
      {screen === 'title' && modal === 'none' && (
        <TitleOverlay
          money={save.money}
          activeTruckName={activeTruckName}
          completedJobs={save.completedJobs}
          totalDistanceKm={save.totalDistanceKm}
          ownedTruckCount={save.ownedTruckIds.length}
          totalTruckCount={TRUCK_CATALOG.length}
          jobCount={jobs.length}
          onlineCount={remotePlayers.length + (mpStatus === 'connected' ? 1 : 0)}
          mpConnected={mpStatus === 'connected'}
          timeOfDay={save.wheelSettings.timeOfDay}
          weather={save.wheelSettings.weather ?? 'clear'}
          upscaleMode={save.wheelSettings.upscaleMode ?? 'quality'}
          driverName={driverName}
          onOpenCharacter={handleOpenCharacter}
          onStart={handleStart}
          onOpenMap={handleOpenMap}
          onOpenJobs={handleOpenJobs}
          onOpenGarage={handleOpenGarage}
          onOpenMultiplayer={handleOpenMultiplayer}
          onOpenFriends={() => handleOpenPhone('friends')}
          socialBadgeCount={socialBadgeCount}
          onOpenSettings={handleOpenSettings}
          onOpenMusic={handleOpenMusic}
          musicPlaying={musicPlaying}
          onChangeTimeOfDay={handleQuickTimeOfDay}
          onChangeWeather={handleQuickWeather}
          onChangeUpscaleMode={handleQuickUpscaleMode}
          trafficEnabled={save.wheelSettings.trafficEnabled !== false}
          onToggleTraffic={handleToggleTraffic}
        />
      )}

      {/* Active Driving HUD */}
      {screen === 'playing' && modal === 'none' && (
        <>
          <DrivingHud
            hud={hud}
            money={save.money}
            activeTruckName={activeTruckName}
            muted={muted}
            onOpenJobs={handleOpenJobs}
            onOpenGarage={handleOpenGarage}
            onOpenSettings={handleOpenSettings}
            onOpenMultiplayer={handleOpenMultiplayer}
            onOpenMap={handleOpenMap}
            onOpenMusic={handleOpenMusic}
            onOpenPhone={handleOpenDefaultPhone}
            hasIncomingCall={callState.phase === 'ringing'}
            socialBadgeCount={socialBadgeCount}
            musicPlaying={musicPlaying}
            onToggleTouch={handleToggleTouch}
            touchEnabled={touchEnabled}
            onlineCount={remotePlayers.length + (mpStatus === 'connected' ? 1 : 0)}
            mpConnected={mpStatus === 'connected'}
            onCycleCamera={handleCycleCamera}
            onToggleMute={handleToggleMute}
            onPause={handlePause}
            onStationAction={handleStationAction}
            onToggleWipers={handleToggleWipers}
            onToggleBeacons={handleToggleBeacons}
            onToggleRetarder={handleToggleRetarder}
            onCycleWeather={handleCycleWeather}
            onCapturePhoto={handleCapturePhoto}
            onShiftUp={handleShiftUp}
            onShiftDown={handleShiftDown}
            onToggleTransmission={handleToggleTransmission}
            onToggleRange={handleToggleRange}
            onToggleOnFoot={handleToggleOnFoot}
            onOpenCharacter={handleOpenCharacter}
            onHorn={handleHorn}
            onToggleLights={handleToggleLights}
            onToggleHandbrake={handleToggleHandbrake}
            onCycleSuspension={handleCycleSuspension}
            activeDestinationId={activeJob?.destinationCityId}
            remotePlayers={remotePlayers}
            wheelRotationDeg={save.wheelSettings.steeringRotationDeg}
            onBoardPassengers={() => engineRef.current?.boardPassengers()}
            onToggleBusDoors={handleToggleBusDoors}
            convoyJob={mpRoomInfo?.activeConvoyJob ?? null}
            onAcceptConvoyJob={handleAcceptConvoyJob}
            onShareActiveJob={handleShareActiveJob}
            mpChatMessages={mpChatMessages}
            onSendCbRadio={handleSendCbRadio}
            selfMpId={mpSelfId}
            onToggleTraffic={handleToggleTraffic}
          />
          {touchEnabled && (
            <TouchControls
              onChange={handleTouchChange}
              onFoot={hud.onFoot}
            />
          )}
        </>
      )}

      {/* Pause Modal */}
      {screen === 'paused' && modal === 'none' && (
        <PauseModal
          onResume={() => {
            setScreen('playing');
            engineRef.current?.setScreenState('playing');
          }}
          onOpenJobs={() => openModal('jobs')}
          onOpenGarage={() => openModal('garage')}
          onOpenCharacter={() => openModal('character')}
          onOpenMultiplayer={() => openModal('multiplayer')}
          onOpenSettings={() => openModal('settings')}
          onOpenMusic={() => openModal('music')}
          onResetRoad={() => {
            engineRef.current?.resetTruckOnRoad();
            setScreen('playing');
            engineRef.current?.setScreenState('playing');
          }}
          onReturnTitle={() => {
            setScreen('title');
            engineRef.current?.setScreenState('title');
          }}
        />
      )}

      {/* Delivery Summary Modal */}
      {screen === 'delivery' && deliverySummary && (
        <DeliveryModal
          summary={deliverySummary}
          onNextJob={() => {
            setDeliverySummary(null);
            setScreen('playing');
            setModal('jobs');
            engineRef.current?.setScreenState('paused');
          }}
          onFreeDrive={() => {
            setDeliverySummary(null);
            setScreen('playing');
            engineRef.current?.setScreenState('playing');
          }}
        />
      )}

      {/* Dealership & Garage Modal */}
      {modal === 'garage' && (
        <GarageModal
          save={save}
          initialTab={garageInitialTab}
          viewMode={garageViewMode}
          onChangeViewMode={setGarageViewMode}
          bassPulseProvider={() => musicRef.current?.getBassEnergy() ?? 0}
          musicPlaying={musicPlaying}
          onToggleMusicPlay={handleToggleMusicPlay}
          onPlayBassTest={() => {
            const cur = saveRef.current;
            const activeSpec = getSoundSystemById(cur.truckSoundSystems?.[cur.activeTruckId]);
            musicRef.current?.playBassTest(activeSpec);
          }}
          onClose={() => {
            setGarageInitialTab('dealer');
            setGarageViewMode('exterior');
            closeModal();
          }}
          onSelectTruck={handleSelectTruck}
          onBuyTruck={handleBuyTruck}
          onChangePaint={handleChangePaint}
          onSelectLivery={handleSelectLivery}
          onToggleAccessory={handleToggleAccessory}
          onUpgradeEngine={handleUpgradeEngine}
          onChangeSuspension={handleChangeSuspension}
          onSelectSoundSystem={handleSelectSoundSystem}
          onChangeSoundSettings={handleChangeSoundSettings}
          onRepairRefuel={() => {
            engineRef.current?.repairAndRefuel();
            showToast('Bakım ve yakıt ikmali tamamlandı');
          }}
        />
      )}

      {/* Character / Driver Customization Modal */}
      {modal === 'character' && (
        <CharacterModal
          appearance={save.driverAppearance ?? DEFAULT_DRIVER_APPEARANCE}
          driverName={driverName}
          onChangeAppearance={(next: DriverAppearance) => {
            setSave((prev) => ({ ...prev, driverAppearance: next }));
            engineRef.current?.setDriverAppearance(next);
          }}
          onChangeName={(nextName) => {
            setDriverName(nextName);
            try {
              localStorage.setItem('yolkaptan_driver_name', nextName);
            } catch {
              // ignore storage errors
            }
          }}
          onClose={closeModal}
        />
      )}

      {/* Freight Jobs Market Modal */}
      {modal === 'jobs' && (
        <JobsModal
          jobs={jobs}
          activeJobId={activeJob?.id}
          isBus={activeTruck.vehicleType === 'bus'}
          onAcceptJob={handleAcceptJob}
          onCancelJob={handleCancelJob}
          onClose={closeModal}
        />
      )}

      {/* Steering Wheel & Controls Calibration Modal */}
      {modal === 'settings' && (
        <WheelSettingsModal
          settings={save.wheelSettings}
          liveInput={liveInput}
          onChange={handleWheelSettingsChange}
          onTestFfb={() => engineRef.current?.triggerFfbTest()}
          onClose={closeModal}
        />
      )}

      {/* Real-Time Multiplayer Convoy Modal */}
      {modal === 'multiplayer' && (
        <MultiplayerModal
          status={mpStatus}
          room={mpRoom}
          roomInfo={mpRoomInfo}
          selfId={mpSelfId}
          driverName={driverName}
          activeTruckName={activeTruckName}
          currentCityName={hud.nearestCityName}
          players={remotePlayers}
          chatMessages={mpChatMessages}
          mpError={mpError}
          isTitleScreen={screen === 'title'}
          onClearError={() => setMpError(null)}
          onCreateRoom={handleCreateMpRoom}
          onJoinRoom={handleJoinMpRoom}
          onFetchRooms={handleFetchMpRooms}
          onDisconnect={handleDisconnectMp}
          onSendChat={handleSendMpChat}
          onTeleportToPlayer={handleTeleportToPlayer}
          onStartDriving={handleStart}
          onCopyCode={handleCopyRoomCode}
          onCopyLink={handleCopyInviteLink}
          onDriverNameChange={updateStoredDriverName}
          onAddFriendByName={(targetName) => {
            socialClientRef.current?.sendFriendRequestByName(targetName);
          }}
          onClose={closeModal}
        />
      )}

      {/* Interactive Real Turkey Map Modal */}
      {modal === 'map' && (
        <MapModal
          hud={hud}
          activeDestinationId={activeJob?.destinationCityId}
          remotePlayers={remotePlayers}
          onFastTravel={handleFastTravel}
          onClose={closeModal}
        />
      )}

      {/* In-Game Multi-Genre Radio & Spotify Player Modal */}
      {modal === 'music' && (
        <MusicPlayerModal
          isPlaying={musicPlaying}
          activeGenre={musicGenre}
          volume={musicVolume}
          customTracks={customTracks}
          activeCustomIdx={activeCustomIdx}
          spotifyItem={spotifyItem}
          spotifySyncEnabled={spotifySyncEnabled}
          spotifyLiveCapture={spotifyLiveCapture}
          activeSoundSystem={getSoundSystemById(save.truckSoundSystems?.[save.activeTruckId])}
          soundSettings={save.soundSystemSettings ?? DEFAULT_SOUND_SYSTEM_SETTINGS}
          onChangeSoundSettings={handleChangeSoundSettings}
          onPlayBassTest={() => {
            const cur = saveRef.current;
            const activeSpec = getSoundSystemById(cur.truckSoundSystems?.[cur.activeTruckId]);
            musicRef.current?.playBassTest(activeSpec);
          }}
          onToggleSpotifySync={handleToggleSpotifySync}
          onToggleSpotifyLiveCapture={() => {
            void handleToggleSpotifyLiveCapture();
          }}
          onToggleSpotifyCabinView={handleToggleSpotifyCabinView}
          onOpenSoundShop={() => {
            setGarageInitialTab('sound');
            setGarageViewMode('interior');
            openModal('garage');
          }}
          onSelectSpotify={handleSelectSpotify}
          onTogglePlay={handleToggleMusicPlay}
          onSelectGenre={handleSelectMusicGenre}
          onPrev={() => handleMusicStep(-1)}
          onNext={() => handleMusicStep(1)}
          onVolumeChange={handleMusicVolume}
          onAddFiles={handleAddMusicFiles}
          onPlayCustom={handlePlayCustomTrack}
          onRemoveCustom={handleRemoveCustomTrack}
          onClose={closeModal}
        />
      )}

      {/* YolTelefon: Selfie Kamera, YolGram & Real WebRTC Audio/Video Calls */}
      {modal === 'phone' && (
        <YolPhoneModal
          initialTab={phoneTab}
          cityName={hud.nearestCityName}
          truckName={activeTruckName}
          driverName={driverName}
          clockLabel={hud.clockLabel}
          posts={yolGramPosts}
          reels={reels}
          remotePlayers={remotePlayers}
          mpStatus={mpStatus}
          mpRoom={mpRoom}
          callState={callState}
          onClose={closeModal}
          onCaptureGameSelfie={(frontAngle) =>
            engineRef.current?.captureSelfieDataUrl(frontAngle) ?? ''
          }
          onAddPost={handleAddYolGramPost}
          onToggleLike={handleToggleLikePost}
          onAddComment={handleAddCommentPost}
          onDeletePost={handleDeletePost}
          onToggleReelLike={handleToggleReelLike}
          onToggleReelFollow={handleToggleReelFollow}
          onAddReelComment={handleAddReelComment}
          onOpenMultiplayer={() => openModal('multiplayer')}
          onStartCall={(peerId, peerName, video) => {
            void callRef.current?.startCall(peerId, peerName, video);
          }}
          onAcceptCall={(video) => {
            void callRef.current?.acceptIncoming(video);
          }}
          onRejectCall={() => callRef.current?.rejectIncoming()}
          onHangUp={() => callRef.current?.hangUp()}
          onToggleMute={() => callRef.current?.toggleMute()}
          onToggleCamera={() => callRef.current?.toggleCamera()}
          onFlipCamera={() => {
            void callRef.current?.flipCamera();
          }}
          onToast={showToast}
          socialStatus={socialStatus}
          socialSelf={socialSelf}
          friends={socialFriends}
          incomingRequests={incomingRequests}
          outgoingRequests={outgoingRequests}
          socialSearchResults={socialSearchResults}
          dmMessages={dmMessages}
          onSocialSearch={(q) => socialClientRef.current?.searchUsers(q)}
          onSocialSendRequest={(code) => socialClientRef.current?.sendFriendRequest(code)}
          onSocialRespondRequest={(id, accept) =>
            socialClientRef.current?.respondToRequest(id, accept)
          }
          onSocialRemoveFriend={(fid) => socialClientRef.current?.removeFriend(fid)}
          onSocialOpenChat={(peerId) => {
            openDmPeerRef.current = peerId;
            socialClientRef.current?.loadDmHistory(peerId);
          }}
          onSocialSendDm={(peerId, text, roomInviteCode) =>
            socialClientRef.current?.sendDm(peerId, text, roomInviteCode)
          }
          onSocialJoinRoom={(roomCode) => {
            handleJoinMpRoom({ room: roomCode, createIfMissing: false }, driverNameRef.current);
            openModal('multiplayer');
          }}
        />
      )}

      {/* Floating Incoming Call Banner when phone is closed */}
      {callState.phase === 'ringing' && modal !== 'phone' && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[45] flex items-center gap-3 px-4 py-2.5 rounded-2xl border border-emerald-400/60 bg-[#0d1520]/95 shadow-2xl text-slate-100">
          <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
            {callState.isVideo ? (
              <Video className="w-4 h-4 text-emerald-300" />
            ) : (
              <Phone className="w-4 h-4 text-emerald-300" />
            )}
          </div>
          <div className="min-w-0 pr-2">
            <div className="text-xs font-bold text-emerald-300">
              {callState.isVideo ? 'Gelen Görüntülü Arama' : 'Gelen Sesli Arama'}
            </div>
            <div className="text-xs text-slate-200 truncate max-w-[140px]">
              {callState.peerName || 'Konvoy Sürücüsü'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void callRef.current?.acceptIncoming(false);
              handleOpenPhone('calls');
            }}
            className="w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-500 flex items-center justify-center cursor-pointer"
            title="Sesli Yanıtla"
            aria-label="Sesli Yanıtla"
          >
            <Phone className="w-4 h-4 text-white" />
          </button>
          <button
            type="button"
            onClick={() => {
              void callRef.current?.acceptIncoming(true);
              handleOpenPhone('calls');
            }}
            className="w-9 h-9 rounded-full bg-sky-600 hover:bg-sky-500 flex items-center justify-center cursor-pointer"
            title="Görüntülü Yanıtla"
            aria-label="Görüntülü Yanıtla"
          >
            <Video className="w-4 h-4 text-white" />
          </button>
          <button
            type="button"
            onClick={() => callRef.current?.rejectIncoming()}
            className="w-9 h-9 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center cursor-pointer"
            title="Reddet"
            aria-label="Reddet"
          >
            <PhoneOff className="w-4 h-4 text-white" />
          </button>
        </div>
      )}

      {/* Persistent Spotify Embed Player (visible over both Open World and Garage İçe Gir!) */}
      {spotifyItem && (
        <div className="fixed bottom-4 left-4 z-[35] w-[320px] sm:w-[360px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#1ed760]/45 bg-[#0d121a] shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 bg-[#121923] border-b border-white/10">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  spotifySyncEnabled || spotifyLiveCapture ? 'bg-[#1ed760] animate-pulse' : 'bg-slate-500'
                }`}
              />
              <span className="text-[11px] font-semibold text-slate-100 truncate">
                {spotifyItem.title}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggleSpotifyCabinView}
                title="Kabin İçi / Dışa Çık"
                className={`px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer border ${
                  (modal === 'garage' ? garageViewMode === 'interior' : (spotifyInsideView && hud.cameraMode === 'cockpit'))
                    ? 'bg-amber-500/25 border-amber-400/60 text-amber-100'
                    : 'bg-white/8 hover:bg-white/15 border-white/12 text-slate-200'
                }`}
              >
                {(modal === 'garage' ? garageViewMode === 'interior' : (spotifyInsideView && hud.cameraMode === 'cockpit')) ? (
                  <Eye className="w-3 h-3" />
                ) : (
                  <DoorOpen className="w-3 h-3" />
                )}
                <span>
                  {(modal === 'garage' ? garageViewMode === 'interior' : (spotifyInsideView && hud.cameraMode === 'cockpit'))
                    ? 'Dışa Çık'
                    : 'İçe Gir'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleToggleSpotifySync}
                title="Hoparlör Bass İçe/Dışa Senkronu"
                className={`px-1.5 py-1 rounded text-[10px] font-bold flex items-center gap-0.5 cursor-pointer border ${
                  spotifySyncEnabled
                    ? 'bg-[#1db954]/25 border-[#1ed760]/60 text-[#d1fae5]'
                    : 'bg-white/6 border-white/10 text-slate-400'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span>Bass</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleToggleSpotifyLiveCapture();
                }}
                title="Sekmeden Gerçek Spotify Sesini Yakala"
                className={`px-1.5 py-1 rounded text-[10px] font-bold flex items-center gap-0.5 cursor-pointer border ${
                  spotifyLiveCapture
                    ? 'bg-fuchsia-500/28 border-fuchsia-400/65 text-fuchsia-100'
                    : 'bg-white/6 hover:bg-white/14 border-white/10 text-slate-300'
                }`}
              >
                <Radio className="w-3 h-3" />
                <span>{spotifyLiveCapture ? 'Canlı' : 'Yakala'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSpotifyCompact((v) => !v)}
                aria-label={spotifyCompact ? 'Genişlet' : 'Küçült'}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                {spotifyCompact ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => handleSelectSpotify(null)}
                aria-label="Spotify Kapat"
                className="p-1 text-slate-300 hover:text-rose-400 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <iframe
            key={spotifyItem.embedUrl}
            src={spotifyItem.embedUrl}
            width="100%"
            height={spotifyCompact ? 80 : 152}
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            title={spotifyItem.title}
            className="block border-0 bg-[#121212]"
          />
        </div>
      )}

      <OfflineIndicator />

      {/* Subtle transient notification toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-md bg-[#111827] border border-amber-400/50 text-amber-200 text-xs font-medium shadow-lg pointer-events-none whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
}
