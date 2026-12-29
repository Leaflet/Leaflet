---
layout: tutorial_v2
title: Leaflet Quick Start Guide
---

## Leaflet Quick Start Guide

This step-by-step guide will quickly get you started on Leaflet basics, including setting up a Leaflet map, working with markers, polylines and popups, and dealing with events.

{% include frame.html url="example.html" %}

### Preparing your page

Leaflet is an [ES module](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules), and the quickest way to start is to load it from a CDN. Save this page as an HTML file and open it in a browser:

```html
<!DOCTYPE html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@{{ site.latest_leaflet_version}}/dist/leaflet.css">
	<script type="importmap">
		{"imports": {"leaflet": "https://cdn.jsdelivr.net/npm/leaflet@{{ site.latest_leaflet_version}}/dist/leaflet.js"}}
	</script>
</head>
<body>
	<div id="map" style="height: 400px"></div>
	<script type="module">
		import {LeafletMap, TileLayer} from 'leaflet';
		// the map code goes here
	</script>
</body>
</html>
```

Here's what each part does:

 * The `<link>` loads Leaflet's CSS.
 * The [import map](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script/type/importmap) tells the browser where to load `'leaflet'` from when your code imports it.
 * The `div` is where the map goes. It needs a height.
 * Your code goes in the script with `type="module"`. Module scripts run after the page is parsed, so the map `div` already exists.

For production, the [install page](/install.html) has the same snippets with [integrity hashes](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity), which make sure the files from the CDN haven't been tampered with.

Once your code grows, you may want to move it to its own file, like `<script type="module" src="app.js"></script>`. Browsers don't load module files from pages opened directly from disk, so you'll then need to open the page through a local web server, for example by running `npx serve` or `python3 -m http.server` in its folder.

#### Using a bundler

