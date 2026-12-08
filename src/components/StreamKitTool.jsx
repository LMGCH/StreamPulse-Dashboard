import React, { useState, useEffect, useRef } from 'react';

const THEMES = {
  pulse: {
    name: 'Pulse Dark',
    bg: 'bg-[#0B0E14]',
    card: 'bg-[#141926]/90 border-cyan-500/30',
    accent: 'from-[#00D4FF] to-[#7B42F6]',
    badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    text: 'text-white',
    subtext: 'text-slate-400',
    crt: false,
  },
  cyber: {
    name: 'Cyber RGB',
    bg: 'bg-[#050508]',
    card: 'bg-[#0f0f1a]/95 border-fuchsia-500/50 shadow-[0_0_15px_rgba(217,70,239,0.2)]',
    accent: 'from-fuchsia-500 via-cyan-400 to-violet-600',
    badge: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/50',
    text: 'text-white',
    subtext: 'text-fuchsia-200/70',
    crt: false,
  },
  lofi: {
    name: 'Lo-Fi Sunset',
    bg: 'bg-gradient-to-br from-[#231433] via-[#3b1d4a] to-[#5e2a45]',
    card: 'bg-[#1a0f26]/80 border-amber-400/30',
    accent: 'from-amber-400 to-rose-500',
    badge: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
    text: 'text-amber-50',
    subtext: 'text-amber-200/70',
    crt: false,
  },
  glass: {
    name: 'Glassmorphism',
    bg: 'bg-[#0d111a]',
    card: 'bg-white/10 backdrop-blur-md border-white/20',
    accent: 'from-sky-400 to-indigo-500',
    badge: 'bg-white/15 text-white border-white/30',
    text: 'text-white',
    subtext: 'text-slate-200/80',
    crt: false,
  },
  retro: {
    name: 'Retro CRT',
    bg: 'bg-[#121026]',
    card: 'bg-[#1b1838]/95 border-emerald-400/40 font-mono',
    accent: 'from-emerald-400 to-cyan-400',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
    text: 'text-emerald-50',
    subtext: 'text-emerald-300/70',
    crt: true,
  },
};

const INITIAL_DAYS = [
  { id: 'lun', day: 'LUNES', time: '20:00', activity: 'Charlando + Noticias Gamer', active: true },
  { id: 'mar', day: 'MARTES', time: '20:30', activity: 'Valorant Competitivo', active: true },
  { id: 'mie', day: 'MIÉRCOLES', time: '—', activity: 'Descanso / Edición de Clips', active: false },
  { id: 'jue', day: 'JUEVES', time: '20:00', activity: 'Noche de Terror Indie', active: true },
  { id: 'vie', day: 'VIERNES', time: '21:30', activity: 'Jugando con Seguidores', active: true },
  { id: 'sab', day: 'SÁBADO', time: '18:00', activity: 'Especial Comunidad + Sorteo', active: true },
  { id: 'dom', day: 'DOMINGO', time: '—', activity: 'Recargando Baterías', active: false },
];

const DEFAULT_CHECKLIST = [
  { id: 'priv-1', category: 'Privacidad (Anti-Doxxing)', text: 'Cerrar correo electrónico, WhatsApp Web y documentos con datos personales', done: false },
  { id: 'priv-2', category: 'Privacidad (Anti-Doxxing)', text: 'Activar modo "No Molestar" en Windows/Mac y ocultar alertas de escritorio', done: false },
  { id: 'priv-3', category: 'Privacidad (Anti-Doxxing)', text: 'Comprobar que el navegador no muestra direcciones IP ni marcadores privados', done: false },
  { id: 'tech-1', category: 'Audio y OBS Studio', text: 'Verificar que el micrófono principal está seleccionado y no el de la webcam', done: false },
  { id: 'tech-2', category: 'Audio y OBS Studio', text: 'Comprobar la pista de VOD de Twitch para evitar problemas de copyright (DMCA)', done: false },
  { id: 'tech-3', category: 'Audio y OBS Studio', text: 'Actualizar título del directo, categoría y etiquetas antes de abrir', done: false },
  { id: 'health-1', category: 'Bienestar y Energía', text: 'Tener una botella de agua llena en el escritorio', done: false },
  { id: 'health-2', category: 'Bienestar y Energía', text: 'Calentar la voz 2 minutos y ajustar altura de silla/pantalla', done: false },
];

