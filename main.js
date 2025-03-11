import {Feature, Map, View} from 'ol/index.js';
import {OSM, Vector as VectorSource} from 'ol/source.js';
import {Point, LineString} from 'ol/geom.js';
import {Tile as TileLayer, Vector as VectorLayer} from 'ol/layer.js';
import {useGeographic} from 'ol/proj.js';
import {Style, Circle as CircleStyle, Fill, Text, Stroke} from 'ol/style.js';
import {initializeApp} from 'firebase/app';
import { getDatabase, ref, onValue } from 'firebase/database';
import {extend as olExtend, boundingExtent} from 'ol/extent';
import Icon from 'ol/style/Icon';

useGeographic();

const firebaseConfig = {
  apiKey: "AIzaSyAj22defjThJV17nK0QhnQBgzWBvhHhpCU",
  authDomain: "face-gps-track.firebaseapp.com",
  databaseURL: "https://face-gps-track-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "face-gps-track",
  storageBucket: "face-gps-track.firebasestorage.app",
  messagingSenderId: "100023331890",
  appId: "1:100023331890:web:7370aeee903da9d746e02b"
};

var places = [];
const app = initializeApp(firebaseConfig);
const database = getDatabase(app);
// generates random color for each label
const getColorForLabel = (label) => {
  let hash = 0;
  for (let i = 0; i < label.length; i++) {
      hash = label.charCodeAt(i) + ((hash << 5) - hash);
  }
  return `hsl(${hash % 360}, 70%, 50%)`;
};
// places the points
const createFeature = (place) => {
  const feature = new Feature({
    geometry: new Point(place.coords),
  });
  feature.setStyle(
    new Style({
      image: new CircleStyle({
        radius: 9,
        fill: new Fill({color: getColorForLabel(place.label)}),
      }),
      text: new Text({
        text: place.label,
        font: 'bold 14px Arial',
        fill: new Fill({color: 'black'}),
        offsetY: -15,
      }),
    }),
  );
  feature.set('label', place.label);
  feature.set('visibility', 'visible') //visibility status
  return feature;
};
// places the line and arrows
const createArrowLine = (start, end, label) => {
  const line = new LineString([start, end]);
  const lineFeature = new Feature({ geometry: line });

  lineFeature.set('label', label);
  lineFeature.set('visibility', 'visible')
  lineFeature.setStyle(
    new Style({ 
      stroke: new Stroke({ 
        color: 'black', 
        width: 3 
      }) 
    })
  );

  const midX = (start[0] + end[0]) / 2;
  const midY = (start[1] + end[1]) / 2;

  const dx = end[1] - start[1];
  const dy = end[0] - start[0];
  let rotation = Math.atan2(dy, dx);  // Angle in radians
  rotation -= Math.PI / 2;

  const arrowFeature = new Feature({ 
    geometry: new Point([midX, midY]) 
  });

  arrowFeature.set('label', label);
  arrowFeature.set('visibility', 'visible')
  arrowFeature.setStyle(
    new Style({
      image: new Icon({ 
        src: '/arrow_big.png', // Replace with your arrow image URL
        scale:  0.03, // Adjust size as needed
        rotation: rotation, // Ensure correct direction
        rotateWithView: true, // Keep the arrow aligned with the map
      }),
    })
  );
  return [lineFeature, arrowFeature];
};
// initialize the map
let vectorSource = new VectorSource();
let highlightSource = new VectorSource();
const map = new Map({
  layers: [
    new TileLayer({ source: new OSM() }),
    new VectorLayer({ source: highlightSource }), // Highlight layer below the main layer
    new VectorLayer({ source: vectorSource }),
  ],
  target: 'map',
  view: new View({ center: [106.664, -6.247], zoom: 15 }),
});
// creates the points
const updateMapFeatures = () => {
  const vectorLayer = map.getLayers().getArray().find(layer => layer instanceof VectorLayer && layer.getSource() === vectorSource);
  const source = vectorLayer.getSource();

  if (!places || places.length === 0) {
      map.getView().setCenter([106.664, -6.247]);
      map.getView().setZoom(15);
      source.clear();
      return;
  }
  // Clear existing features
  source.clear();

  const features = places.map(createFeature);

  const groupedPlaces = {};
  places.forEach(place => {
    if (!groupedPlaces[place.label]) groupedPlaces[place.label] = [];
    groupedPlaces[place.label].push(place);
  });
  for (const label in groupedPlaces) {
    const group = groupedPlaces[label].sort((a, b) => a.time - b.time);
    for (let i = 0; i < group.length - 1; i++) {
      features.push(...createArrowLine(group[i].coords, group[i + 1].coords, label));
    }
  }
  vectorSource.addFeatures(features);
  // Adjust map view
  const extent = boundingExtent(places.map(p => p.coords));
  map.getView().fit(extent, { padding: [50, 50, 50, 50] });
};
// function to recenter the map
const recenterMap = () => {
  if (!places || places.length === 0) {
    map.getView().setCenter([106.664, -6.247]);
    map.getView().setZoom(15);
    return;
  }

  const extent = boundingExtent(places.map(p => p.coords));
  map.getView().fit(extent, { padding: [50, 50, 50, 50] });
  
};
// updates the button-container in the sidebar
const updateButtons = () => {
  const container = document.getElementById('buttons-container');
  container.innerHTML = '';

  const guideText = document.createElement('p');
  guideText.innerText = 'Press to filter';
  container.appendChild(guideText);

  const uniqueLabels = [...new Set(places.map(p => p.label))];
  uniqueLabels.forEach(label => {
    const button = document.createElement('button');
    button.innerText = label;
    button.className = 'btn btn-success';
    button.addEventListener('click', () => filterByLabel(label));
    container.appendChild(button);
  });
  const recenterButton = document.createElement('button');
  recenterButton.innerText = 'Recenter';
  recenterButton.className = 'btn btn-primary';
  recenterButton.addEventListener('click', () => recenterMap());
  container.appendChild(recenterButton);
};
// function for the filter button
const filterByLabel = (label) => {
  const container = document.getElementById('buttons-container');
  container.innerHTML = '';

  const listText = document.createElement('p');
  listText.innerText = `List of places for: ${label}`;
  container.appendChild(listText);

  const list = document.createElement('ol');
  const filteredPlaces = places.filter(place => place.label === label).sort((a, b) => a.time - b.time);
  filteredPlaces.forEach((place, index) => {
    const listItem = document.createElement('li');
    const formattedTime = `${place.time.day}/${place.time.month}/${place.time.year} ${place.time.hours}:${place.time.minutes}:${place.time.seconds}`;
    listItem.innerHTML = `Coordinates: ${place.coords}<br>Time: ${formattedTime}`;
    listItem.addEventListener('click', () => {
      map.getView().animate({
        center: place.coords,
        zoom: 17,
        duration: 500
      });

      // Highlight the corresponding point with a circle
      const highlightFeature = new Feature({
        geometry: new Point(place.coords),
      });
      highlightFeature.setStyle(
        new Style({
          image: new CircleStyle({
            radius: 20,
            fill: new Fill({ color: 'rgba(255, 0, 0, 0.1)' }),
            stroke: new Stroke({
              color: 'red',
              width: 3,
            }),
          }),
        })
      );
      highlightSource.addFeature(highlightFeature);
      // Remove the highlight after 3 seconds
      setTimeout(() => {
        highlightSource.removeFeature(highlightFeature);
      }, 2500);
    });
    list.appendChild(listItem);

    // Update the label on the map to the index
    const feature = vectorSource.getFeatures().find(f => f.get('label') === label && f.getGeometry().getCoordinates().toString() === place.coords.toString());
    if (feature) {
      feature.set('originalLabel', feature.getStyle().getText().getText()); // Store original label
      feature.setStyle(
        new Style({
          image: new CircleStyle({
            radius: 9,
            fill: new Fill({ color: getColorForLabel(place.label) }),
          }),
          text: new Text({
            text: (index + 1).toString(),
            font: 'bold 14px Arial',
            fill: new Fill({ color: 'black' }),
            offsetY: 0,
          }),
        })
      );
    }
  });
  container.appendChild(list);
  // button for unhiding
  const unhideButton = document.createElement('button');
  unhideButton.innerText = 'Unhide All';
  unhideButton.className = 'btn btn-warning';
  unhideButton.addEventListener('click', () => {
    showAllFeatures();
    updateButtons();
  });
  container.appendChild(unhideButton);
  // button for recentering
  const recenterButton = document.createElement('button');
  recenterButton.innerText = 'Recenter';
  recenterButton.className = 'btn btn-primary';
  recenterButton.addEventListener('click', () => recenterMap());
  container.appendChild(recenterButton);
  // toggling the visibility states
  vectorSource.getFeatures().forEach(feature => {
    if (feature.get('label') === label) {
      feature.setStyle(feature.getStyle()); // Keep visible
    } else {
      if (feature.get('visibility') == 'visible') {
        feature.set('visibility', 'hidden');
        feature.set('originalStyle', feature.getStyle()); // Store original style
        feature.setStyle(new Style({ visibility: 'hidden' })); // Hide feature
      }
    }
  });
};
// function to unhide and restore labels
const showAllFeatures = () => {
  vectorSource.getFeatures().forEach(feature => {
    const originalStyle = feature.get('originalStyle');
    if (originalStyle) {
      feature.set('visibility', 'visible')
      feature.setStyle(originalStyle); // Restore the saved style
      feature.unset('originalStyle'); // Clear the stored reference
    }
    const originalLabel = feature.get('originalLabel');
    if (originalLabel) {
      feature.setStyle(
        new Style({
          image: new CircleStyle({
            radius: 9,
            fill: new Fill({ color: getColorForLabel(feature.get('label')) }),
          }),
          text: new Text({
            text: originalLabel,
            font: 'bold 14px Arial',
            fill: new Fill({ color: 'black' }),
            offsetY: -15,
          }),
        })
      );
      feature.unset('originalLabel'); // Clear the stored label
    }
  });
};

// function that monitors firebase for data changes
const detectionRef = ref(database);
onValue(detectionRef, (snapshot) => {
  if (snapshot.exists()) {
    places = [];
    const detections = snapshot.val();
    for (const id in detections) {
      for (const key in detections[id]) {
        const element = detections[id][key];
        places.push({ coords: element['Location'], label: id, time: element['time'] });
      }
    }
    updateMapFeatures();
    updateButtons();
  } else {
    places = [];
    updateMapFeatures();
    updateButtons();
  }
});
