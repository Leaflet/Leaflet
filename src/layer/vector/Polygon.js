import {Polyline} from './Polyline.js';
import * as LineUtil from '../../geometry/LineUtil.js';
import {Point} from '../../geometry/Point.js';
import {Bounds} from '../../geometry/Bounds.js';
import * as PolyUtil from '../../geometry/PolyUtil.js';
import {latLngsToCoords, getFeature} from '../GeoJSONUtil.js';

/** @import {Feature, MultiPolygon, Polygon as GeoJSONPolygon} from 'geojson' */
/** @import {LatLng} from '../../geo/LatLng.js' */
/** @import {Defaults, InteractiveLayerEventMap, LatLngExpression, NestedCoords, PolylineOptions} from '../../types.js' */

/** @satisfies {Defaults<PolylineOptions>} */
const defaultOptions = {
	fill: true,

	/**
	 * How the inside of the polygon is determined. With `'nonzero'`, holes are cut out and overlapping polygons
	 * of a MultiPolygon are filled whatever the winding order of their rings. `'evenodd'` leaves the parts where
	 * two polygons overlap empty.
	 * @type {'nonzero' | 'evenodd'}
	 */
	fillRule: 'nonzero'
};

/**
 * A class for drawing polygon overlays on a map. Extends `Polyline`.
 *
 * Note that points you pass when creating a polygon shouldn't have an additional
 * last point equal to the first one — it's better to filter out such points.
 * @constructorDescription Instantiates a polygon given an array of geographical points (or arrays of rings, as
 * shown below) and optionally an options object.
 * @example
 * ```js
 * // create a red polygon from an array of LatLng points
 * const latlngs = [[37, -109.05],[41, -109.03],[41, -102.05],[37, -102.04]];
 *
 * const polygon = new Polygon(latlngs, {color: 'red'}).addTo(map);
 *
 * // zoom the map to the polygon
 * map.fitBounds(polygon.getBounds());
 * ```
 *
 * You can also pass an array of arrays of latlngs, with the first array representing the outer shape and the other arrays representing holes in the outer shape:
 *
 * ```js
 * const latlngs = [
 *   [[37, -109.05],[41, -109.03],[41, -102.05],[37, -102.04]], // outer ring
 *   [[37.29, -108.58],[40.71, -108.58],[40.71, -102.50],[37.29, -102.50]] // hole
 * ];
 * ```
 *
 * Additionally, you can pass a multi-dimensional array to represent a MultiPolygon shape.
 *
 * ```js
 * const latlngs = [
 *   [ // first polygon
 *     [[37, -109.05],[41, -109.03],[41, -102.05],[37, -102.04]], // outer ring
 *     [[37.29, -108.58],[40.71, -108.58],[40.71, -102.50],[37.29, -102.50]] // hole
 *   ],
 *   [ // second polygon
 *     [[41, -111.03],[45, -111.04],[45, -104.05],[41, -104.05]]
 *   ]
 * ];
 * ```
 * @template {PolylineOptions} [O=PolylineOptions]
 * @template {InteractiveLayerEventMap} [E=InteractiveLayerEventMap]
 * @extends {Polyline<O, E, GeoJSONPolygon | MultiPolygon>}
 */
export class Polygon extends Polyline {

	/** @type {Defaults<PolylineOptions>} */
	static defaultOptions = defaultOptions;

	isEmpty() {
		return !this._latlngs.length || !this._latlngs[0].length;
	}

	/** Returns the center ([centroid](http://en.wikipedia.org/wiki/Centroid)) of the Polygon. */
	getCenter() {
		// throws error when not yet added to map as this center calculation requires projected coordinates
		if (!this._map) {
			throw new Error('Must add layer to map before using getCenter()');
		}
		return PolyUtil.polygonCenter(this._defaultShape(), this._map.options.crs);
	}

	/**
	 * Coordinates values are rounded with [`formatNum`](#util-formatnum) function with given
	 * `precision`. Returns a [`GeoJSON`](https://en.wikipedia.org/wiki/GeoJSON) representation
	 * of the polygon (as a GeoJSON `Polygon` or `MultiPolygon` Feature).
	 * @param {number | false} [precision]
	 * @returns {Feature<GeoJSONPolygon | MultiPolygon>}
	 */
	toGeoJSON(precision) {
		const holes = !LineUtil.isFlat(this._latlngs),
		multi = holes && !LineUtil.isFlat(this._latlngs[0]),
		coords = latLngsToCoords(this._latlngs, 0, true, precision);

		return getFeature(this, /** @type {GeoJSONPolygon | MultiPolygon} */ ({
			type: `${multi ? 'Multi' : ''}Polygon`,
			coordinates: holes ? coords : [coords]
		}));
	}

