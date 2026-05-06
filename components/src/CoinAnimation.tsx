// @ts-nocheck
import React, { useRef, useEffect } from 'react';
import { View, Image, Animated, Easing, StyleSheet, Dimensions } from 'react-native';

const { width: W, height: H } = Dimensions.get('window');
const COIN_IMG = require('../../assets/images/coin.png');
const NUM_COINS = 8;

// Each coin is its own component so animated values are isolated per instance
function Coin({ delay, offsetX, driftX }) {
  const y       = useRef(new Animated.Value(0)).current;
  const x       = useRef(new Animated.Value(offsetX)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const scale   = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(y, {
          toValue: -420,
          duration: 850,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(x, {
          toValue: driftX,
          duration: 850,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0.3,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(300),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();
  }, []);

  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: H * 0.62,
        left: W * 0.42,
        width: 28,
        height: 28,
        transform: [{ translateX: x }, { translateY: y }, { scale }],
        opacity,
      }}
    >
      <Image source={COIN_IMG} style={{ width: 28, height: 28 }} resizeMode="contain" />
    </Animated.View>
  );
}

export default function CoinAnimation({ onFinish }) {
  // Stable random data per mount
  const coins = useRef(
    Array.from({ length: NUM_COINS }, (_, i) => ({
      delay:   i * 70,
      offsetX: (Math.random() - 0.5) * 60,
      driftX:  (Math.random() - 0.5) * 60 + 110, // bias right toward coin badge
    }))
  ).current;

  // Fire onFinish after all animations complete
  useEffect(() => {
    const last = (NUM_COINS - 1) * 70 + 850 + 300 + 500;
    const t = setTimeout(() => onFinish?.(), last + 50);
    return () => clearTimeout(t);
  }, []);

  return (
    <View
      style={[StyleSheet.absoluteFillObject, { zIndex: 999, elevation: 999 }]}
      pointerEvents="none"
    >
      {coins.map((c, i) => (
        <Coin key={i} {...c} />
      ))}
    </View>
  );
}
