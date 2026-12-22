import {LayerBase} from './LayerBase.js';
import * as Util from '../core/Util.js';
import {LatLng} from '../geo/LatLng.js';
import {Point} from '../geometry/Point.js';
import * as DomUtil from '../dom/DomUtil.js';

/** @import {Defaults, DivOverlayDefaults, DivOverlayEventMap, DivOverlayOptions, LatLngExpression, LayerEventMap, LayerOptions, LeafletEvent, MapListeners, PointExpression, ZoomAnimEvent} from '../types.js' */
/** @import {LatLngBounds} from '../geo/LatLngBounds.js' */
/** @import {LeafletMap} from '../map/Map.js' */
/** @import {Layer, OverlayTriggerEvents} from './Layer.js' */

/**
 * Content of a popup or tooltip: HTML, an element or fragment, or a function that gets the layer it's bound to
 * and returns one of these.
 * @typedef {string | HTMLElement | DocumentFragment |
 * ((layer: Layer) => string | HTMLElement | DocumentFragment)} OverlayContent
 */

/** @type {WeakMap<DocumentFragment, ChildNode[]>} */
const fragmentNodes = new WeakMap();

const defaultOptions = {
	/** If true, the popup/tooltip will listen to the pointer events. */
	interactive: false,

	/**
	 * The offset of the overlay position.
	 * @type {PointExpression}
	 */
	offset: [0, 0],

	/** A custom CSS class name to assign to the overlay. */
	className: '',

	/**
	 * Sets the HTML content of the overlay while initializing. If a function is passed the source layer will be
	 * passed to the function. The function should return a `String`, `HTMLElement` or `DocumentFragment` to be
	 * used in the overlay.
	 * String content is rendered as HTML; sanitize untrusted input or pass an `HTMLElement` with safe `textContent`
	 * instead.
	 * @type {OverlayContent}
	 */
	content: ''
};

/** @typedef {typeof defaultOptions} DivOverlayDefaultsValues */

/**
 * @category DivOverlay events
 * @typedef {Object} DivOverlayEvents
 * @property {LeafletEvent} contentupdate Fired when the content of the overlay is updated
 */

/**
 * Base model for `Popup` and `Tooltip`; use those to show content on the map. Inherit from it for custom overlays
 * like plugins.
 * @template {DivOverlayOptions} [O=DivOverlayOptions]
 * @template {DivOverlayEventMap} [E=DivOverlayEventMap]
 * @extends {LayerBase<O & DivOverlayDefaults, E>}
 */
export class DivOverlay extends LayerBase {

	static initHooks = true;

	/** @type {Defaults<DivOverlayOptions>} */
	static defaultOptions = defaultOptions;

	/**
	 * Instantiates the overlay given an optional `options` object that describes its appearance and location and
	 * an optional `source` layer it's bound to.
	 * @overload
	 * @param {NoInfer<Partial<O>>} [options]
	 * @param {Layer} [source]
	 */
	/**
	 * Instantiates the overlay given `latlng` where it will open and an optional `options` object that describes
	 * its appearance and location.
	 * @overload
	 * @param {LatLng | [number, number, number?]} latlng
	 * @param {NoInfer<Partial<O>>} [options]
	 */
	/**
	 * @param {Partial<O> | LatLng | [number, number, number?]} [options]
	 * @param {any} [source]
	 */
	constructor(options, source) {
		super();

		if (options instanceof LatLng || Array.isArray(options)) {
			this._latlng = new LatLng(options);
			Util.setOptions(this, source);
		} else {
			Util.setOptions(this, options);
			/** @type {Layer<LayerOptions, LayerEventMap & OverlayTriggerEvents> | undefined} */
			this._source = source;
		}
		if (this.options.content) {
			/** @type {OverlayContent | undefined} */
			this._content = this.options.content;
		}

		this.callInitHooks();
	}

	/**
	 * Adds the overlay to the map. Alternative to `map.openPopup(popup)`/`.openTooltip(tooltip)`.
	 * @param {LeafletMap} map
	 */
	openOn(map) {
		map = arguments.length ? map : /** @type {Layer} */ (this._source)._map; // experimental, not the part of public api
		if (!map.hasLayer(this)) {
			map.addLayer(this);
		}
		return this;
	}

	/**
	 * Closes the overlay. Alternative to `map.closePopup(popup)`/`.closeTooltip(tooltip)`
	 * and `layer.closePopup()`/`.closeTooltip()`.
	 */
	close() {
		this._map?.removeLayer(this);
		return this;
	}

	/**
	 * Opens or closes the overlay bound to layer depending on its current state. Argument may be omitted
	 * only for overlay bound to layer. Alternative to `layer.togglePopup()`/`.toggleTooltip()`.
	 * @param {Layer} [layer]
	 */
	toggle(layer) {
		if (this._map) {
			this.close();
		} else {
			if (arguments.length) {
				this._source = layer;
			} else {
				layer = this._source;
			}
			if (this._prepareOpen()) {
				// open the overlay on the map
				this.openOn(/** @type {Layer} */ (layer)._map);
			}
		}
		return this;
	}

	/** @param {LeafletMap} map */
	onAdd(map) {
		// `_source` can change while open; `null` while closing, so that a listener reopening it doesn't close it again
		/** @type {typeof this._source | null} */
		this._openSource = this._source;

		if (!this._container) {
			this._initLayout();
		}

		if (map._fadeAnimated) {
			this._container.style.opacity = '0';
		}

		clearTimeout(this._removeTimeout);
		this.getPane().append(this._container);
		this.update();

		if (map._fadeAnimated) {
			this._container.style.opacity = '1';
		}

		this.bringToFront();

		if (this.options.interactive) {
			this._container.classList.add('leaflet-interactive');
			this.addInteractiveTarget(this._container);
		}
	}