	/** @param {NestedCoords<LatLngExpression>} latlngs */
	_convertLatLngs(latlngs) {
		const result = super._convertLatLngs(latlngs),
		len = result.length;

		// remove last point if it equals first one
		if (len >= 2 && LineUtil.isFlat(result) && result[0].equals(result[len - 1])) {
			result.pop();
		}
		return result;
	}

	/** @param {NestedCoords<LatLngExpression>} latlngs */
	_setLatLngs(latlngs) {
		super._setLatLngs(latlngs);
		if (LineUtil.isFlat(this._latlngs)) {
			/** @type {LatLng[][] | LatLng[][][]} */
			this._latlngs = [this._latlngs];
		}
	}

	_defaultShape() {
		return LineUtil.isFlat(this._latlngs[0]) ? this._latlngs[0] : this._latlngs[0][0];
	}

	_project() {
		super._project();
		this._orientRings();
	}

	// Gives outer rings and holes opposite windings in pixel space, whatever their winding in the latlngs, so that
	// the `nonzero` fill rule cuts out every hole and fills the overlap of two polygons of a MultiPolygon (#5384).
	_orientRings() {
		const latlngs = this._latlngs,
		polygons = LineUtil.isFlat(latlngs) ? [[latlngs]] : LineUtil.isFlat(latlngs[0]) ? [latlngs] : latlngs;
		let i = 0;

		for (const polygon of polygons) {
			for (let j = 0; j < polygon.length; j++) {
				const ring = this._rings[i++],
				area = ring ? signedArea(ring) : 0;

				if (area !== 0 && (area > 0) !== (j === 0)) {
					ring.reverse();
				}
			}
		}
	}

	_clipPoints() {
		// polygons need a different clipping algorithm so we redefine that

		let bounds = this._renderer._bounds;
		const w = +this.options.weight || 0,
		p = new Point(w, w);

		// increase clip padding by stroke width to avoid stroke on clip edges
		bounds = new Bounds(bounds.min.subtract(p), bounds.max.add(p));

		this._parts = [];
		if (!this._pxBounds?.intersects(bounds)) {
			return;
		}

		if (this.options.noClip) {
			this._parts = this._rings;
			return;
		}

		for (const ring of this._rings) {
			const clipped = PolyUtil.clipPolygon(ring, bounds);
			if (clipped.length) {
				this._parts.push(clipped);
			}
		}
	}

	_updatePath() {
		this._renderer._updatePoly(this, true);
	}

	_isClosed() {
		return true;
	}

	// Needed by the `Canvas` renderer for interactivity
	/** @param {Point} p */
	_containsPoint(p) {
		let crossings = 0,
		winding = 0;

		if (!this._pxBounds?.contains(p)) { return false; }

		// ray casting algorithm for detecting if point is in polygon, counting both the crossings (`evenodd`)
		// and the winding number (`nonzero`)
		for (const part of this._parts) {
			for (let j = 0, len = part.length, k = len - 1; j < len; k = j++) {
				const p1 = part[j],
				p2 = part[k];

				if (((p1.y > p.y) !== (p2.y > p.y)) && (p.x < (p2.x - p1.x) * (p.y - p1.y) / (p2.y - p1.y) + p1.x)) {
					crossings++;
					winding += p1.y > p.y ? 1 : -1;
				}
			}
		}

		const inside = this.options.fillRule === 'nonzero' ? winding !== 0 : crossings % 2 === 1;

		// also check if it's on polygon stroke
		return inside || super._containsPoint(p, true);
	}

}

// Twice the signed area of a ring of pixel points, positive when the ring is clockwise on screen
/** @param {Point[]} ring */
function signedArea(ring) {
	let area = 0;
	for (let j = 0, len = ring.length, k = len - 1; j < len; k = j++) {
		area += ring[k].x * ring[j].y - ring[j].x * ring[k].y;
	}
	return area;
}