If you build your app with a bundler such as [Vite](https://vite.dev/), install Leaflet from npm instead:

```bash
npm install leaflet@{{ site.latest_leaflet_version}}
```

Then import Leaflet's classes and its CSS in your code. You don't need the import map or the `<link>` then, and the bundler only includes the parts of Leaflet your app uses:

```javascript
import {LeafletMap, TileLayer} from 'leaflet';
import 'leaflet/styles.css';
```

The rest of this guide works the same either way. If you can't use modules at all, see the [install page](/install.html) for `leaflet-global.js`, a classic script that puts Leaflet in the global `L` variable.

### Setting up the map


{% include frame.html url="example-basic.html" %}

Let's create a map of the center of London with pretty OpenStreetMap tiles. From here on, the code goes in the module script. First we'll initialize the map and set its view to our chosen geographical coordinates and a zoom level:

```javascript
const map = new LeafletMap('map').setView([51.505, -0.09], 13);
```

By default (as we didn't pass any options when creating the map instance), all mouse and touch interactions on the map are enabled, and it has zoom and attribution controls.

Note that the `setView` call also returns the map object --- most Leaflet methods act like this when they don't return an explicit value, which allows method chaining.

Next, we'll add a tile layer to add to our map, in this case it's a OpenStreetMap tile layer. Creating a tile layer usually involves setting the [URL template](/reference.html#tilelayer-url-template) for the tile images, the attribution text, and the maximum zoom level of the layer. OpenStreetMap tiles are fine for programming your Leaflet map, but read the [Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/) of OpenStreetMap if you're going to use the tiles in production.

```javascript
new TileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
	maxZoom: 19,
	attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);
```

That's it! You have a working Leaflet map now.

It's worth noting that Leaflet is provider-agnostic, meaning that it doesn't enforce a particular choice of providers for tiles. Also, Leaflet doesn't even contain a single provider-specific line of code, so you're free to use other providers if you need to.

Whenever using anything based on OpenStreetMap, an *attribution* is obligatory as per the [copyright notice](https://www.openstreetmap.org/copyright). Most other tile providers (such as [Mapbox](https://docs.mapbox.com/help/how-mapbox-works/attribution/) or [Thunderforest](https://www.thunderforest.com/terms/)) require an attribution as well. Make sure to give credit where credit is due.


### Markers, circles, and polygons

{% include frame.html url="example-overlays.html" %}


Besides tile layers, you can easily add other things to your map, including markers, polylines, polygons, circles, and popups. Add the classes you use to the `import` line at the top of the script:

```javascript
import {LeafletMap, TileLayer, Marker, Circle, Polygon} from 'leaflet';
```

Let's add a marker:

```javascript
const marker = new Marker([51.5, -0.09]).addTo(map);
```

Adding a circle is similar, except that you set its radius in meters with the `radius` option. Options also control how it looks:

```javascript
const circle = new Circle([51.508, -0.11], {
	color: 'red',
	fillColor: '#f03',
	fillOpacity: 0.5,
	radius: 500
}).addTo(map);
```

Adding a polygon is as easy:

```javascript
const polygon = new Polygon([
	[51.509, -0.08],
	[51.503, -0.06],
	[51.51, -0.047]
]).addTo(map);
```

### Changing the appearance of existing layers

You don't need to remove a layer and add it again to change its appearance. For example, a route planner can highlight a route and its destination while dimming its starting marker, then restore the original appearance when the selection is cleared.

{% include frame.html url="example-styling.html" %}

A regular `Marker` uses an icon, whereas `CircleMarker` and `Polyline` are vector paths. This example uses a separate map without base tiles to make the changes easy to see. Add `DefaultIcon`, `CircleMarker` and `Polyline` to your import list, then create the route layers and keep the original icon and style values:

```js
const routeStart = new Marker([51.505, -0.11], {alt: 'Route start'}).addTo(map);
const originalIcon = routeStart.getIcon();
const alternateIcon = new DefaultIcon({color: 'crimson'});

const destinationStyle = {color: '#2763a3', fillColor: '#2763a3', fillOpacity: 0.25, weight: 2};
const destination = new CircleMarker([51.505, -0.07], {...destinationStyle, radius: 8}).addTo(map);

const routeStyle = {color: '#2763a3', weight: 3, opacity: 0.5};
const route = new Polyline([
	[51.505, -0.11], [51.501, -0.09], [51.505, -0.07]
], routeStyle).addTo(map);
```

Use [`setIcon`](/reference.html#marker-seticon) and [`setOpacity`](/reference.html#marker-setopacity) for the marker, and [`setStyle`](/reference.html#path-setstyle) for the vector paths:

```js
function highlight() {
	routeStart.setIcon(alternateIcon).setOpacity(0.6);
	destination.setStyle({color: 'crimson', fillColor: 'crimson', fillOpacity: 0.8}).setRadius(12);
	route.setStyle({color: 'crimson', weight: 6, opacity: 1});
}
```

For a vector path, `opacity` controls the stroke and `fillOpacity` controls the fill. A polyline has no fill by default. `setStyle` changes only the options you supply; it doesn't reset the others. Use `setRadius` to change a `CircleMarker`'s radius in pixels.

To restore the original appearance, apply the saved values again (including opacity and radius):

```js
function restore() {
	routeStart.setIcon(originalIcon).setOpacity(1);
	destination.setStyle(destinationStyle).setRadius(8);
	route.setStyle(routeStyle);
}
```

If your vector paths were created from GeoJSON, the [`GeoJSON.resetStyle`](/reference.html#geojson-resetstyle) method can restore their original GeoJSON style instead, as shown in the [interactive choropleth tutorial](../choropleth/).

### Working with popups

{% include frame.html url="example.html" %}

Popups are usually used when you want to attach some information to a particular object on a map. Leaflet has a very handy shortcut for this:

```javascript
marker.bindPopup("<b>Hello world!</b><br>I am a popup.").openPopup();
circle.bindPopup("I am a circle.");
polygon.bindPopup("I am a polygon.");
```

Try clicking on our objects. The `bindPopup` method attaches a popup with the specified HTML content to your marker so the popup appears when you click on the object, and the `openPopup` method (for markers only) immediately opens the attached popup.

Note that popup content is rendered as HTML, so don't pass untrusted user input to it directly.

You can also use popups as layers (when you need something more than attaching a popup to an object). This one needs `Popup` in the imports:

```javascript
const popup = new Popup()
	.setLatLng([51.513, -0.09])
	.setContent("I am a standalone popup.")
	.openOn(map);
```

Here we use `openOn` instead of `addTo` because it handles automatic closing of a previously opened popup when opening a new one which is good for usability.


### Dealing with events

Every time something happens in Leaflet, e.g. user clicks on a marker or map zoom changes, the corresponding object sends an event which you can subscribe to with a function. It allows you to react to user interaction:

```javascript
function onMapClick(e) {
	alert("You clicked the map at " + e.latlng);
}

map.on('click', onMapClick);
```

Each object has its own set of events --- see [documentation](/reference.html) for details. The first argument of the listener function is an event object --- it contains useful information about the event that happened. For example, map click event object (`e` in the example above) has `latlng` property which is a location at which the click occurred.

Let's improve our example by reusing our popup instead of an alert:

```javascript
function onMapClick(e) {
	popup
		.setLatLng(e.latlng)
		.setContent("You clicked the map at " + e.latlng.toString())
		.openOn(map);
}

map.on('click', onMapClick);
```

Try clicking on the map and you will see the coordinates in a popup. <a target="_blank" href="example.html">View the full example &rarr;</a>

Now you've learned Leaflet basics and can start building map apps straight away! Don't forget to take a look at the detailed <a href="/reference.html">documentation</a> or <a href="../../examples.html">other examples</a>.
