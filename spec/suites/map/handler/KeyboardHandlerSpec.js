import {LeafletMap, Marker, Popup} from 'leaflet';
import sinon from 'sinon';
import {userEvent} from 'vitest/browser';
import UIEventSimulator from 'ui-event-simulator';
import {createContainer, removeMapContainer} from '../../SpecHelper.js';

describe('KeyboardHandler', () => {
	const KEY_LOWERCASE_A = {key: 'a', code: 'KeyA'};
	const KEY_ARROW_LEFT = {key: 'ArrowLeft', code: 'ArrowLeft'};
	const KEY_ARROW_UP = {key: 'ArrowUp', code: 'ArrowUp'};
	const KEY_ARROW_RIGHT = {key: 'ArrowRight', code: 'ArrowRight'};
	const KEY_ARROW_DOWN = {key: 'ArrowDown', code: 'ArrowDown'};
	const KEY_PLUS = {key: '=', code: 'Equal'};
	const KEY_MINUS = {key: '-', code: 'Minus'};
	const KEY_ESC = {key: 'Escape', code: 'Escape'};

	let map, container;

	beforeEach(() => {
		container = createContainer();
		map = new LeafletMap(container, {
			zoomAnimation: false	// If true, the test has to wait extra 250msec
		});

		// make keyboard-caused panning instant to cut down on test running time
		map.panBy = function (offset, options) {
			return LeafletMap.prototype.panBy.call(this, offset, {...options, animate: false});
		};

		map.setView([0, 0], 5);

		// Keyboard functionality expects the map to be focused (clicked or cycle-tabbed)
		// However this can only happen with trusted events (non-synthetic), so
		// this bit has to be faked.
		map.keyboard._onFocus();
	});

	afterEach(() => {
		removeMapContainer(map, container);
	});

	describe('arrow keys', () => {
		it('move the map north', () => {
			UIEventSimulator.fire('keydown', document,  KEY_ARROW_UP);
			UIEventSimulator.fire('keypress', document, KEY_ARROW_UP);
			UIEventSimulator.fire('keyup', document,    KEY_ARROW_UP);

			expect(map.getCenter().lat).to.be.greaterThan(0);
		});

		it('move the map south', () => {
			UIEventSimulator.fire('keydown', document,  KEY_ARROW_DOWN);
			UIEventSimulator.fire('keypress', document, KEY_ARROW_DOWN);
			UIEventSimulator.fire('keyup', document,    KEY_ARROW_DOWN);

			expect(map.getCenter().lat).to.be.lessThan(0);
		});

		it('move the map west', () => {
			UIEventSimulator.fire('keydown', document,  KEY_ARROW_LEFT);
			UIEventSimulator.fire('keypress', document, KEY_ARROW_LEFT);
			UIEventSimulator.fire('keyup', document,    KEY_ARROW_LEFT);

			expect(map.getCenter().lng).to.be.lessThan(0);
		});

		it('move the map east', () => {
			UIEventSimulator.fire('keydown', document,  KEY_ARROW_RIGHT);
			UIEventSimulator.fire('keypress', document, KEY_ARROW_RIGHT);
			UIEventSimulator.fire('keyup', document,    KEY_ARROW_RIGHT);

			expect(map.getCenter().lng).to.be.greaterThan(0);
		});

		it('move the map over 180° with worldCopyJump true', () => {
			map.panTo([0, 178], {animate: false});
			map.options.worldCopyJump = true;

			UIEventSimulator.fire('keydown', document,  KEY_ARROW_RIGHT);
			UIEventSimulator.fire('keypress', document, KEY_ARROW_RIGHT);
			UIEventSimulator.fire('keyup', document,    KEY_ARROW_RIGHT);

			expect(map.getCenter().lng).to.be.lessThan(-178);
		});

		it('pan at a constant speed while held', () => {
			delete map.panBy; // animate
			const clock = sinon.useFakeTimers({toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame']});

			try {
				UIEventSimulator.fire('keydown', document, KEY_ARROW_RIGHT);
				clock.tick(300);
				expect(map._getMapPanePos().x).to.equal(-80);

				UIEventSimulator.fire('keydown', document, {...KEY_ARROW_RIGHT, repeat: true});
				clock.tick(128);
				expect(map._getMapPanePos().x).to.be.closeTo(-120, 3);
			} finally {
				clock.restore();
			}
		});
	});

	describe('plus/minus keys', () => {
		it('zoom in', () => {
			UIEventSimulator.fire('keydown', document,  KEY_PLUS);
			UIEventSimulator.fire('keypress', document, KEY_PLUS);
			UIEventSimulator.fire('keyup', document,    KEY_PLUS);

			expect(map.getZoom()).to.be.greaterThan(5);
		});

		it('zoom out', () => {
			UIEventSimulator.fire('keydown', document,  KEY_MINUS);
			UIEventSimulator.fire('keypress', document, KEY_MINUS);
			UIEventSimulator.fire('keyup', document,    KEY_MINUS);

			expect(map.getZoom()).to.be.lessThan(5);
		});

		it('zoom in with the numpad', () => {
			UIEventSimulator.fire('keydown', document, {key: '+', code: 'NumpadAdd'});
			expect(map.getZoom()).to.equal(6);
		});

		it('zoom by the character typed, not the key position', () => {
			// on Nordic layouts, the key right of 0 (`Minus` on US) types `+`
			UIEventSimulator.fire('keydown', document, {key: '+', code: 'Minus'});
			expect(map.getZoom()).to.equal(6);
		});

		it('ignore keys that only type + or - on other layouts', () => {
			for (const [key, code] of [[']', 'BracketRight'], ['6', 'Digit6'], ['/', 'Slash']]) {
				UIEventSimulator.fire('keydown', document, {key, code});
			}
			expect(map.getZoom()).to.equal(5);
		});

		it('ignores zoom keys right after a zoom without animation, like an animated zoom does', () => {
			const clock = sinon.useFakeTimers({toFake: ['Date']});
			try {
				UIEventSimulator.fire('keydown', document, KEY_PLUS);
				UIEventSimulator.fire('keydown', document, KEY_PLUS);
				expect(map.getZoom()).to.equal(6);

				clock.tick(250);
				UIEventSimulator.fire('keydown', document, KEY_PLUS);
				expect(map.getZoom()).to.equal(7);
			} finally {
				clock.restore();
			}
		});
	});

	describe('does not move the map if disabled', () => {
		it('no zoom in', () => {

			map.keyboard.disable();

			UIEventSimulator.fire('keydown', document,  KEY_PLUS);
			UIEventSimulator.fire('keypress', document, KEY_PLUS);
			UIEventSimulator.fire('keyup', document,    KEY_PLUS);

			expect(map.getZoom()).to.eql(5);
		});

		it('no move north', () => {

			map.keyboard.disable();

			UIEventSimulator.fire('keydown', document,  KEY_ARROW_UP);
			UIEventSimulator.fire('keypress', document, KEY_ARROW_UP);
			UIEventSimulator.fire('keyup', document,    KEY_ARROW_UP);

			expect(map.getCenter().lat).to.eql(0);
		});

		it('works again when enabled while the map still has focus', () => {
			container.focus();
			expect(document.activeElement).to.equal(container);

			map.keyboard.disable();
			map.keyboard.enable();

			UIEventSimulator.fire('keydown', document, KEY_PLUS);

			expect(map.getZoom()).to.eql(6);
		});

		it('takes focus on pointerdown again when enabled after the map lost focus while disabled', () => {
			container.focus();
			map.keyboard.disable();
			container.blur();
			map.keyboard.enable();

			UIEventSimulator.fire('pointerdown', container);

			expect(document.activeElement).to.equal(container);
		});
	});

	describe('before the map has a view', () => {
		it('ignores arrow and zoom keys', () => {
			map.remove();
			map = new LeafletMap(container, {zoomAnimation: false});
			map.keyboard._onFocus();

			const onError = sinon.spy(e => e.preventDefault());
			window.addEventListener('error', onError);
			try {
				UIEventSimulator.fire('keydown', document, KEY_ARROW_LEFT);
				UIEventSimulator.fire('keydown', document, KEY_PLUS);
			} finally {
				window.removeEventListener('error', onError);
			}
			expect(onError.called).to.be.false;

			// a zoom key used to set the zoom to NaN, so this ended at Infinity
			map.fitBounds([[0, 0], [10, 10]]);
			expect(Number.isFinite(map.getZoom())).to.be.true;
		});
	});


	describe('popup closing', () => {
		it('closes a popup when pressing escape', () => {

			const popup = new Popup().setLatLng([0, 0]).setContent('Null Island');
			map.openPopup(popup);

			expect(popup.isOpen()).to.be.true;

			UIEventSimulator.fire('keydown', container, KEY_ESC);
			UIEventSimulator.fire('keyup', container,   KEY_ESC);

			expect(popup.isOpen()).to.be.false;
		});

		it('closes a popup when pressing escape with focus on its marker', () => {
			const marker = new Marker([0, 0]).bindPopup('Null Island').addTo(map);

			container.focus();
			marker._icon.focus(); // blurs the container
			marker.openPopup();

			UIEventSimulator.fire('keydown', marker._icon, KEY_ESC);

			expect(marker.isPopupOpen()).to.be.false;
		});

		it('moves focus to the marker when closing a popup with focus inside it', () => {
			const marker = new Marker([0, 0]).bindPopup('<button>OK</button>').addTo(map);
			marker.openPopup();

			const button = marker.getPopup().getElement().querySelector('button');
			button.focus();
			UIEventSimulator.fire('keydown', button, KEY_ESC);

			expect(marker.isPopupOpen()).to.be.false;
			expect(document.activeElement).to.equal(marker._icon);
		});

		it('moves focus to the map when closing a popup without a focusable source', () => {
			const popup = new Popup().setLatLng([0, 0]).setContent('<button>OK</button>');
			map.openPopup(popup);

			const button = popup.getElement().querySelector('button');
			button.focus();
			UIEventSimulator.fire('keydown', button, KEY_ESC);

			expect(popup.isOpen()).to.be.false;
			expect(document.activeElement).to.equal(container);
		});

		it('does not close a popup when escape is pressed in a control', () => {
			const popup = new Popup().setLatLng([0, 0]).setContent('Null Island');
			map.openPopup(popup);

			UIEventSimulator.fire('keydown', map.zoomControl._zoomInButton, KEY_ESC);

			expect(popup.isOpen()).to.be.true;
		});

		it('does not close a popup when escape is handled inside it', () => {
			const popup = new Popup().setLatLng([0, 0]).setContent('<input>');
			map.openPopup(popup);

			const input = popup.getElement().querySelector('input');
			input.addEventListener('keydown', e => e.preventDefault());
			UIEventSimulator.fire('keydown', input, KEY_ESC);

			expect(popup.isOpen()).to.be.true;
		});

		it('leaves escape alone once the popup is closed', () => {
			const popup = new Popup().setLatLng([0, 0]).setContent('Null Island');
			map.openPopup(popup);
			map.closePopup();

			const e = new KeyboardEvent('keydown', {...KEY_ESC, bubbles: true, cancelable: true});
			container.dispatchEvent(e);

			expect(e.defaultPrevented).to.be.false;
		});
	});

	describe('popup closing disabled', () => {
		it('close of popup when pressing escape disabled via options', () => {

			const popup = new Popup({closeOnEscapeKey: false}).setLatLng([0, 0]).setContent('Null Island');
			map.openPopup(popup);

			expect(popup.isOpen()).to.be.true;

			UIEventSimulator.fire('keydown', container, KEY_ESC);
			UIEventSimulator.fire('keyup', container,   KEY_ESC);

			expect(popup.isOpen()).to.be.true;
		});
	});

	describe('keys events binding', () => {
		it('keypress is not fired', () => {
			const keyPressSpy = sinon.spy();

			const errorStub = sinon.stub(console, 'error');
			try {
				map.on('keypress', keyPressSpy);
			} finally {
				errorStub.restore();
			}
			UIEventSimulator.fire('keypress', container, KEY_LOWERCASE_A);

			expect(keyPressSpy.called).to.be.false;
		});

		it('keydown', () => {
			const keyDownSpy = sinon.spy();
			const keyUpSpy = sinon.spy();

			map.on('keydown', keyDownSpy);
			map.on('keyup', keyUpSpy);
			UIEventSimulator.fire('keydown', container, KEY_LOWERCASE_A);

			expect(keyDownSpy.called).to.be.true;
			expect(keyUpSpy.called).to.be.false;
		});

		it('keyup', () => {
			const keyDownSpy = sinon.spy();
			const keyUpSpy = sinon.spy();

			map.on('keydown', keyDownSpy);
			map.on('keyup', keyUpSpy);
			UIEventSimulator.fire('keyup', container, KEY_LOWERCASE_A);

			expect(keyDownSpy.called).to.be.false;
			expect(keyUpSpy.called).to.be.true;
		});
	});

	describe('aria-keyshortcuts', () => {
		it('is not set by default', () => {
			expect(container.hasAttribute('aria-keyshortcuts')).to.be.false;
		});

		it('is set with ariaKeyShortcuts and removed when the handler is disabled', () => {
			const container2 = createContainer();
			const map2 = new LeafletMap(container2, {ariaKeyShortcuts: true});

			expect(container2.getAttribute('aria-keyshortcuts')).to.equal('ArrowLeft ArrowRight ArrowUp ArrowDown = Plus -');

			map2.keyboard.disable();
			expect(container2.hasAttribute('aria-keyshortcuts')).to.be.false;

			removeMapContainer(map2, container2);
		});

		it('takes a custom value', () => {
			const container2 = createContainer();
			const map2 = new LeafletMap(container2, {ariaKeyShortcuts: 'ArrowLeft ArrowRight ArrowUp ArrowDown Plus -'});

			expect(container2.getAttribute('aria-keyshortcuts')).to.equal('ArrowLeft ArrowRight ArrowUp ArrowDown Plus -');

			removeMapContainer(map2, container2);
		});
	});

	describe('focus on click', () => {
		it('focuses the map without a focus ring', async () => {
			map.keyboard._onBlur();
			await userEvent.click(container, {position: {x: 50, y: 50}});

			expect(document.activeElement).to.equal(container);
			expect(container.matches(':focus-visible')).to.be.false;
		});

		it('leaves focus on a marker on a pointerdown without a mousedown, like a screen reader click', () => {
			const marker = new Marker([0, 0]).addTo(map);
			map.keyboard._onBlur();
			marker._icon.focus();
			UIEventSimulator.fire('pointerdown', container);

			expect(document.activeElement).to.equal(marker._icon);
		});
	});

	describe('originalEvent in view change events', () => {
		[['pan', KEY_ARROW_UP], ['zoom', KEY_PLUS]].forEach(([name, key]) => {
			it(`is the keydown event for a ${name}`, () => {
				const log = [];
				map.on('movestart move moveend zoomstart zoom zoomend', e => log.push(e.originalEvent));
				UIEventSimulator.fire('keydown', document, key);

				expect(log.length).to.be.greaterThan(1);
				expect(log.every(ev => ev?.type === 'keydown')).to.be.true;
			});
		});
	});
});
