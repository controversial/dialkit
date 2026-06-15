import { useState, useContext, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { DialStore, ControlMeta, PanelConfig, SpringConfig, TransitionConfig } from '../store/DialStore';
import { ShortcutContext } from './ShortcutListener';
import { ICON_CLIPBOARD, ICON_CHECK, ICON_ADD_PRESET } from '../icons';
import { Folder } from './Folder';
import { Slider } from './Slider';
import { Toggle } from './Toggle';
import { SpringControl } from './SpringControl';
import { TransitionControl } from './TransitionControl';
import { TextControl } from './TextControl';
import { SelectControl } from './SelectControl';
import { ColorControl } from './ColorControl';
import { PresetManager } from './PresetManager';

interface PanelControlsProps {
  panel: PanelConfig;
}

/** Subscribes to a single panel's values and renders its control tree. */
export function PanelControls({ panel }: PanelControlsProps) {
  const shortcutCtx = useContext(ShortcutContext);

  const values = useSyncExternalStore(
    (cb) => DialStore.subscribe(panel.id, cb),
    () => DialStore.getValues(panel.id),
    () => DialStore.getValues(panel.id)
  );

  const renderControl = (control: ControlMeta) => {
    const value = values[control.path];

    switch (control.type) {
      case 'slider':
        return (
          <Slider
            key={control.path}
            label={control.label}
            value={value as number}
            onChange={(v) => DialStore.updateValue(panel.id, control.path, v)}
            min={control.min}
            max={control.max}
            step={control.step}
            shortcut={control.shortcut}
            shortcutActive={shortcutCtx.activePanelId === panel.id && shortcutCtx.activePath === control.path}
          />
        );

      case 'toggle':
        return (
          <Toggle
            key={control.path}
            label={control.label}
            checked={value as boolean}
            onChange={(v) => DialStore.updateValue(panel.id, control.path, v)}
            shortcut={control.shortcut}
            shortcutActive={shortcutCtx.activePanelId === panel.id && shortcutCtx.activePath === control.path}
          />
        );

      case 'spring':
        return (
          <SpringControl
            key={control.path}
            panelId={panel.id}
            path={control.path}
            label={control.label}
            spring={value as SpringConfig}
            onChange={(v) => DialStore.updateValue(panel.id, control.path, v)}
          />
        );

      case 'transition':
        return (
          <TransitionControl
            key={control.path}
            panelId={panel.id}
            path={control.path}
            label={control.label}
            value={value as TransitionConfig}
            onChange={(v) => DialStore.updateValue(panel.id, control.path, v)}
          />
        );

      case 'folder':
        return (
          <Folder key={control.path} title={control.label} defaultOpen={control.defaultOpen ?? true}>
            {control.children?.map(renderControl)}
          </Folder>
        );

      case 'text':
        return (
          <TextControl
            key={control.path}
            label={control.label}
            value={value as string}
            onChange={(v) => DialStore.updateValue(panel.id, control.path, v)}
            placeholder={control.placeholder}
          />
        );

      case 'select':
        return (
          <SelectControl
            key={control.path}
            label={control.label}
            value={value as string}
            options={control.options ?? []}
            onChange={(v) => DialStore.updateValue(panel.id, control.path, v)}
          />
        );

      case 'color':
        return (
          <ColorControl
            key={control.path}
            label={control.label}
            value={value as string}
            onChange={(v) => DialStore.updateValue(panel.id, control.path, v)}
          />
        );

      case 'action':
        return (
          <button
            key={control.path}
            className="dialkit-button"
            onClick={() => DialStore.triggerAction(panel.id, control.path)}
          >
            {control.label}
          </button>
        );

      default:
        return null;
    }
  };

  return <>{panel.controls.map(renderControl)}</>;
}

interface PanelProps {
  panels: PanelConfig[];
  defaultOpen?: boolean;
  inline?: boolean;
  /** Overrides the root header title when more than one panel is shown. */
  title?: string;
}

export function Panel({ panels, defaultOpen = true, inline = false, title }: PanelProps) {
  const [copied, setCopied] = useState(false);
  const single = panels.length === 1 ? panels[0] : null;

  // Subscribe only when there is exactly one panel so presets re-render on change.
  // With multiple panels each PanelControls instance subscribes for itself.
  useSyncExternalStore(
    (cb) => (single ? DialStore.subscribe(single.id, cb) : () => {}),
    () => (single ? DialStore.getValues(single.id) : null),
    () => (single ? DialStore.getValues(single.id) : null)
  );

  const presets = single ? DialStore.getPresets(single.id) : [];
  const activePresetId = single ? DialStore.getActivePresetId(single.id) : null;

  const handleAddPreset = () => {
    if (!single) return;
    const nextNum = presets.length + 2;
    DialStore.savePreset(single.id, `Version ${nextNum}`);
  };

  const handleCopy = () => {
    const sections = panels
      .map((p) => {
        const jsonStr = JSON.stringify(DialStore.getValues(p.id), null, 2);
        return `"${p.name}":\n\n\`\`\`json\n${jsonStr}\n\`\`\``;
      })
      .join('\n\n');

    const subject = single ? `"${single.name}"` : `${panels.length} panels`;
    const instruction = `Update the useDialKit configuration for ${subject} with these values:\n\n${sections}\n\nApply these values as the new defaults in the useDialKit call${single ? '' : 's'}.`;

    navigator.clipboard.writeText(instruction);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const toolbar = (
    <>
      {single && (
        <motion.button
          className="dialkit-toolbar-add"
          onClick={handleAddPreset}
          title="Add preset"
          whileTap={{ scale: 0.9 }}
          transition={{ type: 'spring', visualDuration: 0.15, bounce: 0.3 }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {ICON_ADD_PRESET.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </svg>
        </motion.button>
      )}

      {single && (
        <PresetManager
          panelId={single.id}
          presets={presets}
          activePresetId={activePresetId}
          onAdd={handleAddPreset}
        />
      )}

      <motion.button
        className="dialkit-toolbar-add"
        onClick={handleCopy}
        title="Copy parameters"
        whileTap={{ scale: 0.9 }}
        transition={{ type: 'spring', visualDuration: 0.15, bounce: 0.3 }}
      >
        <span style={{ position: 'relative', width: 16, height: 16 }}>
          <AnimatePresence initial={false} mode="wait">
            {copied ? (
              <motion.svg
                key="check"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ position: 'absolute', inset: 0, width: 16, height: 16, color: 'var(--dial-text-label)' }}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                transition={{ duration: 0.08 }}
              >
                <path d={ICON_CHECK} />
              </motion.svg>
            ) : (
              <motion.svg
                key="clipboard"
                viewBox="0 0 24 24"
                fill="none"
                style={{ position: 'absolute', inset: 0, width: 16, height: 16, color: 'var(--dial-text-label)' }}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                transition={{ duration: 0.08 }}
              >
                <path d={ICON_CLIPBOARD.board} stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
                <path d={ICON_CLIPBOARD.sparkle} fill="currentColor"/>
                <path d={ICON_CLIPBOARD.body} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </motion.svg>
            )}
          </AnimatePresence>
        </span>
      </motion.button>

    </>
  );

  const rootTitle = title ?? (single ? single.name : panels.map((p) => p.name).join(' / '));

  const body = single ? (
    <PanelControls panel={single} />
  ) : (
    panels.map((p) => (
      <Folder key={p.id} title={p.name} defaultOpen>
        <PanelControls panel={p} />
      </Folder>
    ))
  );

  return (
    <div className="dialkit-panel-wrapper">
      <Folder title={rootTitle} defaultOpen={defaultOpen} isRoot={true} inline={inline} toolbar={toolbar}>
        {body}
      </Folder>
    </div>
  );
}
