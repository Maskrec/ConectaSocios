import React, { forwardRef, useImperativeHandle, useEffect } from 'react';
import { APIProvider, Map, Marker, useMap } from '@vis.gl/react-google-maps';

// Toma la llave web de tu .env de forma automática y segura
const GOOGLE_MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

const MapController = forwardRef(({ region }, ref) => {
  const map = useMap();

  useEffect(() => {
    if (map && region?.latitude != null && region?.longitude != null) {
      map.panTo({ lat: Number(region.latitude), lng: Number(region.longitude) });
    }
  }, [map, region?.latitude, region?.longitude]);

  useImperativeHandle(ref, () => ({
    animateToRegion: (reg) => {
      if (!map || !reg || reg.latitude == null || reg.longitude == null) return;
      map.panTo({ lat: Number(reg.latitude), lng: Number(reg.longitude) });
      if (reg.latitudeDelta) {
        const zoom = Math.round(Math.log2(360 / Number(reg.latitudeDelta)));
        if (!Number.isNaN(zoom) && zoom >= 3 && zoom <= 20) {
          map.setZoom(zoom);
        }
      }
    },
    fitToCoordinates: (coords = [], options = {}) => {
      if (!map || !coords.length || typeof window === 'undefined' || !window.google?.maps) return;
      const bounds = new window.google.maps.LatLngBounds();
      let hasPoint = false;
      coords.forEach((c) => {
        if (c?.latitude != null && c?.longitude != null) {
          bounds.extend({ lat: Number(c.latitude), lng: Number(c.longitude) });
          hasPoint = true;
        }
      });
      if (!hasPoint) return;
      const pad = options.edgePadding
        ? Math.max(options.edgePadding.top || 0, options.edgePadding.bottom || 0, 20)
        : 40;
      map.fitBounds(bounds, pad);
    },
  }), [map]);

  return null;
});

const MapViewWeb = forwardRef(({
  style,
  initialRegion,
  region,
  onPress,
  children
}, ref) => {
  const activeRegion = initialRegion || region;
  // Convertimos el formato de región de Expo al formato de Google Web
  const center = {
    lat: Number(activeRegion?.latitude ?? 21.1425),
    lng: Number(activeRegion?.longitude ?? -100.3192)
  };

  const handleMapClick = (e) => {
    if (onPress && e.detail.latLng) {
      // Simulamos el evento nativo para que tus pantallas no note la diferencia
      onPress({
        nativeEvent: {
          coordinate: {
            latitude: e.detail.latLng.lat,
            longitude: e.detail.latLng.lng
          }
        }
      });
    }
  };

  return (
    <div style={{ ...style, width: '100%', overflow: 'hidden' }}>
      <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>
        <Map
          defaultCenter={center}
          defaultZoom={15}
          gestureHandling={'greedy'}
          disableDefaultUI={true}
          onClick={handleMapClick}
          style={{ width: '100%', height: '100%' }}
        >
          <MapController ref={ref} region={region} />
          {children}
        </Map>
      </APIProvider>
    </div>
  );
});

export const MarkerWeb = ({ coordinate, title, draggable, onDragEnd }) => {
  if (!coordinate || coordinate.latitude == null || coordinate.longitude == null) return null;
  return (
    <Marker
      position={{ lat: Number(coordinate.latitude), lng: Number(coordinate.longitude) }}
      title={title}
      draggable={Boolean(draggable)}
      onDragEnd={(e) => {
        if (onDragEnd && e?.latLng) {
          onDragEnd({
            nativeEvent: {
              coordinate: {
                latitude: e.latLng.lat(),
                longitude: e.latLng.lng(),
              },
            },
          });
        }
      }}
    />
  );
};

export const Polyline = ({ coordinates = [], strokeColor = '#5D5FEF', strokeWidth = 4 }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !coordinates.length || typeof window === 'undefined' || !window.google?.maps) return;
    const path = coordinates
      .filter((c) => c?.latitude != null && c?.longitude != null)
      .map((c) => ({ lat: Number(c.latitude), lng: Number(c.longitude) }));
    if (path.length < 2) return;

    const poly = new window.google.maps.Polyline({
      path,
      strokeColor,
      strokeWeight: strokeWidth,
      map,
    });

    return () => poly.setMap(null);
  }, [map, coordinates, strokeColor, strokeWidth]);

  return null;
};

export const Callout = ({ children }) => <div style={{ display: 'none' }}>{children}</div>;
export const PROVIDER_GOOGLE = 'google';

export { MarkerWeb as Marker };
export default MapViewWeb;