# Change the Style of Roads, Polylines, and Polygons on a Map

## Overview

You can customize the visual appearance of map features—such as roads, railway
tracks, parks, political boundaries, and points of interest—using the Google
Maps Platform hierarchical feature taxonomy. Map styling can be configured in
the Google Cloud Console (Cloud-based map styling) and applied via a `mapId`, or
defined locally in your code using a `styles` array of
`google.maps.MapTypeStyle` objects.

### Prerequisites

-   **Create reusable, cross-platform map styles**: Ensure you understand how to
    create and associate Map IDs and styles in the Google Cloud Console if using
    Cloud-based map styling.

--------------------------------------------------------------------------------

## Style Inheritance & Hierarchy Options

Map features are organized in a parent-child hierarchy. When customizing styles,
you have four main behaviors:

1.  **Inherit from the base map style**: Uncustomized style elements
    automatically inherit default styles from the base map.
2.  **Inherit from parents**: Customizing a style element on a parent map
    feature causes all uncustomized child features beneath it to inherit the
    parent's style.
3.  **Override the parent style**: Customizing a style element directly on a
    child map feature overrides the inherited parent style for that specific
    element.
4.  **Customize zoom levels**: Style elements can be customized to transition
    across different zoom levels (see
    [Style zoom levels](https://developers.google.com/maps/documentation/javascript/cloud-customization/zoom-levels)).

--------------------------------------------------------------------------------

## Stylable Elements by Feature Category

Depending on the geometric representation of a map feature, you can customize
specific style elements:

### 1. Polygons and Polylines

Applies to features represented as shapes (e.g., *Beach*, *Country*, *Town
square*, *Reservation*) or lines (e.g., *Highway*, *Railway track*, *Trail*).

-   **Visibility**: Show or hide the feature (`on`, `off`, or `simplified`).
-   **Fill color**: Interior fill color for polygons and polylines.
-   **Stroke color**: Outline color for polygons and polylines.
-   **Stroke width**: Outline thickness. Set **Stroke width** to `0` or match
    **Stroke color** to **Fill color** to remove outlines.

> **Important Restrictions:** **Stroke color** and **Stroke width**
> customizations are **not available** for: - **Political map features**
> (*Country*, *Border*, *State or province*, and *Sublocality*), because their
> outline styles convey territorial meaning. - **3D style buildings**.

### 2. Icons and Text Labels

Applies to features represented fully or partially with a label (e.g.,
*Transportation* and non-POI features).

-   **Visibility**
-   **Icon color**: Fill color for non-POI icons.
-   **Text fill color**: Fill color for text labels.
-   **Text stroke color**: Outline color for text labels.

### 3. Point of Interest (POI) Pins

Applies to **Point of interest** map features.

-   **Visibility**
-   **Pin outline color**: Outline color of the POI pin.
-   **Pin fill color**: Interior fill color of the POI pin.
-   **Pin glyph color**: Color of the icon/glyph inside the pin.
-   **Text fill color** & **Text stroke color**

### Visibility vs. Opacity

-   **Visibility**: Hides or displays a feature completely. Note that not all
    features appear at every zoom level.
-   **Opacity**: Adjusts transparency on **Fill color**, **Stroke color**,
    **Text fill color**, and **Text stroke color**. Because map feature
    boundaries are adjusted to look seamless when all layers are visible, hiding
    features or making them transparent may expose boundary inaccuracies. Always
    style overlapping underlying features to avoid unexpected visual artifacts.

--------------------------------------------------------------------------------

## Map Feature Hierarchy Reference

Use the following hierarchy tables to identify top-level parent features and
their corresponding child features:

### Point of Interest

Parent Feature       | Child Features
:------------------- | :-------------
**Emergency**        | Fire, Hospital, Pharmacy, Police
**Entertainment**    | Arts, Casino, Cinema, Historic, Museum, Theme park, Tourist attraction
**Food and drink**   | Bar, Cafe, Restaurant, Winery
**Recreation**       | Beach, Boating, Fishing, Golf course, Hot spring, Nature reserve, Park, Peak, Sports complex, Sports field, Trailhead, Zoo
**Retail**           | Grocery, Shopping
**Service**          | ATM, Bank, Car rental, EV charging, Gas station, Parking lot, Post office, Rest stop, Restroom
**Transit**          | Airport
**Other**            | Bridge
**Place of worship** | Buddhist, Christian, Hindu, Islamic, Jain, Jewish, Shinto, Sikh
*(Standalone POIs)*  | Landmark, Lodging, Cemetery, Government, Library, Military, School, Town square

### Political

Top-Level Child Features |
:----------------------- |
Country, Border, Reservation, State or province, City, Sublocality, Neighborhood, Land parcel |

### Infrastructure

Parent Feature      | Level 2 Child Features                                                                                                                                | Level 3 Child Features
:------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------
**Building**        | Commercial, Indoor                                                                                                                                    | —
**Road network**    | No traffic                                                                                                                                            | Pedestrian mall
**Trail**           | Paved, Unpaved                                                                                                                                        | —
**Road**            | Arterial, Highway, Local, No outlet                                                                                                                   | —
**Road detail** \*  | Surface, Crosswalk, Sidewalk, Intersection, Direction arrow                                                                                           | —
**Railway track**   | Commercial, Commuter                                                                                                                                  | —
**Transit station** | Bicycle share                                                                                                                                         | —
**Rail station**    | Subway station, Tram station                                                                                                                          | —
*(Standalone)*      | Business corridor, Parking aisle, Ramp, Road shield, Road sign, Bus station, Ferry terminal, Funicular station, Gondola station, Monorail, Urban area | —

*\* Note: Road detail map features are only available on Google Maps Platform
products that have road level details enabled.*

### Natural

Parent Feature | Level 2 Child Features               | Level 3 Child Features
:------------- | :----------------------------------- | :---------------------
**Land**       | Land cover †                         | Crops, Dry crops, Forest, Ice, Sand, Shrub, Tundra
**Water**      | Ocean, Lake, River, Other            | —
*(Standalone)* | Continent, Archipelago, Island, Base | —

*† Note: Land cover map features are rough approximations based on satellite
imagery colors and may not accurately reflect real-world conditions.*

--------------------------------------------------------------------------------

## Implementation Patterns

### 1. Apply Cloud-Based Map Styling via `mapId` (Recommended)

When you style roads, polygons, and polylines in the Google Cloud Console,
publish the style to a **Map ID** and pass `mapId` in `google.maps.MapOptions`.

Source:
[samples/map-id-style/index.ts](https://github.com/googlemaps/js-samples/blob/HEAD/samples/map-id-style/index.ts?utm_campaign=gmp_git_agentskills_v1)

```typescript
async function initMap(): Promise<void> {
  const { Map } = await google.maps.importLibrary("maps") as google.maps.MapsLibrary;

  const map = new Map(
    document.getElementById("map") as HTMLElement,
    {
      mapId: "8e0a97af9386fef", // Replace with your styled Map ID
      center: { lat: 48.85, lng: 2.35 },
      zoom: 12,
      internalUsageAttributionIds: ["gmp_git_agentskills_v1"],
    }
  );
}

initMap();
```

### 2. Apply Client-Side JSON Styling (`styles` Array)

You can style roads (`road`, `road.highway`, `road.arterial`, `road.local`),
polygons (`poi.park`, `water`), and labels directly in code using the `styles`
property on `MapOptions` or via `map.setOptions({ styles: [...] })`.

Source:
[samples/style-array/index.ts](https://github.com/googlemaps/js-samples/blob/HEAD/samples/style-array/index.ts?utm_campaign=gmp_git_agentskills_v1)

```typescript
async function initMap(): Promise<void> {
  const { Map } = await google.maps.importLibrary("maps") as google.maps.MapsLibrary;

  // Styles a map in night mode, customizing road polylines, park polygons, and water polygons.
  const map = new Map(
    document.getElementById("map") as HTMLElement,
    {
      center: { lat: 40.674, lng: -73.945 },
      zoom: 12,
      internalUsageAttributionIds: ["gmp_git_agentskills_v1"],
      styles: [
        { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
        { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
        { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
        {
          featureType: "administrative.locality",
          elementType: "labels.text.fill",
          stylers: [{ color: "#d59563" }],
        },
        {
          featureType: "poi.park",
          elementType: "geometry",
          stylers: [{ color: "#263c3f" }],
        },
        {
          featureType: "poi.park",
          elementType: "labels.text.fill",
          stylers: [{ color: "#6b9a76" }],
        },
        {
          featureType: "road",
          elementType: "geometry",
          stylers: [{ color: "#38414e" }],
        },
        {
          featureType: "road",
          elementType: "geometry.stroke",
          stylers: [{ color: "#212a37" }],
        },
        {
          featureType: "road",
          elementType: "labels.text.fill",
          stylers: [{ color: "#9ca5b3" }],
        },
        {
          featureType: "road.highway",
          elementType: "geometry",
          stylers: [{ color: "#746855" }],
        },
        {
          featureType: "road.highway",
          elementType: "geometry.stroke",
          stylers: [{ color: "#1f2835" }],
        },
        {
          featureType: "road.highway",
          elementType: "labels.text.fill",
          stylers: [{ color: "#f3d19c" }],
        },
        {
          featureType: "transit",
          elementType: "geometry",
          stylers: [{ color: "#2f3948" }],
        },
        {
          featureType: "water",
          elementType: "geometry",
          stylers: [{ color: "#17263c" }],
        },
      ],
    }
  );
}

initMap();
```

### 3. Dynamically Switching Map Styles in React

When using `@vis.gl/react-google-maps`, you can switch between Cloud-based
`mapId` styles and client-side `styles` arrays. Note that changing `mapId`
creates a new underlying `google.maps.Map` instance.

Source:
[examples/change-map-styles/src/app.tsx](https://github.com/visgl/react-google-maps/blob/HEAD/examples/change-map-styles/src/app.tsx?utm_campaign=gmp_git_agentskills_v1)

```tsx
import React, { useState } from 'react';
import { APIProvider, Map } from '@vis.gl/react-google-maps';

const RETRO_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#ebe3cd' }] },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#f5f1e6' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#f8c967' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#e9bc62' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry.fill',
    stylers: [{ color: '#a5b076' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry.fill',
    stylers: [{ color: '#b9d3c2' }],
  },
];

export const StyledMapApp = () => {
  const [useCloudStyle, setUseCloudStyle] = useState(false);

  return (
    <APIProvider apiKey={process.env.GOOGLE_MAPS_API_KEY as string}>
      <button onClick={() => setUseCloudStyle(!useCloudStyle)}>
        Toggle Cloud / Local Style
      </button>
      <Map
        defaultCenter={{ lat: 40.674, lng: -73.945 }}
        defaultZoom={12}
        mapId={useCloudStyle ? '49ae42fed52588c3' : null}
        styles={useCloudStyle ? undefined : RETRO_STYLES}
        gestureHandling={'greedy'}
        disableDefaultUI={true}
        internalUsageAttributionIds={['gmp_git_agentskills_v1']}
      />
    </APIProvider>
  );
};
```

### 4. Styling Custom GeoJSON Data Layer Polygons and Polylines

If you are rendering custom GeoJSON polygons or polylines on top of the base map
using the Data Layer (`map.data`), use `map.data.setStyle()` to configure
`fillColor`, `strokeColor`, and `strokeWeight`.

Source:
[samples/layer-data-style/index.ts](https://github.com/googlemaps/js-samples/blob/HEAD/samples/layer-data-style/index.ts?utm_campaign=gmp_git_agentskills_v1)

```typescript
async function initMap(): Promise<void> {
  const { Map } = await google.maps.importLibrary("maps") as google.maps.MapsLibrary;

  const map = new Map(document.getElementById("map") as HTMLElement, {
    zoom: 4,
    center: { lat: -28, lng: 137 },
    internalUsageAttributionIds: ["gmp_git_agentskills_v1"],
  });

  // Load GeoJSON polygons/polylines
  map.data.loadGeoJson(
    "https://storage.googleapis.com/mapsdevsite/json/google.json"
  );

  // Set the stroke width and fill color for each polygon/polyline
  map.data.setStyle({
    fillColor: "green",
    strokeColor: "#137333",
    strokeWeight: 1,
  });
}

initMap();
```
