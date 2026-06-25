import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, Text, Platform, Image } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { Stop, Trip, Route } from '../types/database';
import { Theme } from '../theme/theme';

interface GoogleMapViewProps {
  stops: Stop[];
  activeTrips: Trip[];
  selectedTrip: Trip | null;
  routes: Route[];
  onSelectTrip?: (trip: Trip) => void;
  userLocation?: { latitude: number; longitude: number } | null;
}

const KOLHAPUR_REGION = {
  latitude: 16.7026,
  longitude: 74.2400,
  latitudeDelta: 0.09,
  longitudeDelta: 0.09,
};

export default function GoogleMapView({
  stops,
  activeTrips,
  selectedTrip,
  routes,
  onSelectTrip,
  userLocation,
}: GoogleMapViewProps) {
  const mapRef = useRef<MapView>(null);

  // Auto-fitting bounds for central Kolhapur and extended lines (like Panhala)
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const coordinates: { latitude: number; longitude: number }[] = [];

    // Add user location
    if (userLocation) {
      coordinates.push({
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
      });
    }

    // Add stops locations
    stops.forEach((stop) => {
      coordinates.push({
        latitude: stop.latitude,
        longitude: stop.longitude,
      });
    });

    // Add active trip locations
    activeTrips.forEach((trip) => {
      if (trip.status === 'active') {
        coordinates.push({
          latitude: trip.currentLocation.latitude,
          longitude: trip.currentLocation.longitude,
        });
      }
    });

    if (mapRef.current && coordinates.length > 0) {
      // Small timeout to allow map rendering before fitting bounds
      const timer = setTimeout(() => {
        mapRef.current?.fitToCoordinates(coordinates, {
          edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
          animated: true,
        });
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [userLocation, stops, activeTrips]);

  // Web fallback if running on web simulator
  if (Platform.OS === 'web') {
    return (
      <View style={styles.webFallbackContainer}>
        <Text style={styles.webFallbackTitle}>Google Maps View</Text>
        <Text style={styles.webFallbackText}>
          Interactive Google Maps is not available in web browser mode.
        </Text>
        <Text style={styles.webFallbackStats}>
          Stops: {stops.length} | Active Buses: {activeTrips.length}
        </Text>
      </View>
    );
  }

  // Draw Polylines helper
  const renderPolylines = () => {
    return routes.map((route) => {
      const pathCoordinates = route.stops
        .map((stopId) => stops.find((s) => s.stopId === stopId))
        .filter((s): s is Stop => !!s)
        .map((s) => ({ latitude: s.latitude, longitude: s.longitude }));

      if (pathCoordinates.length < 2) return null;

      // Color code KMT routes
      let lineColor = Theme.Colors.primaryGreen;
      if (route.routeNumber.includes('10')) lineColor = Theme.Colors.primaryRed;
      else if (route.routeNumber.includes('20')) lineColor = Theme.Colors.secondaryGold;

      return (
        <Polyline
          key={`route-polyline-${route.routeId}`}
          coordinates={pathCoordinates}
          strokeColor={lineColor}
          strokeWidth={4.5}
          lineDashPattern={[0]}
        />
      );
    });
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={KOLHAPUR_REGION}
        showsMyLocationButton={false}
        showsCompass={true}
        loadingEnabled={true}
      >
        {/* Render Routes Polylines */}
        {renderPolylines()}

        {/* User Location Pulse Marker */}
        {userLocation && (
          <Marker
            coordinate={{
              latitude: userLocation.latitude,
              longitude: userLocation.longitude,
            }}
            title="My Location"
            anchor={{ x: 0.5, y: 0.5 }}
            zIndex={30}
          >
            <View style={styles.userPulseContainer}>
              <View style={styles.userPulseRing} />
              <View style={styles.userPulseDot} />
            </View>
          </Marker>
        )}

        {/* Render Bus Stop Pins */}
        {stops.map((stop) => {
          const isMain = stop.stopId === 'stop_cbs' || stop.stopId === 'stop_rankala' || stop.stopId === 'stop_panhala';
          return (
            <Marker
              key={`stop-marker-${stop.stopId}`}
              coordinate={{ latitude: stop.latitude, longitude: stop.longitude }}
              title={stop.name}
              description="KMT Bus Stop"
              pinColor={isMain ? Theme.Colors.primaryRed : '#757575'}
              zIndex={10}
            />
          );
        })}

        {/* Render Active Buses */}
        {activeTrips.map((trip) => {
          if (trip.status !== 'active') return null;

          const isSelected = selectedTrip?.tripId === trip.tripId;
          const route = routes.find((r) => r.routeId === trip.routeId);

          return (
            <Marker
              key={`bus-marker-${trip.tripId}`}
              coordinate={{
                latitude: trip.currentLocation.latitude,
                longitude: trip.currentLocation.longitude,
              }}
              title={`Bus Route ${route?.routeNumber || 'KMT'}`}
              description={`Speed: ${trip.currentLocation.speed} km/h | Passengers: ${trip.passengerCount}`}
              onPress={() => onSelectTrip && onSelectTrip(trip)}
              zIndex={20}
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View style={[
                styles.busMarker,
                isSelected ? styles.busMarkerSelected : styles.busMarkerDefault
              ]}>
                <Image
                  source={require('../../../assets/favicon.png')}
                  style={styles.busIcon}
                />
                <Text style={styles.busMarkerLabel}>
                  {route?.routeNumber || 'KMT'}
                </Text>
              </View>
            </Marker>
          );
        })}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#E5E7EB',
  },
  webFallbackContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    padding: Theme.Spacing.md,
  },
  webFallbackTitle: {
    fontSize: Theme.Typography.fontSizeSm,
    fontWeight: Theme.Typography.fontWeightBold,
    color: Theme.Colors.textPrimary,
    marginBottom: Theme.Spacing.xs,
  },
  webFallbackText: {
    fontSize: Theme.Typography.fontSizeXs,
    color: Theme.Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Theme.Spacing.sm,
  },
  webFallbackStats: {
    fontSize: 10,
    fontWeight: '700',
    color: Theme.Colors.primaryGreen,
  },
  userPulseContainer: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userPulseRing: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(59, 130, 246, 0.4)',
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  userPulseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#3B82F6',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  busMarker: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  busMarkerDefault: {
    backgroundColor: Theme.Colors.primaryGreen,
    borderColor: '#FFFFFF',
  },
  busMarkerSelected: {
    backgroundColor: Theme.Colors.secondaryGold,
    borderColor: Theme.Colors.primaryRed,
  },
  busIcon: {
    width: 14,
    height: 14,
    marginRight: 4,
    tintColor: '#FFFFFF',
  },
  busMarkerLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#FFFFFF',
  },
});
