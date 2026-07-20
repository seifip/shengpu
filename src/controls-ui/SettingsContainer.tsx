import React, {
    MouseEvent,
    useState,
    useEffect,
    useMemo,
    useRef,
    useCallback,
} from 'react';
import { createPortal } from 'react-dom';

import { HEATED_METAL_GRADIENT } from '../color-util';
import { PINYIN_SYLLABLES, TONE_GROUPS, SENTENCE_GROUPS, DEFAULT_SYLLABLE, DEFAULT_GENDER, VoiceGender } from '../pinyin-data';
import { RenderParameters } from '../spectrogram-render';

import { Button } from '../components/ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '../components/ui/popover';
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from '../components/ui/command';
import { Separator } from '../components/ui/separator';
import { Switch } from '../components/ui/switch';
import { Dialog, DialogTrigger, DialogContent, DialogClose } from '../components/ui/dialog';
import { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from '../components/ui/tooltip';
import { Kbd } from '../components/ui/kbd';
import { CloseIcon, SettingsIcon, RecordDot } from './icons';
import generateLabelledSlider from './LabelledSlider';

function useMediaQuery(query: string): boolean {
    const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
    useEffect(() => {
        const mql = window.matchMedia(query);
        const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
        mql.addEventListener('change', handler);
        return () => mql.removeEventListener('change', handler);
    }, [query]);
    return matches;
}

const formatHz = (hz: number) => {
    if (hz < 999.5) return `${hz.toPrecision(3)} Hz`;
    return `${(hz / 1000).toPrecision(3)} kHz`;
};

const formatPercentage = (value: number) => {
    if (value * 100 >= 999.5) return `${(value * 100).toPrecision(4)}%`;
    return `${(value * 100).toPrecision(3)}%`;
};

const MALE_VOICE_PRESET = { minFrequency: 50, maxFrequency: 500 };
const FEMALE_VOICE_PRESET = { minFrequency: 80, maxFrequency: 1000 };

const STORAGE_KEY = 'shengpu-settings';

interface SavedSettings {
    selectedSyllable: string;
    voicePreset: VoiceGender;
    sensitivity: number;
    contrast: number;
    zoom: number;
    minFrequency: number;
    maxFrequency: number;
    activePackId: string | null;
    packItemIndex: number;
    playbackRate: number;
    toneColors: boolean;
    bopomofo: boolean;
}

const SPEED_PRESETS = [1.0, 0.75, 0.5] as const;
const SPEED_LABELS: Record<number, string> = { 0.5: '0.5x', 0.75: '0.75x', 1.0: '1x' };

const TONE_MARK_MAP: Record<string, number> = {
    'ā': 1, 'á': 2, 'ǎ': 3, 'à': 4,
    'ē': 1, 'é': 2, 'ě': 3, 'è': 4,
    'ī': 1, 'í': 2, 'ǐ': 3, 'ì': 4,
    'ō': 1, 'ó': 2, 'ǒ': 3, 'ò': 4,
    'ū': 1, 'ú': 2, 'ǔ': 3, 'ù': 4,
    'ǖ': 1, 'ǘ': 2, 'ǚ': 3, 'ǜ': 4,
};

function getToneNumber(syllable: string): number {
    for (const char of syllable) {
        if (char in TONE_MARK_MAP) return TONE_MARK_MAP[char];
    }
    return 0;
}

const TONE_COLORS: Record<number, string> = {
    1: '#f088a8', // pastel pink
    2: '#e8b050', // pastel gold
    3: '#58e090', // pastel mint
    4: '#68b8f8', // pastel blue
    0: '#9ca3af', // gray (neutral)
};

const TONE_UNMARK: Record<string, string> = {
    'ā': 'a', 'á': 'a', 'ǎ': 'a', 'à': 'a',
    'ē': 'e', 'é': 'e', 'ě': 'e', 'è': 'e',
    'ī': 'i', 'í': 'i', 'ǐ': 'i', 'ì': 'i',
    'ō': 'o', 'ó': 'o', 'ǒ': 'o', 'ò': 'o',
    'ū': 'u', 'ú': 'u', 'ǔ': 'u', 'ù': 'u',
    'ǖ': 'ü', 'ǘ': 'ü', 'ǚ': 'ü', 'ǜ': 'ü',
};
const BOPO_INITIALS: Record<string, string> = {
    'b': 'ㄅ', 'p': 'ㄆ', 'm': 'ㄇ', 'f': 'ㄈ',
    'd': 'ㄉ', 't': 'ㄊ', 'n': 'ㄋ', 'l': 'ㄌ',
    'g': 'ㄍ', 'k': 'ㄎ', 'h': 'ㄏ',
    'j': 'ㄐ', 'q': 'ㄑ', 'x': 'ㄒ',
    'zh': 'ㄓ', 'ch': 'ㄔ', 'sh': 'ㄕ', 'r': 'ㄖ',
    'z': 'ㄗ', 'c': 'ㄘ', 's': 'ㄙ',
};
const BOPO_FINALS: Record<string, string> = {
    '': '', 'a': 'ㄚ', 'o': 'ㄛ', 'e': 'ㄜ', 'er': 'ㄦ',
    'ai': 'ㄞ', 'ei': 'ㄟ', 'ao': 'ㄠ', 'ou': 'ㄡ',
    'an': 'ㄢ', 'en': 'ㄣ', 'ang': 'ㄤ', 'eng': 'ㄥ',
    'i': 'ㄧ', 'ia': 'ㄧㄚ', 'io': 'ㄧㄛ', 'ie': 'ㄧㄝ',
    'iao': 'ㄧㄠ', 'iu': 'ㄧㄡ', 'iou': 'ㄧㄡ',
    'ian': 'ㄧㄢ', 'in': 'ㄧㄣ', 'iang': 'ㄧㄤ', 'ing': 'ㄧㄥ', 'iong': 'ㄩㄥ',
    'u': 'ㄨ', 'ua': 'ㄨㄚ', 'uo': 'ㄨㄛ',
    'uai': 'ㄨㄞ', 'ui': 'ㄨㄟ', 'uei': 'ㄨㄟ',
    'uan': 'ㄨㄢ', 'un': 'ㄨㄣ', 'uen': 'ㄨㄣ',
    'uang': 'ㄨㄤ', 'ong': 'ㄨㄥ', 'ueng': 'ㄨㄥ',
    'ü': 'ㄩ', 'üe': 'ㄩㄝ', 'üan': 'ㄩㄢ', 'ün': 'ㄩㄣ',
};

function pinyinToBopomofo(marked: string): string {
    let tone = 0;
    let base = '';
    for (const ch of marked) {
        if (ch in TONE_UNMARK) {
            tone = TONE_MARK_MAP[ch];
            base += TONE_UNMARK[ch];
        } else {
            base += ch;
        }
    }
    base = base.toLowerCase();
    if (base.startsWith('y')) {
        if (base.startsWith('yu')) base = 'ü' + base.slice(2);
        else if (base.startsWith('yi')) base = base.slice(1);
        else base = 'i' + base.slice(1);
    } else if (base.startsWith('w')) {
        if (base.startsWith('wu')) base = base.slice(1);
        else base = 'u' + base.slice(1);
    }
    let initial = '';
    let final = base;
    const two = base.slice(0, 2);
    if (two === 'zh' || two === 'ch' || two === 'sh') {
        initial = two;
        final = base.slice(2);
    } else if (base.length > 0 && 'bpmfdtnlgkhjqxrzcs'.includes(base[0])) {
        initial = base[0];
        final = base.slice(1);
    }
    if ('jqx'.includes(initial) && final.startsWith('u')) {
        final = 'ü' + final.slice(1);
    }
    if (final === 'i' && ['zh', 'ch', 'sh', 'r', 'z', 'c', 's'].includes(initial)) {
        final = '';
    }
    const bopo = (BOPO_INITIALS[initial] || '') + (BOPO_FINALS[final] ?? '');
    return bopo + (tone === 2 ? 'ˊ' : tone === 3 ? 'ˇ' : tone === 4 ? 'ˋ' : '');
}

const SETTING_DEFAULTS: SavedSettings = {
    selectedSyllable: DEFAULT_SYLLABLE,
    voicePreset: DEFAULT_GENDER,
    sensitivity: 0.45,
    contrast: 0.35,
    zoom: 10,
    minFrequency: 50,
    maxFrequency: 800,
    activePackId: 'combo:0',
    packItemIndex: 0,
    playbackRate: 1.0,
    toneColors: true,
    bopomofo: false,
};

function loadSettings(): SavedSettings {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            // Migrate from old sentence-specific pack state
            if (parsed.activePackId === undefined) {
                const s = parsed.selectedSyllable || SETTING_DEFAULTS.selectedSyllable;
                if (s.startsWith('combo:')) {
                    const id = s.slice(6);
                    const gi = TONE_GROUPS.findIndex(g => g.combos.some(c => c.id === id));
                    parsed.activePackId = gi >= 0 ? `combo:${gi}` : 'combo:0';
                    parsed.packItemIndex = gi >= 0 ? TONE_GROUPS[gi].combos.findIndex(c => c.id === id) : 0;
                } else if (s.startsWith('sentence:')) {
                    parsed.activePackId = 'sentence:0';
                    parsed.packItemIndex = 0;
                } else {
                    parsed.activePackId = 'syllable';
                    parsed.packItemIndex = Math.max(0, PINYIN_SYLLABLES.indexOf(s));
                }
                delete parsed.sentenceGroupIndex;
                delete parsed.sentenceIndexInGroup;
            }
            return { ...SETTING_DEFAULTS, ...parsed };
        }
    } catch {}
    return { ...SETTING_DEFAULTS };
}

