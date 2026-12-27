import {Canvas, CircleMarker, Control, DomEvent, DomUtil, LeafletMap} from 'leaflet';
import sinon from 'sinon';
import UIEventSimulator from 'ui-event-simulator';
import {createContainer, removeMapContainer} from '../SpecHelper.js';

describe('DomEvent.DoubleTapSpec.js', () => {
	let container, map, clock, spy,
	now = 0;

	function pointerDown(pointerType, target = container) {
		target.dispatchEvent(new PointerEvent('pointerdown', {pointerType, bubbles: true}));
		target.dispatchEvent(new PointerEvent('pointerup', {pointerType, bubbles: true}));
	}

	beforeEach(() => {
		container = createContainer();
		map = new LeafletMap(container).setView([51.505, -0.09], 13);

		// tap state is global, so keep the time moving forward across tests like a real clock
		clock = sinon.useFakeTimers({
			now: now += 10000,
			toFake: ['setTimeout', 'clearTimeout', 'Date']
		});
		spy = sinon.spy();
		DomEvent.on(container, 'dblclick', spy);
		pointerDown('touch');
	});

	afterEach(() => {
		clock.restore();
		removeMapContainer(map, container);
	});

	it('fires synthetic dblclick after two clicks with delay<200', () => {
		UIEventSimulator.fire('click', container, {detail: 1});
		clock.tick(100);
		UIEventSimulator.fire('click', container, {detail: 1});

		expect(spy.called).to.be.true;
		expect(spy.calledOnce).to.be.true;
		expect(spy.lastCall.args[0] instanceof MouseEvent).to.equal(true);
		expect(spy.lastCall.args[0].isTrusted).to.equal(false);
	});

	it('starts a new double tap when the second tap is far from the first', () => {
		UIEventSimulator.fire('click', container, {detail: 1, clientX: 20, clientY: 20});
		clock.tick(100);
		UIEventSimulator.fire('click', container, {detail: 1, clientX: 300, clientY: 250});
		expect(spy.notCalled).to.be.true;

		clock.tick(100);
		UIEventSimulator.fire('click', container, {detail: 1, clientX: 302, clientY: 253});
		expect(spy.calledOnce).to.be.true;
	});

	it('does not fire dblclick when delay>200', () => {
		UIEventSimulator.fire('click', container, {detail: 1});
		clock.tick(300);
		UIEventSimulator.fire('click', container, {detail: 1});

		expect(spy.notCalled).to.be.true;
	});

	it('does not fire dblclick after removeListener', () => {
		DomEvent.off(container, 'dblclick', spy);

		UIEventSimulator.fire('click', container, {detail: 1});
		clock.tick(100);
		UIEventSimulator.fire('click', container, {detail: 1});
		clock.tick(100);

		expect(spy.notCalled).to.be.true;
	});

	it('does not conflict with native dblclick', () => {
		UIEventSimulator.fire('click', container, {detail: 1});
		clock.tick(100);
		UIEventSimulator.fire('click', container, {detail: 2}); // native dblclick expected
		UIEventSimulator.fire('dblclick', container); // native dblclick expected
		expect(spy.called).to.be.true;
		expect(spy.calledOnce).to.be.true;
	});

	function tap(pointerDownType, clickType) {
		pointerDown(pointerDownType);
		container.dispatchEvent(new PointerEvent('click', {pointerType: clickType, detail: 1, bubbles: true}));
	}

	it('fires synthetic dblclick when touch clicks report a mouse pointerType (iOS Safari)', () => {
		tap('touch', 'mouse');
		clock.tick(100);
		tap('touch', 'mouse');

		expect(spy.calledOnce).to.be.true;
	});

	it('does not fire synthetic dblclick for mouse clicks', () => {
		tap('mouse', 'mouse');
		clock.tick(100);
		tap('mouse', 'mouse');

		expect(spy.notCalled).to.be.true;
	});

	it('synthetic dblclick event has expected properties', () => {
		const click = {
			detail: 1,
			clientX: 2,
			clientY: 3,
			screenX: 4,
			screenY: 5
		};
		UIEventSimulator.fire('click', container, click);
		clock.tick(100);
		UIEventSimulator.fire('click', container, click);

		const event = spy.lastCall.args[0];
		const expectedProps = {
			...click,
			type: 'dblclick',
			// bubbles: true,    // not important, as we do not actually dispatch the event
			// cancelable: true, //
			detail: 2,
			target: container
		};
		for (const [prop, expectedValue] of Object.entries(expectedProps)) {
			expect(event[prop]).to.equal(expectedValue);
		}
		expect(event.isTrusted).not.to.be.true;
	});

	it('respects disableClickPropagation', () => {
		const spyMap = sinon.spy();
		map.on('dblclick', spyMap);

		const spyCtrl = sinon.spy();
		const ctrl = DomUtil.create('div');
		DomEvent.disableClickPropagation(ctrl);
		class MyControl extends Control {
			onAdd() {
				return ctrl;
			}
		}
		map.addControl(new MyControl());
		DomEvent.on(ctrl, 'dblclick', spyCtrl);

		UIEventSimulator.fire('click', ctrl, {detail: 1});
		clock.tick(100);
		UIEventSimulator.fire('click', ctrl, {detail: 1});

		expect(spyCtrl.called).to.be.true;
		expect(spyMap.notCalled).to.be.true;
	});

	it('doesn\'t fire double-click while clicking on a label with `for` attribute', () => {
		const spyMap = sinon.spy();
		map.on('dblclick', spyMap);

		let div;
		class MyControl extends Control {
			onAdd() {
				div = DomUtil.create('div');
				div.innerHTML = '<input type="checkbox" id="input">' +
					'<label for="input" style="background: #ffffff; width: 100px; height: 100px;display: block;">Click Me</label>';
				return div;
			}
		}
		map.addControl(new MyControl());
		// click on the label
		UIEventSimulator.fire('click', div.children[1], {detail: 1});
		clock.tick(100);
		expect(spyMap.notCalled).to.be.true;
	});

	it('fires a single dblclick on a Canvas renderer', () => {
		const spyMap = sinon.spy();
		map.on('dblclick', spyMap);
		const renderer = new Canvas().addTo(map);
		new CircleMarker(map.getCenter(), {renderer}).addTo(map);

		UIEventSimulator.fire('click', renderer._container, {detail: 1, clientX: 0, clientY: 0});
		clock.tick(100);
		UIEventSimulator.fire('click', renderer._container, {detail: 1, clientX: 0, clientY: 0});

		expect(spyMap.callCount).to.equal(1);
	});
});
