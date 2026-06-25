import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Stop, Trip, Route } from '../types/database';
import GoogleMapView from './GoogleMapView';

const MAP_HEIGHT = 320;

interface MapProps {
  stops: Stop[];
  activeTrips: Trip[];
  selectedTrip: Trip | null;
  routes: Route[];
  onSelectTrip?: (trip: Trip) => void;
  userLocation?: { latitude: number; longitude: number } | null;
}

export default function InteractiveMap(props: MapProps) {
  return (
    <View style={styles.mapContainer}>
      <GoogleMapView {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    height: MAP_HEIGHT,
    width: '100%',
    marginBottom: 16,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
});