	/** @param {LeafletMap} map */
	onRemove(map) {
		this._openSource = null;

		if (map._fadeAnimated) {
			this._container.style.opacity = '0';
			/** @type {ReturnType<typeof setTimeout> | undefined} */
			this._removeTimeout = setTimeout(() => this._container.remove(), 200);
		} else {
			this._container.remove();
		}

		if (this.options.interactive) {
			this._container.classList.remove('leaflet-interactive');
			this.removeInteractiveTarget(this._container);
		}
	}

	/** Returns the geographical point of the overlay. */
	getLatLng() {
		return this._latlng;
	}

	/**
	 * Sets the geographical point where the overlay will open.
	 * @param {LatLngExpression} latlng
	 */
	setLatLng(latlng) {
		this._latlng = new LatLng(latlng);
		if (this._map) {
			this._updatePosition();
			this._adjustPan();
		}
		return this;
	}

	/** Returns the content of the overlay. */
	getContent() {
		return this._content;
	}

	/**
	 * Sets the HTML content of the overlay. A `String` argument is rendered as HTML; if it may contain untrusted
	 * input, sanitize it or pass an `HTMLElement` with safe `textContent` instead. A `DocumentFragment` can be
	 * passed as well. If a function is passed the source layer will be passed to the function. The function should
	 * return a `String`, `HTMLElement` or `DocumentFragment` to be used in the overlay.
	 * @param {OverlayContent} content
	 */
	setContent(content) {
		this._content = content;
		this.update();
		return this;
	}

	/**
	 * Returns the HTML container of the overlay.
	 * @returns {HTMLElement | undefined}
	 */
	getElement() {
		return this._container;
	}

	/**
	 * Updates the overlay content, layout and position. Useful for updating
	 * the overlay after something inside changed, e.g. image loaded.
	 */
	update() {
		if (!this._map) { return; }

		this._container.style.visibility = 'hidden';

		this._updateContent();
		this._updateLayout();
		this._updatePosition();

		this._container.style.visibility = '';

		this._adjustPan();
	}

	/** @returns {MapListeners} */
	getEvents() {
		return {
			zoom: this._updatePosition,
			viewreset: this._updatePosition,
			zoomanim: this._animateZoom
		};
	}

	/** Returns `true` when the overlay is visible on the map. */
	isOpen() {
		return !!this._map?.hasLayer(this);
	}

	/** Brings this overlay in front of other overlays (in the same map pane). */
	bringToFront() {
		if (this._map) {
			DomUtil.toFront(this._container);
		}
		return this;
	}

	/** Brings this overlay to the back of other overlays (in the same map pane). */
	bringToBack() {
		if (this._map) {
			DomUtil.toBack(this._container);
		}
		return this;
	}

	// prepare bound overlay to open: update latlng pos / content source (for FeatureGroup)
	/** @param {LatLngExpression} [latlng] */
	_prepareOpen(latlng) {
		const layer = /** @type {Layer} */ (this._source);
		if (!layer._map) { return false; }

		const source = /** @type {Layer & {getCenter?: () => LatLng, getLatLng?: () => LatLng,
			getBounds?: () => LatLngBounds} | undefined} */ (layer._getOverlaySource());
		if (!source) { return false; } // Unable to get source layer.
		this._source = source;
		// moving from another source closes it there first, so that each gets its open and close events
		if (this._map && this._openSource !== null && this._openSource !== source) {
			this.close();
		}

		latlng ??= source.getCenter?.() ?? source.getLatLng?.() ?? source.getBounds?.().getCenter();
		if (!latlng) { throw new Error('Unable to get source layer LatLng.'); }
		this.setLatLng(latlng);

		if (this._map) {
			// update the overlay (content, layout, etc...)
			this.update();
		}

		return true;
	}

	_updateContent() {
		if (this._content == null) { return; }

		const node = this._contentNode;
		// a standalone overlay passes itself
		const content = (typeof this._content === 'function') ?
			this._content(this._source ?? /** @type {any} */ (this)) : this._content;

		if (typeof content === 'string') {
			node.innerHTML = content;
		} else if (content instanceof DocumentFragment) {
			// inserting a fragment empties it, so keep its nodes to insert them again on later updates
			if (content.hasChildNodes()) { fragmentNodes.set(content, [...content.childNodes]); }
			node.replaceChildren(...fragmentNodes.get(content) ?? []);
		} else {
			node.replaceChildren(content);
		}

		this.fire('contentupdate');
	}

	_updatePosition() {
		if (!this._map) { return; }

		const pos = this._map._snapLayerPoint(this._map.latLngToLayerPoint(/** @type {LatLng} */ (this._latlng))),
		offset = new Point(this.options.offset);

		DomUtil.setPosition(this._container, pos.add(this._getAnchor()));

		const bottom = this._containerBottom = -offset.y,
		left = this._containerLeft = -Math.round(this._containerWidth / 2) + offset.x;

		// bottom position the overlay in case the height of the overlay changes (images loading etc)
		this._container.style.bottom = `${bottom}px`;
		this._container.style.left = `${left}px`;
	}

	/** @returns {PointExpression} */
	_getAnchor() {
		return [0, 0];
	}

}
