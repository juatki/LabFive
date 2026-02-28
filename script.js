// Create map
const map = L.map('map').setView([37.8, -96], 4);

// Basemap
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

// Load BOTH GeoJSON files together
Promise.all([
  fetch('airports.geojson').then(res => res.json()),
  fetch('us-states.geojson').then(res => res.json())
]).then(([airports, states]) => {

  // Flatten airports
  const cleanedAirports = turf.flatten(airports);

  // Compute airport counts per state
  states.features.forEach(state => {
    const ptsWithin = turf.pointsWithinPolygon(cleanedAirports, state);
    state.properties.airportCount = ptsWithin.features.length;
  });

  // Compute max count and normalize
  const maxCount = Math.max(...states.features.map(f => f.properties.airportCount));
  states.features.forEach(f => f.properties.normalizedRate = f.properties.airportCount / maxCount);

  // Create state centroids for proportional symbols
  const stateCentroids = states.features.map(state => {
    const centroid = turf.centroid(state);
    centroid.properties.airportCount = state.properties.airportCount;
    centroid.properties.name = state.properties.name;
    return centroid;
  });

  // Color functions
  const getAirportCountColor = d => d > 10 ? '#ff412bff' :
                                   d > 5  ? '#fc774aff' :
                                   d > 0  ? '#fc9a4aff' :
                                            '#fdbc61ff';

  const getNormalizedColor = d => d > 0.8 ? '#084594' :
                                 d > 0.6 ? '#2171b5' :
                                 d > 0.4 ? '#4292c6' :
                                 d > 0.2 ? '#6baed6' :
                                 d > 0   ? '#deebf7' :
                                           '#f7fbff';

  // Style functions
  const styleAirportCount = feature => ({
    fillColor: getAirportCountColor(feature.properties.airportCount),
    weight: 1,
    color: 'white',
    dashArray: '3',
    fillOpacity: 1,
    opacity: 1
  });

  const styleNormalized = feature => ({
    fillColor: getNormalizedColor(feature.properties.normalizedRate),
    weight: 1,
    color: 'white',
    dashArray: '3',
    fillOpacity: 1,
    opacity: 1
  });

  // Layers
  const airportLayer = L.geoJSON(cleanedAirports);

  const airportChoropleth = L.geoJSON(states, {
    style: styleAirportCount,
    onEachFeature: (feature, layer) => {
      layer.bindPopup(`<strong>${feature.properties.name}</strong><br/>Airports: ${feature.properties.airportCount}`);
      layer.on({
        mouseover: e => e.target.setStyle({ weight: 3, fillOpacity: 0.9 }),
        mouseout: e => e.target.setStyle({ weight: 1, fillOpacity: 1 })
      });
    }
  });

  const normalizedChoropleth = L.geoJSON(states, {
    style: styleNormalized,
    onEachFeature: (feature, layer) => {
      layer.bindPopup(`<strong>${feature.properties.name}</strong><br/>Normalized rate: ${feature.properties.normalizedRate.toFixed(3)}`);
      layer.on({
        mouseover: e => e.target.setStyle({ weight: 3, fillOpacity: 0.9 }),
        mouseout: e => e.target.setStyle({ weight: 1, fillOpacity: 1 })
      });
    }
  });

  const proportionalLayer = L.geoJSON(stateCentroids, {
    pointToLayer: (feature, latlng) => L.circleMarker(latlng, {
      radius: feature.properties.airportCount * 3,
      fillColor: '#6c00e7ff',
      color: '#000',
      weight: 1,
      opacity: 1,
      fillOpacity: 1
    }),
    onEachFeature: (feature, layer) => {
      layer.bindPopup(`<strong>${feature.properties.name}</strong><br/>Airports: ${feature.properties.airportCount}`);
    }
  });

  // Layer control
  const overlays = {
    "Airports": airportLayer,
    "Airport Count Choropleth": airportChoropleth,
    "Normalized Rate Choropleth": normalizedChoropleth,
    "Graduated Symbols": proportionalLayer
  };

  L.control.layers(null, overlays, { collapsed: false }).addTo(map);

  // Add default layers
  airportLayer.addTo(map);
  airportChoropleth.addTo(map);

}).catch(err => console.error(err));