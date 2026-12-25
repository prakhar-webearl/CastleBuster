import React from 'react';
import {
  Pressable,
  TouchableOpacity as RNTouchableOpacity,
  type PressableProps,
  type TouchableOpacityProps,
} from 'react-native';
import { playSfx, type SfxName } from '../audio/sfx';

/**
 * `TouchableOpacity` / `Pressable` drop-in replacements that play the UI tap
 * sound, so every button in the app is audible without touching 100 call sites.
 *
 * Pass `sound` to give one button a different cue (the BATTLE button, for
 * example); everything else plays the default tap.
 */

interface SoundProp {
  sound?: SfxName;
}

export function TouchableOpacity({
  onPress,
  disabled,
  sound,
  ...rest
}: TouchableOpacityProps & SoundProp & { ref?: React.Ref<React.ComponentRef<typeof RNTouchableOpacity>> }) {
  const handlePress = React.useCallback<NonNullable<TouchableOpacityProps['onPress']>>(
    (event) => {
      if (!disabled) playSfx(sound ?? 'tap');
      onPress?.(event);
    },
    [disabled, onPress, sound]
  );

  return <RNTouchableOpacity {...rest} disabled={disabled} onPress={onPress ? handlePress : undefined} />;
}

export function SoundPressable({ onPress, disabled, sound, ...rest }: PressableProps & SoundProp) {
  const handlePress = React.useCallback<NonNullable<PressableProps['onPress']>>(
    (event) => {
      if (!disabled) playSfx(sound ?? 'tap');
      onPress?.(event);
    },
    [disabled, onPress, sound]
  );

  return <Pressable {...rest} disabled={disabled} onPress={onPress ? handlePress : undefined} />;
}