export default function StreamKitTool() {
  const [activeTab, setActiveTab] = useState('schedule'); // 'schedule' | 'checklist'
  const [channelName, setChannelName] = useState('@TuCanal');
  const [platform, setPlatform] = useState('Twitch');
  const [timezone, setTimezone] = useState('CET (España)');
  const [weekLabel, setWeekLabel] = useState('HORARIO SEMANAL');
  const [themeKey, setThemeKey] = useState('pulse');
  const [aspectRatio, setAspectRatio] = useState('4:5'); // '4:5' | '16:9'
  const [days, setDays] = useState(INITIAL_DAYS);
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [customBgUrl, setCustomBgUrl] = useState(null);
  const [bgOverlayOpacity, setBgOverlayOpacity] = useState(65);
  const [isExporting, setIsExporting] = useState(false);
  // Estados para verificación automática de canal en Twitch
  const [channelUrl, setChannelUrl] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [verifiedStreamer, setVerifiedStreamer] = useState(null);

  // Convierte la URL externa del avatar de Twitch a DataURL local para que html2canvas nunca falle por CORS
  const toLocalDataUrl = async (url) => {
    if (!url) return null;
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      });
    } catch {
      return url; // Respaldo si CORS bloquea fetch directo
    }
  };

  const handleVerifyTwitchChannel = async (e) => {
    e.preventDefault();
    setVerifyError('');
    setVerifiedStreamer(null);

    const rawInput = channelUrl.trim();
    if (!rawInput) return;

    // Permite pegar la URL completa o escribir directamente el nombre del canal (ej. ibai o @ibai)
    let normalizedUrl = rawInput;
    if (!rawInput.startsWith('http://') && !rawInput.startsWith('https://')) {
      const cleanLogin = rawInput.replace(/^@/, '').trim();
      normalizedUrl = `https://www.twitch.tv/${cleanLogin}`;
    }

    let url;
    try {
      url = new URL(normalizedUrl);
    } catch {
      setVerifyError('Introduce una URL válida de Twitch o el nombre del canal.');
      return;
    }

    const match = url.pathname.match(/^\/([a-zA-Z0-9_]{1,25})\/?$/);

    if (
      url.protocol !== 'https:' ||
      !['twitch.tv', 'www.twitch.tv'].includes(url.hostname.toLowerCase()) ||
      url.port ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !match
    ) {
      setVerifyError('Introduce la URL directa de un canal de Twitch (ej. https://www.twitch.tv/tu_canal).');
      return;
    }

    setVerifying(true);

    try {
      const response = await fetch('/api/verify-streamer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          channelUrl: `https://www.twitch.tv/${match[1].toLowerCase()}`,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.found || !result.channel) {
        setVerifyError(
          result.error || 'No se ha podido verificar el canal en Twitch.'
        );
        return;
      }

      const channel = result.channel;

      setVerifiedStreamer({
        login: channel.login,
        displayName: channel.displayName,
        channelUrl: channel.channelUrl,
        profileImageUrl: channel.profileImageUrl || '',
      });

      // Rellena automáticamente el cartel del horario
      if (channel.displayName) {
        setChannelName(channel.displayName);
      }
      setPlatform('Twitch');

      if (channel.profileImageUrl) {
        const safeAvatar = await toLocalDataUrl(channel.profileImageUrl);
        setAvatarUrl(safeAvatar);
      }
    } catch (error) {
      console.error('Error al verificar el canal:', error);
      setVerifyError(
        'No se ha podido conectar con el servidor de verificación. Comprueba que la API esté activa.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const [checklist, setChecklist] = useState(() => {
    try {
      const saved = localStorage.getItem('streampulse_prestream_checklist');
      return saved ? JSON.parse(saved) : DEFAULT_CHECKLIST;
    } catch {
      return DEFAULT_CHECKLIST;
    }
  });
  const [newTaskText, setNewTaskText] = useState('');
  // Estados para Calculadora de Bitrate y Ajustes OBS
  const [obsPlatform, setObsPlatform] = useState('Twitch');
  const [uploadMbps, setUploadMbps] = useState(20);
  const [motionType, setMotionType] = useState('high'); // 'low' | 'medium' | 'high'
  const [encoderType, setEncoderType] = useState('nvenc'); // 'nvenc' | 'amd' | 'x264'
  const [copiedObs, setCopiedObs] = useState(false);
  // ==========================================
  // ESTADOS Y MOTOR: MÁQUINA DE GACHAPON
  // ==========================================
  const DEFAULT_GACHAPON_ITEMS = [
    { id: 1, label: '💧 Beber un vaso de agua', rarity: 'common' },
    { id: 2, label: '🎤 Hablar con acento épico 2 min', rarity: 'common' },
    { id: 3, label: '🎮 Cambiar de arma / personaje', rarity: 'rare' },
    { id: 4, label: '🚫 Sin curarse en la próxima ronda', rarity: 'rare' },
    { id: 5, label: '👑 Elegir el siguiente juego del directo', rarity: 'epic' },
    { id: 6, label: '💎 ¡VIP en el canal durante 1 mes!', rarity: 'legendary' },
  ];

  const RARITY_STYLES = {
    common: {
      name: 'Común',
      weight: 50,
      topColor: '#22D3EE', // Cian
      glow: 'shadow-cyan-500/40',
      badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    },
    rare: {
      name: 'Rara',
      weight: 30,
      topColor: '#A855F7', // Violeta
      glow: 'shadow-purple-500/40',
      badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    },
    epic: {
      name: 'Épica',
      weight: 15,
      topColor: '#F43F5E', // Carmesí / Neón Rosa
      glow: 'shadow-rose-500/50',
      badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    },
    legendary: {
      name: 'Legendaria',
      weight: 5,
      topColor: '#FBBF24', // Dorado
      glow: 'shadow-amber-400/60',
      badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    },
  };

  const [gachaMode, setGachaMode] = useState('prizes'); // 'prizes' | 'participants'
  const [gachaItems, setGachaItems] = useState(() => {
    try {
      const saved = localStorage.getItem('streampulse_gachapon_items');
      return saved ? JSON.parse(saved) : DEFAULT_GACHAPON_ITEMS;
    } catch {
      return DEFAULT_GACHAPON_ITEMS;
    }
  });
  const [newGachaLabel, setNewGachaLabel] = useState('');
  const [newGachaRarity, setNewGachaRarity] = useState('common');
  const [participantsText, setParticipantsText] = useState(
    'AlexGamer99\nLunaStream\nKratos_ES\nNekoChan\nShadowPlayer\nPixelMaster'
  );
  const [removeWinnerAfterSpin, setRemoveWinnerAfterSpin] = useState(true);
  const [gachaSoundEnabled, setGachaSoundEnabled] = useState(true);
  const [obsOverlayMode, setObsOverlayMode] = useState('dark'); // 'dark' | 'chroma'
  const [gachaPhase, setGachaPhase] = useState('idle'); // 'idle' | 'cranking' | 'dropping' | 'opened'
  const [wonCapsule, setWonCapsule] = useState(null);
  const [gachaHistory, setGachaHistory] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem('streampulse_gachapon_items', JSON.stringify(gachaItems));
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [gachaItems]);

  // Sintetizador de efectos mecánicos (Web Audio API - 0 archivos externos)
  const playGachaSound = (type) => {
    if (!gachaSoundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      if (type === 'crank') {
        // 5 clics mecánicos de engranaje al girar la manivela
        [0, 0.14, 0.28, 0.42, 0.56].forEach((offset, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(220 + idx * 25, now + offset);
          osc.frequency.exponentialRampToValueAtTime(90, now + offset + 0.08);
          gain.gain.setValueAtTime(0.18, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.09);
        });
      } else if (type === 'drop') {
        // Golpe hueco de la cápsula al caer por la trampilla
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.22);
        gain.gain.setValueAtTime(0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      } else if (type === 'open') {
        // Fanfarria retro de 3 notas al abrir la bola
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.08);
          gain.gain.setValueAtTime(0.16, now + idx * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.08);
          osc.stop(now + idx * 0.08 + 0.36);
        });
      }
    } catch {
      // Ignorar si el navegador bloquea audio
    }
  };

  const handleAddGachaItem = (e) => {
    e.preventDefault();
    if (!newGachaLabel.trim()) return;
    setGachaItems((prev) => [
      ...prev,
      { id: Date.now(), label: newGachaLabel.trim(), rarity: newGachaRarity },
    ]);
    setNewGachaLabel('');
  };

  const handleSpinGachapon = () => {
    if (gachaPhase === 'cranking' || gachaPhase === 'dropping') return;

    let selected = null;

    if (gachaMode === 'prizes') {
      if (gachaItems.length === 0) return;
      // Selección ponderada por rareza
      const weightedPool = [];
      gachaItems.forEach((item) => {
        const w = RARITY_STYLES[item.rarity]?.weight || 20;
        for (let i = 0; i < w; i += 1) {
          weightedPool.push(item);
        }
      });
      selected = weightedPool[Math.floor(Math.random() * weightedPool.length)];
    } else {
        const list = participantsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean);
        if (list.length === 0) return;

        // Barajado real Fisher-Yates con entropía criptográfica (window.crypto)
        const getSecureRandomInt = (max) => {
          if (window.crypto && window.crypto.getRandomValues) {
            const array = new Uint32Array(1);
            window.crypto.getRandomValues(array);
            return array[0] % max;
          }
          return Math.floor(Math.random() * max);
        };

        const shuffled = [...list];
        for (let i = shuffled.length - 1; i > 0; i -= 1) {
          const j = getSecureRandomInt(i + 1);
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }

        const winnerName = shuffled[0];
        const rarities = ['common', 'rare', 'epic', 'legendary'];
        selected = {
          id: Date.now(),
          label: winnerName,
          rarity: rarities[getSecureRandomInt(rarities.length)],
        };

        if (removeWinnerAfterSpin) {
          const idxToRemove = list.indexOf(winnerName);
          if (idxToRemove > -1) {
            const updated = [...list];
            updated.splice(idxToRemove, 1);
            setParticipantsText(updated.join('\n'));
          }
        }
      }

    setWonCapsule(selected);
    setGachaPhase('cranking');
    playGachaSound('crank');

    // Fase 2: Cae la cápsula por la compuerta
    setTimeout(() => {
      setGachaPhase('dropping');
      playGachaSound('drop');
    }, 850);

    // Fase 3: Se abre la cápsula y muestra el resultado
    setTimeout(() => {
      setGachaPhase('opened');
      playGachaSound('open');
      setGachaHistory((prev) => [selected, ...prev].slice(0, 6));
    }, 1550);
  };

  // ==========================================
  // ESTADOS Y MOTOR: TELEPROMPTER + FONDO VIRTUAL
  // ==========================================
  const [prompterScript, setPrompterScript] = useState(
    '¡Hola a todos y bienvenidos a un nuevo vídeo!\n\nHoy vamos a repasar las novedades más importantes de la semana y cómo configurar vuestro directo para que se vea con la máxima calidad.\n\nSi os resulta útil, recordad dejar vuestro apoyo y suscribiros al canal.\n\n¡Empezamos!'
  );
  const [prompterSpeed, setPrompterSpeed] = useState(2);
  const [prompterFontSize, setPrompterFontSize] = useState(32);
  const [prompterMirror, setPrompterMirror] = useState(false);
  const [prompterCameraLeft, setPrompterCameraLeft] = useState(true);
  const [isScrollingPrompter, setIsScrollingPrompter] = useState(false);

  // Cámara y Fondo Virtual
  const [cameraActive, setCameraActive] = useState(false);
  const [bgMode, setBgMode] = useState('none');
  const [prompterCustomBg, setPrompterCustomBg] = useState(null);
  const [segmenterReady, setSegmenterReady] = useState(false);
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState(null);

  const videoRef = useRef(null);
  const outputCanvasRef = useRef(null);
  const prompterScrollRef = useRef(null);
  const segmenterRef = useRef(null);
  const animFrameRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const customBgImgRef = useRef(null);

  // Cargar imagen de fondo personalizado para el teleprompter
  const handlePrompterBgUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPrompterCustomBg(reader.result);
      const img = new Image();
      img.src = reader.result;
      customBgImgRef.current = img;
      setBgMode('custom');
    };
    reader.readAsDataURL(file);
  };

  // Scroll automático del guion
  useEffect(() => {
    if (!isScrollingPrompter) return undefined;
    const interval = setInterval(() => {
      if (prompterScrollRef.current) {
        prompterScrollRef.current.scrollTop += prompterSpeed * 0.75;
      }
    }, 30);
    return () => clearInterval(interval);
  }, [isScrollingPrompter, prompterSpeed]);

  // Cargar MediaPipe SelfieSegmentation dinámicamente solo si se activa fondo virtual
  const ensureSegmenter = async () => {
    if (segmenterRef.current) {
      setSegmenterReady(true);
      return segmenterRef.current;
    }

    if (!window.SelfieSegmentation) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src =
          'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/selfie_segmentation.js';
        script.crossOrigin = 'anonymous';
        script.onload = resolve;
        script.onerror = reject;
        document.body.appendChild(script);
      });
    }

    const segmenter = new window.SelfieSegmentation({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`,
    });

    segmenter.setOptions({
      modelSelection: 1,
      selfieMode: true,
    });

    segmenterRef.current = segmenter;
    setSegmenterReady(true);
    return segmenter;
  };

  // Encender o apagar cámara
  const togglePrompterCamera = async () => {
    if (cameraActive) {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (videoRef.current && videoRef.current.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
        videoRef.current.srcObject = null;
      }
      setCameraActive(false);
      setIsRecordingVideo(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, facingMode: 'user' },
        audio: true,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      console.error('No se pudo acceder a la cámara:', err);
      alert('No se pudo activar la cámara o el micrófono. Revisa los permisos del navegador.');
    }
  };

  // Bucle de renderizado de vídeo + sustitución de fondo
  useEffect(() => {
    if (!cameraActive) return undefined;
    let cancelled = false;

    const drawBackgroundLayer = (ctx, W, H) => {
      if (bgMode === 'chroma') {
        ctx.fillStyle = '#00B140';
        ctx.fillRect(0, 0, W, H);
      } else if (bgMode === 'pulse') {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, '#0B0E14');
        grad.addColorStop(0.5, '#171C30');
        grad.addColorStop(1, '#261447');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = 'rgba(0, 212, 255, 0.14)';
        ctx.beginPath();
        ctx.arc(W * 0.18, H * 0.25, 220, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(123, 66, 246, 0.18)';
        ctx.beginPath();
        ctx.arc(W * 0.85, H * 0.75, 260, 0, Math.PI * 2);
        ctx.fill();
      } else if (bgMode === 'custom' && customBgImgRef.current) {
        const img = customBgImgRef.current;
        const scale = Math.max(W / img.width, H / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }
    };

    const startRenderLoop = async () => {
      const video = videoRef.current;
      const canvas = outputCanvasRef.current;
      if (!video || !canvas) return;

      const ctx = canvas.getContext('2d');
      let segmenter = null;

      if (bgMode !== 'none') {
        try {
          segmenter = await ensureSegmenter();
          segmenter.onResults((results) => {
            if (cancelled) return;
            const W = canvas.width;
            const H = canvas.height;
            ctx.save();
            ctx.clearRect(0, 0, W, H);

            ctx.drawImage(results.segmentationMask, 0, 0, W, H);
            ctx.globalCompositeOperation = 'source-in';
            ctx.drawImage(results.image, 0, 0, W, H);

            ctx.globalCompositeOperation = 'destination-over';
            if (bgMode === 'blur') {
              ctx.filter = 'blur(16px)';
              ctx.drawImage(results.image, 0, 0, W, H);
              ctx.filter = 'none';
            } else {
              drawBackgroundLayer(ctx, W, H);
            }

            ctx.restore();
          });
        } catch (err) {
          console.error('Error cargando segmentación:', err);
        }
      }

      const processFrame = async () => {
        if (cancelled) return;
        if (video.readyState >= 2) {
          if (bgMode === 'none' || !segmenter) {
            ctx.save();
            ctx.scale(-1, 1);
            ctx.drawImage(video, -canvas.width, 0, canvas.width, canvas.height);
            ctx.restore();
          } else {
            await segmenter.send({ image: video });
          }
        }
        animFrameRef.current = requestAnimationFrame(processFrame);
      };

      processFrame();
    };

    startRenderLoop();

    return () => {
      cancelled = true;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [cameraActive, bgMode]);

  // Grabar el vídeo final (con el fondo ya sustituido y sin el texto del teleprompter encima)
  const handleToggleRecording = () => {
    if (!outputCanvasRef.current || !videoRef.current?.srcObject) return;

    if (isRecordingVideo && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingVideo(false);
      return;
    }

    setRecordedVideoUrl(null);
    recordedChunksRef.current = [];

    const canvasStream = outputCanvasRef.current.captureStream(30);
    const audioTracks = videoRef.current.srcObject.getAudioTracks();
    audioTracks.forEach((track) => canvasStream.addTrack(track));

    const recorder = new MediaRecorder(canvasStream, { mimeType: 'video/webm' });
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
      setRecordedVideoUrl(URL.createObjectURL(blob));
    };
    mediaRecorderRef.current = recorder;
    recorder.start();
    setIsRecordingVideo(true);
  };

  // ==========================================
  // ESTADOS Y MOTOR: SOUNDBOARD SINTETIZADO (0 SERVIDOR)
  // ==========================================
  const [soundboardVolume, setSoundboardVolume] = useState(0.75);
  const [activePadId, setActivePadId] = useState(null);

  const SOUNDBOARD_PADS = [
    { id: 'airhorn', key: '1', icon: '📯', label: 'Bocina Épica', color: 'from-rose-500 to-orange-500' },
    { id: 'badumtss', key: '2', icon: '🥁', label: 'Ba-Dum-Tss', color: 'from-amber-400 to-yellow-600' },
    { id: 'fail', key: '3', icon: '💀', label: 'Misión Fallida', color: 'from-slate-600 to-slate-800' },
    { id: 'victory', key: '4', icon: '🏆', label: 'Victoria / GG', color: 'from-emerald-400 to-teal-600' },
    { id: 'coin', key: '5', icon: '🪙', label: 'Moneda / Sub', color: 'from-yellow-400 to-amber-500' },
    { id: 'alert', key: '6', icon: '🚨', label: 'Alerta / Susto', color: 'from-red-600 to-rose-700' },
    { id: 'levelup', key: '7', icon: '⬆️', label: 'Level Up', color: 'from-cyan-400 to-blue-600' },
    { id: 'laser', key: '8', icon: '🔫', label: 'Láser Sci-Fi', color: 'from-violet-500 to-fuchsia-600' },
    { id: 'sad', key: '9', icon: '🎺', label: 'Trombón Triste', color: 'from-indigo-500 to-blue-800' },
    { id: 'buzz', key: '0', icon: '❌', label: 'Respuesta Mala', color: 'from-pink-600 to-rose-800' },
    { id: 'drumroll', key: 'Q', icon: '🥁', label: 'Redoble Tensión', color: 'from-purple-500 to-indigo-600' },
    { id: 'magic', key: 'W', icon: '✨', label: 'Destello Mágico', color: 'from-teal-400 to-cyan-500' },
  ];

  const triggerSoundboardPad = (padId) => {
    setActivePadId(padId);
    setTimeout(() => setActivePadId(null), 400);

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(soundboardVolume, now);
      master.connect(ctx.destination);

      const createNoiseBuffer = (duration) => {
        const bufferSize = ctx.sampleRate * duration;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i += 1) {
          data[i] = Math.random() * 2 - 1;
        }
        return buffer;
      };

      if (padId === 'airhorn') {
        // Doble toque clásico de bocina DJ (toque corto + toque largo)
        const bursts = [
          { start: 0, dur: 0.25 },
          { start: 0.3, dur: 0.95 },
        ];
        bursts.forEach(({ start, dur }) => {
          [370, 466, 554].forEach((freq) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq * 0.94, now + start);
            osc.frequency.exponentialRampToValueAtTime(freq, now + start + 0.06);
            gain.gain.setValueAtTime(0.22, now + start);
            gain.gain.setValueAtTime(0.2, now + start + dur * 0.7);
            gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
            osc.connect(gain);
            gain.connect(master);
            osc.start(now + start);
            osc.stop(now + start + dur + 0.02);
          });
        });
    } else if (padId === 'badumtss') {
        // Dos golpes definidos de caja/tom ("Ba - Dum") con cuerpo + bordón
        const snareBursts = createNoiseBuffer(0.14);
        [
          { offset: 0, startFreq: 210, endFreq: 85, gainVal: 0.65 },
          { offset: 0.22, startFreq: 175, endFreq: 65, gainVal: 0.75 },
        ].forEach(({ offset, startFreq, endFreq, gainVal }) => {
          // 1. Cuerpo del tambor
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(startFreq, now + offset);
          osc.frequency.exponentialRampToValueAtTime(endFreq, now + offset + 0.14);
          gain.gain.setValueAtTime(gainVal, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
          osc.connect(gain);
          gain.connect(master);
          osc.start(now + offset);
          osc.stop(now + offset + 0.17);

          // 2. Bordón de caja para que corte nítido en cualquier altavoz
          const snareNoise = ctx.createBufferSource();
          snareNoise.buffer = snareBursts;
          const bpFilter = ctx.createBiquadFilter();
          bpFilter.type = 'bandpass';
          bpFilter.frequency.value = 1800;
          bpFilter.Q.value = 0.85;
          const sGain = ctx.createGain();
          sGain.gain.setValueAtTime(gainVal * 0.8, now + offset);
          sGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
          snareNoise.connect(bpFilter);
          bpFilter.connect(sGain);
          sGain.connect(master);
          snareNoise.start(now + offset);
        });

        // 3. Platillo brillante final ("Tssss!") de 1.3s con brillo metálico
        const cymbalStart = 0.44;
        const noise = ctx.createBufferSource();
        noise.buffer = createNoiseBuffer(1.35);

        const hpFilter = ctx.createBiquadFilter();
        hpFilter.type = 'highpass';
        hpFilter.frequency.value = 3200;

        const peakFilter = ctx.createBiquadFilter();
        peakFilter.type = 'peaking';
        peakFilter.frequency.value = 6500;
        peakFilter.gain.value = 8;

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.68, now + cymbalStart);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + cymbalStart + 1.3);

        noise.connect(hpFilter);
        hpFilter.connect(peakFilter);
        peakFilter.connect(nGain);
        nGain.connect(master);
        noise.start(now + cymbalStart);
      } else if (padId === 'fail') {
        [311, 293, 277, 261].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now + idx * 0.28);
          const dur = idx === 3 ? 0.95 : 0.26;
          gain.gain.setValueAtTime(0.22, now + idx * 0.28);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.28 + dur);
          osc.connect(gain);
          gain.connect(master);
          osc.start(now + idx * 0.28);
          osc.stop(now + idx * 0.28 + dur + 0.02);
        });
      } else if (padId === 'victory') {
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.12);
          const dur = idx === 4 ? 0.9 : 0.45;
          gain.gain.setValueAtTime(0.26, now + idx * 0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + dur);
          osc.connect(gain);
          gain.connect(master);
          osc.start(now + idx * 0.12);
          osc.stop(now + idx * 0.12 + dur + 0.02);
        });
      } else if (padId === 'coin') {
        // Doble moneda con cola brillante
        [987.77, 1318.51].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(freq, now + idx * 0.11);
          const dur = idx === 1 ? 0.65 : 0.14;
          gain.gain.setValueAtTime(0.16, now + idx * 0.11);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + dur);
          osc.connect(gain);
          gain.connect(master);
          osc.start(now + idx * 0.11);
          osc.stop(now + idx * 0.11 + dur + 0.02);
        });
      } else if (padId === 'alert') {
        // 4 pulsos de sirena de alerta (1.1s total)
        [0, 0.26, 0.52, 0.78].forEach((offset) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(920, now + offset);
          osc.frequency.linearRampToValueAtTime(600, now + offset + 0.22);
          gain.gain.setValueAtTime(0.24, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
          osc.connect(gain);
          gain.connect(master);
          osc.start(now + offset);
          osc.stop(now + offset + 0.25);
        });
      } else if (padId === 'levelup') {
        [330, 392, 659, 523, 587, 784, 1046.5].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(freq, now + idx * 0.09);
          const dur = idx === 6 ? 0.65 : 0.22;
          gain.gain.setValueAtTime(0.15, now + idx * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + dur);
          osc.connect(gain);
          gain.connect(master);
          osc.start(now + idx * 0.09);
          osc.stop(now + idx * 0.09 + dur + 0.02);
        });
      } else if (padId === 'laser') {
        // Ráfaga triple de láser espacial
        [0, 0.18, 0.36].forEach((offset) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(1350, now + offset);
          osc.frequency.exponentialRampToValueAtTime(110, now + offset + 0.32);
          gain.gain.setValueAtTime(0.22, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.34);
          osc.connect(gain);
          gain.connect(master);
          osc.start(now + offset);
          osc.stop(now + offset + 0.35);
        });
      } else if (padId === 'sad') {
        [293.66, 277.18, 261.63, 246.94].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now + idx * 0.32);
          const dur = idx === 3 ? 1.05 : 0.3;
          if (idx === 3) {
            osc.frequency.linearRampToValueAtTime(205, now + idx * 0.32 + 0.95);
          }
          gain.gain.setValueAtTime(0.21, now + idx * 0.32);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.32 + dur);
          osc.connect(gain);
          gain.connect(master);
          osc.start(now + idx * 0.32);
          osc.stop(now + idx * 0.32 + dur + 0.02);
        });
      } else if (padId === 'buzz') {
        // Zumbador grave prolongado con doble capa
        [110, 116].forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.22, now);
          gain.gain.setValueAtTime(0.2, now + 0.65);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
          osc.connect(gain);
          gain.connect(master);
          osc.start(now);
          osc.stop(now + 0.96);
        });
      } else if (padId === 'drumroll') {
        // Redoble de caja (cuerpo + bordón de ruido) en crescendo + remate final
        const snareNoise = createNoiseBuffer(0.08);
        const totalHits = 20;

        for (let i = 0; i < totalHits; i += 1) {
          const offset = i * 0.065;
          const intensity = 0.28 + (i / totalHits) * 0.42; // Sube de 0.28 a 0.70

          // 1. Cuerpo del tambor
          const osc = ctx.createOscillator();
          const oscGain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(220 + (i % 2) * 25, now + offset);
          osc.frequency.exponentialRampToValueAtTime(95, now + offset + 0.055);
          oscGain.gain.setValueAtTime(intensity * 0.65, now + offset);
          oscGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
          osc.connect(oscGain);
          oscGain.connect(master);
          osc.start(now + offset);
          osc.stop(now + offset + 0.065);

          // 2. Bordón de caja (ruido filtrado para claridad y presencia)
          const noise = ctx.createBufferSource();
          noise.buffer = snareNoise;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 1850;
          filter.Q.value = 0.9;

          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime(intensity, now + offset);
          nGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
          noise.connect(filter);
          filter.connect(nGain);
          nGain.connect(master);
          noise.start(now + offset);
        }

        // Remate final potente (bombo + platillo)
        const endOffset = totalHits * 0.065 + 0.02;
        const crashOsc = ctx.createOscillator();
        const crashGain = ctx.createGain();
        crashOsc.type = 'triangle';
        crashOsc.frequency.setValueAtTime(160, now + endOffset);
        crashOsc.frequency.exponentialRampToValueAtTime(45, now + endOffset + 0.35);
        crashGain.gain.setValueAtTime(0.75, now + endOffset);
        crashGain.gain.exponentialRampToValueAtTime(0.001, now + endOffset + 0.38);
        crashOsc.connect(crashGain);
        crashGain.connect(master);
        crashOsc.start(now + endOffset);
        crashOsc.stop(now + endOffset + 0.4);

        const crashNoise = ctx.createBufferSource();
        crashNoise.buffer = createNoiseBuffer(0.65);
        const crashFilter = ctx.createBiquadFilter();
        crashFilter.type = 'highpass';
        crashFilter.frequency.value = 3800;
        const cnGain = ctx.createGain();
        cnGain.gain.setValueAtTime(0.55, now + endOffset);
        cnGain.gain.exponentialRampToValueAtTime(0.001, now + endOffset + 0.62);
        crashNoise.connect(crashFilter);
        crashFilter.connect(cnGain);
        cnGain.connect(master);
        crashNoise.start(now + endOffset);

      } else if (padId === 'magic') {
        [587, 740, 880, 1174, 1480, 1760, 2093, 2349].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.075);
          gain.gain.setValueAtTime(0.18, now + idx * 0.075);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.55);
          osc.connect(gain);
          gain.connect(master);
          osc.start(now + idx * 0.075);
          osc.stop(now + idx * 0.075 + 0.56);
        });
      }
    } catch {
      // Ignorar si el navegador bloquea audio
    }
  };

  // Atajos de teclado (1-9, 0, Q, W) cuando la pestaña Soundboard está activa
  useEffect(() => {
    if (activeTab !== 'soundboard') return undefined;
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const pressed = e.key.toUpperCase();
      const matched = SOUNDBOARD_PADS.find((p) => p.key === pressed);
      if (matched) {
        triggerSoundboardPad(matched.id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, soundboardVolume]);

  // ==========================================
  // ESTADOS Y MOTOR: PANTALLA DE ESPERA / TEMPORIZADOR OBS
  // ==========================================
  const [waitTitle, setWaitTitle] = useState('¡EMPEZAMOS EN BREVE!');
  const [waitSubtitle, setWaitSubtitle] = useState('Prepara el café, saluda en el chat y ponte cómodo');
  const [waitHandle, setWaitHandle] = useState('@TuCanal');
  const [waitSecondsLeft, setWaitSecondsLeft] = useState(300); // 5 minutos por defecto
  const [waitInitialSeconds, setWaitInitialSeconds] = useState(300);
  const [waitRunning, setWaitRunning] = useState(false);
  const [waitTheme, setWaitTheme] = useState('pulse'); // 'pulse' | 'cyber' | 'minimal' | 'chroma'
  const [waitPlayAlarm, setWaitPlayAlarm] = useState(true);
  const [waitCleanObsMode, setWaitCleanObsMode] = useState(false);

  // Cuenta atrás en tiempo real
  useEffect(() => {
    if (!waitRunning) return undefined;
    const timer = setInterval(() => {
      setWaitSecondsLeft((prev) => {
        if (prev <= 1) {
          setWaitRunning(false);
          if (waitPlayAlarm) {
            triggerSoundboardPad('victory');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [waitRunning, waitPlayAlarm]);

  // Salir del modo limpio OBS con la tecla Escape
  useEffect(() => {
    if (!waitCleanObsMode) return undefined;
    const onEsc = (e) => {
      if (e.key === 'Escape') setWaitCleanObsMode(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [waitCleanObsMode]);

  const formatWaitClock = (totalSecs) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const applyWaitPreset = (minutes) => {
    const secs = minutes * 60;
    setWaitRunning(false);
    setWaitInitialSeconds(secs);
    setWaitSecondsLeft(secs);
  };
  // ==========================================
  // ESTADOS Y MOTOR: RED DE RAIDS INTELIGENTE (100% REAL Y 0 SERVIDOR)
  // ==========================================
  const [raidCategory, setRaidCategory] = useState('Just Chatting');
  const [raidMood, setRaidMood] = useState('friendly'); // 'friendly' | 'hype' | 'pulse'
  const [raidCustomChannel, setRaidCustomChannel] = useState('');
  const [raidCommunityList, setRaidCommunityList] = useState(() => {
    try {
      const saved = localStorage.getItem('streampulse_raid_community_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [raidVerifying, setRaidVerifying] = useState(false);
  const [raidVerifyError, setRaidVerifyError] = useState('');
  const [raidCopiedId, setRaidCopiedId] = useState(null);

  // Guardar lista verificada en el navegador
  useEffect(() => {
    try {
      localStorage.setItem('streampulse_raid_community_v1', JSON.stringify(raidCommunityList));
    } catch {
      // Ignorar errores de cuota
    }
  }, [raidCommunityList]);

  // Verificar que un canal de Twitch existe realmente antes de añadirlo (sin usar tu servidor)
  const handleAddVerifiedRaidChannel = async (e) => {
    e.preventDefault();
    const cleanLogin = raidCustomChannel.trim().toLowerCase().replace(/^@/, '');
    if (!cleanLogin) return;

    if (raidCommunityList.some((c) => c.login === cleanLogin)) {
      setRaidVerifyError('Ese canal ya está en tu radar de raids.');
      return;
    }

    setRaidVerifying(true);
    setRaidVerifyError('');

    try {
      // Verificación pública ligera sin pasar por tu backend
      const res = await fetch(`https://decapi.me/twitch/id/${encodeURIComponent(cleanLogin)}`);
      const text = (await res.text()).trim();

      if (!res.ok || !text || text.toLowerCase().includes('user not found') || !/^\d+$/.test(text)) {
        setRaidVerifyError(`El canal "${cleanLogin}" no existe en Twitch. Revisa cómo está escrito.`);
        setRaidVerifying(false);
        return;
      }

      // Comprobar también si está en directo ahora mismo
      let isLive = false;
      let currentGame = raidCategory;
      try {
        const uptimeRes = await fetch(`https://decapi.me/twitch/uptime/${encodeURIComponent(cleanLogin)}`);
        const uptimeText = (await uptimeRes.text()).toLowerCase();
        isLive = !uptimeText.includes('offline');

        const gameRes = await fetch(`https://decapi.me/twitch/game/${encodeURIComponent(cleanLogin)}`);
        const gameText = (await gameRes.text()).trim();
        if (gameText && !gameText.toLowerCase().includes('user not found')) {
          currentGame = gameText;
        }
      } catch {
        // Si falla el estado en vivo, se guarda igualmente como canal verificado
      }

      const newEntry = {
        id: text,
        login: cleanLogin,
        display_name: cleanLogin,
        category: currentGame || raidCategory,
        isLive,
      };

      setRaidCommunityList((prev) => [newEntry, ...prev]);
      setRaidCustomChannel('');
    } catch {
      setRaidVerifyError('No se pudo verificar el canal en este momento.');
    } finally {
      setRaidVerifying(false);
    }
  };

  const handleRemoveRaidChannel = (login) => {
    setRaidCommunityList((prev) => prev.filter((c) => c.login !== login));
  };

  const getTwitchLowViewerDirectoryUrl = (category) => {
    const slugMap = {
      'Just Chatting': 'just-chatting',
      Valorant: 'valorant',
      Minecraft: 'minecraft',
      Retro: 'retro',
      Fortnite: 'fortnite',
      'League of Legends': 'league-of-legends',
    };
    const slug = slugMap[category];
    if (slug) {
      return `https://www.twitch.tv/directory/category/${slug}?sort=VIEWER_COUNT_ASC`;
    }
    return `https://www.twitch.tv/search?term=${encodeURIComponent(category)}&type=channels`;
  };

  const getRaidEntranceMessage = (targetName) => {
    if (raidMood === 'hype') {
      return `¡Llegamos con energía a apoyar el directo de ${targetName}! Mucho ánimo con la partida 🔥🎮`;
    }
    if (raidMood === 'pulse') {
      return `¡Buenas ${targetName}! Venimos en raid desde la comunidad StreamPulse a dejar buen rollo y apoyar tu directo 🚀💜`;
    }
    return `¡Hola ${targetName}! Venimos de terminar nuestro directo y queríamos pasarnos a saludar y apoyar tu stream 👋✨`;
  };

  const copyRaidText = async (text, badgeId) => {
    try {
      await navigator.clipboard.writeText(text);
      setRaidCopiedId(badgeId);
      setTimeout(() => setRaidCopiedId(null), 2000);
    } catch {
      // Ignorar si falla portapapeles
    }
  };

  const obsRecommendation = (() => {
    // Reservamos ~25% del ancho de banda de subida para el juego online y estabilidad
    const safeKbps = Math.max(800, Math.floor(uploadMbps * 1000 * 0.75));
    const platformCaps = {
      Twitch: 6000, // Límite estándar práctico en Twitch (8000 en partners/enhanced)
      Kick: 8000,
      'YouTube Live': 15000,
      'TikTok Live': 6000,
    };

    const maxCap = platformCaps[obsPlatform] || 6000;
    const usableBitrate = Math.min(safeKbps, maxCap);

    // Factor de exigencia según movimiento en pantalla
    const motionFactor = motionType === 'high' ? 1 : motionType === 'medium' ? 0.85 : 0.7;

    let resolution = '1920x1080 (1080p)';
    let fps = 60;
    let videoBitrate = 6000;
    let audioBitrate = 160;
    let status = 'optimal';
    let humorNote = '';

    if (uploadMbps < 3) {
      resolution = '854x480 (480p)';
      fps = 30;
      videoBitrate = Math.min(usableBitrate, 1500);
      audioBitrate = 128;
      status = 'critical';
      humorNote =
        'Con esa velocidad de subida te recomendamos emitir por paloma mensajera o centrarte en Just Chatting a 480p.';
    } else if (uploadMbps < 6) {
      resolution = '1280x720 (720p)';
      fps = 30;
      videoBitrate = Math.min(usableBitrate, 3000);
      audioBitrate = 128;
      status = 'warning';
      humorNote =
        'Vas justo de megas: cierra descargas, avisa en casa de que nadie vea Netflix en 4K y estarás listo.';
    } else if (uploadMbps < 10) {
      resolution = '1280x720 (720p)';
      fps = 60;
      videoBitrate = Math.min(usableBitrate, Math.round(4500 * motionFactor));
      audioBitrate = 160;
      status = 'good';
      humorNote =
        'Punto dulce para empezar: 720p a 60fps fluidos se ve mucho mejor que un 1080p pixelado.';
    } else if (obsPlatform === 'YouTube Live' && uploadMbps >= 18) {
      resolution = '2560x1440 (2K) o 1080p';
      fps = 60;
      videoBitrate = Math.min(usableBitrate, Math.round(12000 * motionFactor));
      audioBitrate = 192;
      status = 'optimal';
      humorNote =
        'YouTube activa su mejor códec (VP9) a partir de 1440p, evitando que tu vídeo se vea borroso.';
    } else {
      resolution = '1920x1080 (1080p)';
      fps = 60;
      videoBitrate = Math.min(usableBitrate, Math.round(maxCap * motionFactor));
      audioBitrate = 160;
      status = 'optimal';
      humorNote =
        'Conexión de sobra: calidad nítida incluso en escenas rápidas con explosiones o confeti.';
    }

    const encoderPreset =
      encoderType === 'nvenc'
        ? 'NVIDIA NVENC H.264 · Preset P5 (Calidad) · Multipass: Dos pasadas'
        : encoderType === 'amd'
        ? 'AMD HW H.264 · Calidad · Pre-análisis activado'
        : 'x264 (CPU) · Uso de CPU: veryfast / faster · Perfil: high';

    return {
      resolution,
      fps,
      videoBitrate,
      audioBitrate,
      keyframe: 2,
      rateControl: 'CBR (Tasa de bits constante)',
      bFrames: motionType === 'low' ? 2 : 2,
      encoderPreset,
      status,
      humorNote,
    };
  })();

  const handleCopyObsConfig = async () => {
    const summary = [
      `⚙️ Configuración OBS recomendada por StreamPulse (${obsPlatform})`,
      `• Resolución base/salida: ${obsRecommendation.resolution} a ${obsRecommendation.fps} FPS`,
      `• Control de frecuencia: ${obsRecommendation.rateControl}`,
      `• Bitrate de vídeo: ${obsRecommendation.videoBitrate} Kbps`,
      `• Bitrate de audio: ${obsRecommendation.audioBitrate} Kbps (48 kHz)`,
      `• Intervalo de keyframes: ${obsRecommendation.keyframe} s`,
      `• Codificador: ${obsRecommendation.encoderPreset}`,
      `Generado gratis en: https://streampulsedashboard.vercel.app/`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedObs(true);
      setTimeout(() => setCopiedObs(false), 2500);
    } catch {
      // Ignorar si el navegador bloquea portapapeles
    }
  };

  const posterRef = useRef(null);
  const theme = THEMES[themeKey];

  useEffect(() => {
    try {
      localStorage.setItem('streampulse_prestream_checklist', JSON.stringify(checklist));
    } catch {
      // Ignorar errores de almacenamiento si está bloqueado
    }
  }, [checklist]);

  const handleImageUpload = (e, setter) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setter(reader.result);
    reader.readAsDataURL(file);
  };

  const updateDay = (index, field, value) => {
    setDays((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleDownloadPng = async () => {
    setIsExporting(true);
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const isWide = aspectRatio === '16:9';
      const W = isWide ? 1920 : 1080;
      const H = isWide ? 1080 : 1350;

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      // Paletas exactas por tema
      const PALETTES = {
        pulse: {
          bg1: '#0B0E14',
          bg2: '#111726',
          cardBg: 'rgba(20, 25, 38, 0.92)',
          cardBorder: 'rgba(0, 212, 255, 0.35)',
          accent1: '#00D4FF',
          accent2: '#7B42F6',
          badgeBg: 'rgba(0, 212, 255, 0.16)',
          badgeText: '#67E8F9',
          text: '#FFFFFF',
          subtext: '#94A3B8',
          dayColor: '#22D3EE',
          pillBg: 'rgba(255, 255, 255, 0.12)',
        },
        cyber: {
          bg1: '#050508',
          bg2: '#12081F',
          cardBg: 'rgba(15, 15, 26, 0.95)',
          cardBorder: 'rgba(217, 70, 239, 0.55)',
          accent1: '#E879F9',
          accent2: '#22D3EE',
          badgeBg: 'rgba(217, 70, 239, 0.2)',
          badgeText: '#F0ABFC',
          text: '#FFFFFF',
          subtext: '#E9D5FF',
          dayColor: '#E879F9',
          pillBg: 'rgba(217, 70, 239, 0.22)',
        },
        lofi: {
          bg1: '#231433',
          bg2: '#5E2A45',
          cardBg: 'rgba(26, 15, 38, 0.85)',
          cardBorder: 'rgba(251, 191, 36, 0.35)',
          accent1: '#FBBF24',
          accent2: '#F43F5E',
          badgeBg: 'rgba(245, 158, 11, 0.2)',
          badgeText: '#FDE68A',
          text: '#FFFBEB',
          subtext: '#FDE68A',
          dayColor: '#FBBF24',
          pillBg: 'rgba(251, 191, 36, 0.18)',
        },
        glass: {
          bg1: '#0D111A',
          bg2: '#1E293B',
          cardBg: 'rgba(255, 255, 255, 0.10)',
          cardBorder: 'rgba(255, 255, 255, 0.25)',
          accent1: '#38BDF8',
          accent2: '#6366F1',
          badgeBg: 'rgba(255, 255, 255, 0.16)',
          badgeText: '#FFFFFF',
          text: '#FFFFFF',
          subtext: '#CBD5E1',
          dayColor: '#38BDF8',
          pillBg: 'rgba(255, 255, 255, 0.16)',
        },
        retro: {
          bg1: '#121026',
          bg2: '#1D193D',
          cardBg: 'rgba(27, 24, 56, 0.95)',
          cardBorder: 'rgba(52, 211, 153, 0.45)',
          accent1: '#34D399',
          accent2: '#22D3EE',
          badgeBg: 'rgba(16, 185, 129, 0.2)',
          badgeText: '#6EE7B7',
          text: '#ECFDF5',
          subtext: '#A7F3D0',
          dayColor: '#34D399',
          pillBg: 'rgba(52, 211, 153, 0.18)',
        },
      };

      const p = PALETTES[themeKey] || PALETTES.pulse;
      const fontFamily =
        themeKey === 'retro'
          ? 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
          : 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

      // Helper para rectángulos redondeados
      const roundRect = (x, y, w, h, r) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      };

      // Helper para recortar texto si es muy largo sin salirse jamás de su caja
      const fitText = (text, maxWidth) => {
        if (ctx.measureText(text).width <= maxWidth) return text;
        let trimmed = text;
        while (trimmed.length > 0 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
          trimmed = trimmed.slice(0, -1);
        }
        return `${trimmed}…`;
      };

      // 1. Fondo base
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, p.bg1);
      bgGrad.addColorStop(1, p.bg2);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Imagen de fondo personalizada (si existe)
      if (customBgUrl) {
        await new Promise((resolve) => {
          const bgImg = new Image();
          bgImg.crossOrigin = 'anonymous';
          bgImg.onload = () => {
            const scale = Math.max(W / bgImg.width, H / bgImg.height);
            const dw = bgImg.width * scale;
            const dh = bgImg.height * scale;
            ctx.drawImage(bgImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
            ctx.fillStyle = `rgba(11, 14, 20, ${bgOverlayOpacity / 100})`;
            ctx.fillRect(0, 0, W, H);
            resolve();
          };
          bgImg.onerror = resolve;
          bgImg.src = customBgUrl;
        });
      }

      // Efecto CRT para Retro
      if (themeKey === 'retro') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        for (let y = 0; y < H; y += 8) {
          ctx.fillRect(0, y, W, 3);
        }
      }

      const padX = isWide ? 80 : 64;
      const padY = isWide ? 60 : 64;

      // 2. Cabecera (Avatar + Etiqueta + Título + Canal)
      const avatarSize = isWide ? 116 : 124;
      const avatarX = padX;
      const avatarY = padY;

      let avatarDrawn = false;
      if (avatarUrl) {
        await new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            ctx.save();
            ctx.beginPath();
            ctx.arc(
              avatarX + avatarSize / 2,
              avatarY + avatarSize / 2,
              avatarSize / 2,
              0,
              Math.PI * 2
            );
            ctx.clip();
            ctx.drawImage(img, avatarX, avatarY, avatarSize, avatarSize);
            ctx.restore();

            ctx.strokeStyle = p.accent1;
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(
              avatarX + avatarSize / 2,
              avatarY + avatarSize / 2,
              avatarSize / 2,
              0,
              Math.PI * 2
            );
            ctx.stroke();
            avatarDrawn = true;
            resolve();
          };
          img.onerror = resolve;
          img.src = avatarUrl;
        });
      }

      if (!avatarDrawn) {
        const avGrad = ctx.createLinearGradient(
          avatarX,
          avatarY,
          avatarX + avatarSize,
          avatarY + avatarSize
        );
        avGrad.addColorStop(0, p.accent1);
        avGrad.addColorStop(1, p.accent2);
        ctx.fillStyle = avGrad;
        ctx.beginPath();
        ctx.arc(
          avatarX + avatarSize / 2,
          avatarY + avatarSize / 2,
          avatarSize / 2,
          0,
          Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 ${Math.round(avatarSize * 0.36)}px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const initials = channelName.replace('@', '').slice(0, 2).toUpperCase() || 'SP';
        ctx.fillText(initials, avatarX + avatarSize / 2, avatarY + avatarSize / 2 + 2);
      }

      // Textos de cabecera
      const textStartX = avatarX + avatarSize + 30;
      const maxHeaderW = W - textStartX - padX;

      // Pastilla Plataforma · Zona horaria
      const badgeLabel = `${platform.toUpperCase()} · ${timezone.toUpperCase()}`;
      ctx.font = `800 20px ${fontFamily}`;
      const badgeTextW = ctx.measureText(badgeLabel).width;
      const badgeW = Math.min(badgeTextW + 32, maxHeaderW);
      const badgeH = 36;

      roundRect(textStartX, avatarY, badgeW, badgeH, 10);
      ctx.fillStyle = p.badgeBg;
      ctx.fill();
      ctx.strokeStyle = p.cardBorder;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = p.badgeText;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(fitText(badgeLabel, badgeW - 24), textStartX + 16, avatarY + badgeH / 2 + 1);

      // Título Principal (HORARIO SEMANAL)
      ctx.fillStyle = p.text;
      ctx.font = `900 ${isWide ? 48 : 52}px ${fontFamily}`;
      ctx.textBaseline = 'top';
      ctx.fillText(fitText(weekLabel, maxHeaderW), textStartX, avatarY + 46);

      // Subtítulo (@Canal)
      ctx.fillStyle = p.subtext;
      ctx.font = `700 26px ${fontFamily}`;
      ctx.fillText(fitText(channelName, maxHeaderW), textStartX, avatarY + (isWide ? 102 : 106));

      // Línea separadora cabecera
      const headerBottomY = avatarY + avatarSize + 32;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padX, headerBottomY);
      ctx.lineTo(W - padX, headerBottomY);
      ctx.stroke();

      // 3. Tarjetas de los días de la semana
      const footerH = 74;
      const listTopY = headerBottomY + 28;
      const listBottomY = H - padY - footerH;
      const availableH = listBottomY - listTopY;

      const cols = isWide ? 2 : 1;
      const rows = isWide ? 4 : 7;
      const gapX = 28;
      const gapY = isWide ? 22 : 20;

      const cardW = (W - padX * 2 - gapX * (cols - 1)) / cols;
      const cardH = (availableH - gapY * (rows - 1)) / rows;

      days.forEach((item, idx) => {
        const col = isWide ? idx % 2 : 0;
        const row = isWide ? Math.floor(idx / 2) : idx;

        const cx = padX + col * (cardW + gapX);
        const cy = listTopY + row * (cardH + gapY);

        ctx.save();
        if (!item.active) ctx.globalAlpha = 0.52;

        roundRect(cx, cy, cardW, cardH, 20);
        ctx.fillStyle = p.cardBg;
        ctx.fill();
        ctx.strokeStyle = p.cardBorder;
        ctx.lineWidth = 2;
        ctx.stroke();

        const centerY = cy + cardH / 2 + 1;

        // Día
        ctx.fillStyle = item.active ? p.dayColor : p.subtext;
        ctx.font = `800 24px ${fontFamily}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.day, cx + 28, centerY);

        // Pastilla de hora (derecha)
        const timeText = item.active ? item.time : 'DESCANSO';
        ctx.font = `800 22px ${fontFamily}`;
        const timeW = ctx.measureText(timeText).width + 32;
        const timeH = 44;
        const timeX = cx + cardW - timeW - 24;
        const timeY = cy + (cardH - timeH) / 2;

        if (item.active) {
          roundRect(timeX, timeY, timeW, timeH, 12);
          ctx.fillStyle = p.pillBg;
          ctx.fill();
        }

        ctx.fillStyle = item.active ? p.text : p.subtext;
        ctx.textAlign = 'center';
        ctx.fillText(timeText, timeX + timeW / 2, centerY);

        // Actividad / Juego (centro, recortado limpiamente para no tocar la hora)
        const actX = cx + 210;
        const maxActW = Math.max(80, timeX - actX - 20);
        const actText = item.active ? item.activity : `OFF · ${item.activity}`;

        ctx.fillStyle = p.text;
        ctx.font = `600 24px ${fontFamily}`;
        ctx.textAlign = 'left';
        ctx.fillText(fitText(actText, maxActW), actX, centerY);

        ctx.restore();
      });

      // 4. Pie promocional StreamPulse
      const footerTopY = H - padY - footerH + 14;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padX, footerTopY);
      ctx.lineTo(W - padX, footerTopY);
      ctx.stroke();

      const footerCenterY = footerTopY + 38;

      // Vector del pulso StreamPulse
      const pulseGrad = ctx.createLinearGradient(padX, footerCenterY, padX + 46, footerCenterY);
      pulseGrad.addColorStop(0, '#00D4FF');
      pulseGrad.addColorStop(1, '#7B42F6');

      ctx.strokeStyle = pulseGrad;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(padX, footerCenterY + 2);
      ctx.lineTo(padX + 10, footerCenterY + 2);
      ctx.lineTo(padX + 16, footerCenterY - 14);
      ctx.lineTo(padX + 24, footerCenterY + 14);
      ctx.lineTo(padX + 31, footerCenterY - 4);
      ctx.lineTo(padX + 36, footerCenterY + 2);
      ctx.lineTo(padX + 46, footerCenterY + 2);
      ctx.stroke();

      // Marca StreamPulse
      ctx.font = `800 24px ${fontFamily}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('Stream', padX + 58, footerCenterY);
      const streamW = ctx.measureText('Stream').width;
      ctx.fillStyle = '#22D3EE';
      ctx.fillText('Pulse', padX + 58 + streamW, footerCenterY);

      if (isWide) {
        const pulseW = ctx.measureText('Pulse').width;
        ctx.fillStyle = '#94A3B8';
        ctx.font = `500 20px ${fontFamily}`;
        ctx.fillText(' · Discover · Follow · Play', padX + 64 + streamW + pulseW, footerCenterY);
      }

      // Cápsula URL a la derecha
      const urlText = 'streampulsedashboard.vercel.app';
      ctx.font = `700 20px ${fontFamily}`;
      const urlW = ctx.measureText(urlText).width + 32;
      const urlH = 40;
      const urlX = W - padX - urlW;
      const urlY = footerCenterY - urlH / 2;

      roundRect(urlX, urlY, urlW, urlH, 10);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#67E8F9';
      ctx.textAlign = 'center';
      ctx.fillText(urlText, urlX + urlW / 2, footerCenterY);

      // Descarga final
      const link = document.createElement('a');
      const cleanName = channelName.replace(/[^a-zA-Z0-9_-]/g, '') || 'streamer';
      link.download = `horario-${cleanName}-streampulse.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (error) {
      console.error('Error al exportar PNG:', error);
    } finally {
      setIsExporting(false);
    }
  };

  const toggleTask = (id) => {
    setChecklist((prev) =>
      prev.map((task) => (task.id === id ? { ...task, done: !task.done } : task))
    );
  };

  const resetChecklist = () => {
    setChecklist((prev) => prev.map((task) => ({ ...task, done: false })));
  };

  const addCustomTask = (e) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    setChecklist((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        category: 'Personalizado',
        text: newTaskText.trim(),
        done: false,
      },
    ]);
    setNewTaskText('');
  };

  // ==========================================
  // 9. PROBADOR DE MICRÓFONO Y VU METER (WEB AUDIO API)
  // ==========================================
  const [micActive, setMicActive] = useState(false);
  const [micDb, setMicDb] = useState(-60);
  const [micPeakDb, setMicPeakDb] = useState(-60);
  const [micRecording5s, setMicRecording5s] = useState(false);
  const [micTestAudioUrl, setMicTestAudioUrl] = useState(null);
  const [micDiagnosis, setMicDiagnosis] = useState('');
  const [micError, setMicError] = useState('');

  const micStreamRef = useRef(null);
  const micAudioCtxRef = useRef(null);
  const micAnimRef = useRef(null);
  const micSamplesRef = useRef([]);

  const stopMicTester = () => {
    if (micAnimRef.current) cancelAnimationFrame(micAnimRef.current);
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micAudioCtxRef.current) {
      micAudioCtxRef.current.close().catch(() => {});
      micAudioCtxRef.current = null;
    }
    setMicActive(false);
    setMicRecording5s(false);
  };

  useEffect(() => {
    if (activeTab !== 'mictest' && micActive) {
      stopMicTester();
    }
  }, [activeTab, micActive]);

  const startMicTester = async () => {
    setMicError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      micStreamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      micAudioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      const dataArray = new Float32Array(analyser.fftSize);
      setMicPeakDb(-60);
      setMicActive(true);

      const updateMeter = () => {
        analyser.getFloatTimeDomainData(dataArray);
        let sumSquares = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          sumSquares += dataArray[i] * dataArray[i];
        }
        const rms = Math.sqrt(sumSquares / dataArray.length);
        const db = rms > 0.00001 ? Math.max(-60, Math.round(20 * Math.log10(rms))) : -60;

        setMicDb(db);
        setMicPeakDb((prev) => Math.max(prev, db));
        if (micSamplesRef.current) {
          micSamplesRef.current.push(db);
        }

        micAnimRef.current = requestAnimationFrame(updateMeter);
      };

      updateMeter();
    } catch {
      setMicError('No se pudo acceder al micrófono. Revisa los permisos del navegador.');
    }
  };

  const runMic5SecTest = () => {
    if (!micStreamRef.current || micRecording5s) return;
    setMicTestAudioUrl(null);
    setMicDiagnosis('');
    micSamplesRef.current = [];

    const chunks = [];
    const recorder = new MediaRecorder(micStreamRef.current);
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'audio/webm' });
      setMicTestAudioUrl(URL.createObjectURL(blob));
      setMicRecording5s(false);

      const samples = micSamplesRef.current;
      if (samples.length > 0) {
        const sorted = [...samples].sort((a, b) => a - b);
        const floor = sorted[Math.floor(sorted.length * 0.15)] ?? -60;
        const peak = sorted[sorted.length - 1] ?? -60;

        if (peak >= -2) {
          setMicDiagnosis(
            `⚠️ Saturación detectada (pico de ${peak} dB): baja la ganancia en Windows/OBS o aléjate 10 cm del micro para evitar distorsión.`
          );
        } else if (peak < -22) {
          setMicDiagnosis(
            `🔉 Volumen demasiado bajo (pico de ${peak} dB): sube la ganancia del micrófono o añade +6 dB en los filtros de OBS.`
          );
        } else if (floor > -42) {
          setMicDiagnosis(
            `🌬️ Buen volumen de voz (${peak} dB), pero hay ruido de fondo constante (${floor} dB): activa el filtro "Supresión de ruido (RNNoise)" en OBS.`
          );
        } else {
          setMicDiagnosis(
            `✅ ¡Sonido de estudio! Pico óptimo en ${peak} dB y fondo silencioso (${floor} dB). Listo para emitir.`
          );
        }
      }
    };

    recorder.start();
    setMicRecording5s(true);
    setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    }, 5000);
  };
  // ==========================================
  // 10. GENERADOR DE MARCOS DE WEBCAM EN PNG TRANSPARENTE
  // ==========================================
  const [frameRatio, setFrameRatio] = useState('16:9'); // '16:9' | '4:3' | '1:1'
  const [frameStyle, setFrameStyle] = useState('neon'); // 'neon' | 'tech' | 'minimal' | 'gradient'
  const [frameColor1, setFrameColor1] = useState('#00D4FF');
  const [frameColor2, setFrameColor2] = useState('#7B42F6');
  const [frameLabel, setFrameLabel] = useState('@TuCanal - StreamPulse');
  const frameCanvasRef = useRef(null);

  useEffect(() => {
    if (activeTab !== 'camframe' || !frameCanvasRef.current) return;
    const canvas = frameCanvasRef.current;
    const ctx = canvas.getContext('2d');

    const dims =
      frameRatio === '16:9'
        ? { w: 1280, h: 720 }
        : frameRatio === '4:3'
        ? { w: 1024, h: 768 }
        : { w: 800, h: 800 };

    canvas.width = dims.w;
    canvas.height = dims.h;
    ctx.clearRect(0, 0, dims.w, dims.h);

    const pad = 28;
    const x = pad;
    const y = pad;
    const w = dims.w - pad * 2;
    const h = dims.h - pad * 2;

    const grad = ctx.createLinearGradient(0, 0, dims.w, dims.h);
    grad.addColorStop(0, frameColor1);
    grad.addColorStop(1, frameColor2);

    ctx.save();
    if (frameStyle === 'neon') {
      ctx.shadowColor = frameColor1;
      ctx.shadowBlur = 22;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 24);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x + 8, y + 8, w - 16, h - 16, 18);
      ctx.stroke();
    } else if (frameStyle === 'tech') {
      const len = 95;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 14;
      ctx.lineCap = 'square';
      ctx.beginPath();
      ctx.moveTo(x, y + len);
      ctx.lineTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.moveTo(x + w - len, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + len);
      ctx.moveTo(x, y + h - len);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + len, y + h);
      ctx.moveTo(x + w - len, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y + h - len);
      ctx.stroke();
    } else if (frameStyle === 'minimal') {
      ctx.strokeStyle = frameColor1;
      ctx.lineWidth = 6;
      ctx.strokeRect(x, y, w, h);
    } else {
      ctx.strokeStyle = grad;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 32);
      ctx.stroke();
    }
    ctx.restore();

    if (frameLabel.trim()) {
      ctx.font = 'bold 26px Inter, system-ui, sans-serif';
      const textWidth = ctx.measureText(frameLabel.trim()).width;
      const badgeW = textWidth + 56;
      const badgeH = 46;
      const bx = (dims.w - badgeW) / 2;
      const by = dims.h - pad - badgeH / 2;

      ctx.fillStyle = '#0B0E14';
      ctx.beginPath();
      ctx.roundRect(bx, by, badgeW, badgeH, 14);
      ctx.fill();

      ctx.strokeStyle = grad;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(frameLabel.trim(), dims.w / 2, by + badgeH / 2 + 1);
    }
  }, [activeTab, frameRatio, frameStyle, frameColor1, frameColor2, frameLabel]);

  const downloadWebcamFramePng = () => {
    if (!frameCanvasRef.current) return;
    const link = document.createElement('a');
    link.download = `marco-webcam-${frameRatio.replace(':', 'x')}-streampulse.png`;
    link.href = frameCanvasRef.current.toDataURL('image/png');
    link.click();
  };

  // ==========================================
  // 11. SIMULADOR Y REDIMENSIONADOR DE EMOTES E INSIGNIAS
  // ==========================================
  const [emoteDataUrl, setEmoteDataUrl] = useState(null);
  const [emoteFileName, setEmoteFileName] = useState('');
  const [emoteType, setEmoteType] = useState('emote'); // 'emote' | 'badge'

  const handleEmoteFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEmoteFileName(file.name.replace(/\.[^/.]+$/, ''));
    const reader = new FileReader();
    reader.onload = () => setEmoteDataUrl(reader.result);
    reader.readAsDataURL(file);
  };

  const downloadResizedEmote = (size) => {
    if (!emoteDataUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);

      const baseName = emoteFileName || emoteType;
      const link = document.createElement('a');
      link.download = `${baseName}-${size}x${size}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = emoteDataUrl;
  };
  // ==========================================
  // 12. GENERADOR DE COMANDOS DE BOT Y PANELES "ACERCA DE"
  // ==========================================
  const [botGame, setBotGame] = useState('Valorant y Variedad');
  const [botSchedule, setBotSchedule] = useState('Lunes, Miércoles y Viernes a las 20:00h');
  const [botDiscord, setBotDiscord] = useState('discord.gg/tucanal');
  const [botSocials, setBotSocials] = useState('@TuCanal en X, TikTok e Instagram');
  const [botCopiedCmd, setBotCopiedCmd] = useState(null);
  const [panelBannerTitle, setPanelBannerTitle] = useState('ACERCA DE MÍ');
  const [panelAccent1, setPanelAccent1] = useState('#00D4FF');
  const [panelAccent2, setPanelAccent2] = useState('#7B42F6');

  const generatedBotCommands = [
    {
      cmd: '!redes',
      reply: `📲 Sígueme fuera de directo para clips y avisos: ${botSocials}`,
    },
    {
      cmd: '!discord',
      reply: `💬 Únete a nuestra comunidad en Discord para charlar y jugar juntos: ${botDiscord}`,
    },
    {
      cmd: '!horario',
      reply: `📅 Estamos en directo: ${botSchedule}. ¡Activa la campanita para no perderte nada!`,
    },
    {
      cmd: '!juego',
      reply: `🎮 Hoy estamos jugando a ${botGame}. ¡Ponte cómodo y saluda en el chat!`,
    },
    {
      cmd: '!lurk',
      reply: `🍿 ¡Gracias por dejar el lurk, $(user)! Disfruta de fondo y mil gracias por el apoyo al canal.`,
    },
    {
      cmd: '!raid',
      reply: `🚀 ¡RAID DE LA COMUNIDAD! Copiad y pegad este mensaje al llegar: ¡Buenas! Venimos a apoyar el directo 💜`,
    },
  ];

  const downloadPanelBanner = (titleText) => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');

    const bgGrad = ctx.createLinearGradient(0, 0, 640, 160);
    bgGrad.addColorStop(0, '#0B0E14');
    bgGrad.addColorStop(1, '#1A1333');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(0, 0, 640, 160, 20);
    ctx.fill();

    const accentGrad = ctx.createLinearGradient(0, 0, 640, 0);
    accentGrad.addColorStop(0, panelAccent1);
    accentGrad.addColorStop(1, panelAccent2);
    ctx.strokeStyle = accentGrad;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(3, 3, 634, 154, 18);
    ctx.stroke();

    ctx.fillStyle = accentGrad;
    ctx.fillRect(28, 42, 10, 76);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 38px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleText.toUpperCase(), 58, 82);

    const link = document.createElement('a');
    link.download = `panel-${titleText.toLowerCase().replace(/\s+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const completedCount = checklist.filter((t) => t.done).length;
  const progressPercent = Math.round((completedCount / checklist.length) * 100) || 0;

  return (
    <div className="min-h-screen bg-[#0B0E14] text-white px-4 py-6 md:px-8">
      {/* Cabecera de Herramientas StreamPulse */}
      <div className="max-w-7xl mx-auto mb-8 space-y-5 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider rounded-full bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
              Kit Gratuito Creadores · 12 Herramientas
            </span>
            <span className="text-xs text-slate-400">100% en navegador · Sin registro</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold mt-1.5 bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] bg-clip-text text-transparent">
            Estudio Rápido StreamPulse
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Todo lo que necesitas antes, durante y después de tu directo en un solo lugar.
          </p>
        </div>

        {/* Selector de pestañas (2 filas de 6 herramientas) */}
        <div className="w-full">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 bg-[#141926] p-2 rounded-2xl border border-slate-800">
            <button
              onClick={() => setActiveTab('schedule')}
              className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center truncate ${
                activeTab === 'schedule'
                  ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              📅 Horarios
            </button>

            <button
              onClick={() => setActiveTab('checklist')}
              className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center truncate ${
                activeTab === 'checklist'
                  ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              ✅ Checklist
            </button>

            <button
            onClick={() => setActiveTab('bitrate')}
            className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center truncate ${
            activeTab === 'bitrate'
                ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
            >
            ⚙️ Bitrate OBS
            </button>

            <button
              onClick={() => setActiveTab('gachapon')}
              className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center truncate ${
                activeTab === 'gachapon'
                  ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              🎰 Gachapon
            </button>

            <button
              onClick={() => setActiveTab('teleprompter')}
              className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center truncate ${
                activeTab === 'teleprompter'
                  ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              🎙️ Teleprompter
            </button>

            <button
              onClick={() => setActiveTab('soundboard')}
              className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center truncate ${
                activeTab === 'soundboard'
                  ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              🎛️ Soundboard
            </button>

            <button
              onClick={() => setActiveTab('waitscreen')}
              className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center truncate ${
                activeTab === 'waitscreen'
                  ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              ⏱️ Pantalla Espera
            </button>

            <button
              onClick={() => setActiveTab('raids')}
              className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center truncate ${
                activeTab === 'raids'
                  ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              🚀 Red de Raids
            </button>

            <button
              onClick={() => setActiveTab('mictest')}
              className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center truncate ${
                activeTab === 'mictest'
                  ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              🎤 Test Micro
            </button>

            <button
              onClick={() => setActiveTab('camframe')}
              className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center truncate ${
                activeTab === 'camframe'
                  ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              🖼️ Marco Webcam
            </button>

            <button
              onClick={() => setActiveTab('emotes')}
              className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center truncate ${
                activeTab === 'emotes'
                  ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              🧪 Emotes Chat
            </button>

            <button
              onClick={() => setActiveTab('botpanels')}
              className={`px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center truncate ${
                activeTab === 'botpanels'
                  ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              💬 Bots y Paneles
            </button>
          </div>
        </div>
      </div>

      {/* PESTAÑA 1: GENERADOR DE HORARIOS */}
        {activeTab === 'schedule' && (
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Panel Izquierdo: Controles */}
            <div className="lg:col-span-5 bg-[#141926] border border-slate-800 rounded-2xl p-5 space-y-5">

            {/* Autocompletado rápido desde Twitch */}
            <div className="bg-[#0B0E14] border border-purple-500/30 rounded-xl p-3.5">
                <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-purple-300">
                    ⚡ Autocompletar desde Twitch
                </span>
                <span className="text-[10px] text-slate-400">Opcional</span>
                </div>

                <form onSubmit={handleVerifyTwitchChannel} className="flex flex-col gap-2 sm:flex-row">
                <input
                    id="streamer-channel"
                    type="text"
                    value={channelUrl}
                    onChange={(event) => {
                    setChannelUrl(event.target.value);
                    setVerifiedStreamer(null);
                    setVerifyError('');
                    }}
                    placeholder="https://www.twitch.tv/nombrecanal"
                    required
                    className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#141926] px-3 text-xs text-white outline-none focus:border-purple-400"
                />
                <button
                    type="submit"
                    disabled={verifying}
                    className="min-h-10 shrink-0 rounded-lg bg-purple-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-purple-500 disabled:cursor-wait disabled:opacity-60"
                >
                    {verifying ? 'Consultando…' : 'Verificar canal'}
                </button>
                </form>

                {verifyError && (
                <p className="mt-2 text-xs text-rose-400">⚠️ {verifyError}</p>
                )}

                {verifiedStreamer && (
                <div className="mt-3 flex items-center gap-3 rounded-lg border border-purple-500/30 bg-[#141926] p-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-purple-400/50 bg-purple-950 text-sm font-bold text-purple-200">
                    {verifiedStreamer.profileImageUrl ? (
                        <img
                        src={verifiedStreamer.profileImageUrl}
                        alt=""
                        className="h-full w-full object-cover"
                        />
                    ) : (
                        (verifiedStreamer.displayName || 'SP').slice(0, 2).toUpperCase()
                    )}
                    </div>
                    <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">
                        {verifiedStreamer.displayName}
                    </p>
                    <p className="text-[11px] text-emerald-400">
                        ✓ Avatar y nombre cargados en el horario
                    </p>
                    </div>
                </div>
                )}
            </div>

            {/* Datos del canal */}
            <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400 mb-3">
                1. Identidad del Canal
                </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Nombre / Usuario</label>
                  <input
                    type="text"
                    value={channelName}
                    onChange={(e) => setChannelName(e.target.value)}
                    className="w-full bg-[#0B0E14] border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Plataforma Principal</label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="w-full bg-[#0B0E14] border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-cyan-400"
                  >
                    <option value="Twitch">Twitch</option>
                    <option value="YouTube Live">YouTube Live</option>
                    <option value="Kick">Kick</option>
                    <option value="TikTok Live">TikTok Live</option>
                    <option value="Multi-Stream">Multi-Stream</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Título Superior</label>
                  <input
                    type="text"
                    value={weekLabel}
                    onChange={(e) => setWeekLabel(e.target.value)}
                    className="w-full bg-[#0B0E14] border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Zona Horaria</label>
                  <input
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full bg-[#0B0E14] border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
            </div>

            {/* Estilo y Formato */}
            <div className="border-t border-slate-800 pt-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400 mb-3">
                2. Estilo Visual y Formato
              </h2>
              <div className="flex flex-wrap gap-2 mb-3">
                {Object.entries(THEMES).map(([key, item]) => (
                  <button
                    key={key}
                    onClick={() => setThemeKey(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      themeKey === key
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-slate-700 bg-[#0B0E14] text-slate-400 hover:text-white'
                    }`}
                  >
                    {item.name}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <button
                  onClick={() => setAspectRatio('4:5')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border ${
                    aspectRatio === '4:5'
                      ? 'border-violet-400 bg-violet-500/20 text-white'
                      : 'border-slate-700 bg-[#0B0E14] text-slate-400'
                  }`}
                >
                  📱 Redes Sociales (4:5)
                </button>
                <button
                  onClick={() => setAspectRatio('16:9')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border ${
                    aspectRatio === '16:9'
                      ? 'border-violet-400 bg-violet-500/20 text-white'
                      : 'border-slate-700 bg-[#0B0E14] text-slate-400'
                  }`}
                >
                  🖥️ Pantalla OBS (16:9)
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="cursor-pointer bg-[#0B0E14] hover:bg-slate-900 border border-dashed border-slate-600 rounded-lg p-2.5 text-center text-xs text-slate-300 transition">
                  <span>🖼️ {avatarUrl ? 'Cambiar Avatar' : 'Subir Avatar/Logo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, setAvatarUrl)}
                    className="hidden"
                  />
                </label>
                <label className="cursor-pointer bg-[#0B0E14] hover:bg-slate-900 border border-dashed border-slate-600 rounded-lg p-2.5 text-center text-xs text-slate-300 transition">
                  <span>🌄 {customBgUrl ? 'Cambiar Fondo' : 'Subir Fondo Propio'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, setCustomBgUrl)}
                    className="hidden"
                  />
                </label>
              </div>

              {customBgUrl && (
                <div className="mt-3 flex items-center gap-3">
                  <span className="text-xs text-slate-400 whitespace-nowrap">Oscurecer fondo:</span>
                  <input
                    type="range"
                    min="20"
                    max="90"
                    value={bgOverlayOpacity}
                    onChange={(e) => setBgOverlayOpacity(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                  <button
                    onClick={() => setCustomBgUrl(null)}
                    className="text-xs text-rose-400 hover:underline"
                  >
                    Quitar
                  </button>
                </div>
              )}
            </div>

            {/* Días de la semana */}
            <div className="border-t border-slate-800 pt-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400 mb-3">
                3. Programación Semanal
              </h2>
              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {days.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`flex items-center gap-2 p-2 rounded-lg border ${
                      item.active
                        ? 'bg-[#0B0E14] border-slate-700'
                        : 'bg-[#0B0E14]/40 border-slate-800/60 opacity-60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.active}
                      onChange={(e) => updateDay(idx, 'active', e.target.checked)}
                      className="accent-cyan-400 h-4 w-4 rounded"
                      title="Activar/Desactivar directo este día"
                    />
                    <span className="text-xs font-bold w-20 text-slate-300">{item.day}</span>
                    <input
                      type="text"
                      value={item.time}
                      onChange={(e) => updateDay(idx, 'time', e.target.value)}
                      placeholder="20:00"
                      className="w-16 bg-[#141926] border border-slate-700 rounded px-2 py-1 text-xs text-center"
                    />
                    <input
                      type="text"
                      value={item.activity}
                      onChange={(e) => updateDay(idx, 'activity', e.target.value)}
                      placeholder="Juego o temática"
                      className="flex-1 bg-[#141926] border border-slate-700 rounded px-2 py-1 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Panel Derecho: Vista Previa + Descarga */}
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Vista Previa en Tiempo Real ({aspectRatio})
              </span>
              <button
                onClick={handleDownloadPng}
                disabled={isExporting}
                className="px-5 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] hover:opacity-95 text-white shadow-lg shadow-cyan-500/20 transition flex items-center gap-2 disabled:opacity-50"
              >
                {isExporting ? 'Generando imagen...' : '⬇️ Descargar PNG Gratis'}
              </button>
            </div>

            {/* LIENZO EXPORTABLE */}
            <div className="w-full flex justify-center bg-[#07090d] p-4 rounded-2xl border border-slate-800 overflow-x-auto">
              <div
                ref={posterRef}
                className={`relative overflow-hidden flex flex-col justify-between p-6 md:p-8 select-none ${
                  theme.bg
                } ${theme.text} ${
                  aspectRatio === '4:5'
                    ? 'w-[440px] min-h-[550px]'
                    : 'w-[680px] min-h-[382px]'
                }`}
              >
                {/* Imagen de fondo personalizada */}
                {customBgUrl && (
                  <>
                    <img
                      src={customBgUrl}
                      alt="Fondo personalizado"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div
                      className="absolute inset-0 bg-[#0B0E14]"
                      style={{ opacity: bgOverlayOpacity / 100 }}
                    />
                  </>
                )}

                {/* Efecto líneas CRT para tema Retro */}
                {theme.crt && (
                  <div
                    className="absolute inset-0 pointer-events-none opacity-20"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(0deg, transparent, transparent 2px, #000 2px, #000 4px)',
                    }}
                  />
                )}

                {/* Cabecera del Cartel */}
                <div className="relative z-10 flex items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-4">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt="Avatar"
                        className="h-14 w-14 shrink-0 rounded-full border-2 border-cyan-400 object-cover shadow-md"
                      />
                    ) : (
                      <div
                        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr ${theme.accent} text-xl font-black leading-normal text-white shadow-md`}
                      >
                        {channelName.replace('@', '').slice(0, 2).toUpperCase() || 'SP'}
                      </div>
                    )}
                    <div className="flex flex-col justify-center">
                      <div className="mb-1.5 flex">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest leading-tight ${theme.badge}`}
                        >
                          {platform} · {timezone}
                        </span>
                      </div>
                      <h2 className="text-xl font-black tracking-tight leading-tight md:text-2xl">
                        {weekLabel}
                      </h2>
                      <p className={`mt-1 text-xs font-semibold leading-normal ${theme.subtext}`}>
                        {channelName}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Lista de Días */}
                <div
                  className={`relative z-10 my-4 grid gap-2 ${
                    aspectRatio === '16:9' ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {days.map((item) => (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition-all ${
                        theme.card
                      } ${!item.active ? 'opacity-50' : ''}`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`w-20 shrink-0 text-[11px] font-extrabold tracking-wider leading-normal ${
                            item.active ? 'text-cyan-400' : 'text-slate-400'
                          }`}
                        >
                          {item.day}
                        </span>
                        <span className="truncate text-xs font-medium leading-normal">
                          {item.active ? item.activity : `OFF · ${item.activity}`}
                        </span>
                      </div>
                      <span
                        className={`ml-2 shrink-0 rounded px-2 py-0.5 text-xs font-bold leading-normal ${
                          item.active
                            ? 'bg-white/10 text-white'
                            : 'bg-transparent text-slate-400'
                        }`}
                      >
                        {item.active ? item.time : 'DESCANSO'}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Pie Promocional con Isotipo StreamPulse */}
                <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] leading-normal">
                  <div className="flex items-center gap-2">
                    {/* Vector del pulso StreamPulse para exportación nítida */}
                    <svg className="block shrink-0" width="22" height="16" viewBox="0 0 36 26" fill="none">
                      <defs>
                        <linearGradient id="pulseGrad" x1="0" y1="13" x2="36" y2="13" gradientUnits="userSpaceOnUse">
                          <stop stopColor="#00D4FF" />
                          <stop offset="1" stopColor="#7B42F6" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M2 14H8L12 4L18 22L23 10L26 14H34"
                        stroke="url(#pulseGrad)"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span className="font-bold tracking-tight text-white leading-normal">
                      Stream<span className="text-cyan-400">Pulse</span>
                    </span>
                    <span className="hidden text-slate-400 leading-normal sm:inline">· Discover · Follow · Play</span>
                  </div>
                  <span className="rounded border border-white/10 bg-black/40 px-2 py-0.5 font-medium text-cyan-300 leading-normal">
                    streampulsedashboard.vercel.app
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 2: CHECKLIST PRE-DIRECTO */}
      {activeTab === 'checklist' && (
        <div className="max-w-3xl mx-auto bg-[#141926] border border-slate-800 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-xl font-bold text-white">
                Checklist Anti-Doxxing y Pre-Directo
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Tus marcas se guardan automáticamente en este navegador para tu próximo stream.
              </p>
            </div>
            <button
              onClick={resetChecklist}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 self-start"
            >
              🔄 Reiniciar para nuevo directo
            </button>
          </div>

          {/* Barra de progreso */}
          <div className="mb-6">
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-cyan-400">Preparación del directo</span>
              <span>{progressPercent}% completado</span>
            </div>
            <div className="w-full h-2.5 bg-[#0B0E14] rounded-full overflow-hidden border border-slate-800">
              <div
                className="h-full bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Lista de tareas */}
          <div className="space-y-2.5 mb-6">
            {checklist.map((task) => (
              <label
                key={task.id}
                onClick={() => toggleTask(task.id)}
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                  task.done
                    ? 'bg-[#0B0E14]/50 border-emerald-500/30 opacity-70'
                    : 'bg-[#0B0E14] border-slate-800 hover:border-cyan-500/40'
                }`}
              >
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => {}}
                  className="mt-0.5 h-4 w-4 accent-cyan-400 rounded"
                />
                <div className="flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-violet-400 block">
                    {task.category}
                  </span>
                  <span
                    className={`text-sm ${
                      task.done ? 'line-through text-slate-500' : 'text-slate-200'
                    }`}
                  >
                    {task.text}
                  </span>
                </div>
              </label>
            ))}
          </div>

          {/* Añadir tarea propia */}
          <form onSubmit={addCustomTask} className="flex gap-2">
            <input
              type="text"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              placeholder="Añadir recordatorio propio (ej. Activar bot de puntos, abrir Discord)..."
              className="flex-1 bg-[#0B0E14] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl text-sm font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30 transition"
            >
              + Añadir
            </button>
          </form>
        </div>
      )}
      {/* PESTAÑA 3: CALCULADORA DE BITRATE Y AJUSTES OBS */}
      {activeTab === 'bitrate' && (
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Panel de parámetros del streamer */}
          <div className="lg:col-span-5 bg-[#141926] border border-slate-800 rounded-2xl p-5 space-y-5">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400 mb-1">
                1. Tu Equipo y Conexión
              </h2>
              <p className="text-xs text-slate-400">
                Calcula los ajustes óptimos para evitar píxeles y pérdida de fotogramas.
              </p>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Plataforma de emisión</label>
              <div className="grid grid-cols-2 gap-2">
                {['Twitch', 'YouTube Live', 'Kick', 'TikTok Live'].map((plat) => (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => setObsPlatform(plat)}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition ${
                      obsPlatform === plat
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-slate-700 bg-[#0B0E14] text-slate-400 hover:text-white'
                    }`}
                  >
                    {plat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-400">Velocidad de subida (Upload)</span>
                <span className="font-bold text-cyan-400">{uploadMbps} Mbps</span>
              </div>
              <input
                type="range"
                min="1"
                max="50"
                value={uploadMbps}
                onChange={(e) => setUploadMbps(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                <span>1 Mbps (Móvil)</span>
                <span>15 Mbps</span>
                <span>50+ Mbps (Fibra)</span>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Tipo de contenido</label>
              <select
                value={motionType}
                onChange={(e) => setMotionType(e.target.value)}
                className="w-full bg-[#0B0E14] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
              >
                <option value="high">🎮 Acción rápida / Shooters (Valorant, Apex, CoD)</option>
                <option value="medium">⚔️ Movimiento medio (LoL, RPG, Aventuras)</option>
                <option value="low">🎙️ Poco movimiento (Just Chatting, Podcast, Arte)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Codificador de vídeo (GPU / CPU)</label>
              <select
                value={encoderType}
                onChange={(e) => setEncoderType(e.target.value)}
                className="w-full bg-[#0B0E14] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
              >
                <option value="nvenc">Gráfica NVIDIA (NVENC - Recomendado)</option>
                <option value="amd">Gráfica AMD (AMF / HW H.264)</option>
                <option value="x264">Procesador (x264 - Sin gráfica dedicada)</option>
              </select>
            </div>
          </div>

          {/* Ficha de resultados listos para OBS */}
          <div className="lg:col-span-7 bg-[#141926] border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-violet-400">
                  Ajustes recomendados para {obsPlatform}
                </span>
                <h3 className="text-xl font-extrabold text-white mt-0.5">
                  Configuración Óptima de Salida OBS
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCopyObsConfig}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg hover:opacity-95 transition self-start"
              >
                {copiedObs ? '✓ ¡Copiado al portapapeles!' : '📋 Copiar ficha técnica'}
              </button>
            </div>

            {/* Nota de diagnóstico / humor */}
            <div
              className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                obsRecommendation.status === 'critical'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  : obsRecommendation.status === 'warning'
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-200'
              }`}
            >
              💡 <strong>Diagnóstico StreamPulse:</strong> {obsRecommendation.humorNote}
            </div>

            {/* Métricas principales */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
                <span className="text-[11px] text-slate-400 block">Bitrate de Vídeo</span>
                <span className="text-2xl font-black text-cyan-400 mt-1 block">
                  {obsRecommendation.videoBitrate} <span className="text-xs font-normal">Kbps</span>
                </span>
              </div>
              <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
                <span className="text-[11px] text-slate-400 block">Resolución y FPS</span>
                <span className="text-lg font-black text-white mt-1 block">
                  {obsRecommendation.resolution.split(' ')[0]} · {obsRecommendation.fps}fps
                </span>
              </div>
              <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4">
                <span className="text-[11px] text-slate-400 block">Bitrate Audio (48kHz)</span>
                <span className="text-2xl font-black text-violet-400 mt-1 block">
                  {obsRecommendation.audioBitrate} <span className="text-xs font-normal">Kbps</span>
                </span>
              </div>
            </div>

            {/* Tabla de parámetros avanzados */}
            <div className="bg-[#0B0E14] border border-slate-800 rounded-xl divide-y divide-slate-800/80 text-xs">
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-slate-400">Control de frecuencia</span>
                <span className="font-semibold text-white">{obsRecommendation.rateControl}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-slate-400">Intervalo de fotogramas clave (Keyframes)</span>
                <span className="font-semibold text-cyan-300">{obsRecommendation.keyframe} segundos</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 gap-4">
                <span className="text-slate-400 shrink-0">Codificador sugerido</span>
                <span className="font-semibold text-white text-right">{obsRecommendation.encoderPreset}</span>
              </div>
              <div className="flex justify-between px-4 py-2.5">
                <span className="text-slate-400">Pista VOD Twitch (Sin Copyright)</span>
                <span className="font-semibold text-emerald-400">Activar Pista 2 en Ajustes → Salida</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 4: MÁQUINA DE GACHAPON JAPONESA */}
      {activeTab === 'gachapon' && (
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Panel Izquierdo: Configuración de Cápsulas o Participantes */}
          <div className="lg:col-span-5 bg-[#141926] border border-slate-800 rounded-2xl p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400">
                  1. Contenido de las Cápsulas
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Elige entre retos con rareza o sorteo de nombres.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGachaSoundEnabled(!gachaSoundEnabled)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                  gachaSoundEnabled
                    ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-700 bg-[#0B0E14] text-slate-500'
                }`}
                title="Activar o silenciar efectos mecánicos"
              >
                {gachaSoundEnabled ? '🔊 Sonido ON' : '🔇 Silencio'}
              </button>
            </div>

            {/* Selector de modo */}
            <div className="grid grid-cols-2 gap-2 bg-[#0B0E14] p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setGachaMode('prizes');
                  setGachaPhase('idle');
                }}
                className={`py-2 rounded-lg text-xs font-bold transition ${
                  gachaMode === 'prizes'
                    ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                🎁 Retos / Premios
              </button>
              <button
                type="button"
                onClick={() => {
                  setGachaMode('participants');
                  setGachaPhase('idle');
                }}
                className={`py-2 rounded-lg text-xs font-bold transition ${
                  gachaMode === 'participants'
                    ? 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                👥 Sorteo Nombres
              </button>
            </div>

            {gachaMode === 'prizes' ? (
              <div className="space-y-3">
                <form onSubmit={handleAddGachaItem} className="space-y-2">
                  <input
                    type="text"
                    value={newGachaLabel}
                    onChange={(e) => setNewGachaLabel(e.target.value)}
                    placeholder="Ej. Jugar sin mira 1 partida..."
                    className="w-full bg-[#0B0E14] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newGachaRarity}
                      onChange={(e) => setNewGachaRarity(e.target.value)}
                      className="flex-1 bg-[#0B0E14] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                    >
                      <option value="common">🔵 Común (50% peso)</option>
                      <option value="rare">🟣 Rara (30% peso)</option>
                      <option value="epic">🔴 Épica (15% peso)</option>
                      <option value="legendary">🟡 Legendaria (5% peso)</option>
                    </select>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-bold text-xs hover:bg-cyan-400 transition"
                    >
                      + Meter bola
                    </button>
                  </div>
                </form>

                <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                  {gachaItems.map((item) => {
                    const rStyle = RARITY_STYLES[item.rarity] || RARITY_STYLES.common;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 bg-[#0B0E14] border border-slate-800 rounded-lg px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: rStyle.topColor }}
                          />
                          <span className="truncate text-slate-200">{item.label}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${rStyle.badge}`}>
                            {rStyle.name}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setGachaItems((prev) => prev.filter((x) => x.id !== item.id))
                            }
                            className="text-slate-500 hover:text-rose-400"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="block text-xs text-slate-400">
                  Pega los participantes (uno por línea):
                </label>
                <textarea
                  rows={7}
                  value={participantsText}
                  onChange={(e) => setParticipantsText(e.target.value)}
                  placeholder="Usuario1&#10;Usuario2&#10;Usuario3"
                  className="w-full bg-[#0B0E14] border border-slate-700 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
                />
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={removeWinnerAfterSpin}
                    onChange={(e) => setRemoveWinnerAfterSpin(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  Sacar al ganador de la máquina tras salir
                </label>
              </div>
            )}

            {/* Historial rápido */}
            {gachaHistory.length > 0 && (
              <div className="pt-3 border-t border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                  Últimas cápsulas abiertas
                </span>
                <div className="space-y-1">
                  {gachaHistory.map((h, i) => (
                    <div
                      key={`${h.id}-${i}`}
                      className="flex items-center justify-between text-xs bg-[#0B0E14]/70 px-2.5 py-1.5 rounded-lg border border-slate-800/80"
                    >
                      <span className="truncate text-slate-300">{h.label}</span>
                      <span className="text-[10px] text-cyan-400 font-semibold ml-2 shrink-0">
                        #{gachaHistory.length - i}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Panel Derecho: Escenario Interactivo de la Máquina Gachapon */}
          <div className="lg:col-span-7 flex flex-col items-center space-y-4">
            {/* Barra superior de fondo para OBS */}
            <div className="w-full flex flex-wrap items-center justify-between gap-3 bg-[#141926] border border-slate-800 px-4 py-3 rounded-2xl">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400">Fondo OBS:</span>
                <button
                  type="button"
                  onClick={() => setObsOverlayMode('dark')}
                  className={`px-2.5 py-1 rounded-lg font-semibold border transition ${
                    obsOverlayMode === 'dark'
                      ? 'border-cyan-400 bg-cyan-500/20 text-white'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  🌑 Oscuro
                </button>
                <button
                  type="button"
                  onClick={() => setObsOverlayMode('chroma')}
                  className={`px-2.5 py-1 rounded-lg font-semibold border transition ${
                    obsOverlayMode === 'chroma'
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  🟩 Chroma Verde
                </button>
              </div>

              <button
                type="button"
                onClick={handleSpinGachapon}
                disabled={gachaPhase === 'cranking' || gachaPhase === 'dropping'}
                className="px-5 py-2.5 rounded-xl font-black text-sm bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg shadow-cyan-500/25 hover:scale-[1.02] active:scale-95 transition disabled:opacity-50"
              >
                {gachaPhase === 'cranking'
                  ? '⚙️ Girando manivela...'
                  : gachaPhase === 'dropping'
                  ? '🟡 ¡Cayendo cápsula!'
                  : '🎰 ¡Girar Manivela!'}
              </button>
            </div>

            {/* Escenario de la Máquina */}
            <div
              className={`relative w-full min-h-[540px] rounded-2xl border border-slate-800 flex flex-col items-center justify-center p-6 overflow-hidden transition-colors duration-300 ${
                obsOverlayMode === 'chroma' ? 'bg-[#00B140]' : 'bg-[#07090d]'
              }`}
            >
              {/* Estructura de la Máquina Gachapon */}
              <div className="relative flex flex-col items-center select-none">
                {/* Tapa superior */}
                <div className="w-56 h-7 rounded-t-3xl bg-gradient-to-r from-cyan-500 via-violet-600 to-cyan-500 border-2 border-white/20 shadow-lg flex items-center justify-center">
                  <span className="text-[10px] font-black tracking-[0.2em] text-white uppercase">
                    GACHAPON · PULSO
                  </span>
                </div>

                {/* Cúpula transparente con cápsulas interiores */}
                <div className="relative w-64 h-60 bg-slate-900/60 backdrop-blur-md border-x-4 border-t-2 border-cyan-400/40 rounded-t-[48px] overflow-hidden shadow-inner flex items-end justify-center p-4">
                  {/* Reflejo de cristal */}
                  <div className="absolute top-4 left-5 w-4 h-36 rounded-full bg-white/15 -rotate-12 pointer-events-none" />

                  {/* Cápsulas decorativas dentro de la cúpula */}
                  {[
                    { color: '#22D3EE', left: '14%', bottom: '14px', rot: '-18deg', delay: '0s' },
                    { color: '#A855F7', left: '36%', bottom: '12px', rot: '22deg', delay: '0.08s' },
                    { color: '#FBBF24', left: '58%', bottom: '16px', rot: '-10deg', delay: '0.15s' },
                    { color: '#F43F5E', left: '24%', bottom: '56px', rot: '35deg', delay: '0.05s' },
                    { color: '#34D399', left: '48%', bottom: '54px', rot: '-28deg', delay: '0.12s' },
                    { color: '#22D3EE', left: '66%', bottom: '52px', rot: '14deg', delay: '0.18s' },
                    { color: '#A855F7', left: '35%', bottom: '94px', rot: '-15deg', delay: '0.1s' },
                    { color: '#FBBF24', left: '54%', bottom: '92px', rot: '26deg', delay: '0.04s' },
                  ].map((ball, idx) => (
                    <div
                      key={idx}
                      style={{
                        left: ball.left,
                        bottom: ball.bottom,
                        transform: `rotate(${ball.rot})`,
                        animationDelay: ball.delay,
                      }}
                      className={`absolute w-12 h-12 rounded-full border-2 border-white/40 overflow-hidden shadow-md transition-transform ${
                        gachaPhase === 'cranking' ? 'animate-bounce' : ''
                      }`}
                    >
                      <div
                        className="w-full h-1/2"
                        style={{ backgroundColor: ball.color }}
                      />
                      <div className="w-full h-1/2 bg-white/85" />
                    </div>
                  ))}
                </div>

                {/* Cuerpo mecánico central (Manivela + Trampilla de salida) */}
                <div className="relative w-68 w-[272px] h-48 bg-gradient-to-b from-[#1A2133] to-[#111624] border-2 border-slate-700 rounded-b-3xl shadow-2xl flex flex-col items-center justify-between p-4">
                  {/* Zona de moneda y Manivela giratoria */}
                  <div className="w-full flex items-center justify-around pt-1">
                    {/* Ranura de moneda */}
                    <div className="flex flex-col items-center gap-1">
                      <div className="w-7 h-9 rounded-md bg-slate-950 border border-slate-600 flex items-center justify-center">
                        <div className="w-1 h-5 bg-cyan-400 rounded-full animate-pulse" />
                      </div>
                      <span className="text-[9px] font-bold text-slate-400">FREE PLAY</span>
                    </div>

                    {/* Manivela mecánica interactiva */}
                    <button
                      type="button"
                      onClick={handleSpinGachapon}
                      disabled={gachaPhase === 'cranking' || gachaPhase === 'dropping'}
                      title="Haz clic para girar la manivela"
                      className="group relative w-20 h-20 rounded-full bg-gradient-to-tr from-slate-700 via-slate-500 to-slate-300 p-1.5 shadow-xl border-2 border-white/30 hover:scale-105 active:scale-95 transition cursor-pointer"
                    >
                      <div
                        className={`w-full h-full rounded-full bg-slate-900 flex items-center justify-center transition-transform duration-700 ${
                          gachaPhase === 'cranking' ? 'rotate-[360deg]' : 'group-hover:rotate-45'
                        }`}
                      >
                        {/* Barra de la manivela */}
                        <div className="w-16 h-3.5 rounded-full bg-gradient-to-r from-cyan-400 via-white to-violet-500 shadow-md border border-slate-800" />
                      </div>
                    </button>
                  </div>

                  {/* Trampilla de salida de la cápsula */}
                  <div className="relative w-32 h-16 rounded-t-2xl rounded-b-xl bg-slate-950 border-2 border-slate-700 flex items-center justify-center overflow-hidden shadow-inner">
                    {gachaPhase === 'dropping' && wonCapsule && (
                      <div className="w-12 h-12 rounded-full border-2 border-white/60 overflow-hidden animate-bounce shadow-lg">
                        <div
                          className="w-full h-1/2"
                          style={{
                            backgroundColor:
                              RARITY_STYLES[wonCapsule.rarity]?.topColor || '#22D3EE',
                          }}
                        />
                        <div className="w-full h-1/2 bg-white" />
                      </div>
                    )}
                    {gachaPhase !== 'dropping' && (
                      <span className="text-[10px] font-bold tracking-widest text-slate-600">
                        PUSH
                      </span>
                    )}
                  </div>

                  {/* Base con marca StreamPulse */}
                  <div className="text-[10px] font-extrabold tracking-wider text-slate-400">
                    Stream<span className="text-cyan-400">Pulse</span> · streampulsedashboard.vercel.app
                  </div>
                </div>
              </div>

              {/* Modal / Tarjeta de Cápsula Abierta con el Premio o Ganador */}
              {gachaPhase === 'opened' && wonCapsule && (
                <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-6 animate-fadeIn z-20">
                  <div
                    className={`max-w-sm w-full bg-[#141926] border-2 border-white/20 rounded-3xl p-6 text-center shadow-2xl ${
                      RARITY_STYLES[wonCapsule.rarity]?.glow || ''
                    }`}
                  >
                    {/* Mitades de la cápsula abierta */}
                    <div className="flex flex-col items-center mb-3">
                      <div
                        className="w-16 h-8 rounded-t-full border-2 border-white/40 -translate-y-1 rotate-[-8deg] shadow-md"
                        style={{
                          backgroundColor:
                            RARITY_STYLES[wonCapsule.rarity]?.topColor || '#22D3EE',
                        }}
                      />
                      <span
                        className={`my-1.5 px-3 py-0.5 rounded-full border text-[11px] font-black uppercase tracking-widest ${
                          RARITY_STYLES[wonCapsule.rarity]?.badge || ''
                        }`}
                      >
                        ✨ Cápsula {RARITY_STYLES[wonCapsule.rarity]?.name || 'Especial'}
                      </span>
                      <div className="w-16 h-8 rounded-b-full bg-white/90 border-2 border-white/40 translate-y-1 rotate-[6deg] shadow-md" />
                    </div>

                    <h3 className="text-xl md:text-2xl font-black text-white leading-snug my-3 break-words">
                      {wonCapsule.label}
                    </h3>

                    <div className="flex gap-2 justify-center mt-5">
                      <button
                        type="button"
                        onClick={() => setGachaPhase('idle')}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 text-slate-200 hover:bg-slate-700 transition"
                      >
                        Cerrar
                      </button>
                      <button
                        type="button"
                        onClick={handleSpinGachapon}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg hover:opacity-95 transition"
                      >
                        🎰 ¡Tirar otra vez!
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* PESTAÑA 5: TELEPROMPTER + FONDO VIRTUAL (SIN CHROMA FÍSICO) */}
      {activeTab === 'teleprompter' && (
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Panel Izquierdo: Guion, Velocidad y Fondo Virtual */}
          <div
            className={`lg:col-span-5 bg-[#141926] border border-slate-800 rounded-2xl p-5 space-y-5 ${
              prompterCameraLeft ? 'lg:order-2' : 'lg:order-1'
            }`}
          >
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400">
                1. Tu Guion y Lectura
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Lee mirando directo a la lente y sustituye el fondo de tu habitación sin tela verde.
              </p>
            </div>

            <textarea
              rows={6}
              value={prompterScript}
              onChange={(e) => setPrompterScript(e.target.value)}
              placeholder="Escribe o pega aquí el guion que quieres leer..."
              className="w-full bg-[#0B0E14] border border-slate-700 rounded-xl p-3 text-xs text-white leading-relaxed focus:outline-none focus:border-cyan-400"
            />

            {/* Controles de velocidad y tamaño */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Velocidad</span>
                  <span className="font-bold text-cyan-400">{prompterSpeed}x</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="8"
                  value={prompterSpeed}
                  onChange={(e) => setPrompterSpeed(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Tamaño letra</span>
                  <span className="font-bold text-cyan-400">{prompterFontSize}px</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="54"
                  value={prompterFontSize}
                  onChange={(e) => setPrompterFontSize(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setIsScrollingPrompter(!isScrollingPrompter)}
                className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-black transition ${
                  isScrollingPrompter
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white'
                }`}
              >
                {isScrollingPrompter ? '⏸ Pausar lectura' : '▶️ Iniciar lectura'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsScrollingPrompter(false);
                  if (prompterScrollRef.current) prompterScrollRef.current.scrollTop = 0;
                }}
                className="px-3 py-2.5 rounded-xl text-xs font-bold bg-[#0B0E14] border border-slate-700 text-slate-300 hover:text-white"
                title="Volver al inicio del texto"
              >
                ↺ Reiniciar
              </button>

              <button
                type="button"
                onClick={() => setPrompterMirror(!prompterMirror)}
                className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition ${
                  prompterMirror
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                    : 'border-slate-700 bg-[#0B0E14] text-slate-400'
                }`}
                title="Invertir texto para cristal teleprompter físico"
              >
                🪞 Espejo
              </button>
            </div>

            {/* Selector de Fondo Virtual */}
            <div className="pt-3 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-violet-400">
                  2. Sustitución de Fondo (IA Local)
                </h3>
                {bgMode !== 'none' && !segmenterReady && cameraActive && (
                  <span className="text-[10px] text-amber-400 animate-pulse">
                    Cargando recorte...
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { id: 'none', label: '📷 Cámara real' },
                  { id: 'blur', label: '🌫️ Desenfoque' },
                  { id: 'pulse', label: '⚡ Estudio Neón' },
                  { id: 'chroma', label: '🟩 Chroma Verde' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBgMode(opt.id)}
                    className={`py-2 px-3 rounded-lg font-semibold border transition text-left ${
                      bgMode === opt.id
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-slate-700 bg-[#0B0E14] text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <label className="block text-xs text-slate-400">
                O sube tu propia imagen de fondo (habitación, oficina, logo):
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePrompterBgUpload}
                  className="mt-1.5 block w-full text-xs text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-cyan-300 hover:file:bg-slate-700 cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Panel Derecho: Visor de Cámara + Teleprompter Flotante */}
          <div
            className={`lg:col-span-7 space-y-4 ${
              prompterCameraLeft ? 'lg:order-1' : 'lg:order-2'
            }`}
          >
            {/* Barra superior de Cámara y Grabación */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#141926] border border-slate-800 px-4 py-3 rounded-2xl">
              <button
                type="button"
                onClick={togglePrompterCamera}
                className={`px-4 py-2 rounded-xl text-xs font-black transition ${
                  cameraActive
                    ? 'bg-rose-500/20 border border-rose-500/40 text-rose-300 hover:bg-rose-500/30'
                    : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                }`}
              >
                {cameraActive ? '⏹ Apagar Cámara' : '📹 Activar Cámara'}
              </button>
              <button
                type="button"
                onClick={() => setPrompterCameraLeft(!prompterCameraLeft)}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-[#0B0E14] border border-slate-700 text-slate-300 hover:text-white transition"
                title="Alternar posición entre izquierda y derecha"
              >
                ⇄ {prompterCameraLeft ? 'Visor a la derecha' : 'Visor al centro-izquierda'}
              </button>

              {cameraActive && (
                <button
                  type="button"
                  onClick={handleToggleRecording}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-2 ${
                    isRecordingVideo
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-slate-800 text-white hover:bg-slate-700 border border-slate-600'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                  {isRecordingVideo ? 'Detener y Guardar Vídeo' : 'Grabar Toma'}
                </button>
              )}

              {recordedVideoUrl && (
                <a
                  href={recordedVideoUrl}
                  download={`toma-teleprompter-streampulse.webm`}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition"
                >
                  ⬇️ Descargar Vídeo Grabado
                </a>
              )}
            </div>

            {/* Pantalla Principal del Estudio Teleprompter */}
            <div className="relative w-full aspect-video bg-[#07090d] rounded-2xl border border-slate-800 overflow-hidden shadow-2xl flex items-center justify-center">
              {/* Vídeo oculto fuente de la webcam */}
              <video ref={videoRef} playsInline muted className="hidden" />

              {/* Lienzo de salida con fondo ya sustituido */}
              <canvas
                ref={outputCanvasRef}
                width={1280}
                height={720}
                className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              />

              {!cameraActive && (
                <div className="text-center p-6 max-w-md space-y-2">
                  <span className="text-4xl block">🎙️</span>
                  <p className="text-sm font-bold text-slate-200">
                    Modo Teleprompter Listo
                  </p>
                  <p className="text-xs text-slate-400">
                    Puedes leer el guion directamente sobre este fondo oscuro o activar tu cámara para grabar con fondo virtual desenfocado o personalizado.
                  </p>
                </div>
              )}

              {/* Superposición del Teleprompter (Pegado arriba cerca de la lente de la cámara) */}
              <div className="absolute inset-x-0 top-0 h-[58%] bg-gradient-to-b from-black/85 via-black/60 to-transparent pointer-events-none flex flex-col items-center">
                {/* Guía visual de lectura */}
                <div className="w-full max-w-2xl flex items-center justify-between px-4 pt-2 text-[10px] font-bold uppercase tracking-widest text-cyan-400/80">
                  <span>▲ Mira aquí (Lente de cámara)</span>
                  <span>StreamPulse Teleprompter</span>
                </div>

                <div
                  ref={prompterScrollRef}
                  style={{
                    fontSize: `${prompterFontSize}px`,
                    transform: prompterMirror ? 'scaleX(-1)' : 'none',
                  }}
                  className="w-full max-w-2xl h-full overflow-y-auto px-6 pt-3 pb-24 text-center font-bold text-white leading-snug drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] pointer-events-auto scrollbar-none"
                >
                  {prompterScript.split('\n').map((line, i) => (
                    <p key={i} className="mb-4">
                      {line || '\u00A0'}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* PESTAÑA 6: SOUNDBOARD SINTETIZADO (0 SERVIDOR) */}
      {activeTab === 'soundboard' && (
        <div className="max-w-5xl mx-auto bg-[#141926] border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-white">
                🎛️ Mesa de Efectos Instantáneos (Sin Descargas)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Pulsa cualquier pad o usa las teclas <strong className="text-cyan-400">1–9, 0, Q, W</strong> de tu teclado durante el directo.
              </p>
            </div>

            <div className="flex items-center gap-3 bg-[#0B0E14] border border-slate-800 px-4 py-2 rounded-xl">
              <span className="text-xs text-slate-400">🔊 Volumen</span>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={soundboardVolume}
                onChange={(e) => setSoundboardVolume(Number(e.target.value))}
                className="w-28 accent-cyan-400"
              />
              <span className="text-xs font-bold text-cyan-400 w-9 text-right">
                {Math.round(soundboardVolume * 100)}%
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {SOUNDBOARD_PADS.map((pad) => {
              const isPlaying = activePadId === pad.id;
              return (
                <button
                  key={pad.id}
                  type="button"
                  onClick={() => triggerSoundboardPad(pad.id)}
                  className={`relative group rounded-2xl p-5 border text-left transition-all cursor-pointer overflow-hidden ${
                    isPlaying
                      ? 'scale-95 border-white shadow-lg shadow-cyan-500/30'
                      : 'border-slate-800 bg-[#0B0E14] hover:border-slate-600 hover:-translate-y-0.5'
                  }`}
                >
                  <div
                    className={`absolute inset-0 bg-gradient-to-br ${pad.color} transition-opacity ${
                      isPlaying ? 'opacity-40' : 'opacity-10 group-hover:opacity-20'
                    }`}
                  />
                  <div className="relative flex items-start justify-between mb-3">
                    <span className="text-3xl">{pad.icon}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-900/90 border border-slate-700 text-[10px] font-mono font-bold text-cyan-300">
                      {pad.key}
                    </span>
                  </div>
                  <div className="relative font-extrabold text-sm text-white">
                    {pad.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {/* PESTAÑA 7: PANTALLA DE ESPERA / TEMPORIZADOR OBS */}
      {activeTab === 'waitscreen' && (
        <div
          className={
            waitCleanObsMode
              ? 'fixed inset-0 z-50 flex items-center justify-center'
              : 'max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start'
          }
        >
          {/* Panel de Configuración (se oculta en Modo Limpio OBS) */}
          {!waitCleanObsMode && (
            <div className="lg:col-span-5 bg-[#141926] border border-slate-800 rounded-2xl p-5 space-y-5">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400">
                  1. Plantilla y Mensajes
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Configura tu escena de espera o reto contrarreloj y captúrala directo en OBS.
                </p>
              </div>

              {/* Presets rápidos de escena */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  {
                    label: '🚀 Starting Soon',
                    title: '¡EMPEZAMOS EN BREVE!',
                    sub: 'Prepara el café, saluda en el chat y ponte cómodo',
                    mins: 5,
                  },
                  {
                    label: '☕ Volvemos Ahora',
                    title: 'VOLVEMOS EN UN MINUTO',
                    sub: 'No te vayas muy lejos, seguimos enseguida',
                    mins: 3,
                  },
                  {
                    label: '🔥 Reto / Extensible',
                    title: 'TIEMPO RESTANTE DEL RETO',
                    sub: '¡Cada apoyo suma minutos al contador!',
                    mins: 15,
                  },
                  {
                    label: '🌙 Fin del Directo',
                    title: '¡GRACIAS POR PASARTE!',
                    sub: 'Nos vemos en el próximo directo · Sígueme en redes',
                    mins: 2,
                  },
                ].map((scene) => (
                  <button
                    key={scene.label}
                    type="button"
                    onClick={() => {
                      setWaitTitle(scene.title);
                      setWaitSubtitle(scene.sub);
                      applyWaitPreset(scene.mins);
                    }}
                    className="py-2 px-3 rounded-lg font-semibold border border-slate-700 bg-[#0B0E14] text-slate-300 hover:border-cyan-400 hover:text-white transition text-left"
                  >
                    {scene.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Titular principal</label>
                  <input
                    type="text"
                    value={waitTitle}
                    onChange={(e) => setWaitTitle(e.target.value)}
                    className="w-full bg-[#0B0E14] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Subtítulo / Mensaje</label>
                  <input
                    type="text"
                    value={waitSubtitle}
                    onChange={(e) => setWaitSubtitle(e.target.value)}
                    className="w-full bg-[#0B0E14] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Tu canal / Redes</label>
                  <input
                    type="text"
                    value={waitHandle}
                    onChange={(e) => setWaitHandle(e.target.value)}
                    className="w-full bg-[#0B0E14] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              {/* Control del Temporizador */}
              <div className="pt-3 border-t border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-violet-400">
                    2. Temporizador en Vivo
                  </span>
                  <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={waitPlayAlarm}
                      onChange={(e) => setWaitPlayAlarm(e.target.checked)}
                      className="accent-cyan-400"
                    />
                    Alerta sonora al llegar a 0
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[1, 3, 5, 10, 15].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => applyWaitPreset(m)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#0B0E14] border border-slate-700 text-slate-300 hover:border-cyan-400"
                    >
                      {m}m
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setWaitSecondsLeft((s) => s + 60)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
                  >
                    +1m
                  </button>
                  <button
                    type="button"
                    onClick={() => setWaitSecondsLeft((s) => Math.max(0, s - 60))}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25"
                  >
                    -1m
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setWaitRunning(!waitRunning)}
                    className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-black transition ${
                      waitRunning
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white'
                    }`}
                  >
                    {waitRunning ? '⏸ Pausar Reloj' : '▶️ Iniciar Cuenta Atrás'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWaitRunning(false);
                      setWaitSecondsLeft(waitInitialSeconds);
                    }}
                    className="px-3 py-2.5 rounded-xl text-xs font-bold bg-[#0B0E14] border border-slate-700 text-slate-300 hover:text-white"
                  >
                    ↺ Reiniciar
                  </button>
                </div>
              </div>

              {/* Estilo Visual para OBS */}
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <span className="block text-xs font-bold uppercase tracking-wider text-cyan-400">
                  3. Fondo para OBS Studio
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { id: 'pulse', label: '⚡ Neón StreamPulse' },
                    { id: 'cyber', label: '🔮 Cyberpunk Púrpura' },
                    { id: 'minimal', label: '🌑 Minimalista Oscuro' },
                    { id: 'chroma', label: '🟩 Chroma Verde OBS' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setWaitTheme(t.id)}
                      className={`py-2 px-3 rounded-lg font-semibold border transition text-left ${
                        waitTheme === t.id
                          ? 'border-cyan-400 bg-cyan-500/20 text-white'
                          : 'border-slate-700 bg-[#0B0E14] text-slate-400 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Lienzo de Vista Previa / Pantalla Completa OBS */}
          <div className={waitCleanObsMode ? 'w-full h-full' : 'lg:col-span-7 space-y-3'}>
            {!waitCleanObsMode && (
              <div className="flex items-center justify-between bg-[#141926] border border-slate-800 px-4 py-3 rounded-2xl">
                <span className="text-xs text-slate-400">
                  Captura esta ventana en OBS o activa el modo sin bordes:
                </span>
                <button
                  type="button"
                  onClick={() => setWaitCleanObsMode(true)}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition"
                >
                  🖥️ Modo OBS (Pantalla Limpia)
                </button>
              </div>
            )}

            <div
              className={`relative overflow-hidden flex flex-col items-center justify-center text-center p-8 select-none ${
                waitCleanObsMode
                  ? 'w-screen h-screen'
                  : 'w-full aspect-video rounded-2xl border border-slate-800 shadow-2xl'
              } ${
                waitTheme === 'chroma'
                  ? 'bg-[#00B140]'
                  : waitTheme === 'cyber'
                  ? 'bg-gradient-to-br from-[#130722] via-[#240b44] to-[#0c1428]'
                  : waitTheme === 'minimal'
                  ? 'bg-[#090B10]'
                  : 'bg-gradient-to-br from-[#0B0E14] via-[#131B2E] to-[#1D1238]'
              }`}
            >
              {/* Efectos ambientales de fondo (ocultos en modo Chroma) */}
              {waitTheme !== 'chroma' && (
                <>
                  <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-cyan-500/15 blur-3xl animate-pulse" />
                  <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-violet-600/20 blur-3xl animate-pulse" />
                </>
              )}

              {/* Botón discreto para salir del modo limpio OBS */}
              {waitCleanObsMode && (
                <button
                  type="button"
                  onClick={() => setWaitCleanObsMode(false)}
                  className="absolute top-4 right-4 px-3 py-1.5 rounded-lg bg-black/50 text-white/70 hover:text-white text-xs font-bold backdrop-blur-sm border border-white/10 transition"
                >
                  ✕ Salir Modo OBS (Esc)
                </button>
              )}

              <div className="relative z-10 max-w-3xl space-y-4">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/40 border border-white/15 text-xs font-bold uppercase tracking-widest text-cyan-300">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  {waitSecondsLeft === 0 ? '¡YA ESTAMOS EN DIRECTO!' : 'EN DIRECTO EN BREVE'}
                </div>

                <h2 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]">
                  {waitTitle}
                </h2>

                {/* Reloj Digital Gigante */}
                <div
                  className={`font-mono font-black tracking-wider py-2 px-6 rounded-2xl inline-block ${
                    waitCleanObsMode ? 'text-7xl sm:text-9xl' : 'text-5xl sm:text-7xl'
                  } ${
                    waitTheme === 'chroma'
                      ? 'bg-black/75 text-white border-2 border-white/30'
                      : 'bg-black/45 text-transparent bg-clip-text bg-gradient-to-r from-[#00D4FF] via-white to-[#A855F7] drop-shadow-[0_0_25px_rgba(0,212,255,0.35)]'
                  }`}
                >
                  {formatWaitClock(waitSecondsLeft)}
                </div>

                <p className="text-sm sm:text-lg text-slate-200 font-medium drop-shadow">
                  {waitSubtitle}
                </p>

                {waitHandle && (
                  <div className="pt-2 text-xs sm:text-sm font-bold tracking-wider text-cyan-300/90">
                    {waitHandle} · StreamPulse
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* PESTAÑA 8: RED DE RAIDS INTELIGENTE Y ANTI-SPAM (100% REAL, 0 SERVIDOR) */}
      {activeTab === 'raids' && (
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Columna Izquierda: Radar en Vivo de Twitch + Tono Anti-Spam */}
          <div className="lg:col-span-5 bg-[#141926] border border-slate-800 rounded-2xl p-5 space-y-5">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400">
                1. Radar de Canales Pequeños en Vivo
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Abre al instante el listado real de Twitch ordenado de menor a mayor audiencia para encontrar streamers noveles en directo ahora mismo.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Elige tu categoría o juego
                </label>
                <input
                  type="text"
                  value={raidCategory}
                  onChange={(e) => setRaidCategory(e.target.value)}
                  placeholder="Ej. Just Chatting, Valorant, Retro..."
                  className="w-full bg-[#0B0E14] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {['Just Chatting', 'Valorant', 'Minecraft', 'Retro', 'Fortnite'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setRaidCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      raidCategory === cat
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                        : 'border-slate-700 bg-[#0B0E14] text-slate-400 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <a
                href={getTwitchLowViewerDirectoryUrl(raidCategory)}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 px-4 rounded-xl text-xs font-black bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white hover:opacity-95 transition flex items-center justify-center gap-2 shadow-lg"
              >
                🔍 Ver Streamers Reales de “{raidCategory || 'Twitch'}” (Menor a Mayor) ↗
              </a>
            </div>

            {/* Estilo de mensaje de entrada */}
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-violet-400">
                2. Tono del Saludo de Raid
              </label>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {[
                  { id: 'friendly', label: '👋 Amigable' },
                  { id: 'hype', label: '🔥 Épico' },
                  { id: 'pulse', label: '🚀 StreamPulse' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setRaidMood(m.id)}
                    className={`py-2 px-2 rounded-lg font-semibold border transition text-center ${
                      raidMood === m.id
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-slate-700 bg-[#0B0E14] text-slate-400 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Reglas de oro anti-spam */}
            <div className="bg-[#0B0E14] border border-emerald-500/25 rounded-xl p-4 space-y-2">
              <h3 className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                🛡️ Código Anti-Spam para Crecer Sano
              </h3>
              <ul className="text-[11px] text-slate-300 space-y-1.5 leading-relaxed">
                <li>
                  • <strong>Nunca pidas follow ni menciones tu horario</strong> al entrar en el chat ajeno.
                </li>
                <li>
                  • <strong>Quédate 2–3 minutos</strong> saludando y preguntando qué tal va su partida.
                </li>
                <li>
                  • <strong>Prioriza canales de 3 a 25 viewers:</strong> ahí tu raid realmente alegra el día y crea amistad.
                </li>
              </ul>
            </div>
          </div>

          {/* Columna Derecha: Tu Agenda Verificada de Canales Amigos para Raids */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[#141926] border border-slate-800 p-4 rounded-2xl space-y-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                  Tu Red de Creadores Verificados (0 % Enlaces Rotos)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Añade canales reales de compañeros o streamers que descubras; verificamos al instante en Twitch que el canal existe y si está en directo.
                </p>
              </div>

              <form onSubmit={handleAddVerifiedRaidChannel} className="flex gap-2">
                <input
                  type="text"
                  value={raidCustomChannel}
                  onChange={(e) => setRaidCustomChannel(e.target.value)}
                  placeholder="Usuario real de Twitch (ej. ibai, illojuan, tucompañero...)"
                  className="flex-1 bg-[#0B0E14] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={raidVerifying}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition disabled:opacity-50"
                >
                  {raidVerifying ? 'Verificando...' : '+ Verificar y Añadir'}
                </button>
              </form>

              {raidVerifyError && (
                <p className="text-xs text-rose-400 font-semibold">{raidVerifyError}</p>
              )}
            </div>

            {raidCommunityList.length === 0 ? (
              <div className="bg-[#141926] border border-dashed border-slate-800 rounded-2xl p-8 text-center space-y-2">
                <span className="text-3xl block">🤝</span>
                <p className="text-sm font-bold text-slate-200">
                  Aún no has guardado canales en tu red de raids
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Usa el botón azul de la izquierda para abrir streamers reales en directo con pocos espectadores, o añade arriba el nombre de creadores reales con los que quieras hacer networking.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {raidCommunityList.map((target) => {
                  const raidCommand = `/raid ${target.login}`;
                  const entranceMsg = getRaidEntranceMessage(target.display_name);

                  return (
                    <div
                      key={target.id}
                      className="bg-[#141926] border border-slate-800 hover:border-slate-700 rounded-2xl p-4 space-y-3 transition"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-white">
                            {target.display_name}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/20 text-violet-300 border border-violet-500/30">
                            {target.category}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              target.isLive
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                : 'bg-slate-800 text-slate-400 border-slate-700'
                            }`}
                          >
                            {target.isLive ? '🔴 EN DIRECTO' : '⚪ Offline ahora'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveRaidChannel(target.login)}
                          className="text-xs text-slate-500 hover:text-rose-400 transition"
                          title="Quitar de mi lista"
                        >
                          ✕ Quitar
                        </button>
                      </div>

                      <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-2.5 text-xs text-slate-300 italic">
                        “{entranceMsg}”
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyRaidText(raidCommand, `cmd-${target.id}`)}
                          className="px-3.5 py-2 rounded-xl text-xs font-black bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition"
                        >
                          {raidCopiedId === `cmd-${target.id}`
                            ? '✅ ¡Comando copiado!'
                            : `📋 Copiar ${raidCommand}`}
                        </button>

                        <button
                          type="button"
                          onClick={() => copyRaidText(entranceMsg, `msg-${target.id}`)}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0B0E14] border border-slate-700 text-slate-200 hover:border-cyan-400 transition"
                        >
                          {raidCopiedId === `msg-${target.id}`
                            ? '✅ ¡Saludo copiado!'
                            : '💬 Copiar Mensaje de Entrada'}
                        </button>

                        <a
                          href={`https://www.twitch.tv/${target.login}`}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-auto px-3 py-2 rounded-xl text-xs font-semibold text-cyan-400 hover:text-white transition"
                        >
                          Abrir canal real ↗
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {/* PESTAÑA 9: PROBADOR DE MICRÓFONO Y VU METER */}
      {activeTab === 'mictest' && (
        <div className="max-w-4xl mx-auto bg-[#141926] border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-white">
                🎤 Probador de Micrófono, Ganancia y Ruido de Fondo
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Comprueba en 5 segundos si tu voz está en la zona dulce (-12 dB a -6 dB) antes de abrir directo. Procesado 100 % local.
              </p>
            </div>

            {!micActive ? (
              <button
                type="button"
                onClick={startMicTester}
                className="px-4 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg"
              >
                🎙️ Activar Micrófono
              </button>
            ) : (
              <button
                type="button"
                onClick={stopMicTester}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-rose-500/20 border border-rose-500/40 text-rose-300"
              >
                ⏹ Detener Prueba
              </button>
            )}
          </div>

          {micError && <p className="text-xs text-rose-400 font-semibold">{micError}</p>}

          {/* Medidor VU Meter en tiempo real */}
          <div className="bg-[#0B0E14] border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-400">Nivel en vivo: {micDb} dB</span>
              <div className="flex items-center gap-3">
                <span className="text-cyan-400">Pico máximo: {micPeakDb} dB</span>
                {micActive && (
                  <button
                    type="button"
                    onClick={() => setMicPeakDb(-60)}
                    className="text-[11px] text-slate-500 hover:text-white underline"
                  >
                    Reset pico
                  </button>
                )}
              </div>
            </div>

            <div className="w-full h-7 bg-slate-900 rounded-xl overflow-hidden p-1 border border-slate-800 relative">
              <div
                className={`h-full rounded-lg transition-all duration-75 ${
                  micDb > -4
                    ? 'bg-rose-500'
                    : micDb >= -18
                    ? 'bg-emerald-400'
                    : 'bg-slate-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(2, ((micDb + 60) / 60) * 100))}%` }}
              />
            </div>

            <div className="flex justify-between text-[10px] font-bold text-slate-500">
              <span>-60 dB (Silencio / Ruido)</span>
              <span className="text-emerald-400">-12 dB a -6 dB (ZONA DULCE VOZ)</span>
              <span className="text-rose-400">0 dB (SATURACIÓN)</span>
            </div>
          </div>

          {/* Grabación rápida de 5 segundos y diagnóstico */}
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <button
              type="button"
              disabled={!micActive || micRecording5s}
              onClick={runMic5SecTest}
              className="w-full sm:w-auto px-5 py-3 rounded-xl text-xs font-black bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-40 transition"
            >
              {micRecording5s
                ? '⏺ Grabando 5s... ¡Habla normal!'
                : '⏺ Grabar Prueba de 5s y Analizar'}
            </button>

            {micTestAudioUrl && (
              <audio controls src={micTestAudioUrl} className="h-9 flex-1 w-full" />
            )}
          </div>

          {micDiagnosis && (
            <div className="space-y-4">
              <div className="bg-[#0B0E14] border border-cyan-500/30 rounded-xl p-4 text-xs text-slate-200 font-medium leading-relaxed">
                {micDiagnosis}
              </div>

              {/* Guía rápida de filtros OBS según el resultado */}
              <div className="bg-[#0B0E14] border border-slate-800 rounded-xl p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-violet-400">
                  🎛️ Cadena Recomendada en OBS (Clic derecho en Mic/Aux → Filtros)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-[#141926] border border-slate-800 rounded-lg p-3">
                    <strong className="text-cyan-300 block mb-1">1. Supresión de ruido</strong>
                    <span className="text-slate-400 text-[11px]">
                      Método <strong>RNNoise</strong>: elimina ventiladores y teclado sin cortar tu voz.
                    </span>
                  </div>
                  <div className="bg-[#141926] border border-slate-800 rounded-lg p-3">
                    <strong className="text-cyan-300 block mb-1">2. Compresor</strong>
                    <span className="text-slate-400 text-[11px]">
                      Relación <strong>3:1</strong>, Umbral <strong>-18 dB</strong>: nivela cuando hablas bajo o alto.
                    </span>
                  </div>
                  <div className="bg-[#141926] border border-slate-800 rounded-lg p-3">
                    <strong className="text-cyan-300 block mb-1">3. Limitador</strong>
                    <span className="text-slate-400 text-[11px]">
                      Umbral <strong>-3 dB</strong>: evita que un grito o susto sature en rojo.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {/* PESTAÑA 10: GENERADOR DE MARCOS DE WEBCAM EN PNG TRANSPARENTE */}
      {activeTab === 'camframe' && (
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#141926] border border-slate-800 rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400">
                1. Configura tu Marco de Cámara
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Descarga un PNG sin fondo listo para colocar justo encima de tu webcam en OBS Studio.
              </p>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Proporción de Webcam</label>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {['16:9', '4:3', '1:1'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setFrameRatio(r)}
                    className={`py-2 rounded-lg font-bold border transition ${
                      frameRatio === r
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-slate-700 bg-[#0B0E14] text-slate-400 hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Estilo del Borde</label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { id: 'neon', label: '⚡ Neón Dual' },
                  { id: 'tech', label: '🎯 Esquinas Tech' },
                  { id: 'minimal', label: '➖ Minimalista' },
                  { id: 'gradient', label: '🌈 Degradado Grueso' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setFrameStyle(s.id)}
                    className={`py-2 px-3 rounded-lg font-semibold border text-left transition ${
                      frameStyle === s.id
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-slate-700 bg-[#0B0E14] text-slate-400 hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Color Principal</label>
                <input
                  type="color"
                  value={frameColor1}
                  onChange={(e) => setFrameColor1(e.target.value)}
                  className="w-full h-9 rounded-lg bg-[#0B0E14] border border-slate-700 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Color Secundario</label>
                <input
                  type="color"
                  value={frameColor2}
                  onChange={(e) => setFrameColor2(e.target.value)}
                  className="w-full h-9 rounded-lg bg-[#0B0E14] border border-slate-700 cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Etiqueta inferior (opcional)
              </label>
              <input
                type="text"
                value={frameLabel}
                onChange={(e) => setFrameLabel(e.target.value)}
                placeholder="@StreamPulse"
                className="w-full bg-[#0B0E14] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <button
              type="button"
              onClick={downloadWebcamFramePng}
              className="w-full py-3 rounded-xl text-xs font-black bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg hover:opacity-95 transition"
            >
              ⬇️ Descargar PNG 100 % Transparente para OBS
            </button>
          </div>

          <div className="lg:col-span-7 bg-[#141926] border border-slate-800 rounded-2xl p-6 flex flex-col items-center justify-center overflow-hidden">
            <span className="text-xs text-slate-400 mb-3">
            Vista previa sobre fondo ajedrezado (el interior es 100 % transparente):
            </span>
            <div
            className="w-full p-4 rounded-xl border border-slate-700 overflow-hidden flex items-center justify-center"
            style={{
                backgroundImage:
                'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0',
            }}
            >
            <canvas
                ref={frameCanvasRef}
                className="max-w-full max-h-[360px] w-auto h-auto mx-auto block"
            />
            </div>
          </div>
        </div>
      )}
      {/* PESTAÑA 11: SIMULADOR Y REDIMENSIONADOR DE EMOTES E INSIGNIAS */}
      {activeTab === 'emotes' && (
        <div className="max-w-5xl mx-auto bg-[#141926] border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-white">
                🧪 Simulador y Redimensionador de Emotes e Insignias
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Comprueba si tu diseño se distingue nítido a 28×28 px o 18×18 px en chat y descarga los 3 tamaños oficiales en PNG.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEmoteType('emote')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                  emoteType === 'emote'
                    ? 'border-cyan-400 bg-cyan-500/20 text-white'
                    : 'border-slate-700 bg-[#0B0E14] text-slate-400 hover:text-white'
                }`}
              >
                😀 Emote (28 / 56 / 112 px)
              </button>
              <button
                type="button"
                onClick={() => setEmoteType('badge')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                  emoteType === 'badge'
                    ? 'border-cyan-400 bg-cyan-500/20 text-white'
                    : 'border-slate-700 bg-[#0B0E14] text-slate-400 hover:text-white'
                }`}
              >
                🛡️ Insignia (18 / 36 / 72 px)
              </button>
            </div>
          </div>

          {/* Subida de archivo */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0B0E14] border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <label className="px-4 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white hover:opacity-95 cursor-pointer transition shadow-lg">
                📁 {emoteDataUrl ? 'Cambiar Imagen' : 'Subir Imagen PNG / JPG'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleEmoteFileUpload}
                  className="hidden"
                />
              </label>
              {emoteFileName && (
                <span className="text-xs text-slate-400 truncate max-w-[240px]">
                  {emoteFileName}
                </span>
              )}
            </div>

            <span className="text-xs text-slate-400">
              {emoteDataUrl
                ? 'Haz clic sobre cualquier tamaño inferior para descargar su PNG.'
                : 'Sube una imagen cuadrada (ej. 500×500 px) con fondo transparente.'}
            </span>
          </div>
          {/* Comparativa Visual de los 3 Tamaños Oficiales antes de descargar */}
          {emoteDataUrl && (
            <div className="bg-[#0B0E14] border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                  Vista Previa a Escala Real (1:1 píxeles)
                </span>
                <span className="text-[11px] text-slate-400">
                  Haz clic en cualquiera para descargarlo
                </span>
              </div>

              <div className="grid grid-cols-3 gap-4 items-end text-center pt-2">
                {(emoteType === 'emote'
                  ? [
                      { sz: 28, desc: 'Chat estándar' },
                      { sz: 56, desc: 'HiDPI / Retina' },
                      { sz: 112, desc: 'Menú emotes' },
                    ]
                  : [
                      { sz: 18, desc: 'Chat estándar' },
                      { sz: 36, desc: 'HiDPI / Retina' },
                      { sz: 72, desc: 'Tarjeta perfil' },
                    ]
                ).map(({ sz, desc }) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => downloadResizedEmote(sz)}
                    className="group flex flex-col items-center justify-end gap-2.5 p-4 rounded-xl bg-[#141926] border border-slate-800 hover:border-cyan-400 transition"
                  >
                    <div className="h-[116px] flex items-center justify-center">
                      <img
                        src={emoteDataUrl}
                        alt={`${sz}x${sz}`}
                        style={{ width: `${sz}px`, height: `${sz}px` }}
                        className="object-contain"
                      />
                    </div>
                    <div>
                      <span className="block text-xs font-black text-white group-hover:text-cyan-300">
                        {sz} × {sz} px
                      </span>
                      <span className="block text-[10px] text-slate-400">{desc}</span>
                      <span className="inline-block mt-1.5 text-[11px] font-bold text-cyan-400">
                        ⬇️ Descargar
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Vista previa simultánea: Modo Oscuro y Modo Claro */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { mode: 'Modo Oscuro (Twitch / Kick)', bg: 'bg-[#18181B]', text: 'text-slate-200' },
              { mode: 'Modo Claro (Twitch / Kick)', bg: 'bg-white', text: 'text-slate-900' },
            ].map((theme) => (
              <div
                key={theme.mode}
                className={`${theme.bg} ${theme.text} rounded-2xl p-5 border border-slate-700 space-y-3`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                  {theme.mode}
                </div>

                <div className="flex items-center gap-1.5 text-xs">
                  {emoteType === 'badge' && (
                    emoteDataUrl ? (
                      <img src={emoteDataUrl} alt="badge" className="w-[18px] h-[18px] object-contain shrink-0" />
                    ) : (
                      <span className="inline-flex items-center justify-center w-[18px] h-[18px] rounded bg-purple-600 text-[10px] text-white font-bold shrink-0">
                        ★
                      </span>
                    )
                  )}
                  <span className="font-bold text-purple-500">ViewerEjemplo:</span>
                  <span>¡Qué buena jugada acaba de salir!</span>
                  {emoteType === 'emote' && (
                    emoteDataUrl ? (
                      <img src={emoteDataUrl} alt="emote" className="w-[28px] h-[28px] object-contain shrink-0" />
                    ) : (
                      <span className="inline-flex items-center justify-center w-[28px] h-[28px] rounded bg-cyan-500/20 text-[11px] font-bold text-cyan-400 shrink-0">
                        28px
                      </span>
                    )
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-xs">
                  {emoteType === 'badge' && (
                    emoteDataUrl ? (
                      <img src={emoteDataUrl} alt="badge" className="w-[18px] h-[18px] object-contain shrink-0" />
                    ) : (
                      <span className="inline-flex items-center justify-center w-[18px] h-[18px] rounded bg-purple-600 text-[10px] text-white font-bold shrink-0">
                        ★
                      </span>
                    )
                  )}
                  <span className="font-bold text-cyan-500">ModDelCanal:</span>
                  <span>¡Vamos con todo hoy!</span>
                  {emoteType === 'emote' && (
                    <span className="inline-flex gap-1 shrink-0">
                      {emoteDataUrl ? (
                        <>
                          <img src={emoteDataUrl} alt="emote" className="w-[28px] h-[28px] object-contain" />
                          <img src={emoteDataUrl} alt="emote" className="w-[28px] h-[28px] object-contain" />
                        </>
                      ) : (
                        <span className="inline-flex items-center justify-center w-[28px] h-[28px] rounded bg-violet-500/20 text-[11px] font-bold text-violet-400">
                          GG
                        </span>
                      )}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* PESTAÑA 12: GENERADOR DE COMANDOS DE BOT Y PANELES ACERCA DE */}
      {activeTab === 'botpanels' && (
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Columna Izquierda: Datos del canal + Generador de Banners */}
          <div className="lg:col-span-5 bg-[#141926] border border-slate-800 rounded-2xl p-5 space-y-5">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-400">
                1. Personaliza los Datos de tu Canal
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Rellena tus datos una vez y copia los comandos listos para Nightbot, StreamElements o Fossabot.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Juego o temática principal</label>
                <input
                  type="text"
                  value={botGame}
                  onChange={(e) => setBotGame(e.target.value)}
                  className="w-full bg-[#0B0E14] border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Horario habitual</label>
                <input
                  type="text"
                  value={botSchedule}
                  onChange={(e) => setBotSchedule(e.target.value)}
                  className="w-full bg-[#0B0E14] border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Enlace de Discord</label>
                <input
                  type="text"
                  value={botDiscord}
                  onChange={(e) => setBotDiscord(e.target.value)}
                  className="w-full bg-[#0B0E14] border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Tus redes sociales</label>
                <input
                  type="text"
                  value={botSocials}
                  onChange={(e) => setBotSocials(e.target.value)}
                  className="w-full bg-[#0B0E14] border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            {/* Generador de Banners PNG 640x160 */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-violet-400">
                  2. Banners para Paneles (640×160 px)
                </h3>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={panelAccent1}
                    onChange={(e) => setPanelAccent1(e.target.value)}
                    className="w-6 h-6 rounded bg-transparent border border-slate-700 cursor-pointer"
                    title="Color principal"
                  />
                  <input
                    type="color"
                    value={panelAccent2}
                    onChange={(e) => setPanelAccent2(e.target.value)}
                    className="w-6 h-6 rounded bg-transparent border border-slate-700 cursor-pointer"
                    title="Color secundario"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {['ACERCA DE MÍ', 'HORARIO', 'REDES SOCIALES', 'REGLAS DEL CHAT'].map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => downloadPanelBanner(label)}
                    className="py-2 px-3 rounded-xl font-bold bg-[#0B0E14] border border-slate-700 text-slate-200 hover:border-cyan-400 text-left transition"
                  >
                    ⬇️ {label}
                  </button>
                ))}
              </div>

              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={panelBannerTitle}
                  onChange={(e) => setPanelBannerTitle(e.target.value)}
                  placeholder="Título personalizado..."
                  className="flex-1 bg-[#0B0E14] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => downloadPanelBanner(panelBannerTitle || 'MI CANAL')}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white"
                >
                  ⬇️ PNG
                </button>
              </div>
            </div>
          </div>

          {/* Columna Derecha: Lista de Comandos Listos para Copiar */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between bg-[#141926] border border-slate-800 px-4 py-3 rounded-2xl">
              <span className="text-xs font-bold text-slate-300">
                Comandos esenciales para tu bot de chat
              </span>
              <span className="text-[11px] text-cyan-400 font-semibold">
                Compatible con Nightbot / StreamElements
              </span>
            </div>

            {generatedBotCommands.map((item) => (
              <div
                key={item.cmd}
                className="bg-[#141926] border border-slate-800 hover:border-slate-700 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
              >
                <div className="space-y-1">
                  <span className="inline-block px-2.5 py-0.5 rounded-lg bg-cyan-500/20 text-cyan-300 font-mono font-bold text-xs border border-cyan-500/30">
                    {item.cmd}
                  </span>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.reply}</p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(item.reply);
                    setBotCopiedCmd(item.cmd);
                    setTimeout(() => setBotCopiedCmd(null), 1800);
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0B0E14] border border-slate-700 text-slate-200 hover:border-cyan-400 shrink-0 transition"
                >
                  {botCopiedCmd === item.cmd ? '✅ ¡Copiado!' : '📋 Copiar Respuesta'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
