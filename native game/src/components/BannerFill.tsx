import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Banner } from '../features/banners';

/** A banner's colours or picture, filling the card it is put in (first, under everything else). */
export const BannerFill: React.FC<{ banner: Banner; radius: number }> = ({ banner, radius }) => (
  <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]} pointerEvents="none">
    <LinearGradient colors={banner.colors} start={{ x: 0, y: 0 }} end={banner.across ? { x: 1, y: 0 } : { x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
    {banner.image ? <Image source={banner.image} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : null}
  </View>
);
