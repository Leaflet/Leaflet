import {CircleMarker} from './CircleMarker.js';
import {LatLngBounds} from '../../geo/LatLngBounds.js';
import {CRS} from '../../geo/crs/CRS.js';
import {EarthCRS} from '../../geo/crs/EarthCRS.js';
import {Transformation} from '../../geometry/Transformation.js';

/** @import {CircleMarkerEventMap, CircleOptions, LatLngExpression, PointExpression} from '../../types.js' */

/**
 * A class for drawing circle overlays on a map with radius specified in meters. Extends `CircleMarker`.
 *
 * It's an approximation and starts to diverge from a real circle closer to poles (due to projection distortion).
 * @example
 * ```js
 * new Circle([50.5, 30.5], {radius: 200}).addTo(map);
 * ```
 * @template {CircleOptions} [O=CircleOptions]
 * @template {CircleMarkerEventMap} [E=CircleMarkerEventMap]
 * @extends {CircleMarker<O, E>}
 */
export class Circle extends CircleMarker {

	static initHooks = true;

	/**
	 * Instantiates a circle object given a geographical point, and an options object which contains the circle
	 * radius.
	 * @param {LatLngExpression} latlng
	 * @param {NoInfer<Partial<O>>} [options]
	 */
	constructor(latlng, options) {
		if (typeof options === 'number') {
			throw new Error('Circle: the radius is an option in Leaflet 2. Use new Circle(latlng, {radius}).');
		}
		super(latlng, options);
		this.callInitHooks();
	}

	/** Returns the `LatLngBounds` of the path. When the circle isn't on a map, they're approximated on a sphere. */
	getBounds() {
		if (!this._map) { return this._latlng.toBounds(this._radius * 2); }

		/** @type {PointExpression} */
		const half = [this._pxRadius, this._pxRadiusY ?? this._pxRadius];

		// the point is in the renderer's path view, which can lag behind the map's, e.g. on moveend after a view reset
		return new LatLngBounds(
			this._renderer._layerPointToLatLng(this._point.subtract(half)),
			this._renderer._layerPointToLatLng(this._point.add(half)));
	}

	_project() {

		const lng = this._latlng.lng,
		lat = this._latlng.lat,
		map = this._map,
		crs = map.options.crs,
		renderer = this._renderer,
		zoom = renderer._pathZoom;

		if (crs.distance === EarthCRS.distance) {
			const d = Math.PI / 180,
			// the radius of the CRS rather than Earth's, so it matches `map.distance()` on CRSs that set their own `R`
			latR = (this._radius / /** @type {typeof EarthCRS} */ (crs).R) / d,
			top = map.project([lat + latR, lng], zoom),
			bottom = map.project([lat - latR, lng], zoom),
			p = top.add(bottom).divideBy(2),
			lat2 = map.unproject(p, zoom).lat;
			// Longitude span from the haversine form of the spherical law of cosines. The plain acos() form
			// loses precision for radii of about a metre and less, where cos(latR) is too close to 1 (#6120).
			let lngR = 2 * Math.asin(Math.sqrt(
				(Math.sin(latR * d / 2) ** 2 - Math.sin((lat2 - lat) * d / 2) ** 2) /
				(Math.cos(lat * d) * Math.cos(lat2 * d)))) / d;

			if (isNaN(lngR) || lngR === 0) {
				lngR = latR / Math.cos(lat * d); // Fallback for edge case, #2425
			}

			this._point = p.subtract(renderer._pathOrigin);
			// distances rather than x/y deltas, for projections that rotate the axes (#5246)
			this._pxRadius = isNaN(lngR) ? 0 : p.distanceTo(map.project([lat2, lng - lngR], zoom));
			this._pxRadiusY = p.distanceTo(top);

		} else {
			this._point = renderer._latLngToLayerPoint(this._latlng);
			if (crs.latLngToPoint === CRS.latLngToPoint &&
				crs.transformation._transform === Transformation.prototype._transform) {
				// Transform the distance without subtracting positions, so rounding can't depend on the center.
				this._pxRadius = Math.abs(this._radius * crs.transformation._a * (crs.scale(zoom) || 1));
			} else {
				const latlng2 = crs.unproject(crs.project(this._latlng).subtract([this._radius, 0]));
				this._pxRadius = Math.abs(this._point.x - renderer._latLngToLayerPoint(latlng2).x);
			}
			// round on these CRSs, so drop the vertical radius left from a map with an Earth CRS
			this._pxRadiusY = undefined;
		}

		this._updateBounds();
	}
}
