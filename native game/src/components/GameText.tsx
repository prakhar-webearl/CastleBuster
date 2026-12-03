import React from 'react';
import { StyleSheet, Text, TextStyle } from 'react-native';

interface GameTextProps {
  children: React.ReactNode;
  style?: TextStyle | TextStyle[];
  numberOfLines?: number;
}

/**
 * Chunky outlined game display text with crisp dark shadow.
 */
export const GameText: React.FC<GameTextProps> = ({ children, style, numberOfLines }) => (
  <Text style={[styles.base, style]} numberOfLines={numberOfLines}>
    {children}
  </Text>
);

const styles = StyleSheet.create({
  base: {
    color: '#F8FAFC',
    fontWeight: '900',
    textShadowColor: '#09090B',
    textShadowOffset: { width: 1.5, height: 1.5 },
    textShadowRadius: 2,
  },
});
