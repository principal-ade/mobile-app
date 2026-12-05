import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { botColor } from './types';

/** A Bot has no picture in OpenBot's API, so it gets its initial on a colour of its own. */
export function BotAvatar({ id, name, size = 44 }: { id: string; name: string; size?: number }) {
  const color = botColor(id);
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: `${color}26`,
          borderColor: `${color}80`,
        },
      ]}
    >
      <Text style={{ color, fontSize: size * 0.42, fontWeight: '700' }}>
        {name.trim().charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
