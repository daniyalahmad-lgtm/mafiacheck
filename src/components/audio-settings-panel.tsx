import { Headphones, Mic, Music2, Volume2 } from 'lucide-react';
import { Slider } from './ui/slider';
import { Switch } from './ui/switch';
import { Card, CardDescription, CardTitle } from './ui/card';
import type { AudioSettings } from '../types/game';

interface AudioSettingsPanelProps {
  settings: AudioSettings;
  onChange: (updates: Partial<AudioSettings>) => void;
  onSpeakerTest: () => void;
  onMicrophoneTest: () => void;
}

const toPercent = (value: number) => `${Math.round(value * 100)}%`;

export const AudioSettingsPanel = ({
  settings,
  onChange,
  onSpeakerTest,
  onMicrophoneTest,
}: AudioSettingsPanelProps) => (
  <Card className="space-y-4">
    <div className="flex items-center gap-2">
      <Headphones className="h-4 w-4 text-zinc-300" />
      <CardTitle>Command Audio Suite</CardTitle>
    </div>
    <CardDescription>
      Your personal mix profile is stored locally on this device and restored on reconnect.
    </CardDescription>

    <div className="space-y-3">
      <label className="block text-xs uppercase tracking-wider text-zinc-400">
        Master Mix <span className="ml-1 text-zinc-500">{toPercent(settings.masterVolume)}</span>
      </label>
      <Slider value={settings.masterVolume} onChange={(value) => onChange({ masterVolume: value })} />
    </div>

    <div className="space-y-3">
      <label className="block text-xs uppercase tracking-wider text-zinc-400">
        <Music2 className="mr-1 inline h-3.5 w-3.5" />
        Score Bed <span className="ml-1 text-zinc-500">{toPercent(settings.musicVolume)}</span>
      </label>
      <Slider value={settings.musicVolume} onChange={(value) => onChange({ musicVolume: value })} />
    </div>

    <div className="space-y-3">
      <label className="block text-xs uppercase tracking-wider text-zinc-400">
        <Volume2 className="mr-1 inline h-3.5 w-3.5" />
        Narrator Channel <span className="ml-1 text-zinc-500">{toPercent(settings.narratorVolume)}</span>
      </label>
      <Slider value={settings.narratorVolume} onChange={(value) => onChange({ narratorVolume: value })} />
    </div>

    <div className="space-y-3">
      <label className="block text-xs uppercase tracking-wider text-zinc-400">
        FX Layer <span className="ml-1 text-zinc-500">{toPercent(settings.sfxVolume)}</span>
      </label>
      <Slider value={settings.sfxVolume} onChange={(value) => onChange({ sfxVolume: value })} />
    </div>

    <div className="space-y-3">
      <label className="block text-xs uppercase tracking-wider text-zinc-400">
        <Mic className="mr-1 inline h-3.5 w-3.5" />
        Comms Channel <span className="ml-1 text-zinc-500">{toPercent(settings.voiceChatVolume)}</span>
      </label>
      <Slider value={settings.voiceChatVolume} onChange={(value) => onChange({ voiceChatVolume: value })} />
    </div>

    <div className="grid gap-2 text-xs text-zinc-300">
      <label className="flex items-center justify-between rounded-xl border border-zinc-700/70 bg-zinc-900/70 px-3 py-2">
        Disable score bed
        <Switch checked={settings.muteMusic} onCheckedChange={(checked) => onChange({ muteMusic: checked })} />
      </label>
      <label className="flex items-center justify-between rounded-xl border border-zinc-700/70 bg-zinc-900/70 px-3 py-2">
        Disable FX layer
        <Switch checked={settings.muteSfx} onCheckedChange={(checked) => onChange({ muteSfx: checked })} />
      </label>
      <label className="flex items-center justify-between rounded-xl border border-zinc-700/70 bg-zinc-900/70 px-3 py-2">
        Mute narrator channel
        <Switch
          checked={settings.disableNarrator}
          onCheckedChange={(checked) => onChange({ disableNarrator: checked })}
        />
      </label>
      <label className="flex items-center justify-between rounded-xl border border-zinc-700/70 bg-zinc-900/70 px-3 py-2">
        Push-to-talk protocol (future)
        <Switch checked={false} onCheckedChange={() => undefined} disabled />
      </label>
    </div>

    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        onClick={onMicrophoneTest}
        className="rounded-xl border border-zinc-700/70 bg-zinc-900/70 px-3 py-2 text-xs text-zinc-200 transition hover:border-zinc-500"
      >
        Mic Test
      </button>
      <button
        type="button"
        onClick={onSpeakerTest}
        className="rounded-xl border border-zinc-700/70 bg-zinc-900/70 px-3 py-2 text-xs text-zinc-200 transition hover:border-zinc-500"
      >
        Speaker Test
      </button>
    </div>
  </Card>
);