function saveSettings(partial: Partial<SavedSettings>) {
    try {
        const current = loadSettings();
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...partial }));
    } catch {}
}

export type PlayState = 'stopped' | 'loading-file' | 'loading-mic' | 'playing';

export interface SettingsContainerProps {
    onStopReference: () => void;
    onStopPractice: () => void;
    onClearReference: () => void;
    onClearPractice: () => void;
    onRenderParametersUpdate: (settings: Partial<RenderParameters>) => void;
    onRenderFromMicrophone: () => void;
    onRenderFromFile: (file: ArrayBuffer) => void;
    onLoadPinyinPreset: (syllable: string, gender: VoiceGender, autoPlay?: boolean) => void;
    onReplayReference: () => void;
    onPlaybackRateChange: (rate: number) => void;
}

export type SettingsContainer = (props: SettingsContainerProps) => JSX.Element;

function generateSettingsContainer(): [
    SettingsContainer,
    (playState: PlayState) => void,
    (playState: PlayState) => void,
    (has: boolean) => void
] {
    let setReferencePlayStateExport: ((playState: PlayState) => void) | null = null;
    let setPracticePlayStateExport: ((playState: PlayState) => void) | null = null;
    let setHasReferenceExport: ((has: boolean) => void) | null = null;
    let pendingReferencePlayState: PlayState | null = null;
    let pendingPracticePlayState: PlayState | null = null;
    let pendingHasReference: boolean | null = null;

    const SettingsContainer = ({
        onStopReference,
        onStopPractice,
        onClearPractice,
        onRenderParametersUpdate,
        onRenderFromMicrophone,
        onLoadPinyinPreset,
        onReplayReference,
        onPlaybackRateChange,
    }: SettingsContainerProps) => {
        const saved = useMemo(loadSettings, []);
        const { current: defaultParameters } = useRef({
            sensitivity: saved.sensitivity,
            contrast: saved.contrast,
            zoom: saved.zoom,
            minFrequency: saved.minFrequency,
            maxFrequency: saved.maxFrequency,
        });

        const isMobile = useMediaQuery('(max-width: 800px)');
        const [settingsOpen, setSettingsOpen] = useState(false);
        const [presetKey, setPresetKey] = useState(0);

        const onInnerPaperClick = useCallback((e: MouseEvent) => e.stopPropagation(), []);

        const [referencePlayState, setReferencePlayState] = useState<PlayState>('stopped');
        const [practicePlayState, setPracticePlayState] = useState<PlayState>('stopped');
        const [hasReference, setHasReference] = useState(false);
        const [selectedSyllable, setSelectedSyllable] = useState(saved.selectedSyllable);
        const [voicePreset, setVoicePreset] = useState<VoiceGender>(saved.voicePreset);
        const [comboboxOpen, setComboboxOpen] = useState(false);
        const [activePackId, setActivePackId] = useState<string | null>(saved.activePackId ?? 'combo:0');
        const [packItemIndex, setPackItemIndex] = useState<number>(saved.packItemIndex ?? 0);
        const [playbackRate, setPlaybackRateState] = useState<number>(saved.playbackRate ?? 1.0);
        const [toneColors, setToneColors] = useState<boolean>(saved.toneColors ?? true);
        const [bopomofo, setBopomofo] = useState<boolean>(saved.bopomofo ?? false);
        const [transitionPhase, setTransitionPhase] = useState<'idle' | 'exit' | 'loading' | 'enter'>('idle');
        const transitionSeqRef = useRef(0);
        const transitionMinTimeRef = useRef(0);
        const pendingActionRef = useRef<(() => void) | null>(null);
        const transitionDirRef = useRef<'fwd' | 'bwd'>('fwd');

        interface PackItem {
            value: string;
            primary: string;
            secondary: string;
            primarySegments?: { text: string; tone: number }[];
        }

        const packItems = useMemo((): PackItem[] => {
            if (activePackId === null) return [];
            if (activePackId === 'syllable') {
                const fmt = (s: string) => bopomofo ? pinyinToBopomofo(s) : s;
                return PINYIN_SYLLABLES.map(s => ({ value: s, primary: fmt(s), secondary: '' }));
            }
            const colonIdx = activePackId.indexOf(':');
            if (colonIdx === -1) return [];
            const type = activePackId.slice(0, colonIdx);
            const index = parseInt(activePackId.slice(colonIdx + 1), 10);
            if (type === 'combo') {
                const group = TONE_GROUPS[index];
                if (!group) return [];
                return group.combos.map(c => {
                    // Parse syllable boundaries from id (e.g., "fei1ji1" → lengths [3, 2], tones [1, 1])
                    const lengths: number[] = [];
                    const tones: number[] = [];
                    let len = 0;
                    for (const ch of c.id) {
                        if (ch >= '0' && ch <= '9') {
                            lengths.push(len);
                            tones.push(parseInt(ch, 10));
                            len = 0;
                        } else {
                            len++;
                        }
                    }
                    // Split display pinyin into segments
                    const segments: { text: string; tone: number }[] = [];
                    let offset = 0;
                    for (let i = 0; i < lengths.length; i++) {
                        segments.push({ text: c.pinyin.slice(offset, offset + lengths[i]), tone: tones[i] });
                        offset += lengths[i];
                    }
                    if (offset < c.pinyin.length) {
                        segments.push({ text: c.pinyin.slice(offset), tone: 0 });
                    }
                    const displaySegments = bopomofo
                        ? segments.map(s => ({ text: pinyinToBopomofo(s.text), tone: s.tone }))
                        : segments;
                    return {
                        value: `combo:${c.id}`,
                        primary: bopomofo ? displaySegments.map(s => s.text).join('') : c.pinyin,
                        secondary: `${c.meaning} · ${c.tones}`,
                        primarySegments: displaySegments,
                    };
                });
            }
            if (type === 'sentence') {
                const group = SENTENCE_GROUPS[index];
                if (!group) return [];
                return group.sentences.filter(s => s.gender === voicePreset).map(s => {
                    const tones = s.pinyin.split(' ').map(syl => getToneNumber(syl));
                    return {
                        value: `sentence:${s.id}`,
                        primary: s.chinese,
                        secondary: bopomofo
                            ? s.pinyin.split(' ').map(syl => pinyinToBopomofo(syl)).join(' ')
                            : s.pinyin,
                        primarySegments: [...s.chinese].map((char, i) => ({ text: char, tone: tones[i] ?? 0 })),
                    };
                });
            }
            return [];
        }, [activePackId, voicePreset, bopomofo]);

        const effectiveIndex = packItems.length > 0 ? Math.min(packItemIndex, packItems.length - 1) : 0;
        const currentItem = packItems.length > 0 ? packItems[effectiveIndex] : null;

        const comboboxDisplayLabel = useMemo((): React.ReactNode => {
            const withCount = (label: string, count: number) => (
                <span>{label} <span className="text-muted-foreground text-[0.7em] ml-0.5">{count}</span></span>
            );
            if (activePackId === null) return 'Select...';
            if (activePackId === 'syllable') return withCount('All syllables', PINYIN_SYLLABLES.length);
            const colonIdx = activePackId.indexOf(':');
            if (colonIdx === -1) return 'Select...';
            const type = activePackId.slice(0, colonIdx);
            const index = parseInt(activePackId.slice(colonIdx + 1), 10);
            if (type === 'combo') {
                const group = TONE_GROUPS[index];
                return group ? withCount(group.label, group.combos.length) : 'Select...';
            }
            if (type === 'sentence') {
                const group = SENTENCE_GROUPS[index];
                if (!group) return 'Select...';
                const count = group.sentences.filter(s => s.gender === voicePreset).length;
                return withCount(group.label, count);
            }
            return 'Select...';
        }, [activePackId, voicePreset]);

        const [SensitivitySlider, setSensitivity] = useMemo(generateLabelledSlider, []);
        const [ContrastSlider, setContrast] = useMemo(generateLabelledSlider, []);
        const [ZoomSlider, setZoom] = useMemo(generateLabelledSlider, []);
        const [MinFrequencySlider, setMinFrequency] = useMemo(generateLabelledSlider, []);
        const [MaxFrequencySlider, setMaxFrequency] = useMemo(generateLabelledSlider, []);

        const onSelectPack = useCallback((packId: string) => {
            let firstValue: string | null = null;
            if (packId === 'syllable') {
                if (PINYIN_SYLLABLES.length === 0) return;
                firstValue = PINYIN_SYLLABLES[0];
            } else {
                const colonIdx = packId.indexOf(':');
                if (colonIdx === -1) return;
                const type = packId.slice(0, colonIdx);
                const index = parseInt(packId.slice(colonIdx + 1), 10);
                if (type === 'combo') {
                    const group = TONE_GROUPS[index];
                    if (!group || group.combos.length === 0) return;
                    firstValue = `combo:${group.combos[0].id}`;
                } else if (type === 'sentence') {
                    const group = SENTENCE_GROUPS[index];
                    if (!group) return;
                    const filtered = group.sentences.filter(s => s.gender === voicePreset);
                    if (filtered.length === 0) return;
                    firstValue = `sentence:${filtered[0].id}`;
                } else return;
            }
            if (firstValue === null) return;
            setActivePackId(packId);
            setPackItemIndex(0);
            setSelectedSyllable(firstValue);
            saveSettings({ activePackId: packId, packItemIndex: 0, selectedSyllable: firstValue });
            onLoadPinyinPreset(firstValue, voicePreset);
            setComboboxOpen(false);
        }, [onLoadPinyinPreset, voicePreset]);

        const onNavigate = useCallback((delta: number) => {
            if (packItems.length === 0) return;
            const idx = Math.min(packItemIndex, packItems.length - 1);
            const total = packItems.length;
            const newIndex = ((idx + delta) % total + total) % total;
            setPackItemIndex(newIndex);
            const value = packItems[newIndex].value;
            setSelectedSyllable(value);
            saveSettings({ packItemIndex: newIndex, selectedSyllable: value });
            onLoadPinyinPreset(value, voicePreset);
        }, [packItems, packItemIndex, onLoadPinyinPreset, voicePreset]);

        const onShuffle = useCallback(() => {
            if (packItems.length <= 1) return;
            const idx = Math.min(packItemIndex, packItems.length - 1);
            const total = packItems.length;
            let newIndex: number;
            do {
                newIndex = Math.floor(Math.random() * total);
            } while (newIndex === idx);
            setPackItemIndex(newIndex);
            const value = packItems[newIndex].value;
            setSelectedSyllable(value);
            saveSettings({ packItemIndex: newIndex, selectedSyllable: value });
            onLoadPinyinPreset(value, voicePreset);
        }, [packItems, packItemIndex, onLoadPinyinPreset, voicePreset]);

        const triggerItemTransition = useCallback((action: () => void, dir: 'fwd' | 'bwd' = 'fwd') => {
            const seq = ++transitionSeqRef.current;
            transitionDirRef.current = dir;
            pendingActionRef.current = action;
            setTransitionPhase('exit');
            transitionMinTimeRef.current = Date.now() + 300;
            // After exit animation, execute the action and enter loading
            window.setTimeout(() => {
                if (transitionSeqRef.current !== seq) return;
                if (pendingActionRef.current) {
                    pendingActionRef.current();
                    pendingActionRef.current = null;
                }
                setTransitionPhase('loading');
            }, 180);
        }, []);

        // When audio starts playing, transition from loading → enter → idle
        useEffect(() => {
            if (transitionPhase !== 'loading') return;
            if (referencePlayState !== 'playing') return;
            const seq = transitionSeqRef.current;
            const remaining = Math.max(0, transitionMinTimeRef.current - Date.now());
            const t = window.setTimeout(() => {
                if (transitionSeqRef.current !== seq) return;
                setTransitionPhase('enter');
                window.setTimeout(() => {
                    if (transitionSeqRef.current !== seq) return;
                    setTransitionPhase('idle');
                }, 220);
            }, remaining);
            return () => clearTimeout(t);
        }, [transitionPhase, referencePlayState]);

        const onCycleSpeed = useCallback(() => {
            const currentIdx = SPEED_PRESETS.findIndex(r => Math.abs(r - playbackRate) < 0.01);
            const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % SPEED_PRESETS.length;
            const nextRate = SPEED_PRESETS[nextIdx];
            setPlaybackRateState(nextRate);
            saveSettings({ playbackRate: nextRate });
            onPlaybackRateChange(nextRate);
        }, [playbackRate, onPlaybackRateChange]);

        const onPlayMicrophoneClick = useCallback(() => {
            setPracticePlayState('loading-mic');
            onRenderFromMicrophone();
        }, [onRenderFromMicrophone]);
        const onStopReferenceClick = useCallback(() => {
            onStopReference();
            setReferencePlayState('stopped');
        }, [onStopReference]);
        const onReplayClick = useCallback(() => {
            setReferencePlayState('loading-file');
            onReplayReference();
        }, [onReplayReference]);
        const onStopPracticeClick = useCallback(() => {
            onStopPractice();
            setPracticePlayState('stopped');
        }, [onStopPractice]);
        const onSensitivityChange = useCallback(
            (value: number) => {
                defaultParameters.sensitivity = value;
                saveSettings({ sensitivity: value });
                const scaledValue = 10 ** (value * 3) - 1;
                onRenderParametersUpdate({ sensitivity: scaledValue });
                setSensitivity(formatPercentage(value));
            },
            [onRenderParametersUpdate, setSensitivity]
        );
        const onContrastChange = useCallback(
            (value: number) => {
                defaultParameters.contrast = value;
                saveSettings({ contrast: value });
                const scaledValue = 10 ** (value * 6) - 1;
                onRenderParametersUpdate({ contrast: scaledValue });
                setContrast(formatPercentage(value));
            },
            [onRenderParametersUpdate, setContrast]
        );
        const onZoomChange = useCallback(
            (value: number) => {
                defaultParameters.zoom = value;
                saveSettings({ zoom: value });
                onRenderParametersUpdate({ zoom: value });
                setZoom(formatPercentage(value));
            },
            [onRenderParametersUpdate, setZoom]
        );
        const onMinFreqChange = useCallback(
            (value: number) => {
                defaultParameters.minFrequency = value;
                saveSettings({ minFrequency: value });
                onRenderParametersUpdate({ minFrequencyHz: value });
                setMinFrequency(formatHz(value));
            },
            [onRenderParametersUpdate, setMinFrequency]
        );
        const onMaxFreqChange = useCallback(
            (value: number) => {
                defaultParameters.maxFrequency = value;
                saveSettings({ maxFrequency: value });
                onRenderParametersUpdate({ maxFrequencyHz: value });
                setMaxFrequency(formatHz(value));
            },
            [onRenderParametersUpdate, setMaxFrequency]
        );

        const applyPreset = useCallback(
            (preset: { minFrequency: number; maxFrequency: number }) => {
                defaultParameters.minFrequency = preset.minFrequency;
                defaultParameters.maxFrequency = preset.maxFrequency;
                saveSettings({ minFrequency: preset.minFrequency, maxFrequency: preset.maxFrequency });
                onRenderParametersUpdate({
                    minFrequencyHz: preset.minFrequency,
                    maxFrequencyHz: preset.maxFrequency,
                });
                setMinFrequency(formatHz(preset.minFrequency));
                setMaxFrequency(formatHz(preset.maxFrequency));
                setPresetKey((k) => k + 1);
            },
            [onRenderParametersUpdate, setMinFrequency, setMaxFrequency]
        );

        useEffect(() => {
            setReferencePlayStateExport = setReferencePlayState;
            setPracticePlayStateExport = setPracticePlayState;
            setHasReferenceExport = setHasReference;

            // External callbacks may fire before this component mounts (async audio loads, etc).
            // Buffer early state updates and apply them on mount to avoid hard crashes.
            if (pendingReferencePlayState !== null) {
                setReferencePlayState(pendingReferencePlayState);
                pendingReferencePlayState = null;
            }
            if (pendingPracticePlayState !== null) {
                setPracticePlayState(pendingPracticePlayState);
                pendingPracticePlayState = null;
            }
            if (pendingHasReference !== null) {
                setHasReference(pendingHasReference);
                pendingHasReference = null;
            }
        }, []);

        // Update all parameters on mount (uses saved values from localStorage)
        useEffect(() => {
            onSensitivityChange(defaultParameters.sensitivity);
            onContrastChange(defaultParameters.contrast);
            onZoomChange(defaultParameters.zoom);
            onMinFreqChange(defaultParameters.minFrequency);
            onMaxFreqChange(defaultParameters.maxFrequency);
            onRenderParametersUpdate({ scale: 'linear' });
            onRenderParametersUpdate({ gradient: HEATED_METAL_GRADIENT });
            onLoadPinyinPreset(saved.selectedSyllable, saved.voicePreset, false);
            onPlaybackRateChange(saved.playbackRate ?? 1.0);
        }, []);

        // Keyboard shortcuts
        useEffect(() => {
            const handler = (e: KeyboardEvent) => {
                if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
                if (comboboxOpen || settingsOpen) return;

                switch (e.code) {
                    case 'ArrowLeft':
                    case 'BracketLeft':
                        e.preventDefault();
                        triggerItemTransition(() => onNavigate(-1), 'bwd');
                        break;
                    case 'ArrowRight':
                    case 'BracketRight':
                        e.preventDefault();
                        triggerItemTransition(() => onNavigate(1), 'fwd');
                        break;
                    case 'Enter':
                        e.preventDefault();
                        if (referencePlayState === 'playing') {
                            onStopReference();
                            setReferencePlayState('stopped');
                        } else if (hasReference && referencePlayState === 'stopped') {
                            setReferencePlayState('loading-file');
                            onReplayReference();
                        }
                        break;
                    case 'Backspace':
                    case 'Delete':
                        e.preventDefault();
                        onStopPractice();
                        setPracticePlayState('stopped');
                        onClearPractice();
                        break;
                }
            };
            window.addEventListener('keydown', handler);
            return () => window.removeEventListener('keydown', handler);
        }, [comboboxOpen, settingsOpen, onNavigate, triggerItemTransition, referencePlayState, hasReference, onStopReference, onReplayReference, onStopPractice, onClearPractice]);

        const content = (
            <>
                <div className="flex justify-center mt-4 mb-6">
                    <video
                        src="shengpu-logo.mp4"
                        className="w-40 h-40 mix-blend-screen"
                        style={{ WebkitMaskImage: 'radial-gradient(circle, black 40%, transparent 70%)', maskImage: 'radial-gradient(circle, black 40%, transparent 70%)' }}
                        autoPlay
                        muted
                        playsInline
                        loop
                    />
                </div>
                <div className="mb-2">
                <Popover open={comboboxOpen} onOpenChange={setComboboxOpen}>
                    <PopoverTrigger asChild>
                        <Button
                            variant="outline"
                            size="sm"
                            fullWidth
                            className="justify-between font-normal normal-case"
                            aria-expanded={comboboxOpen}
                        >
                            {comboboxDisplayLabel}
                            <i className="fa-solid fa-chevron-down text-[0.7em] text-muted-foreground ml-2" aria-hidden="true" />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent>
                        <Command>
                            <CommandInput placeholder="Search..." />
                            <CommandList>
                                <CommandEmpty>No results found.</CommandEmpty>
                                <CommandGroup heading="Tone pairs">
                                    {TONE_GROUPS.map((group, idx) => (
                                        <CommandItem
                                            key={group.label}
                                            value={group.label}
                                            onSelect={() => onSelectPack(`combo:${idx}`)}
                                        >
                                            {activePackId === `combo:${idx}` && (
                                                <i className="fa-solid fa-check text-[0.7em] mr-2" aria-hidden="true" />
                                            )}
                                            {group.label}
                                            <span className="text-muted-foreground text-[0.7em] ml-2">{group.combos.length}</span>
                                        </CommandItem>
                                    ))}
                                </CommandGroup>
                                <CommandGroup heading="Sentences">
                                    {SENTENCE_GROUPS.map((group, idx) => (
                                        <CommandItem
                                            key={group.label}
                                            value={group.label}
                                            onSelect={() => onSelectPack(`sentence:${idx}`)}
                                        >
                                            {activePackId === `sentence:${idx}` && (
                                                <i className="fa-solid fa-check text-[0.7em] mr-2" aria-hidden="true" />
                                            )}
                                            {group.label}
                                            <span className="text-muted-foreground text-[0.7em] ml-2">
                                                {group.sentences.filter(s => s.gender === voicePreset).length}
                                            </span>
                                        </CommandItem>
                                    ))}
                                </CommandGroup>
                                <CommandGroup heading="Syllables">
                                    <CommandItem
                                        value="All syllables"
                                        onSelect={() => onSelectPack('syllable')}
                                    >
                                        {activePackId === 'syllable' && (
                                            <i className="fa-solid fa-check text-[0.7em] mr-2" aria-hidden="true" />
                                        )}
                                        All syllables
                                        <span className="text-muted-foreground text-[0.7em] ml-2">{PINYIN_SYLLABLES.length}</span>
                                    </CommandItem>
                                </CommandGroup>
                            </CommandList>
                        </Command>
                    </PopoverContent>
                </Popover>
                </div>
                {currentItem && (
                    <div className="relative text-center mb-1 py-4">
                        <div
                            style={transitionPhase === 'exit' ? {
                                animation: 'spectro-text-exit 180ms ease-out forwards',
                            } : transitionPhase === 'loading' ? {
                                animation: 'spectro-text-loading 1.5s ease-in-out infinite',
                            } : transitionPhase === 'enter' ? {
                                animation: 'spectro-text-enter 220ms ease-in forwards',
                            } : undefined}
                        >
                            <p className="text-lg m-0">
                                {toneColors && currentItem.primarySegments
                                    ? currentItem.primarySegments.map((seg, i) => (
                                        <span key={i} style={{ color: TONE_COLORS[seg.tone] }}>{seg.text}</span>
                                    ))
                                    : currentItem.primary
                                }
                            </p>
                            {currentItem.secondary && (
                                <p className="text-xs m-0 mt-1 text-muted-foreground">
                                    {currentItem.secondary}
                                </p>
                            )}
                        </div>
                        {transitionPhase === 'loading' && (
                            <div className="absolute inset-0 pointer-events-none overflow-hidden">
                                <div
                                    className="absolute inset-0"
                                    style={{
                                        background: 'linear-gradient(90deg, transparent 20%, rgba(200, 220, 255, 0.08) 45%, rgba(255, 255, 255, 0.1) 50%, rgba(200, 220, 255, 0.08) 55%, transparent 80%)',
                                        animation: 'spectro-shimmer 2s ease-in-out infinite',
                                    }}
                                />
                            </div>
                        )}
                    </div>
                )}
                {packItems.length > 0 && (
                    <div className="flex items-center mb-2">
                        <div className="shrink-0 w-7">
                            {referencePlayState === 'loading-file' ? (
                                <Button variant="ghost" size="icon" className="h-7 w-7" disabled>
                                    <i className="fa-solid fa-play text-[0.7em]" aria-hidden="true" />
                                </Button>
                            ) : referencePlayState === 'playing' ? (
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onStopReferenceClick}>
                                    <i className="fa-solid fa-stop text-[0.7em]" aria-hidden="true" />
                                </Button>
                            ) : (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-7 w-7"
                                            onClick={onReplayClick}
                                            disabled={!hasReference || referencePlayState !== 'stopped'}
                                        >
                                            <i className="fa-solid fa-play text-[0.7em]" aria-hidden="true" />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <span className="inline-flex items-center">Play <Kbd keys={['Enter']} /></span>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                        </div>
                        <div className="flex-1 flex items-center justify-center gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" className="shrink-0 h-7 w-7" onClick={() => triggerItemTransition(() => onNavigate(-1), 'bwd')}>
                                        <i className="fa-solid fa-chevron-left text-[0.7em]" aria-hidden="true" />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <span className="inline-flex items-center">Previous <Kbd keys={['[']} /></span>
                                </TooltipContent>
                            </Tooltip>
                            <span className="text-xs text-muted-foreground tabular-nums">
                                {effectiveIndex + 1} / {packItems.length}
                            </span>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" className="shrink-0 h-7 w-7" onClick={() => triggerItemTransition(() => onNavigate(1), 'fwd')}>
                                        <i className="fa-solid fa-chevron-right text-[0.7em]" aria-hidden="true" />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <span className="inline-flex items-center">Next <Kbd keys={[']']} /></span>
                                </TooltipContent>
                            </Tooltip>
                            <Button variant="ghost" size="icon" className="shrink-0 h-7 w-7" onClick={() => triggerItemTransition(() => onShuffle())}>
                                <i className="fa-solid fa-shuffle text-[0.7em]" aria-hidden="true" />
                            </Button>
                        </div>
                        <Button
                            variant="ghost"
                            className="shrink-0 h-7 min-w-0 px-2 text-[0.7rem] text-muted-foreground"
                            onClick={onCycleSpeed}
                        >
                            {SPEED_LABELS[playbackRate]}
                        </Button>
                    </div>
                )}

                <div className="flex-1" />

                <div className="relative mt-6 mb-2">
                    {practicePlayState === 'playing' ? (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    fullWidth
                                    onClick={onStopPracticeClick}
                                    className="spectro-recording-btn h-16 bg-[rgba(229,57,53,0.1)] border border-[rgba(229,57,53,0.3)] hover:bg-[rgba(229,57,53,0.2)]"
                                >
                                    <RecordDot pulsing /> Recording
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                                <span className="inline-flex items-center">Stop recording <Kbd keys={['Space']} /></span>
                            </TooltipContent>
                        </Tooltip>
                    ) : (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button variant="outline" fullWidth onClick={onPlayMicrophoneClick} className="h-16 bg-white/5 backdrop-blur-sm border-white/20 hover:bg-white/10">
                                    <RecordDot pulsing={practicePlayState === 'loading-mic'} /> Record
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                                <span className="inline-flex items-center">Record your voice <Kbd keys={['Space']} /></span>
                            </TooltipContent>
                        </Tooltip>
                    )}
                </div>
            </>
        );

        const settingsPopoverContent = (
            <>
                <p className="m-0 mb-2 opacity-40 text-[0.6rem] uppercase tracking-[0.08em]">
                    Voice preset
                </p>
                <div className="flex gap-2 mb-4">
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant={voicePreset === 'male' ? 'default' : 'outline'}
                                size="sm"
                                fullWidth
                                onClick={() => {
                                    setVoicePreset('male');
                                    saveSettings({ voicePreset: 'male' });
                                    applyPreset(MALE_VOICE_PRESET);
                                    if (activePackId !== null && activePackId.startsWith('sentence:')) {
                                        const idx = parseInt(activePackId.split(':')[1], 10);
                                        const group = SENTENCE_GROUPS[idx];
                                        if (group) {
                                            const filtered = group.sentences.filter(s => s.gender === 'male');
                                            if (filtered.length > 0) {
                                                setPackItemIndex(0);
                                                setSelectedSyllable(`sentence:${filtered[0].id}`);
                                                saveSettings({ packItemIndex: 0, selectedSyllable: `sentence:${filtered[0].id}` });
                                                onLoadPinyinPreset(`sentence:${filtered[0].id}`, 'male');
                                                return;
                                            }
                                        }
                                    }
                                    onLoadPinyinPreset(selectedSyllable, 'male');
                                }}
                            >
                                Male
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Male voice pitch range (50–500 Hz)</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant={voicePreset === 'female' ? 'default' : 'outline'}
                                size="sm"
                                fullWidth
                                onClick={() => {
                                    setVoicePreset('female');
                                    saveSettings({ voicePreset: 'female' });
                                    applyPreset(FEMALE_VOICE_PRESET);
                                    if (activePackId !== null && activePackId.startsWith('sentence:')) {
                                        const idx = parseInt(activePackId.split(':')[1], 10);
                                        const group = SENTENCE_GROUPS[idx];
                                        if (group) {
                                            const filtered = group.sentences.filter(s => s.gender === 'female');
                                            if (filtered.length > 0) {
                                                setPackItemIndex(0);
                                                setSelectedSyllable(`sentence:${filtered[0].id}`);
                                                saveSettings({ packItemIndex: 0, selectedSyllable: `sentence:${filtered[0].id}` });
                                                onLoadPinyinPreset(`sentence:${filtered[0].id}`, 'female');
                                                return;
                                            }
                                        }
                                    }
                                    onLoadPinyinPreset(selectedSyllable, 'female');
                                }}
                            >
                                Female
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Female voice pitch range (80–1000 Hz)</TooltipContent>
                    </Tooltip>
                </div>

                <Separator className="mb-4" />

                <SensitivitySlider
                    key={`sensitivity-${presetKey}`}
                    nameLabelId="sensitivity-slider-label"
                    nameLabel="Brightness"
                    min={0}
                    max={1}
                    step={0.001}
                    defaultValue={defaultParameters.sensitivity}
                    onChange={onSensitivityChange}
                />
                <ContrastSlider
                    key={`contrast-${presetKey}`}
                    nameLabelId="contrast-slider-label"
                    nameLabel="Contrast"
                    min={0}
                    max={1}
                    step={0.001}
                    defaultValue={defaultParameters.contrast}
                    onChange={onContrastChange}
                />
                <ZoomSlider
                    key={`zoom-${presetKey}`}
                    nameLabelId="zoom-slider-label"
                    nameLabel="Time stretch"
                    min={1}
                    max={50}
                    step={0.01}
                    defaultValue={defaultParameters.zoom}
                    onChange={onZoomChange}
                />
                <MinFrequencySlider
                    key={`min-freq-${presetKey}`}
                    nameLabelId="min-freq-slider-label"
                    nameLabel="Lower pitch"
                    min={0}
                    max={2000}
                    step={1}
                    defaultValue={defaultParameters.minFrequency}
                    onChange={onMinFreqChange}
                />
                <MaxFrequencySlider
                    key={`max-freq-${presetKey}`}
                    nameLabelId="max-freq-slider-label"
                    nameLabel="Upper pitch"
                    min={0}
                    max={2000}
                    step={1}
                    defaultValue={defaultParameters.maxFrequency}
                    onChange={onMaxFreqChange}
                />

                <Separator className="my-4" />

                <div className="flex items-center justify-between py-1">
                    <label htmlFor="tone-colors-switch" className="text-xs">Tone colors</label>
                    <Switch
                        id="tone-colors-switch"
                        checked={toneColors}
                        onCheckedChange={(v) => { setToneColors(v); saveSettings({ toneColors: v }); }}
                    />
                </div>
                <div className="flex items-center justify-between py-1">
                    <label htmlFor="bopomofo-switch" className="text-xs">Bopomofo</label>
                    <Switch
                        id="bopomofo-switch"
                        checked={bopomofo}
                        onCheckedChange={(v) => { setBopomofo(v); saveSettings({ bopomofo: v }); }}
                    />
                </div>
            </>
        );

        const settingsFloatingRoot = document.getElementById('settings-floating-root');

        const settingsFloatingPortal = settingsFloatingRoot
            ? createPortal(
                  <Popover>
                      <PopoverTrigger asChild>
                          <button
                              className="floating-btn"
                              data-tooltip="Settings"
                              style={{ cursor: 'default' }}
                          >
                              <i className="fa-solid fa-gear" aria-hidden="true" />
                          </button>
                      </PopoverTrigger>
                      <PopoverContent
                          side="top"
                          align="center"
                          sideOffset={8}
                          className="w-[260px] max-h-[70vh] overflow-y-auto p-4"
                      >
                          {settingsPopoverContent}
                      </PopoverContent>
                  </Popover>,
                  settingsFloatingRoot
              )
            : null;

        return (
            <TooltipProvider delayDuration={400}>
            <div className="flex flex-col min-h-full">
                {isMobile ? (
                    <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
                        <DialogTrigger asChild>
                            <Button
                                size="lg"
                                className="rounded-t-2xl rounded-b-none px-6 py-3"
                            >
                                <SettingsIcon /> Settings
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <div
                                className="rounded-t-2xl max-w-[300px] p-4 mx-auto mt-4 bg-[rgba(34,34,34,0.5)] backdrop-blur-2xl"
                                onClick={onInnerPaperClick}
                            >
                                <div className="flex items-center gap-2 mb-2">
                                    <DialogClose asChild>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="-ml-3 -my-3 w-12 h-12"
                                            aria-label="close"
                                        >
                                            <CloseIcon />
                                        </Button>
                                    </DialogClose>
                                    <span className="text-base font-normal leading-[1.75] tracking-[0.00938em]">
                                        Settings
                                    </span>
                                </div>
                                {content}
                                <Separator className="my-4" />
                                {settingsPopoverContent}
                            </div>
                        </DialogContent>
                    </Dialog>
                ) : (
                    content
                )}
            </div>
            {!isMobile && settingsFloatingPortal}
            </TooltipProvider>
        );
    };

    return [
        SettingsContainer,
        (playState) => {
            if (setReferencePlayStateExport !== null) {
                setReferencePlayStateExport(playState);
            } else {
                pendingReferencePlayState = playState;
            }
        },
        (playState) => {
            if (setPracticePlayStateExport !== null) {
                setPracticePlayStateExport(playState);
            } else {
                pendingPracticePlayState = playState;
            }
        },
        (has) => {
            if (setHasReferenceExport !== null) {
                setHasReferenceExport(has);
            } else {
                pendingHasReference = has;
            }
        },
    ];
}

export default generateSettingsContainer;
