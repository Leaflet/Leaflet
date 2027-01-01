import {Handler} from '../../core/Handler.js';
import * as DomEvent from '../../dom/DomEvent.js';

/** Zooms with the mouse scroll wheel (`map.scrollWheelZoom`), enabled by default. */
export class ScrollWheelZoomHandler extends Handler {
	addHooks() {
		DomEvent.on(this._map._container, 'wheel', this._onWheelScroll, this);

		/** @type {number} */
		this._delta = 0;
		/** @type {boolean} */
		this._shiftKey = false;
	}

	removeHooks() {
		DomEvent.off(this._map._container, 'wheel', this._onWheelScroll, this);
		clearTimeout(this._timer);
		// the cleared timer won't reach _performZoom, so start the next wheel gesture with a fresh debounce
		this._startTime = null;
	}

	/** @param {WheelEvent} e */
	_onWheelScroll(e) {
		if (!this._map._loaded) { return; }

		const delta = DomEvent.getWheelDelta(e);

		const debounce = this._map.options.wheelDebounceTime;

		this._delta += delta;
		// Shift counts only on events that scroll, so one that adds nothing can't change the zoom step
		if (delta) { this._shiftKey = e.shiftKey; }
		// resolving the container point reads layout, so defer it to _performZoom
		/** @type {WheelEvent} */
		this._lastEvent = e;

		if (!this._startTime) {
			this._startTime = Date.now();
		}

		const left = Math.max(debounce - (Date.now() - this._startTime), 0);

		clearTimeout(this._timer);
		this._timer = setTimeout(this._performZoom.bind(this), left);

		DomEvent.stop(e);
	}

	_performZoom() {
		const map = this._map,
		zoom = map.getZoom(),
		snap = map.options.zoomSnap ?? 0;

		map._stop(); // stop panning and fly animations if any

		// map the delta with a sigmoid function to -4..4 range leaning on -1..1
		const d2 = this._delta / (map.options.wheelPxPerZoomLevel * 4),
		d3 = 4 * Math.log(2 / (1 + Math.exp(-Math.abs(d2)))) / Math.LN2,
		d4 = snap ? Math.ceil(d3 / snap) * snap : d3,
		// with reduced motion, only zooms by up to one level are animated, so a hard scroll is capped to that
		d5 = map._prefersReducedMotion() ? Math.min(d4, 1) : d4,
		// Shift zooms three times as much, like with the zoom buttons and the keyboard
		d6 = this._shiftKey && map.options.shiftWheelZoom ? 3 * d5 : d5,
		delta = map._limitZoom(zoom + (this._delta > 0 ? d6 : -d6)) - zoom;

		this._delta = 0;
		this._startTime = null;

		if (!delta || map._zoomInputBlocked()) { return; }

		const options = {originalEvent: this._lastEvent};
		if (map.options.scrollWheelZoom === 'center') {
			map.setZoom(zoom + delta, options);
		} else {
			map.setZoomAround(map.pointerEventToContainerPoint(this._lastEvent), zoom + delta, options);
		}
	}
}
